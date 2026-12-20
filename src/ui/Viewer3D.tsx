import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { boxOf, decodeModel, type Model, type ModelMeta, type Vec3 } from "../core/model3d";
import { Viewer, type PartStyle } from "./gl3d";
import { dataset } from "./dataset";
import type { Mark } from "./MuscleMap";

const MARK_COLORS: Record<Mark, [number, number, number]> = {
  target: [1, 0.82, 0.25],
  good: [0.31, 0.77, 0.54],
  bad: [0.44, 0.56, 0.94],
  info: [0.79, 0.64, 0.94],
};
const BONE: [number, number, number] = [0.94, 0.91, 0.83];
// nerves follow the atlas convention: yellow (blue would read as veins)
const NERVE_TARGET: [number, number, number] = [1, 0.78, 0.04];
const NERVE_OTHER: [number, number, number] = [0.93, 0.85, 0.5];

/** Muscle red with a small, stable per-muscle variation so neighbours can be told apart. */
function muscleColor(id: string): [number, number, number] {
  let x = 0;
  for (const c of id) x = (x * 31 + c.charCodeAt(0)) | 0;
  const h = (350 + ((x >>> 0) % 30)) % 360, s = 0.5 + ((x >>> 3) % 20) / 100, l = 0.5 + ((x >>> 5) % 12) / 100;
  const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)];
}

const cache = new Map<string, Promise<Model>>();
function loadModel(name: string): Promise<Model> {
  let p = cache.get(name);
  if (!p) {
    const base = `${import.meta.env.BASE_URL}3d/${name}`;
    p = Promise.all([fetch(`${base}.json`), fetch(`${base}.bin`)]).then(async ([j, b]) => {
      if (!j.ok || !b.ok) throw new Error("Couldn't load the 3D model");
      return decodeModel((await j.json()) as ModelMeta, await b.arrayBuffer());
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

export type Others = "solid" | "ghost" | "hidden";

export interface Viewer3DProps {
  model: string;
  cam: { toViewer: Vec3; up: Vec3 };
  marks: Record<string, Mark>;
  /** the quiz entry a part counts as (biceps for its heads), so a mark covers all its parts */
  groupOf: (id: string) => string;
  onTap: (id: string) => void;
  /** mouse hover (no button held): the part under the pointer, or null */
  onHover?: (id: string | null, clientX: number, clientY: number) => void;
  label: string;
  /** how other muscles start out (see-through suits deep targets) */
  initialOthers?: Others;
  /** "nerve": parts are nerves, drawn yellow; marked ones strong yellow */
  kind?: "muscle" | "nerve";
  /** changing it re-frames the view on the marked parts (marks alone don't move the camera) */
  frameKey?: string;
  /** peel to this layer (1 superficial, 2 middle, 3 deep): shallower muscles are hidden, as on the maps */
  layer?: number;
}

const LAYER_RANK: Record<string, number> = { superficial: 1, intermediate: 2, deep: 3 };
/** How deep a 3D part lies (its own entry, else the entry it belongs to); unknown parts count as deep. */
const rankOf = (id: string, group: string) => LAYER_RANK[(dataset.byId.get(id) ?? dataset.byId.get(group))?.layer ?? "deep"] ?? 3;

export default function Viewer3D({ model: name, cam, marks, groupOf, onTap, onHover, label, initialOthers = "solid", kind = "muscle", frameKey, layer = 1 }: Viewer3DProps) {
  const nerve = kind === "nerve";
  const thing = nerve ? "nerve" : "muscle";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<Viewer | null>(null);
  const [model, setModel] = useState<Model | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [others, setOthers] = useState<Others>(initialOthers);
  const [bone, setBone] = useState(true);

  useLayoutEffect(() => {
    try {
      viewer.current = new Viewer(canvasRef.current!);
    } catch (e) {
      setError((e as Error).message);
    }
    const ro = new ResizeObserver(() => { viewer.current?.draw(); });
    ro.observe(canvasRef.current!);
    return () => {
      ro.disconnect();
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);

  useEffect(() => {
    let live = true;
    setModel(null);
    loadModel(name).then((m) => { if (live) setModel(m); }, (e: Error) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [name]);

  const reset = () => {
    const v = viewer.current;
    if (!v || !model) return;
    const groups = new Set(Object.entries(marks).filter(([, m]) => m !== "info").map(([id]) => groupOf(id)));
    const marked = new Set(model.parts.filter((p) => p.id && groups.has(groupOf(p.id))).map((p) => p.id));
    const box = boxOf(model, marked) ?? model;
    v.frameBox(cam.toViewer, cam.up, box.lo, box.hi);
  };

  // new model: upload it and frame the answer
  useEffect(() => {
    if (!model || !viewer.current) return;
    viewer.current.setModel(model);
    reset();
  }, [model]);
  // another view tab: same model, turn to that side
  useEffect(() => { reset(); }, [cam.toViewer.join(), cam.up.join(), frameKey]);

  // styles follow marks and toggles
  useEffect(() => {
    const v = viewer.current;
    if (!v || !model) return;
    const styles = new Map<string, PartStyle>();
    const byGroup = new Map(Object.entries(marks).map(([id, m]) => [groupOf(id), m] as const));
    for (const p of model.parts) {
      const mark = marks[p.id] ?? byGroup.get(groupOf(p.id));
      if (p.id === "") styles.set("", { color: BONE, mode: bone ? "solid" : "hidden" });
      else if (!nerve && layer > 1 && rankOf(p.id, groupOf(p.id)) < layer) styles.set(p.id, { color: muscleColor(p.id), mode: "hidden" });
      else if (mark) styles.set(p.id, { color: nerve ? NERVE_TARGET : MARK_COLORS[mark], mode: "solid" });
      else styles.set(p.id, { color: nerve ? NERVE_OTHER : muscleColor(p.id), mode: others });
    }
    v.styles = styles;
    v.draw();
  }, [model, marks, others, bone, nerve, layer]);

  // pointer: drag turns, two fingers pinch/pan, right-drag or shift-drag pans, tap names a muscle
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: 0, t: 0, pan: false });
  // hover picks at most once per frame
  const hoverAt = useRef<{ x: number; y: number } | null>(null);
  const hoverFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(hoverFrame.current), []);
  const hover = (x: number, y: number) => {
    hoverAt.current = { x, y };
    if (hoverFrame.current) return;
    hoverFrame.current = requestAnimationFrame(() => {
      hoverFrame.current = 0;
      const p = hoverAt.current, v = viewer.current;
      if (!p || !v || !onHover || pointers.current.size) return;
      onHover(v.pick(p.x, p.y) || null, p.x, p.y);
    });
  };
  const onPointerDown = (e: React.PointerEvent) => {
    hoverAt.current = null;
    onHover?.(null, 0, 0);
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) gesture.current = { moved: 0, t: Date.now(), pan: e.button === 2 || e.shiftKey };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const ps = pointers.current, v = viewer.current;
    const prev = ps.get(e.pointerId);
    if (!prev && onHover && e.pointerType === "mouse") return hover(e.clientX, e.clientY);
    if (!prev || !v) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    if (ps.size === 1) {
      gesture.current.moved += Math.abs(dx) + Math.abs(dy);
      if (gesture.current.pan) v.pan(dx, dy);
      else v.orbit(dx, dy);
    } else if (ps.size === 2) {
      const [a, b] = [...ps.entries()].map(([id, p]) => (id === e.pointerId ? { x: e.clientX, y: e.clientY } : p));
      const [pa, pb] = [...ps.values()];
      const d0 = Math.hypot(pa!.x - pb!.x, pa!.y - pb!.y), d1 = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      if (d0 > 0 && d1 > 0) v.zoom(d0 / d1);
      v.pan(dx / 2, dy / 2);
      gesture.current.moved += 100;
    }
    ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const single = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (single && g.moved < 6 && Date.now() - g.t < 600 && viewer.current) {
      const id = viewer.current.pick(e.clientX, e.clientY);
      if (id) onTap(id);
    }
  };

  return (
    <div className="map viewer3d">
      <canvas
        ref={canvasRef}
        aria-label={`3D model: ${label}. Drag to turn, pinch or scroll to zoom, tap a ${thing} to see ${nerve ? "its details" : "its facts"}.`}
        role="img"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onPointerLeave={() => { hoverAt.current = null; onHover?.(null, 0, 0); }}
        onWheel={(e) => viewer.current?.zoom(Math.exp(e.deltaY * 0.0015))}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="v3d-controls">
        <div className="segmented small" role="group" aria-label={`Other ${thing}s`}>
          <span className="seg-label">Others</span>
          {(["solid", "ghost", "hidden"] as const).map((o) => (
            <button key={o} type="button" aria-pressed={others === o} className={others === o ? "selected" : ""} onClick={() => setOthers(o)}>
              {o === "solid" ? "Solid" : o === "ghost" ? "See-through" : "Hidden"}
            </button>
          ))}
        </div>
        <button type="button" className={`chip ${bone ? "selected" : ""}`} aria-pressed={bone} onClick={() => setBone(!bone)}>Bone</button>
      </div>
      <div className="map-zoom">
        <button type="button" aria-label="Zoom in" onClick={() => viewer.current?.zoom(1 / 1.4)}>+</button>
        <button type="button" aria-label="Zoom out" onClick={() => viewer.current?.zoom(1.4)}>−</button>
        <button type="button" aria-label="Reset view" onClick={reset}>⤢</button>
      </div>
      {(error || !model) && <p className="map-status muted">{error ?? "Loading 3D…"}</p>}
      <p className="v3d-hint muted">Drag to turn · pinch or scroll to zoom · tap a {thing} for {nerve ? "its details" : "its facts"}</p>
    </div>
  );
}
