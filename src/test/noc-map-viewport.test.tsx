import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { NocMapViewport } from "@/components/monitoring/NocMapViewport";
afterEach(() => { cleanup(); vi.useRealTimers(); });
it("zooms within limits and resets the map", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  fireEvent.keyDown(screen.getByRole("region", { name: "تحريك خريطة اليمن" }), { key: "Enter" });
  const plus = screen.getByRole("button", { name: "تكبير الخريطة" });
  for (let i = 0; i < 12; i++) fireEvent.click(plus);
  expect(screen.getByLabelText("نسبة تكبير الخريطة")).toHaveTextContent("300%");
  expect(plus).toBeDisabled();
  const minus = screen.getByRole("button", { name: "تصغير الخريطة" });
  for (let i = 0; i < 12; i++) fireEvent.click(minus);
  expect(screen.getByLabelText("نسبة تكبير الخريطة")).toHaveTextContent("75%");
  expect(minus).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "إعادة ضبط الخريطة" }));
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(0px, 0px) scale(1)",
  });
});
it("opens tools only after a stationary long press and allows hiding them", () => {
  vi.useFakeTimers();
  render(<NocMapViewport><span>صنعاء</span></NocMapViewport>);
  const region = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  region.setPointerCapture = vi.fn();
  expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).toBeNull();
  fireEvent.pointerDown(region, { pointerId: 1, clientX: 20, clientY: 20 });
  act(() => vi.advanceTimersByTime(599));
  expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).toBeNull();
  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByRole("button", { name: "تكبير الخريطة" })).toBeVisible();
  fireEvent.pointerUp(region, { pointerId: 1 });
  fireEvent.click(screen.getByRole("button", { name: "إخفاء أدوات الخريطة" }));
  expect(screen.queryByRole("combobox")).toBeNull();
  fireEvent.pointerDown(region, { pointerId: 2, clientX: 20, clientY: 20 });
  fireEvent.pointerUp(region, { pointerId: 2 });
  act(() => vi.advanceTimersByTime(600));
  expect(screen.queryByRole("button", { name: "تكبير الخريطة" })).toBeNull();
});
it("moves with keyboard and resets both position and zoom", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
  const region = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  Object.defineProperty(region, "offsetWidth", { value: 500 });
  Object.defineProperty(region, "offsetHeight", { value: 300 });
  fireEvent.keyDown(region, { key: "ArrowRight" });
  fireEvent.keyDown(region, { key: "ArrowUp" });
  fireEvent.keyDown(region, { key: "+" });
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(20px, -20px) scale(1.25)",
  });
  fireEvent.keyDown(region, { key: "Home" });
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(0px, 0px) scale(1)",
  });
});
it("allows moving beyond the original map width and height", () => {
  render(<NocMapViewport><span>صنعاء</span></NocMapViewport>);
  const region = screen.getByRole("region", { name: "تحريك خريطة اليمن" });
  Object.defineProperty(region, "offsetWidth", { value: 100 });
  Object.defineProperty(region, "offsetHeight", { value: 60 });
  for (let i = 0; i < 12; i++) {
    fireEvent.keyDown(region, { key: "ArrowRight" });
    fireEvent.keyDown(region, { key: "ArrowUp" });
  }
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(240px, -240px) scale(1)",
  });
  fireEvent.keyDown(region, { key: "Home" });
  expect(screen.getByTestId("noc-map-layer")).toHaveStyle({
    transform: "translate(0px, 0px) scale(1)",
  });
});
