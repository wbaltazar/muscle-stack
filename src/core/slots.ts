import type { Muscle } from "./types";

export type Granularity = "whole" | "parts";

export interface InclusionOptions {
  includeInconstant?: boolean;
  includeExtended?: boolean;
}

export function isIncluded(m: Muscle, opts: InclusionOptions): boolean {
  return (opts.includeInconstant || !m.inconstant) && (opts.includeExtended || !m.extended);
}

/**
 * Quiz slot ids for a set of entries.
 * - whole: `muscle` entries with no `muscle` ancestor (groups and parts are never slots).
 * - parts: leaf entries among the included, non-group entries.
 */
export function slotIds(muscles: Muscle[], granularity: Granularity, opts: InclusionOptions = {}): string[] {
  const included = muscles.filter((m) => isIncluded(m, opts));
  const byId = new Map(muscles.map((m) => [m.id, m]));
  if (granularity === "whole") {
    return included
      .filter((m) => {
        if (m.kind !== "muscle") return false;
        for (let p = m.parent ? byId.get(m.parent) : undefined; p; p = p.parent ? byId.get(p.parent) : undefined) {
          if (p.kind === "muscle") return false;
        }
        return true;
      })
      .map((m) => m.id);
  }
  const hasIncludedChild = new Set(included.map((m) => m.parent).filter((p): p is string => !!p));
  return included.filter((m) => m.kind !== "group" && !hasIncludedChild.has(m.id)).map((m) => m.id);
}
