// 背景美術の部品群 — 空、月、山稜、巨神の骨、星樹、浮島、星鯨、オーロラ……
import { W, H, GY, TAU, Pix, P, hex, ramp, bayer, fbm, noise2, rng, clamp, lerp, mixc, alpha, Paint } from './pix';

export interface Light { x: number; y: number; r: number; c: string }
export interface Star { x: number; y: number; ph: number; sp: number; c: string; big: boolean }
export const layerW = (rw: number, f: number) => Math.ceil(W + (rw - W) * f) + 2;

export function skyGrad(p: Pix, cs: number[], y0: number, y1: number) {
  for (let y = 0; y < p.h; y++) {
    const v = clamp((y - y0) / (y1 - y0), 0, 1);
    for (let x = 0; x < p.w; x++) p.d[y * p.w + x] = ramp(cs, v, x, y);
  }
}
export function mkStars(n: number, seed: number, maxY: number, w = W): Star[] {
  const r = rng(seed), cs = ['#ffffff', '#cfe8ff', '#ffe8c0', '#b8c8ff', '#9fb0f0'];
  return Array.from({ length: n }, () => ({ x: (r() * w) | 0, y: (Math.pow(r(), 1.5) * maxY) | 0, ph: r() * TAU, sp: 0.5 + r() * 1.5, c: cs[(r() * cs.length) | 0], big: r() < 0.08 }));
}
export function drawStars(ctx: CanvasRenderingContext2D, st: Star[], t: number, ox = 0, oy = 0) {
  for (const s of st) {
    const tw = Math.sin(t * 0.04 * s.sp + s.ph);
    if (tw < -0.8) continue;
    const x = s.x + ox, y = s.y + oy;
    ctx.fillStyle = tw < -0.35 ? '#6a70a8' : s.c;
    ctx.fillRect(x, y, 1, 1);
    if (s.big && tw > 0.1) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); if (tw > 0.85) { ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5); } }
  }
}
/** 天体と光輪 */
export function halo(p: Pix, cx: number, cy: number, r: number, core: number[], hc: number[], R: number) {
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d <= r) { if (core.length) p.px(x, y, ramp(core, (y - (cy - r)) / (2 * r), x, y)); }
    else if (d < R) { const t = (d - r) / (R - r); if (bayer(x, y) < Math.pow(1 - t, 1.7)) p.px(x, y, hc[Math.min(hc.length - 1, (t * hc.length) | 0)]); }
  }
}
/** 砕けた月 */
export function moon(sky: Pix, cx: number, cy: number, r: number, cs: number[], broken: boolean, seed = 4) {
  const m = new Pix(r * 4, r * 3), ox = r * 1.2, oy = r * 1.4, rd = rng(seed);
  const tex: Paint = (x, y) => {
    const dx = (x - ox) / r, dy = (y - oy) / r, cr = fbm(x * 0.1, y * 0.1, seed);
    const l = clamp(0.5 + (dx * 0.6 + dy * 0.5) * 0.75, 0, 1);
    return ramp(cs, clamp(l * 0.8 + (cr > 0.62 ? 0.22 : cr < 0.36 ? 0.14 : 0), 0, 1), x, y);
  };
  m.disc(ox, oy, r, tex);
  if (broken) {
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const dx = x - ox, dy = y - oy;
      const e = dx * 0.82 + dy * 0.57 - r * 0.42 - (fbm(y * 0.14 - x * 0.1, 2, seed + 3) - 0.5) * r * 0.7;
      if (e > 0) m.clr(x, y);
      else if (e > -1.5 && m.get(x, y)) m.px(x, y, cs[cs.length - 1]);
    }
    for (let i = 0; i < 9; i++) {
      const d = r * (0.75 + i * 0.16 + rd() * 0.1), a = 0.6 + (rd() - 0.5) * 0.9, fx = ox + Math.cos(a) * d, fy = oy + Math.sin(a) * d * 0.9, s = r * (0.2 - i * 0.015) * (0.6 + rd() * 0.7);
      const pts = [0, 1, 2, 3, 4].map((k) => { const an = (k / 5) * TAU + rd(), rr = s * (0.6 + rd() * 0.6); return [fx + Math.cos(an) * rr, fy + Math.sin(an) * rr]; });
      m.poly(pts, (x, y) => ramp(cs, clamp(0.35 + (x - fx + y - fy) / (s * 3) + fbm(x * 0.2, y * 0.2, seed) * 0.3, 0, 1), x, y));
    }
    for (let i = 0; i < 26; i++) { const d = r * (0.7 + rd() * 1.6), a = 0.6 + (rd() - 0.5) * 1.1; m.px(ox + Math.cos(a) * d, oy + Math.sin(a) * d * 0.9, cs[(rd() * 3) | 0]); }
  }
  sky.blit(m, Math.round(cx - ox), Math.round(cy - oy));
}

function ridged(x: number, s: number) {
  let a = 0.5, f = 1, sum = 0, n = 0;
  for (let i = 0; i < 5; i++) { const v = 1 - Math.abs(noise2(x * f, 1.3, s + i * 13) * 2 - 1); sum += a * v * v; n += a; a *= 0.5; f *= 2.1; }
  return sum / n;
}
export interface RidgeO { seed: number; base: number; amp: number; f: number; cs: number[]; sharp?: boolean; light?: number; fog?: number; fogY?: number; fogA?: number; snow?: number; snowY?: number; period?: boolean; step?: number; rimC?: number }
/** 山稜・丘・砂丘・雲海。斜面の向きで明暗を塗り分ける */
export function ridge(p: Pix, o: RidgeO): Float32Array {
  const w = p.w, hs = new Float32Array(w), lt = o.light ?? -1;
  for (let x = 0; x < w; x++) {
    let n: number;
    if (o.period) { const a = (x / w) * TAU, R = (w * o.f) / TAU; n = fbm(Math.cos(a) * R + 31, Math.sin(a) * R + 31, o.seed, 4); }
    else n = o.sharp ? ridged(x * o.f, o.seed) : fbm(x * o.f, 3.7, o.seed, 5);
    if (o.step) n = lerp(n, Math.round(n * o.step) / o.step, 0.85);
    hs[x] = o.base - n * o.amp;
  }
  const HH = (x: number) => hs[o.period ? ((x % w) + w) % w : clamp(x, 0, w - 1)];
  const fy = o.fogY ?? o.base - o.amp * 0.3, fa = o.fogA ?? 1;
  for (let x = 0; x < w; x++) {
    const h0 = Math.round(hs[x]);
    for (let y = Math.max(0, h0); y < p.h; y++) {
      const d = y - h0, xs = Math.round(x + d * 0.55 * lt);
      const sl = HH(xs + 2) - HH(xs - 2);
      const v = clamp(0.5 - sl * 0.2 * lt + d * 0.003, 0, 1);
      let c = ramp(o.cs, v, x, y);
      if (o.snow !== undefined && y < (o.snowY ?? 0) + noise2(x * 0.08, 7, o.seed) * 16 && d < 26) c = v < 0.45 ? o.snow : mixc(o.snow, o.cs[o.cs.length - 1], 0.4);
      if (o.fog !== undefined) { const ft = ((y - fy) / (p.h - fy)) * fa; if (ft > 0 && bayer(x, y) < ft) c = o.fog; }
      p.d[y * w + x] = c;
    }
    if (o.rimC && h0 >= 0 && h0 < p.h) { p.d[h0 * w + x] = o.rimC; }
  }
  return hs;
}

export function cloudPix(w: number, h: number, cs: number[], seed: number): Pix {
  const p = new Pix(w, h), r = rng(seed), n = 5 + ((w / 12) | 0);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), rad = (0.3 + 0.7 * Math.sin(u * Math.PI)) * h * 0.46 * (0.6 + r() * 0.6);
    p.disc(6 + u * (w - 12) + (r() - 0.5) * 6, h - 3 - rad * 0.8, rad, 1);
  }
  for (let x = 0; x < w; x++) {
    let top = -1;
    for (let y = 0; y < h; y++) {
      const i = y * w + x;
      if (!p.d[i]) continue;
      if (top < 0) top = y;
      if (y > h - 4) { p.d[i] = 0; continue; }
      p.d[i] = ramp(cs, clamp(((y - top) / (h - top)) * 1.1 + (fbm(x * 0.12, y * 0.12, seed) - 0.5) * 0.35, 0, 1), x, y);
    }
  }
  return p;
}

/** 巨神の肋骨 */
export function rib(p: Pix, bx: number, gy: number, hgt: number, dir: number, r0: number, cs: number[], tmax = 1, seed = 1, fogC?: number, fogY = 150) {
  const x0 = bx, y0 = gy, cx = bx - dir * hgt * 0.18, cy = gy - hgt * 1.3, x1 = bx + dir * hgt * 0.6, y1 = gy - hgt * 0.72;
  const q0x = lerp(x0, cx, tmax), q0y = lerp(y0, cy, tmax), q1x = lerp(cx, x1, tmax), q1y = lerp(cy, y1, tmax), ex = lerp(q0x, q1x, tmax), ey = lerp(q0y, q1y, tmax);
  p.curve(x0, y0, q0x, q0y, ex, ey, r0, tmax < 1 ? r0 * 0.6 : 1.2, (x, y) => {
    const n = fbm(x * 0.13, y * 0.05, seed);
    if (fogC !== undefined && y > fogY && bayer(x, y) < (y - fogY) / (gy - fogY)) return fogC;
    return ramp(cs, clamp(n * 1.1 - 0.1 + ((y - (gy - hgt)) / hgt) * 0.15, 0, 1), x, y);
  });
}

export function tree(p: Pix, x: number, gy: number, h: number, r: number, trunk: number[], leaf: number[], seed: number) {
  const rd = rng(seed), tr = Math.max(1.4, r * 0.16);
  p.limb(x, gy, x + (rd() - 0.5) * 4, gy - h + r * 0.4, tr, Math.max(1, r * 0.09), (px, py) => ramp(trunk, clamp((px - x + tr) / (tr * 2), 0, 1), px, py));
  p.limb(x, gy - h * 0.55, x - r * 0.5, gy - h * 0.8, tr * 0.5, 0.6, trunk[trunk.length - 1]);
  p.limb(x, gy - h * 0.5, x + r * 0.55, gy - h * 0.78, tr * 0.5, 0.6, trunk[1]);
  for (let i = 0; i < 8; i++) {
    const bx = x + (rd() - 0.5) * r * 1.6, by = gy - h + (rd() - 0.5) * r * 0.9, br = r * (0.42 + rd() * 0.36);
    p.disc(bx, by, br, (px, py) => ramp(leaf, clamp(0.5 + ((px - bx) * 0.45 + (py - by) * 0.95) / (br * 2) + (fbm(px * 0.3, py * 0.3, seed) - 0.5) * 0.55, 0, 1), px, py));
  }
}
export function pine(p: Pix, x: number, gy: number, h: number, w: number, cs: number[]) {
  const tiers = Math.max(3, Math.round(h / 9));
  p.rect(x - 1, gy - 4, 2, 4, cs[cs.length - 1]);
  for (let k = 0; k < tiers; k++) {
    const th = (h - 3) / tiers, ty = gy - h + k * th, tw = w * (0.3 + (0.7 * (k + 1)) / tiers);
    p.poly([[x, ty - 1], [x + tw / 2 + 0.5, ty + th + 2], [x - tw / 2 - 0.5, ty + th + 2]], (px, py) => (px < x - 1 ? cs[0] : ramp(cs.slice(1), 0.3 + (px - x) / tw, px, py)));
  }
}

/** 浮遊島 */
export function island(p: Pix, cx: number, ty: number, w: number, hgt: number, rock: number[], grass: number[], seed: number) {
  for (let dx = -w / 2; dx <= w / 2; dx++) {
    const u = dx / (w / 2), x = Math.round(cx + dx);
    const depth = hgt * Math.pow(1 - u * u, 0.6) * (0.5 + fbm(x * 0.08, 1, seed) * 1.0) + 2;
    const top = ty - Math.round(fbm(x * 0.05, 2, seed) * 5 * (1 - u * u));
    for (let y = top; y < top + depth; y++) {
      const d = y - top;
      p.px(x, y, d < 3 ? ramp(grass, d / 3, x, y) : ramp(rock, clamp((d / depth) * 0.75 + (fbm(x * 0.16, y * 0.07, seed) - 0.5) * 0.8, 0, 1), x, y));
    }
  }
}

/** 星樹 — 巨神の骸から天へ伸びる光の大樹 */
export function starTree(p: Pix, cx: number, by: number, hgt: number, sc: number, seed: number, fogC?: number, fogY = 0): number[][] {
  const r = rng(seed), bark = P('#f0ffff #a8f0f4 #60b0d8 #3c78b0 #284e88'), leaf = P('#ffffff #e0fffa #98f4e4 #50c8d0 #2c88b0');
  const bp: Paint = (x, y) => {
    if (fogC !== undefined && y > fogY && bayer(x, y) < (y - fogY) / (by - fogY)) return fogC;
    return ramp(bark, clamp(0.45 + (x - cx) / (44 * sc) + (fbm(x * 0.4, y * 0.035, seed) - 0.5) * 0.9, 0, 1), x, y);
  };
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.55; p.curve(cx + a * 8 * sc, by - 34 * sc, cx + a * 38 * sc, by - 22 * sc, cx + a * 74 * sc, by + 6, 7 * sc, 2 * sc, bp); }
  p.curve(cx, by, cx - 16 * sc, by - hgt * 0.5, cx + 6 * sc, by - hgt, 21 * sc, 9 * sc, bp);
  const tips: number[][] = [];
  const br = (x: number, y: number, ang: number, len: number, rad: number, d: number) => {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len * 0.8;
    p.curve(x, y, (x + x2) / 2 + (r() - 0.5) * len * 0.3, (y + y2) / 2 - len * 0.22, x2, y2, rad, Math.max(0.6, rad * 0.6), bp);
    if (d > 0) {
      br(x2, y2, ang - 0.42 - r() * 0.3, len * 0.72, rad * 0.62, d - 1);
      br(x2, y2, ang + 0.38 + r() * 0.3, len * 0.72, rad * 0.62, d - 1);
    } else tips.push([x2, y2]);
  };
  const ty = by - hgt;
  for (const a of [-2.85, -2.35, -1.9, -1.45, -1.0, -0.55, -0.2]) br(cx + 4 * sc, ty + 26 * sc + Math.abs(a + 1.57) * 22 * sc, a, 56 * sc * (0.8 + r() * 0.4), 7.5 * sc, 3);
  for (const [x, y] of tips) {
    const R = (11 + r() * 8) * sc;
    for (let k = 0; k < 6; k++) {
      const bx = x + (r() - 0.5) * R * 1.7, byy = y + (r() - 0.5) * R * 0.8, rr = R * (0.4 + r() * 0.4);
      p.disc(bx, byy, rr, (px, py) => ramp(leaf, clamp(0.36 + ((px - x) * 0.22 + (py - y)) / (R * 2.1) + (fbm(px * 0.22, py * 0.22, seed) - 0.5) * 0.8, 0, 1), px, py));
    }
  }
  return tips;
}

export function groundFill(p: Pix, top: number[], soil: number[], seed: number, tuft?: number[], stone?: number[]) {
  const w = p.w, r = rng(seed + 77);
  for (let x = 0; x < w; x++) {
    const g = 2 + Math.round(fbm(x * 0.08, 0, seed) * 4);
    for (let y = GY; y < H; y++) {
      const d = y - GY;
      p.d[y * w + x] = d < g
        ? ramp(top, clamp((d / g) * 0.85 + (fbm(x * 0.3, y * 0.3, seed + 1) - 0.5) * 0.5, 0, 1), x, y)
        : ramp(soil, clamp((d - g) / 44 + (fbm(x * 0.05, y * 0.22, seed + 2) - 0.5) * 0.55, 0, 1), x, y);
    }
    if (tuft && r() < 0.5) { const hh = 1 + ((r() * 3) | 0); for (let k = 1; k <= hh; k++) p.px(x, GY - k, tuft[(r() * tuft.length) | 0]); }
  }
  if (stone) for (let i = 0; i < w / 26; i++) {
    const sx = r() * w, sy = GY + 9 + r() * 34, rx = 2 + r() * 5, ry = 1.5 + r() * 2.5;
    p.ell(sx, sy, rx, ry, (x, y) => ramp(stone, clamp(0.3 + (y - sy) / (ry * 2) + (x - sx) / (rx * 4), 0, 1), x, y));
  }
}

/** 村の家。灯りのともる窓と煙突 */
export function house(p: Pix, x: number, gy: number, w: number, h: number, seed: number, lights: Light[], smokes: number[][]) {
  const r = rng(seed), wall = P('#fbe8c4 #e4c4a0 #b89480 #8a6c6c'), timber = hex('#573526'), roof = [P('#f08858 #c85a40 #8a3540 #522238'), P('#7a9ad0 #5070b0 #384a88 #262c5c'), P('#b0c070 #789048 #486a40 #2c4838')][(r() * 3) | 0];
  const top = gy - h, rh = Math.round(w * 0.44), gold = hex('#ffe890');
  const cxh = x + w * 0.72;
  p.rect(cxh, top - rh * 0.55 - 8, 6, 14, (px, py) => ramp(P('#c0a8a0 #8a7078 #5a4858'), (px - cxh) / 6 + ((py >> 1) % 2) * 0.15, px, py));
  smokes.push([cxh + 3, top - rh * 0.55 - 10]);
  p.rect(x, top, w, h, (px, py) => ramp(wall, clamp(((py - top) / h) * 0.55 + ((px - x) / w) * 0.35 + (fbm(px * 0.2, py * 0.2, seed) - 0.5) * 0.3, 0, 1), px, py));
  p.rect(x, top, 2, h, timber); p.rect(x + w - 2, top, 2, h, timber); p.rect(x, top + (h >> 1) - 2, w, 1, timber); p.rect(x + (w >> 1), top, 1, (h >> 1) - 2, timber);
  p.rect(x - 1, gy - 3, w + 2, 3, (px, py) => ramp(P('#b8a8a8 #887888 #5a4c64'), ((px >> 2) + py) % 2 ? 0.2 : 0.7, px, py));
  p.poly([[x - 6, top + 2], [x + w / 2, top - rh], [x + w + 6, top + 2]], (px, py) => ((py - top) % 4 === 0 ? roof[3] : ramp(roof, clamp(((px - x) / w) * 0.7 + (((px + ((py - top) >> 2) * 3) % 6) === 0 ? 0.3 : 0), 0, 1), px, py)));
  for (let i = -6; i <= w + 6; i++) p.px(x + i, top + 2, roof[3]);
  const dx = x + (r() < 0.5 ? 7 : w - 17);
  p.rect(dx, gy - 17, 10, 14, timber); p.rect(dx + 1, gy - 16, 8, 13, hex('#8a5234')); p.rect(dx + 5, gy - 16, 1, 13, hex('#6a3c28')); p.px(dx + 7, gy - 9, gold);
  const win = (wx: number, wy: number, s = 8) => {
    p.rect(wx, wy, s, s, timber); p.rect(wx + 1, wy + 1, s - 2, s - 2, (px, py) => ramp(P('#fffbd0 #ffe078 #ffb040'), (py - wy) / s, px, py));
    p.rect(wx + (s >> 1), wy + 1, 1, s - 2, timber); p.rect(wx + 1, wy + (s >> 1), s - 2, 1, timber);
    lights.push({ x: wx + s / 2, y: wy + s / 2, r: 16, c: '#ff9a40' });
  };
  win(dx > x + w / 2 ? x + 8 : x + w - 17, gy - 17);
  win(x + 8, top + 4, 7); if (w > 56) win(x + w - 16, top + 4, 7);
  p.disc(x + w / 2, top - rh * 0.45, 2.5, gold); lights.push({ x: x + w / 2, y: top - rh * 0.45, r: 9, c: '#ff9a40' });
}
export function lamp(p: Pix, x: number, gy: number, h: number, lights: Light[], col = '#ffb050') {
  const dk = hex('#2a2030');
  p.rect(x, gy - h, 1, h, dk); p.rect(x - 1, gy - 2, 3, 2, dk);
  p.rect(x - 2, gy - h - 5, 5, 5, dk); p.rect(x - 1, gy - h - 4, 3, 3, hex('#fff4b0')); p.rect(x - 3, gy - h - 6, 7, 1, dk);
  lights.push({ x: x + 0.5, y: gy - h - 3, r: 22, c: col });
}
export function pillar(p: Pix, x: number, gy: number, h: number, w: number, cs: number[], seed: number, moss?: number) {
  const r = rng(seed);
  for (let y = gy - h; y < gy; y++) {
    const jag = y - (gy - h) < 4 ? Math.round(r() * 3) : 0;
    for (let px = x + jag * (r() < 0.5 ? 1 : 0); px < x + w - jag; px++) p.px(px, y, ramp(cs, clamp(((px - x) / w) * 0.75 + ((px - x) % 3 === 0 ? 0.18 : 0) + (fbm(px * 0.3, y * 0.1, seed) - 0.5) * 0.4, 0, 1), px, y));
  }
  p.rect(x - 2, gy - 3, w + 4, 3, cs[2]); p.rect(x - 1, gy - 5, w + 2, 2, cs[1]);
  if (moss !== undefined) for (let px = x; px < x + w; px++) { const d = (r() * 5) | 0; for (let k = 0; k < d; k++) p.px(px, gy - h + 3 + k, moss); }
}
/** 森の巨木の幹 */
export function trunk(p: Pix, x: number, w: number, y0: number, y1: number, cs: number[], seed: number, fogC?: number, fogY = 140) {
  for (let y = y0; y < y1; y++) {
    const k = clamp((y - (y1 - 46)) / 46, 0, 1), k2 = clamp(1 - (y - y0) / 50, 0, 1);
    const hw = (w / 2) * (1 + k * k * 1.1 + k2 * k2 * 0.5), cx = x + (fbm(y * 0.012, 5, seed) - 0.5) * w * 0.7;
    for (let px = Math.round(cx - hw); px <= cx + hw; px++) {
      if (fogC !== undefined && y > fogY && bayer(px, y) < ((y - fogY) / (y1 - fogY)) * 0.9) { p.px(px, y, fogC); continue; }
      const u = (px - (cx - hw)) / (hw * 2);
      p.px(px, y, ramp(cs, clamp(1 - u * 0.9 - 0.05 + (fbm(px * 0.45, y * 0.03, seed) - 0.5) * 0.7 + (u < 0.12 ? 0.5 : 0), 0, 1), px, y));
    }
  }
}

/** 星鯨 */
export function whalePix(): Pix {
  const p = new Pix(170, 70), back = P('#5a78c8 #34489a #222e74 #161c52'), belly = P('#e8f8ff #b0d8f0 #7aa8d8 #4a70b0');
  const bp: Paint = (x, y) => {
    const by = 36 + Math.sin(x * 0.02) * 4;
    if (y > by) return (y - by) % 4 < 1 && x < 86 ? belly[3] : ramp(belly, clamp((y - by) / 16 + x / 400, 0, 1), x, y);
    if (((x * 7919 + y * 104729) % 97) === 0) return hex('#ffffff');
    return ramp(back, clamp((y - 12) / 26 + (fbm(x * 0.08, y * 0.08, 5) - 0.5) * 0.5, 0, 1), x, y);
  };
  p.poly([[52, 44], [80, 66], [64, 42]], back[2]);
  p.ell(50, 33, 46, 19, bp); p.limb(74, 33, 140, 28, 16.5, 3, bp);
  p.poly([[134, 28], [158, 10], [150, 27], [162, 44], [140, 31]], bp);
  p.poly([[44, 48], [70, 68], [58, 46]], (x, y) => ramp(back, 0.2 + (y - 46) / 40, x, y));
  for (let i = 0; i < 9; i++) p.px(30 + i * 9, 35 + Math.round(Math.sin(i) * 1.5), hex('#9ffcff'));
  p.rect(16, 34, 2, 2, hex('#ffffff')); p.px(16, 35, hex('#161c52'));
  p.rim(hex('#a8c8ff'), 0, -1);
  return p;
}
export function drawWhale(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, x: number, y: number, t: number) {
  x = Math.round(x);
  for (let sx = 0; sx < c.width; sx += 3) {
    const oy = Math.round(Math.sin(sx * 0.035 - t * 0.035) * (1.5 + sx * 0.035));
    ctx.drawImage(c, sx, 0, 3, c.height, x + sx, Math.round(y) + oy, 3, c.height);
  }
}
/** オーロラ */
export function drawAurora(ctx: CanvasRenderingContext2D, t: number, x0: number, x1: number, yb: number, oy = 0, cols = ['#60ffd0', '#50d8ff', '#9080ff']) {
  const oc = ctx.globalCompositeOperation, oa = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  for (let x = x0; x < x1; x += 2) {
    const y = yb + Math.sin(x * 0.021 + t * 0.008) * 16 + Math.sin(x * 0.053 - t * 0.013) * 7 + oy;
    const hh = 26 + Math.sin(x * 0.033 + t * 0.017) * 12 + Math.sin(x * 0.19 + t * 0.03) * 5;
    const inten = (0.55 + 0.45 * Math.sin(x * 0.045 - t * 0.011)) * clamp(Math.min(x - x0, x1 - x) / 40, 0, 1);
    if (inten < 0.08) continue;
    const seg = hh / 4;
    for (let k = 0; k < 4; k++) {
      ctx.globalAlpha = inten * [0.5, 0.34, 0.2, 0.09][k];
      ctx.fillStyle = cols[k === 0 ? 0 : k < 3 ? 1 : 2];
      ctx.fillRect(x, Math.round(y + k * seg), 2, Math.ceil(seg));
    }
    ctx.globalAlpha = inten * 0.5; ctx.fillStyle = '#e8fff8';
    ctx.fillRect(x, Math.round(y) - 1, 2, 1);
  }
  ctx.globalCompositeOperation = oc; ctx.globalAlpha = oa;
}
/** 滝 */
export function drawFall(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, t: number, w = 3) {
  for (let r = 0; r < len; r++) {
    const fade = r / len;
    for (let c = 0; c < w; c++) {
      const ph = (((r - t * 1.3 + c * 5) % 7) + 7) % 7;
      if (fade > 0.6 && bayer(x + c, r) < (fade - 0.6) * 2.5) continue;
      ctx.fillStyle = ph < 2 ? '#ffffff' : ph < 5 ? '#b8ecff' : '#78b8e8';
      ctx.fillRect(x + c, y + r, 1, 1);
    }
  }
}
/** 木漏れ日 */
export function beamSprite(w: number, len: number, col: string): HTMLCanvasElement {
  const p = new Pix(w + Math.ceil(len * 0.45) + 2, len), c = hex(col);
  for (let y = 0; y < len; y++) {
    const ox = (len - y) * 0.45, k = 1 - y / len;
    for (let x = 0; x < w; x++) {
      const e = Math.sin((x / w) * Math.PI);
      if (bayer(x + (ox | 0), y) < e * k * 0.75) p.px(x + ox, y, alpha(c, 90));
    }
  }
  return p.canvas();
}
