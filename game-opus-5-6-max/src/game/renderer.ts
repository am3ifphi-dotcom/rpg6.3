import * as S from './shaders';
import type { AtlasData, Spr } from './atlas';

export type V3 = [number, number, number];
export interface Env {
  amb: V3; key: V3; L: V3; fill: V3; fogC: V3; fog: number; rays: number; cloud: number; voidT: V3; void: 0 | 1 | 2;
  water: boolean; waterT: V3; mirror: number; skyS: number; sat: number; wind: number; bloom: number; th: number; lift: V3; gain: V3; vig: number;
}
export interface Post { flash: V3; flashA: number; fade: number; fadeC: V3; ca: number; zoom: number; dmg: number }
export interface SprOpt {
  sx?: number; sy?: number; rot?: number; shear?: number; lift?: number; flip?: boolean; mode?: number; flash?: V3; flashA?: number; tint?: V3; a?: number; em?: number; sun?: number; mat?: number; warp?: number; bias?: number; cx?: boolean;
}
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Tex = WebGLTexture;
const IST = 28, PST = 16, LST = 8, TST = 12, GST = 12;

export class Renderer {
  gl: WebGL2RenderingContext;
  W = 640; H = 360; scale = 2; ow = 0; oh = 0;
  private pr: Record<string, Prog> = {};
  private hdr = true;
  private tx: Record<string, Tex> = {};
  private fb: Record<string, WebGLFramebuffer> = {};
  private rb: Record<string, WebGLRenderbuffer> = {};
  private bl: { t: Tex; f: WebGLFramebuffer; w: number; h: number }[] = [];
  private bu: { t: Tex; f: WebGLFramebuffer; w: number; h: number }[] = [];
  private rip: { t: Tex; f: WebGLFramebuffer }[] = [];
  private ripI = 0; private rcx = 0; private rcy = 0;
  private vao: Record<string, WebGLVertexArrayObject> = {};
  private vb: Record<string, WebGLBuffer> = {};
  inst = new Float32Array(IST * 4000); nI = 0;
  part = new Float32Array(PST * 7000); nP = 0;
  lig = new Float32Array(LST * 300); nL = 0;
  tri = new Float32Array(TST * 9000); nT = 0;
  rib = new Float32Array(TST * 6000); nR = 0;
  occ: number[] = [];
  drops: number[] = [];
  push = new Float32Array(18);
  nGrass = 0; grassRows: Int32Array = new Int32Array(0); private mapW = 1; private mapH = 1;
  camX = 0; camY = 0;
  noWorld = false; pic: [number, number, number, number] = [1, 0, 0, 0]; picK: [number, number, number, number] = [220, 1, 0, 0]; picTex = 'title';

  constructor(public canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 is not supported');
    this.gl = gl; this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    const mk = (n: string, v: string, f: string) => { this.pr[n] = this.prog(n, v, f); };
    mk('world', S.VS_FULL, S.FS_WORLD); mk('spr', S.VS_SPRITE, S.FS_SPRITE); mk('sprS', S.VS_SPRITE, S.FS_SPR_SHADOW); mk('sprR', S.VS_SPRITE, S.FS_SPR_REFL); mk('grass', S.VS_GRASS, S.FS_GRASS); mk('light', S.VS_LIGHT, S.FS_LIGHT); mk('rip', S.VS_FULL, S.FS_RIPPLE); mk('comp', S.VS_FULL, S.FS_COMP); mk('part', S.VS_PART, S.FS_PART); mk('ribbon', S.VS_TRI, S.FS_RIBBON); mk('slash', S.VS_TRI, S.FS_SLASH); mk('bright', S.VS_FULL, S.FS_BRIGHT); mk('down', S.VS_FULL, S.FS_DOWN); mk('up', S.VS_FULL, S.FS_UP); mk('final', S.VS_FULL, S.FS_FINAL);
    const q = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const mkv = (n: string, stride: number, attrs: number, inst: boolean) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); const b = gl.createBuffer()!; if (inst) { gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); } gl.bindBuffer(gl.ARRAY_BUFFER, b); const o = inst ? 1 : 0; for (let i = 0; i < attrs; i++) { gl.enableVertexAttribArray(o + i); gl.vertexAttribPointer(o + i, 4, gl.FLOAT, false, stride * 4, i * 16); if (inst) gl.vertexAttribDivisor(o + i, 1); } this.vao[n] = v; this.vb[n] = b; };
    mkv('spr', IST, 7, true); mkv('part', PST, 4, true); mkv('light', LST, 2, true); mkv('grass', GST, 3, true); mkv('tri', TST, 3, false); mkv('rib', TST, 3, false); this.vao.none = gl.createVertexArray()!; gl.bindVertexArray(null);
    this.tx.noise = this.noise(); this.resize();
  }
  private prog(n: string, vs: string, fs: string): Prog {
    const gl = this.gl; const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(n + ': ' + gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram()!; gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(n + ' link: ' + gl.getProgramInfoLog(p));
    const u: Prog['u'] = {}; const c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < c; i++) { const a = gl.getActiveUniform(p, i)!; const k = a.name.replace('[0]', ''); u[k] = gl.getUniformLocation(p, a.name); } return { p, u };
  }
  private noise(): Tex {
    const N = 256, d = new Uint8Array(N * N * 4); let s = 1234567; const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    for (let ch = 0; ch < 4; ch++) { const acc = new Float32Array(N * N); let amp = 1, tot = 0; for (let g = ch === 3 ? 4 : 8; g <= 128; g *= 2) { const lat = new Float32Array(g * g).map(rnd); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * g, fy = y / N * g, ix = fx | 0, iy = fy | 0; let a = fx - ix, b = fy - iy; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i1 = (ix + 1) % g, j1 = (iy + 1) % g; acc[y * N + x] += amp * ((lat[iy * g + ix] * (1 - a) + lat[iy * g + i1] * a) * (1 - b) + (lat[j1 * g + ix] * (1 - a) + lat[j1 * g + i1] * a) * b); } tot += amp; amp *= .5; } let mn = 9, mx = -9; for (const v of acc) { mn = Math.min(mn, v); mx = Math.max(mx, v); } for (let i = 0; i < N * N; i++) d[i * 4 + ch] = (acc[i] - mn) / (mx - mn) * 255; }
    const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t;
  }
  private tex(w: number, h: number, int: number, fmt: number, type: number, lin = false): Tex { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, type, null); const f = lin ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  private fbo(tx: Tex[], depth?: WebGLRenderbuffer) { const gl = this.gl, f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); tx.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth); gl.drawBuffers(tx.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; }
  resize(): boolean {
    const gl = this.gl, dpr = Math.min(window.devicePixelRatio || 1, 3); const cw = Math.max(2, Math.round(this.canvas.clientWidth * dpr)), ch = Math.max(2, Math.round(this.canvas.clientHeight * dpr)); if (cw === this.ow && ch === this.oh) return false; this.ow = cw; this.oh = ch; this.canvas.width = cw; this.canvas.height = ch;
    this.scale = Math.max(1, Math.floor(Math.min(ch / 340, cw / 300) + .35)); while (cw / this.scale > 900) this.scale++; this.W = Math.ceil(cw / this.scale) + 2; this.H = Math.ceil(ch / this.scale) + 2; const W = this.W, H = this.H;
    for (const k of ['g0', 'g1', 'g2', 'sh', 'lt', 'rf', 'sc']) if (this.tx[k]) gl.deleteTexture(this.tx[k]); for (const k in this.fb) gl.deleteFramebuffer(this.fb[k]); for (const k in this.rb) gl.deleteRenderbuffer(this.rb[k]); for (const b of [...this.bl, ...this.bu, ...this.rip]) { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); }
    const R8: [number, number, number] = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], HF: [number, number, number] = this.hdr ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : R8; const dep = () => { const r = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); return r; };
    this.rb.d = dep(); this.rb.r = dep(); for (const k of ['g0', 'g1', 'g2', 'rf']) this.tx[k] = this.tex(W, H, ...R8); this.tx.sh = this.tex(W, H, gl.R8, gl.RED, gl.UNSIGNED_BYTE); this.tx.lt = this.tex(W, H, ...HF); this.tx.sc = this.tex(W, H, ...HF, true);
    this.fb.g = this.fbo([this.tx.g0, this.tx.g1, this.tx.g2], this.rb.d); this.fb.sh = this.fbo([this.tx.sh]); this.fb.rf = this.fbo([this.tx.rf], this.rb.r); this.fb.lt = this.fbo([this.tx.lt]); this.fb.sc = this.fbo([this.tx.sc], this.rb.d);
    this.bl = []; this.bu = []; let w = W, h = H; for (let i = 0; i < 5; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); const t = this.tex(w, h, ...HF, true); this.bl.push({ t, f: this.fbo([t]), w, h }); if (i < 4) { const u = this.tex(w, h, ...HF, true); this.bu.push({ t: u, f: this.fbo([u]), w, h }); } }
    this.rip = []; const rf: [number, number, number] = this.hdr ? [gl.RG16F, gl.RG, gl.HALF_FLOAT] : R8; for (let i = 0; i < 2; i++) { const t = this.tex(W >> 1, H >> 1, ...rf, true); this.rip.push({ t, f: this.fbo([t]) }); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return true;
  }
  setAtlas(a: AtlasData) { const gl = this.gl; const up = (d: Uint8Array | Uint8ClampedArray) => { const t = this.tex(a.w, a.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, a.w, a.h, gl.RGBA, gl.UNSIGNED_BYTE, d as Uint8Array); return t; }; this.tx.atlas = up(a.rgba); this.tx.atlasN = up(a.nrm); }
  setImage(name: string, img: ImageBitmap | HTMLImageElement, wrap: 'clamp' | 'repeat' | 'mirror' = 'clamp') { const gl = this.gl; if (this.tx[name]) gl.deleteTexture(this.tx[name]); const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); const w = wrap === 'clamp' ? gl.CLAMP_TO_EDGE : wrap === 'repeat' ? gl.REPEAT : gl.MIRRORED_REPEAT; for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); this.tx[name] = t; if (name === 'alb') { this.mapW = img.width; this.mapH = img.height; } }
  setGrass(data: Float32Array, rows: Int32Array) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.vb.grass); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); this.nGrass = data.length / GST; this.grassRows = rows; }
  begin(cx: number, cy: number) { this.camX = Math.floor(cx); this.camY = Math.floor(cy); this.nI = this.nP = this.nL = this.nT = this.nR = 0; this.occ.length = 0; this.drops.length = 0; this.push.fill(0); }
  sprite(s: Spr, x: number, y: number, z: number, o: SprOpt = {}) {
    const lift = o.lift || 0, sx = Math.round(x) - this.camX, sy = Math.round(y - z) - this.camY; const sc = Math.max(Math.abs(o.sx ?? 1), Math.abs(o.sy ?? 1)); const m = (Math.max(s.w, s.h) * sc) + lift + 40; if (sx < -m || sx > this.W + m || sy < -m * .7 || sy > this.H + m * 1.25) return -1; if (this.nI >= 4000) return -1;
    const a = this.inst; let i = this.nI * IST; a[i++] = sx; a[i++] = sy; a[i++] = z; a[i++] = Math.round(lift); a[i++] = s.w; a[i++] = s.h; a[i++] = o.cx ? s.w / 2 : s.ax; a[i++] = o.cx ? s.h / 2 : s.ay; a[i++] = s.x; a[i++] = s.y; a[i++] = o.mode || 0; a[i++] = o.bias || 0; a[i++] = o.rot || 0; a[i++] = (o.sx ?? 1) * (o.flip ? -1 : 1); a[i++] = o.sy ?? 1; a[i++] = o.shear || 0; const f = o.flash, t = o.tint; a[i++] = f ? f[0] : 1; a[i++] = f ? f[1] : 1; a[i++] = f ? f[2] : 1; a[i++] = o.flashA || 0; a[i++] = t ? t[0] : 1; a[i++] = t ? t[1] : 1; a[i++] = t ? t[2] : 1; a[i++] = o.a ?? 1; a[i++] = o.em || 0; a[i++] = o.sun ?? 1; a[i++] = o.mat || 0; a[i++] = o.warp || 0; return this.nI++;
  }
  light(x: number, y: number, z: number, r: number, c: V3, k = 1) { const sx = x - this.camX, sy = y - this.camY; if (sx < -r || sx > this.W + r || sy - z < -r - 40 || sy - z > this.H + r + 40 || this.nL >= 300) return; const i = this.nL++ * LST, a = this.lig; a[i] = sx; a[i + 1] = sy; a[i + 2] = z; a[i + 3] = r; a[i + 4] = c[0]; a[i + 5] = c[1]; a[i + 6] = c[2]; a[i + 7] = k; }
  // kinds: 0 square 1 glow 2 petal 3 ring 4 streak 5 star 6 puff 8 telegraph circle 9 telegraph line 10 rune circle 11 shock ring 12 disc glow 13 beam
  p(kind: number, x: number, y: number, z: number, size: number, c: V3, a = 1, add = 1, rot = 0, sy = size, aux = 0, aux2 = 1, D?: number) { if (this.nP >= 7000) return; const sx = x - this.camX, py = y - z - this.camY, m = Math.max(size, sy) * .75 + 4; if (sx < -m || sx > this.W + m || py < -m || py > this.H + m) return; const i = this.nP++ * PST, b = this.part; const sm = size < 9 && kind !== 4; b[i] = sm ? Math.floor(sx) + (size & 1 ? .5 : 0) : sx; b[i + 1] = sm ? Math.floor(py) + (sy & 1 ? .5 : 0) : py; b[i + 2] = D ?? z + 3; b[i + 3] = size; b[i + 4] = c[0]; b[i + 5] = c[1]; b[i + 6] = c[2]; b[i + 7] = a; b[i + 8] = kind; b[i + 9] = rot; b[i + 10] = add; b[i + 11] = aux2; b[i + 12] = sy; b[i + 13] = aux; b[i + 14] = aux2; }
  triV(rib: boolean, x: number, y: number, D: number, c: V3, a: number, u: number, v: number, w: number, s: number) { const b = rib ? this.rib : this.tri; const n = rib ? this.nR : this.nT; if ((n + 1) * TST > b.length) return; const i = n * TST; b[i] = x - this.camX; b[i + 1] = y - this.camY; b[i + 2] = D; b[i + 4] = c[0]; b[i + 5] = c[1]; b[i + 6] = c[2]; b[i + 7] = a; b[i + 8] = u; b[i + 9] = v; b[i + 10] = w; b[i + 11] = s; if (rib) this.nR++; else this.nT++; }
  drop(x: number, y: number, r: number, k: number) { if (this.drops.length < 56) this.drops.push(x, y, r, k); }
  private use(n: string) { const p = this.pr[n]; this.gl.useProgram(p.p); return p.u; }
  private bind(u: WebGLUniformLocation | null | undefined, unit: number, t: Tex | undefined) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t || this.tx.noise); if (u) gl.uniform1i(u, unit); }
  private full() { const gl = this.gl; gl.bindVertexArray(this.vao.none); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  private inst0(start: number, n: number, name: 'spr' | 'grass', st: number, at: number) { const gl = this.gl; gl.bindVertexArray(this.vao[name]); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb[name]); for (let i = 0; i < at; i++) gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, st * 4, start * st * 4 + i * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
  end(env: Env, time: number, sub: [number, number], post: Post) {
    const gl = this.gl, W = this.W, H = this.H, t = this.tx; let u: Prog['u'];
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vb.spr); gl.bufferData(gl.ARRAY_BUFFER, this.inst.subarray(0, this.nI * IST), gl.DYNAMIC_DRAW);
    gl.disable(gl.BLEND); gl.viewport(0, 0, W, H); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.g); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.ALWAYS);
    u = this.use('world'); this.bind(u.uAlb, 0, t.alb); this.bind(u.uNrm, 1, t.nrm); this.bind(u.uAux, 2, t.aux); gl.uniform2i(u.uCam, this.camX, this.camY); gl.uniform2i(u.uMap, this.noWorld ? 0 : this.mapW, this.noWorld ? 0 : this.mapH); this.full(); gl.depthFunc(gl.GEQUAL);
    if (this.nR) { u = this.use('ribbon'); gl.uniform2f(u.uRes, W, H); gl.bindVertexArray(this.vao.rib); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb.rib); gl.bufferData(gl.ARRAY_BUFFER, this.rib.subarray(0, this.nR * TST), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, this.nR); }
    const spr = (n: string, pass: number) => { u = this.use(n); this.bind(u.uAtlas, 0, t.atlas); this.bind(u.uAtlasN, 1, t.atlasN); gl.uniform2f(u.uRes, W, H); gl.uniform1i(u.uPass, pass); gl.uniform1f(u.uTime, time); };
    spr('spr', 0); gl.uniform1i(u!.uOcc, 0); if (this.nI) this.inst0(0, this.nI, 'spr', IST, 7);
    if (this.nGrass) { const r = this.grassRows, y0 = Math.max(0, Math.min(r.length - 1, ((this.camY - 10) / 16) | 0)), y1 = Math.max(0, Math.min(r.length - 1, ((this.camY + H + 190) / 16) | 0)); const a = r[y0], b = r[y1]; if (b > a) { u = this.use('grass'); this.bind(u.uAtlas, 0, t.atlas); this.bind(u.uNoise, 1, t.noise); this.bind(u.uAux, 2, t.aux); gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uCam, this.camX, this.camY); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uWind, env.wind); gl.uniform3fv(u.uPush, this.push); this.inst0(a, b - a, 'grass', GST, 3); } }
    if (this.occ.length) { spr('spr', 0); gl.uniform1i(u!.uOcc, 1); gl.depthFunc(gl.LESS); gl.depthMask(false); for (const i of this.occ) if (i >= 0) this.inst0(i, 1, 'spr', IST, 7); gl.depthMask(true); gl.depthFunc(gl.GEQUAL); }
    // sprite shadows
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.sh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (this.nI) { spr('sprS', 1); gl.uniform2f(u!.uK, -env.L[0] / env.L[2], -env.L[1] / env.L[2]); this.inst0(0, this.nI, 'spr', IST, 7); }
    // reflections
    if (env.water || env.mirror > 0) { gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.rf); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (this.nI) { spr('sprR', 2); const k = env.amb, q = env.key; gl.uniform3f(u!.uTint, k[0] + q[0] * .45, k[1] + q[1] * .45, k[2] + q[2] * .45); this.inst0(0, this.nI, 'spr', IST, 7); } gl.disable(gl.DEPTH_TEST); }
    // lights
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.lt); gl.clear(gl.COLOR_BUFFER_BIT); if (this.nL) { u = this.use('light'); this.bind(u.uG1, 0, t.g1); this.bind(u.uG2, 1, t.g2); gl.uniform2f(u.uRes, W, H); gl.bindVertexArray(this.vao.light); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb.light); gl.bufferData(gl.ARRAY_BUFFER, this.lig.subarray(0, this.nL * LST), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nL); } gl.disable(gl.BLEND);
    // water ripples (world-anchored wave sim)
    if (env.water) { const rw = W >> 1, rh = H >> 1; gl.viewport(0, 0, rw, rh); u = this.use('rip'); const cx = this.camX >> 1, cy = this.camY >> 1; const src = this.rip[this.ripI], dst = this.rip[this.ripI ^ 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); this.bind(u.uPrev, 0, src.t); gl.uniform2i(u.uShift, cx - this.rcx, cy - this.rcy); const d = this.drops, n = d.length / 4 | 0; const f = new Float32Array(56); for (let i = 0; i < n; i++) { f[i * 4] = (d[i * 4] - this.camX) / 2; f[i * 4 + 1] = (d[i * 4 + 1] - this.camY) / 2; f[i * 4 + 2] = d[i * 4 + 2] / 2; f[i * 4 + 3] = d[i * 4 + 3]; } gl.uniform4fv(u.uDrops, f); gl.uniform1i(u.uND, n); this.full(); this.ripI ^= 1; this.rcx = cx; this.rcy = cy; gl.viewport(0, 0, W, H); }
    // composite
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.sc); u = this.use('comp'); this.bind(u.uG0, 0, t.g0); this.bind(u.uG1, 1, t.g1); this.bind(u.uG2, 2, t.g2); this.bind(u.uShadow, 3, t.sh); this.bind(u.uLight, 4, t.lt); this.bind(u.uRefl, 5, t.rf); this.bind(u.uNoise, 6, t.noise); this.bind(u.uSky, 7, t.sky); this.bind(u.uCloud, 8, t.cloud); this.bind(u.uRip, 9, this.rip[this.ripI].t); this.bind(u.uTitle, 10, t[this.picTex]); gl.uniform4fv(u.uTt, this.pic); gl.uniform4fv(u.uTk, this.picK);
    gl.uniform3fv(u.uAmb, env.amb); gl.uniform3fv(u.uKey, env.key); gl.uniform3fv(u.uL, env.L); gl.uniform3fv(u.uFill, env.fill); gl.uniform3fv(u.uFogC, env.fogC); gl.uniform3fv(u.uVoidT, env.voidT); gl.uniform3fv(u.uWaterT, env.waterT); gl.uniform2f(u.uCam, this.camX, this.camY); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uFog, env.fog); gl.uniform1f(u.uRays, env.rays); gl.uniform1f(u.uCloudSh, env.cloud); gl.uniform1f(u.uSkyS, env.skyS); gl.uniform1f(u.uMirror, env.mirror); gl.uniform1f(u.uVoid, env.void); gl.uniform1f(u.uSat, env.sat); this.full();
    // forward fx
    gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (this.nP) { u = this.use('part'); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uTime, time); gl.bindVertexArray(this.vao.part); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb.part); gl.bufferData(gl.ARRAY_BUFFER, this.part.subarray(0, this.nP * PST), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nP); }
    if (this.nT) { u = this.use('slash'); this.bind(u.uNoise, 0, t.noise); gl.uniform2f(u.uRes, W, H); gl.bindVertexArray(this.vao.tri); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb.tri); gl.bufferData(gl.ARRAY_BUFFER, this.tri.subarray(0, this.nT * TST), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, this.nT); }
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true);
    // bloom
    let src = t.sc; this.bl.forEach((b, i) => { gl.viewport(0, 0, b.w, b.h); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); u = this.use(i ? 'down' : 'bright'); this.bind(u.uT, 0, src); if (!i) gl.uniform1f(u.uTh, env.th); this.full(); src = b.t; });
    for (let i = this.bu.length - 1; i >= 0; i--) { const b = this.bu[i]; gl.viewport(0, 0, b.w, b.h); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); u = this.use('up'); this.bind(u.uT, 0, src); this.bind(u.uB, 1, this.bl[i].t); gl.uniform1f(u.uMix, .85); this.full(); src = b.t; }
    // present
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.ow, this.oh); u = this.use('final'); this.bind(u.uS, 0, t.sc); this.bind(u.uBl, 1, src); gl.uniform2f(u.uOut, this.ow, this.oh); gl.uniform2f(u.uSub, sub[0], sub[1]); gl.uniform2f(u.uRes, W, H); gl.uniform1f(u.uScale, this.scale); gl.uniform1f(u.uBloom, env.bloom); gl.uniform1f(u.uCA, post.ca); gl.uniform1f(u.uFade, post.fade); gl.uniform3fv(u.uFadeC, post.fadeC); gl.uniform1f(u.uVig, env.vig); gl.uniform1f(u.uZoom, post.zoom); gl.uniform1f(u.uDmg, post.dmg); gl.uniform3fv(u.uFlash, post.flash); gl.uniform1f(u.uFlashA, post.flashA); gl.uniform3fv(u.uLift, env.lift); gl.uniform3fv(u.uGain, env.gain); gl.uniform1f(u.uTime, time); this.full();
  }
}
