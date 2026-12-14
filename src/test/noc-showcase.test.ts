import { describe, expect, it } from "vitest";
import { nocWorkingPages } from "@/lib/noc";

describe("nocWorkingPages", () => {
  it("rotates only fresh working stations, five per page", () => {
    const rows = [
      ...Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, fresh: true, state: "ok" })),
      { id: "stopped", fresh: true, state: "offline" },
      { id: "stale", fresh: false, state: "ok" },
    ];
    const pages = nocWorkingPages(rows);
    expect(pages.map((p) => p.length)).toEqual([5, 1]);
    expect(pages.flat().map((s) => s.id)).not.toContain("stopped");
    expect(pages.flat().map((s) => s.id)).not.toContain("stale");
  });
});
