// "Name 'em all" quiz logic. Pure: every function returns a new state.
import { ancestors, descendants, type Dataset } from "./data";
import { match } from "./matcher";
import { normalize } from "./normalize";
import { isIncluded, slotIds, type Granularity } from "./slots";
import type { Muscle, RegionId } from "./types";

export type LimbPart = "proximal" | "distal";
export type Scope = { kind: "all" } | { kind: "region"; region: RegionId; part?: LimbPart };

/** How each limb splits for study blocks: girdle + arm/thigh vs forearm/leg + hand/foot. */
export const LIMB_PARTS: Partial<Record<RegionId, Record<LimbPart, { label: string; subregions: string[] }>>> = {
  upper_limb: {
    proximal: { label: "Shoulder & arm", subregions: ["ul_axioappendicular", "shoulder", "arm_anterior", "arm_posterior"] },
    distal: { label: "Forearm & hand", subregions: ["forearm_anterior", "forearm_posterior", "hand_thenar", "hand_hypothenar", "hand_central"] },
  },
  lower_limb: {
    proximal: { label: "Hip & thigh", subregions: ["gluteal", "iliopsoas_region", "thigh_anterior", "thigh_medial", "thigh_posterior"] },
    distal: { label: "Leg & foot", subregions: ["leg_anterior", "leg_lateral", "leg_posterior", "foot_dorsum", "sole_1", "sole_2", "sole_3", "sole_4"] },
  },
};

export interface QuizConfig {
  scope: Scope;
  granularity: Granularity;
  includeInconstant: boolean;
  includeExtended: boolean;
  /** seconds; null = untimed */
  timeLimitSec: number | null;
}

export interface SlotGroup {
  id: string;
  name: string;
  slotIds: string[];
}

export interface FoundInfo {
  at: number;
  typo: boolean;
}

export interface QuizState {
  config: QuizConfig;
  /** slot id → display name */
  slotNames: Record<string, string>;
  groups: SlotGroup[];
  total: number;
  found: Record<string, FoundInfo>;
  lastFoundId: string | null;
  startedAt: number;
  endedAt: number | null;
  endReason: "complete" | "timeout" | "gave_up" | null;
  /** normalized form → slot it credits (in-scope only), for the type-ahead prefix check */
  creditForms: [string, string][];
}

export type Feedback =
  | { kind: "correct"; slotId: string; slotName: string; typo: boolean; typedName: string | null }
  | { kind: "already_found"; slotId: string; slotName: string }
  | { kind: "pending" }
  | { kind: "group"; name: string; members: number }
  | { kind: "name_parts"; name: string; parts: number }
  | { kind: "not_counted"; name: string; reason: "inconstant" | "extended" }
  | { kind: "wrong_scope"; name: string; regionName: string }
  | { kind: "ambiguous"; names: string[] }
  | { kind: "no_match" }
  | { kind: "finished" };

export type Trigger = "keystroke" | "enter";

// ───────────────────────── scope ─────────────────────────

/** The subregion an entry appears under for this scope, or null if out of scope. */
export function scopeSubregion(ds: Dataset, m: Muscle, scope: Scope): string | null {
  if (scope.kind === "all") return m.subregion;
  const part = scope.part ? LIMB_PARTS[scope.region]?.[scope.part]?.subregions : undefined;
  const ok = (sub: string) => !part || part.includes(sub);
  for (const e of [m, ...ancestors(ds, m)]) {
    // Parents always share their child's region (validator rule), so m is home here too.
    // A muscle listed in two subregions (anconeus: arm and forearm) counts in either half of a limb.
    const subs = [
      ...(e.region === scope.region ? [m.subregion] : []),
      ...(e.alsoIn ?? []).filter((a) => a.region === scope.region).map((a) => a.subregion),
    ];
    const hit = subs.find(ok);
    if (hit) return hit;
  }
  return null;
}

export function scopeLabel(ds: Dataset, scope: Scope): string {
  if (scope.kind === "all") return "Whole body";
  const name = ds.regions.get(scope.region)!.name;
  const part = scope.part && LIMB_PARTS[scope.region]?.[scope.part];
  return part ? `${name}: ${part.label.toLowerCase()}` : name;
}

/** Default time: ~12 s per slot, rounded up to a whole minute. */
export function defaultTimeLimitSec(slotCount: number): number {
  return Math.max(60, Math.ceil((slotCount * 12) / 60) * 60);
}

/** Slot ids for a config without building a whole quiz (for menus). */
export function countSlots(ds: Dataset, config: Omit<QuizConfig, "timeLimitSec">): number {
  const inScope = ds.file.muscles.filter((m) => scopeSubregion(ds, m, config.scope) !== null);
  return slotIds(inScope, config.granularity, config).length;
}

// ───────────────────────── lifecycle ─────────────────────────

export function createQuiz(ds: Dataset, config: QuizConfig, now: number): QuizState {
  const inScope = ds.file.muscles.filter((m) => scopeSubregion(ds, m, config.scope) !== null);
  const slots = slotIds(inScope, config.granularity, config);
  const slotSet = new Set(slots);

  // Group slots by subregion, in region → subregion order.
  const groups: SlotGroup[] = [];
  const multiRegion = config.scope.kind === "all";
  for (const r of ds.file.regions) {
    for (const s of [...r.subregions].sort((a, b) => a.order - b.order)) {
      const ids = slots.filter((id) => scopeSubregion(ds, ds.byId.get(id)!, config.scope) === s.id);
      if (ids.length) groups.push({ id: s.id, name: multiRegion ? `${r.name} · ${s.name}` : s.name, slotIds: ids });
    }
  }

  const creditForms: [string, string][] = [];
  for (const m of inScope) {
    const slot = [m, ...ancestors(ds, m)].find((e) => slotSet.has(e.id));
    if (!slot) continue;
    for (const f of [m.name, ...(m.latin ? [m.latin] : []), ...m.synonyms]) creditForms.push([normalize(f), slot.id]);
  }

  return {
    config,
    slotNames: Object.fromEntries(slots.map((id) => [id, ds.byId.get(id)!.name])),
    groups,
    total: slots.length,
    found: {},
    lastFoundId: null,
    startedAt: now,
    endedAt: null,
    endReason: null,
    creditForms,
  };
}

type Resolution =
  | { rank: 0 | 1; slotId: string; via: Muscle }
  | { rank: 2; fb: Feedback }
  | { rank: 3; fb: Feedback }
  | { rank: 4; fb: Feedback };

function resolve(ds: Dataset, state: QuizState, id: string): Resolution {
  const m = ds.byId.get(id)!;
  for (const e of [m, ...ancestors(ds, m)]) {
    if (state.slotNames[e.id] !== undefined) return { rank: state.found[e.id] ? 1 : 0, slotId: e.id, via: m };
  }
  const inSlots = descendants(ds, id).filter((d) => state.slotNames[d.id] !== undefined).length;
  if (inSlots > 0) {
    return m.kind === "group"
      ? { rank: 2, fb: { kind: "group", name: m.name, members: inSlots } }
      : { rank: 2, fb: { kind: "name_parts", name: m.name, parts: inSlots } };
  }
  if (scopeSubregion(ds, m, state.config.scope) !== null) {
    const excludedBy = [m, ...ancestors(ds, m)].find((e) => !isIncluded(e, state.config));
    const reason = excludedBy?.inconstant ? "inconstant" : "extended";
    return { rank: 3, fb: { kind: "not_counted", name: m.name, reason } };
  }
  return { rank: 4, fb: { kind: "wrong_scope", name: m.name, regionName: ds.regions.get(m.region)!.name } };
}

/**
 * Submit what's in the answer box.
 * - keystroke: only an exact match to an unfound slot counts, and only if the text isn't the start of
 *   another unfound in-scope answer ("biceps" while "biceps femoris" is still open → pending).
 *   Everything else returns feedback null so typing isn't interrupted.
 * - enter: typo tolerance applies and every outcome gets feedback.
 */
export function submitAnswer(
  ds: Dataset,
  state: QuizState,
  input: string,
  trigger: Trigger,
  now: number,
): { state: QuizState; feedback: Feedback | null } {
  if (state.endedAt !== null) return { state, feedback: trigger === "enter" ? { kind: "finished" } : null };
  const r = match(ds.index, input);
  if (trigger === "keystroke" && r.type !== "exact") return { state, feedback: null };
  if (r.type === "none") return { state, feedback: trigger === "enter" && normalize(input) ? { kind: "no_match" } : null };
  if (r.type === "ambiguous") {
    return { state, feedback: { kind: "ambiguous", names: r.ids.map((id) => ds.byId.get(id)!.name) } };
  }

  const best = r.ids.map((id) => resolve(ds, state, id)).sort((a, b) => a.rank - b.rank)[0]!;

  if (best.rank === 0) {
    if (trigger === "keystroke") {
      const n = normalize(input);
      const longer = state.creditForms.some(
        ([form, slot]) => slot !== best.slotId && !state.found[slot] && form.startsWith(n + " "),
      );
      if (longer) return { state, feedback: { kind: "pending" } };
    }
    const found = { ...state.found, [best.slotId]: { at: now, typo: r.type === "fuzzy" } };
    const complete = Object.keys(found).length === state.total;
    const slotName = state.slotNames[best.slotId]!;
    return {
      state: {
        ...state,
        found,
        lastFoundId: best.slotId,
        endedAt: complete ? now : null,
        endReason: complete ? "complete" : null,
      },
      feedback: {
        kind: "correct",
        slotId: best.slotId,
        slotName,
        typo: r.type === "fuzzy",
        typedName: best.via.id !== best.slotId ? best.via.name : null,
      },
    };
  }
  if (trigger === "keystroke") return { state, feedback: null };
  if ("fb" in best) return { state, feedback: best.fb };
  return { state, feedback: { kind: "already_found", slotId: best.slotId, slotName: state.slotNames[best.slotId]! } };
}

export function tick(state: QuizState, now: number): QuizState {
  if (state.endedAt !== null || state.config.timeLimitSec === null) return state;
  const end = state.startedAt + state.config.timeLimitSec * 1000;
  return now >= end ? { ...state, endedAt: end, endReason: "timeout" } : state;
}

export function giveUp(state: QuizState, now: number): QuizState {
  return state.endedAt !== null ? state : { ...state, endedAt: now, endReason: "gave_up" };
}

export function elapsedMs(state: QuizState, now: number): number {
  return (state.endedAt ?? now) - state.startedAt;
}

export function remainingMs(state: QuizState, now: number): number | null {
  if (state.config.timeLimitSec === null) return null;
  return Math.max(0, state.config.timeLimitSec * 1000 - elapsedMs(state, now));
}

export function foundCount(state: QuizState): number {
  return Object.keys(state.found).length;
}

export function missedByGroup(state: QuizState): { group: string; names: string[] }[] {
  return state.groups
    .map((g) => ({ group: g.name, names: g.slotIds.filter((id) => !state.found[id]).map((id) => state.slotNames[id]!) }))
    .filter((g) => g.names.length > 0);
}
