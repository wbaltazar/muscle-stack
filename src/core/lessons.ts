// Learn mode for muscles: a guided walk through a region, group by group (compartments, layers) in
// teaching order. Each group gets an overview step (all its muscles shown together, with a note),
// then one step per muscle. Pure: picks the views; the UI draws them.
import type { Dataset } from "./data";
import { GROUP_NOTES } from "./lessonNotes";
import { inScopeSlots } from "./locate";
import { bestView, viewScore, type MapIndex, type MapViewMeta } from "./maps";
import { scopeSubregion, type Scope } from "./quiz";

export type LessonStep =
  | { kind: "group"; group: string; title: string; note: string; ids: string[]; viewKey: string | null }
  | { kind: "muscle"; group: string; title: string; id: string; viewKey: string | null };

export interface LessonConfig {
  scope: Scope;
  includeInconstant: boolean;
  includeExtended: boolean;
}

/** A muscle counts as shown in a view when it covers at least this share of the picture (layer-weighted). */
const SHOWN = 0.0004;

/** Subregion id -> its teaching position (regions in menu order, subregions in their listed order). */
function groupOrder(ds: Dataset): Map<string, number> {
  const order = new Map<string, number>();
  let i = 0;
  for (const r of ds.regions.values()) for (const s of [...r.subregions].sort((a, b) => a.order - b.order)) order.set(s.id, i++);
  return order;
}

function regionOf(ds: Dataset, sub: string): string | null {
  for (const r of ds.regions.values()) if (r.subregions.some((s) => s.id === sub)) return r.id;
  return null;
}

/** The view showing most of a group at once (ties: the one where they're most prominent). */
export function groupView(ds: Dataset, index: MapIndex, ids: string[], region: string | null, group: string): MapViewMeta | null {
  let best: MapViewMeta | null = null;
  let bestScore = 0;
  for (const v of index.views) {
    if (region && v.region !== region) continue;
    if (v.focus && !v.focus.includes(group)) continue;
    let shown = 0, sum = 0;
    for (const id of ids) {
      const s = viewScore(ds, id, v);
      if (s >= SHOWN) shown++;
      sum += s;
    }
    const score = shown * 1000 + sum;
    if (shown > 0 && score > bestScore) { bestScore = score; best = v; }
  }
  return best;
}

export function buildLesson(ds: Dataset, index: MapIndex, c: LessonConfig): LessonStep[] {
  const slots = inScopeSlots(ds, { ...c, granularity: "whole" });
  const groups = new Map<string, string[]>();
  for (const id of slots) {
    const m = ds.byId.get(id)!;
    const sub = scopeSubregion(ds, m, c.scope) ?? m.subregion;
    groups.set(sub, [...(groups.get(sub) ?? []), id]);
  }
  const order = groupOrder(ds);
  const steps: LessonStep[] = [];
  for (const [group, ids] of [...groups].sort((a, b) => (order.get(a[0]) ?? 999) - (order.get(b[0]) ?? 999))) {
    const region = c.scope.kind === "region" ? c.scope.region : regionOf(ds, group);
    const n = GROUP_NOTES[group];
    const title = n?.title ?? ds.subregionName.get(group) ?? group;
    steps.push({ kind: "group", group, title, note: n?.note ?? "", ids, viewKey: groupView(ds, index, ids, region, group)?.key ?? null });
    for (const id of ids) steps.push({ kind: "muscle", group, title, id, viewKey: bestView(ds, index, id, region)?.key ?? null });
  }
  return steps;
}
