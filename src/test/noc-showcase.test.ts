import { describe, expect, it } from "vitest";
import { nocWorkingPages } from "@/lib/noc";

describe("nocWorkingPages", () => {
  it("includes every working station, even when its reading is older than the live window", () => {
    const rows = [
      ...Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, fresh: true, state: "ok" })),
      { id: "stopped", fresh: true, state: "offline" },
      { id: "stale", fresh: false, state: "ok" },
    ];
    const pages = nocWorkingPages(rows);
    expect(pages.map((p) => p.length)).toEqual([4, 3]);
    expect(pages.flat().map((s) => s.id)).not.toContain("stopped");
    expect(pages.flat().map((s) => s.id)).toContain("stale");
  });
  it("splits every working station into groups of four without duplicates", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ id: i, fresh: true, state: "ok" }));
    const pages = nocWorkingPages(rows);
    expect(pages.map((p) => p.length)).toEqual([4, 4, 2]);
    expect(pages.flat()).toEqual(rows);
  });
});
