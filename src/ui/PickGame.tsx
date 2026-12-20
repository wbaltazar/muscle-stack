import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  answerFacts, answerIdentify, answerLocate, createRound, currentQuestion, isAnswered, nextQuestion, revealAnswer, score,
  type IdentifyResult, type LocateResult, type RoundState,
} from "../core/locate";
import { pathIdsFor, slotForPath } from "../core/maps";
import { scopeLabel } from "../core/quiz";
import { dataset } from "./dataset";
import { mapIndex } from "./maps";
import { MuscleMap, useView, type Mark } from "./MuscleMap";
import { FACT_LABELS } from "../core/facts";
import { useReview } from "./review";
import { FactsCard } from "./FactsCard";
import type { Settings } from "./settings";

// three-dimensional viewer is loaded only when first opened
const Viewer3D = lazy(() => import("./Viewer3D"));

const name = (id: string) => dataset.byId.get(id)?.name ?? id;
type Tone = "good" | "bad" | "info" | "warn";

function formatTime(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function PickGame({
  settings,
  only,
  onExit,
  onReplay,
  onPrefs,
}: {
  settings: Settings;
  only: string[] | null;
  onExit: () => void;
  onReplay: (only: string[] | null) => void;
  onPrefs: (patch: Partial<Settings>) => void;
}) {
  const mode = settings.mode === "identify" || settings.mode === "facts" ? settings.mode : "locate";
  /** modes where the muscle is shown and the player answers about it */
  const shown = mode !== "locate";
  const MODE_NAME = { locate: "Locate", identify: "Identify", facts: "Facts" }[mode];
  const [round, setRound] = useState<RoundState>(() =>
    createRound(dataset, mapIndex, { ...settings, mode, limit: only ? null : settings.questions, only }, Math.random, Date.now()),
  );
  const liveQ = currentQuestion(round);
  const [viewKey, setViewKey] = useState<string>(liveQ?.viewKey ?? mapIndex.views[0]!.key);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [message, setMessage] = useState<{ text: React.ReactNode; tone: Tone } | null>(null);
  const [text, setText] = useState("");
  const [shake, setShake] = useState(false);
  /** after a miss, frame the answer (and the wrong tap) */
  const [zoomTo, setZoomTo] = useState<string[] | null>(null);
  const [is3d, setIs3d] = useState(false);
  const [autoNext, setAutoNext] = useState(settings.autoNext !== false);
  const [showFacts, setShowFacts] = useState(settings.showFacts !== false);
  /** whose facts the card shows (the answer, or a muscle tapped afterwards) */
  const [factsId, setFactsId] = useState<string | null>(null);
  const [factsOpen, setFactsOpen] = useState(true);
  /** facts mode: the option picked */
  const [chose, setChose] = useState<number | null>(null);
  /** after answering, the muscle under the mouse and where to show its name (relative to the picture) */
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Back: show an earlier question as it looked once answered (Auto-next may have moved on)
  const review = useReview(
    round.current, isAnswered(round),
    () => ({ viewKey, marks, message, text, chose, zoomTo, factsId }),
    (s) => {
      clearTimeout(timer.current);
      setViewKey(s.viewKey); setMarks(s.marks); setMessage(s.message); setText(s.text); setChose(s.chose);
      setZoomTo(s.zoomTo); setFactsId(s.factsId); setIs3d(false); setHover(null);
    },
  );
  const q = review.index !== null ? round.questions[review.index] : liveQ;
  const answered = review.index !== null || isAnswered(round);
  /** Next: in review, step forward (back to the live question at the end) */
  const next = () => (review.index !== null ? review.forward() : advance());

  const meta = mapIndex.views.find((v) => v.key === viewKey)!;
  const { view, error } = useView(meta.file);
  const slots = useMemo(() => new Set(round.slots), [round.slots]);
  const targetPaths = (id: string, key = viewKey) => pathIdsFor(dataset, id, mapIndex.views.find((v) => v.key === key)!);
  const markAll = (ids: string[], m: Mark, base: Record<string, Mark> = {}) =>
    Object.fromEntries([...Object.entries(base), ...ids.map((id) => [id, m] as const)]);

  // New question: open its view, reset marks; Identify highlights the target.
  useEffect(() => {
    clearTimeout(timer.current);
    if (!q) return;
    setViewKey(q.viewKey);
    setMessage(null);
    setText("");
    setZoomTo(null);
    setIs3d(false);
    setHover(null);
    setFactsId(null);
    setMarks(shown ? markAll(targetPaths(q.id, q.viewKey), "target") : {});
    setChose(null);
    if (mode === "identify") inputRef.current?.focus({ preventScroll: true });
  }, [round.current]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Identify: keep the target highlighted when the player switches views.
  useEffect(() => {
    if (shown && q && !answered) setMarks(markAll(targetPaths(q.id), "target"));
  }, [viewKey]);

  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: true });
  }, [answered]);

  const advance = () => {
    clearTimeout(timer.current);
    setRound((r) => nextQuestion(r, Date.now()));
  };
  const autoAdvance = (ms: number) => {
    clearTimeout(timer.current);
    if (autoNext) timer.current = setTimeout(advance, ms);
  };
  const toggleAutoNext = () => {
    const on = !autoNext;
    setAutoNext(on);
    onPrefs({ autoNext: on });
    if (!on) clearTimeout(timer.current);
  };
  const onHover = (id: string | null, x: number, y: number) => {
    const r = wrapRef.current?.getBoundingClientRect();
    setHover(id && r ? { id, x: x - r.left, y: y - r.top } : null);
  };
  /** After an answer, make sure the right muscle is on screen. */
  const toggleFacts = () => {
    const on = !showFacts;
    setShowFacts(on);
    setFactsOpen(true);
    onPrefs({ showFacts: on });
  };
  const showAnswer = (id: string, extra: Record<string, Mark> = {}, zoom = false) => {
    let here = targetPaths(id);
    if (here.length) setMarks(markAll([...here, id], "good", extra));
    else {
      setViewKey(q!.viewKey);
      here = targetPaths(id, q!.viewKey);
      setMarks(markAll([...here, id], "good"));
    }
    if (zoom) setZoomTo(here);
  };

  const onTap = (pathId: string) => {
    if (!q) return;
    if (answered) {
      // Explore after answering: tap anything to see its facts.
      // (marks are keyed by drawn ids; the 3D viewer spreads a mark over all parts of its entry)
      const slot = slotForPath(dataset, pathId, slots) ?? pathId;
      const own = [...targetPaths(q.id), q.id];
      setMarks(markAll(slot === q.id ? [] : [...targetPaths(slot), slot], "info", markAll(own, "good")));
      // Locate names it in the top line; every mode loads its facts in the panel
      if (mode === "locate") setMessage({ text: <>That's <b>{name(slot)}</b></>, tone: "info" });
      setFactsId(slot);
      setFactsOpen(true);
      clearTimeout(timer.current);
      return;
    }
    if (mode !== "locate") return;
    const { state, result } = answerLocate(dataset, round, pathId);
    setRound(state);
    showLocate(result);
  };

  const showLocate = (r: LocateResult) => {
    if (r.kind === "correct") {
      showAnswer(r.id);
      setMessage({ text: <>✓ <b>{name(r.id)}</b></>, tone: "good" });
      autoAdvance(1500);
    } else if (r.kind === "wrong") {
      const bad = r.tapped ? [...targetPaths(r.tapped), r.tapped] : [];
      showAnswer(r.id, markAll(bad, "bad"), true);
      setMessage({
        text: <>That's <b>{r.tapped ? name(r.tapped) : "not it"}</b>. {name(r.id)} is shown in green.</>,
        tone: "bad",
      });
    }
  };

  const submit = () => {
    if (answered) return next();
    const { state, result } = answerIdentify(dataset, round, text);
    setRound(state);
    showIdentify(result);
  };
  const showIdentify = (r: IdentifyResult) => {
    const nudge = (t: React.ReactNode) => {
      setMessage({ text: t, tone: "warn" });
      setShake(true);
    };
    switch (r.kind) {
      case "correct":
        showAnswer(r.id);
        setMessage({
          text: <>✓ <b>{name(r.id)}</b>{r.typo ? " (typo forgiven)" : r.typedName ? ` (you typed “${r.typedName}”)` : ""}</>,
          tone: "good",
        });
        autoAdvance(1600);
        break;
      case "wrong":
        showAnswer(r.id, {}, true);
        setMessage({ text: <>{r.guessed ? <>Not {r.guessed}. </> : "No match. "}It's <b>{name(r.id)}</b>.</>, tone: "bad" });
        break;
      case "too_general":
        return nudge(<>More specific: which part of <b>{r.name}</b>?</>);
      case "too_specific":
        return nudge(<><b>{r.name}</b> is only part of it. Name the whole muscle.</>);
      case "ambiguous":
        return nudge(<>Could be {r.names.join(" or ")}. Be more specific.</>);
      case "empty":
      case "finished":
        return;
    }
  };

  const pickChoice = (i: number) => {
    if (!q || answered) return;
    const { state, result } = answerFacts(round, i);
    if (result.kind === "finished") return;
    setRound(state);
    setChose(i);
    showAnswer(q.id);
    if (result.kind === "correct") {
      setMessage({ text: <>✓ Right</>, tone: "good" });
      autoAdvance(1800);
    } else {
      setMessage({ text: <>Not quite. The right answer is highlighted.</>, tone: "bad" });
    }
  };
  // facts mode: keys 1–4 pick, Enter moves on
  useEffect(() => {
    if (mode !== "facts") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= (q?.options?.length ?? 0)) pickChoice(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const dontKnow = () => {
    if (!q || answered) return;
    setRound((r) => revealAnswer(r));
    showAnswer(q.id, {}, mode !== "facts");
    setMessage({ text: mode === "facts" ? <>The answer is highlighted.</> : <>It's <b>{name(q.id)}</b>.</>, tone: "info" });
  };

  // ── end of round ──
  const { correct, answered: total } = score(round);
  if (round.endedAt !== null && review.index === null) {
    const missed = round.answers.filter((a) => !a.correct).map((a) => a.id);
    return (
      <div className="pick ended">
        <header className="game-bar">
          <div className="bar-row">
            <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">☰</button>
            <div className="game-title"><b>{scopeLabel(dataset, settings.scope)}</b><span className="muted"> · {MODE_NAME}</span></div>
          </div>
        </header>
        <main className="results">
          {round.questions.length === 0 ? (
            <h2>Nothing to ask here yet</h2>
          ) : (
            <>
              <h2>{correct} / {total} correct</h2>
              <p className="muted">
                {Math.round((100 * correct) / Math.max(1, total))}% · {formatTime(round.endedAt - round.startedAt)}
              </p>
            </>
          )}
          {missed.length > 0 && (
            <section className="card">
              <h3>Missed</h3>
              <ul className="missed-list">{missed.map((id) => <li key={id}>{name(id)}</li>)}</ul>
            </section>
          )}
          <div className="end-actions">
            {missed.length > 0 && <button type="button" className="primary" onClick={() => onReplay(missed)}>Retry missed ({missed.length})</button>}
            <button type="button" className={missed.length ? "ghost" : "primary"} onClick={() => onReplay(null)}>Play again</button>
            <button type="button" className="ghost" onClick={onExit}>Menu</button>
          </div>
          {review.canBack && <button type="button" className="linkish" onClick={review.back}>← Review your answers</button>}
          {round.undrawn.length > 0 && (
            <p className="muted small">
              Not drawn yet (no openly licensed model), so not asked: {round.undrawn.map(name).join(", ")}. They're still in Name 'em all.
            </p>
          )}
        </main>
      </div>
    );
  }

  // ── view picker ──
  const regionViews = mapIndex.views.filter((v) => v.region === meta.region);
  const labels = [...new Set(regionViews.map((v) => v.label))];
  const layers = regionViews.filter((v) => v.label === meta.label);
  const pickLabel = (label: string) => {
    const same = regionViews.find((v) => v.label === label && v.layer === meta.layer);
    setViewKey((same ?? regionViews.find((v) => v.label === label)!).key);
  };
  const focus = shown && q && !answered ? targetPaths(q.id) : zoomTo;
  /** Any interaction with the picture after answering keeps this question open. */
  const stay = () => { if (answered) clearTimeout(timer.current); };
  const groupOf = (id: string) => slotForPath(dataset, id, slots) ?? id;
  const can3d = answered && !!meta.model && !!meta.cam;
  const pct = round.questions.length ? (100 * round.current) / round.questions.length : 0;
  const nextLabel = review.index === null ? "Next →" : review.index + 1 >= round.current
    ? (round.endedAt !== null ? "Results →" : "Back to current →") : "Next →";

  return (
    <div className="pick">
      <header className="game-bar">
        <div className="bar-row">
          <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">☰</button>
          <button type="button" className="ghost review-back" onClick={review.back} disabled={!review.canBack}
            aria-label="Previous question" title="Look back at the previous question">←</button>
          <div className="game-title">
            <b>{scopeLabel(dataset, settings.scope)}</b>
            <span className="muted"> · {MODE_NAME}</span>
          </div>
          <button type="button" className={`auto-toggle ${autoNext ? "on" : ""}`} role="switch" aria-checked={autoNext}
            onClick={toggleAutoNext} title="Go to the next question by itself after a right answer">
            <span className="knob" aria-hidden="true" />Auto-next
          </button>
          <div className="tally" aria-label="Score">✓ {correct}</div>
        </div>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={round.questions.length} aria-valuenow={round.current}>
          <div className="progress-fill" style={{ width: `${pct}%` }} />
          <span className="progress-label">{Math.min(round.current + 1, round.questions.length)} / {round.questions.length}</span>
        </div>
        {review.index !== null && <p className="review-banner">Reviewing question {review.index + 1}</p>}
        {mode === "facts" ? (
          <div className="prompt-row">
            <p className="prompt">{q?.field ? FACT_LABELS[q.field] : ""} of <b>{q ? name(q.id) : ""}</b>?</p>
            {answered ? (
              <button ref={nextRef} type="button" className="primary" onClick={next}>{nextLabel}</button>
            ) : (
              <button type="button" className="ghost" onClick={dontKnow}>Show me</button>
            )}
          </div>
        ) : mode === "locate" ? (
          <div className="prompt-row">
            <p className="prompt">Tap: <b>{q ? name(q.id) : ""}</b></p>
            {answered ? (
              <button ref={nextRef} type="button" className="primary" onClick={next}>{nextLabel}</button>
            ) : (
              <button type="button" className="ghost" onClick={dontKnow}>Show me</button>
            )}
          </div>
        ) : (
          <form className="answer-row" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <input
              ref={inputRef}
              className={`answer ${shake ? "shake" : ""}`}
              onAnimationEnd={() => setShake(false)}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={answered ? "" : "Name the highlighted muscle"}
              aria-label="Name the highlighted muscle"
              readOnly={answered}
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint={answered ? "next" : "done"}
            />
            {answered ? (
              <button ref={nextRef} type="submit" className="primary">{nextLabel}</button>
            ) : (
              <>
                <button type="submit" className="primary">Check</button>
                <button type="button" className="ghost" onClick={dontKnow}>?</button>
              </>
            )}
          </form>
        )}
        <p className={`feedback ${message?.tone ?? ""}`} aria-live="polite">{message?.text ?? " "}</p>
      </header>

      <div className="stage">
      <div className="map-wrap" ref={wrapRef} onPointerDownCapture={stay}>
        {is3d && can3d ? (
          <Suspense fallback={<p className="map-status muted">Loading 3D…</p>}>
            <Viewer3D model={meta.model!} cam={meta.cam!} marks={marks} groupOf={groupOf} onTap={onTap} label={meta.label} layer={meta.layer}
              onHover={answered ? onHover : undefined}
              initialOthers={q && dataset.byId.get(q.id)?.layer !== "superficial" ? "ghost" : "solid"} />
          </Suspense>
        ) : view ? (
          <MuscleMap view={view} marks={marks} focus={focus} onTap={onTap} onHover={answered ? onHover : undefined} label={`${meta.label}, ${meta.layerName.toLowerCase()} layer`} />
        ) : (
          <p className="map-status muted">{error ?? "Loading…"}</p>
        )}
        {answered && hover && (
          <div className={`hover-tag ${hover.x > (wrapRef.current?.clientWidth ?? 0) - 180 ? "left" : ""}`}
            style={{ left: hover.x, top: hover.y }} aria-hidden="true">
            {name(groupOf(hover.id))}
          </div>
        )}
      </div>
      {(mode === "facts" || (answered && showFacts && factsId)) && (
        <aside className="side">
          {mode === "facts" && q?.options && (
            <ol className="choices" aria-label="Choices">
              {q.options.map((o, i) => {
                const tone = !answered ? "" : i === q.answer ? "right" : i === chose ? "wrong" : "dim";
                return (
                  <li key={i}>
                    <button type="button" className={`choice ${tone}`} disabled={answered} onClick={() => pickChoice(i)}>
                      <span className="key" aria-hidden="true">{i + 1}</span>{o}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {answered && showFacts && factsId && (
            <FactsCard id={factsId} open={factsOpen} onToggle={() => setFactsOpen(!factsOpen)}
              highlight={mode === "facts" && factsId === q?.id ? q?.field : null} onPick={setFactsId} />
          )}
        </aside>
      )}
      </div>

      <nav className="view-bar" aria-label="View" onPointerDownCapture={stay}>
        {can3d && (
          <button type="button" className={`chip strong ${is3d ? "selected" : ""}`} aria-pressed={is3d} onClick={() => setIs3d(!is3d)}>
            {is3d ? "2D" : "3D"}
          </button>
        )}
        {answered && (
          <button type="button" className={`chip ${showFacts ? "selected" : ""}`} aria-pressed={showFacts} onClick={toggleFacts}
            title="Origin, insertion, action and innervation">
            Facts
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
