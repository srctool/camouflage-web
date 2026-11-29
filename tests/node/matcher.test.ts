import { describe, expect, it } from "vitest";
import { camoMatch } from "@srctool/camouflage-core";

const marked = (query: string, text: string, kind?: Parameters<typeof camoMatch>[2]) => {
  const match = camoMatch(query, text, kind);
  return match === null ? null : match.ranges.map(([a, b]) => text.slice(a, b));
};

describe("camoMatch", () => {
  it("takes a prefix, then a substring, then camel humps", () => {
    expect(marked("fea", "featureLogin")).toEqual(["fea"]);
    expect(marked("login", "featureLogin")).toEqual(["Login"]);
    expect(marked("fLog", "featureLogin")).toEqual(["f", "Log"]);
    expect(marked("mb", "main-branch")).toEqual(["m", "b"]);
    expect(marked("fog", "featureLogin")).toBeNull();
  });

  it("ignores case and accents and keeps the text's own indices", () => {
    expect(marked("cafe", "Café au lait")).toEqual(["Café"]);
    expect(marked("ÉT", "etape")).toEqual(["et"]);
  });

  it("matches everything with an empty query, and only its kind when one is asked", () => {
    expect(camoMatch("", "x")).toEqual({ ranges: [], score: 0 });
    expect(camoMatch("ture", "feature", "prefix")).toBeNull();
    expect(camoMatch("fl", "featureLogin", "substring")).toBeNull();
  });

  it("ranks fuzzy matches by word starts and runs", () => {
    const score = (text: string) => camoMatch("gl", text, "fuzzy")?.score ?? -Infinity;
    expect(score("Git: Log")).toBeGreaterThan(score("Toggle"));
    expect(marked("gl", "Git: Log", "fuzzy")).toEqual(["G", "L"]);
    expect(camoMatch("lg", "Git", "fuzzy")).toBeNull();
  });

  it("matches ten thousand items quickly", () => {
    const items = Array.from({ length: 10000 }, (_, i) => `featureLoginScreen${i}`);
    const start = performance.now();
    const found = items.filter((item) => camoMatch("fls9", item, "fuzzy") !== null);
    expect(found.length).toBeGreaterThan(0);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
