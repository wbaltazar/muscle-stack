import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { checkMuscleFile, slotIds } from "../dataChecks";
import { REGION_IDS, type Muscle, type MuscleFile } from "../types";

/** A minimal valid file: one subregion and one muscle per region. */
function fixture(extra: Partial<Muscle>[] = []): MuscleFile {
  const regions = REGION_IDS.map((id) => ({ id, name: id, subregions: [{ id: `${id}_sub`, name: "sub", order: 1 }] }));
  const base: Muscle[] = REGION_IDS.map((r) => ({
    id: `${r}_m`, name: `Muscle ${r.replace("_", " ")}`, latin: null, synonyms: [], region: r,
    subregion: `${r}_sub`, layer: "superficial", kind: "muscle", parent: null, bilateral: true,
  }));
  const muscles = [
    ...base,
    ...extra.map((e, i) => ({ ...base[0]!, id: `x${i}`, name: `Extra ${"abcdefghij"[i]}`, ...e }) as Muscle),
  ];
  return { version: "test", nomenclature: "test", regions, sharedNames: [], muscles };
}

describe("checkMuscleFile", () => {
  it("accepts a minimal valid file", () => {
    expect(checkMuscleFile(fixture()).errors).toEqual([]);
  });

  it("catches duplicate ids", () => {
    const f = fixture([{ id: "head_m", name: "Another" }]);
    expect(checkMuscleFile(f).errors.join()).toMatch(/duplicate id "head_m"/);
  });

  it("catches a region with no muscles", () => {
    const f = fixture();
    f.muscles = f.muscles.filter((m) => m.region !== "thorax");
    expect(checkMuscleFile(f).errors.join()).toMatch(/region "thorax" has no muscles/);
  });

  it("catches a subregion from the wrong region", () => {
    const f = fixture([{ subregion: "neck_sub" }]);
    expect(checkMuscleFile(f).errors.join()).toMatch(/not in region "head"/);
  });

  it("catches synonym collisions after normalization", () => {
    const f = fixture([{ name: "Peroneus longus" }, { name: "Fibularis longus", synonyms: ["peroneus longus muscle"] }]);
    expect(checkMuscleFile(f).errors.join()).toMatch(/collision: "peroneus longus"/);
  });

  it("catches word-order collisions", () => {
    const f = fixture([{ name: "Capitis longus" }, { name: "Longus capitis" }]);
    expect(checkMuscleFile(f).errors.join()).toMatch(/collision \(word order\)/);
  });

  it("allows whitelisted shared names across regions only", () => {
    const f = fixture([
      { id: "adm_hand", name: "ADM (hand)", region: "upper_limb", subregion: "upper_limb_sub", synonyms: ["abductor digiti minimi"] },
      { id: "adm_foot", name: "ADM (foot)", region: "lower_limb", subregion: "lower_limb_sub", synonyms: ["abductor digiti minimi"] },
    ]);
    expect(checkMuscleFile(f).errors.join()).toMatch(/collision/);
    f.sharedNames = [{ name: "abductor digiti minimi", ids: ["adm_hand", "adm_foot"] }];
    expect(checkMuscleFile(f).errors).toEqual([]);
  });

  it("catches missing parents, orphan parts, empty groups and cycles", () => {
    const f = fixture([
      { id: "orphan", kind: "part", parent: null },
      { id: "lost", kind: "part", parent: "nope" },
      { id: "empty_group", kind: "group" },
      { id: "c1", kind: "part", parent: "c2" },
      { id: "c2", kind: "part", parent: "c1" },
    ]);
    const errs = checkMuscleFile(f).errors.join("\n");
    expect(errs).toMatch(/orphan: a part must have a parent/);
    expect(errs).toMatch(/parent "nope" does not exist/);
    expect(errs).toMatch(/empty_group: group has no members/);
    expect(errs).toMatch(/parent cycle/);
  });

  it("reports near-collisions as warnings, not errors", () => {
    const f = fixture([{ name: "Teres major" }, { name: "Teres minor" }]);
    const r = checkMuscleFile(f);
    expect(r.errors).toEqual([]);
    expect(r.nearCollisions.some((n) => n.formA.startsWith("teres") && n.distance === 2)).toBe(true);
  });
});

describe("slotIds", () => {
  const ms = [
    { id: "g", kind: "group", parent: null },
    { id: "a", kind: "muscle", parent: "g" },
    { id: "a1", kind: "part", parent: "a" },
    { id: "a2", kind: "part", parent: "a" },
    { id: "b", kind: "muscle", parent: null },
    { id: "c", kind: "muscle", parent: null, inconstant: true },
    { id: "a2x", kind: "part", parent: "a2", extended: true },
  ] as Muscle[];
  it("whole muscles: top-most 'muscle' entries, no groups or parts", () => {
    expect(slotIds(ms, "whole")).toEqual(["a", "b"]);
    expect(slotIds(ms, "whole", { includeInconstant: true })).toEqual(["a", "b", "c"]);
  });
  it("every part: leaves among included entries", () => {
    expect(slotIds(ms, "parts")).toEqual(["a1", "a2", "b"]);
    expect(slotIds(ms, "parts", { includeExtended: true })).toEqual(["a1", "b", "a2x"]);
  });
});

describe("data/muscles.json", () => {
  it("passes validation", () => {
    const file = JSON.parse(readFileSync(resolve(__dirname, "../../../data/muscles.json"), "utf8")) as MuscleFile;
    const r = checkMuscleFile(file, { nearCollisions: false, requireFacts: true });
    expect(r.errors).toEqual([]);
  });
});
