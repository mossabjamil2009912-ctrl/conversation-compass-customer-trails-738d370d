import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, ShieldCheck, Sun, TriangleAlert, Zap } from "lucide-react";
import { nocWorkingPages, type nocSummary } from "@/lib/noc";
import { PowerFlow } from "./station/PowerFlow";
import { NocMapViewport } from "./NocMapViewport";
import { NocEditable } from "./NocEditable";
import mapImg from "@/assets/yemen-transparent.png.asset.json";
import solarImg from "@/assets/solar_farm_sunset.webp.asset.json";

type Summary = ReturnType<typeof nocSummary>;
type Row = Summary["rows"][number];

// Coordinates refer to the original 4:3 asset; the display crops only vertical transparent margins.
const CITY_POINTS: [string, number, number][] = [
  ["صعدة", 20, 33],
  ["حجة", 17, 42],
  ["عمران", 22, 45],
  ["أمانة العاصمة", 23, 52],
  ["صنعاء", 27, 55],
  ["الحديدة", 15, 55],
  ["مأرب", 33, 46],
  ["ذمار", 24, 60],
  ["إب", 22, 66],
  ["تعز", 19, 72],
  ["عدن", 29, 76],
  ["حضرموت", 63, 41],
  ["المحويت", 19, 48],
  ["الجوف", 32, 35],
  ["البيضاء", 34, 62],
  ["شبوة", 45, 59],
  ["أبين", 37, 70],
  ["لحج", 26, 71],
  ["الضالع", 27, 66],
  ["ريمة", 18, 58],
  ["المهرة", 84, 29],
  ["سقطرى", 87, 76],
];
const CITY_ALIASES: Record<string, string> = {
  "امانة العاصمة": "أمانة العاصمة",
  "أمانة العاصمة": "أمانة العاصمة",
  "صنعاء العاصمة": "أمانة العاصمة",
  اب: "إب",
  عمرن: "عمران",
  المكلا: "حضرموت",
  سيئون: "حضرموت",
  باجل: "الحديدة",
  خمر: "عمران",
};
/** Governorate-only display; saved station/locality names remain unchanged. */
export function mapCity(raw: string): { point: string; label: string } | null {
  const parts = raw
    .trim()
    .replace(/\s*[_-]\s*/g, "-")
    .split("-");
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]?.trim() ?? "";
    const canonical = CITY_ALIASES[part] ?? part;
    if (!canonical) continue;
    const hit = CITY_POINTS.find(([name]) => canonical.includes(name));
    if (hit) return { point: hit[0], label: hit[0] };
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
  cardCount = 4,
}: {
  summary: Summary;
  paused: boolean;
  live: boolean;
  onFocus: (id: string) => void;
  cardCount?: number;
}) {
  const pages = nocWorkingPages(summary.rows, cardCount);
  const working = pages.flat();
  const [page, setPage] = useState(0);
  const [editing, setEditingCount] = useState(0);
  const setEditing = useCallback((open: boolean) => setEditingCount(n => Math.max(0, n + (open ? 1 : -1))), []);
  const [playing, setPlaying] = useState(false);
  const current = pages.length ? page % pages.length : 0;
  useEffect(() => {
    setPage(0);
  }, [cardCount]);
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  useEffect(() => {
    if (paused || editing || !playing || pages.length < 2) return;
    const id = setInterval(() => setPage((p) => (p + 1) % pages.length), 10_000);
    return () => clearInterval(id);
  }, [paused, editing, playing, pages.length, cardCount]);
  const total = useCountUp((summary.pv ?? 0) / 1000);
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
            <NocEditable name="Live" onEditingChange={setEditing}><span className={live ? "noc-live is-on" : "noc-live"}>Live</span></NocEditable>
            <NocEditable name="الوقت" onEditingChange={setEditing}><time dir="ltr">
              {new Intl.DateTimeFormat("en-GB", {
                timeZone: "Asia/Aden",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }).format(clock)}
            </time></NocEditable>
          </div>
          <div className="noc-show-top">
            <NocEditable name="القدرة الإنتاجية اللحظية" onEditingChange={setEditing}><article className="noc-glass noc-show-total">
              <span>
                <Zap size={34} className="noc-bolt" /> القدرة الإنتاجية اللحظية
              </span>
              <strong>
                <bdi>{summary.pv == null ? "—" : total.toFixed(2)}</bdi> <small>MW</small>
              </strong>
              <em>طاقة مستدامة .. لحياة أفضل</em>
            </article></NocEditable>
            <NocMapViewport>
              <img
                src={mapImg.url}
                alt="خريطة اليمن ومحطات أكتس"
                width={1448}
                height={1086}
                fetchPriority="high"
              />
              {CITY_POINTS.map(([name, x, y]) => {
                const hits = activeCities.filter((c) => c.point === name);
                const active = hits.length > 0;
                // Only cities of the stations on screen are drawn.
                if (!active) return null;
                return (
                  <span
                    key={name}
                    className={`noc-map-city is-active${name === "أمانة العاصمة" ? " noc-map-capital" : name === "صنعاء" ? " noc-map-sanaa" : ""}`}
                    style={{ left: `${x}%`, top: `${(y - 12.5) / 0.75}%` }}
                  >
                    <i />
                    <b>{name}</b>
                  </span>
                );
              })}
            </NocMapViewport>
            <NocEditable name="إنتاج الطاقة اليوم" onEditingChange={setEditing}><article className="noc-glass noc-show-solar">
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
            </article></NocEditable>
          </div>
          <div className="noc-show-cards" aria-label="المحطات العاملة المعروضة" style={{ gridTemplateColumns: `repeat(${cardCount}, minmax(0, 1fr))` }}>
            {Array.from({ length: cardCount }, (_, index) => {
              const s = cards[index];
              return <NocEditable key={index} name={`بطاقة المحطة ${index + 1}`} onEditingChange={setEditing}>{s ? <article className={`noc-glass noc-show-card station-${s.brand}`}>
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
                    compact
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
                </footer>
              </article> : <article style={{ display: "none" }} />}</NocEditable>;
            })}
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
          <NocEditable name="شريط التنبيهات" onEditingChange={setEditing}><div className={`noc-show-ticker ${critical.length ? "is-alert" : ""}`} role="status">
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
          </div></NocEditable>
        </section>
      </div>
    </>
  );
}
