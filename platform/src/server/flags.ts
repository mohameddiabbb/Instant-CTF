import { createHash, timingSafeEqual } from "node:crypto";

/** Flags are compared after trimming surrounding whitespace, like CTFd static flags. */
export function normalizeFlag(input: string, caseSensitive: boolean) {
  const trimmed = input.trim();
  return caseSensitive ? trimmed : trimmed.toLowerCase();
}

/** Hex SHA-256 of the normalized flag. Only this digest is stored in the database. */
export function flagDigest(flag: string, caseSensitive = true) {
  return createHash("sha256").update(normalizeFlag(flag, caseSensitive), "utf8").digest("hex");
}

/** Short masked preview for admins, e.g. "INSTANT{ro…s}" — never the full value. */
export function flagPreview(flag: string) {
  const f = flag.trim();
  if (f.length <= 12) return f.slice(0, 2) + "…";
  return f.slice(0, 10) + "…" + f.slice(-2);
}

export type StoredFlag = { digest: string; caseSensitive: boolean };

/** Constant-time comparison of a submission against every accepted flag. */
export function matchesAnyFlag(submitted: string, stored: StoredFlag[]) {
  let ok = false;
  for (const f of stored) {
    const a = Buffer.from(flagDigest(submitted, f.caseSensitive), "hex");
    const b = Buffer.from(f.digest, "hex");
    if (a.length === b.length && timingSafeEqual(a, b)) ok = true;
  }
  return ok;
}
