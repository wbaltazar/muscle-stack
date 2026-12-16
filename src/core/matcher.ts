// Forgiving answer matching. Pure, data-driven: no muscle-specific strings here.
//
// Pipeline: normalize → exact form → same words in any order → guarded fuzzy.
// Fuzzy (Damerau–Levenshtein) is allowed only when:
//   1. the edit distance is within the length-based threshold;
//   2. "real-word guard": the user did not type a word that the data itself uses to
//      tell two muscles apart, where the candidate has the other word of that pair.
//      Pairs are learned from the data: two forms of *different* entries that differ
//      in exactly one word (teres major/minor → major|minor; abductor/adductor
//      hallucis → abductor|adductor; stylohyoid/mylohyoid). A typo that merely
//      happens to spell some other real word (magnus → "manus") is still allowed;
//   3. the best candidate is unique (or the tie is a deliberately shared name).
import { editDistance } from "./distance";
import { bagKey, normalize } from "./normalize";
import type { Muscle, SharedName } from "./types";

interface IndexedForm {
  id: string;
  form: string;
  tokens: string[];
  tokenSet: Set<string>;
}

export interface MatchIndex {
  exact: Map<string, string[]>;
  bag: Map<string, string[]>;
  forms: IndexedForm[];
  vocab: Set<string>;
  /** "a|b" (sorted) word pairs that distinguish two different entries. */
  discriminators: Set<string>;
  /** sorted id lists of deliberate shared-name groups, joined by "|" */
  sharedSets: Set<string>;
}

export type MatchResult =
  | { type: "exact"; ids: string[]; form: string }
  | { type: "fuzzy"; ids: string[]; form: string; distance: number }
  | { type: "ambiguous"; ids: string[] }
  | { type: "none" };

/** Allowed edits by normalized answer length: ≤4 → 0, 5–8 → 1, ≥9 → 2. */
export function typoThreshold(length: number): number {
  return length <= 4 ? 0 : length <= 8 ? 1 : 2;
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Word pairs that are the only difference between forms of two different entries. */
function learnDiscriminators(forms: IndexedForm[], sharedSets: Set<string>): Set<string> {
  const buckets = new Map<string, { id: string; word: string }[]>();
  for (const f of forms) {
    f.tokens.forEach((word, i) => {
      const key = `${f.tokens.length}:${f.tokens.map((t, j) => (j === i ? "*" : t)).join(" ")}`;
      const b = buckets.get(key);
      if (b) b.push({ id: f.id, word });
      else buckets.set(key, [{ id: f.id, word }]);
    });
  }
  const out = new Set<string>();
  for (const b of buckets.values()) {
    for (let i = 0; i < b.length; i++)
      for (let j = i + 1; j < b.length; j++)
        if (
          b[i]!.id !== b[j]!.id &&
          b[i]!.word !== b[j]!.word &&
          !sharedSets.has([b[i]!.id, b[j]!.id].sort().join("|")) // hand/foot twins are not rivals
        )
          out.add(pairKey(b[i]!.word, b[j]!.word));
  }
  return out;
}

function push(map: Map<string, string[]>, key: string, id: string) {
  const arr = map.get(key);
  if (!arr) map.set(key, [id]);
  else if (!arr.includes(id)) arr.push(id);
}

export function buildIndex(muscles: Muscle[], sharedNames: SharedName[] = []): MatchIndex {
  const exact = new Map<string, string[]>();
  const bag = new Map<string, string[]>();
  const seen = new Set<string>();
  const forms: IndexedForm[] = [];
  const vocab = new Set<string>();
  for (const m of muscles) {
    for (const raw of [m.name, ...(m.latin ? [m.latin] : []), ...m.synonyms]) {
      const form = normalize(raw);
      if (!form) continue;
      push(exact, form, m.id);
      push(bag, bagKey(form), m.id);
      const tokens = form.split(" ");
      tokens.forEach((t) => vocab.add(t));
      const key = `${m.id}|${form}`;
      if (!seen.has(key)) {
        seen.add(key);
        forms.push({ id: m.id, form, tokens, tokenSet: new Set(tokens) });
      }
    }
  }
  // Derived forms: a part named after its parent also answers to the parent's synonyms
  // ("Long head of triceps brachii" → "long head of triceps"). Never overrides a real form.
  const byId = new Map(muscles.map((m) => [m.id, m]));
  for (const m of muscles) {
    const parent = m.parent ? byId.get(m.parent) : undefined;
    if (!parent || m.kind !== "part") continue;
    const own = normalize(m.name);
    const parentName = normalize(parent.name);
    if (!own.includes(parentName)) continue;
    for (const syn of parent.synonyms) {
      const form = own.replace(parentName, normalize(syn));
      if (!form || exact.has(form) || bag.has(bagKey(form))) continue;
      push(exact, form, m.id);
      push(bag, bagKey(form), m.id);
      const tokens = form.split(" ");
      forms.push({ id: m.id, form, tokens, tokenSet: new Set(tokens) });
    }
  }

  const sharedSets = new Set(sharedNames.map((s) => [...s.ids].sort().join("|")));
  return { exact, bag, forms, vocab, discriminators: learnDiscriminators(forms, sharedSets), sharedSets };
}

function isShared(index: MatchIndex, ids: string[]): boolean {
  return index.sharedSets.has([...ids].sort().join("|"));
}

/** True if the user typed one word of a discriminating pair where the candidate has the other. */
function guardRejects(index: MatchIndex, inputTokens: string[], cand: IndexedForm): boolean {
  const inputSet = new Set(inputTokens);
  for (const x of inputTokens) {
    if (!index.vocab.has(x) || cand.tokenSet.has(x)) continue;
    for (const y of cand.tokens) {
      if (inputSet.has(y)) continue;
      if (index.discriminators.has(pairKey(x, y))) return true;
    }
  }
  return false;
}

export function match(index: MatchIndex, input: string): MatchResult {
  const n = normalize(input);
  if (!n) return { type: "none" };

  const exact = index.exact.get(n);
  if (exact) return { type: "exact", ids: exact, form: n };
  const bagHit = index.bag.get(bagKey(n));
  if (bagHit) return { type: "exact", ids: bagHit, form: n };

  const t = typoThreshold(n.length);
  if (t === 0) return { type: "none" };
  const tokens = n.split(" ");

  let best = Infinity;
  let bestIds: string[] = [];
  let bestForm = "";
  for (const f of index.forms) {
    if (Math.abs(f.form.length - n.length) > t) continue;
    const d = editDistance(n, f.form, t);
    if (d > t || d > best) continue;
    if (guardRejects(index, tokens, f)) continue;
    if (d < best) {
      best = d;
      bestIds = [f.id];
      bestForm = f.form;
    } else if (!bestIds.includes(f.id)) {
      bestIds.push(f.id);
    }
  }
  if (bestIds.length === 0) return { type: "none" };
  if (bestIds.length === 1 || isShared(index, bestIds)) {
    return { type: "fuzzy", ids: bestIds, form: bestForm, distance: best };
  }
  return { type: "ambiguous", ids: bestIds };
}
