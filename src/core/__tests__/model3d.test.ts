import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { MapIndex } from "../maps";
import { boxOf, decodeModel, partIdsFor, type ModelMeta } from "../model3d";
import { realDataset } from "./helpers";

const root = join(import.meta.dirname, "../../..");
const index = JSON.parse(readFileSync(join(root, "data/map-index.json"), "utf8")) as MapIndex;
const ds = realDataset();
const load = (name: string) => {
  const meta = JSON.parse(readFileSync(join(root, "public/3d", `${name}.json`), "utf8")) as ModelMeta;
  const b = readFileSync(join(root, "public/3d", `${name}.bin`));
  return decodeModel(meta, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
};
const models = [...new Set(index.views.map((v) => v.model!))];

describe("3D models", () => {
  it("every view has a model and a camera", () => {
    for (const v of index.views) {
      expect(v.model, v.key).toBeTruthy();
      expect(v.cam?.toViewer.length, v.key).toBe(3);
    }
  });

  it.each(models)("%s decodes, indices are in range, part ids are muscles.json ids or bone", (name) => {
    const m = load(name);
    expect(m.meta.source).toMatch(/^(bp3d|za)$/);
    expect(m.parts.filter((p) => p.id === "").length).toBeLessThanOrEqual(1);
    for (const p of m.parts) {
      if (p.id) expect(ds.byId.has(p.id), p.id).toBe(true);
      const n = p.pos.length / 3;
      let max = 0;
      for (const i of p.idx) if (i > max) max = i;
      expect(max, p.id).toBeLessThan(n);
      expect(p.idx.length % 3).toBe(0);
    }
  });

  it("each model contains every muscle drawn in the 2D views that use it", () => {
    for (const v of index.views) {
      const ids = new Set(load(v.model!).parts.map((p) => p.id));
      for (const id of Object.keys(v.area)) expect(ids.has(id), `${v.key}: ${id}`).toBe(true);
    }
  });

  it("finds a whole muscle's parts and frames them", () => {
    const m = load("ul-front");
    const ids = partIdsFor(ds, "biceps_brachii", m.parts.map((p) => p.id));
    expect(ids.sort()).toEqual(["biceps_brachii_long_head", "biceps_brachii_short_head"]);
    const box = boxOf(m, new Set(ids))!;
    expect(box.hi[2] - box.lo[2]).toBeGreaterThan(150); // mm, shoulder to elbow
    expect(boxOf(m, new Set(["nope"]))).toBeNull();
  });
});
