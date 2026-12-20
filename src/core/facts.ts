// Origin, insertion, action and innervation for an entry. Pure.
import { ancestors, type Dataset } from "./data";
import type { Muscle, Relation } from "./types";

export const FACT_FIELDS = ["origin", "insertion", "action", "innervation"] as const;
export type FactField = (typeof FACT_FIELDS)[number];
export const FACT_LABELS: Record<FactField, string> = {
  origin: "Origin",
  insertion: "Insertion",
  action: "Action",
  innervation: "Innervation",
};

export interface Facts {
  values: Record<FactField, string | null>;
  /** fields taken from a parent entry (the part has no value of its own) */
  inherited: Set<FactField>;
  reviewed: boolean;
}

/** An entry's facts; a part without its own value uses the nearest ancestor's. */
export function factsFor(ds: Dataset, m: Muscle): Facts {
  const chain = [m, ...ancestors(ds, m)];
  const values = {} as Record<FactField, string | null>;
  const inherited = new Set<FactField>();
  for (const f of FACT_FIELDS) {
    const from = chain.find((e) => e[f]);
    values[f] = from?.[f] ?? null;
    if (from && from !== m) inherited.add(f);
  }
  return { values, inherited, reviewed: chain.some((e) => e.factsReviewed) };
}

/** Synergists and antagonists by movement: the entry's own, else the nearest ancestor's. */
export function relationsFor(ds: Dataset, m: Muscle): { relations: Relation[]; inheritedFrom: Muscle | null } {
  const from = [m, ...ancestors(ds, m)].find((e) => e.relations?.length);
  return { relations: from?.relations ?? [], inheritedFrom: from && from !== m ? from : null };
}

export function hasFacts(ds: Dataset, m: Muscle): boolean {
  const { values } = factsFor(ds, m);
  return FACT_FIELDS.every((f) => values[f]);
}

/** The nerve name without roots or branch notes, for telling innervations apart. */
export function nerveKey(innervation: string): string {
  return innervation.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
