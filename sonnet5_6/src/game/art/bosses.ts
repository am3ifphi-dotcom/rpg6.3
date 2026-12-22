// 巨大ボスのパーツ
import { Pix, hex, ramp, mulberry32, TAU, flipCanvas, noise2, scaleColor } from "../core";
import type { Spr } from "./props";

const spr = (p: Pix, ax: number, ay: number): Spr => ({ c: p.canvas(), ax, ay });

const ROCK = ramp("#14201c", "#24362e", "#3c5244", "#5a705a", "#829478", "#aebc98");
const MOSS = ramp("#0a2e14", "#14481c", "#24682a", "#3c8c34", "#66b446", "#a4e064");
const WOOD = ramp("#2a1808", "#4a2c12", "#70461e", "#9a662c", "#c88c3e");
const GREEN_GLOW = hex("#a8ffb0");

const ballCache = new Map<string, HTMLCanvasElement>();
export function ballSprite(r: number, rm: number[], line: number) {
  r = Math.max(1, Math.round(r));
  const key = `${r}|${rm[0]}|${rm[rm.length - 1]}|${line}`;
  let c = ballCache.get(key);
  if (!c) {
    const s = r * 2 + 3;
    const p = new Pix(s, s);
    p.ball(s / 2, s / 2, r, r, rm, 0.6);
    p.outline(line);
    c = p.canvas();
    ballCache.set(key, c);
  }
  return c;
}

/** 輪郭と岩肌を持つ岩塊 */
function boulder(P: Pix, cx: number, cy: number, rx: number, ry: number, seed: number) {
  const w = Math.ceil(rx * 2) + 4, h = Math.ceil(ry * 2) + 4;
  const t = new Pix(w, h);
  t.ball(w / 2, h / 2, rx, ry, ROCK, 0.45);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = t.get(x, y);
      if (!c) continue;
      const n = noise2(x / 5.5, y / 4.5, seed);
      const m = noise2((x - 1) / 5.5, (y - 1) / 4.5, seed);
      if (n > 0.6 && m <= 0.6) t.set(x, y, scaleColor(c, 1.3));
      else if (n > 0.6) t.set(x, y, scaleColor(c, 1.1));
      else if (n < 0.36) t.set(x, y, scaleColor(c, 0.8));
    }
  t.outline(hex("#06100a"));
  P.blit(t, Math.round(cx - w / 2), Math.round(cy - h / 2));
}

export interface GolemArt {
  torso: Spr;
  head: Spr;
  antlers: Spr;
  fist: Spr[];
  leg: Spr;
}

export function makeGolem(): GolemArt {
  const rng = mulberry32(31);
  const O = hex("#071008");
  const T = new Pix(130, 120);
  boulder(T, 65, 92, 30, 19, 1);
  boulder(T, 65, 62, 40, 36, 2);
  boulder(T, 30, 72, 13, 16, 3);
  boulder(T, 100, 72, 13, 16, 4);
  boulder(T, 46, 40, 19, 15, 5);
  boulder(T, 86, 40, 19, 15, 6);
  boulder(T, 26, 44, 23, 21, 7);
  boulder(T, 104, 44, 23, 21, 8);
  boulder(T, 46, 86, 14, 11, 9);
  boulder(T, 86, 86, 14, 11, 10);
  // 胸の空洞
  T.ellipse(65, 62, 14, 15, hex("#06100a"));
  T.ellipse(65, 62, 10, 11, hex("#14502a"));
  // ひび
  for (let i = 0; i < 16; i++) {
    let x = 20 + rng() * 90;
    let y = 30 + rng() * 70;
    if (!T.get(x, y)) continue;
    for (let k = 0; k < 9; k++) {
      x += rng() * 3 - 1.5;
      y += rng() * 2;
      if (T.get(x, y)) T.set(x, y, ROCK[0]);
    }
  }
  // 苔
  for (const [x, y, rx, ry] of [[24, 28, 20, 9], [106, 28, 20, 9], [46, 31, 13, 6], [88, 32, 14, 6], [65, 36, 10, 5]]) {
    T.ball(x, y, rx, ry, MOSS, 1.2);
    for (let i = 0; i < 9; i++) {
      const dx = x - rx + rng() * rx * 2;
      const len = 3 + rng() * 11;
      T.line(dx, y + 3, dx, y + 3 + len, MOSS[2]);
      T.set(dx, y + 3 + len, MOSS[4]);
    }
  }
  // 肩の小さな森
  const tree = (x: number, y: number, s: number) => {
    T.taper(x, y, x, y - s * 1.6, 2.4, 1.2, WOOD);
    T.ball(x, y - s * 1.9, s, s * 0.85, MOSS);
    T.ball(x - s * 0.7, y - s * 1.4, s * 0.7, s * 0.6, MOSS);
    T.ball(x + s * 0.7, y - s * 1.3, s * 0.7, s * 0.6, MOSS);
  };
  tree(14, 26, 8);
  tree(30, 22, 6);
  tree(110, 24, 9);
  tree(95, 24, 5);
  for (const [x, y] of [[36, 72], [92, 84], [80, 104]]) {
    T.rect(x, y, 2, 4, hex("#e8dcc0"));
    T.ball(x + 1, y, 4, 3, ramp("#7a1a2a", "#c83a3a", "#ff7a5a"), 0.5, y);
  }
  T.outline(O);

  const H = new Pix(56, 58);
  boulder(H, 28, 25, 21, 19, 11);
  H.taper(10, 20, 46, 20, 5, 5, [ROCK[2], ROCK[3], ROCK[4], ROCK[5]]);
  H.ellipse(18, 27, 5, 3.4, hex("#051008"));
  H.ellipse(38, 27, 5, 3.4, hex("#051008"));
  H.rect(16, 26, 5, 2, GREEN_GLOW);
  H.rect(36, 26, 5, 2, GREEN_GLOW);
  H.set(18, 26, hex("#ffffff"));
  H.set(38, 26, hex("#ffffff"));
  H.poly([[25, 25], [31, 25], [33, 36], [23, 36]], ROCK[3]);
  H.line(19, 40, 37, 40, ROCK[0], 2);
  H.ball(28, 10, 15, 7, MOSS, 1.2);
  for (let i = 0; i < 16; i++) {
    const x = 13 + rng() * 30;
    const len = 5 + rng() * 14 - Math.abs(x - 28) * 0.2;
    H.line(x, 40, x + rng() * 2 - 1, 40 + len, MOSS[2 + Math.floor(rng() * 3)]);
  }
  H.outline(O);

  const A = new Pix(150, 80);
  for (const s of [-1, 1]) {
    const X = (x: number) => 75 + s * x;
    A.curve(X(10), 76, X(40), 66, X(48), 38, 6, 3.5, WOOD);
    A.curve(X(48), 38, X(56), 20, X(70), 6, 3.5, 1.2, WOOD);
    A.curve(X(36), 58, X(30), 30, X(34), 10, 3, 1, WOOD);
    A.curve(X(48), 40, X(66), 40, X(72), 28, 2.6, 1, WOOD);
    A.curve(X(34), 30, X(22), 22, X(18), 12, 2, 0.8, WOOD);
    for (const [x, y] of [[70, 7], [34, 11], [72, 28], [18, 13], [54, 22]]) {
      A.ball(X(x), y, 6, 4.5, MOSS, 1.2);
      A.set(X(x) - 2, y - 2, GREEN_GLOW);
    }
  }
  A.outline(O);

  const fist = (moss: boolean) => {
    const F = new Pix(56, 52);
    boulder(F, 28, 23, 22, 19, 12);
    for (let i = 0; i < 4; i++) boulder(F, 13 + i * 10, 38 + (i % 2), 6, 8, 13 + i);
    boulder(F, 9, 27, 7, 9, 17);
    F.ball(28, 10, 17, 7, MOSS, 1.2);
    if (moss) for (let i = 0; i < 8; i++) F.line(14 + i * 4, 12, 14 + i * 4, 18 + rng() * 9, MOSS[2]);
    F.line(16, 24, 24, 30, ROCK[0]);
    F.line(34, 20, 38, 34, ROCK[0]);
    F.set(24, 22, GREEN_GLOW);
    F.set(25, 23, GREEN_GLOW);
    F.set(26, 23, GREEN_GLOW);
    F.outline(O);
    return spr(F, 28, 26);
  };

  const L = new Pix(40, 44);
  boulder(L, 20, 15, 13, 13, 18);
  boulder(L, 20, 31, 17, 12, 19);
  L.ball(14, 8, 9, 5, MOSS, 1.2);
  L.outline(O);

  return { torso: spr(T, 65, 108), head: spr(H, 28, 34), antlers: spr(A, 75, 76), fist: [fist(true), fist(false)], leg: spr(L, 20, 40) };
}

export interface DragonArt {
  body: Spr;
  head: Spr[];
  wingR: Spr[];
  wingL: Spr[];
}

export function makeDragon(): DragonArt {
  const O = hex("#200404");
  const red = ramp("#3a0608", "#6a0c10", "#981a16", "#c83220", "#ee582a", "#ff8c40");
  const belly = ramp("#8a4a10", "#c07820", "#eca830", "#ffd85a", "#fff4a0");
  const horn = ramp("#4a3020", "#8a6840", "#c8a870", "#f4e0b0");
  const B = new Pix(90, 84);
  B.ball(45, 40, 33, 31, red);
  B.ball(20, 60, 13, 14, red);
  B.ball(70, 60, 13, 14, red);
  for (let i = 0; i < 8; i++) {
    const y = 30 + i * 6;
    const w = 17 - Math.abs(i - 3) * 1.8;
    B.ellipse(45, y + 2, w, 3.4, belly[1]);
    B.ellipse(45, y + 1, w - 1, 2.6, belly[2]);
    B.line(45 - w + 4, y, 45 + w - 6, y, belly[3]);
  }
  for (let i = 0; i < 26; i++) {
    const a = (i * 2.4) % TAU;
    const x = 45 + Math.cos(a) * (20 + (i % 4) * 3);
    const y = 36 + Math.sin(a) * (16 + (i % 3) * 3);
    if (Math.abs(x - 45) > 16) {
      B.line(x, y, x + 2, y + 2, red[0]);
      B.line(x + 2, y + 2, x + 4, y, red[0]);
    }
  }
  for (const s of [-1, 1]) {
    B.ball(45 + s * 26, 74, 10, 7, red);
    for (const k of [-6, 0, 6]) B.poly([[45 + s * 26 + k - 2, 76], [45 + s * 26 + k + 2, 76], [45 + s * 26 + k, 83]], horn[3]);
  }
  B.outline(O);

  const head = (open: boolean) => {
    const H = new Pix(76, 72);
    for (const s of [-1, 1]) {
      const X = (x: number) => 38 + s * x;
      H.curve(X(12), 24, X(32), 16, X(33), 0, 5.5, 1, horn);
      H.curve(X(16), 30, X(34), 30, X(37), 18, 3.5, 0.8, horn);
      H.curve(X(10), 16, X(14), 4, X(10), 1, 3, 0.8, horn);
      H.poly([[X(15), 34], [X(31), 40], [X(16), 46]], red[2]);
    }
    H.ball(38, 28, 20, 17, red);
    H.ball(38, 42, 14, 13, red);
    if (open) {
      H.ellipse(38, 58, 12, 11, hex("#3a0004"));
      H.ellipse(38, 60, 8, 7, hex("#ff7a10"));
      H.ellipse(38, 61, 4, 4, hex("#fff0a0"));
      H.ball(38, 68, 11, 4, red);
      for (const k of [-9, -4, 4, 9]) H.poly([[36 + k, 49], [40 + k, 49], [38 + k, 55]], horn[3]);
      for (const k of [-7, 0, 7]) H.poly([[36 + k, 66], [40 + k, 66], [38 + k, 61]], horn[3]);
      H.ball(38, 48, 13, 5, red);
    } else {
      H.ball(38, 54, 11, 9, red);
      H.line(29, 57, 47, 57, O);
      for (const k of [-7, 7]) H.poly([[36 + k, 57], [40 + k, 57], [38 + k, 62]], horn[3]);
    }
    H.ellipse(33, 50, 2, 1.6, O);
    H.ellipse(43, 50, 2, 1.6, O);
    for (const s of [-1, 1]) {
      const X = (x: number) => 38 + s * x;
      H.poly([[X(5), 33], [X(17), 25], [X(16), 32], [X(9), 37]], hex("#ffd020"));
      H.line(X(10), 30, X(11), 34, O);
      H.line(X(4), 30, X(18), 21, red[0], 3);
    }
    H.line(38, 14, 38, 36, red[4]);
    H.poly([[34, 16], [38, 4], [42, 16]], horn[2]);
    H.outline(O);
    return spr(H, 38, 34);
  };

  const wingFrames: Spr[] = [];
  for (let f = 0; f < 8; f++) {
    const lift = Math.sin((f / 8) * TAU);
    const W = new Pix(150, 150);
    const sx = 10, sy = 80;
    const elbow = [sx + 50, sy - 36 - 20 * lift];
    const tip = [sx + 136, sy - 22 - 44 * lift];
    const f1 = [sx + 118, sy + 18 - 30 * lift];
    const f2 = [sx + 84, sy + 40 - 18 * lift];
    const f3 = [sx + 46, sy + 46 - 8 * lift];
    const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2 - 6, (a[1] + b[1]) / 2 - 12];
    const m1 = mid(tip, f1), m2 = mid(f1, f2), m3 = mid(f2, f3), m4 = mid(f3, [sx, sy + 20]);
    const membrane = [[sx, sy - 6], elbow, tip, m1, f1, m2, f2, m3, f3, m4, [sx, sy + 20]];
    W.poly(membrane, red[2]);
    W.poly([[sx, sy - 6], elbow, f3, m4, [sx, sy + 20]], red[1]);
    W.poly([elbow, tip, m1, f1], red[3]);
    for (const end of [f1, f2, f3]) {
      W.line(elbow[0], elbow[1], end[0], end[1], red[0], 2);
      W.line(elbow[0], elbow[1] - 1, end[0], end[1] - 1, red[4]);
    }
    const edge = [tip, m1, f1, m2, f2, m3, f3, m4];
    for (let i = 0; i + 1 < edge.length; i++) {
      const a = edge[i], b = edge[i + 1];
      for (let t = 0; t <= 1; t += 0.12) {
        const x = a[0] + (b[0] - a[0]) * t;
        const y = a[1] + (b[1] - a[1]) * t;
        const h = 3 + ((i * 7 + Math.floor(t * 10) + f) % 4) * 2;
        W.poly([[x - 2.4, y], [x + 2.4, y], [x + 3, y + h]], hex("#ff7a18"));
        W.set(x, y, hex("#ffe060"));
        W.set(x, y + 1, hex("#ffb030"));
      }
    }
    W.curve(sx, sy, sx + 24, sy - 24, elbow[0], elbow[1], 6, 4, red);
    W.curve(elbow[0], elbow[1], (elbow[0] + tip[0]) / 2, elbow[1] - 22, tip[0], tip[1], 4, 1.4, red);
    W.poly([[elbow[0] - 3, elbow[1] - 2], [elbow[0] + 2, elbow[1] - 14], [elbow[0] + 4, elbow[1] - 1]], horn[3]);
    W.outline(O);
    wingFrames.push(spr(W, sx, sy));
  }
  const wingL = wingFrames.map((w) => ({ c: flipCanvas(w.c), ax: w.c.width - w.ax, ay: w.ay }));
  return { body: spr(B, 45, 46), head: [head(false), head(true)], wingR: wingFrames, wingL };
}

export interface SerpentArt {
  head: HTMLCanvasElement[];
  segs: HTMLCanvasElement[];
  crest: HTMLCanvasElement[];
  tail: HTMLCanvasElement[];
}
export const ICE = ramp("#1a2c6a", "#2a4c9a", "#4478c4", "#6aa8e4", "#a4d8fa", "#e8fcff");
export const SERPENT_RADII = [15, 14, 13, 12, 11, 10, 9, 8, 7];

export function makeSerpent(): SerpentArt {
  const O = hex("#0a1438");
  const crys = ramp("#2a6ac8", "#5ab8ff", "#b0f0ff", "#ffffff");
  const H = new Pix(72, 56);
  const horn = (pts: number[][]) => {
    H.poly(pts, crys[1]);
    H.line(pts[0][0], pts[0][1], pts[1][0], pts[1][1], crys[3]);
    H.line(pts[1][0], pts[1][1], pts[2][0], pts[2][1], crys[0]);
  };
  horn([[26, 16], [0, 2], [34, 18]]);
  horn([[26, 40], [0, 54], [34, 38]]);
  horn([[22, 22], [2, 16], [28, 27]]);
  horn([[22, 34], [2, 40], [28, 29]]);
  horn([[36, 16], [20, 0], [42, 18]]);
  horn([[36, 40], [20, 56], [42, 38]]);
  H.ball(32, 28, 17, 15, ICE);
  H.ball(48, 28, 15, 11, ICE);
  H.ball(60, 28, 10, 8, ICE);
  H.line(46, 28, 68, 28, ICE[0]);
  for (const y of [20, 36]) {
    H.ellipse(43, y + (y < 28 ? 1 : -1), 5, 3.2, hex("#08102a"));
    H.ellipse(44, y + (y < 28 ? 1 : -1), 3, 2, hex("#40f8ff"));
    H.set(45, y + (y < 28 ? 0 : -2), hex("#ffffff"));
  }
  H.ellipse(65, 25, 1.6, 1.4, O);
  H.ellipse(65, 31, 1.6, 1.4, O);
  H.poly([[36, 26], [50, 28], [36, 30]], crys[2]);
  for (let x = 52; x < 66; x += 4) {
    H.set(x, 20, crys[3]);
    H.set(x, 36, crys[3]);
    H.set(x, 19, crys[3]);
    H.set(x, 37, crys[3]);
  }
  H.outline(O);
  const rotations = (src: Pix) => {
    const out: HTMLCanvasElement[] = [];
    for (let i = 0; i < 32; i++) out.push(src.rotated((i / 32) * TAU).canvas());
    return out;
  };
  const body = ramp("#08123a", "#102562", "#1a3c88", "#2858aa", "#3c7ac6", "#62a6e0");
  const segs = SERPENT_RADII.map((r, idx) => {
    const sz = r * 2 + 22;
    const p = new Pix(sz, sz);
    const c = sz / 2;
    for (const d of [-1, 1]) {
      p.poly([[c + d * r * 0.7, c - 2], [c + d * (r + 9), c + 5 + r * 0.1], [c + d * r * 0.6, c + 6]], crys[1]);
      p.line(c + d * r * 0.7, c - 2, c + d * (r + 9), c + 5 + r * 0.1, crys[2]);
    }
    p.ball(c, c + 1, r, r * 0.94, body, 0.5);
    for (let row = 0; row < 4; row++) {
      const y = c - r * 0.55 + row * r * 0.34;
      for (let k = -3; k <= 3; k++) {
        const x = c + k * 5 + (row % 2) * 2.5;
        if ((x - c) ** 2 + (y - c) ** 2 > (r * 0.82) ** 2) continue;
        p.set(x - 2, y, crys[0]);
        p.set(x - 1, y + 1, body[5]);
        p.set(x, y + 1, body[5]);
        p.set(x + 1, y, crys[0]);
      }
    }
    p.ball(c, c + r * 0.52, r * 0.66, r * 0.42, ramp("#5a90c8", "#8abce8", "#bce4fa", "#e8fcff"), 0.5);
    for (let y = 0; y < 3; y++) p.line(c - r * 0.45, c + r * 0.3 + y * 3, c + r * 0.45, c + r * 0.3 + y * 3, hex("#3c70b0"));
    p.outline(O);
    void idx;
    return p.canvas();
  });
  const crest = SERPENT_RADII.map((r) => {
    const sz = r * 2 + 20;
    const p = new Pix(sz, sz);
    const c = sz / 2;
    const spike = (x: number, y: number, h: number, w: number, lean: number) => {
      p.poly([[x - w, y], [x + lean, y - h], [x + w, y]], crys[1]);
      p.poly([[x - w, y], [x + lean, y - h], [x, y]], crys[2]);
      p.line(x, y - 1, x + lean, y - h, crys[3]);
    };
    spike(c - r * 0.32, c + 1, r * 0.6 + 2, r * 0.16 + 1, -3);
    spike(c + r * 0.32, c + 1, r * 0.6 + 2, r * 0.16 + 1, 3);
    spike(c, c + 2, r * 1.0 + 4, r * 0.2 + 1.4, 0);
    p.outline(hex("#14307a"));
    return p.canvas();
  });
  const T = new Pix(44, 44);
  for (const [a, b] of [[2, 6], [0, 22], [2, 38]]) {
    T.poly([[30, 18], [a, b], [30, 26]], crys[1]);
    T.line(30, 22, a, b, crys[3]);
  }
  T.ball(31, 22, 8, 7, ICE);
  T.outline(O);
  return { head: rotations(H), segs, crest, tail: rotations(T) };
}

export interface NoxArt {
  mass: Spr;
  eye: Spr;
  orb: HTMLCanvasElement;
}
export const VOID_RAMP = ramp("#07030e", "#12071e", "#200c34", "#32124e", "#4a1a6a");

export function makeNox(): NoxArt {
  const rng = mulberry32(666);
  const M = new Pix(240, 200);
  const spikeC = ramp("#0c0618", "#1e0e34", "#3a1a5e", "#7a2a9a");
  for (let i = 0; i < 15; i++) {
    const a = Math.PI + (i / 14) * Math.PI;
    const len = 58 + rng() * 40;
    const bx = 120 + Math.cos(a) * 45;
    const by = 100 + Math.sin(a) * 40;
    const tx = 120 + Math.cos(a) * (55 + len * 0.8);
    const ty = 100 + Math.sin(a) * (40 + len * 0.75);
    const nx = -Math.sin(a) * 8;
    const ny = Math.cos(a) * 8;
    M.poly([[bx + nx, by + ny], [tx, ty], [bx - nx, by - ny]], spikeC[1]);
    M.line(bx + nx, by + ny, tx, ty, spikeC[3]);
    M.line(bx, by, tx, ty, spikeC[2]);
  }
  M.ball(120, 104, 68, 60, VOID_RAMP);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    M.ball(120 + Math.cos(a) * 56, 104 + Math.sin(a) * 48, 14 + rng() * 10, 12 + rng() * 9, VOID_RAMP);
  }
  for (let i = 0; i < 22; i++) {
    const a = rng() * TAU;
    const x0 = 120 + Math.cos(a) * 40;
    const y0 = 104 + Math.sin(a) * 30;
    const x1 = 120 + Math.cos(a + rng() * 0.8 - 0.4) * 68;
    const y1 = 104 + Math.sin(a + rng() * 0.8 - 0.4) * 56;
    M.curve(x0, y0, (x0 + x1) / 2 + rng() * 20 - 10, (y0 + y1) / 2 + rng() * 20 - 10, x1, y1, 1.6, 0.6, hex("#8a1a8a"));
    M.set(x1, y1, hex("#ff5ae0"));
  }
  M.ellipse(120, 100, 48, 36, hex("#05010a"));
  for (let i = 0; i < 90; i++) {
    const x = 50 + rng() * 140;
    const y = 50 + rng() * 110;
    if (M.get(x, y) && (Math.abs(x - 120) > 50 || Math.abs(y - 100) > 38)) M.set(x, y, hex(rng() < 0.5 ? "#c890ff" : "#ff80c0"));
  }
  M.outline(hex("#c0209a"));

  const E = new Pix(100, 70);
  const almond: number[][] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    almond.push([4 + t * 92, 35 - Math.sin(t * Math.PI) * 30]);
  }
  for (let i = 16; i >= 0; i--) {
    const t = i / 16;
    almond.push([4 + t * 92, 35 + Math.sin(t * Math.PI) * 28]);
  }
  E.poly(almond, hex("#6a0828"));
  const inner = almond.map(([x, y]) => [50 + (x - 50) * 0.88, 35 + (y - 35) * 0.82]);
  E.poly(inner, hex("#b01a3a"));
  const inner2 = almond.map(([x, y]) => [50 + (x - 50) * 0.66, 35 + (y - 35) * 0.66]);
  E.poly(inner2, hex("#e0405a"));
  for (let i = 0; i < 16; i++) {
    const a = rng() * TAU;
    let x = 50 + Math.cos(a) * 40;
    let y = 35 + Math.sin(a) * 22;
    for (let k = 0; k < 12; k++) {
      x += (50 - x) * 0.08 + rng() * 2 - 1;
      y += (35 - y) * 0.08 + rng() * 2 - 1;
      if (E.get(x, y)) E.set(x, y, hex("#4a0420"));
    }
  }
  E.outline(hex("#ff7a50"));

  const Or = new Pix(26, 26);
  Or.ball(13, 13, 11, 11, ramp("#000000", "#06020c", "#140826", "#3a1260"));
  Or.outline(hex("#c850ff"));

  return { mass: spr(M, 120, 104), eye: spr(E, 50, 35), orb: Or.canvas() };
}
