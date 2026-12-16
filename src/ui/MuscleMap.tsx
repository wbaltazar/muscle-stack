import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { MapView } from "../core/maps";

export type Mark = "target" | "good" | "bad" | "info";

const cache = new Map<string, Promise<MapView>>();
export function loadView(file: string): Promise<MapView> {
  let p = cache.get(file);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}maps/${file}`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${file}`);
      return r.json() as Promise<MapView>;
    });
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p;
}

export function useView(file: string | null): { view: MapView | null; error: string | null } {
  const [state, setState] = useState<{ file: string | null; view: MapView | null; error: string | null }>({
    file: null, view: null, error: null,
  });
  useEffect(() => {
    if (!file) return;
    let live = true;
    loadView(file).then(
      (view) => live && setState({ file, view, error: null }),
      (e: Error) => live && setState({ file, view: null, error: e.message }),
    );
    return () => { live = false; };
  }, [file]);
  return state.file === file ? state : { view: null, error: null };
}

/** Stable muscle tint per id so neighbours are told apart without giving names away. */
function tint(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  const u = h >>> 0;
  return `hsl(${352 + (u % 22)} ${52 + ((u >>> 5) % 22)}% ${54 + ((u >>> 9) % 12)}%)`;
}

interface Box { x: number; y: number; w: number; h: number }

export function MuscleMap({
  view,
  marks,
  focus,
  onTap,
  onHover,
  label,
}: {
  view: MapView;
  marks: Record<string, Mark>;
  /** path ids to zoom to when the view or focus changes (null = whole picture) */
  focus: string[] | null;
  onTap?: (pathId: string) => void;
  /** mouse hover (no button held): the path under the pointer, or null */
  onHover?: (pathId: string | null, clientX: number, clientY: number) => void;
  label: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const full: Box = useMemo(() => ({ x: 0, y: 0, w: view.width, h: view.height }), [view]);
  const [box, setBox] = useState<Box>(full);
  const focusKey = focus?.join(",") ?? "";

  // Zoom to the focused paths (or the whole picture) whenever the question or view changes.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg || !focus?.length) {
      setBox(full);
      return;
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const id of focus) {
      const el = svg.querySelector<SVGPathElement>(`path[data-id="${id}"]`);
      if (!el) continue;
      const b = el.getBBox();
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
    }
    if (!isFinite(x0)) {
      setBox(full);
      return;
    }
    // Show the muscle with plenty of surroundings: at least 40% of the picture's smaller side.
    const min = 0.4 * Math.min(full.w, full.h);
    const w = Math.max((x1 - x0) * 2.2, min), h = Math.max((y1 - y0) * 2.2, min);
    setBox({ x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h });
  }, [view, focusKey]);

  // ── pan & zoom ──
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ moved: number; target: string | null; pinch: number | null }>({ moved: 0, target: null, pinch: null });

  const toUser = (cx: number, cy: number, b: Box) => {
    const r = svgRef.current!.getBoundingClientRect();
    // preserveAspectRatio="xMidYMid meet"
    const s = Math.min(r.width / b.w, r.height / b.h);
    const ox = (r.width - b.w * s) / 2, oy = (r.height - b.h * s) / 2;
    return { x: b.x + (cx - r.left - ox) / s, y: b.y + (cy - r.top - oy) / s, s };
  };
  const zoomAt = (cx: number, cy: number, factor: number) =>
    setBox((b) => {
      const w = Math.min(full.w * 1.5, Math.max(full.w / 30, b.w / factor));
      const f = b.w / w;
      const p = toUser(cx, cy, b);
      const h = b.h / f;
      return { x: p.x - (p.x - b.x) / f, y: p.y - (p.y - b.y) / f, w, h };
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

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    onHover?.(null, 0, 0);
    const t = (e.target as Element).closest?.("path[data-id]");
    if (pointers.current.size === 0) gesture.current = { moved: 0, target: t?.getAttribute("data-id") ?? null, pinch: null };
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    svgRef.current!.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      gesture.current.moved = Infinity; // a pinch is never a tap
    }
  };
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) {
      if (onHover && e.pointerType === "mouse") {
        const t = (e.target as Element).closest?.("path[data-id]");
        onHover(t?.getAttribute("data-id") ?? null, e.clientX, e.clientY);
      }
      return;
    }
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (pointers.current.size === 2 && gesture.current.pinch) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      zoomAt((a!.x + b!.x) / 2, (a!.y + b!.y) / 2, d / gesture.current.pinch);
      gesture.current.pinch = d;
      return;
    }
    const dx = cur.x - prev.x, dy = cur.y - prev.y;
    gesture.current.moved += Math.abs(dx) + Math.abs(dy);
    if (gesture.current.moved > 6) {
      setBox((bx) => {
        const s = toUser(0, 0, bx).s;
        return { ...bx, x: bx.x - dx / s, y: bx.y - dy / s };
      });
    }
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

  return (
    <div className="map">
      <svg
        ref={svgRef}
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        role="img"
        aria-label={label}
        className={onTap ? "tappable" : ""}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => onHover?.(null, 0, 0)}
      >
        <path className="bone" d={view.bone} />
        {Object.entries(view.paths).map(([id, d]) => (
          <path
            key={id}
            data-id={id}
            d={d}
            className={`m ${marks[id] ?? ""}`}
            style={{ fill: marks[id] ? undefined : tint(id) }}
          />
        ))}
        <image href={`${import.meta.env.BASE_URL}maps/${view.image}`} width={view.width} height={view.height} className="shade" />
      </svg>
      <div className="map-zoom">
        <button type="button" onClick={() => zoomBtn(1.6)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoomBtn(1 / 1.6)} aria-label="Zoom out">−</button>
        <button type="button" onClick={() => setBox(full)} aria-label="Show whole picture">⤢</button>
      </div>
    </div>
  );
}
