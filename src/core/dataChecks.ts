// Pure validation of a MuscleFile. Used by scripts/validate-data.ts and by tests.
import { editDistance } from "./distance";
import { bagKey, normalize } from "./normalize";
import { slotIds } from "./slots";
import { KINDS, LAYERS, REGION_IDS, type Muscle, type MuscleFile, type RegionId } from "./types";

export { slotIds } from "./slots";

export interface RegionStats {
  region: RegionId;
  entries: number;
  /** Quiz slots at "whole muscle" granularity, with inconstant/extended excluded. */
  wholeMuscles: number;
  /** Quiz slots at "every part" granularity, with inconstant/extended excluded. */
  leafParts: number;
  inconstant: number;
  extended: number;
}

export interface CheckResult {
  errors: string[];
  warnings: string[];
  nearCollisions: { a: string; b: string; formA: string; formB: string; distance: number }[];
  stats: RegionStats[];
}

const ID_RE = /^[a-z0-9]+(_[a-z0-9]+)*$/;

/** Every accepted surface form of an entry (name, Latin, synonyms). */
export function formsOf(m: Muscle): string[] {
  return [m.name, ...(m.latin ? [m.latin] : []), ...m.synonyms];
}

export function checkMuscleFile(file: MuscleFile, opts: { nearCollisions?: boolean; requireFacts?: boolean } = {}): CheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (s: string) => errors.push(s);

  // ── regions table ──
  const subregionRegion = new Map<string, RegionId>();
  const regionIds = new Set<string>();
  for (const r of file.regions ?? []) {
    if (!(REGION_IDS as readonly string[]).includes(r.id)) err(`regions: unknown region id "${r.id}"`);
    if (regionIds.has(r.id)) err(`regions: duplicate region "${r.id}"`);
    regionIds.add(r.id);
    for (const s of r.subregions) {
      if (subregionRegion.has(s.id)) err(`regions: duplicate subregion id "${s.id}"`);
      subregionRegion.set(s.id, r.id);
    }
  }
  for (const r of REGION_IDS) if (!regionIds.has(r)) err(`regions: region "${r}" missing from regions table`);

  // ── per-entry schema ──
  const byId = new Map<string, Muscle>();
  for (const [i, m] of (file.muscles ?? []).entries()) {
    const where = `muscles[${i}] (${m?.id ?? "no id"})`;
    if (typeof m.id !== "string" || !ID_RE.test(m.id)) err(`${where}: id must be snake_case [a-z0-9_]`);
    if (byId.has(m.id)) err(`${where}: duplicate id "${m.id}"`);
    byId.set(m.id, m);
    if (typeof m.name !== "string" || !m.name.trim()) err(`${where}: missing name`);
    if (m.latin !== null && typeof m.latin !== "string") err(`${where}: latin must be string or null`);
    if (m.latin === null) warnings.push(`${m.id}: no Latin name recorded`);
    if (!Array.isArray(m.synonyms)) err(`${where}: synonyms must be an array`);
    if (!(REGION_IDS as readonly string[]).includes(m.region)) err(`${where}: unknown region "${m.region}"`);
    if (subregionRegion.get(m.subregion) !== m.region)
      err(`${where}: subregion "${m.subregion}" is not in region "${m.region}"`);
    if (!(LAYERS as readonly string[]).includes(m.layer)) err(`${where}: invalid layer "${m.layer}"`);
    if (!(KINDS as readonly string[]).includes(m.kind)) err(`${where}: invalid kind "${m.kind}"`);
    if (typeof m.bilateral !== "boolean") err(`${where}: bilateral must be boolean`);
    for (const a of m.alsoIn ?? []) {
      if (subregionRegion.get(a.subregion) !== a.region)
        err(`${where}: alsoIn subregion "${a.subregion}" is not in region "${a.region}"`);
      if (a.subregion === m.subregion) err(`${where}: alsoIn repeats the home subregion`);
    }
    const seen = new Set<string>();
    for (const f of formsOf(m)) {
      const n = normalize(f);
      if (!n) err(`${where}: form "${f}" normalizes to an empty string`);
      if (f !== m.latin && seen.has(n) && m.synonyms.includes(f)) warnings.push(`${m.id}: redundant synonym "${f}"`);
      seen.add(n);
    }
  }

  // ── study facts ──
  for (const m of byId.values()) {
    for (const f of ["origin", "insertion", "action", "innervation"] as const) {
      const v = m[f];
      if (v === undefined) continue;
      if (typeof v !== "string" || !v.trim() || v !== v.trim()) err(`${m.id}: ${f} must be a trimmed, non-empty string`);
      else if (v.length > 400) err(`${m.id}: ${f} is over 400 characters`);
    }
    if (m.innervation && !/\((C|T|L|S|CN )[^)]*\)|\b(C|T|L|S)\d|rami|ramus|intercostal nerves|pectoral nerves/i.test(m.innervation))
      warnings.push(`${m.id}: innervation names no spinal roots or cranial nerve`);
  }
  // synergists and antagonists: each names other existing entries
  for (const m of byId.values()) {
    for (const r of m.relations ?? []) {
      if (!r.movement?.trim()) err(`${m.id}: a relation has no movement`);
      for (const x of [...r.synergists, ...r.antagonists]) {
        if (!byId.has(x)) err(`${m.id}: ${r.movement} names unknown entry "${x}"`);
        else if (x === m.id) err(`${m.id}: ${r.movement} lists the muscle itself`);
      }
      if (!r.synergists.length && !r.antagonists.length) err(`${m.id}: ${r.movement} has neither synergists nor antagonists`);
    }
  }
  for (const m of opts.requireFacts ? byId.values() : []) {
    if (m.kind === "group") continue;
    for (const f of ["origin", "insertion", "action", "innervation"] as const) {
      let e: Muscle | undefined = m;
      // (bounded: a parent cycle is reported above, don't loop on it)
      for (let n = 0; e && !e[f] && n < 20; n++) e = e.parent ? byId.get(e.parent) : undefined;
      if (e && !e[f]) continue;
      if (!e) err(`${m.id}: no ${f} (its own or a parent's)`);
    }
  }

  // ── hierarchy ──
  const children = new Map<string, Muscle[]>();
  for (const m of byId.values()) {
    if (m.parent === null) {
      if (m.kind === "part") err(`${m.id}: a part must have a parent`);
      continue;
    }
    const p = byId.get(m.parent);
    if (!p) {
      err(`${m.id}: parent "${m.parent}" does not exist`);
      continue;
    }
    (children.get(p.id) ?? children.set(p.id, []).get(p.id)!).push(m);
    if (p.region !== m.region) err(`${m.id}: parent "${p.id}" is in a different region`);
    if (m.kind === "group" && p.kind !== "group") err(`${m.id}: a group can only sit under a group`);
    if (m.kind === "muscle" && p.kind !== "group") err(`${m.id}: a muscle can only sit under a group (got ${p.kind})`);
    if (m.kind === "part" && p.kind === "group") err(`${m.id}: a part must sit under a muscle or part, not a group`);
    // cycle check
    const visited = new Set<string>([m.id]);
    for (let q: Muscle | undefined = p; q; q = q.parent ? byId.get(q.parent) : undefined) {
      if (visited.has(q.id)) {
        err(`${m.id}: parent cycle through "${q.id}"`);
        break;
      }
      visited.add(q.id);
    }
  }
  for (const m of byId.values()) if (m.kind === "group" && !children.has(m.id)) err(`${m.id}: group has no members`);

  // ── coverage ──
  const usedSub = new Set<string>();
  const regionCount = new Map<string, number>();
  for (const m of byId.values()) {
    usedSub.add(m.subregion);
    for (const a of m.alsoIn ?? []) usedSub.add(a.subregion);
    regionCount.set(m.region, (regionCount.get(m.region) ?? 0) + 1);
  }
  for (const r of REGION_IDS) if (!regionCount.get(r)) err(`coverage: region "${r}" has no muscles`);
  for (const s of subregionRegion.keys()) if (!usedSub.has(s)) err(`coverage: subregion "${s}" has no muscles`);

  // ── shared names ──
  const sharedByKey = new Map<string, Set<string>>();
  for (const s of file.sharedNames ?? []) {
    const key = normalize(s.name);
    const ids = new Set(s.ids);
    for (const id of s.ids) {
      const m = byId.get(id);
      if (!m) err(`sharedNames "${s.name}": unknown id "${id}"`);
      else if (!formsOf(m).some((f) => normalize(f) === key)) err(`sharedNames "${s.name}": "${id}" has no such form`);
    }
    const regions = new Set(s.ids.map((id) => byId.get(id)?.region));
    if (regions.size < s.ids.length) err(`sharedNames "${s.name}": ids must be in different regions`);
    sharedByKey.set(key, ids);
  }

  // ── synonym collisions (exact and word-order-insensitive) ──
  const exact = new Map<string, Set<string>>();
  const bag = new Map<string, Set<string>>();
  const allForms: { id: string; form: string }[] = [];
  for (const m of byId.values()) {
    for (const f of formsOf(m)) {
      const n = normalize(f);
      if (!n) continue;
      (exact.get(n) ?? exact.set(n, new Set()).get(n)!).add(m.id);
      const b = bagKey(n);
      (bag.get(b) ?? bag.set(b, new Set()).get(b)!).add(m.id);
      allForms.push({ id: m.id, form: n });
    }
  }
  const allowed = (key: string, ids: Set<string>) => {
    const s = sharedByKey.get(key);
    return !!s && [...ids].every((id) => s.has(id));
  };
  for (const [n, ids] of exact) {
    if (ids.size > 1 && !allowed(n, ids)) err(`collision: "${n}" → ${[...ids].join(", ")}`);
  }
  for (const [b, ids] of bag) {
    if (ids.size < 2) continue;
    const exactKeys = [...exact.keys()].filter((k) => bagKey(k) === b);
    if (exactKeys.some((k) => allowed(k, ids))) continue;
    if (!exactKeys.some((k) => (exact.get(k)?.size ?? 0) > 1))
      err(`collision (word order): "${b}" → ${[...ids].join(", ")}`);
  }

  // ── near-collisions (warnings; drive the matcher's qualifier guard tests) ──
  const nearCollisions: CheckResult["nearCollisions"] = [];
  if (opts.nearCollisions !== false) {
    const uniq = [...new Map(allForms.map((f) => [`${f.id}|${f.form}`, f])).values()];
    // Entries that deliberately share a name (hand/foot) are resolved by region, not by spelling.
    const sharesName = (x: string, y: string) =>
      (file.sharedNames ?? []).some((s) => s.ids.includes(x) && s.ids.includes(y));
    for (let i = 0; i < uniq.length; i++) {
      for (let j = i + 1; j < uniq.length; j++) {
        const a = uniq[i]!;
        const b = uniq[j]!;
        if (a.id === b.id || a.form === b.form || sharesName(a.id, b.id)) continue;
        if (Math.min(a.form.length, b.form.length) < 5) continue;
        const d = editDistance(a.form, b.form, 2);
        if (d <= 2) nearCollisions.push({ a: a.id, b: b.id, formA: a.form, formB: b.form, distance: d });
      }
    }
  }

  // ── stats ──
  const all = [...byId.values()];
  const stats: RegionStats[] = REGION_IDS.map((region) => {
    const inRegion = all.filter((m) => m.region === region);
    return {
      region,
      entries: inRegion.length,
      wholeMuscles: slotIds(inRegion, "whole").length,
      leafParts: slotIds(inRegion, "parts").length,
      inconstant: inRegion.filter((m) => m.inconstant).length,
      extended: inRegion.filter((m) => m.extended && !m.inconstant).length,
    };
  });

  return { errors, warnings, nearCollisions, stats };
}
