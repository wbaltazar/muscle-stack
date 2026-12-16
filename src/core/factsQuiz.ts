// Multiple-choice questions on origin, insertion, action and innervation. Pure.
import type { Dataset } from "./data";
import { factsFor, type FactField, type Facts } from "./facts";
import { normalize } from "./normalize";
import type { Muscle } from "./types";

const STOP = new Set([
  "of", "the", "and", "to", "a", "in", "on", "at", "by", "via", "from", "with", "its", "it", "or", "for",
  "nerve", "nerves", "branch", "branches", "part", "head", "deep", "superficial", "surface", "surfaces",
]);

const tokenCache = new Map<string, Set<string>>();
const normCache = new Map<string, string>();
const norm = (t: string) => normCache.get(t) ?? normCache.set(t, normalize(t)).get(t)!;

/** Meaningful words of a fact, for spotting near-duplicates. */
export function factTokens(text: string): Set<string> {
  const hit = tokenCache.get(text);
  if (hit) return hit;
  const out = new Set(
    normalize(text.replace(/\([^)]*\)/g, " "))
      .split(" ")
      .filter((w) => w.length > 1 && !STOP.has(w)),
  );
  tokenCache.set(text, out);
  return out;
}

/** True when two facts are the same or one could pass for (part of) the other. */
export function tooSimilar(a: string, b: string): boolean {
  if (norm(a) === norm(b)) return true;
  const ta = factTokens(a), tb = factTokens(b);
  if (!ta.size || !tb.size) return false;
  let shared = 0;
  for (const w of ta) if (tb.has(w)) shared++;
  return shared / Math.min(ta.size, tb.size) >= 0.6;
}

export interface Choices {
  options: string[];
  answer: number;
}

/**
 * Four options for one field of one entry: the right value and three that are clearly wrong.
 * Distractors come first from the same subregion, then the same region, then anywhere, so they look plausible.
 */
export function makeChoices(ds: Dataset, id: string, field: FactField, rng: () => number, n = 4): Choices | null {
  const m = ds.byId.get(id);
  if (!m) return null;
  const facts = allFacts(ds);
  const right = facts.get(id)!.values[field];
  if (!right) return null;
  const tiers: Muscle[][] = [[], [], []];
  for (const o of ds.file.muscles) {
    if (o.id === id || o.kind === "group" || o.extended) continue;
    tiers[o.subregion === m.subregion ? 0 : o.region === m.region ? 1 : 2]!.push(o);
  }
  const picked: string[] = [];
  for (const tier of tiers) {
    for (const o of shuffled(tier, rng)) {
      if (picked.length >= n - 1) break;
      const v = facts.get(o.id)!.values[field];
      if (!v || tooSimilar(v, right) || picked.some((p) => tooSimilar(p, v))) continue;
      picked.push(v);
    }
  }
  if (picked.length < n - 1) return null;
  const answer = Math.floor(rng() * n);
  const options = [...picked];
  options.splice(answer, 0, right);
  return { options, answer };
}

const factsCache = new WeakMap<Dataset, Map<string, Facts>>();
function allFacts(ds: Dataset): Map<string, Facts> {
  let f = factsCache.get(ds);
  if (!f) factsCache.set(ds, (f = new Map(ds.file.muscles.map((m) => [m.id, factsFor(ds, m)]))));
  return f;
}

function shuffled<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
