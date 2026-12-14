import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ calls: 0, patch: {} as Record<string, unknown> }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validate: (d: unknown) => unknown) => ({
      handler: (fn: (args: { data: unknown }) => unknown) => (args: { data: unknown }) =>
        fn({ data: validate(args.data) }),
    }),
  }),
}));
vi.mock("@/lib/customer-link.server", () => ({
  validCustomerSettingsPassword: (pw: string) => pw === "verified-staff",
}));
vi.mock("@/lib/db.server", () => ({
  supabaseAdmin: { from: () => {
    state.calls++;
    const q = {
      select: () => q,
      eq: () => q,
      maybeSingle: async () => ({ data: { id: "station" }, error: null }),
      upsert: async (patch: Record<string, unknown>) => {
        state.patch = patch;
        return { error: null };
      },
    };
    return q;
  } },
}));
import { saveNocVisibility } from "@/lib/noc.functions";
const invoke = (data: object) =>
  (saveNocVisibility as unknown as (args: { data: object }) => Promise<unknown>)({ data });
const systemId = "667af24a-6de6-4916-88fc-b1447798adec";
beforeEach(() => { state.calls = 0; state.patch = {}; });
it.each([true, false])("saves card visibility %s without altering classification or telemetry", async (hidden) => {
  await expect(invoke({ pw: "verified-staff", systemId, hidden })).resolves.toEqual({ ok: true });
  expect(state.patch).toEqual({ system_id: systemId, hidden });
});
it("rejects unverified visitors before any data access", async () => {
  await expect(invoke({ pw: "", systemId, hidden: true })).rejects.toThrow("كلمة مرور المسؤول غير صحيحة");
  expect(state.calls).toBe(0);
});