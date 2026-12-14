import { describe, expect, it } from "vitest";
import { mapCity } from "@/components/monitoring/NocShowcase";

describe("mapCity", () => {
  it("lights the governorate and keeps the area in the label", () => {
    expect(mapCity("خمر_عمران")).toEqual({ point: "عمران", label: "خمر-عمران" });
    expect(mapCity("سعوان_صنعاء")).toEqual({ point: "صنعاء", label: "سعوان-صنعاء" });
    expect(mapCity("باجل_الحديدة")?.point).toBe("الحديدة");
  });
  it("maps the capital to Sanaa", () => {
    expect(mapCity("أمانة العاصمة")).toEqual({ point: "صنعاء", label: "أمانة العاصمة" });
  });
  it("ignores empty cities", () => {
    expect(mapCity("")).toBeNull();
  });
});
