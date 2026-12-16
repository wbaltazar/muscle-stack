import { describe, expect, it } from "vitest";
import { checkMuscleFile } from "../dataChecks";
import { match, typoThreshold } from "../matcher";
import { normalize } from "../normalize";
import { realDataset } from "./helpers";

const ds = realDataset();
const ids = (input: string) => {
  const r = match(ds.index, input);
  return r.type === "exact" || r.type === "fuzzy" ? [...r.ids].sort() : [];
};
const type = (input: string) => match(ds.index, input).type;

describe("exact matching with normalization", () => {
  it.each([
    ["Biceps brachii", "biceps_brachii"],
    ["BICEPS BRACHII", "biceps_brachii"],
    ["biceps brachii muscle", "biceps_brachii"],
    ["m. biceps brachii", "biceps_brachii"],
    ["Musculus biceps brachii", "biceps_brachii"],
    ["biceps", "biceps_brachii"],
    ["Posterior crico-arytenoid", "posterior_cricoarytenoid"],
    ["  gluteus   maximus. ", "gluteus_maximus"],
    ["Horner's muscle", "orbicularis_oculi_deep_part"],
  ])("%s → %s", (input, id) => {
    expect(ids(input)).toEqual([id]);
    expect(type(input)).toBe("exact");
  });
});

describe("synonyms and eponyms come from the data", () => {
  it.each([
    ["peroneus longus", "fibularis_longus"],
    ["peroneus tertius", "fibularis_tertius"],
    ["transverse abdominis", "transversus_abdominis"],
    ["obliquus externus abdominis", "external_oblique"],
    ["external abdominal oblique", "external_oblique"],
    ["coccygeus", "ischiococcygeus"],
    ["scalenus anterior", "anterior_scalene"],
    ["flexor accessorius", "quadratus_plantae"],
    ["sacrospinalis", "erector_spinae"],
    ["frontalis", "occipitofrontalis_frontal_belly"],
    ["FDS", "flexor_digitorum_superficialis"],
    ["tensor fascia lata", "tensor_fasciae_latae"],
  ])("%s → %s", (input, id) => {
    expect(ids(input)).toEqual([id]);
  });
});

describe("word order", () => {
  it("accepts the same words in any order", () => {
    expect(ids("biceps femoris long head")).toEqual(["biceps_femoris_long_head"]);
    expect(ids("long head of the biceps femoris")).toEqual(["biceps_femoris_long_head"]);
    expect(ids("rectus superior")).toEqual(["superior_rectus"]);
  });
  it("maps number forms for numbered members", () => {
    expect(ids("1st palmar interosseous")).toEqual(["palmar_interossei_1"]);
    expect(ids("palmar interosseous 3")).toEqual(["palmar_interossei_3"]);
  });
});

describe("derived part names", () => {
  it("a part also answers to its parent's synonyms", () => {
    expect(ids("long head of triceps")).toEqual(["triceps_brachii_long_head"]);
    expect(ids("short head of biceps")).toEqual(["biceps_brachii_short_head"]);
    expect(ids("lateral head of gastroc")).toEqual(["gastrocnemius_lateral_head"]);
    expect(ids("sternal head of SCM")).toEqual(["sternocleidomastoid_sternal_head"]);
    expect(ids("long head of tricep")).toEqual(["triceps_brachii_long_head"]); // typo on a derived form
  });
});

describe("shared hand/foot names", () => {
  it("returns both entries for the quiz to resolve by region", () => {
    expect(ids("abductor digiti minimi")).toEqual(["abductor_digiti_minimi_foot", "abductor_digiti_minimi_hand"]);
    expect(ids("lumbrical 2")).toEqual(["lumbricals_foot_2", "lumbricals_hand_2"]);
    expect(ids("abductor digiti minimi of hand")).toEqual(["abductor_digiti_minimi_hand"]);
  });
  it("still allows typos in shared names", () => {
    const r = match(ds.index, "abductor digit minimi");
    expect(r.type).toBe("fuzzy");
  });
});

describe("typo tolerance", () => {
  it.each([
    ["gastrocnemeus", "gastrocnemius"],
    ["semimembranosis", "semimembranosus"],
    ["sternocleidomastiod", "sternocleidomastoid"], // transposition
    ["brachioradialus", "brachioradialis"],
    ["soleous", "soleus"],
    ["teres minr", "teres_minor"],
    ["teres majr", "teres_major"],
    ["abductor halucis", "abductor_hallucis"],
    ["adductor halucis", "adductor_hallucis"],
    ["stylohyiod", "stylohyoid"],
    ["extensor digiti minimus", "extensor_digiti_minimi"], // inflection variant allowed
    ["tensor fascia latae", "tensor_fasciae_latae"],
  ])("%s → %s", (input, id) => {
    expect(ids(input)).toEqual([id]);
    expect(type(input)).toBe("fuzzy");
  });

  it("allows no typos in very short answers", () => {
    expect(typoThreshold(4)).toBe(0);
    expect(type("FDZ")).toBe("none");
    expect(type("QLL")).toBe("none");
  });
});

describe("real-word guard: never turns one real muscle into another", () => {
  it.each([
    "triceps femoris", // biceps femoris is 2 edits away, but "triceps" is a real word
    "abductor pollicis", // adductor pollicis is 1 edit away
    "vastus medius",
    "extensor digiti longus",
    "gluteus minimis maximus",
  ])("%s → no match", (input) => {
    expect(ids(input)).toEqual([]);
  });

  it("refuses ties between different muscles", () => {
    // 1 edit from sternothyroid (missing r) and 1 from sternohyoid (extra t)
    expect(type("sternothyoid")).toBe("ambiguous");
  });

  it("learns discriminating word pairs from the data", () => {
    for (const pair of ["major|minor", "abductor|adductor", "biceps|triceps", "mylohyoid|stylohyoid", "lateralis|medialis"]) {
      expect(ds.index.discriminators.has(pair), pair).toBe(true);
    }
    expect(ds.index.discriminators.has("magnus|manus")).toBe(false);
    expect(ds.index.discriminators.has("lumbrical|lumbricals")).toBe(false); // hand/foot twins
  });

  it("still accepts a typo that happens to spell an unrelated real word", () => {
    expect(ids("adductor manus")).toEqual(["adductor_magnus"]); // manus = hand, but not a rival of magnus
    expect(ids("pterygopharyngea part of superior constrictor")).toEqual(["superior_pharyngeal_constrictor_pterygopharyngeal_part"]);
  });
});

describe("whole-dataset properties", () => {
  it("every name and synonym matches its own entry exactly", () => {
    for (const m of ds.file.muscles) {
      for (const f of [m.name, ...(m.latin ? [m.latin] : []), ...m.synonyms]) {
        const r = match(ds.index, f);
        expect(r.type, f).toBe("exact");
        if (r.type === "exact") expect(r.ids, f).toContain(m.id);
      }
    }
  });

  it("no validator near-collision pair cross-matches", () => {
    const { nearCollisions } = checkMuscleFile(ds.file);
    expect(nearCollisions.length).toBeGreaterThan(20);
    for (const n of nearCollisions) {
      expect(ids(n.formA), n.formA).not.toContain(n.b);
      expect(ids(n.formB), n.formB).not.toContain(n.a);
    }
  });

  it("a single dropped letter never produces a *different* muscle by fuzzy match", () => {
    let accepted = 0;
    let total = 0;
    for (const m of ds.file.muscles) {
      const form = normalize(m.name);
      if (form.length < 6) continue;
      for (let i = 0; i < form.length; i++) {
        if (form[i] === " ") continue;
        const typo = form.slice(0, i) + form.slice(i + 1);
        const r = match(ds.index, typo);
        total++;
        if (r.type === "fuzzy") {
          // A shared name (hand/foot) may legitimately return both.
          expect(r.ids, `${typo} (from ${m.id})`).toContain(m.id);
          accepted++;
        }
        // "exact" means the deletion happened to spell another real answer; that's fine.
      }
    }
    // Most single-letter slips should still be accepted.
    expect(accepted / total).toBeGreaterThan(0.99);
  });
});
