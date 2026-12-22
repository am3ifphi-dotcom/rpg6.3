// 景観オブジェクト・巨大建造物のドット絵
import { Pix, hex, ramp, mulberry32, TAU, clamp, noise2, hash2 } from "../core";

export interface Spr {
  c: HTMLCanvasElement;
  ax: number;
  ay: number;
}
const spr = (p: Pix, ax = p.w / 2, ay = p.h): Spr => ({ c: p.canvas(), ax: Math.round(ax), ay: Math.round(ay) });

const BARK = ramp("#24140e", "#3a2216", "#573420", "#74482a", "#93603a");
const STONE = ramp("#2a2838", "#444256", "#615e76", "#858298", "#aca8bc");
const MOSSSTONE = ramp("#1e2c28", "#34453c", "#506054", "#74826e", "#9aa890");
const MOSS = ramp("#12341c", "#1e5228", "#307032", "#4a9240", "#74b854");
const GOLD = ramp("#6a4412", "#a06c1c", "#d8a030", "#f8cc50", "#fff0a0");
const O = hex("#140c1e");

type Rng = () => number;

/** 葉の塊:ギザギザの輪郭とまだらな陰影 */
function clump(p: Pix, cx: number, cy: number, r: number, rm: number[], seed: number) {
  const n = rm.length;
  for (let y = Math.floor(cy - r - 3); y <= Math.ceil(cy + r + 2); y++) {
    for (let x = Math.floor(cx - r - 3); x <= Math.ceil(cx + r + 3); x++) {
      const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / 0.86;
      const d = Math.hypot(dx, dy);
      if (d > r * 1.3) continue;
      const a = Math.atan2(dy, dx);
      const edge = r * (0.74 + 0.42 * noise2(a * 3.6 + seed, seed * 0.37, 7) + (hash2(x, y, seed) - 0.5) * 0.18);
      if (d > edge) continue;
      const v = (-dx / r) * 0.34 + (-dy / r) * 0.62 + (noise2(x / 2.6, y / 2.6, seed) - 0.5) * 1.15;
      p.set(x, y, rm[clamp(Math.floor((v * 0.55 + 0.46) * n), 0, n - 1)]);
    }
  }
}

function leaves(p: Pix, x: number, y: number, r: number, rm: number[], rng: Rng, amount: number) {
  const n = Math.floor(r * amount);
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * r * 0.92;
    const px = Math.round(x + Math.cos(a) * d);
    const py = Math.round(y + Math.sin(a) * d * 0.82);
    if (!p.get(px, py)) continue;
    const lit = Math.cos(a) * -0.45 + Math.sin(a) * -0.89 > 0.25;
    const c = lit ? rm[rm.length - 1] : rm[0];
    p.set(px, py, c);
    p.set(px + 1, py, lit ? rm[rm.length - 2] : c);
    if (lit && rng() < 0.5) p.set(px - 1, py + 1, rm[rm.length - 2]);
    if (!lit && rng() < 0.4) p.set(px, py + 1, c);
  }
}

function foliage(p: Pix, blobs: number[][], rm: number[], rng: Rng, sparkle?: number) {
  blobs.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of blobs) {
    clump(p, x, y + 1.5, r, [rm[0], rm[0], rm[1]], Math.floor(rng() * 999));
    clump(p, x, y, r * 0.94, rm, Math.floor(rng() * 999));
    for (let k = 0; k < 3; k++) {
      clump(p, x + (rng() - 0.62) * r, y + (rng() - 0.72) * r, r * (0.34 + rng() * 0.16), rm.slice(1), Math.floor(rng() * 999));
    }
    leaves(p, x, y, r, rm, rng, 1.6);
  }
  if (sparkle !== undefined) {
    for (let i = 0; i < blobs.length * 2; i++) {
      const [x, y, r] = blobs[Math.floor(rng() * blobs.length)];
      const px = x + (rng() - 0.5) * r * 1.4;
      const py = y + (rng() - 0.6) * r;
      if (p.get(px, py)) p.set(px, py, sparkle);
    }
  }
}

function oak(seed: number, rm: number[], line: number) {
  const rng = mulberry32(seed);
  const p = new Pix(56, 70);
  p.taper(28, 66, 28, 42, 5, 3.5, BARK);
  p.taper(27, 64, 18, 68, 2.6, 1, BARK);
  p.taper(29, 64, 39, 68, 2.6, 1, BARK);
  p.taper(28, 48, 17, 34, 2.6, 1.5, BARK);
  p.taper(28, 47, 40, 32, 2.6, 1.5, BARK);
  p.line(27, 46, 27, 62, BARK[0]);
  const blobs = [[28, 16, 14], [15, 27, 11], [41, 26, 11], [21, 35, 9], [36, 36, 10], [28, 27, 13]].map(([x, y, r]) => [
    x + rng() * 4 - 2,
    y + rng() * 4 - 2,
    r + rng() * 2 - 1,
  ]);
  foliage(p, blobs, rm, rng);
  p.outline(line);
  return spr(p, 28, 66);
}

function pine(seed: number, snow: boolean) {
  const rng = mulberry32(seed);
  const p = new Pix(42, 74);
  p.taper(21, 70, 21, 58, 3, 2.5, BARK);
  const g = snow ? ramp("#12283a", "#1c3c4c", "#2a5460", "#3c6e74") : ramp("#0e2a20", "#163e2c", "#225638", "#327044");
  const wobble = rng() * 2;
  for (let i = 4; i >= 0; i--) {
    const top = 2 + i * 11;
    const bot = top + 21 + wobble;
    const hw = 8 + i * 2.8;
    p.poly([[21, top], [21 + hw, bot], [21 + hw * 0.55, bot - 3], [21 + hw * 0.2, bot + 1], [21 - hw * 0.3, bot - 2], [21 - hw * 0.7, bot + 1], [21 - hw, bot]], g[1]);
    p.poly([[21, top], [21 - hw, bot], [21 - hw * 0.4, bot - 3], [21 - 1, bot - 8]], g[2]);
    p.poly([[21, top], [21 + hw, bot], [21 + hw * 0.5, bot - 4]], g[0]);
    for (let k = 0; k < 8 + i * 2; k++) {
      const x = 21 + (rng() - 0.6) * hw * 1.4;
      const y = top + 6 + rng() * 12;
      if (p.get(x, y)) p.set(x, y, g[3]);
    }
    if (snow) {
      p.line(21, top, 21 - hw + 3, bot - 4, hex("#eef6ff"), 2.4);
      p.line(21, top, 21 + hw * 0.55, bot - 8, hex("#b8cce8"), 1.8);
      p.ellipse(21 - hw + 4, bot - 2, 3, 1.4, hex("#dceaff"));
    }
  }
  if (snow) p.ellipse(21, 3, 2, 2, hex("#ffffff"));
  p.outline(snow ? hex("#0c1830") : hex("#061810"));
  return spr(p, 21, 70);
}

function giantTree(seed: number) {
  const rng = mulberry32(seed);
  const p = new Pix(96, 124);
  const bark = ramp("#10161a", "#1e2a2a", "#2e3e38", "#43544a", "#5e7060");
  p.taper(48, 112, 48, 60, 11, 8, bark);
  p.taper(44, 108, 26, 120, 6, 2, bark);
  p.taper(52, 108, 72, 120, 6, 2, bark);
  p.taper(47, 112, 42, 122, 4, 2, bark);
  p.taper(48, 66, 24, 44, 6, 3, bark);
  p.taper(48, 62, 74, 40, 6, 3, bark);
  for (let i = 0; i < 6; i++) p.line(42 + rng() * 12, 64 + rng() * 20, 42 + rng() * 12, 90 + rng() * 20, bark[0]);
  p.ellipse(44, 96, 5, 7, bark[0]);
  p.ellipse(44, 97, 3, 5, hex("#0a0e10"));
  p.set(43, 96, hex("#7ffce0"));
  p.set(46, 96, hex("#7ffce0"));
  const blobs: number[][] = [[48, 24, 22], [24, 36, 18], [72, 34, 18], [36, 46, 16], [62, 48, 16], [48, 40, 20], [16, 48, 12], [80, 48, 12]];
  foliage(p, blobs.map(([x, y, r]) => [x + rng() * 4 - 2, y + rng() * 4 - 2, r]), ramp("#082a2a", "#0e3e3a", "#165648", "#227254", "#3a9466"), rng, hex("#8ffcd8"));
  for (let i = 0; i < 9; i++) {
    const x = 14 + rng() * 68;
    const y = 50 + rng() * 10;
    p.line(x, y, x + rng() * 2 - 1, y + 8 + rng() * 14, hex("#1c6448"));
    p.set(x, y + 12, hex("#4ea86a"));
  }
  p.outline(hex("#041416"));
  return spr(p, 48, 114);
}

function deadTree(seed: number) {
  const rng = mulberry32(seed);
  const p = new Pix(48, 58);
  const b = ramp("#0e0808", "#1e1010", "#321a18", "#4a2820");
  p.taper(24, 55, 22, 30, 5, 3, b);
  p.curve(22, 32, 8, 28, 6, 10, 3, 0.8, b);
  p.curve(23, 36, 40, 30, 42, 14, 3, 0.8, b);
  p.curve(22, 30, 28, 18, 24, 4, 2.6, 0.8, b);
  p.curve(10, 22, 4, 20, 2, 22, 1.5, 0.6, b);
  p.curve(36, 26, 42, 26, 46, 30, 1.5, 0.6, b);
  p.taper(23, 52, 15, 56, 2.5, 1, b);
  p.taper(25, 52, 34, 56, 2.5, 1, b);
  for (let i = 0; i < 5; i++) p.set(20 + rng() * 6, 34 + rng() * 18, hex("#ff7a20"));
  for (const [x, y] of [[6, 10], [42, 14], [24, 4]]) p.set(x, y, hex("#ffae40"));
  p.outline(hex("#060204"));
  return spr(p, 24, 55);
}

function bush(seed: number, rm: number[], line: number) {
  const rng = mulberry32(seed);
  const p = new Pix(24, 18);
  foliage(p, [[7, 11, 6], [17, 11, 6], [12, 8, 7]], rm, rng);
  p.outline(line);
  return spr(p, 12, 16);
}

function rock(seed: number, rm: number[], big: boolean) {
  const rng = mulberry32(seed);
  const w = big ? 40 : 22;
  const h = big ? 34 : 18;
  const p = new Pix(w, h);
  p.ball(w * 0.48, h * 0.55, w * 0.42, h * 0.45, rm, 0.8, h - 3);
  p.ball(w * 0.72, h * 0.7, w * 0.24, h * 0.28, rm, 0.8, h - 3);
  if (big) p.ball(w * 0.25, h * 0.72, w * 0.2, h * 0.24, rm, 0.8, h - 3);
  for (let i = 0; i < (big ? 4 : 2); i++) {
    const x = w * 0.2 + rng() * w * 0.5;
    const y = h * 0.3 + rng() * h * 0.3;
    p.line(x, y, x + rng() * 6 - 2, y + 3 + rng() * 5, rm[0]);
  }
  p.outline(O);
  return spr(p, w / 2, h - 2);
}

function mushroom(cap: number[], glow: number, seed: number) {
  const rng = mulberry32(seed);
  const p = new Pix(52, 64);
  const stem = ramp("#4a4450", "#6e6874", "#9a949c", "#c8c2c4", "#eae4e0");
  p.curve(26, 60, 22, 46, 27, 28, 7, 5, stem);
  p.ellipse(26, 60, 10, 3, stem[1]);
  p.ball(26, 26, 24, 18, cap, 0.8, 30);
  p.ellipse(26, 31, 22, 3, cap[0]);
  for (let x = 6; x < 48; x += 3) p.line(x, 31, 26 + (x - 26) * 0.4, 35, hex("#a89ab0"));
  for (let i = 0; i < 9; i++) {
    const x = 8 + rng() * 36;
    const y = 11 + rng() * 14;
    p.ellipse(x, y, 1.5 + rng() * 2, 1 + rng() * 1.4, glow);
  }
  p.outline(O);
  return spr(p, 26, 61);
}

function shard(p: Pix, bx: number, by: number, tx: number, ty: number, w: number, rm: number[]) {
  const mx = tx + (bx - tx) * 0.18;
  const my = ty + (by - ty) * 0.18;
  p.poly([[bx - w, by], [mx - w * 0.8, my], [tx, ty], [mx + w * 0.8, my], [bx + w, by]], rm[2]);
  p.poly([[bx - w, by], [mx - w * 0.8, my], [tx, ty], [bx - w * 0.2, by]], rm[3]);
  p.poly([[bx + w * 0.3, by], [tx, ty], [mx + w * 0.8, my], [bx + w, by]], rm[1]);
  p.line(bx - w * 0.2, by - 2, tx, ty + 1, rm[4]);
  p.line(mx - w * 0.8, my, tx, ty, rm[4]);
}

export const CRYSTAL_BLUE = ramp("#0e2a6a", "#1c52a8", "#2e8ae0", "#6ac8ff", "#e0faff");
export const CRYSTAL_PURPLE = ramp("#2a0c5a", "#4c1c8e", "#7a3ad0", "#b478ff", "#f0e0ff");
export const CRYSTAL_GREEN = ramp("#0a3a2a", "#147048", "#28a86a", "#60e8a0", "#e0fff0");

function crystal(rm: number[], size: 0 | 1 | 2, seed: number) {
  const rng = mulberry32(seed);
  const [w, h] = [[24, 30], [46, 62], [72, 112]][size];
  const p = new Pix(w, h);
  const base = h - 5;
  const cx = w / 2;
  const sw = w * 0.13;
  shard(p, cx - w * 0.2, base, cx - w * 0.38 + rng() * 3, h * 0.45, sw * 0.8, rm);
  shard(p, cx + w * 0.22, base, cx + w * 0.4 - rng() * 3, h * 0.38, sw * 0.8, rm);
  shard(p, cx, base, cx + rng() * 4 - 2, 2, sw * 1.3, rm);
  shard(p, cx - w * 0.08, base + 1, cx - w * 0.22, h * 0.62, sw * 0.7, rm);
  shard(p, cx + w * 0.1, base + 1, cx + w * 0.22, h * 0.66, sw * 0.7, rm);
  p.ball(cx - w * 0.22, base, w * 0.17, 4, STONE);
  p.ball(cx + w * 0.22, base, w * 0.17, 4, STONE);
  p.ball(cx, base + 1, w * 0.2, 4, STONE);
  p.outline(O);
  return spr(p, cx, h - 3);
}

function house(roof: number[], seed: number) {
  const rng = mulberry32(seed);
  const p = new Pix(92, 96);
  const wood = hex("#5a3420");
  const woodD = hex("#3a2014");
  const woodL = hex("#80502e");
  const wall = ramp("#a89078", "#c8b094", "#e2cca8");
  p.rect(64, 8, 10, 26, STONE[1]);
  p.rect(65, 8, 3, 26, STONE[3]);
  p.rect(62, 6, 14, 4, STONE[2]);
  p.rect(12, 48, 68, 40, wall[2]);
  for (let i = 0; i < 160; i++) p.set(13 + rng() * 66, 50 + rng() * 36, rng() < 0.5 ? wall[1] : wall[0]);
  p.rect(12, 48, 68, 5, wall[0]);
  p.rect(12, 66, 68, 2, wood);
  p.rect(12, 85, 68, 3, woodD);
  for (const x of [12, 30, 58, 77]) {
    p.rect(x, 48, 3, 40, wood);
    p.rect(x, 48, 1, 40, woodL);
  }
  p.line(15, 84, 29, 68, wood, 2);
  p.line(76, 84, 61, 68, wood, 2);
  p.rect(39, 65, 16, 23, woodD);
  p.ellipse(47, 65, 8, 5, woodD);
  p.rect(41, 66, 12, 22, woodL);
  p.ellipse(47, 66, 6, 4, woodL);
  for (const x of [44, 48]) p.rect(x, 63, 1, 25, wood);
  p.rect(49, 77, 2, 2, GOLD[3]);
  const win = (x: number, y: number) => {
    p.rect(x - 1, y - 1, 14, 13, woodD);
    p.rect(x, y, 12, 11, hex("#ffc864"));
    p.rect(x, y, 12, 4, hex("#ffe49a"));
    p.rect(x + 5, y, 2, 11, wood);
    p.rect(x, y + 5, 12, 1, wood);
    p.rect(x - 2, y + 11, 16, 2, woodL);
    for (let i = 0; i < 5; i++) p.set(x - 1 + i * 3, y + 13, i % 2 ? hex("#ff6a8a") : hex("#5ab848"));
  };
  win(16, 71);
  win(62, 71);
  win(16, 53);
  win(62, 53);
  p.poly([[1, 52], [22, 14], [70, 14], [91, 52]], roof[2]);
  for (let y = 18; y < 52; y += 5) {
    const k = (y - 14) / 38;
    const l = 22 - k * 21;
    const r = 70 + k * 21;
    for (let x = l; x < r; x += 1) {
      const phase = Math.floor((x + (Math.floor(y / 5) % 2) * 3) % 6);
      p.set(x, y + 4, roof[0]);
      if (phase === 0) {
        p.set(x, y + 1, roof[1]);
        p.set(x, y + 2, roof[1]);
        p.set(x, y + 3, roof[1]);
      }
      if (phase === 2 || phase === 3) p.set(x, y, roof[3]);
    }
  }
  p.line(2, 52, 22, 14, roof[0], 2);
  p.line(90, 52, 70, 14, roof[0], 2);
  p.rect(20, 11, 52, 4, roof[0]);
  p.rect(20, 11, 52, 1, roof[3]);
  p.rect(12, 52, 68, 2, hex("#3a241c"));
  p.ellipse(46, 36, 8, 8, woodD);
  p.ellipse(46, 36, 6, 6, hex("#ffd27a"));
  p.rect(45, 30, 2, 12, wood);
  p.rect(40, 35, 12, 2, wood);
  for (let x = 12; x < 80; x += 7) p.ball(x + 3, 89, 4, 3, STONE);
  p.outline(O);
  return spr(p, 46, 91);
}

function lantern() {
  const p = new Pix(14, 36);
  const iron = hex("#2c2436");
  p.rect(6, 12, 2, 22, iron);
  p.rect(6, 12, 1, 22, hex("#4a4058"));
  p.rect(4, 33, 6, 2, iron);
  p.rect(2, 3, 10, 2, iron);
  p.rect(5, 1, 4, 2, iron);
  p.rect(3, 5, 8, 8, hex("#ffd060"));
  p.rect(5, 6, 4, 6, hex("#fff4b0"));
  p.rect(3, 5, 1, 8, iron);
  p.rect(10, 5, 1, 8, iron);
  p.rect(2, 13, 10, 1, iron);
  p.outline(O);
  return spr(p, 7, 34);
}

function fence() {
  const p = new Pix(18, 16);
  p.rect(2, 3, 3, 12, BARK[3]);
  p.rect(12, 3, 3, 12, BARK[3]);
  p.rect(0, 5, 18, 2, BARK[4]);
  p.rect(0, 10, 18, 2, BARK[2]);
  p.rect(2, 2, 3, 1, BARK[4]);
  p.rect(12, 2, 3, 1, BARK[4]);
  p.outline(O);
  return spr(p, 9, 14);
}

function well() {
  const p = new Pix(36, 44);
  p.ball(18, 34, 15, 8, STONE);
  p.ellipse(18, 30, 13, 5.5, STONE[3]);
  p.ellipse(18, 30, 10, 4, hex("#1a3a6a"));
  p.line(12, 29, 17, 29, hex("#6ac8ff"));
  p.rect(5, 10, 3, 22, BARK[3]);
  p.rect(28, 10, 3, 22, BARK[2]);
  p.poly([[1, 13], [18, 1], [35, 13]], hex("#8a3a3a"));
  p.poly([[1, 13], [18, 1], [18, 13]], hex("#b0504a"));
  p.rect(1, 12, 34, 2, hex("#5a2024"));
  p.rect(17, 14, 1, 10, hex("#c8b080"));
  p.rect(15, 22, 5, 5, BARK[2]);
  for (let x = 6; x < 32; x += 6) p.rect(x, 34, 1, 5, STONE[0]);
  p.outline(O);
  return spr(p, 18, 40);
}

function fountain() {
  const p = new Pix(72, 52);
  p.ball(36, 34, 34, 16, STONE);
  p.ellipse(36, 29, 33, 13, STONE[4]);
  p.ellipse(36, 30, 29, 11, hex("#1e5a96"));
  p.ellipse(36, 32, 26, 8, hex("#2a74b0"));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    p.ellipse(36 + Math.cos(a) * 31, 29 + Math.sin(a) * 12, 2, 1.4, STONE[2]);
  }
  p.ball(36, 30, 7, 4, STONE);
  p.rect(33, 16, 7, 14, STONE[3]);
  p.rect(33, 16, 2, 14, STONE[4]);
  p.ball(36, 16, 10, 4, STONE);
  p.ellipse(36, 14, 8, 2.5, hex("#6ac8ff"));
  p.outline(O);
  return spr(p, 36, 46);
}

function windmill() {
  const p = new Pix(64, 108);
  const st = ramp("#4a4050", "#6a5c68", "#8a7a80", "#aa9a98", "#c8bab0");
  p.poly([[14, 104], [20, 30], [44, 30], [50, 104]], st[3]);
  p.poly([[36, 30], [44, 30], [50, 104], [38, 104]], st[2]);
  p.poly([[14, 104], [20, 30], [24, 30], [20, 104]], st[4]);
  for (let y = 36; y < 100; y += 7)
    for (let x = 14; x < 50; x += 10) {
      const ox = x + (Math.floor(y / 7) % 2) * 5;
      if (p.get(ox, y)) p.rect(ox, y, 6, 1, st[1]);
    }
  p.poly([[14, 32], [32, 6], [50, 32]], hex("#7a2a3a"));
  p.poly([[14, 32], [32, 6], [32, 32]], hex("#a0404a"));
  for (let y = 12; y < 32; y += 4) p.line(32 - (y - 6) * 0.68, y, 32 + (y - 6) * 0.68, y, hex("#5a1a2a"));
  p.rect(13, 30, 38, 3, BARK[2]);
  p.ellipse(32, 62, 5, 6, BARK[1]);
  p.ellipse(32, 62, 3, 4, hex("#ffcf6a"));
  p.rect(26, 88, 12, 16, BARK[2]);
  p.ellipse(32, 88, 6, 5, BARK[2]);
  p.rect(28, 90, 8, 14, BARK[3]);
  p.ellipse(32, 42, 3, 3, BARK[1]);
  p.outline(O);
  return spr(p, 32, 104);
}

function pillar(broken: boolean, rm: number[], moss: boolean) {
  const h = broken ? 38 : 60;
  const p = new Pix(24, h);
  p.rect(2, h - 7, 20, 5, rm[2]);
  p.rect(2, h - 7, 20, 1, rm[4]);
  for (let x = 6; x < 18; x++) {
    const shade = x < 9 ? rm[3] : x > 14 ? rm[1] : rm[2];
    const top = broken ? 6 + ((x * 7) % 5) : 9;
    p.rect(x, top, 1, h - 7 - top, shade);
  }
  p.rect(8, broken ? 12 : 10, 1, h - 20, rm[1]);
  p.rect(13, broken ? 12 : 10, 1, h - 20, rm[1]);
  if (!broken) {
    p.rect(3, 4, 18, 6, rm[3]);
    p.rect(2, 2, 20, 3, rm[4]);
    p.rect(3, 9, 18, 1, rm[1]);
  }
  if (moss) {
    p.ball(8, h - 6, 6, 3, MOSS);
    p.line(14, broken ? 8 : 5, 15, broken ? 22 : 26, MOSS[3]);
    p.ball(15, broken ? 8 : 4, 4, 2.5, MOSS);
  }
  p.outline(O);
  return spr(p, 12, h - 3);
}

function brazier() {
  const p = new Pix(22, 28);
  p.rect(9, 12, 4, 12, STONE[2]);
  p.rect(5, 23, 12, 3, STONE[3]);
  p.poly([[1, 9], [21, 9], [17, 15], [5, 15]], hex("#6a4a28"));
  p.rect(1, 8, 20, 2, GOLD[2]);
  p.ellipse(11, 8, 8, 2.5, hex("#ff8a20"));
  p.ellipse(11, 8, 4, 1.5, hex("#ffe060"));
  p.outline(O);
  return spr(p, 11, 26);
}

function statue() {
  const p = new Pix(60, 100);
  const s = ramp("#3a3c52", "#5a5e76", "#80849c", "#a8acc0", "#d4d8e6");
  p.rect(12, 84, 36, 12, s[2]);
  p.rect(10, 82, 40, 3, s[4]);
  p.rect(14, 88, 32, 1, s[0]);
  for (const sgn of [-1, 1]) {
    const X = (x: number) => 30 + sgn * x;
    p.poly([[X(6), 32], [X(26), 14], [X(28), 30], [X(24), 46], [X(18), 58], [X(14), 50], [X(9), 56], [X(8), 44]], s[sgn < 0 ? 3 : 2]);
    for (let i = 0; i < 4; i++) p.line(X(8), 34 + i * 4, X(24 - i * 3), 20 + i * 9, s[1]);
  }
  p.poly([[22, 30], [38, 30], [44, 82], [16, 82]], s[2]);
  p.poly([[22, 30], [28, 30], [24, 82], [16, 82]], s[3]);
  p.line(28, 44, 25, 80, s[1]);
  p.line(34, 40, 36, 80, s[1]);
  p.ball(30, 24, 8, 9, s);
  p.ball(30, 19, 9, 6, s, 0.6, 21);
  p.rect(27, 25, 2, 1, s[0]);
  p.rect(32, 25, 2, 1, s[0]);
  p.ball(30, 46, 6, 4, s);
  p.rect(43, 8, 2, 74, GOLD[2]);
  p.rect(43, 8, 1, 74, GOLD[3]);
  p.ellipse(44, 9, 6, 6, GOLD[3]);
  p.ellipse(44, 9, 3.5, 3.5, hex("#000000", 0));
  p.ellipse(44, 9, 2, 2, hex("#aef4ff"));
  p.ball(41, 48, 4, 3, s);
  p.outline(O);
  return spr(p, 30, 95);
}

function chest(open: boolean) {
  const p = new Pix(22, 22);
  const w = ramp("#3a1a0c", "#5a2c14", "#7e421e", "#a25a2a");
  if (open) {
    p.rect(2, 3, 18, 6, w[1]);
    p.rect(2, 3, 18, 1, GOLD[3]);
    p.rect(3, 9, 16, 3, hex("#1a0c08"));
    p.ellipse(11, 11, 6, 2, GOLD[4]);
  } else {
    p.rect(2, 6, 18, 6, w[2]);
    p.ellipse(11, 7, 9, 3, w[3]);
  }
  p.rect(2, 12, 18, 8, w[1]);
  p.rect(2, 12, 18, 1, GOLD[2]);
  p.rect(2, 19, 18, 1, GOLD[1]);
  for (const x of [3, 17]) p.rect(x, open ? 12 : 5, 2, open ? 8 : 15, GOLD[2]);
  p.rect(9, open ? 13 : 10, 4, 4, GOLD[3]);
  p.set(10, open ? 15 : 12, O);
  p.outline(O);
  return spr(p, 11, 20);
}

function sign() {
  const p = new Pix(18, 20);
  p.rect(8, 9, 2, 10, BARK[2]);
  p.rect(1, 2, 16, 9, BARK[3]);
  p.rect(1, 2, 16, 1, BARK[4]);
  p.rect(3, 4, 11, 1, BARK[0]);
  p.rect(3, 6, 8, 1, BARK[0]);
  p.rect(3, 8, 10, 1, BARK[0]);
  p.outline(O);
  return spr(p, 9, 18);
}

function loreStone() {
  const p = new Pix(24, 34);
  p.ball(12, 12, 9, 10, STONE);
  p.rect(3, 11, 18, 19, STONE[2]);
  p.rect(3, 11, 3, 19, STONE[3]);
  p.rect(18, 11, 3, 19, STONE[1]);
  const g = hex("#7ff6ff");
  p.line(9, 8, 15, 8, g);
  p.line(12, 6, 12, 12, g);
  p.line(8, 15, 16, 15, g);
  p.line(8, 19, 13, 19, g);
  p.line(10, 23, 16, 23, g);
  p.set(15, 19, g);
  p.ball(12, 31, 11, 3, MOSSSTONE);
  p.outline(O);
  return spr(p, 12, 32);
}

function shrine() {
  const p = new Pix(52, 36);
  p.ball(26, 27, 24, 9, STONE);
  p.ellipse(26, 23, 22, 7, STONE[3]);
  p.ellipse(26, 23, 18, 5.5, STONE[2]);
  p.ellipse(26, 22, 11, 3.5, STONE[4]);
  p.ellipse(26, 22, 7, 2, hex("#5adcff"));
  for (const x of [5, 43]) {
    p.rect(x, 8, 4, 16, STONE[2]);
    p.rect(x, 8, 1, 16, STONE[4]);
    p.rect(x - 1, 6, 6, 3, STONE[3]);
    p.set(x + 1, 13, hex("#7ff6ff"));
    p.set(x + 2, 15, hex("#7ff6ff"));
  }
  p.outline(O);
  return spr(p, 26, 30);
}

function flower(c: number) {
  const p = new Pix(10, 10);
  p.line(5, 9, 5, 5, hex("#2a7a3a"));
  p.set(3, 7, hex("#4aaa4a"));
  p.set(7, 6, hex("#4aaa4a"));
  p.set(5, 2, c);
  p.set(3, 4, c);
  p.set(7, 4, c);
  p.set(5, 6, c);
  p.set(4, 3, c);
  p.set(6, 3, c);
  p.set(4, 5, c);
  p.set(6, 5, c);
  p.set(5, 4, hex("#ffe060"));
  return spr(p, 5, 9);
}

function tuft(cs: number[]) {
  const p = new Pix(10, 9);
  p.line(3, 8, 1, 3, cs[0]);
  p.line(4, 8, 4, 1, cs[1]);
  p.line(5, 8, 7, 2, cs[0]);
  p.line(6, 8, 9, 5, cs[1]);
  p.set(4, 1, cs[2]);
  p.set(7, 2, cs[2]);
  return spr(p, 5, 8);
}

// ---------------- 巨大ランドマーク ----------------
const BONE = ramp("#4a3a34", "#7a665a", "#a8947e", "#d4c2a4", "#f2e6cc");

function ribcage() {
  const p = new Pix(200, 110);
  for (let i = 0; i < 7; i++) {
    const x = 30 + i * 22;
    const h = 70 - Math.abs(i - 2.5) * 8;
    p.curve(x, 40, x - 26, 40 - h * 0.45, x - 18, 40 + h * 0.85, 5, 2, BONE);
    p.curve(x + 4, 40, x + 22, 46 - h * 0.2, x + 10, 40 + h * 0.7, 3.5, 1.5, [BONE[0], BONE[1], BONE[2]]);
  }
  for (let i = 0; i < 16; i++) p.ball(20 + i * 11, 40 - Math.sin((i / 16) * Math.PI) * 10, 7, 6, BONE);
  p.outline(O);
  return spr(p, 100, 100);
}

function skull() {
  const p = new Pix(100, 90);
  p.curve(30, 34, 6, 30, 4, 4, 7, 1.5, BONE);
  p.curve(70, 34, 94, 30, 96, 4, 7, 1.5, BONE);
  p.ball(50, 40, 30, 28, BONE);
  p.ball(50, 64, 20, 18, BONE);
  p.ellipse(38, 46, 9, 8, hex("#1a0c10"));
  p.ellipse(62, 46, 9, 8, hex("#1a0c10"));
  p.ellipse(38, 47, 2.5, 2.5, hex("#ff7a20"));
  p.ellipse(62, 47, 2.5, 2.5, hex("#ff7a20"));
  p.poly([[50, 54], [45, 64], [55, 64]], hex("#1a0c10"));
  for (let x = 36; x < 66; x += 5) {
    p.rect(x, 72, 3, 8, BONE[4]);
    p.rect(x + 3, 72, 2, 8, hex("#1a0c10"));
  }
  p.line(50, 14, 44, 30, BONE[1]);
  p.line(44, 30, 48, 36, BONE[1]);
  p.outline(O);
  return spr(p, 50, 82);
}

function giantSword() {
  const p = new Pix(80, 200);
  const steel = ramp("#2a3048", "#48546e", "#6c7a94", "#9caac0", "#dce6f4");
  p.poly([[29, 56], [51, 56], [50, 170], [40, 192], [30, 170]], steel[2]);
  p.poly([[29, 56], [38, 56], [38, 188], [30, 170]], steel[3]);
  p.line(29, 56, 30, 170, steel[4]);
  p.poly([[42, 56], [51, 56], [50, 170], [42, 188]], steel[1]);
  p.rect(39, 62, 3, 108, steel[0]);
  for (let y = 70; y < 160; y += 14) {
    p.line(40, y, 37, y + 4, hex("#ffb040"));
    p.line(40, y, 43, y + 4, hex("#ffb040"));
    p.set(40, y + 7, hex("#ffe890"));
  }
  p.poly([[29, 90], [33, 96], [29, 102]], hex("#000000", 0));
  p.poly([[6, 48], [24, 52], [56, 52], [74, 48], [72, 58], [56, 62], [24, 62], [8, 58]], GOLD[2]);
  p.line(8, 49, 24, 53, GOLD[4]);
  p.line(24, 53, 56, 53, GOLD[3]);
  p.ball(40, 56, 7, 7, ramp("#4a0c14", "#a81c28", "#f04040", "#ffb0a0"));
  p.rect(36, 18, 8, 32, BARK[2]);
  for (let y = 20; y < 50; y += 4) p.line(36, y + 3, 43, y, BARK[4]);
  p.ball(40, 12, 9, 9, GOLD);
  p.ball(40, 12, 4, 4, ramp("#4a0c14", "#a81c28", "#f04040", "#ffb0a0"));
  const rk = ramp("#1c1016", "#2e1c22", "#44282c", "#603a38", "#7c5046");
  p.ball(20, 182, 16, 10, rk);
  p.ball(58, 184, 18, 11, rk);
  p.ball(40, 190, 16, 9, rk);
  p.ball(70, 192, 9, 6, rk);
  p.ball(8, 192, 8, 6, rk);
  p.outline(O);
  return spr(p, 40, 192);
}

function colossusHead() {
  const p = new Pix(150, 120);
  const s = ramp("#3a2430", "#5a3a40", "#7e5450", "#a47462", "#c89a7c");
  p.curve(20, 60, 0, 20, 30, 6, 9, 3, s);
  p.curve(130, 60, 150, 20, 120, 6, 9, 3, s);
  p.ball(75, 62, 56, 52, s);
  p.taper(34, 48, 66, 52, 7, 6, s);
  p.taper(116, 48, 84, 52, 7, 6, s);
  p.ellipse(52, 62, 11, 4, s[0]);
  p.ellipse(98, 62, 11, 4, s[0]);
  p.line(44, 62, 60, 63, hex("#ffb060"));
  p.line(90, 63, 106, 62, hex("#ffb060"));
  p.poly([[72, 54], [80, 54], [86, 84], [66, 84]], s[3]);
  p.poly([[80, 54], [86, 84], [76, 84]], s[1]);
  p.line(62, 96, 90, 96, s[0], 2);
  p.line(58, 100, 92, 100, s[1]);
  p.line(96, 18, 88, 40, s[0]);
  p.line(88, 40, 100, 52, s[0]);
  p.line(30, 80, 46, 92, s[0]);
  for (let i = 0; i < 5; i++) p.poly([[38 + i * 16, 18 + Math.abs(i - 2) * 4], [46 + i * 16, -2 + Math.abs(i - 2) * 9], [54 + i * 16, 18 + Math.abs(i - 2) * 4]], GOLD[2]);
  p.taper(36, 22, 114, 22, 4, 4, GOLD);
  p.ball(75, 24, 5, 5, ramp("#4a0c14", "#a81c28", "#f04040", "#ffb0a0"));
  const sand = ramp("#6a3626", "#8a4a34", "#a35c3e", "#b86e48", "#c98254");
  p.ball(75, 128, 76, 30, sand);
  p.ball(26, 118, 26, 12, sand);
  p.ball(124, 118, 28, 14, sand);
  p.outline(O);
  return spr(p, 75, 112);
}

function frozenTitan() {
  const p = new Pix(120, 170);
  const s = ramp("#1c2440", "#2e3a5e", "#44527a", "#606e96", "#8290b4");
  p.taper(46, 118, 40, 158, 11, 9, s);
  p.taper(74, 118, 80, 158, 11, 9, s);
  p.ball(60, 92, 26, 32, s);
  p.ball(32, 72, 16, 14, s);
  p.ball(88, 72, 16, 14, s);
  p.taper(30, 74, 46, 104, 8, 6, s);
  p.taper(90, 74, 74, 104, 8, 6, s);
  p.ball(60, 44, 15, 17, s);
  p.poly([[44, 36], [32, 14], [50, 30]], s[3]);
  p.poly([[76, 36], [88, 14], [70, 30]], s[2]);
  p.rect(50, 44, 20, 3, s[0]);
  p.set(54, 45, hex("#aef8ff"));
  p.set(55, 45, hex("#aef8ff"));
  p.set(65, 45, hex("#aef8ff"));
  p.set(66, 45, hex("#aef8ff"));
  p.rect(58, 96, 5, 62, hex("#8aa8d8"));
  p.rect(58, 96, 2, 62, hex("#c8e0ff"));
  p.rect(46, 96, 30, 5, GOLD[2]);
  p.ball(60, 100, 9, 7, s);
  p.outline(O);
  const ice = hex("#9ae0ff", 90);
  const ice2 = hex("#e8fcff", 120);
  const ice3 = hex("#4aa0e8", 90);
  p.polyBlend([[10, 165], [14, 80], [34, 50], [44, 165]], ice3);
  p.polyBlend([[24, 165], [40, 12], [62, 2], [70, 165]], ice);
  p.polyBlend([[60, 165], [84, 20], [104, 60], [98, 165]], ice3);
  p.polyBlend([[84, 165], [100, 90], [116, 110], [112, 165]], ice);
  p.line(40, 12, 26, 160, ice2);
  p.line(62, 2, 66, 160, ice2);
  p.line(84, 20, 98, 150, ice2);
  p.line(34, 50, 14, 80, ice2);
  p.line(104, 60, 116, 110, ice2);
  for (const [x, y, r] of [[16, 162, 12], [104, 162, 13], [60, 166, 20], [38, 164, 10], [86, 166, 11]]) p.ball(x, y, r, r * 0.45, ramp("#6a90c8", "#98bce8", "#c8e4ff", "#f0fbff"));
  p.outline(hex("#14305a"));
  return spr(p, 60, 164);
}

function cathedral() {
  const p = new Pix(320, 220);
  const s = ramp("#1a2244", "#2a3860", "#3e5484", "#5874a8", "#7c9cca");
  const roof = ramp("#141a3a", "#22306a", "#34489a", "#4e68c0");
  const snow = hex("#eef8ff");
  const glow = hex("#9af4ff");
  const tower = (cx: number, w: number, top: number, spire: number) => {
    p.rect(cx - w / 2, top, w, 205 - top, s[2]);
    p.rect(cx - w / 2, top, w * 0.25, 205 - top, s[3]);
    p.rect(cx + w / 4, top, w / 4, 205 - top, s[1]);
    for (let y = top + 10; y < 200; y += 12) p.rect(cx - w / 2, y, w, 1, s[1]);
    p.poly([[cx - w / 2 - 4, top], [cx, top - spire], [cx + w / 2 + 4, top]], roof[1]);
    p.poly([[cx - w / 2 - 4, top], [cx, top - spire], [cx, top]], roof[2]);
    p.line(cx - w / 2 - 4, top, cx, top - spire, snow, 2);
    p.rect(cx - w / 2 - 4, top, w + 8, 4, s[4]);
    p.rect(cx - w / 2 - 4, top - 1, w + 8, 2, snow);
    p.ball(cx, top - spire - 3, 4, 4, ramp("#2a8ae0", "#6ac8ff", "#e0faff"));
    for (let y = top + 16; y < 180; y += 34) {
      p.rect(cx - 5, y, 10, 18, s[0]);
      p.ellipse(cx, y, 5, 5, s[0]);
      p.rect(cx - 3, y, 6, 16, glow);
      p.ellipse(cx, y, 3, 3, glow);
      p.rect(cx - 1, y - 2, 1, 18, s[1]);
    }
  };
  p.rect(70, 120, 180, 85, s[1]);
  p.rect(70, 120, 180, 4, s[3]);
  for (let x = 78; x < 250; x += 18) {
    p.rect(x, 140, 8, 36, s[0]);
    p.ellipse(x + 4, 140, 4, 6, s[0]);
    p.rect(x + 2, 142, 4, 32, hex("#4a8ad8"));
  }
  p.poly([[66, 122], [96, 92], [224, 92], [254, 122]], roof[1]);
  p.rect(96, 90, 128, 4, snow);
  tower(48, 40, 90, 60);
  tower(272, 40, 90, 60);
  tower(100, 26, 70, 46);
  tower(220, 26, 70, 46);
  p.rect(124, 70, 72, 135, s[2]);
  p.rect(124, 70, 18, 135, s[3]);
  p.rect(178, 70, 18, 135, s[1]);
  p.poly([[118, 72], [160, 8], [202, 72]], roof[2]);
  p.poly([[118, 72], [160, 8], [160, 72]], roof[3]);
  p.line(118, 72, 160, 8, snow, 3);
  p.line(202, 72, 160, 8, hex("#b8d0f0"), 2);
  p.ball(160, 6, 6, 6, ramp("#2a8ae0", "#6ac8ff", "#e0faff"));
  p.ellipse(160, 100, 24, 24, s[4]);
  p.ellipse(160, 100, 21, 21, s[0]);
  const glass = ramp("#3ae8ff", "#7a6aff", "#ff7ad8", "#5affb0", "#ffe27a", "#4a9aff");
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    const b = ((k + 0.85) / 12) * TAU;
    p.poly([[160, 100], [160 + Math.cos(a) * 19, 100 + Math.sin(a) * 19], [160 + Math.cos(b) * 19, 100 + Math.sin(b) * 19]], glass[k % 6]);
  }
  p.ellipse(160, 100, 6, 6, hex("#ffffff"));
  p.rect(140, 160, 40, 45, s[4]);
  p.ellipse(160, 160, 20, 20, s[4]);
  p.rect(144, 162, 32, 43, hex("#0c1230"));
  p.ellipse(160, 162, 16, 17, hex("#0c1230"));
  p.rect(152, 170, 16, 35, hex("#2a5ab0"));
  p.ellipse(160, 172, 8, 9, hex("#2a5ab0"));
  p.rect(159, 160, 2, 45, hex("#0c1230"));
  p.rect(60, 202, 200, 6, s[3]);
  p.rect(50, 208, 220, 6, s[2]);
  p.rect(40, 214, 240, 6, s[1]);
  p.rect(60, 201, 200, 2, snow);
  p.rect(50, 208, 220, 1, snow);
  for (const x of [24, 60, 258, 296]) shard(p, x, 214, x + (x < 160 ? -6 : 6), 170 + (x % 40), 8, CRYSTAL_BLUE);
  p.outline(hex("#080c20"));
  return spr(p, 160, 214);
}

function stoneBlock(p: Pix, x: number, y: number, w: number, h: number) {
  p.rect(x, y, w, h, MOSSSTONE[2]);
  p.rect(x, y, w, 1, MOSSSTONE[4]);
  p.rect(x, y, 1, h, MOSSSTONE[3]);
  p.rect(x, y + h - 1, w, 1, MOSSSTONE[0]);
  p.rect(x + w - 1, y, 1, h, MOSSSTONE[1]);
}

function arch() {
  const rng = mulberry32(88);
  const p = new Pix(104, 96);
  for (const x of [8, 74]) {
    stoneBlock(p, x - 3, 82, 28, 8);
    for (let row = 0; row < 7; row++) {
      const y = 40 + row * 6;
      const split = row % 2 ? 9 : 13;
      stoneBlock(p, x, y, split, 6);
      stoneBlock(p, x + split, y, 22 - split, 6);
    }
    stoneBlock(p, x - 3, 35, 28, 6);
  }
  const cx = 52, cy = 36;
  for (let i = 0; i < 11; i++) {
    if (i === 7 || i === 8) continue;
    const a0 = Math.PI + (i / 11) * Math.PI + 0.02;
    const a1 = Math.PI + ((i + 1) / 11) * Math.PI - 0.02;
    const q = (a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.94];
    const key = i === 5;
    p.poly([q(a0, 24), q(a0, key ? 40 : 36), q(a1, key ? 40 : 36), q(a1, 24)], MOSSSTONE[i % 2 ? 2 : 3]);
    const hi0 = q(a0, key ? 39 : 35), hi1 = q(a1, key ? 39 : 35);
    p.line(hi0[0], hi0[1], hi1[0], hi1[1], MOSSSTONE[4]);
    if (key) {
      p.ellipse(cx, cy - 30, 3, 3, hex("#0c2a20"));
      p.ellipse(cx, cy - 30, 1.6, 1.6, hex("#8affc0"));
    }
  }
  stoneBlock(p, 90, 86, 12, 7);
  stoneBlock(p, 58, 88, 9, 6);
  for (let i = 0; i < 260; i++) {
    const x = rng() * 104, y = rng() * 96;
    const n = noise2(x / 9, y / 9, 12);
    if (p.get(x, y) && n > 0.58) p.set(x, y, MOSS[n > 0.7 ? 4 : 2]);
  }
  for (const [x, y, l] of [[14, 36, 26], [30, 14, 16], [44, 6, 10], [82, 36, 30], [92, 40, 18]]) {
    for (let k = 0; k < l; k++) {
      const vx = x + Math.round(Math.sin(k * 0.45) * 1.5);
      p.set(vx, y + k, MOSS[2]);
      if (k % 4 === 0) p.set(vx + (k % 8 ? 1 : -1), y + k, MOSS[4]);
    }
  }
  p.outline(O);
  return spr(p, 52, 90);
}

function obsidian(seed: number) {
  const rng = mulberry32(seed);
  const p = new Pix(28, 46);
  const rm = ramp("#0c0614", "#1c0e28", "#2e1a40", "#4a2a60", "#c87aff");
  shard(p, 9, 42, 4 + rng() * 3, 14, 5, rm);
  shard(p, 17, 42, 18 + rng() * 4, 2, 6, rm);
  shard(p, 22, 43, 26, 24, 3, rm);
  p.set(16, 22, hex("#ff6a30"));
  p.set(9, 30, hex("#ff6a30"));
  p.outline(hex("#04020a"));
  return spr(p, 14, 42);
}

function thornWall(seed: number) {
  const rng = mulberry32(seed);
  const p = new Pix(40, 44);
  const v = ramp("#180a1e", "#2c1234", "#481c50", "#6a2a70");
  for (let i = 0; i < 9; i++) {
    const x0 = 4 + rng() * 32;
    const x1 = 4 + rng() * 32;
    p.curve(x0, 42, rng() * 40, 10 + rng() * 20, x1, 2 + rng() * 14, 3, 1, v);
  }
  for (let i = 0; i < 26; i++) {
    const x = 3 + rng() * 34;
    const y = 6 + rng() * 34;
    if (p.get(x, y)) {
      p.set(x + 1, y - 1, hex("#e0a0ff"));
      p.set(x + 2, y - 2, hex("#e0a0ff"));
    }
  }
  for (let i = 0; i < 4; i++) p.ellipse(6 + rng() * 28, 8 + rng() * 28, 2, 2, hex("#ff3ad0"));
  p.outline(hex("#0a0410"));
  return spr(p, 20, 38);
}

function iceWall(seed: number) {
  const rng = mulberry32(seed);
  const p = new Pix(36, 48);
  for (let i = 0; i < 6; i++) {
    const x = 4 + (i % 3) * 11 + rng() * 6;
    shard(p, x, 44 - (i > 2 ? 0 : 6), x + rng() * 8 - 4, 2 + rng() * 14 + (i > 2 ? 12 : 0), 5 + rng() * 2, CRYSTAL_BLUE);
  }
  p.outline(hex("#0a1a40"));
  return spr(p, 18, 42);
}

export type PropSet = Record<string, Spr[]>;

export function makeProps(): PropSet {
  const greens = ramp("#123a2a", "#1c5432", "#2c7238", "#469440", "#78bc4c");
  const teal = ramp("#0a2e32", "#10463e", "#1c6048", "#2e7e52", "#54a262");
  const autumn = ramp("#4a1c1a", "#7a2c1c", "#b04a22", "#da7a2c", "#f4b040");
  const golden = ramp("#3a4a1a", "#5a6a1e", "#8a8a26", "#c2ac36", "#f4d860");
  const forestOak = ramp("#06241e", "#0c362c", "#144a36", "#20643e", "#388448");
  const gl = hex("#0a2014");
  return {
    oak: [oak(1, greens, gl), oak(2, teal, gl), oak(3, greens, gl), oak(4, autumn, hex("#2a0c0a")), oak(5, golden, hex("#2a2406"))],
    forestOak: [oak(11, forestOak, hex("#03120e")), oak(12, teal, gl), oak(13, forestOak, hex("#03120e"))],
    pine: [pine(1, false), pine(2, false)],
    snowpine: [pine(3, true), pine(4, true), pine(5, true)],
    giant: [giantTree(1), giantTree(2), giantTree(3)],
    dead: [deadTree(1), deadTree(2), deadTree(3)],
    bush: [bush(1, greens, gl), bush(2, teal, gl), bush(3, golden, hex("#2a2406"))],
    snowbush: [bush(4, ramp("#3a5a7a", "#6a90b0", "#a0c4dc", "#d8eef8", "#ffffff"), hex("#1c3050"))],
    rock: [rock(1, STONE, false), rock(2, MOSSSTONE, false), rock(3, ramp("#2a1418", "#442024", "#5e3030", "#7a4438", "#985a44"), false), rock(4, ramp("#4a5a80", "#6a7ca0", "#90a4c4", "#c0d4ec", "#eef8ff"), false)],
    boulder: [rock(5, STONE, true), rock(6, MOSSSTONE, true), rock(7, ramp("#22101a", "#3a1a22", "#52262c", "#6e3834", "#8a4c40"), true), rock(8, ramp("#3a4a70", "#5a6c94", "#8094bc", "#b0c4e4", "#e4f2ff"), true)],
    mushroom: [
      mushroom(ramp("#08364a", "#10607a", "#1890a8", "#3ac8cc", "#a0fff0"), hex("#e0fff8"), 1),
      mushroom(ramp("#2a0c56", "#481a86", "#6a30b4", "#9a58e0", "#e0b0ff"), hex("#fff0ff"), 2),
      mushroom(ramp("#4a0c3a", "#7a1658", "#b02a7a", "#e0509a", "#ffb0d0"), hex("#ffe8f4"), 3),
    ],
    crystalS: [crystal(CRYSTAL_BLUE, 0, 1), crystal(CRYSTAL_PURPLE, 0, 2), crystal(CRYSTAL_GREEN, 0, 3)],
    crystalL: [crystal(CRYSTAL_BLUE, 1, 4), crystal(CRYSTAL_PURPLE, 1, 5), crystal(CRYSTAL_GREEN, 1, 6)],
    crystalH: [crystal(CRYSTAL_BLUE, 2, 7), crystal(CRYSTAL_PURPLE, 2, 8)],
    house: [house(ramp("#4a1420", "#6e2028", "#9a3432", "#c85444"), 1), house(ramp("#141e46", "#1e3068", "#2e4a94", "#4a74bc"), 2), house(ramp("#122c24", "#1c4434", "#2c6248", "#4a8a62"), 3)],
    lantern: [lantern()],
    fence: [fence()],
    well: [well()],
    fountain: [fountain()],
    windmill: [windmill()],
    pillar: [pillar(false, STONE, false), pillar(false, MOSSSTONE, true), pillar(false, ramp("#1a0c14", "#2e1620", "#44222c", "#5c3238", "#7a4844"), false), pillar(false, ramp("#3a4a70", "#5a6c94", "#8094bc", "#b0c4e4", "#e4f2ff"), false)],
    brokenPillar: [pillar(true, STONE, false), pillar(true, MOSSSTONE, true), pillar(true, ramp("#1a0c14", "#2e1620", "#44222c", "#5c3238", "#7a4844"), false), pillar(true, ramp("#3a4a70", "#5a6c94", "#8094bc", "#b0c4e4", "#e4f2ff"), false)],
    brazier: [brazier()],
    statue: [statue()],
    chest: [chest(false), chest(true)],
    sign: [sign()],
    lore: [loreStone()],
    shrine: [shrine()],
    flower: [flower(hex("#fff4fa")), flower(hex("#ff8ab4")), flower(hex("#ffd84a")), flower(hex("#8ac0ff")), flower(hex("#c89aff"))],
    tuft: [tuft([hex("#2e7a38"), hex("#57a84a"), hex("#a8e070")]), tuft([hex("#14503e"), hex("#24705a"), hex("#4ac08a")]), tuft([hex("#7a8a2e"), hex("#a8b444"), hex("#f0e48a")]), tuft([hex("#8aa4c4"), hex("#c0d4ec"), hex("#ffffff")])],
    ribcage: [ribcage()],
    skull: [skull()],
    sword: [giantSword()],
    head: [colossusHead()],
    titan: [frozenTitan()],
    cathedral: [cathedral()],
    arch: [arch()],
    obsidian: [obsidian(1), obsidian(2), obsidian(3)],
    thorn: [thornWall(1), thornWall(2), thornWall(3)],
    icewall: [iceWall(1), iceWall(2), iceWall(3)],
  };
}

// ====================== 神樹エルディア ======================
export interface WorldTree {
  trunk: Spr;
  canopy: Spr;
}

export function makeWorldTree(): WorldTree {
  const rng = mulberry32(777);
  const T = new Pix(340, 290);
  const bark = ramp("#1c0e16", "#301a1e", "#4a2a26", "#6a402e", "#8c5a3a", "#b47e4c");
  const barkD = bark.slice(0, 4);
  const cx = 170;
  // 根
  const roots: number[][] = [
    [cx - 40, 200, cx - 90, 250, cx - 165, 282, 22, 4],
    [cx + 40, 200, cx + 90, 250, cx + 165, 282, 22, 4],
    [cx - 20, 210, cx - 60, 270, cx - 100, 286, 18, 4],
    [cx + 20, 210, cx + 60, 270, cx + 100, 286, 18, 4],
    [cx - 50, 170, cx - 110, 230, cx - 140, 250, 12, 3],
    [cx + 50, 170, cx + 110, 230, cx + 140, 250, 12, 3],
  ];
  for (const [a, b, c, d, e, f, r0, r1] of roots) T.curve(a, b, c, d, e, f, r0, r1, barkD);
  // 幹
  T.curve(cx - 40, 270, cx - 62, 160, cx - 30, 60, 30, 20, bark);
  T.curve(cx + 40, 270, cx + 62, 160, cx + 30, 60, 30, 20, bark);
  T.curve(cx, 260, cx - 10, 150, cx + 6, 40, 40, 28, bark);
  T.curve(cx - 60, 280, cx - 20, 200, cx + 40, 100, 14, 10, bark);
  T.curve(cx + 60, 280, cx + 20, 200, cx - 40, 90, 14, 10, bark);
  // 枝
  T.curve(cx - 20, 90, cx - 80, 70, cx - 150, 30, 18, 4, bark);
  T.curve(cx + 20, 90, cx + 80, 70, cx + 150, 30, 18, 4, bark);
  T.curve(cx - 36, 130, cx - 100, 120, cx - 140, 80, 12, 3, bark);
  T.curve(cx + 36, 130, cx + 100, 120, cx + 140, 80, 12, 3, bark);
  T.curve(cx, 60, cx - 20, 20, cx - 60, 2, 16, 4, bark);
  T.curve(cx, 60, cx + 24, 20, cx + 64, 2, 16, 4, bark);
  // 樹皮のしわ
  for (let i = 0; i < 150; i++) {
    const x = cx - 80 + rng() * 160;
    const y = 60 + rng() * 210;
    if (!T.get(x, y)) continue;
    const len = 8 + rng() * 22;
    let px = x;
    for (let k = 0; k < len; k++) {
      px += rng() - 0.5 + Math.sign(x - cx) * 0.12;
      if (T.get(px, y + k)) {
        T.set(px, y + k, bark[0]);
        if (T.get(px - 1, y + k) && k % 3) T.set(px - 1, y + k, bark[4]);
      }
    }
  }
  // 光る神聖文様
  const gold = hex("#ffe890");
  const cyan = hex("#9ffff0");
  const vein = (x: number, y: number, x2: number, y2: number, c: number) => {
    let px = x, py = y;
    const n = 12;
    for (let k = 1; k <= n; k++) {
      const nx = x + ((x2 - x) * k) / n + (rng() - 0.5) * 7;
      const ny = y + ((y2 - y) * k) / n;
      T.line(px, py, nx, ny, c);
      px = nx;
      py = ny;
    }
  };
  vein(cx - 2, 196, cx - 30, 80, cyan);
  vein(cx + 2, 196, cx + 30, 80, cyan);
  vein(cx, 180, cx + 2, 30, gold);
  vein(cx - 40, 260, cx - 120, 278, gold);
  vein(cx + 40, 260, cx + 120, 278, gold);
  for (const [x, y] of [[cx - 34, 150], [cx + 34, 150], [cx, 130]]) {
    T.poly([[x, y - 12], [x + 10, y], [x, y + 12], [x - 10, y]], gold);
    T.poly([[x, y - 9], [x + 7, y], [x, y + 9], [x - 7, y]], bark[0]);
    T.poly([[x, y - 6], [x + 4, y], [x, y + 6], [x - 4, y]], hex("#14182c"));
    T.set(x - 1, y - 2, cyan);
    T.line(x - 16, y, x - 12, y, gold);
    T.line(x + 12, y, x + 16, y, gold);
  }
  // 下枝の葉
  const leafRamp = ramp("#051a20", "#0a2c30", "#10423f", "#185b4c", "#24775a", "#369466", "#55b276");
  const lr = mulberry32(55);
  for (const [x, y, n] of [[cx - 140, 82, 9], [cx + 140, 82, 9], [cx - 152, 32, 7], [cx + 152, 32, 7], [cx - 106, 108, 5], [cx + 106, 108, 5]]) {
    for (let i = 0; i < n; i++) {
      const bx = x + (lr() - 0.5) * 34, by = y + (lr() - 0.6) * 22, r = 7 + lr() * 6;
      clump(T, bx, by, r, leafRamp.slice(1), Math.floor(lr() * 999));
      leaves(T, bx, by, r, leafRamp.slice(1), lr, 1.4);
    }
  }
  // 扉
  const st = ramp("#241e3c", "#383060", "#4e4678", "#6c649a", "#928ac0");
  T.rect(cx - 32, 228, 64, 56, st[2]);
  T.ellipse(cx, 228, 32, 30, st[2]);
  T.ellipse(cx, 228, 27, 25, st[4]);
  T.rect(cx - 27, 228, 54, 56, st[4]);
  T.ellipse(cx, 230, 23, 22, hex("#141030"));
  T.rect(cx - 23, 230, 46, 54, hex("#141030"));
  T.rect(cx - 21, 236, 20, 48, st[1]);
  T.rect(cx + 1, 236, 20, 48, st[1]);
  T.ellipse(cx, 236, 21, 16, st[1]);
  T.rect(cx - 1, 218, 2, 66, st[0]);
  T.ellipse(cx, 248, 9, 9, GOLD[2]);
  T.ellipse(cx, 248, 7, 7, st[1]);
  T.poly([[cx, 240], [cx + 3, 248], [cx, 256], [cx - 3, 248]], GOLD[3]);
  for (let y = 236; y < 280; y += 8) {
    T.set(cx - 14, y, GOLD[3]);
    T.set(cx + 14, y, GOLD[3]);
  }
  T.rect(cx - 40, 282, 80, 4, st[3]);
  T.rect(cx - 46, 286, 92, 4, st[2]);
  T.outline(hex("#0e0610"));

  // ---- 樹冠 ----
  const C = new Pix(720, 440);
  const cr = mulberry32(4242);
  const teal = ramp("#051a20", "#0a2c30", "#10423f", "#185b4c", "#24775a", "#369466", "#55b276", "#8ad48c");
  const goldRamp = ramp("#2c2808", "#45400e", "#625a12", "#857618", "#a99620", "#ccb632", "#ead652", "#fff292");
  // [x, y, rx, ry] 大きな葉の房。上(奥)から下(手前)へ
  const lobes = [
    [360, 70, 96, 56], [262, 92, 88, 56], [458, 92, 88, 56], [180, 132, 90, 58], [540, 132, 90, 58],
    [360, 126, 120, 70], [104, 192, 78, 52], [616, 192, 78, 52], [262, 172, 108, 64], [458, 172, 108, 64],
    [62, 252, 52, 38], [658, 252, 52, 38], [164, 242, 100, 58], [556, 242, 100, 58], [360, 214, 120, 70],
    [268, 270, 96, 56], [452, 270, 96, 56], [128, 302, 70, 40], [592, 302, 70, 40], [360, 302, 92, 52],
    [208, 330, 68, 40], [512, 330, 68, 40], [300, 352, 56, 30], [420, 352, 56, 30],
  ];
  const branch = (x0: number, y0: number, mx: number, my: number, x1: number, y1: number, r: number) =>
    C.curve(x0, y0, mx, my, x1, y1, r, 2, barkD);
  lobes.forEach(([lx, ly, rx, ry], li) => {
    if (li === 9) {
      branch(360, 440, 300, 300, 150, 200, 13);
      branch(360, 440, 420, 300, 570, 200, 13);
      branch(360, 440, 340, 260, 250, 110, 11);
      branch(360, 440, 380, 260, 470, 110, 11);
      branch(360, 440, 360, 250, 362, 90, 12);
    }
    // 奥の房との間に影を落とす
    for (let y = Math.floor(ly - ry); y < ly + ry + 14; y++)
      for (let x = Math.floor(lx - rx - 6); x < lx + rx + 6; x++) {
        if (((x - lx) / (rx + 5)) ** 2 + ((y - ly - 9) / (ry + 4)) ** 2 < 1 && C.get(x, y)) C.blend(x, y, hex("#020c12", 120));
      }
    const clumps: number[][] = [];
    const n = Math.floor((rx * ry) / 62);
    for (let i = 0; i < n; i++) {
      const a = cr() * TAU, d = Math.sqrt(cr());
      clumps.push([lx + Math.cos(a) * d * (rx - 9), ly + Math.sin(a) * d * (ry - 8), 8 + cr() * 7]);
    }
    clumps.sort((a, b) => a[1] - b[1]);
    for (const [x, y, r] of clumps) {
      const v = (y - ly) / ry + (cr() - 0.5) * 0.5;
      const lo = v < -0.35 ? 3 : v < 0.2 ? 2 : v < 0.55 ? 1 : 0;
      const rm = teal.slice(lo, lo + 5);
      clump(C, x, y + 2, r, [teal[Math.max(0, lo - 1)], teal[lo]], Math.floor(cr() * 999));
      clump(C, x, y, r * 0.93, rm, Math.floor(cr() * 999));
      leaves(C, x, y, r, rm, cr, 1.5);
    }
  });
  // 内側から漏れる黄金の光(ディザ)
  const tealIdx = new Map(teal.map((c, i) => [c, i]));
  for (let y = 0; y < 440; y++) {
    for (let x = 0; x < 720; x++) {
      const i = tealIdx.get(C.get(x, y));
      if (i === undefined) continue;
      const d = Math.hypot((x - 360) / 250, (y - 300) / 165);
      const k = (1 - d) * 1.5 + (noise2(x / 34, y / 24, 91) - 0.55) * 1.1;
      if (k > hash2(x >> 1, y >> 1, 92) * 0.55 + 0.18) C.set(x, y, goldRamp[Math.min(7, i + (d < 0.35 && i > 2 ? 1 : 0))]);
    }
  }
  for (let i = 0; i < 900; i++) {
    const x = cr() * 720;
    const y = cr() * 440;
    if (!C.get(x, y)) continue;
    const c = cr() < 0.6 ? hex("#fff8c0") : hex("#c8fff0");
    C.set(x, y, c);
    if (cr() < 0.12) {
      C.set(x - 1, y, c);
      C.set(x + 1, y, c);
      C.set(x, y - 1, c);
      C.set(x, y + 1, c);
    }
  }
  for (let i = 0; i < 48; i++) {
    const x = 60 + cr() * 600;
    let y = 434;
    while (y > 100 && !C.get(x, y)) y--;
    const len = 8 + cr() * 30;
    C.line(x, y - 2, x + cr() * 4 - 2, y + len, hex("#1a5844"));
    for (let k = 2; k < len; k += 3) C.set(x + (k % 2 ? 1 : -1), y + k, teal[5 + Math.floor(cr() * 3)]);
    C.set(x, y + len + 1, hex("#fff6b0"));
    C.set(x, y + len + 2, hex("#fff6b0"));
  }
  C.outline(hex("#03141a"));
  return { trunk: spr(T, cx, 288), canopy: spr(C, 360, 440) };
}

// ====================== 空の要素 ======================
export function makeCloudLayer(seed: number, rm: number[], count: number, size: number) {
  const rng = mulberry32(seed);
  const W = 512, H = 384;
  const p = new Pix(W, H);
  for (let i = 0; i < count; i++) {
    const cx = rng() * W;
    const cy = rng() * H;
    const n = 4 + Math.floor(rng() * 5);
    for (let k = 0; k < n; k++) {
      const r = size * (0.45 + rng() * 0.6);
      const x = cx + (k - n / 2) * size * 0.65 + rng() * 6;
      const y = cy - Math.sin((k / Math.max(1, n - 1)) * Math.PI) * size * 0.4 + rng() * 4;
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
        if (x + ox + r < 0 || x + ox - r > W || y + oy + r < 0 || y + oy - r > H) continue;
        p.ball(x + ox, y + oy, r * 1.15, r * 0.75, rm, 1.2, y + oy + r * 0.35);
      }
    }
  }
  return p.canvas();
}

export function makeIsland(seed: number, w: number) {
  const rng = mulberry32(seed);
  const h = Math.round(w * 1.15);
  const p = new Pix(w, h);
  const rock = ramp("#1e1830", "#2e2644", "#443a5c", "#5c5074", "#766a8c");
  const top = h * 0.38;
  const pts: number[][] = [[1, top]];
  for (let i = 0; i <= 8; i++) {
    const x = 1 + ((w - 2) * i) / 8;
    const d = Math.sin((i / 8) * Math.PI);
    pts.push([x, top + d * h * 0.5 + rng() * h * 0.12]);
  }
  pts.push([w - 1, top]);
  p.poly(pts, rock[2]);
  for (let i = 0; i < w; i++) {
    const x = rng() * w;
    const y = top + rng() * h * 0.4;
    if (p.get(x, y)) p.line(x, y, x + rng() * 3 - 1, y + rng() * 10, rock[rng() < 0.5 ? 1 : 3]);
  }
  p.ellipse(w / 2, top, w / 2 - 1, h * 0.08, hex("#3e7a4a"));
  p.ellipse(w / 2, top - 1, w / 2 - 3, h * 0.06, hex("#5aa45a"));
  for (let i = 0; i < 3 + w / 14; i++) {
    const x = w * 0.15 + rng() * w * 0.7;
    p.ball(x, top - 4 - rng() * 3, 3 + rng() * w * 0.05, 3 + rng() * w * 0.05, ramp("#1a4a36", "#2a6a42", "#46905a"));
  }
  if (rng() < 0.6) {
    const x = w * 0.3 + rng() * w * 0.4;
    p.rect(x, top - h * 0.22, Math.max(3, w * 0.06), h * 0.2, hex("#a8a4c0"));
    p.poly([[x - 2, top - h * 0.22], [x + w * 0.03, top - h * 0.32], [x + w * 0.06 + 2, top - h * 0.22]], hex("#4a5a9a"));
    p.set(x + 1, top - h * 0.14, hex("#ffd060"));
  }
  const wx = w * 0.62;
  for (let y = top + 1; y < h - 2; y++) {
    if ((y & 3) !== 0) p.set(wx, y, hex("#bfe4ff", 220));
    p.set(wx + 1, y, hex("#7ab4ee", 200));
  }
  p.outline(hex("#14102a"));
  return p.canvas();
}

export function makeAirship() {
  const p = new Pix(64, 44);
  p.ball(32, 13, 28, 12, ramp("#5a3a30", "#8a6048", "#b88a62", "#e0b886", "#f8dcae"));
  for (const x of [16, 32, 48]) p.line(x, 3, x, 23, hex("#7a4a34"));
  p.poly([[1, 6], [8, 13], [1, 21]], hex("#9a3040"));
  p.line(20, 23, 22, 32, hex("#3a2418"));
  p.line(44, 23, 42, 32, hex("#3a2418"));
  p.poly([[14, 31], [50, 31], [54, 30], [46, 40], [20, 40]], hex("#6a3c22"));
  p.rect(14, 31, 38, 2, hex("#c89040"));
  for (const x of [24, 31, 38]) p.rect(x, 34, 3, 3, hex("#ffd870"));
  p.rect(9, 33, 6, 2, hex("#5a5060"));
  p.outline(hex("#14081a"));
  return p.canvas();
}

/** 背に遺跡を乗せた天鯨(右向き・6フレーム) */
export function makeWhale() {
  const frames: HTMLCanvasElement[] = [];
  const skin = ramp("#0b0f30", "#141d4e", "#1e2d6c", "#2a438c", "#3c60ac", "#5c88cc", "#86b4e8");
  const belly = ramp("#4a4a7a", "#78749e", "#a8a0c4", "#d4cce4", "#f6efff");
  for (let f = 0; f < 6; f++) {
    const ph = (f / 6) * TAU;
    const p = new Pix(280, 170);
    const X0 = 40, LEN = 220;
    const sy = (t: number) => 92 + Math.sin(ph - t * 3.2) * (1 - t) * (1 - t) * 18;
    const rad = (t: number) => {
      if (t < 0.12) return 4 + t * 34;
      if (t < 0.74) {
        const k = (t - 0.12) / 0.62;
        return 8 + 28 * k * k * (3 - 2 * k);
      }
      const k = (t - 0.74) / 0.26;
      return 36 * Math.sqrt(Math.max(0, 1 - k * k * 0.93));
    };
    const flap = Math.sin(ph) * 14;
    const tx = X0 + 4, ty = sy(0);
    p.poly([[tx + 8, ty - 3], [tx - 16, ty - 16 + flap * 0.6], [tx - 36, ty - 30 + flap], [tx - 20, ty - 6 + flap * 0.6], [tx - 16, ty + flap * 0.4], [tx - 38, ty + 22 + flap], [tx - 14, ty + 14 + flap * 0.6], [tx + 8, ty + 4]], skin[2]);
    p.line(tx - 36, ty - 30 + flap, tx + 6, ty - 3, skin[4]);
    for (let x = X0; x <= X0 + LEN; x++) {
      const t = (x - X0) / LEN;
      const r = rad(t), cy = sy(t);
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r * 1.08); y++) {
        const v = (y - cy) / r;
        const dither = (hash2(x, y, 5) - 0.5) * 0.12;
        if (v > 0.3 + Math.sin(t * 5) * 0.06) {
          if (v > 1.08) continue;
          let i = Math.floor((1.25 - v + dither) * 4.6);
          if ((y - Math.round(cy)) % 4 === 0 && t > 0.3 && t < 0.95) i -= 1;
          p.set(x, y, belly[clamp(i, 0, 4)]);
        } else {
          if (v < -1) continue;
          const lit = 0.56 - v * 0.42 - Math.max(0, -v - 0.82) * 1.6 + (noise2(x / 9, y / 7, 9) - 0.5) * 0.22 + dither;
          p.set(x, y, skin[clamp(Math.floor(lit * 6.4), 0, 6)]);
        }
      }
    }
    const t1 = 0.66, fx = X0 + t1 * LEN, fy = sy(t1) + rad(t1) * 0.45;
    const fin = Math.sin(ph + 1) * 12;
    p.poly([[fx + 10, fy], [fx - 14, fy + 30 + fin * 0.6], [fx - 52, fy + 52 + fin], [fx - 34, fy + 32 + fin * 0.6], [fx - 16, fy + 8]], skin[2]);
    p.line(fx + 10, fy, fx - 14, fy + 30 + fin * 0.6, skin[5]);
    p.line(fx - 14, fy + 30 + fin * 0.6, fx - 52, fy + 52 + fin, skin[5]);
    const ex = X0 + 0.87 * LEN, ey = sy(0.87) + 6;
    p.ellipse(ex, ey, 4, 3, hex("#050818"));
    p.set(ex + 1, ey - 1, hex("#c8fcff"));
    p.set(ex + 2, ey - 1, hex("#ffffff"));
    p.line(ex - 5, ey - 4, ex + 4, ey - 4, skin[0]);
    p.line(X0 + LEN - 2, sy(1) + 6, X0 + 0.8 * LEN, sy(0.8) + 17, skin[0]);
    // 星座の光
    const glow = hex("#8ffcff");
    for (let k = 0; k < 16; k++) {
      const t = 0.2 + k * 0.042;
      const x = X0 + t * LEN, y = sy(t) - rad(t) * (0.1 + 0.3 * Math.abs(Math.sin(k * 2.3)));
      p.set(x, y, glow);
      if (k % 3 === 0) {
        p.set(x + 1, y, glow);
        p.set(x, y + 1, glow);
        p.set(x + 1, y + 1, hex("#ffffff"));
      }
    }
    // 背の遺跡と樹
    const by = (t: number) => sy(t) - rad(t) + 3;
    const stone = STONE;
    const hx = X0 + 0.52 * LEN, hy = by(0.52);
    p.rect(hx - 7, hy - 30, 14, 31, stone[3]);
    p.rect(hx + 2, hy - 30, 5, 31, stone[2]);
    p.poly([[hx - 10, hy - 30], [hx, hy - 46], [hx + 10, hy - 30]], hex("#4a5ab0"));
    p.line(hx - 10, hy - 30, hx, hy - 46, hex("#8a9ae8"));
    p.rect(hx - 2, hy - 22, 4, 7, hex("#ffd870"));
    p.rect(hx - 2, hy - 9, 4, 8, hex("#1a1430"));
    for (const [t, h] of [[0.42, 14], [0.63, 18], [0.69, 10]]) {
      const x = X0 + t * LEN;
      p.rect(x, by(t) - h, 4, h + 1, stone[3]);
      p.rect(x - 1, by(t) - h - 2, 6, 3, stone[4]);
    }
    const trx = X0 + 0.34 * LEN, try_ = by(0.34);
    p.taper(trx, try_ + 2, trx, try_ - 14, 2.5, 1.5, BARK);
    const leafR = ramp("#0e3a3a", "#1a5a4c", "#2c8460", "#56b878", "#a8e890");
    p.ball(trx, try_ - 18, 11, 8, leafR, 1);
    p.ball(trx - 8, try_ - 12, 7, 5, leafR, 1);
    p.ball(trx + 8, try_ - 13, 7, 5, leafR, 1);
    for (const t of [0.46, 0.58, 0.74]) p.ball(X0 + t * LEN, by(t), 6, 3.5, leafR, 1);
    p.outline(hex("#070a22"));
    frames.push(p.canvas());
  }
  return frames;
}
