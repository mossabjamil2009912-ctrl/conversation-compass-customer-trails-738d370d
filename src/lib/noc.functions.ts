import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
const access = z.object({ pw: z.string().max(200).optional() });
export const getNoc = createServerFn({ method: "POST" })
  .inputValidator((d) => access.parse(d))
  .handler(async ({ data }) => {
    const { loadNoc, verifyNoc } = await import("./noc.server");
    verifyNoc(data.pw);
    return loadNoc();
  });
export const saveNocMetadata = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    access
      .extend({ systemId: z.string().uuid(), city: z.string().trim().max(80), vital: z.boolean() })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyNoc } = await import("./noc.server");
    verifyNoc(data.pw);
    const { supabaseAdmin: db } = await import("./db.server");
    const { data: station, error: stationError } = await db
      .from("monitored_systems")
      .select("id")
      .eq("id", data.systemId)
      .eq("active", true)
      .maybeSingle();
    if (stationError || !station) throw new Error("المحطة غير متاحة");
    const { error } = await db
      .from("station_noc_metadata")
      .upsert({ system_id: data.systemId, city: data.city, vital: data.vital });
    if (error) throw new Error("تعذر حفظ التصنيف");
    return { ok: true };
  });
export const saveNocVisibility = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({
    pw: z.string().max(200),
    systemId: z.string().uuid(),
    hidden: z.boolean(),
  }).parse(d))
  .handler(async ({ data }) => {
    const { validCustomerSettingsPassword } = await import("./customer-link.server");
    if (!validCustomerSettingsPassword(data.pw, process.env["DASHBOARD_PASSWORD"]))
      throw new Error("كلمة مرور المسؤول غير صحيحة");
    const { supabaseAdmin: db } = await import("./db.server");
    const { data: station, error: stationError } = await db.from("monitored_systems")
      .select("id").eq("id", data.systemId).eq("active", true).maybeSingle();
    if (stationError || !station) throw new Error("المحطة غير متاحة");
    const { error } = await db.from("station_noc_metadata")
      .upsert({ system_id: data.systemId, hidden: data.hidden });
    if (error) throw new Error("تعذر حفظ ظهور البطاقة");
    return { ok: true };
  });
/** Live pull from Deye/Solis, run only while the stations screen is open (no background schedule). */
export const refreshNoc = createServerFn({ method: "POST" })
  .inputValidator((d) => access.parse(d))
  .handler(async () => {
    const { pollAll } = await import("./telemetry/poll.server");
    const { loadNoc } = await import("./noc.server");
    await pollAll().catch((e) => console.error("noc refresh", e instanceof Error ? e.message : e));
    return loadNoc();
  });
