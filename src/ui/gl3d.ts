// Small dependency-free WebGL renderer for the 3D muscle models: lit solid parts, see-through
// parts, and picking by rendering part ids to an off-screen buffer.
import type { Model, Vec3 } from "../core/model3d";

export interface PartStyle {
  color: [number, number, number];
  /** "solid" draws normally; "ghost" is see-through and can't be tapped; "hidden" isn't drawn */
  mode: "solid" | "ghost" | "hidden";
}

const VS = `
attribute vec3 aPos;
attribute vec3 aNrm;
uniform vec3 uMin;
uniform vec3 uScale;
uniform mat4 uMVP;
varying vec3 vN;
void main() {
  vec3 p = uMin + (aPos * 32767.0 + 32767.0) * uScale;
  vN = aNrm;
  gl_Position = uMVP * vec4(p, 1.0);
}`;
const FS = `
precision mediump float;
uniform vec4 uColor;
uniform vec3 uLight;
uniform float uFlat;
varying vec3 vN;
void main() {
  float d = abs(dot(normalize(vN), uLight));
  float l = mix(0.36 + 0.64 * d, 1.0, uFlat);
  gl_FragColor = vec4(uColor.rgb * l, uColor.a);
}`;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3, s = 1): Vec3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Rotate v about unit axis k by angle t (Rodrigues). */
function rot(v: Vec3, k: Vec3, t: number): Vec3 {
  const c = Math.cos(t), s = Math.sin(t), kv = cross(k, v), kd = dot(k, v) * (1 - c);
  return [v[0] * c + kv[0] * s + k[0] * kd, v[1] * c + kv[1] * s + k[1] * kd, v[2] * c + kv[2] * s + k[2] * kd];
}

interface GpuPart { id: string; pos: WebGLBuffer; nrm: WebGLBuffer; idx: WebGLBuffer; count: number; wide: boolean; center: Vec3 }

export class Viewer {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private loc: { aPos: number; aNrm: number; uMin: WebGLUniformLocation; uScale: WebGLUniformLocation; uMVP: WebGLUniformLocation; uColor: WebGLUniformLocation; uLight: WebGLUniformLocation; uFlat: WebGLUniformLocation };
  private parts: GpuPart[] = [];
  private model: Model | null = null;
  private fbo: { fb: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer; w: number; h: number } | null = null;
  styles = new Map<string, PartStyle>();
  // camera: orbit around `center`; basis vectors right/up/back (back points at the viewer)
  center: Vec3 = [0, 0, 0];
  dist = 500;
  right: Vec3 = [1, 0, 0];
  up: Vec3 = [0, 0, 1];
  back: Vec3 = [0, -1, 0];
  private axisUp: Vec3 = [0, 0, 1];
  private radius = 500;
  private frame = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = (canvas.getContext("webgl2", { antialias: true, alpha: false }) ?? canvas.getContext("webgl", { antialias: true, alpha: false })) as WebGLRenderingContext | null;
    if (!gl) throw new Error("WebGL is not available in this browser");
    if (!(gl instanceof WebGL2RenderingContext) && !gl.getExtension("OES_element_index_uint")) throw new Error("WebGL lacks 32-bit indices");
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader error");
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link error");
    this.prog = p;
    const u = (n: string) => gl.getUniformLocation(p, n)!;
    this.loc = { aPos: gl.getAttribLocation(p, "aPos"), aNrm: gl.getAttribLocation(p, "aNrm"), uMin: u("uMin"), uScale: u("uScale"), uMVP: u("uMVP"), uColor: u("uColor"), uLight: u("uLight"), uFlat: u("uFlat") };
  }

  setModel(model: Model) {
    const gl = this.gl;
    this.dispose();
    this.model = model;
    this.parts = model.parts.map((p) => {
      const buf = (target: number, data: ArrayBufferView) => { const b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
      return {
        id: p.id, count: p.idx.length, wide: p.idx instanceof Uint32Array,
        pos: buf(gl.ARRAY_BUFFER, p.pos), nrm: buf(gl.ARRAY_BUFFER, p.nrm), idx: buf(gl.ELEMENT_ARRAY_BUFFER, p.idx),
        center: [(p.lo[0] + p.hi[0]) / 2, (p.lo[1] + p.hi[1]) / 2, (p.lo[2] + p.hi[2]) / 2],
      };
    });
    this.radius = Math.hypot(...sub(model.hi, model.lo)) / 2;
  }

  /** Look from `toViewer` with `up` at the box `lo..hi` (or the whole model), filling ~70% of the view. */
  frameBox(toViewer: Vec3, up: Vec3, lo: Vec3, hi: Vec3) {
    this.back = norm(toViewer);
    this.up = norm(up);
    this.axisUp = this.up;
    this.right = cross(this.up, this.back);
    this.center = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
    const r = Math.max(Math.hypot(...sub(hi, lo)) / 2, this.radius * 0.18, 15);
    this.dist = (r * 1.25) / Math.tan(FOV / 2);
    this.draw();
  }

  /** Turntable orbit: horizontal drag turns about the body's up axis, vertical drag tilts. */
  orbit(dx: number, dy: number) {
    const a = -dx * 0.008, b = -dy * 0.008;
    for (const k of ["right", "up", "back"] as const) this[k] = rot(this[k], this.axisUp, a);
    this.up = rot(this.up, this.right, b);
    this.back = rot(this.back, this.right, b);
    this.draw();
  }
  pan(dx: number, dy: number) {
    const s = (2 * this.dist * Math.tan(FOV / 2)) / this.canvas.clientHeight;
    this.center = add(add(this.center, this.right, -dx * s), this.up, dy * s);
    this.draw();
  }
  zoom(f: number) {
    this.dist = Math.min(Math.max(this.dist * f, 20), this.radius * 12);
    this.draw();
  }

  private mvp(): Float32Array {
    const w = this.canvas.width, h = this.canvas.height;
    const eye = add(this.center, this.back, this.dist);
    const near = Math.max(this.dist - this.radius * 2.2, this.dist * 0.02), far = this.dist + this.radius * 2.2;
    const f = 1 / Math.tan(FOV / 2), asp = w / h;
    const r = this.right, u = this.up, b = this.back;
    // view (rows r,u,b; translation -eye), then perspective; column-major
    const V = [r[0], u[0], b[0], 0, r[1], u[1], b[1], 0, r[2], u[2], b[2], 0, -dot(r, eye), -dot(u, eye), -dot(b, eye), 1];
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    const M = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += P[k * 4 + rr]! * V[c * 4 + k]!;
      M[c * 4 + rr] = s;
    }
    return M;
  }

  private drawParts(pick: boolean) {
    const gl = this.gl, L = this.loc, m = this.model!;
    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(L.uMVP, false, this.mvp());
    gl.uniform3fv(L.uMin, m.meta.min);
    gl.uniform3fv(L.uScale, m.meta.scale);
    gl.uniform3fv(L.uLight, norm(add(add(this.back, this.up, 0.45), this.right, -0.3)));
    gl.uniform1f(L.uFlat, pick ? 1 : 0);
    gl.enableVertexAttribArray(L.aPos);
    gl.enableVertexAttribArray(L.aNrm);
    const one = (p: GpuPart, rgba: number[]) => {
      gl.uniform4fv(L.uColor, rgba);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.pos);
      gl.vertexAttribPointer(L.aPos, 3, gl.SHORT, true, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.nrm);
      gl.vertexAttribPointer(L.aNrm, 3, gl.BYTE, true, 4, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.idx);
      gl.drawElements(gl.TRIANGLES, p.count, p.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    };
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    this.parts.forEach((p, i) => {
      const st = this.styles.get(p.id);
      if (!st || st.mode !== "solid") return;
      one(p, pick ? [((i + 1) & 255) / 255, ((i + 1) >> 8) / 255, 0, 1] : [...st.color, 1]);
    });
    if (pick) return;
    // see-through parts last, far to near, without writing depth
    const eye = add(this.center, this.back, this.dist);
    const ghosts = this.parts.filter((p) => this.styles.get(p.id)?.mode === "ghost")
      .sort((a, b) => Math.hypot(...sub(b.center, eye)) - Math.hypot(...sub(a.center, eye)));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    for (const p of ghosts) one(p, [...this.styles.get(p.id)!.color, 0.16]);
    gl.depthMask(true);
  }

  /** Redraw on the next animation frame. */
  draw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const gl = this.gl, c = this.canvas;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.98, 0.976, 0.965, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (this.model) this.drawParts(false);
    });
  }

  /** Id of the solid part under a CSS-pixel point, or null. */
  pick(x: number, y: number): string | null {
    if (!this.model) return null;
    const gl = this.gl, w = this.canvas.width, h = this.canvas.height;
    if (!this.fbo || this.fbo.w !== w || this.fbo.h !== h) {
      if (this.fbo) { gl.deleteFramebuffer(this.fbo.fb); gl.deleteTexture(this.fbo.tex); gl.deleteRenderbuffer(this.fbo.depth); }
      const fb = gl.createFramebuffer()!, tex = gl.createTexture()!, depth = gl.createRenderbuffer()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      this.fbo = { fb, tex, depth, w, h };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.fb);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawParts(true);
    const px = new Uint8Array(4);
    const r = this.canvas.getBoundingClientRect();
    gl.readPixels(Math.round(((x - r.left) / r.width) * w), Math.round((1 - (y - r.top) / r.height) * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.draw();
    const i = px[0]! + (px[1]! << 8) - 1;
    return i >= 0 && i < this.parts.length ? this.parts[i]!.id : null;
  }

  dispose() {
    const gl = this.gl;
    for (const p of this.parts) { gl.deleteBuffer(p.pos); gl.deleteBuffer(p.nrm); gl.deleteBuffer(p.idx); }
    this.parts = [];
    this.model = null;
  }
}

const FOV = (30 * Math.PI) / 180;
