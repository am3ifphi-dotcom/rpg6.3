// ピクセル描画エンジン — すべてのドット絵はここを通して「一粒ずつ」打たれる
export const W = 480, H = 270, GY = 222, TAU = Math.PI * 2;
export type Paint = number | ((x: number, y: number) => number);
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const hc = new Map<string, number>();
export function hex(s: string): number {
  let v = hc.get(s);
  if (v === undefined) {
    const n = parseInt(s.slice(1), 16);
    v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
    hc.set(s, v);
  }
  return v;
}
export const P = (s: string) => s.trim().split(/\s+/).map(hex);
export const alpha = (c: number, a: number) => ((c & 0xffffff) | (a << 24)) >>> 0;
export function mixc(a: number, b: number, t: number) {
  const r = lerp(a & 255, b & 255, t), g = lerp((a >> 8) & 255, (b >> 8) & 255, t), bl = lerp((a >> 16) & 255, (b >> 16) & 255, t);
  return (0xff000000 | ((bl | 0) << 16) | ((g | 0) << 8) | (r | 0)) >>> 0;
}

const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => BAY[((y & 3) << 2) | (x & 3)];
/** ディザ付きカラーランプ: v=0..1 でパレットを選ぶ */
export function ramp(cs: number[], v: number, x: number, y: number) {
  const f = clamp(v, 0, 0.9999) * (cs.length - 1);
  return cs[Math.floor(f + bayer(x, y))];
}

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const h2 = (x: number, y: number, s: number) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 362437)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export function noise2(x: number, y: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h2(xi, yi, s), h2(xi + 1, yi, s), u), lerp(h2(xi, yi + 1, s), h2(xi + 1, yi + 1, s), u), v);
}
export function fbm(x: number, y: number, s = 0, oct = 4) {
  let a = 0.5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) { sum += a * noise2(x * f, y * f, s + i * 17); n += a; a *= 0.5; f *= 2; }
  return sum / n;
}

const MARK = 0x00000001;
export class Pix {
  d: Uint32Array;
  w: number; h: number;
  constructor(w: number, h: number) { this.w = w | 0; this.h = h | 0; this.d = new Uint32Array(this.w * this.h); }
  px(x: number, y: number, c: Paint) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const v = typeof c === 'number' ? c : c(x, y);
    if (v) this.d[y * this.w + x] = v;
  }
  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  clr(x: number, y: number) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[(y | 0) * this.w + (x | 0)] = 0; }
  rect(x: number, y: number, w: number, h: number, c: Paint) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.px(xx, yy, c);
  }
  disc(cx: number, cy: number, r: number, c: Paint) {
    const r2 = r * r;
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy <= r2) this.px(x, y, c);
      }
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: Paint) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.px(x, y, c);
      }
  }
  private fillMark(c: Paint, x0: number, y0: number, x1: number, y1: number) {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(this.w - 1, Math.ceil(x1)); y1 = Math.min(this.h - 1, Math.ceil(y1));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * this.w + x;
      if (this.d[i] === MARK) this.d[i] = typeof c === 'number' ? c : c(x, y);
    }
  }
  /** 太さが変化する線(手足・枝・骨) */
  limb(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: Paint) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5) + 1;
    for (let i = 0; i <= n; i++) { const t = i / n; this.disc(lerp(x0, x1, t), lerp(y0, y1, t), lerp(r0, r1, t), MARK); }
    const r = Math.max(r0, r1) + 1;
    this.fillMark(c, Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r);
  }
  /** 二次ベジェの太線 */
  curve(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, r0: number, r1: number, c: Paint) {
    const n = Math.ceil((Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)) * 1.5) + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      this.disc(u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1, lerp(r0, r1, t), MARK);
    }
    const r = Math.max(r0, r1) + 1;
    this.fillMark(c, Math.min(x0, cx, x1) - r, Math.min(y0, cy, y1) - r, Math.max(x0, cx, x1) + r, Math.max(y0, cy, y1) + r);
  }
  poly(pts: number[][], c: Paint) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const n = pts.length;
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yy = y + 0.5, xs: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x <= Math.round(xs[k + 1] - 0.5); x++) this.px(x, y, c);
    }
  }
  outline(c: number) {
    const s = this.d.slice(), w = this.w, h = this.h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (s[i]) continue;
      if ((x > 0 && s[i - 1]) || (x < w - 1 && s[i + 1]) || (y > 0 && s[i - w]) || (y < h - 1 && s[i + w])) this.d[i] = c;
    }
    return this;
  }
  /** 輪郭光: (dx,dy) 側が空いているピクセルを塗る */
  rim(c: Paint, dx: number, dy: number, only?: (x: number, y: number) => boolean) {
    const s = this.d.slice(), w = this.w, h = this.h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!s[y * w + x]) continue;
      const nx = x + dx, ny = y + dy;
      const empty = nx < 0 || ny < 0 || nx >= w || ny >= h ? false : !s[ny * w + nx];
      if (empty && (!only || only(x, y))) this.px(x, y, c);
    }
    return this;
  }
  blit(s: Pix, ox: number, oy: number) {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const v = s.d[y * s.w + x]; if (v) this.px(x + ox, y + oy, v); }
    return this;
  }
  rot() { // 90°回転(倒れた姿)
    const p = new Pix(this.h, this.w);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.d[x * p.w + (this.h - 1 - y)] = this.d[y * this.w + x];
    return p;
  }
  white(c = 0xffffffff) {
    const p = new Pix(this.w, this.h);
    for (let i = 0; i < this.d.length; i++) if (this.d[i]) p.d[i] = c;
    return p;
  }
  canvas(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.w; c.height = this.h;
    const g = c.getContext('2d')!, id = g.createImageData(this.w, this.h);
    new Uint32Array(id.data.buffer).set(this.d);
    g.putImageData(id, 0, 0);
    return c;
  }
}

// ---- 発光スプライト(加算合成用の段階的な光輪) ----
const glowCache = new Map<string, HTMLCanvasElement>();
export function glowSprite(col: string, r: number): HTMLCanvasElement {
  const key = col + r;
  let c = glowCache.get(key);
  if (!c) {
    const p = new Pix(r * 2 + 1, r * 2 + 1), base = hex(col);
    for (let y = 0; y <= r * 2; y++) for (let x = 0; x <= r * 2; x++) {
      const d = Math.hypot(x - r, y - r) / r;
      if (d > 1) continue;
      const v = (1 - d) * (1 - d);
      const a = Math.floor(v * 4 + bayer(x, y) * 0.9) / 4;
      if (a > 0) p.d[y * p.w + x] = alpha(base, Math.min(255, a * 150));
    }
    c = p.canvas();
    glowCache.set(key, c);
  }
  return c;
}
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, a = 1) {
  if (a <= 0.02) return;
  const s = glowSprite(col, r);
  const oc = ctx.globalCompositeOperation, oa = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(s, Math.round(x - r), Math.round(y - r));
  ctx.globalCompositeOperation = oc; ctx.globalAlpha = oa;
}

// ---- パーティクル ----
export interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; s: number; g: number; glow?: number; wob?: number; sx?: boolean }
export class Parts {
  list: Part[] = [];
  add(p: Partial<Part> & { x: number; y: number; c: string }) {
    if (this.list.length > 700) return;
    const life = p.life ?? 60;
    this.list.push({ vx: 0, vy: 0, s: 1, g: 0, ...p, life, max: life } as Part);
  }
  burst(x: number, y: number, n: number, cols: string[], sp = 2, life = 30, g = 0.05) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.9);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: cols[(Math.random() * cols.length) | 0], life: life * (0.5 + Math.random()), g, s: Math.random() < 0.3 ? 2 : 1 });
    }
  }
  update() {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.x += p.vx + (p.wob ? Math.sin((p.life + i * 7) * 0.07) * p.wob : 0); p.y += p.vy; p.vy += p.g;
      if (--p.life <= 0) { l[i] = l[l.length - 1]; l.pop(); }
    }
  }
  draw(ctx: CanvasRenderingContext2D, cam = 0, screenOnly?: boolean) {
    for (const p of this.list) {
      if (screenOnly !== undefined && !!p.sx !== screenOnly) continue;
      const x = Math.round(p.x - (p.sx ? 0 : cam)), y = Math.round(p.y);
      if (x < -8 || x > W + 8 || y < -8 || y > H + 8) continue;
      const k = p.life / p.max;
      const s = p.s > 1 && k < 0.35 ? 1 : p.s;
      if (k < 0.2 && (p.life & 1)) continue;
      ctx.fillStyle = p.c;
      ctx.fillRect(x, y, s, s);
      if (p.glow) glow(ctx, x, y, p.glow, p.c, 0.5 * Math.min(1, k * 2));
    }
  }
}
