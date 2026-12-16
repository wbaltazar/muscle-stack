// Text normalization shared by the answer matcher and the data validator.
// Keep it pure and data-agnostic: no muscle-specific strings belong here.

/** Filler tokens dropped anywhere in an answer. */
const DROP = new Set(["muscle", "muscles", "musculus", "musculi", "m", "mm", "of", "the"]);

/** Number forms mapped to one canonical ordinal (for lumbricals and interossei). */
const ORDINALS: Record<string, string> = {
  "1": "first", "1st": "first", one: "first",
  "2": "second", "2nd": "second", two: "second",
  "3": "third", "3rd": "third", three: "third",
  "4": "fourth", "4th": "fourth", four: "fourth",
};

/**
 * Lowercase; strip accents, possessive 's and apostrophes; join hyphenated
 * words (crico-arytenoid = cricoarytenoid); turn all other punctuation into
 * spaces; map ordinals; drop filler tokens ("muscle", "m.", "of", "the").
 */
export function normalize(input: string): string {
  let t = input.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  t = t.replace(/['’]s\b/g, "").replace(/['’]/g, "");
  t = t.replace(/&/g, " and ");
  t = t.replace(/[-‐‑–—]/g, "");
  t = t.replace(/[^a-z0-9]+/g, " ");
  return t
    .split(" ")
    .filter(Boolean)
    .map((tok) => ORDINALS[tok] ?? tok)
    .filter((tok) => !DROP.has(tok))
    .join(" ");
}

/** Word-order-insensitive key: "long head biceps femoris" = "biceps femoris long head". */
export function bagKey(normalized: string): string {
  return normalized.split(" ").filter(Boolean).sort().join(" ");
}
