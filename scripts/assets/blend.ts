// Minimal read-only .blend reader: enough to pull mesh objects (world-space triangles) out of
// Z-Anatomy's Startup.blend without Blender. Nothing in the file is executed.
// Supports uncompressed 64-bit little-endian files (Blender 2.8 – 3.x layout: MVert or "position"
// attribute, MPoly + MLoop or poly offsets + ".corner_vert").
import { openSync, readSync, fstatSync } from "node:fs";

interface Field { type: string; name: string; offset: number; size: number; ptr: boolean; dims: number[] }
interface Struct { type: string; size: number; fields: Map<string, Field> }
export interface Block { code: string; size: number; ptr: bigint; sdna: number; count: number; pos: number }

export class Blend {
  readonly blocks: Block[] = [];
  /** old pointer -> blocks (a few pointers are reused in real files, so there can be several) */
  readonly byPtrAll = new Map<bigint, Block[]>();
  readonly structs: Struct[] = [];
  readonly structByType = new Map<string, Struct>();
  readonly version: string;
  private fd: number;

  constructor(path: string) {
    this.fd = openSync(path, "r");
    const head = this.read(0, 12);
    if (head.toString("latin1", 0, 7) !== "BLENDER") throw new Error("not a .blend (or compressed)");
    if (head[7] !== 0x2d || head[8] !== 0x76) throw new Error("only 64-bit little-endian .blend files are supported");
    this.version = head.toString("latin1", 9, 12);
    const total = fstatSync(this.fd).size;
    let pos = 12;
    let dna: Buffer | null = null;
    while (pos + 24 <= total) {
      const h = this.read(pos, 24);
      const code = h.toString("latin1", 0, 4).replace(/\0+$/, "");
      const b: Block = { code, size: h.readUInt32LE(4), ptr: h.readBigUInt64LE(8), sdna: h.readUInt32LE(16), count: h.readUInt32LE(20), pos: pos + 24 };
      if (code === "ENDB") break;
      if (code === "DNA1") dna = this.read(b.pos, b.size);
      this.blocks.push(b);
      if (b.ptr) this.byPtrAll.set(b.ptr, [...(this.byPtrAll.get(b.ptr) ?? []), b]);
      pos = b.pos + b.size;
    }
    if (!dna) throw new Error("no DNA1 block");
    this.parseDna(dna);
  }

  /**
   * Block an old pointer refers to. Pointers are occasionally reused, so prefer a block of the
   * expected struct type, then the first one written after `near` (data follows its owner).
   */
  deref(ptr: bigint, type?: string, near?: Block): Block | undefined {
    let c = this.byPtrAll.get(ptr);
    if (!c || !ptr) return undefined;
    if (c.length > 1 && type) { const t = c.filter((b) => this.structs[b.sdna]?.type === type); if (t.length) c = t; }
    if (c.length > 1 && near) c = [c.find((b) => b.pos > near.pos) ?? c[c.length - 1]!];
    return c[0];
  }

  read(pos: number, len: number): Buffer {
    const b = Buffer.alloc(len);
    readSync(this.fd, b, 0, len, pos);
    return b;
  }
  body(b: Block): Buffer {
    return this.read(b.pos, b.size);
  }

  private parseDna(d: Buffer) {
    let p = 0;
    const tag = (t: string) => {
      p = (p + 3) & ~3;
      if (d.toString("latin1", p, p + 4) !== t) throw new Error(`DNA: expected ${t}`);
      p += 4;
    };
    const cstrs = (n: number) => {
      const out: string[] = [];
      for (let i = 0; i < n; i++) { const e = d.indexOf(0, p); out.push(d.toString("latin1", p, e)); p = e + 1; }
      return out;
    };
    if (d.toString("latin1", 0, 4) !== "SDNA") throw new Error("DNA: no SDNA");
    p = 4;
    tag("NAME"); const names = cstrs(d.readUInt32LE((p += 4) - 4));
    tag("TYPE"); const types = cstrs(d.readUInt32LE((p += 4) - 4));
    tag("TLEN"); const tlen = types.map((_, i) => d.readUInt16LE(p + 2 * i)); p += 2 * types.length;
    tag("STRC");
    const n = d.readUInt32LE(p); p += 4;
    for (let s = 0; s < n; s++) {
      const type = types[d.readUInt16LE(p)]!; const nf = d.readUInt16LE(p + 2); p += 4;
      const fields = new Map<string, Field>();
      let off = 0;
      for (let f = 0; f < nf; f++) {
        const ft = types[d.readUInt16LE(p)]!; const raw = names[d.readUInt16LE(p + 2)]!; p += 4;
        const ptr = raw.startsWith("*") || raw.startsWith("(*");
        const dims = [...raw.matchAll(/\[(\d+)\]/g)].map((m) => +m[1]!);
        const count = dims.reduce((a, b) => a * b, 1);
        const size = (ptr ? 8 : tlen[types.indexOf(ft)]!) * count;
        const name = raw.replace(/^\(?\*+/, "").replace(/\)\(.*$/, "").replace(/\[.*$/, "");
        fields.set(name, { type: ft, name, offset: off, size, ptr, dims });
        off += size;
      }
      const st = { type, size: tlen[types.indexOf(type)]!, fields };
      this.structs.push(st);
      this.structByType.set(type, st);
    }
  }

  struct(type: string): Struct {
    const s = this.structByType.get(type);
    if (!s) throw new Error(`no struct ${type}`);
    return s;
  }
  field(type: string, path: string): Field & { abs: number } {
    let st = this.struct(type), abs = 0, f: Field | undefined;
    for (const part of path.split(".")) {
      f = st.fields.get(part);
      if (!f) throw new Error(`no field ${type}.${path}`);
      abs += f.offset;
      if (!f.ptr && this.structByType.has(f.type)) st = this.struct(f.type);
    }
    return { ...f!, abs };
  }
  has(type: string, path: string): boolean {
    try { this.field(type, path); return true; } catch { return false; }
  }
  blocksOf(code: string): Block[] {
    return this.blocks.filter((b) => b.code === code);
  }
  idName(buf: Buffer): string {
    const f = this.field("ID", "name");
    const s = buf.subarray(f.abs, f.abs + f.size);
    return s.toString("utf8", 2, s.indexOf(0) < 0 ? s.length : s.indexOf(0));
  }
}

export interface BlendMesh { positions: Float32Array; faces: number[][] }

/** Polygons and vertex positions of a Mesh datablock (local coordinates). */
export function readMesh(bl: Blend, meshPtr: bigint): BlendMesh {
  const mb = bl.deref(meshPtr, "Mesh");
  if (!mb) throw new Error("mesh pointer not found");
  const m = bl.body(mb);
  const i32 = (path: string) => m.readInt32LE(bl.field("Mesh", path).abs);
  const totvert = i32("totvert"), totpoly = i32("totpoly");

  const layers = (cd: string) => {
    const lp = m.readBigUInt64LE(bl.field("Mesh", `${cd}.layers`).abs);
    const n = m.readInt32LE(bl.field("Mesh", `${cd}.totlayer`).abs);
    const L = bl.struct("CustomDataLayer");
    const lb = bl.deref(lp, "CustomDataLayer", mb);
    if (!lb || !n) return [];
    const buf = bl.body(lb);
    const out: { type: number; name: string; ptr: bigint }[] = [];
    for (let i = 0; i < n; i++) {
      const o = i * L.size;
      const nameF = bl.field("CustomDataLayer", "name");
      const nb = buf.subarray(o + nameF.abs, o + nameF.abs + nameF.size);
      out.push({
        type: buf.readInt32LE(o + bl.field("CustomDataLayer", "type").abs),
        name: nb.toString("utf8", 0, nb.indexOf(0) < 0 ? nb.length : nb.indexOf(0)),
        ptr: buf.readBigUInt64LE(o + bl.field("CustomDataLayer", "data").abs),
      });
    }
    return out;
  };
  const data = (l: { ptr: bigint } | undefined, type: string) => (l ? bl.deref(l.ptr, type, mb) : undefined);

  // positions: legacy MVert (CD_MVERT = 0) or the "position" float3 attribute
  const vl = layers("vdata");
  let positions: Float32Array;
  const pl0 = vl.find((l) => l.name === "position");
  const posData = pl0 ? data(pl0, "vec3f") : data(vl.find((l) => l.type === 0), "MVert");
  if (!posData) throw new Error("no vertex positions");
  const vbuf = bl.body(posData);
  const nv = Math.min(totvert, posData.count);
  const stride = posData.size / posData.count;
  positions = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) positions[3 * i + k] = vbuf.readFloatLE(i * stride + 4 * k);

  // corners: MLoop (CD_MLOOP = 26, v at 0) or ".corner_vert" int attribute
  const ll = layers("ldata");
  const cv = ll.find((l) => l.name === ".corner_vert");
  const cornerData = cv ? data(cv, "int") : data(ll.find((l) => l.type === 26), "MLoop");
  if (!cornerData) throw new Error("no corners");
  const lbuf = bl.body(cornerData);
  const lstride = cornerData.size / cornerData.count;
  const corner = (i: number) => lbuf.readInt32LE(i * lstride);

  // polygons: MPoly (CD_MPOLY = 25: loopstart, totloop) or poly_offset_indices
  const faces: number[][] = [];
  const pl = layers("pdata");
  const polyData = data(pl.find((l) => l.type === 25), "MPoly");
  if (polyData) {
    const pbuf = bl.body(polyData);
    const ps = polyData.size / polyData.count;
    for (let i = 0; i < totpoly; i++) {
      const start = pbuf.readInt32LE(i * ps), n = pbuf.readInt32LE(i * ps + 4);
      faces.push(Array.from({ length: n }, (_, k) => corner(start + k)));
    }
  } else {
    const op = bl.deref(m.readBigUInt64LE(bl.field("Mesh", "poly_offset_indices").abs), "int", mb);
    if (!op) throw new Error("no polygons");
    const obuf = bl.body(op);
    for (let i = 0; i < totpoly; i++) {
      const a = obuf.readInt32LE(4 * i), b = obuf.readInt32LE(4 * i + 4);
      faces.push(Array.from({ length: b - a }, (_, k) => corner(a + k)));
    }
  }
  return { positions, faces };
}

export interface BlendObject { name: string; type: number; data: bigint; world: Float64Array; parent: bigint; ptr: bigint }

/** All objects with their saved world matrices (column-major 4x4, as Blender stores them). */
export function readObjects(bl: Blend): BlendObject[] {
  const mat = bl.has("Object", "object_to_world") ? "object_to_world" : "obmat";
  const fMat = bl.field("Object", mat), fType = bl.field("Object", "type"), fData = bl.field("Object", "data"), fPar = bl.field("Object", "parent");
  return bl.blocksOf("OB").map((b) => {
    const o = bl.body(b);
    const world = new Float64Array(16);
    for (let i = 0; i < 16; i++) world[i] = o.readFloatLE(fMat.abs + 4 * i);
    return { name: bl.idName(o), type: o.readInt16LE(fType.abs), data: o.readBigUInt64LE(fData.abs), world, parent: o.readBigUInt64LE(fPar.abs), ptr: b.ptr };
  });
}

/** World-space triangles of a mesh object (fans of its polygons; winding fixed for mirrored objects). */
export function worldTriangles(bl: Blend, ob: BlendObject): { positions: Float32Array; tris: Uint32Array } {
  const { positions: p, faces } = readMesh(bl, ob.data);
  const M = ob.world; // column-major
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
    for (let r = 0; r < 3; r++) out[i + r] = M[r]! * x + M[4 + r]! * y + M[8 + r]! * z + M[12 + r]!;
  }
  const det =
    M[0]! * (M[5]! * M[10]! - M[9]! * M[6]!) - M[4]! * (M[1]! * M[10]! - M[9]! * M[2]!) + M[8]! * (M[1]! * M[6]! - M[5]! * M[2]!);
  const t: number[] = [];
  for (const f of faces) for (let k = 1; k + 1 < f.length; k++) det < 0 ? t.push(f[0]!, f[k + 1]!, f[k]!) : t.push(f[0]!, f[k]!, f[k + 1]!);
  return { positions: out, tris: Uint32Array.from(t) };
}

/**
 * World-space tube mesh of a curve object (Z-Anatomy draws nerves and vessels as bevelled curves).
 * Each spline is sampled (Bézier segments evaluated; poly/NURBS control points used as a polyline),
 * then a ring of `sides` vertices sized by the bevel depth x point radius is swept along it.
 */
/** Thin nerves scaled up by `thicken` but no further than 3 mm; thicker ones keep their modelled size. */
const thickRadius = (r: number, thicken: number) => (thicken === 1 ? r : Math.max(r, Math.min(r * thicken, 0.003)));

export function curveTube(bl: Blend, ob: BlendObject, sides = 8, thicken = 1): { positions: Float32Array; tris: Uint32Array } {
  const cb = bl.deref(ob.data, "Curve");
  if (!cb) throw new Error(`curve data of ${ob.name} not found`);
  const c = bl.body(cb);
  const depth = Math.max(c.readFloatLE(bl.field("Curve", "ext2").abs), 1e-4);
  const resolu = Math.max(2, Math.min(12, c.readInt16LE(bl.field("Curve", "resolu").abs)));
  const N = bl.struct("Nurb");
  const fN = (p: string) => bl.field("Nurb", p).abs;
  const M = ob.world;
  const scale = Math.cbrt(Math.abs(
    M[0]! * (M[5]! * M[10]! - M[9]! * M[6]!) - M[4]! * (M[1]! * M[10]! - M[9]! * M[2]!) + M[8]! * (M[1]! * M[6]! - M[5]! * M[2]!),
  )) || 1;
  const world = (x: number, y: number, z: number): [number, number, number] =>
    [0, 1, 2].map((r) => M[r]! * x + M[4 + r]! * y + M[8 + r]! * z + M[12 + r]!) as [number, number, number];

  const pos: number[] = [];
  const tri: number[] = [];
  let ptr = c.readBigUInt64LE(bl.field("Curve", "nurb").abs);
  for (let guard = 0; ptr && guard < 10000; guard++) {
    const nb = bl.deref(ptr, "Nurb", cb);
    if (!nb) break;
    const n = bl.body(nb).subarray(0, N.size);
    const pnts = n.readInt16LE(fN("pntsu"));
    const cyclic = (n.readInt16LE(fN("flagu")) & 1) === 1;
    const pts: { p: [number, number, number]; r: number }[] = [];
    const bezPtr = n.readBigUInt64LE(fN("bezt")), bpPtr = n.readBigUInt64LE(fN("bp"));
    if (bezPtr) {
      const bb = bl.deref(bezPtr, "BezTriple", nb);
      if (bb) {
        const B = bl.body(bb);
        const at = (i: number, k: number) => [0, 1, 2].map((j) => B.readFloatLE(i * 72 + (k * 3 + j) * 4)) as [number, number, number];
        const rad = (i: number) => B.readFloatLE(i * 72 + 44);
        const segs = cyclic ? pnts : pnts - 1;
        for (let i = 0; i < segs; i++) {
          const j = (i + 1) % pnts;
          const p0 = at(i, 1), p1 = at(i, 2), p2 = at(j, 0), p3 = at(j, 1);
          for (let s = 0; s < resolu; s++) {
            const t = s / resolu, u = 1 - t;
            const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
            pts.push({ p: [0, 1, 2].map((k) => w[0]! * p0[k]! + w[1]! * p1[k]! + w[2]! * p2[k]! + w[3]! * p3[k]!) as [number, number, number], r: u * rad(i) + t * rad(j) });
          }
        }
        if (!cyclic && pnts) pts.push({ p: at(pnts - 1, 1), r: rad(pnts - 1) });
      }
    } else if (bpPtr) {
      const bb = bl.deref(bpPtr, "BPoint", nb);
      if (bb) {
        const B = bl.body(bb);
        for (let i = 0; i < pnts; i++) pts.push({ p: [0, 1, 2].map((k) => B.readFloatLE(i * 36 + 4 * k)) as [number, number, number], r: B.readFloatLE(i * 36 + 28) });
      }
    }
    // sweep a ring along the polyline (world space)
    const W = pts.map((q) => ({ p: world(...q.p), r: thickRadius(Math.max(q.r, 0.05) * depth * scale, thicken) }));
    if (W.length >= 2) {
      let prevN: [number, number, number] | null = null;
      const base = pos.length / 3;
      for (let i = 0; i < W.length; i++) {
        const a = W[Math.max(0, i - 1)]!.p, b = W[Math.min(W.length - 1, i + 1)]!.p;
        let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const tl = Math.hypot(t[0]!, t[1]!, t[2]!) || 1;
        t = t.map((x) => x / tl);
        // parallel-transport a normal so the rings don't twist
        let nn: number[] = prevN ?? (Math.abs(t[2]!) < 0.9 ? [0, 0, 1] : [1, 0, 0]);
        const d = nn[0]! * t[0]! + nn[1]! * t[1]! + nn[2]! * t[2]!;
        nn = nn.map((x, k) => x - d * t[k]!);
        const nl = Math.hypot(nn[0]!, nn[1]!, nn[2]!) || 1;
        nn = nn.map((x) => x / nl);
        prevN = nn as [number, number, number];
        const bnv = [t[1]! * nn[2]! - t[2]! * nn[1]!, t[2]! * nn[0]! - t[0]! * nn[2]!, t[0]! * nn[1]! - t[1]! * nn[0]!];
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2, cs = Math.cos(ang), sn = Math.sin(ang);
          for (let k = 0; k < 3; k++) pos.push(W[i]!.p[k]! + W[i]!.r * (cs * nn[k]! + sn * bnv[k]!));
        }
      }
      for (let i = 0; i + 1 < W.length; i++)
        for (let s = 0; s < sides; s++) {
          const a = base + i * sides + s, b = base + i * sides + ((s + 1) % sides), c2 = a + sides, d2 = b + sides;
          tri.push(a, c2, b, b, c2, d2);
        }
    }
    ptr = n.readBigUInt64LE(fN("next"));
  }
  return { positions: Float32Array.from(pos), tris: Uint32Array.from(tri) };
}
