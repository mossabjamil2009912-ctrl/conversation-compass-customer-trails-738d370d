import { useEffect, useRef, useState } from "react";
import { MapPin, ShieldCheck, Sun, TriangleAlert, Zap } from "lucide-react";
import { nocWorkingPages, type nocSummary } from "@/lib/noc";
import { PowerFlow } from "./station/PowerFlow";
import mapImg from "@/assets/yemen_map_glow.webp.asset.json";
import solarImg from "@/assets/solar_farm_sunset.webp.asset.json";

type Summary = ReturnType<typeof nocSummary>;
type Row = Summary["rows"][number];

// City positions as % of the generated Yemen map image.
const CITY_POINTS: [string, number, number][] = [
  ["صعدة", 20, 33],
  ["حجة", 17, 42],
  ["عمران", 22, 45],
  ["صنعاء", 23, 52],
  ["الحديدة", 15, 55],
  ["مأرب", 33, 46],
  ["ذمار", 24, 60],
  ["إب", 22, 66],
  ["تعز", 19, 72],
  ["عدن", 29, 76],
  ["سيئون", 63, 41],
  ["المكلا", 64, 59],
  ["المحويت", 19, 48],
];
// Areas that belong to a map city (the city label keeps the area, e.g. "خمر-عمران").
const CITY_ALIASES: Record<string, string> = {
  "أمانة العاصمة": "صنعاء",
  "امانة العاصمة": "صنعاء",
  اب: "إب",
  عمرن: "عمران",
};
/** Map point and label for a station city such as "خمر_عمران". */
export function mapCity(raw: string): { point: string; label: string } | null {
  const label = raw.trim().replace(/\s*[_-]\s*/g, "-");
  if (!label) return null;
  const parts = label.split("-").map((x) => CITY_ALIASES[x] ?? x);
  for (let i = parts.length - 1; i >= 0; i--) {
    const hit = CITY_POINTS.find(([n]) => parts[i]!.includes(n));
    if (hit) return { point: hit[0], label };
  }
  return null;
}

function useCountUp(target: number) {
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current,
      t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1200);
      const v = start + (target - start) * (1 - (1 - k) ** 3);
      setValue(v);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

function useAmbient() {
  const [on, setOn] = useState(false);
  const ctx = useRef<AudioContext | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      const current = ctx.current;
      ctx.current = null;
      if (current && current.state !== "closed") void current.close().catch(() => {});
    },
    [],
  );
  const toggle = async () => {
    if (on) {
      stop.current?.();
      setOn(false);
      return;
    }
    try {
      ctx.current ??= new AudioContext();
      const c = ctx.current;
      await c.resume();
      // Upbeat "energy" loop: pulsing bass, rising arpeggio and a soft electric shimmer.
      const master = c.createGain();
      master.gain.value = 0;
      master.gain.linearRampToValueAtTime(0.09, c.currentTime + 1.5);
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 2400;
      filter.connect(c.destination);
      master.connect(filter);
      const step = 60 / 124 / 2;
      const bass = [110, 110, 146.83, 146.83, 130.81, 130.81, 164.81, 164.81];
      const arp = [440, 554.37, 659.25, 880, 659.25, 554.37, 739.99, 987.77];
      const note = (f: number, t: number, len: number, type: OscillatorType, vol: number) => {
        const o = c.createOscillator(),
          g = c.createGain();
        o.type = type;
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(master);
        o.start(t);
        o.stop(t + len + 0.02);
      };
      let i = 0,
        next = c.currentTime + 0.1;
      const timer = window.setInterval(() => {
        while (next < c.currentTime + 0.3) {
          const bar = Math.floor(i / 8) % 4;
          note(bass[(i + bar * 2) % 8]! / 2, next, step * 0.9, "sawtooth", 0.35);
          note(arp[(i + bar) % 8]!, next, step * 0.7, "triangle", 0.22);
          if (i % 4 === 2) note(arp[(i + 3) % 8]! * 2, next, 0.08, "square", 0.05);
          i++;
          next += step;
        }
      }, 80);
      stop.current = () => {
        window.clearInterval(timer);
        master.gain.linearRampToValueAtTime(0, c.currentTime + 0.6);
      };
      setOn(true);
    } catch {
      setOn(false);
    }
  };
  // Autoplay on entry; browsers that block sound start it on the first touch or key.
  useEffect(() => {
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      void toggle().then(() => {
        if (ctx.current?.state !== "running") started = false;
      });
    };
    start();
    const evs = ["pointerdown", "keydown", "touchstart"] as const;
    const onUser = () => {
      if (ctx.current?.state === "suspended") void ctx.current.resume();
      else start();
    };
    evs.forEach((e) => window.addEventListener(e, onUser));
    return () => evs.forEach((e) => window.removeEventListener(e, onUser));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { on, toggle };
}

export function NocShowcase({
  summary,
  paused,
  live,
  onFocus,
}: {
  summary: Summary;
  paused: boolean;
  live: boolean;
  onFocus: (id: string) => void;
}) {
  const pages = nocWorkingPages(summary.rows);
  const working = pages.flat();
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const current = pages.length ? page % pages.length : 0;
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (paused || !playing || pages.length < 2) return;
    const id = setInterval(() => setPage((p) => (p + 1) % pages.length), 10_000);
    return () => clearInterval(id);
  }, [paused, playing, pages.length]);
  const total = useCountUp((summary.load ?? summary.pv ?? 0) / 1000);
  const ambient = useAmbient();
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const cards: Row[] = pages[current] ?? [];
  // Only the currently displayed stations light up their cities.
  const activeCities = cards.map((s) => mapCity(s.city ?? "")).filter((c) => c != null);
  const critical = summary.critical;
  return (
    <>
      <div className="noc-show-scroll">
        <section className="noc-show" aria-label="عرض المحطات العاملة">
          <div className="noc-show-clock">
            <span className={live ? "noc-live is-on" : "noc-live"}>Live</span>
            <span>
              {new Intl.DateTimeFormat("ar", {
                timeZone: "Asia/Aden",
                weekday: "long",
                day: "numeric",
                month: "long",
              }).format(clock)}
            </span>
            <time dir="ltr">
              {new Intl.DateTimeFormat("en-GB", {
                timeZone: "Asia/Aden",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }).format(clock)}
            </time>
          </div>
          <div className="noc-show-top">
            <article className="noc-glass noc-show-total">
              <span>
                <Zap size={34} className="noc-bolt" /> إجمالي القدرة المغذية الآن
              </span>
              <strong>
                <bdi>{total.toFixed(2)}</bdi> <small>MW</small>
              </strong>
              <em>طاقة مستدامة .. لحياة أفضل</em>
            </article>
            <div className="noc-show-map" aria-label="خريطة المدن">
              <img src={mapImg.url} alt="خريطة اليمن ومحطات أكتس" width={1472} height={1104} />
              {CITY_POINTS.map(([name, x, y]) => {
                const hits = activeCities.filter((c) => c.point === name);
                const active = hits.length > 0;
                // Only cities of the stations on screen are drawn.
                if (!active) return null;
                return (
                  <span
                    key={name}
                    className={active ? "noc-map-city is-active" : "noc-map-city"}
                    style={{ left: `${x}%`, top: `${y}%` }}
                  >
                    <i />
                    <b>{[...new Set(hits.map((h) => h.label))].join(" · ")}</b>
                  </span>
                );
              })}
            </div>
            <article className="noc-glass noc-show-solar">
              <img src={solarImg.url} alt="" width={1200} height={675} loading="lazy" />
              <div>
                <span>
                  <Sun size={20} /> إنتاج الطاقة اليوم
                </span>
                <strong>
                  <bdi>{summary.daily == null ? "—" : (summary.daily / 1000).toFixed(2)}</bdi>{" "}
                  <small>MWh</small>
                </strong>
                {summary.daily == null && <p>لا توجد قراءات اليوم</p>}
              </div>
            </article>
          </div>
          <div className="noc-show-cards" key={current} aria-label="المحطات العاملة المعروضة">
            {cards.map((s) => (
              <article key={s.id} className={`noc-glass noc-show-card station-${s.brand}`}>
                <header>
                  <MapPin size={18} />
                  <h3>{s.name}</h3>
                  {s.vital && <ShieldCheck size={16} />}
                </header>
                <button
                  type="button"
                  className={`noc-show-flow station-screen station-view station-${s.brand}`}
                  aria-label={`تكبير مخطط ${s.name}`}
                  onClick={() => onFocus(s.id)}
                >
                  <PowerFlow
                    pvKw={s.pv}
                    loadKw={s.load}
                    gridKw={s.fresh ? (s.reading?.grid_kw ?? null) : null}
                    batteryKw={s.fresh ? (s.reading?.battery_kw ?? null) : null}
                    genKw={null}
                    soc={s.reading?.soc ?? null}
                    updatedAt={s.reading?.ts ?? null}
                  />
                </button>
                <footer>
                  <span className="noc-show-online">
                    <i /> {s.fresh ? "تعمل" : "تعمل حسب آخر قراءة"}
                  </span>
                  <span>{s.city || "مدينة غير مصنفة"}</span>
                  <time dateTime={s.reading?.ts ?? undefined}>
                    {s.reading
                      ? new Intl.DateTimeFormat("ar", {
                          timeZone: "Asia/Aden",
                          dateStyle: "short",
                          timeStyle: "short",
                        }).format(new Date(s.reading.ts))
                      : "لا توجد قراءة"}
                  </time>
                </footer>
              </article>
            ))}
            {!cards.length && (
              <p className="noc-show-empty">
                {live
                  ? "لا توجد محطات مصنفة تعمل حسب آخر القراءات."
                  : "جارٍ جلب القراءات الحية من المحطات..."}
              </p>
            )}
          </div>
          {pages.length > 1 && (
            <div className="noc-show-dots" aria-label="صفحات المحطات">
              {pages.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`الصفحة ${i + 1}`}
                  aria-current={i === current}
                  onClick={() => {
                    setPage(i);
                    setPlaying(false);
                  }}
                />
              ))}
              <button
                type="button"
                className="noc-rotation-control"
                disabled={paused}
                onClick={() => setPlaying((p) => !p)}
              >
                {playing && !paused ? "إيقاف تبديل المحطات" : "تشغيل تبديل المحطات"}
              </button>
            </div>
          )}
          <div className={`noc-show-ticker ${critical.length ? "is-alert" : ""}`} role="status">
            <b>
              <TriangleAlert size={22} /> تنبيهات هامة
            </b>
            <div>
              <span>
                {critical.length
                  ? critical
                      .map((s) => `توقف ${s.name}${s.city ? ` · ${s.city}` : ""}`)
                      .join("   ◆   ")
                  : `${working.length} محطة تعمل الآن   ◆   استقرار أداء المحطات   ◆   نحو مستقبل بالطاقة النظيفة`}
              </span>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
