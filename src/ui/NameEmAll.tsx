import { useEffect, useMemo, useRef, useState } from "react";
import {
  createQuiz,
  defaultTimeLimitSec,
  foundCount,
  giveUp,
  remainingMs,
  elapsedMs,
  scopeLabel,
  countSlots,
  submitAnswer,
  tick,
  type Feedback,
  type QuizState,
  type Trigger,
} from "../core/quiz";
import { dataset } from "./dataset";
import { describeFeedback } from "./feedback";
import type { Settings } from "./settings";

function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function startQuiz(settings: Settings): QuizState {
  const n = countSlots(dataset, settings);
  const timeLimitSec =
    settings.timer === "auto" ? defaultTimeLimitSec(n) : settings.timer === null ? null : settings.timer * 60;
  return createQuiz(dataset, { ...settings, timeLimitSec }, Date.now());
}

const END_TITLE = { complete: "All found!", timeout: "Time's up", gave_up: "Here's what you missed" } as const;

export function NameEmAll({ settings, onExit, onReplay }: { settings: Settings; onExit: () => void; onReplay: () => void }) {
  const [quiz, setQuiz] = useState<QuizState>(() => startQuiz(settings));
  const [text, setText] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [now, setNow] = useState(Date.now());
  const [shake, setShake] = useState(false);
  const [missedOnly, setMissedOnly] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ended = quiz.endedAt !== null;

  // Clock: re-render 4×/s and end the quiz on timeout.
  useEffect(() => {
    if (ended) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      setQuiz((q) => tick(q, n));
    }, 250);
    return () => clearInterval(t);
  }, [ended]);

  useEffect(() => {
    if (ended) inputRef.current?.blur();
  }, [ended]);

  const submit = (value: string, trigger: Trigger) => {
    const result = submitAnswer(dataset, quiz, value, trigger, Date.now());
    setQuiz(result.state);
    if (result.feedback) setFeedback(result.feedback);
    if (result.feedback?.kind === "correct") setText("");
    if (trigger === "enter" && result.feedback && result.feedback.kind !== "correct") {
      setShake(true);
      inputRef.current?.select();
    }
  };

  const found = foundCount(quiz);
  const remaining = remainingMs(quiz, now);
  const fbView = feedback ? describeFeedback(feedback) : null;
  const pct = quiz.total ? (found / quiz.total) * 100 : 0;
  const missed = quiz.total - found;
  const title = useMemo(() => scopeLabel(dataset, settings.scope), [settings.scope]);

  return (
    <div className={`game ${ended ? "ended" : ""}`}>
      <header className="game-bar">
        <div className="bar-row">
          <button type="button" className="ghost" onClick={onExit} aria-label="Back to menu">
            ← Menu
          </button>
          <div className="game-title">
            <strong>{title}</strong>
            <span className="muted"> · Name 'em all</span>
          </div>
          <div className={`clock ${remaining !== null && remaining < 30_000 && !ended ? "low" : ""}`} aria-label="Time">
            {remaining === null ? formatClock(elapsedMs(quiz, now)) : formatClock(remaining)}
          </div>
        </div>

        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={quiz.total} aria-valuenow={found}>
          <div className="progress-fill" style={{ width: `${pct}%` }} />
          <span className="progress-label">
            {found}/{quiz.total}
          </span>
        </div>

        {!ended ? (
          <div className="answer-row">
            <input
              ref={inputRef}
              className={`answer ${shake ? "shake" : ""}`}
              onAnimationEnd={() => setShake(false)}
              value={text}
              autoFocus
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder="Type a muscle…"
              aria-label="Muscle name"
              onChange={(e) => {
                setText(e.target.value);
                submit(e.target.value, "keystroke");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit(text, "enter");
              }}
            />
            <button type="button" className="ghost give-up" onClick={() => setQuiz((q) => giveUp(q, Date.now()))}>
              Give up
            </button>
          </div>
        ) : (
          <div className="end-panel">
            <div>
              <h2>{END_TITLE[quiz.endReason!]}</h2>
              <p>
                {found}/{quiz.total} in {formatClock(elapsedMs(quiz, now))}
                {missed > 0 && <span className="muted"> · {missed} missed (in red below)</span>}
              </p>
            </div>
            <div className="end-actions">
              {missed > 0 && found > 0 && (
                <button type="button" className="ghost" aria-pressed={missedOnly} onClick={() => setMissedOnly((v) => !v)}>
                  {missedOnly ? "Show all" : "Missed only"}
                </button>
              )}
              <button type="button" className="primary" onClick={onReplay}>
                Play again
              </button>
              <button type="button" className="ghost" onClick={onExit}>
                Change region
              </button>
            </div>
          </div>
        )}

        <p className={`feedback ${fbView?.tone ?? ""}`} aria-live="polite">
          {!ended && fbView ? fbView.text : " "}
        </p>
      </header>

      <main className="slot-groups">
        {quiz.groups.map((g) => {
          const gFound = g.slotIds.filter((id) => quiz.found[id]).length;
          const hideFound = ended && missedOnly;
          if (hideFound && gFound === g.slotIds.length) return null;
          return (
            <section key={g.id} className={`slot-group ${gFound === g.slotIds.length ? "done" : ""}`}>
              <h3>
                <span>{g.name}</span>
                <span className="count">
                  {gFound}/{g.slotIds.length}
                </span>
              </h3>
              <ol>
                {g.slotIds.map((id) => {
                  const f = quiz.found[id];
                  if (hideFound && f) return null;
                  const cls = f ? `found ${quiz.lastFoundId === id ? "latest" : ""}` : ended ? "missed" : "empty";
                  return (
                    <li key={id} className={cls}>
                      {f || ended ? quiz.slotNames[id] : " "}
                      {f?.typo && (
                        <span className="typo" title="Accepted with a typo">
                          ~
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </main>
    </div>
  );
}
