import raw from "../../data/muscles.json";
import { prepareDataset } from "../core/data";
import type { MuscleFile } from "../core/types";

/** The app's single prepared dataset. */
export const dataset = prepareDataset(raw as unknown as MuscleFile);
