#!/usr/bin/env node
/**
 * Instant-CTF lab orchestrator (reference implementation, Node 20+, no dependencies).
 *
 * Runs on the Docker host that holds the deliberately vulnerable labs. The
 * Vercel platform calls it to give each student their own copy of a lab.
 *
 *   POST   /v1/instances        {"template":"ctf-box","owner":"user-12"} -> {id,url,expiresAt}
 *   GET    /v1/instances/:id    -> {id,url,expiresAt,running}
 *   DELETE /v1/instances/:id    -> {ok:true}
 *   GET    /v1/health           -> {ok:true}   (no auth)
 *
 * Every other request needs "Authorization: Bearer $ORCHESTRATOR_TOKEN".
 * Put this behind HTTPS (Caddy/nginx) and allow only Vercel to reach it.
 *
 * Environment:
 *   ORCHESTRATOR_TOKEN   required, long random string (same value in Vercel)
 *   PORT                 listen port (default 7070)
 *   PUBLIC_HOST          host/IP students use to reach labs, e.g. 10.10.0.5
 *   PORT_RANGE           host ports for labs, default 20000-20999
 *   LAB_TTL_MINUTES      lifetime of a lab, default 240
 *   TEMPLATES            JSON map, default {"ctf-box":{"image":"instant-ctf/ctf-box:latest","port":80}}
 */
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const run = promisify(execFile);
const TOKEN = process.env.ORCHESTRATOR_TOKEN ?? "";
if (TOKEN.length < 32) {
  console.error("Set ORCHESTRATOR_TOKEN to a random string of at least 32 characters.");
  process.exit(1);
}
const PORT = Number(process.env.PORT ?? 7070);
const PUBLIC_HOST = process.env.PUBLIC_HOST ?? "localhost";
const [PORT_MIN, PORT_MAX] = (process.env.PORT_RANGE ?? "20000-20999").split("-").map(Number);
const TTL_MIN = Number(process.env.LAB_TTL_MINUTES ?? 240);
const TEMPLATES = JSON.parse(process.env.TEMPLATES ?? '{"ctf-box":{"image":"instant-ctf/ctf-box:latest","port":80}}');
const LABEL = "instant-ctf.lab";

const authed = (req) => {
  const h = req.headers.authorization ?? "";
  const a = Buffer.from(h);
  const b = Buffer.from(`Bearer ${TOKEN}`);
  return a.length === b.length && timingSafeEqual(a, b);
};

const docker = (...args) => run("docker", args, { timeout: 120_000 });

async function listLabs() {
  const { stdout } = await docker("ps", "-a", "--filter", `label=${LABEL}=1`, "--format", "{{json .}}");
  return stdout.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

async function inspect(name) {
  try {
    const { stdout } = await docker("inspect", name);
    const [c] = JSON.parse(stdout);
    const port = Object.values(c.HostConfig.PortBindings ?? {})[0]?.[0]?.HostPort;
    return {
      id: name,
      url: `http://${PUBLIC_HOST}:${port}`,
      expiresAt: c.Config.Labels["instant-ctf.expires"],
      running: c.State.Running,
    };
  } catch {
    return null;
  }
}

async function freePort() {
  const used = new Set();
  for (const c of await listLabs()) for (const m of String(c.Ports).matchAll(/:(\d+)->/g)) used.add(Number(m[1]));
  for (let p = PORT_MIN; p <= PORT_MAX; p++) if (!used.has(p)) return p;
  throw new Error("No free ports left");
}

async function create(template, owner) {
  const t = TEMPLATES[template];
  if (!t) throw Object.assign(new Error("Unknown template"), { status: 400 });
  if (!/^[a-z0-9-]{1,40}$/.test(owner)) throw Object.assign(new Error("Bad owner"), { status: 400 });
  const name = `ictf-${template}-${owner}`;
  const existing = await inspect(name);
  if (existing?.running) return existing;
  if (existing) await docker("rm", "-f", name);
  const port = await freePort();
  const expires = new Date(Date.now() + TTL_MIN * 60_000).toISOString();
  await docker(
    "run", "-d", "--name", name, "--hostname", "portal-srv",
    "--label", `${LABEL}=1`, "--label", `instant-ctf.owner=${owner}`, "--label", `instant-ctf.expires=${expires}`,
    "--memory", "1g", "--pids-limit", "512", "--cpus", "1",
    "-p", `${port}:${t.port}`, t.image,
  );
  return inspect(name);
}

async function reap() {
  for (const c of await listLabs()) {
    const info = await inspect(c.Names);
    if (info?.expiresAt && new Date(info.expiresAt) < new Date()) {
      await docker("rm", "-f", c.Names).catch(() => {});
      console.log(`reaped ${c.Names}`);
    }
  }
}
setInterval(() => reap().catch((e) => console.error("reap", e.message)), 60_000);

const send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/v1/health") return send(res, 200, { ok: true });
    if (!authed(req)) return send(res, 401, { error: "unauthorized" });
    const m = url.pathname.match(/^\/v1\/instances(?:\/([a-z0-9-]+))?$/);
    if (!m) return send(res, 404, { error: "not found" });
    if (req.method === "POST" && !m[1]) {
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 10_000) return send(res, 413, { error: "too large" });
      }
      const { template, owner } = JSON.parse(raw || "{}");
      return send(res, 200, await create(String(template), String(owner)));
    }
    if (req.method === "GET" && m[1]) {
      const info = await inspect(m[1]);
      return info ? send(res, 200, info) : send(res, 404, { error: "not found" });
    }
    if (req.method === "DELETE" && m[1]) {
      if (!m[1].startsWith("ictf-")) return send(res, 400, { error: "bad id" });
      await docker("rm", "-f", m[1]).catch(() => {});
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: "method not allowed" });
  } catch (e) {
    console.error(e);
    return send(res, e.status ?? 500, { error: e.status ? e.message : "internal error" });
  }
}).listen(PORT, () => console.log(`Instant-CTF orchestrator on :${PORT}`));
