// Tiny dependency-free orthographic z-buffer rasterizer + pixel-region outline tracer.
// Used only at build time to turn BodyParts3D meshes into 2D clickable maps.
import { crc32, deflateSync } from "node:zlib";

export type Vec3 = [number, number, number];

export interface Mesh {
  /** layer index into the id table (>= 0) */
  label: number;
  /** flat xyz positions, 9 numbers per triangle */
  tris: Float32Array;
  /** flat xyz smooth normals, 9 numbers per triangle */
  normals: Float32Array;
}

export interface Camera {
  right: Vec3; // screen +x
  up: Vec3; // screen +y (drawn upwards)
  toViewer: Vec3; // points from the model towards the camera
}

export interface Frame {
  minX: number; // model units (mm), screen space
  maxY: number;
  width: number;
  height: number;
  ppm: number; // pixels per mm
}

export interface Raster {
  w: number;
  h: number;
  label: Int32Array; // -1 = background
  shade: Uint8Array; // 0..255 lighting
}

const dot = (a: Vec3, x: number, y: number, z: number) => a[0] * x + a[1] * y + a[2] * z;

/** Skip triangles lying entirely beyond `max` along `axis` (cut-away views). */
export interface Clip {
  axis: Vec3;
  max: number;
}

export function render(meshes: Mesh[], cam: Camera, frame: Frame, clip?: Clip): Raster {
  const w = Math.ceil(frame.width * frame.ppm);
  const h = Math.ceil(frame.height * frame.ppm);
  const depth = new Float32Array(w * h).fill(-Infinity);
  const label = new Int32Array(w * h).fill(-1);
  const shade = new Uint8Array(w * h).fill(255);
  // light from the viewer, slightly above-left
  let L: Vec3 = [-0.35, 0.45, 0.82];
  const ln = Math.hypot(...L);
  L = [L[0] / ln, L[1] / ln, L[2] / ln];

  const sx = new Float32Array(3), sy = new Float32Array(3), sz = new Float32Array(3);
  const nx = new Float32Array(3), ny = new Float32Array(3), nz = new Float32Array(3);
  for (const m of meshes) {
    const T = m.tris, N = m.normals;
    for (let t = 0; t < T.length; t += 9) {
      if (
        clip &&
        dot(clip.axis, T[t]!, T[t + 1]!, T[t + 2]!) > clip.max &&
        dot(clip.axis, T[t + 3]!, T[t + 4]!, T[t + 5]!) > clip.max &&
        dot(clip.axis, T[t + 6]!, T[t + 7]!, T[t + 8]!) > clip.max
      )
        continue;
      for (let k = 0; k < 3; k++) {
        const x = T[t + 3 * k]!, y = T[t + 3 * k + 1]!, z = T[t + 3 * k + 2]!;
        sx[k] = (dot(cam.right, x, y, z) - frame.minX) * frame.ppm;
        sy[k] = (frame.maxY - dot(cam.up, x, y, z)) * frame.ppm;
        sz[k] = dot(cam.toViewer, x, y, z);
        const a = N[t + 3 * k]!, b = N[t + 3 * k + 1]!, c = N[t + 3 * k + 2]!;
        nx[k] = dot(cam.right, a, b, c);
        ny[k] = dot(cam.up, a, b, c);
        nz[k] = dot(cam.toViewer, a, b, c);
      }
      const area = (sx[1]! - sx[0]!) * (sy[2]! - sy[0]!) - (sx[2]! - sx[0]!) * (sy[1]! - sy[0]!);
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(sx[0]!, sx[1]!, sx[2]!)));
      const x1 = Math.min(w - 1, Math.ceil(Math.max(sx[0]!, sx[1]!, sx[2]!)));
      const y0 = Math.max(0, Math.floor(Math.min(sy[0]!, sy[1]!, sy[2]!)));
      const y1 = Math.min(h - 1, Math.ceil(Math.max(sy[0]!, sy[1]!, sy[2]!)));
      for (let py = y0; py <= y1; py++) {
        const cy = py + 0.5;
        for (let px = x0; px <= x1; px++) {
          const cx = px + 0.5;
          const w0 = ((sx[1]! - cx) * (sy[2]! - cy) - (sx[2]! - cx) * (sy[1]! - cy)) / area;
          const w1 = ((sx[2]! - cx) * (sy[0]! - cy) - (sx[0]! - cx) * (sy[2]! - cy)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * sz[0]! + w1 * sz[1]! + w2 * sz[2]!;
          const i = py * w + px;
          if (z <= depth[i]!) continue;
          depth[i] = z;
          label[i] = m.label;
          let a = w0 * nx[0]! + w1 * nx[1]! + w2 * nx[2]!;
          let b = w0 * ny[0]! + w1 * ny[1]! + w2 * ny[2]!;
          let c = w0 * nz[0]! + w1 * nz[1]! + w2 * nz[2]!;
          const len = Math.hypot(a, b, c) || 1;
          a /= len; b /= len; c /= len;
          if (c < 0) { a = -a; b = -b; c = -c; } // meshes are not consistently wound
          const d = Math.max(0, a * L[0] + b * L[1] + c * L[2]);
          shade[i] = Math.round(255 * Math.min(1, 0.42 + 0.62 * d));
        }
      }
    }
  }
  return { w, h, label, shade };
}

/** Outline loops (pixel corners) of every connected region with the given label. */
export function traceLabel(r: Raster, lab: number): number[][] {
  const { w, h, label } = r;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && label[y * w + x] === lab;
  // directed crack edges, interior on the right (y down): key = start vertex
  const out = new Map<number, number[]>();
  const W1 = w + 1;
  const add = (ax: number, ay: number, bx: number, by: number) => {
    const k = ay * W1 + ax;
    const v = by * W1 + bx;
    const l = out.get(k);
    if (l) l.push(v);
    else out.set(k, [v]);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (label[y * w + x] !== lab) continue;
      if (!inside(x, y - 1)) add(x, y, x + 1, y);
      if (!inside(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!inside(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!inside(x - 1, y)) add(x, y + 1, x, y);
    }
  }
  const loops: number[][] = [];
  for (const [start] of out) {
    while (out.get(start)?.length) {
      const loop: number[] = [];
      let cur = start;
      let prev = -1;
      for (;;) {
        const nexts = out.get(cur);
        if (!nexts || nexts.length === 0) break;
        let pick = 0;
        if (nexts.length > 1 && prev >= 0) {
          // at a diagonal touch, turn right so touching regions stay separate loops
          const dx = (cur % W1) - (prev % W1), dy = Math.floor(cur / W1) - Math.floor(prev / W1);
          const rx = -dy, ry = dx; // right turn in y-down coordinates
          pick = Math.max(0, nexts.findIndex((n) => (n % W1) - (cur % W1) === rx && Math.floor(n / W1) - Math.floor(cur / W1) === ry));
        }
        const nxt = nexts.splice(pick, 1)[0]!;
        loop.push((cur % W1), Math.floor(cur / W1));
        prev = cur;
        cur = nxt;
        if (cur === start) break;
      }
      if (loop.length >= 6) loops.push(loop);
    }
  }
  return loops;
}

/** Signed area of a flat xy loop (pixels). */
export function loopArea(p: number[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    a += p[i]! * p[j + 1]! - p[j]! * p[i + 1]!;
  }
  return a / 2;
}

/** Douglas–Peucker on a closed loop. */
export function simplify(p: number[], eps: number): number[] {
  const n = p.length / 2;
  if (n < 4) return p;
  // split at the point farthest from point 0
  let far = 0, best = -1;
  for (let i = 1; i < n; i++) {
    const d = (p[2 * i]! - p[0]!) ** 2 + (p[2 * i + 1]! - p[1]!) ** 2;
    if (d > best) { best = d; far = i; }
  }
  const keep = new Uint8Array(n);
  keep[0] = keep[far] = 1;
  const stack: [number, number][] = [[0, far], [far, n]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const bi = b % n;
    const ax = p[2 * a]!, ay = p[2 * a + 1]!, bx = p[2 * bi]!, by = p[2 * bi + 1]!;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - p[2 * i + 1]!) - (ax - p[2 * i]!) * (by - ay)) / len;
      if (d > md) { md = d; mi = i; }
    }
    if (md > eps) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[2 * i]!, p[2 * i + 1]!);
  return out;
}

/** 8-bit grayscale PNG, box-downsampled by `factor`. */
export function grayPng(r: Raster, factor: number): { png: Buffer; w: number; h: number } {
  const w = Math.floor(r.w / factor), h = Math.floor(r.h / factor);
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let dy = 0; dy < factor; dy++)
        for (let dx = 0; dx < factor; dx++) s += r.shade[(y * factor + dy) * r.w + x * factor + dx]!;
      raw[y * (w + 1) + 1 + x] = Math.round(s / (factor * factor));
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { png, w, h };
}

/**
 * Muscle seen only through a hole in bone (e.g. prevertebral muscles through the nasal aperture,
 * with no soft tissue drawn) is misleading: any connected patch of muscle pixels that never touches
 * the open background around the figure is repainted as bone.
 */
export function absorbEnclosed(r: Raster, bone: number): number {
  const { w, h, label } = r;
  // background reachable from the picture's edge; empty holes inside bone don't count as open
  const outside = new Uint8Array(w * h);
  const q: number[] = [];
  for (let x = 0; x < w; x++) q.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) q.push(y * w, y * w + w - 1);
  while (q.length) {
    const i = q.pop()!;
    if (outside[i] || label[i]! >= 0) continue;
    outside[i] = 1;
    const x = i % w;
    if (x > 0) q.push(i - 1);
    if (x < w - 1) q.push(i + 1);
    if (i >= w) q.push(i - w);
    if (i < w * (h - 1)) q.push(i + w);
  }
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  let absorbed = 0;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || label[start]! < 0 || label[start] === bone) continue;
    const blob: number[] = [];
    let open = false;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      blob.push(i);
      const x = i % w, y = (i - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { open = true; continue; }
        const j = ny * w + nx;
        const l = label[j]!;
        if (l < 0) { if (outside[j]) open = true; }
        else if (l !== bone && !seen[j]) { seen[j] = 1; stack.push(j); }
      }
    }
    if (!open) {
      for (const i of blob) label[i] = bone;
      absorbed += blob.length;
    }
  }
  return absorbed;
}

/** RGB PNG, downsampled by `factor`; `color(label, shade)` gives each pixel's colour (label -1 = background). */
export function rgbPng(r: Raster, factor: number, color: (label: number, shade: number) => [number, number, number]): { png: Buffer; w: number; h: number } {
  const w = Math.floor(r.w / factor), h = Math.floor(r.h / factor);
  const raw = Buffer.alloc((3 * w + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (3 * w + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const acc = [0, 0, 0];
      for (let dy = 0; dy < factor; dy++)
        for (let dx = 0; dx < factor; dx++) {
          const i = (y * factor + dy) * r.w + x * factor + dx;
          const c = color(r.label[i]!, r.shade[i]!);
          for (let k = 0; k < 3; k++) acc[k]! += c[k]!;
        }
      for (let k = 0; k < 3; k++) raw[y * (3 * w + 1) + 1 + 3 * x + k] = Math.round(acc[k]! / (factor * factor));
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return { png, w, h };
}
