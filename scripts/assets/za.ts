// Z-Anatomy source: the pre-2027 copy in .cache/z-anatomy (see SOURCE.md there). Mesh objects
// and (for the nerve backgrounds) curve objects are read, by name; label (.j/.t), group (.g) and attachment-patch (.o/.e) objects are skipped.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Blend, type BlendObject, readObjects } from "./blend";

export const ZA_CACHE = join(import.meta.dirname, "../../.cache/z-anatomy");
const ZIP = join(ZA_CACHE, "Z-Anatomy.zip");
const BLEND = join(ZA_CACHE, "extracted/Z-Anatomy/Startup.blend");

export const ZA_SOURCE = {
  name: "Z-Anatomy",
  url: "https://github.com/Z-Anatomy/Models-of-human-anatomy",
  file: "Z-Anatomy.zip",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
  credit: "Z-Anatomy – The libre 3D atlas of anatomy (models derived from BodyParts3D), licensed under CC BY-SA 4.0",
};

export function zaProvenance() {
  const read = (f: string) => (existsSync(join(ZA_CACHE, f)) ? readFileSync(join(ZA_CACHE, f), "utf8").trim() : null);
  return { commit: read("COMMIT")?.split(" ")[0] ?? null, sha256: read("SHA256SUMS")?.split(/\s+/)[0] ?? null, downloaded: read("DOWNLOADED_AT") };
}

let blend: Blend | null = null;
let objects: Map<string, BlendObject> | null = null;
export function zaBlend(): { bl: Blend; objects: Map<string, BlendObject> } {
  if (!blend) {
    if (!existsSync(BLEND)) execFileSync("unzip", ["-oq", ZIP, "Z-Anatomy/Startup.blend", "-d", join(ZA_CACHE, "extracted")]);
    blend = new Blend(BLEND);
    objects = new Map(readObjects(blend).filter((o) => o.type === 1 && o.data).map((o) => [o.name, o]));
  }
  return { bl: blend, objects: objects! };
}

/** Curve objects (nerves, vessels) by name. */
export function zaCurves(): Map<string, BlendObject> {
  const { bl } = zaBlend();
  return new Map(readObjects(bl).filter((o) => o.type === 2 && o.data).map((o) => [o.name, o]));
}

export interface ZaPart { base: string; l?: string; r?: string; mid?: string }
/** Mesh objects grouped by base name: "Masseter.l"/"Masseter.r" -> { base: "Masseter", l, r }. */
export function zaParts(): Map<string, ZaPart> {
  const out = new Map<string, ZaPart>();
  for (const name of zaBlend().objects.keys()) {
    const m = /^(.*)\.([a-z0-9]+)$/.exec(name);
    const base = m ? m[1]! : name;
    const side = m ? m[2]! : "mid";
    if (side !== "l" && side !== "r" && side !== "mid") continue;
    const p = out.get(base) ?? { base };
    p[side as "l" | "r" | "mid"] = name;
    out.set(base, p);
  }
  return out;
}
