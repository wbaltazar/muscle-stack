import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ModelMeta } from "../model3d";
import { PLEXUSES } from "../plexusData";
import { curveOwners, PLEXUS_3D } from "../plexus3d";

describe("plexus 3D views", () => {
  for (const [id, def] of Object.entries(PLEXUS_3D)) {
    const plexus = PLEXUSES.find((p) => p.id === id)!;
    const meta = JSON.parse(readFileSync(join(__dirname, "../../../public/3d", `${def!.model}.json`), "utf8")) as ModelMeta;
    const parts = new Set(meta.parts.map((p) => p.id));

    it(`${id}: every mapped structure exists in the schematic`, () => {
      const ids = new Set(plexus.nodes.map((n) => n.id));
      expect(Object.keys(def!.nerves).filter((n) => !ids.has(n))).toEqual([]);
    });
    it(`${id}: the exported model has every mapped nerve, plus the bones`, () => {
      expect([...curveOwners(def!).keys()].filter((c) => !parts.has(c))).toEqual([]);
      expect(parts.has("")).toBe(true);
    });
    it(`${id}: each nerve curve belongs to one structure`, () => {
      const all = Object.values(def!.nerves).flat();
      expect(all.length).toBe(new Set(all).size);
    });
  }
  it("the major named nerves have 3D views", () => {
    for (const n of ["axillary", "radial", "median", "ulnar", "musculocutaneous"]) expect(PLEXUS_3D.brachial!.nerves[n]).toBeTruthy();
    for (const n of ["femoral", "obturator", "sciatic", "tibial", "common_fibular"]) expect(PLEXUS_3D.lumbosacral!.nerves[n]).toBeTruthy();
  });
});
