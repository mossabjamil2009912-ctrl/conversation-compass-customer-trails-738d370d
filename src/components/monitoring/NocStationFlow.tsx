import { flowDirection, flowDuration, flowNumber } from "./station/station-utils";
import type { nocSummary } from "@/lib/noc";
import logo from "@/assets/actes-station-default.png.asset.json";

type Row = ReturnType<typeof nocSummary>["rows"][number];
export function NocStationFlow({ station: s }: { station: Row }) {
  const r = s.fresh ? s.reading : null;
  const lines = [
    { kind: "solar" as const, path: "M152 55H205Q220 55 220 70V105H245", value: s.pv },
    { kind: "load" as const, path: "M355 105H380V70Q380 55 395 55H448", value: s.load },
    {
      kind: "grid" as const,
      path: "M152 185H205Q220 185 220 170V135H245",
      value: r?.grid_kw ?? null,
    },
  ];
  const node = (x: number, y: number, tone: string, label: string, value: string) => (
    <g className={`noc-flow-node noc-flow-${tone}`}>
      <rect x={x} y={y} width="140" height="74" rx="16" />
      <text x={x + 70} y={y + 27} className="noc-flow-label">
        {label}
      </text>
      <text x={x + 70} y={y + 55} className="noc-flow-value" direction="ltr">
        {value}
      </text>
    </g>
  );
  return (
    <figure className="noc-flow" aria-label={`تدفق الطاقة في ${s.name}`}>
      <svg viewBox="0 0 600 240" role="img" aria-label={`مسارات الطاقة في ${s.name}`}>
        {lines.map((l) => {
          const direction = flowDirection(l.kind, l.value);
          return (
            <g key={l.kind} className={`noc-flow-${l.kind}`}>
              <path d={l.path} className={`noc-flow-line ${direction ? "is-active" : ""}`} />
              {direction !== 0 &&
                [0, 1, 2].map((n) => (
                  <g key={n} className="noc-flow-moving">
                    <animateMotion
                      path={l.path}
                      dur={`${flowDuration(l.value ?? 0)}s`}
                      begin={`${(-n * flowDuration(l.value ?? 0)) / 3}s`}
                      repeatCount="indefinite"
                      keyPoints={direction === -1 ? "1;0" : "0;1"}
                      keyTimes="0;1"
                      calcMode="linear"
                      rotate="auto"
                    />
                    <path
                      d={direction === -1 ? "M5 -4L-2 0L5 4" : "M-5 -4L2 0L-5 4"}
                      className="noc-flow-arrow"
                    />
                  </g>
                ))}
            </g>
          );
        })}
        <path d="M355 135H380V170Q380 185 395 185H448" className="noc-flow-line noc-flow-battery" />
        {node(12, 18, "solar", "☀ الألواح", `${flowNumber(s.pv)} kW`)}
        {node(448, 18, "load", "⌂ الأحمال", `${flowNumber(s.load)} kW`)}
        {node(12, 148, "grid", "الشبكة", `${flowNumber(r?.grid_kw)} kW`)}
        {node(448, 148, "battery", "البطارية · الشحن", `${flowNumber(r?.soc)} %`)}
        <g className="noc-flow-inverter">
          <rect x="245" y="77" width="110" height="86" rx="18" />
          <image href={logo.url} x="257" y="84" width="86" height="48" />
          <text x="300" y="150" className="noc-flow-label">
            الإنفرتر
          </text>
        </g>
      </svg>
      <figcaption>
        {!s.fresh
          ? "القياسات قديمة أو غير متاحة · حركة التدفق متوقفة"
          : "حركة الأسهم حسب القدرة المقاسة · اتجاه البطارية غير متاح"}
        {r?.grid_kw != null && r.grid_kw !== 0 && (
          <span>الشبكة: {r.grid_kw < 0 ? "شراء" : "تصدير"}</span>
        )}
      </figcaption>
    </figure>
  );
}
