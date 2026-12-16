// "Locate" (tap the named muscle), "Identify" (name the highlighted muscle) and
// "Facts" (pick the shown muscle's origin, insertion, action or nerve) rounds. Pure.
import { ancestors, descendants, type Dataset } from "./data";
import { FACT_FIELDS, type FactField } from "./facts";
import { makeChoices } from "./factsQuiz";
import { bestView, pathIdsFor, slotForPath, type MapIndex } from "./maps";
import { match } from "./matcher";
import { normalize } from "./normalize";
import { scopeSubregion, type Scope } from "./quiz";
import { slotIds, type Granularity } from "./slots";

export type PickMode = "locate" | "identify" | "facts";

export interface RoundConfig {
  mode: PickMode;
  scope: Scope;
  granularity: Granularity;
  includeInconstant: boolean;
  includeExtended: boolean;
  /** cap on questions; null = every drawable muscle in scope */
  limit: number | null;
  /** ask only these slots (e.g. retry the ones missed); null = all */
  only?: string[] | null;
  /** facts mode: which facts to ask about (default all four) */
  factFields?: FactField[];
}

export interface Question {
  id: string;
  /** view the question opens on */
  viewKey: string;
  /** facts mode: the fact asked, its options and the right one's index */
  field?: FactField;
  options?: string[];
  answer?: number;
}

export interface AnswerRecord {
  id: string;
  correct: boolean;
  /** locate: slot id tapped; identify: text typed; null = gave up */
  given: string | null;
  typo: boolean;
}

export interface RoundState {
  config: RoundConfig;
  /** every slot in scope (tapped paths resolve to these) */
  slots: string[];
  questions: Question[];
  /** in-scope slots with no drawing yet: they stay recall-only */
  undrawn: string[];
  current: number;
  answers: AnswerRecord[];
  startedAt: number;
  endedAt: number | null;
}

export type LocateResult =
  | { kind: "correct"; id: string }
  | { kind: "wrong"; id: string; tapped: string | null }
  | { kind: "finished" };

export type IdentifyResult =
  | { kind: "correct"; id: string; typo: boolean; typedName: string | null }
  | { kind: "wrong"; id: string; guessed: string | null }
  | { kind: "too_general"; name: string }
  | { kind: "too_specific"; name: string }
  | { kind: "ambiguous"; names: string[] }
  | { kind: "empty" }
  | { kind: "finished" };

export function inScopeSlots(ds: Dataset, c: Omit<RoundConfig, "mode" | "limit" | "only">): string[] {
  const inScope = ds.file.muscles.filter((m) => scopeSubregion(ds, m, c.scope) !== null);
  return slotIds(inScope, c.granularity, c);
}

/** Slots in scope that have a drawing, and those that don't. */
export function drawable(ds: Dataset, index: MapIndex, c: Omit<RoundConfig, "mode" | "limit" | "only">) {
  const slots = inScopeSlots(ds, c);
  const drawn: Question[] = [];
  const undrawn: string[] = [];
  const region = c.scope.kind === "region" ? c.scope.region : null;
  for (const id of slots) {
    const v = bestView(ds, index, id, region);
    if (v) drawn.push({ id, viewKey: v.key });
    else undrawn.push(id);
  }
  return { slots, drawn, undrawn };
}

export function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function createRound(ds: Dataset, index: MapIndex, config: RoundConfig, rng: () => number, now: number): RoundState {
  const { slots, drawn, undrawn } = drawable(ds, index, config);
  const pool = config.only ? drawn.filter((q) => config.only!.includes(q.id)) : drawn;
  let questions = shuffle(pool, rng).slice(0, config.limit ?? undefined);
  if (config.mode === "facts") {
    const fields = config.factFields?.length ? config.factFields : [...FACT_FIELDS];
    // spread the fields evenly, starting at a random one
    const start = Math.floor(rng() * fields.length);
    questions = questions.flatMap((q, i) => {
      const field = fields[(start + i) % fields.length]!;
      const c = makeChoices(ds, q.id, field, rng);
      return c ? [{ ...q, field, options: c.options, answer: c.answer }] : [];
    });
  }
  return { config, slots, questions, undrawn, current: 0, answers: [], startedAt: now, endedAt: questions.length ? null : now };
}

export const currentQuestion = (s: RoundState): Question | null => (s.endedAt === null ? s.questions[s.current] ?? null : null);

function record(s: RoundState, a: AnswerRecord): RoundState {
  return { ...s, answers: [...s.answers, a] };
}

/** Move on after an answer has been recorded (or skip the question). */
export function nextQuestion(s: RoundState, now: number): RoundState {
  const q = currentQuestion(s);
  if (!q) return s;
  const answered = s.answers.length > s.current ? s : record(s, { id: q.id, correct: false, given: null, typo: false });
  const current = s.current + 1;
  return { ...answered, current, endedAt: current >= s.questions.length ? now : null };
}

export const isAnswered = (s: RoundState): boolean => s.answers.length > s.current;

/** "I don't know": count a miss and let the UI show the answer before moving on. */
export function revealAnswer(s: RoundState): RoundState {
  const q = currentQuestion(s);
  if (!q || isAnswered(s)) return s;
  return record(s, { id: q.id, correct: false, given: null, typo: false });
}

/** Tap on a path in the current view. */
export function answerLocate(ds: Dataset, s: RoundState, pathId: string): { state: RoundState; result: LocateResult } {
  const q = currentQuestion(s);
  if (!q || isAnswered(s)) return { state: s, result: { kind: "finished" } };
  const own = new Set([q.id, ...descendants(ds, q.id).map((m) => m.id)]);
  const correct = own.has(pathId);
  const tapped = correct ? q.id : slotForPath(ds, pathId, new Set(s.slots)) ?? pathId;
  const state = record(s, { id: q.id, correct, given: tapped, typo: false });
  return { state, result: correct ? { kind: "correct", id: q.id } : { kind: "wrong", id: q.id, tapped } };
}

/** Typed answer for the highlighted muscle. Only "correct" and "wrong" use up the question. */
export function answerIdentify(ds: Dataset, s: RoundState, input: string): { state: RoundState; result: IdentifyResult } {
  const q = currentQuestion(s);
  if (!q || isAnswered(s)) return { state: s, result: { kind: "finished" } };
  if (!input.trim()) return { state: s, result: { kind: "empty" } };
  const r = match(ds.index, input);
  const name = (id: string) => ds.byId.get(id)?.name ?? id;
  if (r.type === "ambiguous") return { state: s, result: { kind: "ambiguous", names: r.ids.map(name) } };
  if (r.type !== "none") {
    if (r.ids.includes(q.id)) {
      const typo = r.type === "fuzzy";
      const display = name(q.id);
      return {
        state: record(s, { id: q.id, correct: true, given: input, typo }),
        result: { kind: "correct", id: q.id, typo, typedName: typo ? null : r.form === normalize(display) ? null : input.trim() },
      };
    }
    const target = ds.byId.get(q.id)!;
    const up = new Set(ancestors(ds, target).map((m) => m.id));
    const down = new Set(descendants(ds, q.id).map((m) => m.id));
    const general = r.ids.find((id) => up.has(id));
    if (general) return { state: s, result: { kind: "too_general", name: name(general) } };
    const specific = r.ids.find((id) => down.has(id));
    if (specific) return { state: s, result: { kind: "too_specific", name: name(specific) } };
  }
  const guessed = r.type === "none" ? null : name(r.ids[0]!);
  return { state: record(s, { id: q.id, correct: false, given: input, typo: false }), result: { kind: "wrong", id: q.id, guessed } };
}

export type FactsResult = { kind: "correct"; id: string } | { kind: "wrong"; id: string; chose: number } | { kind: "finished" };

/** Facts mode: the option picked. */
export function answerFacts(s: RoundState, choice: number): { state: RoundState; result: FactsResult } {
  const q = currentQuestion(s);
  if (!q || isAnswered(s) || q.answer === undefined) return { state: s, result: { kind: "finished" } };
  const correct = choice === q.answer;
  const state = record(s, { id: q.id, correct, given: q.options?.[choice] ?? null, typo: false });
  return { state, result: correct ? { kind: "correct", id: q.id } : { kind: "wrong", id: q.id, chose: choice } };
}

export function score(s: RoundState): { correct: number; answered: number } {
  return { correct: s.answers.filter((a) => a.correct).length, answered: s.answers.length };
}

export { pathIdsFor };
