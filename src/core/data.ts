import { buildIndex, type MatchIndex } from "./matcher";
import type { Muscle, MuscleFile, Region, RegionId } from "./types";

/** muscles.json plus lookup tables, built once. */
export interface Dataset {
  file: MuscleFile;
  byId: Map<string, Muscle>;
  children: Map<string, Muscle[]>;
  regions: Map<RegionId, Region>;
  subregionName: Map<string, string>;
  index: MatchIndex;
}

export function prepareDataset(file: MuscleFile): Dataset {
  const byId = new Map(file.muscles.map((m) => [m.id, m]));
  const children = new Map<string, Muscle[]>();
  for (const m of file.muscles) {
    if (!m.parent) continue;
    const arr = children.get(m.parent);
    if (arr) arr.push(m);
    else children.set(m.parent, [m]);
  }
  const subregionName = new Map<string, string>();
  for (const r of file.regions) for (const s of r.subregions) subregionName.set(s.id, s.name);
  return {
    file,
    byId,
    children,
    regions: new Map(file.regions.map((r) => [r.id, r])),
    subregionName,
    index: buildIndex(file.muscles, file.sharedNames),
  };
}

export function ancestors(ds: Dataset, m: Muscle): Muscle[] {
  const out: Muscle[] = [];
  for (let p = m.parent ? ds.byId.get(m.parent) : undefined; p; p = p.parent ? ds.byId.get(p.parent) : undefined) {
    out.push(p);
  }
  return out;
}

export function descendants(ds: Dataset, id: string): Muscle[] {
  const out: Muscle[] = [];
  const stack = [...(ds.children.get(id) ?? [])];
  while (stack.length) {
    const m = stack.pop()!;
    out.push(m);
    stack.push(...(ds.children.get(m.id) ?? []));
  }
  return out;
}
