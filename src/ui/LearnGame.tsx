// Learn mode for muscles: steps through a region compartment by compartment (an overview of each
// group, then each of its muscles), on the view that shows them best. Nothing is scored.
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { buildLesson, type LessonStep } from "../core/lessons";
import { pathIdsFor, slotForPath } from "../core/maps";
import { scopeLabel } from "../core/quiz";
import { dataset } from "./dataset";
import { FactsCard } from "./FactsCard";
import { mapIndex } from "./maps";
import { MuscleMap, useView, type Mark } from "./MuscleMap";
import type { Settings } from "./settings";

const Viewer3D = lazy(() => import("./Viewer3D"));
const name = (id: string) => dataset.byId.get(id)?.name ?? id;

export function LearnGame({ settings, onExit }: { settings: Settings; onExit: () => void }) {
  const steps = useMemo(() => buildLesson(dataset, mapIndex, settings), []);
  const [i, setI] = useState(0);
  const step: LessonStep | undefined = steps[i];
  const firstView = steps.find((s) => s.viewKey)?.viewKey ?? mapIndex.views[0]!.key;
  const [viewKey, setViewKey] = useState<string>(step?.viewKey ?? firstView);
  const [is3d, setIs3d] = useState(false);
  const [factsOpen, setFactsOpen] = useState(true);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);

  const meta = mapIndex.views.find((v) => v.key === viewKey)!;
  const { view, error } = useView(meta.file);
  const slots = useMemo(() => new Set(steps.flatMap((s) => (s.kind === "muscle" ? [s.id] : []))), [steps]);
  const stepOf = useMemo(() => new Map(steps.flatMap((s, k) => (s.kind === "muscle" ? [[s.id, k] as const] : []))), [steps]);
  const overviews = steps.flatMap((s, k) => (s.kind === "group" ? [{ k, s }] : []));

  // each step opens on its own view (an undrawn muscle keeps the last one)
  useEffect(() => {
    if (step?.viewKey) setViewKey(step.viewKey);
    setHover(null);
    setFactsOpen(true);
  }, [i]);
  const go = (k: number) => setI(Math.max(0, Math.min(steps.length - 1, k)));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!step) {
    return (
      <div className="pick ended">
        <header className="game-bar"><div className="bar-row">
          <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">☰</button>
          <div className="game-title"><b>Learn</b></div>
        </div></header>
        <main className="results"><h2>Nothing to learn here yet</h2></main>
      </div>
    );
  }

  const group = steps.find((s) => s.kind === "group" && s.group === step.group) as Extract<LessonStep, { kind: "group" }>;
  // highlight: the whole group on its overview; on a muscle step, that muscle, with its group mates faint
  const marks: Record<string, Mark> = {};
  const paint = (id: string, m: Mark) => { for (const p of [...pathIdsFor(dataset, id, meta), id]) marks[p] = m; };
  if (step.kind === "group") step.ids.forEach((id) => paint(id, "target"));
  else {
    group.ids.forEach((id) => id !== step.id && paint(id, "info"));
    paint(step.id, "target");
  }
  const focus = (step.kind === "muscle" ? [step.id] : step.ids).flatMap((id) => pathIdsFor(dataset, id, meta));
  const drawnHere = focus.length > 0;
  const groupOf = (id: string) => slotForPath(dataset, id, slots) ?? id;
  const onTap = (pathId: string) => {
    const k = stepOf.get(groupOf(pathId));
    if (k !== undefined) go(k);
  };
  const onHover = (id: string | null, x: number, y: number) => {
    const r = document.querySelector(".learn .map-wrap")?.getBoundingClientRect();
    setHover(id && r ? { id, x: x - r.left, y: y - r.top } : null);
  };
  const can3d = !!meta.model && !!meta.cam;

  // view picker, as in the games
  const regionViews = mapIndex.views.filter((v) => v.region === meta.region);
  const labels = [...new Set(regionViews.map((v) => v.label))];
  const layers = regionViews.filter((v) => v.label === meta.label);
  const pickLabel = (label: string) => {
    const same = regionViews.find((v) => v.label === label && v.layer === meta.layer);
    setViewKey((same ?? regionViews.find((v) => v.label === label)!).key);
  };
  const pct = (100 * (i + 1)) / steps.length;
  const last = i === steps.length - 1;

  return (
    <div className="pick learn">
      <header className="game-bar">
        <div className="bar-row">
          <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">☰</button>
          <div className="game-title"><b>{scopeLabel(dataset, settings.scope)}</b><span className="muted"> · Learn</span></div>
          <select className="chapter-pick" aria-label="Jump to a group" value={overviews.reduce((at, o) => (o.k <= i ? o.k : at), 0)}
            onChange={(e) => go(Number(e.target.value))}>
            {overviews.map(({ k, s }) => <option key={k} value={k}>{s.title}</option>)}
          </select>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1}>
          <div className="progress-fill" style={{ width: `${pct}%` }} />
          <span className="progress-label">{i + 1} / {steps.length}</span>
        </div>
        <div className="prompt-row learn-row">
          <button type="button" className="ghost" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step">←</button>
          <p className="prompt">
            {step.kind === "group" ? <b>{step.title}</b> : <><b>{name(step.id)}</b><span className="learn-sub">{group.title}</span></>}
          </p>
          {last ? <button type="button" className="primary" onClick={onExit}>Done</button>
            : <button type="button" className="primary" onClick={() => go(i + 1)}>Next →</button>}
        </div>
      </header>

      <div className="stage">
        <div className="map-wrap">
          {is3d && can3d ? (
            <Suspense fallback={<p className="map-status muted">Loading 3D…</p>}>
              <Viewer3D model={meta.model!} cam={meta.cam!} marks={marks} groupOf={groupOf} onTap={onTap} label={meta.label} layer={meta.layer}
                onHover={onHover} frameKey={String(i)} initialOthers="solid" />
            </Suspense>
          ) : view ? (
            <MuscleMap view={view} marks={marks} focus={focus.length ? focus : null} onTap={onTap} onHover={onHover}
              label={`${meta.label}, ${meta.layerName.toLowerCase()} layer`} />
          ) : (
            <p className="map-status muted">{error ?? "Loading…"}</p>
          )}
          {hover && (
            <div className="hover-tag" style={{ left: hover.x, top: hover.y }} aria-hidden="true">{name(groupOf(hover.id))}</div>
          )}
        </div>
        <aside className="side learn-side">
          {step.kind === "group" ? (
            <section className="learn-note px-info">
              <p>{step.note}</p>
              <h4>In this group</h4>
              <ul className="learn-list">
                {step.ids.map((id) => (
                  <li key={id}><button type="button" className="linkish" onClick={() => go(stepOf.get(id)!)}>{name(id)}</button></li>
                ))}
              </ul>
            </section>
          ) : (
            <>
              {!drawnHere && <p className="muted small learn-undrawn">{step.viewKey ? "Not visible in this view: switch views or layers to find it." : "Not drawn in the 3D models, so it isn't shown on the map."}</p>}
              <FactsCard id={step.id} open={factsOpen} onToggle={() => setFactsOpen(!factsOpen)}
                onPick={(x) => { const k = stepOf.get(x) ?? stepOf.get(dataset.byId.get(x)?.parent ?? ""); if (k !== undefined) go(k); }} />
            </>
          )}
        </aside>
      </div>

      <nav className="view-bar" aria-label="View">
        {can3d && (
          <button type="button" className={`chip strong ${is3d ? "selected" : ""}`} aria-pressed={is3d} onClick={() => setIs3d(!is3d)}>
            {is3d ? "2D" : "3D"}
          </button>
        )}
        <div className="segmented wrap">
          {labels.map((l) => (
            <button key={l} type="button" aria-pressed={l === meta.label} className={l === meta.label ? "selected" : ""} onClick={() => pickLabel(l)}>{l}</button>
          ))}
        </div>
        <div className="segmented">
          {layers.map((v) => (
            <button key={v.key} type="button" aria-pressed={v.key === viewKey} className={v.key === viewKey ? "selected" : ""} onClick={() => setViewKey(v.key)}>{v.layerName}</button>
          ))}
        </div>
      </nav>
    </div>
  );
}
