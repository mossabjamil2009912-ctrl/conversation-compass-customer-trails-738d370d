import { useEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";
import { Minus, Plus, RotateCcw, X } from "lucide-react";

type View = { x: number; y: number; scale: number };
const initial: View = { x: 0, y: 0, scale: 1 };
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Transform image and labels together, independently from the wallboard's viewport zoom. */
export function NocMapViewport({ children }: { children: ReactNode }) {
  const [view, setView] = useState(initial);
  const [palette, setPalette] = useState("original");
  const [pointColor, setPointColor] = useState("red");
  const [dragging, setDragging] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdStart = useRef({ x: 0, y: 0 });
  const cancelHold = () => {
    if (hold.current !== null) clearTimeout(hold.current);
    hold.current = null;
  };
  useEffect(() => () => cancelHold(), []);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (Math.hypot(event.clientX - holdStart.current.x, event.clientY - holdStart.current.y) > 8) cancelHold();
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const width = event.currentTarget.offsetWidth,
      height = event.currentTarget.offsetHeight;
    const ratio = rect.width ? width / rect.width : 1;
    const points = [...pointers.current.values()];
    const other = [...pointers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
    const next = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, next);
    setView((v) => {
      const oldDistance = other ? Math.hypot(previous.x - other.x, previous.y - other.y) : 0;
      const newDistance = other ? Math.hypot(next.x - other.x, next.y - other.y) : 0;
      return {
        x: clamp(v.x + ((next.x - previous.x) * ratio) / points.length, -width, width),
        y: clamp(v.y + ((next.y - previous.y) * ratio) / points.length, -height, height),
        scale: oldDistance > 0 ? clamp((v.scale * newDistance) / oldDistance, 0.75, 3) : v.scale,
      };
    });
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    cancelHold();
    pointers.current.delete(event.pointerId);
    setDragging(pointers.current.size > 0);
  };
  const zoom = (step: number) =>
    setView((v) => ({ ...v, scale: clamp(Number((v.scale + step).toFixed(2)), 0.75, 3) }));
  return (
    <div className="noc-show-map" aria-label="خريطة المدن" data-map-palette={palette} data-point-color={pointColor}>
      <div
        className={`noc-map-viewport${dragging ? " is-dragging" : ""}`}
        role="region"
        aria-label="تحريك خريطة اليمن"
        aria-describedby="noc-map-help"
        tabIndex={0}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          cancelHold();
          if (pointers.current.size === 1) {
            holdStart.current = { x: event.clientX, y: event.clientY };
            hold.current = setTimeout(() => {
              hold.current = null;
              setToolsOpen(true);
            }, 600);
          }
          setDragging(true);
        }}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setToolsOpen(true);
          } else if (event.key === "Escape") {
            setToolsOpen(false);
          }
          const width = event.currentTarget.offsetWidth,
            height = event.currentTarget.offsetHeight;
          const deltas: Record<string, number[]> = {
            ArrowLeft: [-20, 0],
            ArrowRight: [20, 0],
            ArrowUp: [0, -20],
            ArrowDown: [0, 20],
          };
          const delta = deltas[event.key];
          if (delta) {
            event.preventDefault();
            setView((v) => ({
              ...v,
              x: clamp(v.x + (delta[0] ?? 0), -width, width),
              y: clamp(v.y + (delta[1] ?? 0), -height, height),
            }));
          } else if (event.key === "+" || event.key === "=") {
            event.preventDefault();
            zoom(0.25);
          } else if (event.key === "-") {
            event.preventDefault();
            zoom(-0.25);
          } else if (event.key === "Home") {
            event.preventDefault();
            setView(initial);
          }
        }}
      >
        <div
          className="noc-map-layer"
          data-testid="noc-map-layer"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        >
          {children}
        </div>
      </div>
      {toolsOpen && <div className="noc-map-controls" role="group" aria-label="أدوات الخريطة">
        <button
          type="button"
          aria-label="تكبير الخريطة"
          disabled={view.scale >= 3}
          onClick={() => zoom(0.25)}
        >
          <Plus size={18} />
        </button>
        <output aria-label="نسبة تكبير الخريطة" dir="ltr">
          {Math.round(view.scale * 100)}%
        </output>
        <button
          type="button"
          aria-label="تصغير الخريطة"
          disabled={view.scale <= 0.75}
          onClick={() => zoom(-0.25)}
        >
          <Minus size={18} />
        </button>
        <button type="button" aria-label="إعادة ضبط الخريطة" onClick={() => setView(initial)}>
          <RotateCcw size={18} />
        </button>
        <button type="button" aria-label="إخفاء أدوات الخريطة" onClick={() => setToolsOpen(false)}>
          <X size={18} />
        </button>
      </div>}
      <span className="noc-map-help" id="noc-map-help">
        {toolsOpen ? "اسحب للتحريك · كبّر بإصبعين أو بالأزرار" : "اضغط مطولًا لإظهار الأدوات · اسحب لتحريك الخريطة"}
      </span>
      {toolsOpen && <div className="noc-map-palette">
        <label>
        <span>نماذج لون الخريطة</span>
        <select value={palette} onChange={(event) => setPalette(event.target.value)}>
          <option value="original">اللون الحالي</option>
          <option value="solar">١ — ذهبي شمسي</option>
          <option value="actes">٢ — رمادي أكتس</option>
          <option value="navy">٣ — أزرق الألواح</option>
          <option value="sand">٤ — رملي دافئ</option>
        </select>
        </label>
        <div className="noc-map-point-colors" role="group" aria-label="لون نقاط المحطات">
          <span>لون نقاط المحطات</span>
          <div>
            {[
              { value: "yellow", name: "أصفر" },
              { value: "blue", name: "أزرق" },
              { value: "red", name: "أحمر" },
              { value: "white", name: "أبيض" },
            ].map(({ value, name }) => (
              <button key={value} type="button" data-point-color={value}
                aria-label={`نقاط ${name}`} aria-pressed={pointColor === value}
                onClick={() => setPointColor(value)}>
                <i aria-hidden="true" />{name}
              </button>
            ))}
          </div>
        </div>
      </div>}
    </div>
  );
}
