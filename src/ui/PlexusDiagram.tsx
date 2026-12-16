import { useEffect, useMemo, useRef, useState } from "react";
import type { Plexus, Structure } from "../core/plexus";
import type { Mark } from "./MuscleMap";

interface Box { x: number; y: number; w: number; h: number }

const d = (n: Structure) => n.pts.map((line) => line.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ")).join(" ");

/** A plexus schematic: tap a structure, pan, zoom and pinch. */
export function PlexusDiagram({
  plexus,
  marks,
  labels,
  onTap,
  onHover,
  focus,
}: {
  plexus: Plexus;
  marks: Record<string, Mark>;
  /** which structures show their name: all, none, or a set */
  labels: "all" | "none" | Set<string>;
  onTap?: (id: string) => void;
  onHover?: (id: string | null, clientX: number, clientY: number) => void;
  /** keep this structure in view (on narrow screens the diagram is wider than the window) */
  focus?: string | null;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const full: Box = useMemo(() => ({ x: -20, y: 0, w: plexus.width + 40, h: plexus.height + 30 }), [plexus]);
  // On a tall, narrow window fit the height and pan sideways, so the labels stay readable.
  const fitted = (): Box => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r || !r.width || r.width / r.height >= full.w / full.h) return full;
    // about half the width: readable labels, and a branch with its parent still in view
    const w = Math.min(full.w, Math.max(full.w * 0.55, (full.h * r.width) / r.height));
    const h = (w * r.height) / r.width;
    return w >= full.w * 0.9 ? full : { x: full.x, y: full.y + (full.h - h) / 2, w, h };
  };
  const [box, setBox] = useState<Box>(full);
  useEffect(() => setBox(fitted()), [full]);
  useEffect(() => {
    const n = focus ? plexus.byId.get(focus) : null;
    if (!n) return;
    const xs = n.pts.flat().map((p) => p[0]), ys = n.pts.flat().map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    setBox((b) => {
      const inView = x0 >= b.x && x1 <= b.x + b.w && y0 >= b.y && y1 <= b.y + b.h;
      if (inView) return b;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const x = Math.min(full.x + full.w - b.w, Math.max(full.x, cx - b.w / 2));
      const y = b.h >= full.h ? b.y : Math.min(full.y + full.h - b.h, Math.max(full.y, cy - b.h / 2));
      return { ...b, x, y };
    });
  }, [focus, plexus]);

  // draw posterior (deep) structures first so anterior ones cross over them
  const order = useMemo(() => [...plexus.nodes.filter((n) => n.deep), ...plexus.nodes.filter((n) => !n.deep)], [plexus]);

  // ── pan & zoom (as in MuscleMap) ──
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; target: string | null; pinch: number | null }>({ moved: 0, target: null, pinch: null });
  const toUser = (cx: number, cy: number, b: Box) => {
    const r = svgRef.current!.getBoundingClientRect();
    const s = Math.min(r.width / b.w, r.height / b.h);
    const ox = (r.width - b.w * s) / 2, oy = (r.height - b.h * s) / 2;
    return { x: b.x + (cx - r.left - ox) / s, y: b.y + (cy - r.top - oy) / s, s };
  };
  const zoomAt = (cx: number, cy: number, factor: number) =>
    setBox((b) => {
      const w = Math.min(full.w * 1.5, Math.max(full.w / 8, b.w / factor));
      const f = b.w / w;
      const p = toUser(cx, cy, b);
      return { x: p.x - (p.x - b.x) / f, y: p.y - (p.y - b.y) / f, w, h: b.h / f };
    });
  useEffect(() => {
    const svg = svgRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0025));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  });
  const idAt = (e: React.PointerEvent) => (e.target as Element).closest?.("[data-id]")?.getAttribute("data-id") ?? null;
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    onHover?.(null, 0, 0);
    if (pointers.current.size === 0) gesture.current = { moved: 0, target: idAt(e), pinch: null };
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    svgRef.current!.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      gesture.current.moved = Infinity;
    }
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      if (onHover && e.pointerType === "mouse") onHover(idAt(e), e.clientX, e.clientY);
      return;
    }
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && gesture.current.pinch) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      zoomAt((a!.x + b!.x) / 2, (a!.y + b!.y) / 2, dist / gesture.current.pinch);
      gesture.current.pinch = dist;
      return;
    }
    const dx = cur.x - prev.x, dy = cur.y - prev.y;
    gesture.current.moved += Math.abs(dx) + Math.abs(dy);
    if (gesture.current.moved > 6) setBox((bx) => {
      const s = toUser(0, 0, bx).s;
      return { ...bx, x: bx.x - dx / s, y: bx.y - dy / s };
    });
  };
  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) return;
    const g = gesture.current;
    if (g.moved <= 6 && g.target && onTap) onTap(g.target);
  };
  const zoomBtn = (f: number) => {
    const r = svgRef.current!.getBoundingClientRect();
    zoomAt(r.left + r.width / 2, r.top + r.height / 2, f);
  };

  const showLabel = (n: Structure) => n.label !== null && (labels === "all" || (labels !== "none" && labels.has(n.id)));

  return (
    <div className="map plexus">
      <svg
        ref={svgRef}
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        role="img"
        aria-label={`${plexus.name} schematic`}
        className={onTap ? "tappable" : ""}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => onHover?.(null, 0, 0)}
      >
        {plexus.headers.map((h) => (
          <text key={h.text} className="px-header" x={h.x} y={plexus.height + 18} textAnchor="middle">{h.text}</text>
        ))}
        {plexus.reference?.map((r) => (
          <g key={r.label} className="px-ref">
            <path d={r.pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ")} />
            <text x={r.x} y={r.y}>{r.label}</text>
          </g>
        ))}
        {/* deep (posterior) structures, then a pale outline of the front ones so crossings read as over/under */}
        {order.filter((n) => n.deep).map((n) => (
          <path key={n.id} className={`px nerve ${n.kind} ${marks[n.id] ?? ""} ${n.dashed ? "dashed" : ""}`} d={d(n)} />
        ))}
        {order.filter((n) => !n.deep).map((n) => <path key={n.id} className="px casing" d={d(n)} />)}
        {order.filter((n) => !n.deep).map((n) => (
          <path key={n.id} className={`px nerve ${n.kind} ${marks[n.id] ?? ""} ${n.dashed ? "dashed" : ""}`} d={d(n)} />
        ))}
        {/* marked structures again on top, so a highlight is never hidden under a crossing */}
        {order.filter((n) => marks[n.id]).map((n) => (
          <path key={n.id} className={`px nerve ${n.kind} ${marks[n.id]}`} d={d(n)} />
        ))}
        {order.map((n) => <path key={n.id} className="px hit" data-id={n.id} d={d(n)} />)}
        {order.filter(showLabel).map((n) => {
          const last = n.pts[n.pts.length - 1]!;
          const end = last[last.length - 1]!;
          const l = n.label ?? { x: end[0] + 8, y: end[1] + 4 };
          return (
            <text key={n.id} className={`px-label ${marks[n.id] ?? ""}`} x={l.x} y={l.y} textAnchor={l.anchor ?? "start"}>
              {l.text ?? n.name}
            </text>
          );
        })}
      </svg>
      <div className="map-zoom">
        <button type="button" onClick={() => zoomBtn(1.6)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoomBtn(1 / 1.6)} aria-label="Zoom out">−</button>
        <button type="button" onClick={() => setBox((b) => (b.w === full.w && b.h === full.h ? fitted() : full))} aria-label="Show whole diagram">⤢</button>
      </div>
    </div>
  );
}
