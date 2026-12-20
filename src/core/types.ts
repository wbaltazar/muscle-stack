// Schema for data/muscles.json — the single source of truth for all muscle content.

export const REGION_IDS = [
  "head",
  "neck",
  "back",
  "thorax",
  "abdomen",
  "pelvis_perineum",
  "upper_limb",
  "lower_limb",
] as const;
export type RegionId = (typeof REGION_IDS)[number];

export const LAYERS = ["superficial", "intermediate", "deep"] as const;
/** Anatomical depth within its region (used for layer peeling and default campaign order). */
export type Layer = (typeof LAYERS)[number];

export const KINDS = ["group", "muscle", "part"] as const;
/**
 * - group:  a collective TA name only (erector spinae, quadriceps femoris, iliopsoas). Never a quiz slot itself.
 * - muscle: a named muscle. It may have parts (biceps femoris → long/short head).
 * - part:   a head, belly, part, column or numbered member of a muscle. It may have sub-parts.
 */
export type Kind = (typeof KINDS)[number];

export interface Subregion {
  id: string;
  name: string;
  order: number;
}

export interface Region {
  id: RegionId;
  name: string;
  subregions: Subregion[];
}

export interface RegionRef {
  region: RegionId;
  subregion: string;
}

export interface Muscle {
  /** snake_case, stable, never reused. Also the SVG path / mesh id. */
  id: string;
  /** Display name: TA2 (2019) English where one exists. */
  name: string;
  /** TA Latin. null where I couldn't confirm the official Latin form (flagged as a validator warning). */
  latin: string | null;
  /** Other accepted answers: TA98 English, older forms, eponyms, common abbreviations. */
  synonyms: string[];
  region: RegionId;
  subregion: string;
  layer: Layer;
  kind: Kind;
  parent: string | null;
  /** True for paired muscles. Paired muscles are stored and counted once. */
  bilateral: boolean;
  /** Often absent in normal anatomy (palmaris longus, plantaris…). Excluded from scoring by default. */
  inconstant?: boolean;
  /** Obscure or fine-grained TA entries (intrinsic auricular muscles, TA2 levator ani subdivisions…). Off by default. */
  extended?: boolean;
  /** Other regions/subregions whose quizzes should also include this muscle. */
  alsoIn?: RegionRef[];
  /** Non-TA teaching groupings usable as quiz filters: rotator_cuff, hamstrings, thenar… */
  tags?: string[];
  /** Female-only or male-only structures. */
  sex?: "female" | "male";

  // Study facts (scripts/facts/*.py → merge.py). A part without its own value uses its muscle's.
  origin?: string;
  insertion?: string;
  /** what contraction does */
  action?: string;
  /** main motor nerve with spinal roots or cranial nerve, e.g. "Musculocutaneous nerve (C5–C6)" */
  innervation?: string;
  /** set once a reviewer has checked this entry's facts against a textbook */
  factsReviewed?: boolean;
  /** synergists and antagonists, by movement (scripts/facts/relations.py); a part without its own uses its muscle's */
  relations?: Relation[];
}

/** Muscles that help with (synergists) or oppose (antagonists) one movement. Ids of other entries. */
export interface Relation {
  movement: string;
  synergists: string[];
  antagonists: string[];
}

/**
 * A name deliberately shared by several entries in different regions
 * (e.g. "abductor digiti minimi" for both hand and foot). The quiz resolves
 * it by region scope. Every other cross-entry name collision is an error.
 */
export interface SharedName {
  name: string;
  ids: string[];
}

export interface MuscleFile {
  version: string;
  nomenclature: string;
  regions: Region[];
  sharedNames: SharedName[];
  muscles: Muscle[];
}
