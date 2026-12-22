// 共通の定数・数学・ノイズ・ドット絵描画エンジン
export const TILE = 16;
export const TAU = Math.PI * 2;

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const rand = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const irand = (a: number, b: number) => Math.floor(rand(a, b + 1));
export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOut = (t: number) => {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export function angleDiff(a: number, b: number) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number, s = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function noise2(x: number, y: number, s = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, oct = 3, s = 0) {
  let amp = 0.5;
  let f = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += noise2(x * f, y * f, s + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

// ---------------- Colors (ABGR packed) ----------------
export function rgba(r: number, g: number, b: number, a = 255) {
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}
export function hex(h: string, a = 255) {
  const n = parseInt(h.slice(1), 16);
  return rgba((n >> 16) & 255, (n >> 8) & 255, n & 255, a);
}
export const ramp = (...cs: string[]) => cs.map((c) => hex(c));
export function mixColor(a: number, b: number, t: number) {
  const ar = a & 255, ag = (a >> 8) & 255, ab = (a >> 16) & 255, aa = a >>> 24;
  const br = b & 255, bg = (b >> 8) & 255, bb = (b >> 16) & 255, ba = b >>> 24;
  return rgba(lerp(ar, br, t) | 0, lerp(ag, bg, t) | 0, lerp(ab, bb, t) | 0, lerp(aa, ba, t) | 0);
}
export function scaleColor(c: number, f: number) {
  const r = Math.min(255, (c & 255) * f) | 0;
  const g = Math.min(255, ((c >> 8) & 255) * f) | 0;
  const b = Math.min(255, ((c >> 16) & 255) * f) | 0;
  return rgba(r, g, b, c >>> 24);
}

// ---------------- Canvas helpers ----------------
export function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w | 0);
  c.height = Math.max(1, h | 0);
  return c;
}
export function ctxOf(c: HTMLCanvasElement) {
  const x = c.getContext("2d")!;
  x.imageSmoothingEnabled = false;
  return x;
}

export function flipCanvas(src: HTMLCanvasElement) {
  const c = makeCanvas(src.width, src.height);
  const x = ctxOf(c);
  x.translate(src.width, 0);
  x.scale(-1, 1);
  x.drawImage(src, 0, 0);
  return c;
}

const tintCache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();
export function tint(src: HTMLCanvasElement, color: string) {
  let m = tintCache.get(src);
  if (!m) {
    m = new Map();
    tintCache.set(src, m);
  }
  let t = m.get(color);
  if (!t) {
    t = makeCanvas(src.width, src.height);
    const x = ctxOf(t);
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = color;
    x.fillRect(0, 0, t.width, t.height);
    m.set(color, t);
  }
  return t;
}

// ---------------- Pixel buffer ----------------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

export type Paint = number | number[];

export class Pix {
  w: number;
  h: number;
  d: Uint32Array;
  constructor(w: number, h: number) {
    this.w = w | 0;
    this.h = h | 0;
    this.d = new Uint32Array(this.w * this.h);
  }
  set(x: number, y: number, c: number) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = c;
  }
  get(x: number, y: number) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[y * this.w + x];
  }
  blend(x: number, y: number, c: number) {
    const a = (c >>> 24) / 255;
    const under = this.get(x, y);
    if (!(under >>> 24)) {
      this.set(x, y, c);
      return;
    }
    const m = mixColor(under, (c | 0xff000000) >>> 0, a);
    this.set(x, y, m);
  }
  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: number) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    }
  }
  /** 光源付きの球(ドット絵の陰影) */
  ball(cx: number, cy: number, rx: number, ry: number, rmp: number[], dither = 0.7, clipY = Infinity) {
    const n = rmp.length;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      if (y > clipY) break;
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const r2 = dx * dx + dy * dy;
        if (r2 > 1) continue;
        const nz = Math.sqrt(1 - r2);
        const v = (dx * -0.48 + dy * -0.66 + nz * 0.58) * 0.55 + 0.42;
        let idx = Math.floor(v * n + BAYER[(y & 3) * 4 + (x & 3)] * dither);
        idx = clamp(idx, 0, n - 1);
        this.set(x, y, rmp[idx]);
      }
    }
  }
  poly(pts: number[][], c: number) {
    this.scan(pts, (x, y) => this.set(x, y, c));
  }
  polyBlend(pts: number[][], c: number) {
    this.scan(pts, (x, y) => this.blend(x, y, c));
  }
  private scan(pts: number[][], f: (x: number, y: number) => void) {
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const yc = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.ceil(xs[i] - 0.5); x + 0.5 <= xs[i + 1]; x++) f(x, y);
      }
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number, th = 1) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) {
      const x = lerp(x0, x1, i / steps);
      const y = lerp(y0, y1, i / steps);
      if (th <= 1) this.set(x, y, c);
      else this.ellipse(x, y, th / 2, th / 2, c);
    }
  }
  /** 太さが変化する曲線(枝・手足・尾など) */
  curve(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, r0: number, r1: number, paint: Paint) {
    const len = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy);
    const steps = Math.max(2, Math.ceil(len / Math.max(1, Math.min(r0, r1) * 0.6 + 0.4)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = 1 - t;
      const x = a * a * x0 + 2 * a * t * cx + t * t * x1;
      const y = a * a * y0 + 2 * a * t * cy + t * t * y1;
      const r = Math.max(0.6, lerp(r0, r1, t));
      if (Array.isArray(paint)) this.ball(x, y, r, r, paint, 0.4);
      else this.ellipse(x, y, r, r, paint);
    }
  }
  taper(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, paint: Paint) {
    this.curve(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, r0, r1, paint);
  }
  outline(c: number) {
    const src = this.d.slice();
    const { w, h } = this;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (src[i] >>> 24) continue;
        if (
          (x > 0 && src[i - 1] >>> 24 > 200) ||
          (x < w - 1 && src[i + 1] >>> 24 > 200) ||
          (y > 0 && src[i - w] >>> 24 > 200) ||
          (y < h - 1 && src[i + w] >>> 24 > 200)
        )
          this.d[i] = c;
      }
    }
  }
  blit(src: Pix, ox: number, oy: number, flip = false) {
    for (let y = 0; y < src.h; y++) {
      for (let x = 0; x < src.w; x++) {
        const c = src.d[y * src.w + x];
        if (c >>> 24) this.set(ox + (flip ? src.w - 1 - x : x), oy + y, c);
      }
    }
  }
  /** 最近傍回転(ドット絵のまま回す) */
  rotated(angle: number) {
    const s = Math.ceil(Math.hypot(this.w, this.h)) + 2;
    const out = new Pix(s, s);
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const dx = x + 0.5 - s / 2;
        const dy = y + 0.5 - s / 2;
        const sx = dx * cos - dy * sin + this.w / 2;
        const sy = dx * sin + dy * cos + this.h / 2;
        const c = this.get(sx, sy);
        if (c >>> 24) out.d[y * s + x] = c;
      }
    }
    return out;
  }
  canvas() {
    const c = makeCanvas(this.w, this.h);
    const x = ctxOf(c);
    const img = x.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.d);
    x.putImageData(img, 0, 0);
    return c;
  }
}

export function fromStrings(rows: string[], pal: Record<string, number>) {
  const w = Math.max(...rows.map((r) => r.length));
  const p = new Pix(w, rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]];
      if (c !== undefined) p.set(x, y, c);
    }
  });
  return p;
}
