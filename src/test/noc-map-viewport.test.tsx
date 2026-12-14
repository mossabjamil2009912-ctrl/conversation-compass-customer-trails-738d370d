import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { NocMapViewport } from "@/components/monitoring/NocMapViewport";
afterEach(cleanup);
it("zooms within limits and resets the map", () => {
  render(
    <NocMapViewport>
      <span>صنعاء</span>
    </NocMapViewport>,
  );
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
