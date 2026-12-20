import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  buildPlexus, createPlexusRound, findByName, nameMatches, nextPlexus, plexusAnswered, plexusDone, recordPlexus,
  type Plexus, type PlexusId, type PlexusMode, type PlexusRound,
} from "../core/plexus";
import { PLEXUSES } from "../core/plexusData";
import { curveOwners, PLEXUS_3D } from "../core/plexus3d";
import { dataset } from "./dataset";
import { useReview } from "./review";
import { FactsCard } from "./FactsCard";
import type { Settings } from "./settings";
import type { Mark } from "./MuscleMap";
import { PlexusDiagram } from "./PlexusDiagram";

const KIND_LABEL = { root: "Root (anterior ramus)", trunk: "Trunk", division: "Division", cord: "Cord", branch: "Branch", terminal: "Terminal branch" };
const MODE_LABEL: Record<PlexusMode, string> = { study: "Study", locate: "Locate", identify: "Identify", quiz: "Quiz" };
const plexusCache = new Map<PlexusId, Plexus>();
const Viewer3D = lazy(() => import("./Viewer3D"));
const FRONT = { toViewer: [0, -1, 0] as [number, number, number], up: [0, 0, 1] as [number, number, number] };
export function getPlexus(id: PlexusId): Plexus {
  let p = plexusCache.get(id);
  if (!p) plexusCache.set(id, (p = buildPlexus(dataset, PLEXUSES.find((x) => x.id === id)!)));
  return p;
}
const mname = (id: string) => dataset.byId.get(id)?.name ?? id;
type Tone = "good" | "bad" | "info" | "warn";

export function PlexusGame({
  plexusId, mode, limit, autoNext, showFacts: showFactsPref, onPrefs, onExit,
}: {
  plexusId: PlexusId;
  mode: PlexusMode;
  limit: number | null;
  autoNext: boolean;
  /** show the details panel (structure info, muscle facts) when something is tapped */
  showFacts: boolean;
  onPrefs: (patch: Partial<Settings>) => void;
  onExit: () => void;
}) {
  const p = getPlexus(plexusId);
  const [run, setRun] = useState(0);
  const [round, setRound] = useState<PlexusRound | null>(() => (mode === "study" ? null : createPlexusRound(dataset, p, mode, limit, Math.random)));
  const liveQ = round && !plexusDone(round) ? round.questions[round.current]! : null;
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [message, setMessage] = useState<{ text: React.ReactNode; tone: Tone } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [showFacts, setShowFacts] = useState(showFactsPref);
  const [muscle, setMuscle] = useState<string | null>(null);
  const [muscleOpen, setMuscleOpen] = useState(true);
  const toggleFacts = () => {
    setShowFacts(!showFacts);
    onPrefs({ showFacts: !showFacts });
  };
  const openMuscle = (id: string) => {
    clearTimeout(timer.current);
    if (!showFacts) {
      setShowFacts(true);
      onPrefs({ showFacts: true });
    }
    setMuscle(id);
    setMuscleOpen(true);
  };
  /** a muscle's name that opens its facts */
  const MuscleLink = ({ id }: { id: string }) => (
    <button type="button" className="linkish" onClick={() => openMuscle(id)}>{mname(id)}</button>
  );
  const muscleList = (ids: string[]) => ids.map((m, i) => <span key={m}>{i > 0 && ", "}<MuscleLink id={m} /></span>);
  const [text, setText] = useState("");
  const [chose, setChose] = useState<number | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // 3D view (brachial and lumbosacral only): the chosen nerve's Z-Anatomy course, in yellow
  const def3d = PLEXUS_3D[plexusId];
  const owners = useMemo(() => (def3d ? curveOwners(def3d) : new Map<string, string>()), [def3d]);
  const [in3d, setIn3d] = useState(false);
  const [frame3d, setFrame3d] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Back: show an earlier question as it looked once answered (Auto-next may have moved on)
  const review = useReview(
    round?.current ?? 0, round ? plexusAnswered(round) : false,
    () => ({ marks, message, selected, text, chose, muscle }),
    (s) => {
      clearTimeout(timer.current);
      setMarks(s.marks); setMessage(s.message); setSelected(s.selected); setText(s.text); setChose(s.chose); setMuscle(s.muscle);
      setIn3d(false); setHover(null);
    },
    run,
  );
  const q = review.index !== null ? round!.questions[review.index]! : liveQ;
  const answered = review.index !== null || (round ? plexusAnswered(round) : false);
  const next = () => (review.index !== null ? review.forward() : advance());
  const name = (id: string) => p.byId.get(id)?.name ?? id;

  // new question
  useEffect(() => {
    clearTimeout(timer.current);
    setMessage(null);
    setSelected(null);
    setMuscle(null);
    setText("");
    setChose(null);
    setHover(null);
    const showTarget = q && (mode === "identify" || (mode === "quiz" && q.quiz?.kind !== "supplies"));
    setMarks(showTarget ? { [q!.id]: "target" } : {});
    if (mode === "identify") inputRef.current?.focus({ preventScroll: true });
  }, [round?.current, run]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (answered) nextRef.current?.focus({ preventScroll: true }); }, [answered]);

  const advance = () => {
    clearTimeout(timer.current);
    setIn3d(false); // each question starts on the diagram
    setRound((r) => (r ? nextPlexus(r) : r));
  };
  const finish = (correct: boolean, extra: Record<string, Mark> = {}) => {
    setRound((r) => (r ? recordPlexus(r, correct) : r));
    // "comes from" questions: the answer is the parent; keep the asked structure highlighted
    const from = q!.quiz?.kind === "from" ? p.byId.get(q!.id)!.from[0]! : null;
    setMarks(from ? { ...extra, [q!.id]: "target", [from]: "good" } : { ...extra, [q!.id]: "good" });
    if (correct && autoNext) timer.current = setTimeout(advance, 1500);
  };
  const stay = () => { if (answered) clearTimeout(timer.current); };

  const onTap = (id: string) => {
    if (mode === "study" || answered) {
      // explore: load its details (Locate also names it up top)
      setSelected(id);
      setMuscle(null);
      setMarks((m) => {
        const keep = Object.fromEntries(Object.entries(m).filter(([, v]) => v !== "info"));
        return keep[id] ? keep : { ...keep, [id]: "info" };
      });
      if (mode === "locate") setMessage({ text: <>That's the <b>{name(id)}</b></>, tone: "info" });
      clearTimeout(timer.current);
      return;
    }
    if (mode !== "locate" || !q) return;
    if (id === q.id) {
      finish(true);
      setMessage({ text: <>✓ <b>{name(id)}</b></>, tone: "good" });
    } else {
      finish(false, { [id]: "bad" });
      setMessage({ text: <>That's the <b>{name(id)}</b>. The {name(q.id).replace(/^[A-Z][a-z]/, (s) => s.toLowerCase())} is shown in green.</>, tone: "bad" });
    }
  };

  const submit = () => {
    if (!q) return;
    if (answered) return next();
    if (!text.trim()) return;
    const target = p.byId.get(q.id)!;
    if (nameMatches(target, text)) {
      finish(true);
      setMessage({ text: <>✓ <b>{target.name}</b></>, tone: "good" });
    } else {
      const other = findByName(p, text);
      finish(false, other ? { [other.id]: "bad" } : {});
      setMessage({ text: <>{other ? <>That's the {other.name.toLowerCase()} (in blue). </> : "No match. "}It's the <b>{target.name.toLowerCase()}</b>.</>, tone: "bad" });
    }
  };

  const pick = (i: number) => {
    if (!q?.quiz || answered) return;
    setChose(i);
    const ok = i === q.quiz.answer;
    finish(ok);
    setMessage(ok ? { text: <>✓ Right</>, tone: "good" } : { text: <>Not quite. The right answer is highlighted.</>, tone: "bad" });
  };
  useEffect(() => {
    if (mode !== "quiz") return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) pick(n - 1);
      else if (e.key === "Enter" && answered) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const dontKnow = () => {
    if (!q || answered) return;
    finish(false);
    setMessage({ text: mode === "quiz" ? <>The answer is highlighted.</> : <>It's the <b>{name(q.id).toLowerCase()}</b>.</>, tone: "info" });
  };

  const onHover = (id: string | null, x: number, y: number) => {
    const r = wrapRef.current?.getBoundingClientRect();
    setHover(id && r ? { id, x: x - r.left, y: y - r.top } : null);
  };
  const explore = mode === "study" || answered;
  const labels = useMemo(() => (explore ? "all" as const : "none" as const), [explore]);

  // ── end of round ──
  if (round && plexusDone(round) && review.index === null) {
    const correct = round.answers.filter((a) => a.correct).length;
    const missed = [...new Set(round.answers.filter((a) => !a.correct).map((a) => a.id))];
    return (
      <div className="pick ended nerve">
        <header className="game-bar">
          <div className="bar-row">
            <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">☰</button>
            <div className="game-title"><b>{p.name}</b><span className="muted"> · {MODE_LABEL[mode]}</span></div>
          </div>
        </header>
        <main className="results">
          <h2>{correct} / {round.answers.length} correct</h2>
          {missed.length > 0 && (
            <section className="card">
              <h3>Review</h3>
              <ul className="missed-list">{missed.map((id) => <li key={id}>{name(id)}</li>)}</ul>
            </section>
          )}
          <div className="end-actions">
            <button type="button" className="primary" onClick={() => { setRound(createPlexusRound(dataset, p, round.mode, limit, Math.random)); setRun(run + 1); }}>Play again</button>
            <button type="button" className="ghost" onClick={onExit}>Menu</button>
          </div>
          {review.canBack && <button type="button" className="linkish" onClick={review.back}>← Review your answers</button>}
        </main>
      </div>
    );
  }

  const total = round?.questions.length ?? 0;
  const nextLabel = review.index === null ? "Next →" : review.index + 1 >= round!.current
    ? (plexusDone(round!) ? "Results →" : "Back to current →") : "Next →";
  const pct = total ? (100 * (round!.current)) / total : 0;
  const info = showFacts && selected ? p.byId.get(selected) : null;
  const target3d = selected ?? (answered && q ? q.id : null);
  const show3d = !!def3d && in3d && explore;
  const marks3d: Record<string, Mark> = Object.fromEntries((target3d && def3d?.nerves[target3d] || []).map((c) => [c, "target" as Mark]));
  const open3d = (id: string | null) => { setIn3d(true); setFrame3d(`${id ?? ""}:${Date.now()}`); };
  const muscleCard = showFacts && muscle ? muscle : null;
  const quizMuscle = q?.quiz?.muscle;
  // after answering, the muscle in the question is a link to its facts
  const quizPrompt = (() => {
    const text = q?.quiz?.prompt ?? "";
    if (!answered || !quizMuscle) return <b>{text}</b>;
    const name = mname(quizMuscle);
    const at = text.indexOf(name);
    if (at < 0) return <b>{text}</b>;
    return <b>{text.slice(0, at)}<button type="button" className="linkish prompt-link" onClick={() => openMuscle(quizMuscle)}>{name}</button>{text.slice(at + name.length)}</b>;
  })();

  return (
    <div className="pick nerve">
      <header className="game-bar">
        <div className="bar-row">
          <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">☰</button>
          {round && (
            <button type="button" className="ghost review-back" onClick={review.back} disabled={!review.canBack}
              aria-label="Previous question" title="Look back at the previous question">←</button>
          )}
          <div className="game-title"><b>{p.name}</b><span className="muted"> · {MODE_LABEL[mode]}</span></div>
          {round && <div className="tally" aria-label="Score">✓ {round.answers.filter((a) => a.correct).length}</div>}
        </div>
        {round && (
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={round.current}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
            <span className="progress-label">{Math.min(round.current + 1, total)} / {total}</span>
          </div>
        )}
        {review.index !== null && <p className="review-banner">Reviewing question {review.index + 1}</p>}
        {mode === "study" ? (
          <p className="prompt study-prompt">Tap any structure for its roots, branches and what it supplies; tap a muscle there for its facts.</p>
        ) : mode === "identify" ? (
          <form className="answer-row" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <input ref={inputRef} className="answer" value={text} onChange={(e) => setText(e.target.value)} readOnly={answered}
              placeholder={answered ? "" : "Name the highlighted structure"} aria-label="Name the highlighted structure"
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
            {answered ? <button ref={nextRef} type="submit" className="primary">{nextLabel}</button> : (
              <>
                <button type="submit" className="primary">Check</button>
                <button type="button" className="ghost" onClick={dontKnow}>?</button>
              </>
            )}
          </form>
        ) : (
          <div className="prompt-row">
            <p className="prompt">{mode === "locate" ? <>Tap: <b>{q ? name(q.id) : ""}</b></> : quizPrompt}</p>
            {answered ? <button ref={nextRef} type="button" className="primary" onClick={next}>{nextLabel}</button>
              : <button type="button" className="ghost" onClick={dontKnow}>Show me</button>}
          </div>
        )}
        {mode !== "study" && <p className={`feedback ${message?.tone ?? ""}`} aria-live="polite">{message?.text ?? " "}</p>}
      </header>

      <div className="stage">
        <div className="map-wrap" ref={wrapRef} onPointerDownCapture={stay}>
          {show3d ? (
            <Suspense fallback={<p className="map-status muted">Loading 3D…</p>}>
              <Viewer3D kind="nerve" model={def3d!.model} cam={FRONT} marks={marks3d} frameKey={frame3d} initialOthers="solid"
                groupOf={(c) => owners.get(c) ?? c} label={`${p.name} nerves`}
                onTap={(c) => { const id = owners.get(c); if (id) onTap(id); }}
                onHover={(c, x, y) => onHover(c ? owners.get(c) ?? c : null, x, y)} />
            </Suspense>
          ) : (
            <PlexusDiagram plexus={p} marks={marks} labels={labels} onTap={onTap}
              focus={q && (mode === "identify" || (mode === "quiz" && q.quiz?.kind !== "supplies") || answered) ? q.id : null} onHover={explore ? onHover : undefined} />
          )}
          {explore && hover && (
            <div className="hover-tag" style={{ left: hover.x, top: hover.y }} aria-hidden="true">{name(hover.id)}</div>
          )}
        </div>
        {(mode === "quiz" || info || muscleCard) && (
          <aside className="side">
            {mode === "quiz" && q?.quiz && (
              <ol className="choices" aria-label="Choices">
                {q.quiz.options.map((o, i) => {
                  const tone = !answered ? "" : i === q.quiz!.answer ? "right" : i === chose ? "wrong" : "dim";
                  return (
                    <li key={i}>
                      <button type="button" className={`choice ${tone}`} disabled={answered} onClick={() => pick(i)}>
                        <span className="key" aria-hidden="true">{i + 1}</span>{o}
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
            {muscleCard && <FactsCard id={muscleCard} open={muscleOpen} onToggle={() => setMuscleOpen(!muscleOpen)} onPick={setMuscle} />}
            {info && (
              <section className="px-info" aria-label={info.name}>
                <h3>{info.name}</h3>
                {def3d && (def3d.nerves[info.id]
                  ? !show3d && <button type="button" className="linkish view3d-link" onClick={() => open3d(info.id)}>View in 3D</button>
                  : show3d && <p className="muted small">Not modelled in 3D.</p>)}
                <dl>
                  <div><dt>Type</dt><dd>{KIND_LABEL[info.kind]}</dd></div>
                  <div><dt>Roots</dt><dd>{info.roots}</dd></div>
                  {info.from.length > 0 && <div><dt>From</dt><dd>{info.from.map(name).join(" + ")}</dd></div>}
                  {(p.children.get(info.id)?.length ?? 0) > 0 && (
                    <div><dt>Gives off</dt><dd>{p.children.get(info.id)!.map((c) => c.name).join(", ")}</dd></div>
                  )}
                  {(p.supplies.get(info.id)?.length ?? 0) > 0 && (
                    <div><dt>Supplies</dt><dd>{muscleList(p.supplies.get(info.id)!)}</dd></div>
                  )}
                  {(() => {
                    const via = p.nodes.filter((n) => p.ancestors.get(n.id)!.has(info.id)).flatMap((n) => p.supplies.get(n.id) ?? []);
                    const own = new Set(p.supplies.get(info.id) ?? []);
                    const list = [...new Set(via)].filter((m) => !own.has(m) && dataset.byId.get(m)?.kind !== "part");
                    return list.length > 0 && <div><dt>Via its branches</dt><dd>{muscleList(list)}</dd></div>;
                  })()}
                  {info.sensory && <div><dt>Skin</dt><dd>{info.sensory}</dd></div>}
                  {info.note && <div><dt>Note</dt><dd>{info.note}</dd></div>}
                </dl>
              </section>
            )}
          </aside>
        )}
      </div>

      {explore && (
        <nav className="view-bar" aria-label="View" onPointerDownCapture={stay}>
          <button type="button" className={`chip ${showFacts ? "selected" : ""}`} aria-pressed={showFacts} onClick={toggleFacts}
            title="Show details for what you tap: a structure's roots and branches, a muscle's facts">
            Facts
          </button>
          {def3d && (
            <button type="button" className={`chip ${in3d ? "selected" : ""}`} aria-pressed={in3d}
              onClick={() => (in3d ? setIn3d(false) : open3d(target3d))} title="See the nerves' course along the bones in 3D">
              3D
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
