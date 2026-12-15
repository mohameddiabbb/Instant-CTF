import { eq } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db/client";
import { settings } from "@/db/schema";

export type CtfSettings = {
  ctfName: string;
  tagline: string;
  /** ISO strings or null. Submissions are only accepted between start and end. */
  startAt: string | null;
  endAt: string | null;
  /** Solves after this time are hidden from the public scoreboard. */
  freezeAt: string | null;
  registrationOpen: boolean;
  scoreboardPublic: boolean;
  /** Wrong submissions allowed per user per minute (CTFd default: 10). */
  wrongSubmissionsPerMinute: number;
  announcement: string;
};

export const DEFAULT_SETTINGS: CtfSettings = {
  ctfName: "Instant Academy CTF",
  tagline: "Hack the Instant Portal, get a shell, become root. Flags look like INSTANT{...}.",
  startAt: null,
  endAt: null,
  freezeAt: null,
  registrationOpen: false,
  scoreboardPublic: true,
  wrongSubmissionsPerMinute: 10,
  announcement: "",
};

export const getSettings = cache(async (): Promise<CtfSettings> => {
  const db = await getDb();
  const rows = await db.select().from(settings);
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value;
  return out as CtfSettings;
});

export async function saveSettings(patch: Partial<CtfSettings>) {
  const db = await getDb();
  for (const [key, value] of Object.entries(patch)) {
    if (!(key in DEFAULT_SETTINGS)) continue;
    if (value === null || value === undefined) {
      // Unset = back to the default (all nullable settings default to null).
      await db.delete(settings).where(eq(settings.key, key));
      continue;
    }
    await db
      .insert(settings)
      .values({ key, value: value as never, updatedAt: new Date() })
      .onConflictDoUpdate({ target: settings.key, set: { value: value as never, updatedAt: new Date() } });
  }
}

export async function deleteSetting(key: string) {
  const db = await getDb();
  await db.delete(settings).where(eq(settings.key, key));
}

export type CtfPhase = "not-started" | "running" | "ended";

export function ctfPhase(s: CtfSettings, now = new Date()): CtfPhase {
  if (s.startAt && now < new Date(s.startAt)) return "not-started";
  if (s.endAt && now > new Date(s.endAt)) return "ended";
  return "running";
}

export function freezeTime(s: CtfSettings): Date | null {
  return s.freezeAt ? new Date(s.freezeAt) : null;
}
