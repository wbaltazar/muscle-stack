import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GROUP_NOTES } from "../lessonNotes";
import { buildLesson, type LessonStep } from "../lessons";
import type { MapIndex } from "../maps";
import { REGION_IDS } from "../types";
import { realDataset } from "./helpers";

const ds = realDataset();
const index = JSON.parse(readFileSync(resolve(__dirname, "../../../data/map-index.json"), "utf8")) as MapIndex;
const base = { includeInconstant: true, includeExtended: true };

describe("muscle lessons", () => {
  it("every muscle group has a title and teaching note", () => {
    const subs = [...ds.regions.values()].flatMap((r) => r.subregions.map((s) => s.id));
    expect(subs.filter((s) => !GROUP_NOTES[s]?.note)).toEqual([]);
  });

  for (const region of REGION_IDS) {
    const steps = buildLesson(ds, index, { ...base, scope: { kind: "region", region } });
    it(`${region}: an overview, then each of its muscles, once`, () => {
      expect(steps[0]!.kind).toBe("group");
      const muscles = steps.filter((s): s is Extract<LessonStep, { kind: "muscle" }> => s.kind === "muscle").map((s) => s.id);
      expect(new Set(muscles).size).toBe(muscles.length);
      for (const g of steps.filter((s) => s.kind === "group")) {
        if (g.kind !== "group") continue;
        // the group's muscles follow its overview directly
        const at = steps.indexOf(g);
        expect(steps.slice(at + 1, at + 1 + g.ids.length).map((s) => (s.kind === "muscle" ? s.id : null))).toEqual(g.ids);
      }
    });
  }

  it("upper limb runs proximal to distal, compartment by compartment", () => {
    const groups = buildLesson(ds, index, { ...base, scope: { kind: "region", region: "upper_limb" } })
      .filter((s) => s.kind === "group").map((s) => s.group);
    expect(groups).toEqual(["ul_axioappendicular", "shoulder", "arm_anterior", "arm_posterior", "forearm_anterior", "forearm_posterior", "hand_thenar", "hand_hypothenar", "hand_central"]);
  });

  it("an overview view shows most of its group", () => {
    const steps = buildLesson(ds, index, { ...base, scope: { kind: "region", region: "upper_limb" } });
    const ant = steps.find((s) => s.kind === "group" && s.group === "arm_anterior")!;
    expect(ant.viewKey).not.toBeNull();
    const v = index.views.find((x) => x.key === ant.viewKey)!;
    expect(["biceps_brachii", "brachialis", "coracobrachialis"].filter((id) => Object.keys(v.area).some((k) => k.startsWith(id))).length).toBeGreaterThanOrEqual(2);
  });

  it("limb halves only teach their own compartments", () => {
    const groups = buildLesson(ds, index, { ...base, scope: { kind: "region", region: "lower_limb", part: "distal" } })
      .filter((s) => s.kind === "group").map((s) => s.group);
    expect(groups).toEqual(["leg_anterior", "leg_lateral", "leg_posterior", "foot_dorsum", "sole_1", "sole_2", "sole_3", "sole_4"]);
  });
});
