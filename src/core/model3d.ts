// 3D models exported by scripts/assets/build-maps.ts (public/3d/<name>.json + .bin): one part per
// drawn muscle (id = muscles.json id) plus one bone part (id ""). Pure decoding, no WebGL here.
import type { Dataset } from "./data";

export type Vec3 = [number, number, number];
export interface PartMeta { id: string; verts: number; pos: number; nrm: number; idx: number; count: number; wide: boolean }
export interface ModelMeta { name: string; source: "bp3d" | "za"; min: Vec3; scale: Vec3; cam: { toViewer: Vec3; up: Vec3 }; parts: PartMeta[] }

export interface Part {
  id: string;
  /** int16 xyz, quantized: mm = min + (q + 32767) * scale */
  pos: Int16Array;
  /** int8 xyz + pad */
  nrm: Int8Array;
  idx: Uint16Array | Uint32Array;
  /** bounding box in mm */
  lo: Vec3;
  hi: Vec3;
}
export interface Model { meta: ModelMeta; parts: Part[]; lo: Vec3; hi: Vec3 }

export function decodeModel(meta: ModelMeta, buf: ArrayBuffer): Model {
  const gLo: Vec3 = [Infinity, Infinity, Infinity], gHi: Vec3 = [-Infinity, -Infinity, -Infinity];
  const parts = meta.parts.map((p) => {
    const pos = new Int16Array(buf, p.pos, p.verts * 3);
    const nrm = new Int8Array(buf, p.nrm, p.verts * 4);
    const idx = p.wide ? new Uint32Array(buf, p.idx, p.count) : new Uint16Array(buf, p.idx, p.count);
    const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pos.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const v = meta.min[k]! + (pos[i + k]! + 32767) * meta.scale[k]!;
        if (v < lo[k]!) lo[k] = v;
        if (v > hi[k]!) hi[k] = v;
      }
    for (let k = 0; k < 3; k++) { gLo[k] = Math.min(gLo[k]!, lo[k]!); gHi[k] = Math.max(gHi[k]!, hi[k]!); }
    return { id: p.id, pos, nrm, idx, lo, hi };
  });
  return { meta, parts, lo: gLo, hi: gHi };
}

/** Part ids that draw an entry: the entry itself or any of its descendants (biceps -> its heads). */
export function partIdsFor(ds: Dataset, id: string, partIds: Iterable<string>): string[] {
  const out: string[] = [];
  for (const p of partIds) {
    for (let m = ds.byId.get(p); m; m = m.parent ? ds.byId.get(m.parent) : undefined)
      if (m.id === id) { out.push(p); break; }
  }
  return out;
}

/** Bounding box of some parts (or null if none). */
export function boxOf(model: Model, ids: ReadonlySet<string>): { lo: Vec3; hi: Vec3 } | null {
  const sel = model.parts.filter((p) => ids.has(p.id));
  if (!sel.length) return null;
  const lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const p of sel) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, p.lo[k]!); hi[k] = Math.max(hi[k]!, p.hi[k]!); }
  return { lo, hi };
}
