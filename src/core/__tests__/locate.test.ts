import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  answerIdentify, answerLocate, createRound, currentQuestion, drawable, nextQuestion, revealAnswer, score, shuffle,
  type RoundConfig, type RoundState,
} from "../locate";
import { bestView, pathIdsFor, slotForPath, type MapIndex } from "../maps";
import { scopeSubregion } from "../quiz";
import type { RegionId } from "../types";
import { realDataset } from "./helpers";

const ds = realDataset();
const index = JSON.parse(readFileSync(resolve(__dirname, "../../../data/map-index.json"), "utf8")) as MapIndex;
const UL = { kind: "region", region: "upper_limb" } as const;
const base: RoundConfig = { mode: "locate", scope: UL, granularity: "whole", includeInconstant: true, includeExtended: false, limit: null };

/** A round whose only question is `id`. */
function roundFor(id: string, cfg: Partial<RoundConfig> = {}): RoundState {
  const r = createRound(ds, index, { ...base, ...cfg }, () => 0.5, 0);
  const q = r.questions.find((x) => x.id === id);
  if (!q) throw new Error(`${id} not drawable`);
  return { ...r, questions: [q] };
}

describe("generated maps", () => {
  it("every map view's path ids exist in muscles.json", () => {
    for (const v of index.views) for (const id of Object.keys(v.area)) expect(ds.byId.has(id), `${v.key}: ${id}`).toBe(true);
  });

  it("draws every whole upper-limb muscle except the three BodyParts3D lacks", () => {
    const d = drawable(ds, index, { ...base, includeExtended: true });
    expect(d.undrawn.sort()).toEqual(["articularis_cubiti", "latissimus_dorsi", "palmaris_brevis"]);
    expect(d.drawn.length).toBeGreaterThanOrEqual(48);
  });

  it("opens hand muscles on a hand close-up and forearm muscles on a whole-limb view", () => {
    expect(bestView(ds, index, "abductor_pollicis_brevis")!.key).toMatch(/^ul-palm/);
    expect(bestView(ds, index, "dorsal_interossei_hand")!.key).toMatch(/^ul-dorsum/);
    expect(bestView(ds, index, "extensor_carpi_ulnaris")!.key).toMatch(/^ul-/);
    expect(bestView(ds, index, "infraspinatus")!.key).toMatch(/^ul-back/);
    expect(bestView(ds, index, "subscapularis")!.layer).toBe(3);
    expect(bestView(ds, index, "latissimus_dorsi", "upper_limb")).toBeNull(); // only in the Z-Anatomy back views
    expect(bestView(ds, index, "latissimus_dorsi", "back")!.key).toMatch(/^bk-/);
  });

  it("every region has maps, and each region's views only show that region's muscles", () => {
    const regions = new Set(index.views.map((v) => v.region));
    expect([...regions].sort()).toEqual(["abdomen", "back", "head", "lower_limb", "neck", "pelvis_perineum", "thorax", "upper_limb"]);
    for (const v of index.views) {
      const scope = { kind: "region", region: v.region as RegionId } as const;
      for (const id of Object.keys(v.area)) expect(scopeSubregion(ds, ds.byId.get(id)!, scope), `${v.key}: ${id}`).not.toBeNull();
    }
  });

  it("muscles listed in two regions open on the scoped region's pictures", () => {
    expect(bestView(ds, index, "pectoralis_major", "thorax")!.region).toBe("thorax");
    expect(bestView(ds, index, "pectoralis_major", "upper_limb")!.region).toBe("upper_limb");
    expect(bestView(ds, index, "trapezius", "back")!.key).toMatch(/^bk-/);
  });

  it("picks sensible starting views in the new regions", () => {
    expect(bestView(ds, index, "soleus", "lower_limb")!.key).toMatch(/^ll-(back|side|medial)/);
    expect(bestView(ds, index, "flexor_digitorum_brevis", "lower_limb")!.key).toMatch(/^ll-sole/);
    expect(bestView(ds, index, "superior_oblique", "head")!.key).toMatch(/^hd-eye/);
    expect(bestView(ds, index, "posterior_cricoarytenoid", "head")!.key).toMatch(/^hd-(larynx|throat)back/);
    expect(bestView(ds, index, "transversus_thoracis", "thorax")!.key).toBe("th-inside-1");
    expect(bestView(ds, index, "rectus_capitis_posterior_minor", "back")!.key).toMatch(/^bk-subocc/);
    expect(bestView(ds, index, "rectus_abdominis", "abdomen")!.key).toMatch(/^ab-front/);
    expect(bestView(ds, index, "quadratus_lumborum", "abdomen")!.key).toMatch(/^ab-/);
    expect(bestView(ds, index, "buccinator")).toBeNull();
  });

  it("draws face and jaw muscles from Z-Anatomy, never mixing sources within a view", () => {
    expect(bestView(ds, index, "zygomaticus_major", "head")!.key).toMatch(/^hd-face/);
    expect(bestView(ds, index, "lateral_pterygoid_upper_head", "head")!.key).toBe("hd-jaw-3");
    expect(bestView(ds, index, "extensor_digitorum_brevis", "lower_limb")!.key).toMatch(/^ll-foottop/);
    for (const v of index.views) expect(["bp3d", "za"]).toContain(v.source);
    expect(index.sources?.za?.license).toBe("CC BY-SA 4.0");
  });

  it("a whole muscle is drawn as its heads", () => {
    const v = index.views.find((x) => x.key === "ul-front-1")!;
    expect(pathIdsFor(ds, "biceps_brachii", v).sort()).toEqual(["biceps_brachii_long_head", "biceps_brachii_short_head"]);
  });

  it("a tapped head counts as its whole muscle when only whole muscles are slots", () => {
    expect(slotForPath(ds, "triceps_brachii_lateral_head", new Set(["triceps_brachii"]))).toBe("triceps_brachii");
    expect(slotForPath(ds, "triceps_brachii_lateral_head", new Set(["biceps_brachii"]))).toBeNull();
  });
});

describe("rounds", () => {
  it("shuffle is a permutation and deterministic for a given rng", () => {
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const a = shuffle([1, 2, 3, 4, 5, 6], rng);
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    seed = 1;
    expect(shuffle([1, 2, 3, 4, 5, 6], rng)).toEqual(a);
  });

  it("limit caps the questions; skipping records a miss and the last one ends the round", () => {
    let r = createRound(ds, index, { ...base, limit: 2 }, Math.random, 100);
    expect(r.questions).toHaveLength(2);
    r = nextQuestion(r, 200);
    expect(r.answers[0]).toMatchObject({ correct: false, given: null });
    r = nextQuestion(r, 300);
    expect(r.endedAt).toBe(300);
    expect(currentQuestion(r)).toBeNull();
    expect(score(r)).toEqual({ correct: 0, answered: 2 });
  });

  it("revealing counts a miss once and does not advance", () => {
    let r = createRound(ds, index, { ...base, limit: 2 }, Math.random, 0);
    r = revealAnswer(revealAnswer(r));
    expect(r.answers).toHaveLength(1);
    expect(r.current).toBe(0);
    r = nextQuestion(r, 1);
    expect(r.answers).toHaveLength(1);
    expect(r.current).toBe(1);
  });

  it("only= restricts the round to those slots", () => {
    const r = createRound(ds, index, { ...base, only: ["brachialis", "supinator", "latissimus_dorsi"] }, Math.random, 0);
    expect(r.questions.map((q) => q.id).sort()).toEqual(["brachialis", "supinator"]);
  });
});

describe("locate", () => {
  it("tapping either head of biceps answers 'biceps brachii'", () => {
    const { result, state } = answerLocate(ds, roundFor("biceps_brachii"), "biceps_brachii_short_head");
    expect(result).toEqual({ kind: "correct", id: "biceps_brachii" });
    expect(score(state).correct).toBe(1);
  });

  it("a wrong tap names what was tapped, as a slot", () => {
    const { result } = answerLocate(ds, roundFor("biceps_brachii"), "triceps_brachii_long_head");
    expect(result).toEqual({ kind: "wrong", id: "biceps_brachii", tapped: "triceps_brachii" });
  });

  it("only the first tap counts", () => {
    const r = answerLocate(ds, roundFor("brachialis"), "coracobrachialis").state;
    expect(answerLocate(ds, r, "brachialis").result.kind).toBe("finished");
    expect(r.answers).toHaveLength(1);
  });

  it("in heads & parts mode the other head is wrong", () => {
    const r = roundFor("biceps_brachii_long_head", { granularity: "parts" });
    expect(answerLocate(ds, r, "biceps_brachii_short_head").result).toEqual({
      kind: "wrong", id: "biceps_brachii_long_head", tapped: "biceps_brachii_short_head",
    });
  });
});

describe("identify", () => {
  const id = (target: string, input: string, cfg: Partial<RoundConfig> = {}) =>
    answerIdentify(ds, roundFor(target, { mode: "identify", ...cfg }), input);

  it("accepts the name, synonyms and typos", () => {
    expect(id("biceps_brachii", "Biceps brachii").result).toMatchObject({ kind: "correct", typo: false, typedName: null });
    expect(id("biceps_brachii", "bicpes brachii").result).toMatchObject({ kind: "correct", typo: true });
    expect(id("flexor_digitorum_profundus", "FDP").result).toMatchObject({ kind: "correct", typo: false, typedName: "FDP" });
  });

  it("asks for the whole muscle when a head is named, without using up the question", () => {
    const { result, state } = id("triceps_brachii", "long head of triceps");
    expect(result).toEqual({ kind: "too_specific", name: "Long head of triceps brachii" });
    expect(state.answers).toHaveLength(0);
  });

  it("asks for more detail when the parent is named for a head", () => {
    expect(id("triceps_brachii_long_head", "triceps brachii", { granularity: "parts" }).result).toEqual({
      kind: "too_general", name: "Triceps brachii",
    });
  });

  it("a different muscle is wrong and names the guess", () => {
    const { result, state } = id("brachialis", "brachioradialis");
    expect(result).toEqual({ kind: "wrong", id: "brachialis", guessed: "Brachioradialis" });
    expect(state.answers[0]).toMatchObject({ correct: false, given: "brachioradialis" });
  });

  it("empty input is ignored", () => {
    expect(id("brachialis", "   ").result.kind).toBe("empty");
  });
});
