import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NocShowcase } from "@/components/monitoring/NocShowcase";
import { nocSummary, type NocStation } from "@/lib/noc";
vi.mock("@/components/monitoring/station/PowerFlow", () => ({ PowerFlow: () => null }));
const now = Date.parse("2026-12-14T16:00:00Z");
const stations: NocStation[] = Array.from({ length: 10 }, (_, i) => ({
  id: `${i}`,
  name: `محطة ${i + 1}`,
  brand: "deye",
  seen: null,
  city: "",
  vital: false,
  alerts: [],
  reading: {
    ts: new Date(now).toISOString(),
    pv_kw: 10,
    load_kw: 5,
    grid_kw: 0,
    soc: 80,
    battery_v: 48,
    day_pv_kwh: 20,
  },
}));
const summary = nocSummary(stations, now);
function show(paused = false) {
  return render(<NocShowcase summary={summary} paused={paused} live onFocus={() => {}} />);
}
function advance(ms: number) {
  act(() => vi.advanceTimersByTime(ms));
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
describe("station rotation", () => {
  it.each([3, 4, 5, 6])("displays %i cards per group and rotates after ten seconds", (cardCount) => {
    render(<NocShowcase summary={summary} cardCount={cardCount} paused={false} live onFocus={() => {}} />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(cardCount);
    advance(9999);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
    advance(1);
    expect(screen.getByRole("heading", { name: `محطة ${cardCount + 1}` })).toBeInTheDocument();
  });
  it("starts at the first group and restarts the timer when the count changes", () => {
    const view = show();
    advance(15000);
    expect(screen.getByRole("heading", { name: "محطة 5" })).toBeInTheDocument();
    view.rerender(<NocShowcase summary={summary} cardCount={6} paused={false} live onFocus={() => {}} />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(6);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
    advance(9999);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
    advance(1);
    expect(screen.getByRole("heading", { name: "محطة 7" })).toBeInTheDocument();
  });
  it("pauses rotation while editing and retains slot sizing on the next group", () => {
    show();
    const card = screen.getByLabelText("بطاقة المحطة 1");
    fireEvent.keyDown(card, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "تكبير بطاقة المحطة 1" }));
    advance(20000);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "إنهاء التعديل" }));
    advance(10000);
    expect(screen.getByRole("heading", { name: "محطة 5" })).toBeInTheDocument();
    expect(screen.getByLabelText("بطاقة المحطة 1")).toHaveStyle({ transform: "translate(0px, 0px) scale(1.1)" });
  });
  it("excludes hidden cards from every group and restores them without losing totals", () => {
    const sample = stations.map((s, i) => ({ ...s, hidden: i === 0 }));
    const hiddenSummary = nocSummary(sample, now);
    const view = render(<NocShowcase summary={hiddenSummary} paused={false} live onFocus={() => {}} />);
    expect(hiddenSummary.pv).toBe(summary.pv);
    expect(hiddenSummary.rows).toHaveLength(10);
    for (let i = 0; i < 4; i++) {
      expect(screen.queryByRole("heading", { name: "محطة 1" })).toBeNull();
      advance(10000);
    }
    view.rerender(<NocShowcase summary={summary} paused={false} live onFocus={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "الصفحة 1" }));
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
  });
  it("shows four and switches only at ten seconds, includes the last group, then loops", () => {
    show();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
    advance(9999);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
    advance(1);
    expect(screen.getByRole("heading", { name: "محطة 5" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "محطة 1" })).toBeNull();
    advance(10000);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "محطة 10" })).toBeInTheDocument();
    advance(10000);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
  });
  it("stops and resumes with the visible control", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "إيقاف تبديل المحطات" }));
    advance(20000);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "تشغيل تبديل المحطات" }));
    advance(10000);
    expect(screen.getByRole("heading", { name: "محطة 5" })).toBeInTheDocument();
  });
  it("does not rotate while the wallboard is paused", () => {
    show(true);
    advance(20000);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
  });
  it("does not start automatically for reduced motion, and supports manual pages", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    show();
    advance(20000);
    expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "الصفحة 2" }));
    advance(20000);
    expect(screen.getByRole("heading", { name: "محطة 5" })).toBeInTheDocument();
  });
});

it("groups locality labels by governorate without changing station names", () => {
  const cities = ["باجل-الحديدة", "الحديدة", "خمر-عمران", "أمانة العاصمة"];
  const sample = stations.slice(0, 4).map((s, i) => ({ ...s, city: cities[i] ?? "" }));
  render(<NocShowcase summary={nocSummary(sample, now)} paused live onFocus={() => {}} />);
  const map = screen.getByLabelText("خريطة المدن");
  expect(map.querySelectorAll(".noc-map-city")).toHaveLength(3);
  expect([...map.querySelectorAll("b")].map((e) => e.textContent)).toEqual([
    "عمران",
    "أمانة العاصمة",
    "الحديدة",
  ]);
  expect(screen.getByRole("heading", { name: "محطة 1" })).toBeInTheDocument();
});
