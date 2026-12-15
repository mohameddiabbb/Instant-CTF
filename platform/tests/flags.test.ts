import { describe, expect, it } from "vitest";
import { flagDigest, flagPreview, matchesAnyFlag } from "@/server/flags";

describe("flag validation", () => {
  const stored = [{ digest: flagDigest("INSTANT{robots_know_the_secrets}"), caseSensitive: true }];

  it("accepts the exact flag, ignoring surrounding whitespace", () => {
    expect(matchesAnyFlag("INSTANT{robots_know_the_secrets}", stored)).toBe(true);
    expect(matchesAnyFlag("  INSTANT{robots_know_the_secrets}\n", stored)).toBe(true);
  });

  it("is case sensitive by default, like the original CTFd flags", () => {
    expect(matchesAnyFlag("instant{robots_know_the_secrets}", stored)).toBe(false);
  });

  it("supports case-insensitive flags and multiple accepted flags", () => {
    const multi = [
      { digest: flagDigest("INSTANT{a}"), caseSensitive: true },
      { digest: flagDigest("INSTANT{B}", false), caseSensitive: false },
    ];
    expect(matchesAnyFlag("INSTANT{a}", multi)).toBe(true);
    expect(matchesAnyFlag("instant{b}", multi)).toBe(true);
    expect(matchesAnyFlag("INSTANT{c}", multi)).toBe(false);
  });

  it("rejects everything when no flag is configured", () => {
    expect(matchesAnyFlag("INSTANT{x}", [])).toBe(false);
  });

  it("never exposes the whole flag in previews", () => {
    const p = flagPreview("INSTANT{robots_know_the_secrets}");
    expect(p).not.toContain("robots_know_the_secrets");
    expect(p.startsWith("INSTANT{")).toBe(true);
  });
});
