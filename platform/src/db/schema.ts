import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["student", "admin"]);
export const challengeStateEnum = pgEnum("challenge_state", ["visible", "hidden"]);
export const difficultyEnum = pgEnum("difficulty", ["beginner", "medium", "hard"]);
export const environmentKindEnum = pgEnum("environment_kind", ["static", "orchestrated", "none"]);

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    username: text("username").notNull(),
    email: text("email"),
    displayName: text("display_name"),
    passwordHash: text("password_hash").notNull(),
    role: roleEnum("role").notNull().default("student"),
    hidden: boolean("hidden").notNull().default(false),
    banned: boolean("banned").notNull().default(false),
    mustChangePassword: boolean("must_change_password").notNull().default(false),
    createdAt: ts("created_at").notNull().defaultNow(),
    lastLoginAt: ts("last_login_at"),
  },
  (t) => [
    uniqueIndex("users_username_lower_idx").on(sql`lower(${t.username})`),
    uniqueIndex("users_email_lower_idx").on(sql`lower(${t.email})`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    // SHA-256 of the random session token; the raw token only lives in the cookie.
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    expiresAt: ts("expires_at").notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** An externally hosted lab (Docker) that one or more challenges are played against. */
export const environments = pgTable("environments", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: environmentKindEnum("kind").notNull().default("static"),
  /** Public URL students use (static kind) — substituted for {target} in descriptions. */
  baseUrl: text("base_url"),
  /** Path the platform requests to check that the lab is reachable. */
  healthPath: text("health_path").notNull().default("/"),
  /** Orchestrator template name (orchestrated kind), e.g. "ctf-box". */
  template: text("template"),
  description: text("description").notNull().default(""),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const challenges = pgTable(
  "challenges",
  {
    id: serial("id").primaryKey(),
    /** Stable challenge identifier from the original event (W1, N3, ROOT, ...). */
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    difficulty: difficultyEnum("difficulty").notNull().default("beginner"),
    value: integer("value").notNull(),
    description: text("description").notNull(),
    state: challengeStateEnum("state").notNull().default("visible"),
    environmentId: integer("environment_id").references(() => environments.id, {
      onDelete: "set null",
    }),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Admin-only debrief notes. Never sent to students. */
    instructorNotes: text("instructor_notes").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("challenges_state_idx").on(t.state)],
);

/** Accepted flags. Only a SHA-256 digest is stored; the plaintext never reaches the database. */
export const flags = pgTable(
  "flags",
  {
    id: serial("id").primaryKey(),
    challengeId: integer("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    digest: text("digest").notNull(),
    caseSensitive: boolean("case_sensitive").notNull().default(true),
    /** First/last characters only, so admins can tell flags apart. */
    preview: text("preview").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("flags_challenge_idx").on(t.challengeId)],
);

export const hints = pgTable("hints", {
  id: serial("id").primaryKey(),
  challengeId: integer("challenge_id")
    .notNull()
    .references(() => challenges.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  content: text("content").notNull(),
  cost: integer("cost").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const hintUnlocks = pgTable(
  "hint_unlocks",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    hintId: integer("hint_id")
      .notNull()
      .references(() => hints.id, { onDelete: "cascade" }),
    cost: integer("cost").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("hint_unlocks_user_hint_idx").on(t.userId, t.hintId)],
);

export const submissions = pgTable(
  "submissions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    challengeId: integer("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    correct: boolean("correct").notNull(),
    /** What was typed, for wrong answers only (correct flags are never stored). */
    provided: text("provided"),
    ip: text("ip"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("submissions_user_idx").on(t.userId),
    index("submissions_challenge_idx").on(t.challengeId),
    index("submissions_created_idx").on(t.createdAt),
  ],
);

export const solves = pgTable(
  "solves",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    challengeId: integer("challenge_id")
      .notNull()
      .references(() => challenges.id, { onDelete: "cascade" }),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("solves_user_challenge_idx").on(t.userId, t.challengeId),
    index("solves_challenge_idx").on(t.challengeId),
  ],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: ts("window_start").notNull().defaultNow(),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: integer("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    detail: jsonb("detail").notNull().default({}),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

/** Per-student lab instances started through the orchestrator adapter. */
export const labInstances = pgTable(
  "lab_instances",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    environmentId: integer("environment_id")
      .notNull()
      .references(() => environments.id, { onDelete: "cascade" }),
    externalId: text("external_id").notNull(),
    url: text("url").notNull(),
    expiresAt: ts("expires_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("lab_instances_user_env_idx").on(t.userId, t.environmentId)],
);

export type User = typeof users.$inferSelect;
export type Challenge = typeof challenges.$inferSelect;
export type Environment = typeof environments.$inferSelect;
