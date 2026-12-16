// Maps muscles.json entries to Z-Anatomy mesh objects by name (base names, without .l/.r).
// Output: data/za-map.json (committed, reviewable). Run: npx tsx scripts/assets/map-za.ts
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { MuscleFile } from "../../src/core/types";
import { conceptKey } from "./bp3d";
import { ZA_SOURCE, zaParts } from "./za";

const root = join(import.meta.dirname, "../..");
const file = JSON.parse(readFileSync(join(root, "data/muscles.json"), "utf8")) as MuscleFile;
const parts = zaParts();
const byKey = new Map<string, string>();
for (const base of parts.keys()) if (!byKey.has(conceptKey(base))) byKey.set(conceptKey(base), base);

// Manual links where names differ beyond word order (checked by hand against the object list).
const MANUAL: Record<string, string[]> = {
  iliocostalis_cervicis: ["Iliocostalis colli muscle"],
  longissimus_cervicis: ["Longissimus colli muscle"],
  spinalis_cervicis: ["Spinalis colli muscle"],
  splenius_cervicis: ["Splenius colli muscle"],
  semispinalis_cervicis: ["Semispinalis colli muscle"],
  interspinales_cervicis: ["Interspinales colli muscles"],
  multifidus: ["Multifidus colli muscle", "Multifidus thoracis muscle", "Multifidus lumborum muscle"],
  intertransversarii_lateral_lumbar: ["Dorsal parts of lateral intertransversarii lumborum muscles", "Ventral parts of lateral intertransversarii lumborum muscles"],
  thyroarytenoid: ["External part of thyro-arytenoid muscle"],
  lumbricals_foot: ["Lumbrical muscles of foot"],
  flexor_digiti_minimi_brevis_foot: ["Flexor digiti minimi of foot"],
};

const map: Record<string, string[]> = {};
const unmapped: string[] = [];
for (const m of file.muscles) {
  let hit: string[] | undefined = MANUAL[m.id];
  if (hit) for (const b of hit) if (!parts.has(b)) throw new Error(`no Z-Anatomy object ${b}`);
  if (!hit) for (const n of [m.name, ...(m.latin ? [m.latin] : []), ...m.synonyms]) { const b = byKey.get(conceptKey(n)); if (b) { hit = [b]; break; } }
  if (hit) map[m.id] = hit;
  else unmapped.push(m.id);
}
writeFileSync(join(root, "data/za-map.json"), JSON.stringify({ source: ZA_SOURCE, map, unmapped }, null, 1) + "\n");
console.log(`mapped ${Object.keys(map).length} / ${file.muscles.length}; unmapped ${unmapped.length}`);
