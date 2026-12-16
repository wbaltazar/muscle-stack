// Usage: npm run validate [-- path/to/muscles.json] [--verbose]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { checkMuscleFile } from "../src/core/dataChecks";
import type { MuscleFile } from "../src/core/types";

const args = process.argv.slice(2);
const verbose = args.includes("--verbose");
const path = resolve(args.find((a) => !a.startsWith("--")) ?? "data/muscles.json");

let file: MuscleFile;
try {
  file = JSON.parse(readFileSync(path, "utf8")) as MuscleFile;
} catch (e) {
  console.error(`✗ Could not read ${path}: ${(e as Error).message}`);
  process.exit(1);
}

const { errors, warnings, nearCollisions, stats } = checkMuscleFile(file, { requireFacts: true });

console.log(`\n${path}  (data v${file.version})\n`);
console.table(
  Object.fromEntries(
    stats.map((s) => [
      s.region,
      { entries: s.entries, "whole muscles": s.wholeMuscles, "every part": s.leafParts, inconstant: s.inconstant, extended: s.extended },
    ]),
  ),
);
const total = stats.reduce((a, s) => ({ e: a.e + s.entries, w: a.w + s.wholeMuscles, p: a.p + s.leafParts }), { e: 0, w: 0, p: 0 });
console.log(`Total: ${total.e} entries · ${total.w} whole-muscle slots · ${total.p} every-part slots (default settings)\n`);

console.log(`Near-collisions (edit distance ≤2, must be handled by the matcher's guard): ${nearCollisions.length}`);
for (const n of verbose ? nearCollisions : nearCollisions.slice(0, 15)) {
  console.log(`  ~ "${n.formA}" (${n.a})  ↔  "${n.formB}" (${n.b})  [d=${n.distance}]`);
}
if (!verbose && nearCollisions.length > 15) console.log(`  … ${nearCollisions.length - 15} more (use --verbose)`);

console.log(`\nWarnings: ${warnings.length}`);
for (const w of verbose ? warnings : warnings.slice(0, 10)) console.log(`  ! ${w}`);
if (!verbose && warnings.length > 10) console.log(`  … ${warnings.length - 10} more (use --verbose)`);

if (errors.length) {
  console.error(`\n✗ ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log("\n✓ muscles.json is valid");
