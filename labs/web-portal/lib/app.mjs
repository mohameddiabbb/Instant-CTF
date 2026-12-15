// Instant Portal — Vercel web lab. DELIBERATELY VULNERABLE TRAINING APP.
// Port of challenges/web-app/src (PHP), web challenges only. The code-execution
// and SSRF challenges (W12–W14, N3, Foothold) are intentionally NOT included.
import { createHmac, timingSafeEqual } from "node:crypto";
import { posix } from "node:path";
import { flag } from "./flags.mjs";
import { q, vulnQuery } from "./db.mjs";

// ---------------------------------------------------------------- helpers
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    if (!k || k in out) continue;
    try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { out[k] = part.slice(i + 1).trim(); }
  }
  return out;
}

class Ctx {
  constructor(req, body) {
    this.req = req;
    this.url = new URL(req.url, "http://lab.local");
    this.path = this.url.pathname;
    this.method = req.method;
    this.query = this.url.searchParams;
    this.cookies = parseCookies(req.headers.cookie);
    this.form = new URLSearchParams(body);
    this.status = 200;
    this.headers = { "content-type": "text/html; charset=utf-8" };
    this.setCookies = [];
  }
  setCookie(name, value, { expire = false } = {}) {
    let c = `${name}=${encodeURIComponent(value)}; Path=/; SameSite=Lax`;
    if (expire) c += "; Max-Age=0";
    this.setCookies.push(c);
  }
  redirect(to) {
    this.status = 302;
    this.headers.location = to;
    return "";
  }
}

// ------------------------------------------------------------------ auth
async function currentUser(ctx) {
  if (!("uid" in ctx.cookies)) return null;
  const uid = parseInt(ctx.cookies.uid, 10) || 0;
  const [row] = await q("SELECT * FROM users WHERE id = $1", [uid]);
  if (!row) return null;
  if (ctx.cookies.role) row.role = ctx.cookies.role;
  return row;
}
const isAdmin = (u) => !!u && u.role === "admin";

// ------------------------------------------------------------------ layout
function layout(ctx, u, title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/assets/style.css">
</head>
<body>
<header>
  <a class="brand" href="/index.php">Instant<span>Portal</span></a>
  <nav>
    <a href="/products.php">Products</a>
    <a href="/search.php">Search</a>
    <a href="/feedback.php">Feedback</a>
    <a href="/download.php">Documents</a>
    ${u
      ? `<a href="/dashboard.php">Dashboard</a>
      <a href="/profile.php">Profile</a>
      ${isAdmin(u) ? '<a href="/admin/index.php">Admin</a>' : ""}
      <a href="/logout.php">Logout (${esc(u.username)})</a>`
      : '<a href="/login.php">Login</a>'}
  </nav>
</header>
<main>
${body}
</main>
<footer>Instant Portal — internal use only — v1.0</footer>
</body>
</html>`;
}

// ------------------------------------------------------------------- JWT
const b64url = (b) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlDec = (s) => Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
const JWT_SECRET = "secret";
function jwtIssue(payload) {
  const h = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = b64url(JSON.stringify(payload));
  const s = b64url(createHmac("sha256", JWT_SECRET).update(`${h}.${p}`).digest());
  return `${h}.${p}.${s}`;
}
function jwtVerify(tok) {
  const parts = String(tok).split(".");
  if (parts.length < 2) return null;
  const [h, p] = parts;
  let head, pay;
  try { head = JSON.parse(b64urlDec(h)); pay = JSON.parse(b64urlDec(p)); } catch { return null; }
  if (head && typeof head.alg === "string" && head.alg.toLowerCase() === "none") return pay;
  if (parts.length === 3) {
    const calc = Buffer.from(b64url(createHmac("sha256", JWT_SECRET).update(`${h}.${p}`).digest()));
    const got = Buffer.from(parts[2]);
    if (calc.length === got.length && timingSafeEqual(calc, got)) return pay;
  }
  return null;
}

// ---------------------------------------------------- simulated file system
// Path traversal is simulated: the "disk" is this fixed map, never the real
// server file system, so no real file or environment variable can be read.
const DOCS_BASE = "/var/www/html/docs/";
function vfs() {
  return {
    "/var/www/html/docs/welcome.txt":
      "Welcome to the Instant Portal document viewer.\nUse ?file=welcome.txt to open a document.\n",
    "/var/www/html/docs/handbook.txt": "Instant Academy staff handbook (draft).\nSee your manager for the latest version.\n",
    "/var/www/private/flag_lfi.txt": `${flag("W11")}\n`,
    "/var/www/html/includes/db_config.php":
      "<?php\n$DB_HOST = getenv('DB_HOST') ?: '127.0.0.1';\n$DB_NAME = getenv('DB_NAME') ?: 'instant_portal';\n$DB_USER = getenv('DB_USER') ?: 'webadmin';\n$DB_PASS = getenv('DB_PASS') ?: 'SpeedForce_2026!';\n",
    "/var/www/html/robots.txt": robotsTxt(),
    "/var/www/html/index.php": "<?php $page_title = 'Instant Portal'; require_once __DIR__ . '/includes/header.php'; ?>\n",
    "/etc/hostname": "instant-portal\n",
    "/etc/hosts": "127.0.0.1\tlocalhost\n127.0.1.1\tinstant-portal\n",
    "/etc/issue": "Ubuntu 22.04.4 LTS \\n \\l\n",
    "/etc/passwd": [
      "root:x:0:0:root:/root:/bin/bash",
      "daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin",
      "bin:x:2:2:bin:/bin:/usr/sbin/nologin",
      "sys:x:3:3:sys:/dev:/usr/sbin/nologin",
      "www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin",
      "mysql:x:101:102:MySQL Server,,,:/nonexistent:/bin/false",
      "sshd:x:102:65534::/run/sshd:/usr/sbin/nologin",
      "devops:x:1000:1000:Instant DevOps,,,:/home/devops:/bin/bash",
      "",
    ].join("\n"),
  };
}
function robotsTxt() {
  return `User-agent: *\nDisallow: /admin/\nDisallow: /backup/\nDisallow: /download.php\n# ${flag("W1")}\n`;
}

// ------------------------------------------------- admin bot + collector
// The lab has no internet access. The "admin" reviews new feedback right
// away; if a comment carries an active payload, the admin's session cookie is
// delivered to the lab's own request catcher (/collector.php), in the bucket
// named by the payload's k= parameter (or "default").
const collector = new Map(); // bucket -> [lines]
const ADMIN_COOKIE = () => `session=${flag("W9")}`;
function collect(bucket, line) {
  const key = String(bucket || "default").slice(0, 64);
  const list = collector.get(key) ?? [];
  list.push(line);
  while (list.length > 50) list.shift();
  collector.set(key, list);
  while (collector.size > 500) collector.delete(collector.keys().next().value);
}
async function adminBotReview() {
  const rows = await q("SELECT id, message FROM feedback WHERE reviewed = 0");
  for (const row of rows) {
    const m = String(row.message);
    const active = /<script|onerror|onload|document\.cookie/i.test(m);
    if (active) {
      let bucket = "default";
      const mm = m.match(/https?:\/\/[^\s'"<>()]+/i);
      if (mm) {
        try { bucket = new URL(mm[0]).searchParams.get("k") || "default"; } catch { /* keep default */ }
      }
      collect(bucket, `${new Date().toISOString()}  ${ADMIN_COOKIE()}`);
    }
    await q("UPDATE feedback SET reviewed = 1 WHERE id = $1", [row.id]);
  }
}

// ------------------------------------------------------------------ pages
const forbidden = (ctx, u) => {
  ctx.status = 403;
  return layout(ctx, u, "Admin", '<h1>403 Forbidden</h1><div class="card"><p>This area is restricted to administrators.</p></div>');
};

const routes = {
  async "/index.php"(ctx, u) {
    return layout(ctx, u, "Instant Portal", `<h1>Welcome to the Instant Portal</h1>
<p class="muted">The Instant Academy employee &amp; student portal — licenses, invoices, feedback and tools.</p>
<div class="card">
  <h2>Account</h2>
  ${u
    ? `<p>Signed in as <b>${esc(u.username)}</b>. Go to your <a href="/dashboard.php">dashboard</a>.</p>`
    : '<p>Please <a href="/login.php">log in</a> to access your dashboard, invoices and profile.</p>'}
</div>`);
  },

  async "/login.php"(ctx, u) {
    let error = null;
    if (ctx.method === "POST") {
      const user = ctx.form.get("username") ?? "";
      const pass = ctx.form.get("password") ?? "";
      const r = await vulnQuery(`SELECT * FROM users WHERE username = '${user}' AND password = '${pass}'`);
      const row = r.rows?.[0];
      if (row) {
        ctx.setCookie("uid", String(row.id));
        ctx.setCookie("role", String(row.role));
        if (String(row.password) !== pass) {
          return layout(ctx, row, "Login", `<h1>Signed in</h1><div class="card"><p>Welcome back, ${esc(row.username)}.</p>
<p class="muted">Account reference: <code>${esc(flag("W6"))}</code></p>
<p><a href="/dashboard.php">Continue to your dashboard</a>.</p></div>`);
        }
        return ctx.redirect("/dashboard.php");
      }
      error = "Invalid username or password.";
    }
    return layout(ctx, u, "Login", `<h1>Sign in</h1>
<div class="card">
  ${error ? `<div class="err">${esc(error)}</div>` : ""}
  <form method="post">
    <label>Username</label><input name="username" autocomplete="off">
    <label>Password</label><input name="password" type="password" autocomplete="off">
    <button type="submit">Log in</button>
  </form>
</div>`);
  },

  async "/logout.php"(ctx) {
    ctx.setCookie("uid", "", { expire: true });
    ctx.setCookie("role", "", { expire: true });
    return ctx.redirect("/index.php");
  },

  async "/dashboard.php"(ctx, u) {
    if (!u) return ctx.redirect("/login.php");
    const rows = await q("SELECT * FROM invoices WHERE user_id = $1 ORDER BY id", [u.id]);
    return layout(ctx, u, "Dashboard", `<h1>Dashboard</h1>
<div class="card">
  <p>Signed in as <b>${esc(u.username)}</b> (role: ${esc(u.role)}).</p>
  ${isAdmin(u) ? '<p class="muted">Administrator tools are in the <a href="/admin/index.php">Admin area</a>.</p>' : ""}
  <h2>Your invoices</h2>
  <table><tr><th>ID</th><th>Customer</th><th>Amount</th></tr>
  ${rows.map((r) => `<tr><td><a href="/invoice.php?id=${r.id}">#${r.id}</a></td><td>${esc(r.customer)}</td><td>${esc(r.amount)}</td></tr>`).join("")}
  </table>
</div>`);
  },

  async "/invoice.php"(ctx, u) {
    if (!u) return ctx.redirect("/login.php");
    const id = parseInt(ctx.query.get("id") ?? "0", 10) || 0;
    const [inv] = await q("SELECT * FROM invoices WHERE id = $1", [id]);
    return layout(ctx, u, "Invoice", `<h1>Invoice #${id}</h1>
<div class="card">
  ${!inv ? "<p>No such invoice.</p>" : `<table>
    <tr><th>Customer</th><td>${esc(inv.customer)}</td></tr>
    <tr><th>Amount</th><td>${esc(inv.amount)}</td></tr>
    <tr><th>Notes</th><td>${esc(inv.notes)}</td></tr>
  </table>`}
</div>`);
  },

  async "/products.php"(ctx, u) {
    const term = ctx.query.get("q") ?? "";
    const r = await vulnQuery(`SELECT id, name, price FROM products WHERE name LIKE '%${term}%'`);
    return layout(ctx, u, "Products", `<h1>Product catalogue</h1>
<div class="card">
  <form method="get"><label>Search products</label>
    <input name="q" value="${esc(term)}" placeholder="license">
    <button type="submit">Search</button></form>
  ${r.error
    ? `<div class="err">Database error: ${esc(r.error)}</div>`
    : `<table><tr><th>ID</th><th>Name</th><th>Price</th></tr>
    ${r.rows.map((row) => { const v = Object.values(row); return `<tr><td>${esc(v[0])}</td><td>${esc(v[1])}</td><td>${esc(v[2])}</td></tr>`; }).join("")}</table>`}
</div>`);
  },

  async "/search.php"(ctx, u) {
    const term = ctx.query.get("q") ?? "";
    ctx.setCookie("portal_prefs", flag("W8"));
    return layout(ctx, u, "Search", `<h1>Quick search</h1>
<div class="card">
  <form method="get"><label>Search the portal</label>
    <input name="q" value="${esc(term)}">
    <button type="submit">Go</button></form>
  ${term !== "" ? `<p>You searched for: ${term}</p>` : ""}
</div>`);
  },

  async "/feedback.php"(ctx, u) {
    let saved = false;
    if (ctx.method === "POST") {
      const author = u ? u.username : "anon";
      const message = (ctx.form.get("message") ?? "").slice(0, 2000);
      await q("INSERT INTO feedback (author, message, reviewed) VALUES ($1, $2, 0)", [author, message]);
      await q("DELETE FROM feedback WHERE id NOT IN (SELECT id FROM feedback ORDER BY id DESC LIMIT 40)");
      await adminBotReview();
      saved = true;
    }
    const rows = await q("SELECT * FROM feedback ORDER BY id DESC LIMIT 25");
    return layout(ctx, u, "Feedback", `<h1>Feedback</h1>
<div class="card">
  ${saved ? '<div class="ok">Thanks! An administrator will review your feedback shortly.</div>' : ""}
  <form method="post"><label>Leave feedback</label>
    <textarea name="message" rows="3"></textarea>
    <button type="submit">Submit</button></form>
</div>
<div class="card"><h2>Recent feedback</h2>
  ${rows.map((r) => `<p><b>${esc(r.author)}:</b> ${r.message}</p>`).join("\n  ")}
</div>`);
  },

  async "/collector.php"(ctx) {
    const c = ctx.query.get("c");
    const k = ctx.query.get("k") || "default";
    if (c !== null) {
      collect(k, `${new Date().toISOString()}  ${c.slice(0, 500)}`);
      ctx.headers["content-type"] = "image/gif";
      return Buffer.from("R0lGODlhAQABAAAAACwAAAAAAQABAAA=", "base64");
    }
    ctx.headers["content-type"] = "text/plain; charset=utf-8";
    const list = collector.get(String(k).slice(0, 64));
    return list?.length ? list.join("\n") + "\n" : "(empty)\n";
  },

  async "/download.php"(ctx, u) {
    const file = ctx.query.get("file") ?? "";
    let content = null, err = null;
    if (file !== "") {
      const target = file.includes("\0") ? null : posix.normalize(DOCS_BASE + file);
      const data = target ? vfs()[target] : undefined;
      if (data === undefined) err = "File not found."; else content = data;
    }
    return layout(ctx, u, "Documents", `<h1>Document viewer</h1>
<div class="card">
  <form method="get"><label>File name</label>
    <input name="file" value="${esc(file)}" placeholder="welcome.txt">
    <button type="submit">View</button></form>
  ${err ? `<div class="err">${esc(err)}</div>` : ""}
  ${content !== null ? `<h2>${esc(file)}</h2>\n    <pre>${esc(content)}</pre>` : ""}
</div>`);
  },

  async "/profile.php"(ctx, u) {
    if (!u) return ctx.redirect("/login.php");
    return layout(ctx, u, "Profile", `<h1>Your profile</h1>
<div class="card">
  <p><b>${esc(u.username)}</b> — ${esc(u.email ?? "")}</p>
  <p class="muted">Avatar uploads are disabled on this server.</p>
</div>`);
  },

  async "/api.php"(ctx, u) {
    let tok = ctx.cookies.api_token ?? "";
    if (u && !("api_token" in ctx.cookies)) {
      tok = jwtIssue({ user: u.username, role: u.role });
      ctx.setCookie("api_token", tok);
      tok = ""; // PHP only sees the cookie on the next request
    }
    const pay = tok ? jwtVerify(tok) : null;
    return layout(ctx, u, "API Access", `<h1>Portal API access</h1>
<div class="card">
  <p class="muted">Your API token is stored in the <code>api_token</code> cookie.</p>
  ${pay && pay.role === "admin"
    ? `<h2>Response</h2>\n    <pre>{\n  "status": "ok",\n  "role": "admin",\n  "api_key": "${esc(flag("W10"))}"\n}</pre>`
    : `<p>Current token role: <b>${esc(pay?.role ?? "(none)")}</b>.\n       This endpoint requires an admin token.</p>`}
</div>`);
  },

  async "/admin/index.php"(ctx, u) {
    if (!isAdmin(u)) return forbidden(ctx, u);
    return layout(ctx, u, "Admin", `<h1>Administrator area</h1>
<div class="card">
  <p>Welcome, administrator.</p>
  <p class="muted">Internal maintenance key: <code>${esc(flag("W5"))}</code></p>
</div>`);
  },

  async "/robots.txt"(ctx) {
    ctx.headers["content-type"] = "text/plain; charset=utf-8";
    return robotsTxt();
  },

  async "/backup/"(ctx) {
    return `<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 3.2 Final//EN">
<html><head><title>Index of /backup</title></head><body>
<h1>Index of /backup</h1>
<table><tr><th>Name</th><th>Last modified</th><th>Size</th></tr>
<tr><td><a href="/">Parent Directory</a></td><td>&nbsp;</td><td>-</td></tr>
<tr><td><a href="config.php.bak">config.php.bak</a></td><td>2026-11-28 09:14</td><td>180</td></tr>
</table><address>Apache/2.4.62 (Debian) Server</address></body></html>`;
  },
  async "/backup/config.php.bak"(ctx) {
    ctx.headers["content-type"] = "application/x-trash";
    return `; Instant Portal configuration backup\n; ${flag("W2")}\n\n[database]\nhost = 127.0.0.1\nname = instant_portal\nuser = webadmin\npass = SpeedForce_2026!\n`;
  },
};
routes["/"] = routes["/index.php"];
routes["/admin"] = (ctx) => ctx.redirect("/admin/");
routes["/admin/"] = routes["/admin/index.php"];
routes["/backup"] = (ctx) => ctx.redirect("/backup/");

async function notFound(ctx, u) {
  ctx.status = 404;
  return layout(ctx, u, "Not found", `<h1>404 — Not found</h1><div class="card"><p>That page doesn't exist.</p></div>`);
}

// ---------------------------------------------------------------- handler
async function readBody(req) {
  if (req.method !== "POST") return "";
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 64 * 1024) break;
    chunks.push(chunk);
  }
  const ct = String(req.headers["content-type"] || "");
  return ct.includes("application/x-www-form-urlencoded") ? Buffer.concat(chunks).toString("utf8") : "";
}

export async function handle(req, res) {
  try {
    const body = await readBody(req);
    const ctx = new Ctx(req, body);
    const route = routes[ctx.path];
    const needsUser = !["/robots.txt", "/backup/config.php.bak", "/collector.php", "/backup/"].includes(ctx.path);
    const u = needsUser ? await currentUser(ctx) : null;
    const out = route ? await route(ctx, u) : await notFound(ctx, u);
    if (ctx.setCookies.length) ctx.headers["set-cookie"] = ctx.setCookies;
    res.writeHead(ctx.status, ctx.headers);
    res.end(out);
  } catch (e) {
    console.error("[lab] error:", e?.message ?? e);
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/html; charset=utf-8" });
    res.end('<!doctype html><html><body style="font-family:sans-serif;background:#0f1420;color:#e6edf7;padding:40px"><h1>Something went wrong</h1><p>The request could not be completed. Please try again.</p></body></html>');
  }
}
