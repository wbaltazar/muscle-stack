// Learn mode for a nerve plexus: builds it level by level, follows each major nerve, then the
// classic injuries, highlighting the structures on the diagram (and the nerve in 3D where modelled).
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { PlexusId } from "../core/plexus";
import { curveOwners, PLEXUS_3D } from "../core/plexus3d";
import { PART_LABEL, PLEXUS_LESSONS, type LessonPart } from "../core/plexusLessons";
import { dataset } from "./dataset";
import { FactsCard } from "./FactsCard";
import type { Mark } from "./MuscleMap";
import { PlexusDiagram } from "./PlexusDiagram";
import { getPlexus } from "./PlexusGame";

const Viewer3D = lazy(() => import("./Viewer3D"));
const FRONT = { toViewer: [0, -1, 0] as [number, number, number], up: [0, 0, 1] as [number, number, number] };
const mname = (id: string) => dataset.byId.get(id)?.name ?? id;

export function PlexusLearn({ plexusId, onExit }: { plexusId: PlexusId; onExit: () => void }) {
  const p = getPlexus(plexusId);
  const steps = PLEXUS_LESSONS[plexusId];
  const def3d = PLEXUS_3D[plexusId];
  const owners = useMemo(() => (def3d ? curveOwners(def3d) : new Map<string, string>()), [def3d]);
  const [i, setI] = useState(0);
  const [in3d, setIn3d] = useState(false);
  const [muscle, setMuscle] = useState<string | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const step = steps[i]!;
  const name = (id: string) => p.byId.get(id)?.name ?? id;

  const go = (k: number) => setI(Math.max(0, Math.min(steps.length - 1, k)));
  useEffect(() => { setMuscle(null); setHover(null); }, [i]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const marks: Record<string, Mark> = Object.fromEntries(step.show.map((id) => [id, (step.focus && id !== step.focus ? "info" : "target") as Mark]));
  const curves3d = def3d ? step.show.flatMap((id) => def3d.nerves[id] ?? []) : [];
  const marks3d: Record<string, Mark> = Object.fromEntries(curves3d.map((c) => [c, "target" as Mark]));
  const show3d = in3d && curves3d.length > 0;
  const nerveStep = steps.findIndex((s) => s.part === "nerves");
  const onTap = (id: string) => {
    const k = steps.findIndex((s) => s.part === "nerves" && s.focus === id);
    if (k >= 0) go(k);
  };
  const onHover = (id: string | null, x: number, y: number) => {
    const r = document.querySelector(".learn .map-wrap")?.getBoundingClientRect();
    setHover(id && r ? { id, x: x - r.left, y: y - r.top } : null);
  };
  const muscleList = (ids: string[]) => ids.map((m, k) => (
    <span key={m}>{k > 0 && ", "}<button type="button" className="linkish" onClick={() => setMuscle(m)}>{mname(m)}</button></span>
  ));
  const focus = step.focus ? p.byId.get(step.focus) : null;
  const viaBranches = focus
    ? [...new Set(p.nodes.filter((n) => p.ancestors.get(n.id)!.has(focus.id)).flatMap((n) => p.supplies.get(n.id) ?? []))]
      .filter((m) => !(p.supplies.get(focus.id) ?? []).includes(m) && dataset.byId.get(m)?.kind !== "part")
    : [];
  const parts = (["build", "nerves", "injury"] as LessonPart[]).filter((x) => steps.some((s) => s.part === x));
  const pct = (100 * (i + 1)) / steps.length;
  const last = i === steps.length - 1;

  return (
    <div className="pick nerve learn">
      <header className="game-bar">
        <div className="bar-row">
          <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">☰</button>
          <div className="game-title"><b>{p.name}</b><span className="muted"> · Learn</span></div>
          <select className="chapter-pick" aria-label="Jump to a step" value={i} onChange={(e) => go(Number(e.target.value))}>
            {parts.map((part) => (
              <optgroup key={part} label={PART_LABEL[part]}>
                {steps.map((s, k) => (s.part === part ? <option key={k} value={k}>{s.title}</option> : null))}
              </optgroup>
            ))}
          </select>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1}>
          <div className="progress-fill" style={{ width: `${pct}%` }} />
          <span className="progress-label">{i + 1} / {steps.length}</span>
        </div>
        <div className="prompt-row learn-row">
          <button type="button" className="ghost" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous step">←</button>
          <p className="prompt"><b>{step.title}</b><span className="learn-sub">{PART_LABEL[step.part]}</span></p>
          {last ? <button type="button" className="primary" onClick={onExit}>Done</button>
            : <button type="button" className="primary" onClick={() => go(i + 1)}>Next →</button>}
        </div>
      </header>

      <div className="stage">
        <div className="map-wrap">
          {show3d ? (
            <Suspense fallback={<p className="map-status muted">Loading 3D…</p>}>
              <Viewer3D kind="nerve" model={def3d!.model} cam={FRONT} marks={marks3d} frameKey={String(i)} initialOthers="ghost"
                groupOf={(c) => owners.get(c) ?? c} label={`${p.name} nerves`}
                onTap={(c) => { const id = owners.get(c); if (id) onTap(id); }}
                onHover={(c, x, y) => onHover(c ? owners.get(c) ?? c : null, x, y)} />
            </Suspense>
          ) : (
            <PlexusDiagram plexus={p} marks={marks} labels="all" onTap={onTap} onHover={onHover} focus={step.focus ?? step.show[step.show.length - 1]} />
          )}
          {hover && <div className="hover-tag" style={{ left: hover.x, top: hover.y }} aria-hidden="true">{name(hover.id)}</div>}
        </div>
        <aside className="side learn-side">
          <section className="learn-note px-info">
            {step.text && <p>{step.text}</p>}
            {step.part === "injury" && (
              <dl className="injury">
                <div><dt>Cause</dt><dd>{step.cause}</dd></div>
                <div><dt>Lost</dt><dd>{step.lost}</dd></div>
                <div><dt>Sign</dt><dd>{step.sign}</dd></div>
              </dl>
            )}
            {focus && (
              <dl className="px-facts">
                <div><dt>Roots</dt><dd>{focus.roots}</dd></div>
                {focus.from.length > 0 && <div><dt>From</dt><dd>{focus.from.map(name).join(" + ")}</dd></div>}
                {(p.supplies.get(focus.id)?.length ?? 0) > 0 && <div><dt>Supplies</dt><dd>{muscleList(p.supplies.get(focus.id)!)}</dd></div>}
                {viaBranches.length > 0 && <div><dt>Via its branches</dt><dd>{muscleList(viaBranches)}</dd></div>}
                {focus.sensory && <div><dt>Skin</dt><dd>{focus.sensory}</dd></div>}
              </dl>
            )}
            {step.part === "build" && i === nerveStep - 1 && <p className="muted small">Next: each major nerve on its own.</p>}
          </section>
          {muscle && <FactsCard id={muscle} open onToggle={() => setMuscle(null)} onPick={setMuscle} />}
        </aside>
      </div>

      <nav className="view-bar" aria-label="View">
        {def3d && (
          <button type="button" className={`chip ${in3d ? "selected" : ""}`} aria-pressed={in3d} disabled={!curves3d.length}
            onClick={() => setIn3d(!in3d)} title={curves3d.length ? "See these nerves' course in 3D" : "Not modelled in 3D"}>
            3D
          </button>
        )}
      </nav>
    </div>
  );
}
