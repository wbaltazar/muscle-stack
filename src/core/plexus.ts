// Nerve plexus study: structures, the muscles each nerve supplies (read from the muscle facts),
// questions and answer checking. Pure.
import type { Dataset } from "./data";
import { editDistance } from "./distance";
import { factsFor } from "./facts";
import { normalize } from "./normalize";

export type PlexusId = "brachial" | "lumbosacral" | "cervical";
export type StructureKind = "root" | "trunk" | "division" | "cord" | "branch" | "terminal";

export interface Structure {
  id: string;
  name: string;
  synonyms?: string[];
  kind: StructureKind;
  /** spinal roots, as usually taught */
  roots: string;
  /** structures it comes from (empty for roots) */
  from: string[];
  /** polylines in the plexus's viewBox */
  pts: [number, number][][];
  /** where its name goes; null = no label on the diagram; default = after the last point */
  label?: { x: number; y: number; anchor?: "start" | "middle" | "end"; text?: string } | null;
  /** drawn underneath (posterior structures), so crossings read as over/under */
  deep?: boolean;
  dashed?: boolean;
  /** matches the innervation text of the muscles it supplies */
  match?: RegExp[];
  /** ask "spinal roots of …?" about it */
  askRoots?: boolean;
  sensory?: string;
  note?: string;
}

export interface PlexusDef {
  id: PlexusId;
  name: string;
  roots: string;
  width: number;
  height: number;
  headers: { x: number; text: string }[];
  /** non-tappable landmarks (e.g. CN XII) */
  reference?: { pts: [number, number][]; label: string; x: number; y: number }[];
  nodes: Structure[];
}

export interface Plexus extends PlexusDef {
  byId: Map<string, Structure>;
  children: Map<string, Structure[]>;
  /** structure id → every structure it comes from, transitively */
  ancestors: Map<string, Set<string>>;
  /** structure id → muscle/part ids it supplies (most specific nerve named in their innervation) */
  supplies: Map<string, string[]>;
  /** muscle/part id → the one structure that supplies it (absent when two nerves share it) */
  nerveOf: Map<string, string>;
}

/** Innervation text without hedges ("; sometimes also …", "; small lateral part by …"). */
export function mainInnervation(text: string): string {
  return text.replace(/;\s*(small|sometimes|often|occasionally)[^;]*/gi, "").replace(/\s+motor;.*$/i, "");
}

export function buildPlexus(ds: Dataset, def: PlexusDef): Plexus {
  const byId = new Map(def.nodes.map((n) => [n.id, n]));
  const children = new Map<string, Structure[]>();
  for (const n of def.nodes) for (const p of n.from) (children.get(p) ?? children.set(p, []).get(p)!).push(n);
  const ancestors = new Map<string, Set<string>>();
  const up = (id: string): Set<string> => {
    const hit = ancestors.get(id);
    if (hit) return hit;
    const out = new Set<string>();
    ancestors.set(id, out);
    for (const p of byId.get(id)?.from ?? []) {
      out.add(p);
      for (const a of up(p)) out.add(a);
    }
    return out;
  };
  for (const n of def.nodes) up(n.id);

  const supplies = new Map<string, string[]>();
  const nerveOf = new Map<string, string>();
  for (const m of ds.file.muscles) {
    if (m.kind === "group" || m.extended) continue;
    // whole muscles always; parts only when they name their own nerve
    if (m.kind === "part" && !m.innervation) continue;
    const text = factsFor(ds, m).values.innervation;
    if (!text) continue;
    const main = mainInnervation(text);
    let hits = def.nodes.filter((n) => n.match?.some((r) => r.test(main)));
    // keep the most specific: drop a nerve when one of its branches also matched
    hits = hits.filter((h) => !hits.some((o) => o !== h && ancestors.get(o.id)!.has(h.id)));
    for (const h of hits) (supplies.get(h.id) ?? supplies.set(h.id, []).get(h.id)!).push(m.id);
    if (hits.length === 1) nerveOf.set(m.id, hits[0]!.id);
  }
  return { ...def, byId, children, ancestors, supplies, nerveOf };
}

// ───────────────────────── answers ─────────────────────────

const key = (s: string) => normalize(s).replace(/\b(nerves?|the|of|n|br|branch)\b/g, " ").replace(/\s+/g, " ").trim();

export function formsOf(n: Structure): string[] {
  return [n.name, ...(n.synonyms ?? [])];
}

/** Is a typed name this structure? Forgives "nerve", word order of fillers and small typos. */
export function nameMatches(n: Structure, input: string): boolean {
  const k = key(input);
  if (!k) return false;
  return formsOf(n).some((f) => {
    const t = key(f);
    if (t === k) return true;
    const tol = t.length > 12 ? 2 : t.length > 5 ? 1 : 0;
    return tol > 0 && editDistance(t, k) <= tol;
  });
}

/** Which structure a typed name refers to, if any (for telling the player what they named instead). */
export function findByName(p: Plexus, input: string): Structure | null {
  return p.nodes.find((n) => nameMatches(n, input)) ?? null;
}

// ───────────────────────── questions ─────────────────────────

export type PlexusMode = "study" | "locate" | "identify" | "quiz";
export type QuizKind = "supplies" | "suppliedBy" | "roots" | "from";

export interface PlexusQuestion {
  /** the structure asked about (or the answer, for "supplies") */
  id: string;
  quiz?: { kind: QuizKind; prompt: string; options: string[]; answer: number; muscle?: string };
}

function shuffled<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function withAnswer(right: string, wrong: string[], rng: () => number): { options: string[]; answer: number } | null {
  const uniq = [...new Set(wrong.filter((w) => normalize(w) !== normalize(right)))];
  if (uniq.length < 3) return null;
  const options = shuffled(uniq, rng).slice(0, 3);
  const answer = Math.floor(rng() * 4);
  options.splice(answer, 0, right);
  return { options, answer };
}

/** Structures worth asking about in Locate/Identify (every drawn structure). */
export function askable(p: Plexus): Structure[] {
  return p.nodes;
}

/** All multiple-choice questions a plexus can make (one per fact). */
export function quizPool(ds: Dataset, p: Plexus, rng: () => number): PlexusQuestion[] {
  const out: PlexusQuestion[] = [];
  const related = (a: string, b: string) => a === b || p.ancestors.get(a)!.has(b) || p.ancestors.get(b)!.has(a);
  const nerves = p.nodes.filter((n) => p.supplies.has(n.id));
  const mname = (id: string) => ds.byId.get(id)?.name ?? id;

  // which nerve supplies this muscle?
  for (const [muscle, nerve] of p.nerveOf) {
    const branches = p.nodes.filter((n) => n.kind === "branch" || n.kind === "terminal");
    // prefer other motor nerves; cutaneous ones fill in for small plexuses
    const motor = shuffled(nerves.filter((n) => !related(n.id, nerve)), rng);
    const rest = shuffled(branches.filter((n) => !p.supplies.has(n.id) && !related(n.id, nerve)), rng);
    const wrong = [...motor.slice(0, 3), ...rest].map((n) => n.name);
    const c = withAnswer(p.byId.get(nerve)!.name, wrong.slice(0, Math.max(3, motor.length >= 3 ? 3 : wrong.length)), rng);
    if (c) out.push({ id: nerve, quiz: { kind: "supplies", prompt: `Which nerve supplies ${mname(muscle)}?`, muscle, ...c } });
  }
  // which muscle does this nerve supply?
  for (const n of nerves) {
    const own = (p.supplies.get(n.id) ?? []).filter((m) => p.nerveOf.get(m) === n.id);
    if (!own.length) continue;
    const muscle = own[Math.floor(rng() * own.length)]!;
    const others = [...p.nerveOf].filter(([m, by]) => !related(by, n.id) && !(p.supplies.get(n.id) ?? []).includes(m)).map(([m]) => mname(m));
    const c = withAnswer(mname(muscle), shuffled(others, rng), rng);
    if (c) out.push({ id: n.id, quiz: { kind: "suppliedBy", prompt: `Which muscle does the ${lower(n.name)} supply?`, muscle, ...c } });
  }
  // spinal roots
  const rootStrings = p.nodes.filter((n) => n.kind !== "root").map((n) => n.roots);
  for (const n of p.nodes.filter((x) => x.askRoots)) {
    const c = withAnswer(n.roots, shuffled(rootStrings, rng), rng);
    if (c) out.push({ id: n.id, quiz: { kind: "roots", prompt: `Spinal roots of the ${lower(n.name)}?`, ...c } });
  }
  // where does it come from?
  for (const n of p.nodes) {
    if (n.from.length !== 1 || n.kind === "division") continue;
    const parent = p.byId.get(n.from[0]!)!;
    const pool = p.nodes.filter((o) => o.id !== parent.id && !n.from.includes(o.id) && p.children.has(o.id) && !related(o.id, n.id));
    const sameKind = pool.filter((o) => o.kind === parent.kind);
    const wrong = [...shuffled(sameKind, rng), ...shuffled(pool.filter((o) => o.kind !== parent.kind), rng)].map((o) => o.name);
    const c = withAnswer(parent.name, wrong.slice(0, Math.max(3, sameKind.length)), rng);
    if (c) out.push({ id: n.id, quiz: { kind: "from", prompt: `The ${lower(n.name)} comes from…`, ...c } });
  }
  return out;
}

/** "Median nerve" → "median nerve", but keep capitals of root names (C5) and abbreviations. */
function lower(name: string): string {
  return name.replace(/^[A-Z][a-z]/, (s) => s.toLowerCase());
}

export interface PlexusRound {
  mode: Exclude<PlexusMode, "study">;
  questions: PlexusQuestion[];
  current: number;
  answers: { id: string; correct: boolean }[];
}

export function createPlexusRound(
  ds: Dataset, p: Plexus, mode: PlexusRound["mode"], limit: number | null, rng: () => number,
): PlexusRound {
  const pool = mode === "quiz" ? quizPool(ds, p, rng) : askable(p).map((n) => ({ id: n.id }));
  return { mode, questions: shuffled(pool, rng).slice(0, limit ?? undefined), current: 0, answers: [] };
}

export const plexusAnswered = (r: PlexusRound) => r.answers.length > r.current;
export const plexusDone = (r: PlexusRound) => r.current >= r.questions.length;

export function recordPlexus(r: PlexusRound, correct: boolean): PlexusRound {
  const q = r.questions[r.current];
  if (!q || plexusAnswered(r)) return r;
  return { ...r, answers: [...r.answers, { id: q.id, correct }] };
}

export function nextPlexus(r: PlexusRound): PlexusRound {
  const done = plexusAnswered(r) ? r : recordPlexus(r, false);
  return { ...done, current: r.current + 1 };
}
