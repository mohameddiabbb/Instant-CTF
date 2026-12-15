// Local test server: serves public/ like Vercel, everything else via the handler.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { handle } from "./lib/app.mjs";

const PUB = join(import.meta.dirname, "public");
const port = Number(process.env.PORT || 3200);
createServer(async (req, res) => {
  const p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (p.startsWith("/assets/")) {
    try {
      const data = await readFile(join(PUB, p));
      res.writeHead(200, { "content-type": "text/css" });
      return res.end(data);
    } catch { /* fall through */ }
  }
  return handle(req, res);
}).listen(port, "127.0.0.1", () => console.log(`lab on http://127.0.0.1:${port}`));
