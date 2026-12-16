import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FACT_FIELDS, factsFor, hasFacts } from "../facts";
import { makeChoices, tooSimilar } from "../factsQuiz";
import { answerFacts, createRound, currentQuestion, isAnswered } from "../locate";
import type { MapIndex } from "../maps";
import { realDataset } from "./helpers";

const ds = realDataset();
const index = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../data/map-index.json"), "utf8")) as MapIndex;
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

describe("facts data", () => {
  it("every muscle and part has all four facts (own or inherited)", () => {
    const missing = ds.file.muscles.filter((m) => m.kind !== "group" && !hasFacts(ds, m)).map((m) => m.id);
    expect(missing).toEqual([]);
  });

  it("parts inherit what they don't set, and override what they do", () => {
    const long = factsFor(ds, ds.byId.get("biceps_brachii_long_head")!);
    expect(long.values.origin).toMatch(/supraglenoid/i);
    expect(long.inherited.has("origin")).toBe(false);
    expect(long.values.innervation).toMatch(/musculocutaneous/i);
    expect(long.inherited.has("innervation")).toBe(true);
  });

  it("has the classic innervations right", () => {
    const nerve = (id: string) => factsFor(ds, ds.byId.get(id)!).values.innervation!;
    expect(nerve("deltoid")).toMatch(/axillary/i);
    expect(nerve("lateral_rectus")).toMatch(/abducens/i);
    expect(nerve("superior_oblique")).toMatch(/trochlear/i);
    expect(nerve("serratus_anterior")).toMatch(/long thoracic/i);
    expect(nerve("gluteus_medius")).toMatch(/superior gluteal/i);
    expect(nerve("tibialis_anterior")).toMatch(/deep fibular/i);
    expect(nerve("posterior_cricoarytenoid")).toMatch(/recurrent laryngeal/i);
    expect(nerve("cricothyroid")).toMatch(/superior laryngeal/i);
    expect(nerve("stylopharyngeus")).toMatch(/glossopharyngeal/i);
    expect(nerve("diaphragm")).toMatch(/phrenic.*C3–C5/i);
  });
});

describe("multiple choice", () => {
  it("treats overlapping answers as too similar", () => {
    expect(tooSimilar("Ulnar nerve (C7–T1)", "Deep branch of ulnar nerve (C8–T1)")).toBe(true);
    expect(tooSimilar("Supraglenoid tubercle of scapula", "Long head: supraglenoid tubercle of scapula; short head: coracoid process")).toBe(true);
    expect(tooSimilar("Median nerve (C6–C7)", "Anterior interosseous nerve from median (C8–T1)")).toBe(true);
    expect(tooSimilar("Axillary nerve (C5–C6)", "Radial nerve (C6–C8)")).toBe(false);
  });

  it("gives four distinct options for every drawn muscle and fact, none too close to the answer", () => {
    const rng = seeded(7);
    const round = createRound(ds, index, {
      mode: "locate", scope: { kind: "all" }, granularity: "whole", includeInconstant: true, includeExtended: false, limit: null,
    }, rng, 0);
    let failures: string[] = [];
    for (const q of round.questions) {
      for (const f of FACT_FIELDS) {
        const c = makeChoices(ds, q.id, f, rng);
        if (!c) { failures.push(`${q.id}.${f}`); continue; }
        expect(c.options).toHaveLength(4);
        const right = c.options[c.answer]!;
        expect(right).toBe(factsFor(ds, ds.byId.get(q.id)!).values[f]);
        c.options.forEach((o, i) => i !== c.answer && expect(tooSimilar(o, right), `${q.id}.${f}: ${o}`).toBe(false));
      }
    }
    expect(failures).toEqual([]);
  });

  it("runs a facts round", () => {
    let s = createRound(ds, index, {
      mode: "facts", scope: { kind: "region", region: "upper_limb" }, granularity: "whole", includeInconstant: false,
      includeExtended: false, limit: 8, factFields: ["innervation"],
    }, seeded(3), 0);
    expect(s.questions).toHaveLength(8);
    expect(s.questions.every((q) => q.field === "innervation" && q.options?.length === 4)).toBe(true);
    const q = currentQuestion(s)!;
    const r = answerFacts(s, q.answer!);
    expect(r.result.kind).toBe("correct");
    s = r.state;
    expect(isAnswered(s)).toBe(true);
    expect(answerFacts(s, 0).result.kind).toBe("finished");
  });
});
