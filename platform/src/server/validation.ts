import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "./auth/password";

export const usernameSchema = z
  .string()
  .trim()
  .min(2, "must be at least 2 characters")
  .max(32, "must be at most 32 characters")
  .regex(/^[A-Za-z0-9_.-]+$/, "use letters, numbers, dot, dash or underscore");

export const emailSchema = z
  .string()
  .trim()
  .max(254)
  .transform((v) => (v === "" ? null : v.toLowerCase()))
  .pipe(z.email("is not a valid email").nullable());

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `must be at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `must be at most ${PASSWORD_MAX} characters`);

export const displayNameSchema = z
  .string()
  .trim()
  .max(48)
  .transform((v) => (v === "" ? null : v));

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9_-]+$/, "use letters, numbers, dash or underscore");

export const flagSchema = z.string().trim().min(1, "is empty").max(256, "is too long");

export const idSchema = z.coerce.number().int().positive();

export const checkbox = (v: FormDataEntryValue | null) => v === "on" || v === "true" || v === "1";

/** Empty string -> null, otherwise a valid ISO date. Accepts <input type="datetime-local"> + tz offset. */
export const optionalDateSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "is not a valid date" });
      return z.NEVER;
    }
    return d.toISOString();
  });

export const httpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .transform((v) => (v === "" ? null : v.replace(/\/+$/, "")))
  .refine((v) => v === null || /^https?:\/\/[^\s]+$/i.test(v), "must start with http:// or https://");
