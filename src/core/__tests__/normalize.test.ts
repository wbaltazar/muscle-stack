import { describe, expect, it } from "vitest";
import { bagKey, normalize } from "../normalize";
import { editDistance } from "../distance";

describe("normalize", () => {
  it.each([
    ["Biceps Brachii", "biceps brachii"],
    ["biceps brachii muscle", "biceps brachii"],
    ["m. biceps brachii", "biceps brachii"],
    ["Musculus biceps brachii", "biceps brachii"],
    ["Posterior crico-arytenoid", "posterior cricoarytenoid"],
    ["Horner's muscle", "horner"],
    ["Long head of biceps femoris", "long head biceps femoris"],
    ["Abductor digiti minimi (hand)", "abductor digiti minimi hand"],
    ["1st lumbrical", "first lumbrical"],
    ["lumbrical 2", "lumbrical second"],
    ["Sternocléidomastoïd", "sternocleidomastoid"],
    ["  rhomboid   major!! ", "rhomboid major"],
  ])("%s → %s", (input, expected) => {
    expect(normalize(input)).toBe(expected);
  });

  it("bagKey ignores word order", () => {
    expect(bagKey(normalize("long head of biceps femoris"))).toBe(bagKey(normalize("biceps femoris, long head")));
    expect(bagKey(normalize("lumbrical 1"))).toBe(bagKey(normalize("first lumbrical")));
  });
});

describe("editDistance", () => {
  it("counts substitutions, insertions, deletions and transpositions", () => {
    expect(editDistance("teres major", "teres minor")).toBe(2);
    expect(editDistance("soleus", "soelus")).toBe(1);
    expect(editDistance("psoas", "psoas")).toBe(0);
    expect(editDistance("brachialis", "brachalis")).toBe(1);
  });
  it("stops early past max", () => {
    expect(editDistance("sartorius", "gracilis", 2)).toBe(3);
  });
});
