// Maps every muscles.json entry to the RIGHT-side BodyParts3D concept (FMA id) by name.
// Output: data/bp3d-map.json (committed, reviewable). Run: npx tsx scripts/assets/map-bp3d.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { MuscleFile } from "../../src/core/types";
import { conceptKey, readConcepts, SOURCE } from "./bp3d";

const root = join(import.meta.dirname, "../..");
const file = JSON.parse(readFileSync(join(root, "data/muscles.json"), "utf8")) as MuscleFile;
const concepts = readConcepts();

// key without "right" -> right-sided concept; and unsided concepts as fallback (midline muscles)
const right = new Map<string, string>();
const unsided = new Map<string, string>();
for (const name of concepts.keys()) {
  const toks = conceptKey(name).split(" ");
  if (toks.includes("left")) continue;
  if (toks.includes("right")) right.set(toks.filter((t) => t !== "right").join(" "), name);
  else unsided.set(toks.join(" "), name);
}

// Manual links where names differ beyond word order (checked by hand against the parts list).
const MANUAL: Record<string, string> = {
  lumbricals_hand: "set of lumbricals of right hand",
  dorsal_interossei_hand: "set of dorsal interossei of right hand",
  palmar_interossei: "set of palmar interossei of right hand",
  plantar_interossei_1: "first plantar interosseous of right foot",
  plantar_interossei_2: "second plantar interosseous of right foot",
  plantar_interossei_3: "third plantar interosseous of right foot",
  rotatores: "rotator muscle",
  rotatores_cervicis: "cervical rotator",
  rotatores_thoracis: "thoracic rotator",
  rotatores_lumborum: "lumbar rotator",
};

const map: Record<string, { fma: string; concept: string }> = {};
const unmapped: string[] = [];
for (const m of file.muscles) {
  let hit: string | undefined = MANUAL[m.id];
  if (!hit) {
    const names = [m.name, ...(m.latin ? [m.latin] : []), ...m.synonyms];
    for (const n of names) {
      const k = conceptKey(n);
      hit = right.get(k);
      if (hit) break;
    }
    if (!hit) for (const n of names) if ((hit = unsided.get(conceptKey(n)))) break;
  }
  if (hit && concepts.has(hit)) map[m.id] = { fma: concepts.get(hit)!.fma, concept: hit };
  else unmapped.push(m.id);
}

writeFileSync(
  join(root, "data/bp3d-map.json"),
  JSON.stringify({ source: SOURCE, side: "right", map, unmapped }, null, 1) + "\n",
);
console.log(`mapped ${Object.keys(map).length} / ${file.muscles.length}; unmapped ${unmapped.length}`);
