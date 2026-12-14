import { cloneElement, useEffect, useRef, useState, type HTMLAttributes, type ReactElement } from "react";
import { createPortal } from "react-dom";

const initial = { x: 0, y: 0, scale: 1 };

/** Keep the original grid element, transforming its presentation only for this viewing session. */
export function NocEditable({ name, children, onEditingChange }: {
  name: string;
  children: ReactElement<HTMLAttributes<HTMLElement>>;
  onEditingChange?: (open: boolean) => void;
}) {
  const [view, setView] = useState(initial);
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ratio: number } | null>(null);
  const suppressClick = useRef(false);
  const cancel = () => {
    if (hold.current !== null) clearTimeout(hold.current);
    hold.current = null;
  };
  useEffect(() => {
    setHost(document.body);
    const closeOther = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== name) setOpen(false);
    };
    window.addEventListener("noc-edit-element", closeOther);
    return () => { cancel(); window.removeEventListener("noc-edit-element", closeOther); };
  }, [name]);
  useEffect(() => {
    if (open) window.dispatchEvent(new CustomEvent("noc-edit-element", { detail: name }));
  }, [open, name]);
  useEffect(() => {
    if (open) onEditingChange?.(true);
    return () => { if (open) onEditingChange?.(false); };
  }, [open, onEditingChange]);
  const moveBy = (x: number, y: number) => setView(v => ({ ...v, x: v.x + x, y: v.y + y }));
  const scaleTo = (scale: number) => {
    if (Number.isFinite(scale)) setView(v => ({ ...v, scale: Math.max(0.1, Math.min(4, scale)) }));
  };
  return <>
    {cloneElement(children, {
      "aria-label": children.props["aria-label"] ?? name,
      tabIndex: children.props.tabIndex ?? 0,
      className: `${children.props.className ?? ""} noc-editable${open ? " is-editing" : ""}`,
      style: { ...children.props.style, ...(view !== initial ? { transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` } : {}) },
      onContextMenu: e => e.preventDefault(),
      onPointerDownCapture: e => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        cancel();
        suppressClick.current = false;
        start.current = { x: e.clientX, y: e.clientY };
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          const rect = e.currentTarget.getBoundingClientRect();
          drag.current = { x: e.clientX, y: e.clientY, ratio: rect.width ? e.currentTarget.offsetWidth * view.scale / rect.width : 1 };
          suppressClick.current = true;
        } else {
          hold.current = setTimeout(() => {
            hold.current = null;
            suppressClick.current = true;
            setOpen(true);
          }, 600);
        }
      },
      onPointerMoveCapture: e => {
        if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) cancel();
        const previous = drag.current;
        if (!previous) return;
        e.stopPropagation();
        moveBy((e.clientX - previous.x) * previous.ratio, (e.clientY - previous.y) * previous.ratio);
        drag.current = { ...previous, x: e.clientX, y: e.clientY };
      },
      onPointerUpCapture: () => { cancel(); drag.current = null; },
      onPointerCancel: () => { cancel(); drag.current = null; },
      onLostPointerCapture: () => { cancel(); drag.current = null; },
      onClickCapture: e => {
        if (suppressClick.current || open) { e.preventDefault(); e.stopPropagation(); suppressClick.current = false; }
      },
      onKeyDown: e => {
        if (e.key === "Escape") setOpen(false);
        else if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault(); setOpen(true);
        }
      },
    })}
    {open && host && createPortal(<section className="noc-element-tools" dir="rtl" role="dialog" aria-label={`تحكم ${name}`}>
      <strong>{name}</strong>
      <label>الحجم <input aria-label={`حجم ${name}`} type="range" min="10" max="400" step="5" value={Math.round(view.scale * 100)} onChange={e => scaleTo(Number(e.target.value) / 100)} /></label>
      <label>النسبة % <input aria-label={`نسبة حجم ${name}`} type="number" min="10" max="400" value={Math.round(view.scale * 100)} onChange={e => scaleTo(Number(e.target.value) / 100)} /></label>
      <div className="noc-element-buttons">
        <button type="button" aria-label={`تكبير ${name}`} onClick={() => scaleTo(view.scale + 0.1)}>+</button>
        <button type="button" aria-label={`تصغير ${name}`} onClick={() => scaleTo(view.scale - 0.1)}>−</button>
        <button type="button" aria-label={`تحريك ${name} لأعلى`} onClick={() => moveBy(0, -20)}>↑</button>
        <button type="button" aria-label={`تحريك ${name} لأسفل`} onClick={() => moveBy(0, 20)}>↓</button>
        <button type="button" aria-label={`تحريك ${name} لليمين`} onClick={() => moveBy(20, 0)}>→</button>
        <button type="button" aria-label={`تحريك ${name} لليسار`} onClick={() => moveBy(-20, 0)}>←</button>
      </div>
      <p>اسحب العنصر لتحريكه · التعديل لهذه الجلسة فقط</p>
      <div className="noc-element-buttons">
        <button type="button" onClick={() => setView(initial)}>إعادة الحجم والمكان</button>
        <button type="button" onClick={() => setOpen(false)}>إنهاء التعديل</button>
      </div>
    </section>, host)}
  </>;
}