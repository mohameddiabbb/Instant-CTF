import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { labInstances, type Environment } from "@/db/schema";

/**
 * Challenge infrastructure adapter.
 *
 * Vercel cannot run the Docker labs (the PHP portal, MariaDB, the privesc box).
 * They run on a separate Docker host. The platform only needs to know:
 *   - where students should point their tools (a URL), and
 *   - whether that lab is reachable right now.
 *
 * Two kinds are supported:
 *   static        one shared lab at a fixed URL (the original event setup:
 *                 `docker compose -f docker-compose.full.yml up` on a lab server)
 *   orchestrated  one lab per student, started on demand by an external
 *                 orchestrator service (see deployment/orchestrator/)
 *
 * Every call has a short timeout and failures are reported as "offline", so
 * the platform (challenges, flags, scoreboard) keeps working without the labs.
 */

export type LabStatus = "online" | "offline" | "unknown" | "not-configured";

export type LabView = {
  status: LabStatus;
  url: string | null;
  detail?: string;
  expiresAt?: string | null;
  canLaunch: boolean;
  canReset: boolean;
};

const TIMEOUT_MS = 3500;
const STATUS_TTL_MS = 30_000;
const statusCache = new Map<string, { at: number; status: LabStatus; detail?: string }>();

function orchestratorConfig() {
  const url = process.env.ORCHESTRATOR_URL?.replace(/\/+$/, "");
  const token = process.env.ORCHESTRATOR_TOKEN;
  return url && token ? { url, token } : null;
}

async function timedFetch(url: string, init: RequestInit = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, redirect: "manual", cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

/** Health probe of a lab URL. Any HTTP answer below 500 counts as reachable. */
export async function probe(baseUrl: string, healthPath = "/"): Promise<{ status: LabStatus; detail?: string }> {
  const key = baseUrl + "|" + healthPath;
  const hit = statusCache.get(key);
  if (hit && Date.now() - hit.at < STATUS_TTL_MS) return hit;
  let result: { status: LabStatus; detail?: string };
  try {
    const target = new URL(healthPath || "/", baseUrl);
    if (target.protocol !== "http:" && target.protocol !== "https:") throw new Error("bad protocol");
    const res = await timedFetch(target.toString(), { method: "GET" });
    result = res.status < 500 ? { status: "online" } : { status: "offline", detail: `HTTP ${res.status}` };
  } catch (e) {
    result = { status: "offline", detail: e instanceof Error && e.name === "AbortError" ? "timeout" : "unreachable" };
  }
  statusCache.set(key, { at: Date.now(), ...result });
  return result;
}

async function orchestrator(path: string, init: RequestInit = {}) {
  const cfg = orchestratorConfig();
  if (!cfg) throw new Error("Orchestrator not configured");
  const res = await timedFetch(cfg.url + path, {
    ...init,
    headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Orchestrator HTTP ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

/** What a given student should see for a lab. */
export async function labViewFor(env: Environment | null, userId: number, withProbe = true): Promise<LabView> {
  if (!env || env.kind === "none" || !env.enabled) {
    return { status: "not-configured", url: null, canLaunch: false, canReset: false };
  }
  if (env.kind === "static") {
    if (!env.baseUrl) return { status: "not-configured", url: null, canLaunch: false, canReset: false };
    // An empty health path means "do not probe" (e.g. a lab on a private LAN Vercel cannot reach).
    const p = withProbe && env.healthPath ? await probe(env.baseUrl, env.healthPath) : { status: "unknown" as const };
    return { ...p, url: env.baseUrl, canLaunch: false, canReset: false };
  }
  // orchestrated
  if (!orchestratorConfig()) {
    return { status: "not-configured", url: null, detail: "Lab orchestrator is not configured", canLaunch: false, canReset: false };
  }
  const db = await getDb();
  const [inst] = await db
    .select()
    .from(labInstances)
    .where(and(eq(labInstances.userId, userId), eq(labInstances.environmentId, env.id)))
    .limit(1);
  if (!inst || (inst.expiresAt && inst.expiresAt < new Date())) {
    return { status: "offline", url: null, detail: "No lab running", canLaunch: true, canReset: false };
  }
  const p = withProbe && env.healthPath ? await probe(inst.url, env.healthPath) : { status: "unknown" as const };
  return { ...p, url: inst.url, expiresAt: inst.expiresAt?.toISOString() ?? null, canLaunch: false, canReset: true };
}

/** Ask the orchestrator for this student's own lab (idempotent on its side). */
export async function launchLab(env: Environment, userId: number) {
  if (env.kind !== "orchestrated" || !env.template) throw new Error("This lab cannot be launched on demand");
  const data = await orchestrator("/v1/instances", {
    method: "POST",
    body: JSON.stringify({ template: env.template, owner: `user-${userId}` }),
  });
  const url = String(data.url ?? "");
  const externalId = String(data.id ?? "");
  if (!/^https?:\/\//.test(url) || !externalId) throw new Error("Orchestrator returned an invalid instance");
  const expiresAt = data.expiresAt ? new Date(String(data.expiresAt)) : null;
  const db = await getDb();
  await db
    .insert(labInstances)
    .values({ userId, environmentId: env.id, externalId, url, expiresAt })
    .onConflictDoUpdate({
      target: [labInstances.userId, labInstances.environmentId],
      set: { externalId, url, expiresAt, createdAt: new Date() },
    });
  statusCache.clear();
}

/** Destroy this student's lab so the next launch starts clean. */
export async function resetLab(env: Environment, userId: number) {
  const db = await getDb();
  const [inst] = await db
    .select()
    .from(labInstances)
    .where(and(eq(labInstances.userId, userId), eq(labInstances.environmentId, env.id)))
    .limit(1);
  if (!inst) return;
  try {
    await orchestrator(`/v1/instances/${encodeURIComponent(inst.externalId)}`, { method: "DELETE" });
  } finally {
    await db.delete(labInstances).where(eq(labInstances.id, inst.id));
    statusCache.clear();
  }
}

export function orchestratorConfigured() {
  return orchestratorConfig() !== null;
}

/** Replace {target} in a challenge description with the lab URL students should use. */
export function renderDescription(description: string, url: string | null) {
  return description.replaceAll("{target}", url ?? "(lab address announced by your instructor)");
}
