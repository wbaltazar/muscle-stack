import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { prepareDataset, type Dataset } from "../data";
import type { MuscleFile } from "../types";

let cached: Dataset | undefined;
/** The real data/muscles.json, prepared once per test file. */
export function realDataset(): Dataset {
  cached ??= prepareDataset(
    JSON.parse(readFileSync(resolve(__dirname, "../../../data/muscles.json"), "utf8")) as MuscleFile,
  );
  return cached;
}
