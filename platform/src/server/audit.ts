import { getDb } from "@/db/client";
import { auditLog } from "@/db/schema";

/** Records admin and security-relevant actions. Never put passwords or flags in `detail`. */
export async function audit(actorId: number | null, action: string, detail: Record<string, unknown> = {}) {
  try {
    const db = await getDb();
    await db.insert(auditLog).values({ actorId, action, detail });
  } catch (e) {
    console.error("[audit] failed", e);
  }
}
