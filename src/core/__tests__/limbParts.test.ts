import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { drawable } from "../locate";
import type { MapIndex } from "../maps";
import { LIMB_PARTS, scopeLabel, scopeSubregion, type Scope } from "../quiz";
import { slotIds } from "../slots";
import type { RegionId } from "../types";
import { realDataset } from "./helpers";

const ds = realDataset();
const index = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../data/map-index.json"), "utf8")) as MapIndex;
const opts = { granularity: "whole" as const, includeInconstant: false, includeExtended: false };
const slots = (scope: Scope) =>
  slotIds(ds.file.muscles.filter((m) => scopeSubregion(ds, m, scope) !== null), "whole", opts);
const limbs = Object.keys(LIMB_PARTS) as RegionId[];

describe("proximal / distal limb", () => {
  it.each(limbs)("%s: every subregion is in exactly one half", (region) => {
    const parts = LIMB_PARTS[region]!;
    const all = ds.regions.get(region)!.subregions.map((s) => s.id).sort();
    expect([...parts.proximal.subregions, ...parts.distal.subregions].sort()).toEqual(all);
  });

  it.each(limbs)("%s: the two halves together are the whole limb", (region) => {
    const whole = slots({ kind: "region", region });
    const p = slots({ kind: "region", region, part: "proximal" });
    const d = slots({ kind: "region", region, part: "distal" });
    expect(p.length).toBeGreaterThan(5);
    expect(d.length).toBeGreaterThan(5);
    expect(new Set([...p, ...d])).toEqual(new Set(whole));
  });

  it("puts muscles in the expected half", () => {
    const has = (region: RegionId, part: "proximal" | "distal", id: string) =>
      slots({ kind: "region", region, part }).includes(id);
    expect(has("upper_limb", "proximal", "biceps_brachii")).toBe(true);
    expect(has("upper_limb", "distal", "biceps_brachii")).toBe(false);
    expect(has("upper_limb", "proximal", "pectoralis_major")).toBe(true);
    expect(has("upper_limb", "distal", "flexor_digitorum_superficialis")).toBe(true);
    // cross-listed in arm and forearm: counts in both halves
    expect(has("upper_limb", "proximal", "anconeus")).toBe(true);
    expect(has("upper_limb", "distal", "anconeus")).toBe(true);
    expect(has("lower_limb", "proximal", "gluteus_maximus")).toBe(true);
    expect(has("lower_limb", "distal", "gastrocnemius")).toBe(true);
    expect(has("lower_limb", "proximal", "gastrocnemius")).toBe(false);
  });

  it("Locate asks only that half", () => {
    const c = { ...opts, scope: { kind: "region", region: "upper_limb", part: "distal" } as Scope, limit: null, only: null, mode: "locate" as const };
    const { drawn } = drawable(ds, index, c);
    expect(drawn.length).toBeGreaterThan(10);
    for (const { id } of drawn) expect(scopeSubregion(ds, ds.byId.get(id)!, c.scope), id).toMatch(/^(forearm|hand)_/);
  });

  it("labels the scope", () => {
    expect(scopeLabel(ds, { kind: "region", region: "lower_limb", part: "distal" })).toBe("Lower limb: leg & foot");
    expect(scopeLabel(ds, { kind: "region", region: "lower_limb" })).toBe("Lower limb");
  });
});
