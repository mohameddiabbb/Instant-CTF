import { headers } from "next/headers";

/** Client IP as reported by Vercel's edge (x-forwarded-for first hop) or a local fallback. */
export async function clientIp() {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim().slice(0, 64);
  return (h.get("x-real-ip") ?? "local").slice(0, 64);
}

export async function userAgent() {
  return ((await headers()).get("user-agent") ?? "").slice(0, 256);
}

/**
 * CSRF defence in depth. Next.js already rejects Server Actions whose Origin
 * does not match the Host; this repeats the check explicitly for every
 * state-changing action and route handler.
 */
export async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin || !host) throw new SecurityError("Missing origin");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new SecurityError("Bad origin");
  }
  if (originHost !== host) throw new SecurityError("Cross-site request blocked");
}

export class SecurityError extends Error {}
