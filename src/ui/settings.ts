import type { Granularity } from "../core/slots";
import type { Scope } from "../core/quiz";
import { FACT_FIELDS, type FactField } from "../core/facts";
import type { PlexusId, PlexusMode } from "../core/plexus";

export type Mode = "learn" | "name" | "locate" | "identify" | "facts";

export interface Settings {
  mode: Mode;
  /** questions per Locate/Identify round; null = all */
  questions: number | null;
  scope: Scope;
  granularity: Granularity;
  includeInconstant: boolean;
  includeExtended: boolean;
  /** "auto" = about 12 s per slot; number = minutes; null = untimed */
  timer: "auto" | number | null;
  /** Locate/Identify: move to the next question by itself after a right answer */
  autoNext: boolean;
  /** Locate/Identify: show origin, insertion, action and innervation after answering */
  showFacts: boolean;
  /** facts mode: which facts to ask about */
  factFields: FactField[];
  plexus: PlexusId;
  plexusMode: PlexusMode | "learn";
  /** which menu the home screen shows */
  topic: "muscles" | "nerves";
}

const KEY = "muscle-stack:v1:settings";

export const DEFAULT_SETTINGS: Settings = {
  mode: "locate",
  questions: 20,
  scope: { kind: "region", region: "upper_limb" },
  granularity: "whole",
  includeInconstant: false,
  includeExtended: false,
  timer: "auto",
  autoNext: true,
  showFacts: true,
  factFields: [...FACT_FIELDS],
  plexus: "brachial",
  plexusMode: "study",
  topic: "muscles",
};

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private mode or full storage: settings just won't persist.
  }
}
