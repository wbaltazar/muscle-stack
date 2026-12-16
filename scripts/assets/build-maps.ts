// Builds the 2D clickable muscle maps from BodyParts3D meshes, and (views marked source "za") from
// Z-Anatomy meshes. A view never mixes the two: Z-Anatomy reposed some bones, so they don't line up.
//   npx tsx scripts/assets/map-bp3d.ts   (name mapping -> data/bp3d-map.json)
//   npx tsx scripts/assets/build-maps.ts (meshes -> public/maps/*, data/map-index.json)
// Needs .cache/bodyparts3d/ (see README). Output is committed, so the app never needs the meshes.
// The view index goes to data/map-index.json (bundled); views and shading images go to
// public/maps/ (loaded on demand). Pass region ids as arguments to rebuild only those regions.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Muscle, MuscleFile, RegionId } from "../../src/core/types";
import { CACHE, readConcepts, SOURCE } from "./bp3d";
import { PLEXUS_3D } from "../../src/core/plexus3d";
import { curveTube, worldTriangles } from "./blend";
import { type Camera, type Clip, type Mesh, type Vec3, absorbEnclosed, grayPng, loopArea, render, rgbPng, simplify, traceLabel } from "./raster";
import { ZA_SOURCE, type ZaPart, zaBlend, zaCurves, zaParts, zaProvenance } from "./za";

const root = join(import.meta.dirname, "../..");
const OUT = join(root, "public/maps");
const INDEX = join(root, "data/map-index.json");
const ZIP = join(CACHE, SOURCE.file);
const OBJ_DIR = join(CACHE, "obj");

const file = JSON.parse(readFileSync(join(root, "data/muscles.json"), "utf8")) as MuscleFile;
const bpMap = JSON.parse(readFileSync(join(root, "data/bp3d-map.json"), "utf8")) as {
  map: Record<string, { fma: string; concept: string }>;
};
const zaMap = JSON.parse(readFileSync(join(root, "data/za-map.json"), "utf8")) as { map: Record<string, string[]> };
const concepts = readConcepts();
let zaPartsCache: Map<string, ZaPart> | null = null;
const zaPartMap = () => (zaPartsCache ??= zaParts());
const byId = new Map(file.muscles.map((m) => [m.id, m]));
const children = new Map<string, Muscle[]>();
for (const m of file.muscles) if (m.parent) children.set(m.parent, [...(children.get(m.parent) ?? []), m]);
const descendants = (id: string): Muscle[] => (children.get(id) ?? []).flatMap((c) => [c, ...descendants(c.id)]);

// ───────────── meshes ─────────────
let zipIndex: Map<string, string> | null = null;
function objPath(el: string): string {
  const p = join(OBJ_DIR, `${el}.obj`);
  if (existsSync(p)) return p;
  if (!zipIndex) {
    zipIndex = new Map();
    for (const e of execFileSync("unzip", ["-Z1", ZIP], { maxBuffer: 1 << 26 }).toString().split("\n"))
      if (e.endsWith(".obj")) zipIndex.set(e.split("/").pop()!.replace(".obj", ""), e);
  }
  const entry = zipIndex.get(el);
  if (!entry) throw new Error(`element ${el} not in zip`);
  mkdirSync(OBJ_DIR, { recursive: true });
  execFileSync("unzip", ["-o", "-j", "-q", ZIP, entry, "-d", OBJ_DIR]);
  return p;
}

interface Geo {
  tris: Float32Array; normals: Float32Array; centroid: Vec3;
  /** indexed form, for the 3D models */
  pos: Float32Array; idx: Uint32Array; vnorm: Float32Array;
}
const geoCache = new Map<string, Geo>();
function loadElement(el: string): Geo {
  const hit = geoCache.get(el);
  if (hit) return hit;
  let v: ArrayLike<number>;
  let f: ArrayLike<number>;
  if (el.startsWith("zac:")) {
    // Z-Anatomy curve object (nerve, vessel) swept into a tube; metres -> mm
    // "zac:<name>" or "zac:<name>@<thickness factor>"
    const [name, thick] = el.slice(4).split("@");
    const ob = zaCurves().get(name!);
    if (!ob) throw new Error(`Z-Anatomy curve ${name} not found`);
    const w = curveTube(zaBlend().bl, ob, 8, thick ? +thick : 1);
    v = w.positions.map((x) => x * 1000);
    f = w.tris;
  } else if (el.startsWith("za:")) {
    // Z-Anatomy: metres -> mm; same axes as BodyParts3D (z up, -y anterior, -x right)
    const { bl, objects } = zaBlend();
    const ob = objects.get(el.slice(3));
    if (!ob) throw new Error(`Z-Anatomy object ${el.slice(3)} not found`);
    const w = worldTriangles(bl, ob);
    v = w.positions.map((x) => x * 1000);
    f = w.tris;
  } else {
    const vv: number[] = [];
    const ff: number[] = [];
    for (const line of readFileSync(objPath(el), "utf8").split("\n")) {
      if (line.startsWith("v ")) {
        const [, x, y, z] = line.trim().split(/\s+/);
        vv.push(+x!, +y!, +z!);
      } else if (line.startsWith("f ")) {
        const idx = line.trim().split(/\s+/).slice(1).map((s) => parseInt(s, 10) - 1);
        for (let k = 1; k + 1 < idx.length; k++) ff.push(idx[0]!, idx[k]!, idx[k + 1]!);
      }
    }
    v = vv;
    f = ff;
  }
  const vn = new Float32Array(v.length);
  const nf = f.length;
  for (let i = 0; i < f.length; i += 3) {
    const a = 3 * f[i]!, b = 3 * f[i + 1]!, c = 3 * f[i + 2]!;
    const ux = v[b]! - v[a]!, uy = v[b + 1]! - v[a + 1]!, uz = v[b + 2]! - v[a + 2]!;
    const wx = v[c]! - v[a]!, wy = v[c + 1]! - v[a + 1]!, wz = v[c + 2]! - v[a + 2]!;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const j of [a, b, c]) { vn[j]! += nx; vn[j + 1]! += ny; vn[j + 2]! += nz; }
  }
  const tris = new Float32Array(f.length * 3);
  const normals = new Float32Array(f.length * 3);
  const cen: Vec3 = [0, 0, 0];
  for (let i = 0; i < f.length; i++) {
    const s = 3 * f[i]!;
    const l = Math.hypot(vn[s]!, vn[s + 1]!, vn[s + 2]!) || 1;
    for (let k = 0; k < 3; k++) {
      tris[3 * i + k] = v[s + k]!;
      normals[3 * i + k] = vn[s + k]! / l;
      cen[k]! += v[s + k]! / nf;
    }
  }
  const vnorm = new Float32Array(vn.length);
  for (let i = 0; i < vn.length; i += 3) {
    const l = Math.hypot(vn[i]!, vn[i + 1]!, vn[i + 2]!) || 1;
    for (let k = 0; k < 3; k++) vnorm[i + k] = vn[i + k]! / l;
  }
  const g = { tris, normals, centroid: cen, pos: Float32Array.from(v), idx: Uint32Array.from(f), vnorm };
  geoCache.set(el, g);
  return g;
}
const elementsOf = (name: string): string[] => concepts.get(name)?.elements ?? [];
const centroidOf = (els: string[]): Vec3 => {
  const c: Vec3 = [0, 0, 0];
  for (const e of els) for (let k = 0; k < 3; k++) c[k]! += loadElement(e).centroid[k]! / els.length;
  return c;
};

// ───────────── body axes (derived from the data, not assumed) ─────────────
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const neg = (a: Vec3): Vec3 => [-a[0], -a[1], -a[2]];
const d3 = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function axisOf(d: Vec3): Vec3 {
  const i = [0, 1, 2].reduce((best, k) => (Math.abs(d[k]!) > Math.abs(d[best]!) ? k : best), 0);
  const a: Vec3 = [0, 0, 0];
  a[i] = Math.sign(d[i]!);
  return a;
}
const midline = centroidOf(elementsOf("eighth thoracic vertebra"));
const UP = axisOf(sub(centroidOf(elementsOf("right clavicle")), centroidOf(elementsOf("right radius"))));
const ANT = axisOf(sub(centroidOf(elementsOf("body of sternum")), midline));
const RIGHT = axisOf(sub(centroidOf(elementsOf("right humerus")), midline));
if (Math.abs(d3(UP, ANT)) + Math.abs(d3(UP, RIGHT)) + Math.abs(d3(ANT, RIGHT)) !== 0) throw new Error("body axes are not orthogonal");

/** Camera from where it looks and which way is up; screen-right follows, so pictures are never mirrored. */
const cam = (toViewer: Vec3, up: Vec3): Camera => ({ toViewer, up, right: cross(up, toViewer) });
const CAMERAS = {
  anterior: cam(ANT, UP),
  posterior: cam(neg(ANT), UP),
  lateral: cam(RIGHT, UP), // from the subject's right
  medial: cam(neg(RIGHT), UP), // a right limb seen from the midline
  superior: cam(UP, ANT),
  inferior: cam(neg(UP), ANT),
} as const;
type CamName = keyof typeof CAMERAS;

// ───────────── scenes ─────────────
type Names = (string | RegExp)[];
interface BoneSet { names: Names; /** shown only up to this layer */ maxLayer?: number }
interface ViewSpec {
  key: string;
  label: string;
  cam: CamName;
  layers: number[];
  /** only muscles of these subregions (default: the whole region) */
  subregions?: string[];
  bones: BoneSet[];
  /** frame the picture on these subregions' muscles, or on bones (default: everything drawn) */
  cropTo?: { subregions: string[] } | { bones: Names };
  margin?: number;
  /** cut away everything past `concept`'s extreme along `dir`, + offset (mm) */
  clip?: { dir: Vec3; concept: string; offset: number };
  /** close-up: only chosen automatically for muscles of these subregions */
  focus?: string[];
  /** drop muscle glimpsed only through holes in bone (skull openings) */
  hideBehindBone?: boolean;
  /** muscles drawn over any muscle in front of them (rectus abdominis through its sheath); never over bone */
  onTop?: string[];
  /** mesh source for muscles and bones (default: the scene's, else BodyParts3D). Names are that source's. */
  source?: Source;
}
type Source = "bp3d" | "za";
interface Scene { region: RegionId; prefix: string; sides: "right" | "both"; source?: Source; views: ViewSpec[] }

const VERTEBRAE: Names = [/^\w+ (cervical|thoracic|lumbar) vertebra$/, "atlas", "axis"];
const CERVICAL: Names = [/^\w+ cervical vertebra$/, "atlas", "axis"];
const SKULL: Names = ["occipital bone", "temporal bone", "parietal bone", "frontal bone", "sphenoid bone", "zygomatic bone", "maxilla", "nasal bone"];
const THORAX: Names = ["rib", "costal cartilage", "body of sternum", "manubrium", "xiphoid process"];
const LARYNX: Names = ["thyroid cartilage", "cricoid cartilage", "arytenoid cartilage", "epiglottis"];
const HAND_BONES: Names = ["carpal bone", /^(first|second|third|fourth|fifth) metacarpal bone$/, /phalanx of right (thumb|index finger|middle finger|ring finger|little finger)$/];
const UL_BONES: Names = ["right humerus", "right scapula", "right clavicle", "right radius", "right ulna", ...HAND_BONES];
const FOOT_BONES: Names = [
  "right talus", "right calcaneus", "navicular bone of right foot", "cuboid bone", /^(medial|intermediate|lateral) cuneiform bone$/,
  /^(first|second|third|fourth|fifth) metatarsal bone$/, /phalanx of right (big|second|third|fourth|little) toe$/,
];
const LL_BONES: Names = ["right hip bone", "sacrum", /^\w+ lumbar vertebra$/, "right femur", "right patella", "right tibia", "right fibula", ...FOOT_BONES];
const HAND = ["hand_thenar", "hand_hypothenar", "hand_central"];
const FOOT = ["foot_dorsum", "sole_1", "sole_2", "sole_3", "sole_4"];
const L123 = [1, 2, 3];
const NECK = ["neck_superficial", "suprahyoid", "infrahyoid", "scalene", "prevertebral"];
const EYEBALL: BoneSet = { names: ["fibrous layer of eyeball"] };
// Z-Anatomy object names (views with source "za")
const Z_VERTEBRAE: Names = [/^Vertebra [CTL]\d+$/, /^Atlas/, /^Axis/];
const Z_SKULL: Names = [
  "Frontal bone", "Parietal bone", "Occipital bone", "Temporal bone", "Sphenoid bone", "Ethmoid bone", "Maxilla", "Nasal bone",
  "Lacrimal bone", "Palatine bone", "Inferior nasal concha bone", "Vomer", /^Zygomatic bone$/, /^(Upper|Lower) .*(incisor|canine|premolar|molar)/,
];
const Z_JAW: Names = ["Mandible", /^Zygomatic bone$/];
const Z_RIBS: Names = [/^\w+ rib$/, /^Costal cartilage of/, "Body of sternum", "Manubrium of sternum", /^Xiphoid/];
const Z_PELVIS: Names = ["Hip bone", "Sacrum", "Coccyx"];
const Z_FOOT: Names = ["Talus", "Calcaneus", "Navicular bone", "Cuboid bone", /cuneiform bone$/, /metatarsal bone$/, /phalanx of \w+ finger of foot$/];
const zFootClip = { dir: UP, concept: "Talus", offset: 15 };
const FACE = ["scalp", "orbital", "nasal", "oral", "mastication"];
const ulTrunk: BoneSet = { names: [...THORAX, ...VERTEBRAE], maxLayer: 2 };
const footClip = { dir: UP, concept: "right talus", offset: 15 };

const SCENES: Scene[] = [
  {
    region: "upper_limb", prefix: "ul", sides: "right",
    views: [
      { key: "front", label: "Front", cam: "anterior", layers: L123, bones: [{ names: UL_BONES }, ulTrunk] },
      { key: "back", label: "Back", cam: "posterior", layers: L123, bones: [{ names: UL_BONES }, ulTrunk] },
      { key: "side", label: "Side", cam: "lateral", layers: L123, bones: [{ names: UL_BONES }, ulTrunk] },
      { key: "palm", label: "Palm", cam: "anterior", layers: L123, bones: [{ names: UL_BONES }], cropTo: { bones: HAND_BONES }, margin: 12, focus: HAND },
      { key: "dorsum", label: "Back of hand", cam: "posterior", layers: [1, 2], bones: [{ names: UL_BONES }], cropTo: { bones: HAND_BONES }, margin: 12, focus: HAND },
    ],
  },
  {
    region: "lower_limb", prefix: "ll", sides: "right",
    views: [
      { key: "front", label: "Front", cam: "anterior", layers: L123, bones: [{ names: LL_BONES }] },
      { key: "back", label: "Back", cam: "posterior", layers: L123, bones: [{ names: LL_BONES }] },
      { key: "side", label: "Outer side", cam: "lateral", layers: L123, bones: [{ names: LL_BONES }] },
      { key: "medial", label: "Inner side", cam: "medial", layers: L123, bones: [{ names: LL_BONES }] },
      { key: "sole", label: "Sole", cam: "inferior", layers: L123, source: "za", bones: [{ names: Z_FOOT }], cropTo: { bones: Z_FOOT }, margin: 12, clip: zFootClip, focus: FOOT },
      { key: "foottop", label: "Top of foot", cam: "superior", layers: L123, source: "za", bones: [{ names: Z_FOOT }], cropTo: { bones: Z_FOOT }, margin: 12, clip: zFootClip, focus: FOOT },
    ],
  },
  {
    region: "back", prefix: "bk", sides: "both",
    views: [
      {
        key: "back", label: "Back", cam: "posterior", layers: L123, source: "za",
        bones: [{ names: [...Z_VERTEBRAE, ...Z_PELVIS, /^\w+ rib$/, "Scapula", "Clavicle", "Occipital bone", "Temporal bone", "Parietal bone"] }],
      },
      {
        key: "side", label: "Side", cam: "lateral", layers: L123, source: "za",
        bones: [{ names: [...Z_VERTEBRAE, ...Z_PELVIS, ...Z_RIBS, "Occipital bone", "Temporal bone", "Parietal bone"] }, { names: ["Scapula", "Clavicle"], maxLayer: 1 }],
      },
      {
        key: "subocc", label: "Back of neck", cam: "posterior", layers: L123, cropTo: { subregions: ["suboccipital"] }, margin: 35, focus: ["suboccipital"],
        bones: [{ names: [...CERVICAL, "occipital bone", "temporal bone", "parietal bone", "mandible"] }],
      },
    ],
  },
  {
    region: "neck", prefix: "nk", sides: "both",
    views: [
      {
        key: "front", label: "Front", cam: "anterior", layers: L123, cropTo: { subregions: NECK }, margin: 25, hideBehindBone: true,
        bones: [{ names: [...CERVICAL, ...SKULL, "mandible", "clavicle", "manubrium", "rib"] }, { names: ["hyoid bone", ...LARYNX], maxLayer: 2 }],
      },
      {
        key: "side", label: "Side", cam: "lateral", layers: L123, cropTo: { subregions: NECK }, margin: 25, hideBehindBone: true,
        bones: [{ names: [...CERVICAL, ...SKULL, "clavicle", "manubrium", "rib"] }, { names: ["mandible", "hyoid bone", ...LARYNX], maxLayer: 2 }],
      },
    ],
  },
  {
    region: "thorax", prefix: "th", sides: "both",
    views: [
      { key: "front", label: "Front", cam: "anterior", layers: L123, bones: [{ names: [...THORAX, ...VERTEBRAE, "clavicle"] }, { names: ["scapula"], maxLayer: 2 }] },
      { key: "side", label: "Side", cam: "lateral", layers: L123, bones: [{ names: [...THORAX, ...VERTEBRAE] }, { names: ["scapula", "clavicle", "right humerus"], maxLayer: 1 }] },
      {
        key: "inside", label: "Inside (from behind)", cam: "posterior", layers: [1], bones: [{ names: THORAX }],
        subregions: ["thoracic_wall"], clip: { dir: neg(ANT), concept: "body of sternum", offset: 40 },
      },
      { key: "below", label: "From below", cam: "inferior", layers: [1], subregions: ["diaphragm"], cropTo: { subregions: ["diaphragm"] }, margin: 25, bones: [{ names: [...THORAX, /^\w+ (thoracic|lumbar) vertebra$/] }] },
    ],
  },
  {
    region: "pelvis_perineum", prefix: "pv", sides: "both",
    views: [
      { key: "above", label: "From above", cam: "superior", layers: [1, 2], bones: [{ names: ["hip bone", "sacrum"] }], clip: { dir: UP, concept: "sacrum", offset: -25 } },
      { key: "below", label: "From below", cam: "inferior", layers: [1, 2], bones: [{ names: ["hip bone", "sacrum"] }] },
    ],
  },
  {
    region: "abdomen", prefix: "ab", sides: "both", source: "za",
    views: [
      { key: "front", label: "Front", cam: "anterior", layers: L123, onTop: ["rectus_abdominis", "pyramidalis"], bones: [{ names: [...Z_RIBS, ...Z_PELVIS, /^Vertebra [TL]\d+$/] }] },
      { key: "side", label: "Side", cam: "lateral", layers: L123, onTop: ["rectus_abdominis", "pyramidalis"], bones: [{ names: [...Z_RIBS, ...Z_PELVIS, /^Vertebra [TL]\d+$/] }] },
      { key: "back", label: "Back", cam: "posterior", layers: [1], subregions: ["posterior_abdominal_wall"], bones: [{ names: [/^\w+ rib$/, ...Z_PELVIS, /^Vertebra [TL]\d+$/] }] },
    ],
  },
  {
    region: "head", prefix: "hd", sides: "both",
    views: [
      {
        key: "face", label: "Face (front)", cam: "anterior", layers: L123, source: "za", subregions: FACE, hideBehindBone: true,
        bones: [{ names: [...Z_SKULL, "Sclera"] }, { names: Z_JAW }],
      },
      {
        key: "faceside", label: "Face (side)", cam: "lateral", layers: [1], source: "za", subregions: FACE, hideBehindBone: true,
        bones: [{ names: [...Z_SKULL, "Sclera"] }, { names: Z_JAW }],
      },
      {
        key: "jaw", label: "Jaw (deep)", cam: "lateral", layers: [3], source: "za", subregions: ["mastication"], cropTo: { subregions: ["mastication"] },
        margin: 30, focus: ["mastication"], hideBehindBone: true, bones: [{ names: Z_SKULL.filter((n) => !(n instanceof RegExp && n.source.includes("incisor"))) }, { names: [/^Upper .*(incisor|canine|premolar|molar)/] }],
      },
      { key: "eyefront", label: "Eye (front)", cam: "anterior", layers: [1, 2], subregions: ["extraocular"], bones: [EYEBALL] },
      { key: "eyetop", label: "Eye (above)", cam: "superior", layers: [1, 2], subregions: ["extraocular"], bones: [EYEBALL] },
      { key: "eyeside", label: "Eye (side)", cam: "lateral", layers: [1, 2], subregions: ["extraocular"], bones: [EYEBALL] },
      { key: "throatback", label: "Throat (back)", cam: "posterior", layers: L123, subregions: ["pharynx", "palate", "larynx", "tongue"], bones: [{ names: ["hyoid bone", ...LARYNX] }] },
      { key: "throatside", label: "Throat (side)", cam: "lateral", layers: L123, subregions: ["pharynx", "palate", "larynx", "tongue"], bones: [{ names: ["hyoid bone", ...LARYNX] }] },
      { key: "larynxback", label: "Larynx (back)", cam: "posterior", layers: [1, 2], subregions: ["larynx"], bones: [{ names: LARYNX }], focus: ["larynx"] },
      { key: "larynxside", label: "Larynx (side)", cam: "lateral", layers: L123, subregions: ["larynx"], bones: [{ names: ["cricoid cartilage", "arytenoid cartilage", "epiglottis"] }, { names: ["thyroid cartilage"], maxLayer: 1 }], focus: ["larynx"] },
    ],
  },
];

// ───────────── 3D models ─────────────
// One model per distinct (source, muscles, bones, cut-away): the same meshes as the 2D view, so
// a question can be explored in 3D without switching sources. Binary layout per part, 4-byte
// aligned: int16 xyz positions (quantized to the model's box), int8 xyz normals (+pad), then
// uint16 or uint32 triangle indices. Meta (parts, offsets, box, camera) is in the .json next to it.
const MODEL_DIR = join(root, "public/3d");
const models = new Map<string, string>();
interface ModelPart { id: string; verts: number; pos: number; nrm: number; idx: number; count: number; wide: boolean }

/**
 * Vertex-clustering simplification: snap vertices to a grid (cell grows with the part's size,
 * so small muscles keep their shape), average each cell, drop collapsed triangles.
 */
function decimate(id: string, P: number[], N: number[], I: number[]) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, P[i + k]!); hi[k] = Math.max(hi[k]!, P[i + k]!); }
  const diag = Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!);
  const cell = id ? Math.max(0.8, diag / 90) : Math.max(1.2, diag / 80);
  const cellOf = new Map<string, number>();
  const sum: number[] = [], nsum: number[] = [], cnt: number[] = [];
  const map = new Int32Array(P.length / 3);
  for (let i = 0; i < P.length / 3; i++) {
    const key = `${Math.floor(P[3 * i]! / cell)},${Math.floor(P[3 * i + 1]! / cell)},${Math.floor(P[3 * i + 2]! / cell)}`;
    let c = cellOf.get(key);
    if (c === undefined) { c = cnt.length; cellOf.set(key, c); cnt.push(0); sum.push(0, 0, 0); nsum.push(0, 0, 0); }
    map[i] = c;
    cnt[c]!++;
    for (let k = 0; k < 3; k++) { sum[3 * c + k]! += P[3 * i + k]!; nsum[3 * c + k]! += N[3 * i + k]!; }
  }
  const P2: number[] = [], N2: number[] = [];
  for (let c = 0; c < cnt.length; c++) {
    const l = Math.hypot(nsum[3 * c]!, nsum[3 * c + 1]!, nsum[3 * c + 2]!) || 1;
    for (let k = 0; k < 3; k++) { P2.push(sum[3 * c + k]! / cnt[c]!); N2.push(nsum[3 * c + k]! / l); }
  }
  const I2: number[] = [];
  const seen = new Set<string>();
  for (let t = 0; t < I.length; t += 3) {
    const a = map[I[t]!]!, b = map[I[t + 1]!]!, c = map[I[t + 2]!]!;
    if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((x, y) => x - y).join(",");
    if (seen.has(k)) continue;
    seen.add(k);
    I2.push(a, b, c);
  }
  return { id, P: P2, N: N2, I: I2 };
}

/** `exact` parts (thin nerve tubes) skip simplification, which would collapse them. */
function exportModel(name: string, src: Source, cam: Camera, parts: { id: string; els: string[]; exact?: boolean }[], clip?: Clip): string {
  const key = JSON.stringify([src, parts.map((p) => [p.id, [...p.els].sort()]), clip ?? null]);
  const hit = models.get(key);
  if (hit) return hit;
  // merge each part's elements, dropping triangles wholly beyond the cut-away
  const merged = parts.map(({ id, els, exact }) => {
    const P: number[] = [], N: number[] = [], I: number[] = [];
    for (const e of els) {
      // simplify each element on its own (a merged skeleton would get a coarse grid), then append
      const g = loadElement(e);
      const ep: number[] = [], en: number[] = [], ei: number[] = [];
      const remap = new Map<number, number>();
      const vid = (j: number) => {
        let r = remap.get(j);
        if (r === undefined) {
          r = ep.length / 3;
          remap.set(j, r);
          for (let k = 0; k < 3; k++) { ep.push(g.pos[3 * j + k]!); en.push(g.vnorm[3 * j + k]!); }
        }
        return r;
      };
      for (let t = 0; t < g.idx.length; t += 3) {
        const tri = [g.idx[t]!, g.idx[t + 1]!, g.idx[t + 2]!];
        if (clip && tri.every((j) => d3(clip.axis, [g.pos[3 * j]!, g.pos[3 * j + 1]!, g.pos[3 * j + 2]!]) > clip.max)) continue;
        for (const j of tri) ei.push(vid(j));
      }
      const d = exact ? { P: ep, N: en, I: ei } : decimate(id, ep, en, ei);
      const base = P.length / 3;
      P.push(...d.P); N.push(...d.N);
      for (const x of d.I) I.push(x + base);
    }
    return { id, P, N, I };
  }).filter((m) => m.I.length);
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const m of merged) for (let i = 0; i < m.P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, m.P[i + k]!); hi[k] = Math.max(hi[k]!, m.P[i + k]!); }
  const scale = lo.map((l, k) => (hi[k]! - l) / 65534 || 1) as Vec3;
  const chunks: Buffer[] = [];
  let off = 0;
  const add = (b: Buffer) => { const at = off; const pad = (4 - (b.length % 4)) % 4; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return at; };
  const meta: ModelPart[] = [];
  for (const m of merged) {
    const verts = m.P.length / 3;
    const pb = Buffer.alloc(verts * 6), nb = Buffer.alloc(verts * 4);
    for (let i = 0; i < verts; i++)
      for (let k = 0; k < 3; k++) {
        pb.writeInt16LE(Math.round((m.P[3 * i + k]! - lo[k]!) / scale[k]!) - 32767, 6 * i + 2 * k);
        nb.writeInt8(Math.round(m.N[3 * i + k]! * 127), 4 * i + k);
      }
    const wide = verts > 65535;
    const ib = Buffer.alloc(m.I.length * (wide ? 4 : 2));
    m.I.forEach((x, i) => (wide ? ib.writeUInt32LE(x, 4 * i) : ib.writeUInt16LE(x, 2 * i)));
    meta.push({ id: m.id, verts, pos: add(pb), nrm: add(nb), idx: add(ib), count: m.I.length, wide });
  }
  mkdirSync(MODEL_DIR, { recursive: true });
  writeFileSync(join(MODEL_DIR, `${name}.bin`), Buffer.concat(chunks));
  writeFileSync(join(MODEL_DIR, `${name}.json`), JSON.stringify({ name, source: src, min: lo, scale, cam: { toViewer: cam.toViewer, up: cam.up }, parts: meta }));
  console.log(`  3d ${name}: ${merged.length} parts, ${(merged.reduce((s, m) => s + m.I.length, 0) / 3 / 1000).toFixed(0)}k tris, ${(off / 1024 / 1024).toFixed(1)} MB`);
  models.set(key, name);
  return name;
}

// ───────────── per-scene helpers ─────────────
const LAYER_RANK = { superficial: 1, intermediate: 2, deep: 3 } as const;
const LAYER_NAMES = ["", "Superficial", "Middle", "Deep"];
const conceptNames = [...concepts.keys()];
const resolveNames = (names: Names) =>
  [...new Set(names.flatMap((n) => (typeof n === "string" ? (concepts.has(n) ? [n] : []) : conceptNames.filter((k) => n.test(k)))))];

const sideFilter = (scene: Scene) => (e: string) => scene.sides === "both" || d3(sub(loadElement(e).centroid, midline), RIGHT) > -15;

/** Right (and, for "both", left) element ids of a concept. */
function sidedElements(concept: string, scene: Scene): string[] {
  const names = [concept];
  if (scene.sides === "both" && /\bright\b/.test(concept)) {
    const left = concept.replace(/\bright\b/, "left");
    if (concepts.has(left)) names.push(left);
  }
  return [...new Set(names.flatMap(elementsOf))].filter(sideFilter(scene));
}
/** Z-Anatomy element ids of an object base name: right (+ left for "both") and unsided copies. */
function zaElements(base: string, scene: Scene): string[] {
  const p = zaPartMap().get(base);
  if (!p) return [];
  return [p.r, scene.sides === "both" ? p.l : undefined, p.mid].filter((n): n is string => !!n).map((n) => `za:${n}`).filter(sideFilter(scene));
}
function boneElements(names: Names, scene: Scene, src: Source): string[] {
  if (src === "bp3d") return [...new Set(resolveNames(names).flatMap(elementsOf))].filter(sideFilter(scene));
  const bases = [...zaPartMap().keys()];
  const hit = names.flatMap((n) => (typeof n === "string" ? (zaPartMap().has(n) ? [n] : []) : bases.filter((b) => n.test(b))));
  return [...new Set(hit.flatMap((b) => zaElements(b, scene)))];
}
const clipElements = (concept: string, scene: Scene, src: Source) =>
  src === "bp3d" ? elementsOf(concept).filter(sideFilter(scene)) : zaElements(concept, scene);

function projBox(els: string[], c: Camera, clip?: Clip) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const e of els) {
    const T = loadElement(e).tris;
    for (let i = 0; i < T.length; i += 3) {
      const p: Vec3 = [T[i]!, T[i + 1]!, T[i + 2]!];
      if (clip && d3(clip.axis, p) > clip.max) continue;
      const x = d3(c.right, p), y = d3(c.up, p);
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  return { minX, maxX, minY, maxY };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

interface IndexView {
  region: string; source: Source; key: string; model: string; cam: { toViewer: Vec3; up: Vec3 }; label: string; layer: number; layerName: string; file: string;
  width: number; height: number; focus: string[] | null; area: Record<string, number>;
}

function buildScene(scene: Scene): IndexView[] {
  const inScope = (m: Muscle) => m.region === scene.region || (m.alsoIn ?? []).some((a) => a.region === scene.region);
  const roots = file.muscles.filter(inScope);
  const entries = [...new Map([...roots, ...roots.flatMap((r) => descendants(r.id))].map((m) => [m.id, m])).values()];

  // element ids per drawable entry: own meshes minus what mapped descendants claim
  const linked = (id: string, src: Source): string[] | null =>
    src === "bp3d"
      ? bpMap.map[id] ? sidedElements(bpMap.map[id]!.concept, scene) : null
      : zaMap.map[id] ? zaMap.map[id]!.flatMap((b) => zaElements(b, scene)) : null;
  const ownCache = new Map<Source, Map<string, string[]>>();
  const ownFor = (src: Source) => {
    const hit = ownCache.get(src);
    if (hit) return hit;
    const own = new Map<string, string[]>();
    for (const m of entries) {
      const mine = linked(m.id, src);
      if (!mine) continue;
      const claimed = new Set(descendants(m.id).flatMap((d) => linked(d.id, src) ?? []));
      const els = mine.filter((e) => !claimed.has(e));
      if (els.length) own.set(m.id, els);
    }
    ownCache.set(src, own);
    return own;
  };

  const out: IndexView[] = [];
  // views that differ only in bones/camera share one 3D model, with the union of their bones
  const groupKey = (spec: ViewSpec) => JSON.stringify([spec.source ?? scene.source ?? "bp3d", spec.subregions ?? null, spec.clip ?? null]);
  const groupBones = new Map<string, Names>();
  for (const spec of scene.views) groupBones.set(groupKey(spec), [...(groupBones.get(groupKey(spec)) ?? []), ...spec.bones.flatMap((b) => b.names)]);
  for (const spec of scene.views) {
    const c = CAMERAS[spec.cam];
    const src: Source = spec.source ?? scene.source ?? "bp3d";
    const own = ownFor(src);
    const subs = spec.subregions ? new Set(spec.subregions) : null;
    const drawnIds = [...own.keys()].filter((id) => !subs || subs.has(byId.get(id)!.subregion));
    let clip: Clip | undefined;
    if (spec.clip) {
      let mx = -Infinity;
      const els = clipElements(spec.clip.concept, scene, src);
      if (!els.length) throw new Error(`clip concept ${spec.clip.concept} not found`);
      for (const e of els) {
        const T = loadElement(e).tris;
        for (let i = 0; i < T.length; i += 3) mx = Math.max(mx, d3(spec.clip.dir, [T[i]!, T[i + 1]!, T[i + 2]!]));
      }
      clip = { axis: spec.clip.dir, max: mx + spec.clip.offset };
    }
    const crop = spec.cropTo;
    const cropEls = crop && "bones" in crop
      ? boneElements(crop.bones, scene, src)
      : crop
        ? drawnIds.filter((id) => crop.subregions.includes(byId.get(id)!.subregion)).flatMap((id) => own.get(id)!)
        : [...drawnIds.flatMap((id) => own.get(id)!), ...(spec.subregions ? [] : boneElements(spec.bones[0]?.names ?? [], scene, src))];
    if (!cropEls.length) throw new Error(`${scene.prefix}-${spec.key}: nothing to frame`);
    const b = projBox(cropEls, c, clip);
    const M = spec.margin ?? 20;
    const width = b.maxX - b.minX + 2 * M, height = b.maxY - b.minY + 2 * M;
    const ppm = Math.min(10, 2400 / Math.max(width, height));
    const frame = { minX: b.minX - M, maxY: b.maxY + M, width, height, ppm };

    const model = exportModel(`${scene.prefix}-${spec.key}`, src, c, [
      ...drawnIds.map((id) => ({ id, els: own.get(id)! })),
      { id: "", els: boneElements(groupBones.get(groupKey(spec))!, scene, src) },
    ], clip);
    const best = new Map<string, number>(); // largest visible area so far, per muscle
    for (const layer of spec.layers) {
      const labels: string[] = ["bone"];
      const meshes: Mesh[] = [];
      const push = (label: number, els: string[]) => {
        for (const e of els) { const g = loadElement(e); meshes.push({ label, tris: g.tris, normals: g.normals }); }
      };
      for (const bs of spec.bones) if (!bs.maxLayer || layer <= bs.maxLayer) push(0, boneElements(bs.names, scene, src));
      for (const id of drawnIds) {
        if (LAYER_RANK[byId.get(id)!.layer] < layer) continue;
        labels.push(id);
        push(labels.length - 1, own.get(id)!);
      }
      const ras = render(meshes, c, frame, clip);
      const top = meshes.filter((m) => spec.onTop?.includes(labels[m.label]!));
      if (top.length) {
        const over = render(top, c, frame, clip);
        for (let i = 0; i < over.label.length; i++)
          if (over.label[i]! >= 0 && ras.label[i]! >= 1) { ras.label[i] = over.label[i]!; ras.shade[i] = over.shade[i]!; }
      }
      if (spec.hideBehindBone) absorbEnclosed(ras, 0);
      const toD = (loops: number[][]) =>
        loops
          .filter((l) => Math.abs(loopArea(l)) >= 6)
          .map((l) => {
            const s = simplify(l, 0.7);
            let d = "";
            for (let i = 0; i < s.length; i += 2) d += `${i ? "L" : "M"}${r1(s[i]! / ppm)} ${r1(s[i + 1]! / ppm)}`;
            return d + "Z";
          })
          .join("");
      const counts = new Int32Array(labels.length);
      for (const l of ras.label) if (l >= 0) counts[l]!++;
      const paths: Record<string, string> = {};
      const area: Record<string, number> = {};
      for (let li = 1; li < labels.length; li++) {
        const mm2 = counts[li]! / ppm ** 2;
        // visible enough: 4 mm², or (small close-ups) 0.05% of the picture
        if (mm2 < Math.min(4, 0.0005 * width * height)) continue;
        paths[labels[li]!] = toD(traceLabel(ras, li));
        area[labels[li]!] = Math.round(mm2 * 10) / 10;
      }
      // keep a deeper layer only if it reveals a muscle, or makes one much easier to see
      const fresh = Object.keys(area).filter((id) => {
        const was = best.get(id) ?? 0;
        return area[id]! > 1.5 * was && area[id]! - was > 0.002 * width * height;
      });
      if (layer > spec.layers[0]! && fresh.length === 0) continue;
      for (const [id, a] of Object.entries(area)) best.set(id, Math.max(a, best.get(id) ?? 0));
      const name = `${scene.prefix}-${spec.key}-${layer}`;
      const img = grayPng(ras, 2);
      writeFileSync(join(OUT, `${name}.png`), img.png);
      const view = {
        key: name, label: spec.label, layer, layerName: LAYER_NAMES[layer], width: r1(width), height: r1(height),
        image: `${name}.png`, bone: toD(traceLabel(ras, 0)), paths,
      };
      writeFileSync(join(OUT, `${name}.json`), JSON.stringify(view));
      out.push({
        region: scene.region, source: src, key: name, model, cam: { toViewer: c.toViewer, up: c.up }, label: spec.label, layer, layerName: LAYER_NAMES[layer]!, file: `${name}.json`,
        width: view.width, height: view.height, focus: spec.focus ?? null, area,
      });
      console.log(`${name}: ${ras.w}x${ras.h}px, ${Object.keys(paths).length} muscles (${fresh.length} new), ${(JSON.stringify(view).length / 1024).toFixed(0)} KB + ${(img.png.length / 1024).toFixed(0)} KB png`);
    }
  }
  const drawn = new Set(out.flatMap((v) => Object.keys(v.area)));
  const drawable = new Set([...ownCache.values()].flatMap((o) => [...o.keys()]));
  const never = [...drawable].filter((k) => !drawn.has(k));
  console.log(`${scene.region}: ${drawable.size} drawable entries; never visible: ${never.join(", ") || "none"}\n`);
  return out;
}

// ───────────── decorative backgrounds ─────────────
// Plain shaded pictures for the home screen, not game maps: no outlines, nothing added to the index.
//   npx tsx scripts/assets/build-maps.ts --decor [name…]   (-> public/decor/*.png)
//   npx tsx scripts/assets/build-maps.ts --nerves   (-> public/3d/nv-*.json/.bin, see src/core/plexus3d.ts)
interface DecorSpec {
  name: string;
  cam: CamName;
  /** "za": bones are Z-Anatomy object names and `curves` (nerves) are drawn as tubes */
  source?: Source;
  /** Z-Anatomy curve base names (right side), drawn as tubes */
  curves?: Names;
  /** nerve tubes this many times their modelled thickness (default 1) */
  thicken?: number;
  /** colour picture: bones pale grey, nerves in this colour (default: greyscale) */
  tint?: [number, number, number];
  /** whole muscles drawn (ids from muscles.json) */
  muscles: string[];
  bones: Names;
  /** frame the picture on these bones */
  cropTo: Names;
  margin: number;
}
const UL_NERVES: Names = [
  "Roots of brachial plexus", /trunk of brachial plexus$/, /division of \w+ trunk of brachial plexus$/, "Posterior cord of brachial plexus",
  "Dorsal scapular nerve", "Long thoracic nerve", "Suprascapular nerve", "Subclavian nerve", "Lateral pectoral nerve", "Medial pectoral nerve",
  "Superior subscapular nerve", "Inferior subscapular nerve", "Thoracodorsal nerve", "Axillary nerve", "Muscular branches of axillary nerve",
  "Superior lateral brachial cutaneous nerve", "Inferior lateral brachial cutaneous nerve", "Musculocutaneous nerve", "Lateral antebrachial cutaneous nerve",
  "Medial brachial cutaneous nerve", "Medial antebrachial cutaneous nerve", /branch of medial antebrachial cutaneous nerve$/, "Posterior antebrachial cutaneous nerve",
  "Median nerve", "Anterior interosseous nerve of forearm", "Muscular branches of median nerve", "Palmar branch of median nerve",
  /palmar digital branches of median nerve$/, "(Communicating branch of median nerve with ulnar nerve)",
  "Ulnar nerve", "Muscular branches of ulnar nerve", "Dorsal branch of ulnar nerve", "Palmar branch of ulnar nerve", "Deep branch of ulnar nerve",
  "Superficial branch of ulnar nerve", /digital branches of ulnar nerve$/,
  "Radial nerve", "Muscular branches of radial nerve", "Deep branch of radial nerve", "Posterior interosseous nerve of forearm",
  "Superficial branch of radial nerve", "Dorsal digital branches of radial nerve",
];
const Z_UL_BONES: Names = [
  "Clavicle", "Scapula", "Humerus", "Radius", "Ulna", /^(Scaphoid|Lunate|Triquetrum|Pisiform|Trapezium|Trapezoid|Capitate|Hamate)/,
  /metacarpal bone$/, /phalanx of .*finger$/, /phalanx of thumb$/, /^Vertebra (C[4-7]|T[12])$/, /^(First|Second) rib$/,
];
const LL_NERVES: Names = [
  "Iliohypogastric nerve", "Ilio-inguinal nerve", "Genitofemoral nerve", /branch of genitofemoral nerve$/, "Lateral femoral cutaneous nerve",
  "Femoral nerve", "Anterior cutaneous branches of femoral nerve", "Saphenous nerve", /branch(es)? of saphenous nerve$/,
  "Obturator nerve", /branch of obturator nerve$/, "Superior gluteal nerve", "Nerve to piriformis muscle", "Nerve to quadratus femoris muscle",
  "Posterior femoral cutaneous nerve", /root of posterior femoral cutaneous nerve$/, "Pudendal nerve", "Sciatic nerve",
  "Tibial nerve", "Medial sural cutaneous nerve", "Sural nerve", "Medial plantar nerve", "Lateral plantar nerve", /plantar digital branches/,
  "Common fibular nerve", "Sural communicating branch of common fibular nerve", "Superficial fibular nerve", "Deep fibular nerve",
  "Muscular branches of deep fibular nerve", /dorsal digital branches of (deep|superficial) fibular nerve$/i,
  "Medial dorsal cutaneous nerve of foot", "Intermediate dorsal cutaneous nerve of foot",
];
const Z_LL_BONES: Names = [/^Vertebra L\d$/, "Sacrum", "Coccyx", "Hip bone", "Femur", "Patella", "Tibia", "Fibula", ...Z_FOOT];
const DECOR: DecorSpec[] = [
  {
    // the right brachial plexus and upper-limb nerves, from the front, with the limb's bones
    name: "brachial-plexus", cam: "anterior", margin: 20, source: "za",
    muscles: [], curves: UL_NERVES, bones: Z_UL_BONES, thicken: 2.5, tint: [47, 100, 176], cropTo: [/^Vertebra C[4-7]$/, "Clavicle", "Humerus", "Radius", "Ulna", /metacarpal bone$/, /phalanx of .*finger$/],
  },
  {
    // the right lumbosacral plexus and lower-limb nerves, from the front, with the limb's bones
    name: "lumbosacral-plexus", cam: "anterior", margin: 20, source: "za",
    muscles: [], curves: LL_NERVES, bones: Z_LL_BONES, thicken: 2.5, tint: [47, 100, 176],
    cropTo: [/^Vertebra L\d$/, "Hip bone", "Femur", "Tibia", "Fibula", ...Z_FOOT],
  },
  {
    // neck from the right with the whole skull; platysma left off so sternocleidomastoid shows
    name: "neck-side", cam: "lateral", margin: 18,
    muscles: [
      "sternocleidomastoid", "digastric", "stylohyoid", "mylohyoid", "sternohyoid", "omohyoid", "sternothyroid", "thyrohyoid",
      "anterior_scalene", "middle_scalene", "posterior_scalene", "longus_capitis",
      "trapezius", "splenius_capitis", "levator_scapulae",
    ],
    bones: [...SKULL, "mandible", ...CERVICAL, "hyoid bone", ...LARYNX, "clavicle", "manubrium", "scapula", /^(first|second) rib$/, "rib"],
    cropTo: [...SKULL, "mandible", ...CERVICAL, "right clavicle"],
  },
];
function buildDecor(spec: DecorSpec) {
  const scene: Scene = { region: "neck", prefix: "decor", sides: "right", views: [] };
  const src: Source = spec.source ?? "bp3d";
  const c = CAMERAS[spec.cam];
  const meshes: Mesh[] = [];
  const push = (label: number, els: string[]) => {
    for (const e of els) { const g = loadElement(e); meshes.push({ label, tris: g.tris, normals: g.normals }); }
  };
  push(0, boneElements(spec.bones, scene, src));
  if (spec.curves) {
    const all = [...zaCurves().keys()];
    const want = new Set(spec.curves.flatMap((n) => all.filter((k) => k.endsWith(".r") && (typeof n === "string" ? k === `${n}.r` : n.test(k.slice(0, -2))))));
    const unmatched = spec.curves.filter((n) => typeof n === "string" && !want.has(`${n}.r`));
    if (unmatched.length) console.warn(`${spec.name}: no curve for ${unmatched.join(", ")}`);
    console.log(`${spec.name}: ${want.size} nerve curves`);
    push(1, [...want].map((k) => `zac:${k}${spec.thicken ? `@${spec.thicken}` : ""}`));
  }
  const missing: string[] = [];
  spec.muscles.forEach((id, i) => {
    const m = bpMap.map[id];
    if (!m) return void missing.push(id);
    push(i + 1, sidedElements(m.concept, scene));
  });
  if (missing.length) console.warn(`${spec.name}: no BodyParts3D mesh for ${missing.join(", ")}`);
  const b = projBox(boneElements(spec.cropTo, scene, src), c);
  const M = spec.margin;
  const width = b.maxX - b.minX + 2 * M, height = b.maxY - b.minY + 2 * M;
  const ppm = Math.min(10, 2400 / Math.max(width, height));
  const ras = render(meshes, c, { minX: b.minX - M, maxY: b.maxY + M, width, height, ppm });
  absorbEnclosed(ras, 0);
  const tint = spec.tint;
  const img = tint
    ? rgbPng(ras, 2, (label, shade) => {
      if (label < 0) return [255, 255, 255];
      const lum = shade / 255;
      // bones: pale grey; nerves: the tint, lit parts lighter
      if (label === 0) { const g = 255 - (255 - shade) * 0.5; return [g, g, g * 0.98]; }
      return tint.map((c) => c + (255 - c) * lum * 0.45) as [number, number, number];
    })
    : grayPng(ras, 2);
  const dir = join(root, "public/decor");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${spec.name}.png`), img.png);
  console.log(`decor/${spec.name}.png: ${img.w}x${img.h}px, ${(img.png.length / 1024).toFixed(0)} KB`);
}
// 3D nerve views for the plexus games: each mapped Z-Anatomy nerve curve as a tube, plus the limb's bones
if (process.argv[2] === "--nerves") {
  const curves = zaCurves();
  const bones: Record<string, Names> = { brachial: Z_UL_BONES, lumbosacral: Z_LL_BONES };
  const scene: Scene = { region: "neck", prefix: "nv", sides: "right", views: [] };
  for (const [plexus, def] of Object.entries(PLEXUS_3D)) {
    const names = [...new Set(Object.values(def!.nerves).flat())];
    const missing = names.filter((n) => !curves.has(`${n}.r`));
    if (missing.length) throw new Error(`${plexus}: no Z-Anatomy curve for ${missing.join(", ")}`);
    exportModel(def!.model, "za", CAMERAS.anterior, [
      { id: "", els: boneElements(bones[plexus]!, scene, "za") },
      ...names.map((n) => ({ id: n, els: [`zac:${n}.r@2.5`], exact: true })),
    ]);
  }
  process.exit(0);
}

if (process.argv[2] === "--decor") {
  // optional names after --decor pick which pictures to build
  const pick = process.argv.slice(3);
  for (const spec of DECOR) if (!pick.length || pick.includes(spec.name)) buildDecor(spec);
  process.exit(0);
}

// ───────────── run ─────────────
const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const prev = existsSync(INDEX) ? (JSON.parse(readFileSync(INDEX, "utf8")) as { views: IndexView[] }).views : [];
const views: IndexView[] = [];
for (const scene of SCENES) {
  if (only.length && !only.includes(scene.region)) {
    views.push(...prev.filter((v) => v.region === scene.region));
    continue;
  }
  for (const f of readdirSync(OUT)) if (f.startsWith(`${scene.prefix}-`) || (scene.prefix === "ul" && f.startsWith("hand-"))) rmSync(join(OUT, f));
  if (existsSync(MODEL_DIR)) for (const f of readdirSync(MODEL_DIR)) if (f.startsWith(`${scene.prefix}-`)) rmSync(join(MODEL_DIR, f));
  views.push(...buildScene(scene));
}
const sha = readFileSync(join(CACHE, "SHA256SUMS"), "utf8").split("\n").find((l) => l.includes(SOURCE.file))?.split(/\s+/)[0];
const downloaded = existsSync(join(CACHE, "DOWNLOADED_AT")) ? readFileSync(join(CACHE, "DOWNLOADED_AT"), "utf8").trim() : null;
writeFileSync(
  INDEX,
  JSON.stringify(
    {
      source: { ...SOURCE, sha256: sha, downloaded },
      sources: {
        bp3d: { ...SOURCE, sha256: sha, downloaded },
        ...(views.some((v) => v.source === "za") ? { za: { ...ZA_SOURCE, ...zaProvenance() } } : {}),
      },
      changes:
        "Meshes selected per region (right side for limbs, both sides elsewhere), rendered in orthographic projection with optional cut-away planes, visible regions traced to SVG outlines, Lambert shading baked to grayscale PNG. Z-Anatomy meshes were read from its Blender file, scaled to millimetres, and only muscle and bone objects used.",
      views,
    },
    null,
    1,
  ) + "\n",
);
console.log(`${views.length} views written`);
