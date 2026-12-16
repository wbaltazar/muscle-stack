// Shared helpers for reading the BodyParts3D 4.0 "is-a" tables (cached, git-ignored).
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const CACHE = join(import.meta.dirname, "../../.cache/bodyparts3d");
export const SOURCE = {
  name: "BodyParts3D 4.0 (is-a tree, 99% polygon reduction)",
  url: "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html",
  file: "isa_BP3D_4.0_obj_99.zip",
  license: "CC BY 4.0",
  credit:
    "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International",
};

export interface Concept {
  fma: string;
  name: string;
  elements: string[]; // element file ids (FJxxxx)
}

/** concept name -> concept (with all element files under it) */
export function readConcepts(): Map<string, Concept> {
  const out = new Map<string, Concept>();
  const text = readFileSync(join(CACHE, "isa_element_parts.txt"), "utf8");
  for (const line of text.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue;
    const [fma, name, el] = line.split("\t") as [string, string, string];
    let c = out.get(name);
    if (!c) out.set(name, (c = { fma, name, elements: [] }));
    c.elements.push(el);
  }
  return out;
}

const DROP = new Set(["muscle", "muscles", "musculus", "musculi", "m", "of", "the", "set", "zone"]);
/** Order-insensitive key; "right" is kept so sided concepts can be told apart. */
export function conceptKey(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(hand\)/g, "of hand")
    .replace(/\(foot\)/g, "of foot")
    .replace(/-/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !DROP.has(t))
    .sort()
    .join(" ");
}
