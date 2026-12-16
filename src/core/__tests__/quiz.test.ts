import { describe, expect, it } from "vitest";
import {
  countSlots,
  createQuiz,
  defaultTimeLimitSec,
  foundCount,
  giveUp,
  missedByGroup,
  remainingMs,
  submitAnswer,
  tick,
  type QuizConfig,
  type QuizState,
} from "../quiz";
import { realDataset } from "./helpers";

const ds = realDataset();
const T0 = 1_000_000;

function quiz(over: Partial<QuizConfig> = {}): QuizState {
  return createQuiz(
    ds,
    {
      scope: { kind: "region", region: "upper_limb" },
      granularity: "whole",
      includeInconstant: false,
      includeExtended: false,
      timeLimitSec: 600,
      ...over,
    },
    T0,
  );
}

/** Submit a sequence of answers with Enter; return final state and last feedback. */
function play(state: QuizState, ...answers: string[]) {
  let fb = null;
  for (const a of answers) ({ state, feedback: fb } = submitAnswer(ds, state, a, "enter", T0 + 1000));
  return { state, fb };
}

describe("building a quiz", () => {
  it("upper limb, whole muscles: own muscles plus the 9 cross-listed axio-appendicular ones", () => {
    const q = quiz();
    expect(q.total).toBe(49);
    expect(q.slotNames["trapezius"]).toBe("Trapezius");
    expect(q.slotNames["palmaris_longus"]).toBeUndefined(); // inconstant, off by default
    expect(q.groups[0]!.name).toMatch(/Axio-appendicular/);
  });

  it("whole body counts cross-listed muscles once", () => {
    const q = quiz({ scope: { kind: "all" } });
    expect(q.total).toBe(213);
    expect(new Set(q.groups.flatMap((g) => g.slotIds)).size).toBe(213);
  });

  it("every-part mode uses leaves, including parts of cross-listed muscles", () => {
    const q = quiz({ granularity: "parts" });
    expect(q.slotNames["biceps_brachii"]).toBeUndefined();
    expect(q.slotNames["biceps_brachii_long_head"]).toBeDefined();
    expect(q.slotNames["trapezius_descending_part"]).toBeDefined();
  });

  it("countSlots agrees with createQuiz", () => {
    const cfg = { scope: { kind: "region", region: "lower_limb" } as const, granularity: "whole" as const, includeInconstant: true, includeExtended: true };
    expect(countSlots(ds, cfg)).toBe(createQuiz(ds, { ...cfg, timeLimitSec: null }, T0).total);
  });

  it("default time is about 12 s a slot, in whole minutes", () => {
    expect(defaultTimeLimitSec(48)).toBe(600);
    expect(defaultTimeLimitSec(3)).toBe(60);
  });
});

describe("answering", () => {
  it("fills a slot and reports typos with the correct spelling", () => {
    const { state, fb } = play(quiz(), "brachioradialus");
    expect(foundCount(state)).toBe(1);
    expect(fb).toMatchObject({ kind: "correct", slotId: "brachioradialis", typo: true });
  });

  it("credits the whole muscle when you name one of its parts", () => {
    const { state, fb } = play(quiz(), "long head of biceps brachii");
    expect(state.found["biceps_brachii"]).toBeDefined();
    expect(fb).toMatchObject({ kind: "correct", slotId: "biceps_brachii", typedName: "Long head of biceps brachii" });
  });

  it("nudges when you name a muscle whose parts are the slots", () => {
    const { fb } = play(quiz({ granularity: "parts" }), "biceps brachii");
    expect(fb).toMatchObject({ kind: "name_parts", name: "Biceps brachii", parts: 2 });
  });

  it("nudges when you name a group", () => {
    const { fb } = play(quiz({ scope: { kind: "region", region: "lower_limb" } }), "quadriceps");
    expect(fb).toMatchObject({ kind: "group", name: "Quadriceps femoris", members: 4 });
  });

  it("says which region a muscle belongs to instead of marking it wrong", () => {
    const { state, fb } = play(quiz(), "gluteus maximus");
    expect(fb).toMatchObject({ kind: "wrong_scope", regionName: "Lower limb" });
    expect(foundCount(state)).toBe(0);
  });

  it("explains excluded inconstant muscles", () => {
    expect(play(quiz(), "palmaris longus").fb).toMatchObject({ kind: "not_counted", reason: "inconstant" });
    expect(play(quiz({ includeInconstant: true }), "palmaris longus").fb).toMatchObject({ kind: "correct" });
  });

  it("resolves shared hand/foot names by scope", () => {
    expect(play(quiz(), "abductor digiti minimi").fb).toMatchObject({ kind: "correct", slotId: "abductor_digiti_minimi_hand" });
    const whole = quiz({ scope: { kind: "all" } });
    const first = play(whole, "lumbricals");
    const second = play(first.state, "lumbricals");
    expect([first.fb, second.fb].map((f) => f && "slotId" in f && f.slotId).sort()).toEqual(["lumbricals_foot", "lumbricals_hand"]);
  });

  it("reports duplicates and nonsense", () => {
    expect(play(quiz(), "deltoid", "deltoid").fb).toMatchObject({ kind: "already_found" });
    expect(play(quiz(), "xyzzy").fb).toEqual({ kind: "no_match" });
    expect(play(quiz({ scope: { kind: "region", region: "neck" } }), "sternothyoid").fb).toMatchObject({ kind: "ambiguous" });
  });
});

describe("type-ahead (keystroke) behaviour", () => {
  const key = (s: QuizState, input: string) => submitAnswer(ds, s, input, "keystroke", T0 + 500);

  it("auto-accepts an exact answer", () => {
    expect(key(quiz(), "Deltoid").feedback).toMatchObject({ kind: "correct" });
  });

  it("never auto-accepts on a typo or a partial", () => {
    expect(key(quiz(), "deltiod")).toMatchObject({ feedback: null });
    expect(key(quiz(), "delt")).toMatchObject({ feedback: null });
  });

  it("waits when the text is the start of another open answer", () => {
    const whole = quiz({ scope: { kind: "all" } });
    expect(key(whole, "biceps").feedback).toEqual({ kind: "pending" }); // biceps femoris still open
    expect(key(whole, "extensor digitorum").feedback).toEqual({ kind: "pending" }); // …longus / brevis
    // In the upper limb quiz neither longer answer is in scope, so it's accepted at once.
    expect(key(quiz(), "biceps").feedback).toMatchObject({ kind: "correct", slotId: "biceps_brachii" });
    // Enter always accepts.
    expect(submitAnswer(ds, whole, "biceps", "enter", T0).feedback).toMatchObject({ kind: "correct" });
  });

  it("stays silent on wrong-region and already-found while typing", () => {
    expect(key(quiz(), "gluteus maximus").feedback).toBeNull();
    const s = play(quiz(), "deltoid").state;
    expect(key(s, "deltoid").feedback).toBeNull();
  });
});

describe("ending", () => {
  it("times out", () => {
    const q = quiz({ timeLimitSec: 60 });
    expect(tick(q, T0 + 59_999).endedAt).toBeNull();
    const t = tick(q, T0 + 60_000);
    expect(t.endReason).toBe("timeout");
    expect(remainingMs(t, T0 + 99_999)).toBe(0);
    expect(submitAnswer(ds, t, "deltoid", "enter", T0 + 61_000).feedback).toEqual({ kind: "finished" });
  });

  it("untimed quizzes never time out", () => {
    const q = quiz({ timeLimitSec: null });
    expect(tick(q, T0 + 1e9).endedAt).toBeNull();
    expect(remainingMs(q, T0)).toBeNull();
  });

  it("giving up lists what was missed, grouped by subregion", () => {
    const s = giveUp(play(quiz(), "deltoid").state, T0 + 5000);
    expect(s.endReason).toBe("gave_up");
    const missed = missedByGroup(s);
    expect(missed.reduce((n, g) => n + g.names.length, 0)).toBe(48);
    expect(missed.find((g) => g.group.startsWith("Shoulder"))!.names).not.toContain("Deltoid");
  });

  it("completes when every slot is found", () => {
    let s = quiz({ scope: { kind: "region", region: "abdomen" } });
    for (const name of Object.values(s.slotNames)) s = submitAnswer(ds, s, name, "enter", T0 + 1).state;
    expect(s.endReason).toBe("complete");
  });
});
