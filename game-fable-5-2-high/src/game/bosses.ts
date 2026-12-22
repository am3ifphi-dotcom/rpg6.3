// 巨大ボス: 複数パーツを実行時に組み上げ、呼吸・うねり・回転で「生きた巨像」にする
import { Pix, P, hex, ramp, bayer, fbm, rng, clamp, glow, Paint, TAU } from './pix';
import { OUT } from './sprites';

type Ctx = CanvasRenderingContext2D;
export interface BossOpt { white?: boolean; atk?: number; phase?: number }
export interface Boss { draw: (ctx: Ctx, x: number, y: number, t: number, o: BossOpt) => void; core: number[]; mouth: number[]; h: number }
interface Part { c: HTMLCanvasElement; w: HTMLCanvasElement }
const part = (p: Pix): Part => ({ c: p.canvas(), w: p.white().canvas() });
const dp = (ctx: Ctx, p: Part, x: number, y: number, white?: boolean) => ctx.drawImage(white ? p.w : p.c, Math.round(x), Math.round(y));
const dpf = (ctx: Ctx, p: Part, x: number, y: number, white?: boolean) => { ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(white ? p.w : p.c, 0, 0); ctx.restore(); };

// ------------------------------------------------------------ 苔むす森の主 エルドラ
function eldra(): Boss {
  const S = 0.72, rd = rng(5);
  const fur = P('#b8f8d8 #58ac90 #307470 #1e485c #142c48 #0c1a32'), moss = P('#d8ff90 #88d060 #489858 #2a6850'), mane = P('#f4fff4 #b8f8d8 #78d0a8 #48a088');
  const pt: Paint = (x, y) => {
    const m = fbm(x * 0.06, y * 0.13, 9);
    if (m > 0.58 && y < 64) return ramp(moss, clamp((m - 0.58) * 3 + (y - 14) / 90, 0, 1), x, y);
    return ramp(fur, clamp((y - 16) / 86 + (fbm(x * 0.09, y * 0.09, 3) - 0.5) * 0.7, 0, 1), x, y);
  };
  const dk: Paint = (x, y) => ramp(fur.slice(3), clamp((y - 50) / 80, 0, 1), x, y);
  const lb = (p: Pix, a: number, b: number, c: number, d: number, r0: number, r1: number, q: Paint) => p.limb(a * S, b * S, c * S, d * S, r0 * S, r1 * S, q);
  const el = (p: Pix, a: number, b: number, rx: number, ry: number, q: Paint) => p.ell(a * S, b * S, rx * S, ry * S, q);
  const hoof = hex('#0c1a32');
  const B = new Pix(180, 140);
  lb(B, 74, 104, 66, 146, 8, 4.5, dk); lb(B, 66, 146, 72, 182, 4.5, 3.2, dk); B.rect(72 * S - 4, 131, 9, 4, hoof);
  lb(B, 158, 104, 164, 146, 7, 4.5, dk); lb(B, 164, 146, 158, 182, 4.5, 3.2, dk); B.rect(158 * S - 4, 131, 9, 4, hoof);
  B.curve(36 * S, 74 * S, 14 * S, 66 * S, 12 * S, 96 * S, 5 * S, 1.5 * S, pt);
  el(B, 62, 86, 30, 32, pt); el(B, 104, 88, 54, 30, pt); el(B, 146, 88, 32, 38, pt);
  lb(B, 52, 98, 42, 144, 10, 5.5, pt); lb(B, 42, 144, 52, 182, 5.5, 3.8, pt); B.rect(52 * S - 5, 131, 10, 4, hoof);
  lb(B, 138, 106, 146, 146, 9, 5.5, pt); lb(B, 146, 146, 138, 182, 5.5, 3.8, pt); B.rect(138 * S - 5, 131, 10, 4, hoof);
  lb(B, 156, 76, 184, 36, 23, 14, pt);
  for (let i = 0; i < 20; i++) { const mx = 178 - i * 1.5 + rd() * 16, my = 42 + i * 5, mr = 5 + rd() * 4; el(B, mx, my, mr, mr, (x, y) => ramp(mane, clamp(0.3 + (y - my * S) / (mr * 2) + rd() * 0.3, 0, 1), x, y)); }
  for (let a = 0; a < TAU * 2.3; a += 0.1) { const rr = 1.5 + a * 1.25; B.px(100 * S + Math.cos(a) * rr, 86 * S + Math.sin(a) * rr * 0.85, hex('#a8fff0')); }
  for (const [dx, dy] of [[-22, -6], [22, 4], [-16, 12], [18, -12]]) B.disc(100 * S + dx, 86 * S + dy, 1.2, hex('#a8fff0'));
  for (let i = 0; i < 10; i++) { const vx = (64 + i * 8) * S, len = 5 + rd() * 12; for (let k = 0; k < len; k++) B.px(vx + Math.sin(k * 0.6 + i), 113 * S + k, k > len - 2 ? hex('#ffa0e8') : hex('#2a6850')); }
  B.outline(OUT);

  const Hd = new Pix(132, 112), tips: number[][] = [], horn = P('#fffbe8 #e0d8c0 #a8a8a0 #607880');
  const antler = (x: number, y: number, ang: number, len: number, r: number, d: number) => {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    Hd.limb(x, y, x2, y2, r, r * 0.72, (px, py) => ramp(horn, clamp(0.25 + (px - x) / 16 + (py % 5) * 0.06, 0, 1), px, py));
    if (d > 0) { antler(x2, y2, ang - 0.5 - rd() * 0.25, len * 0.74, r * 0.72, d - 1); antler(x2, y2, ang + 0.36 + rd() * 0.25, len * 0.66, r * 0.68, d - 1); }
    else { tips.push([x2, y2]); Hd.disc(x2, y2, 1.6, hex('#a8fff0')); }
  };
  antler(31, 72, -2.0, 21, 2.6, 4); antler(39, 70, -1.12, 21, 2.6, 4);
  el(Hd, 48, 108, 14, 11, pt); lb(Hd, 56, 110, 82, 122, 9.5, 6, pt); lb(Hd, 52, 118, 76, 127, 5, 3.5, dk);
  Hd.poly([[38 * S, 102 * S], [22 * S, 90 * S], [36 * S, 109 * S]], pt);
  Hd.rect(56 * S, 105 * S, 3, 2, hex('#e8fff8')); Hd.px(56 * S - 1, 105 * S, hoof); Hd.px(56 * S + 3, 105 * S + 1, hoof);
  Hd.disc(84 * S, 121 * S, 1.8, hoof);
  for (let i = 0; i < 7; i++) { const bx = (54 + i * 4) * S, len = 4 + rd() * 8; for (let k = 0; k < len; k++) Hd.px(bx + Math.sin(k * 0.7) * 0.8, 128 * S + k, k > len - 2 ? hex('#a8fff0') : hex('#489858')); }
  Hd.outline(OUT);
  const pb = part(B), ph = part(Hd);
  const self: Boss = {
    h: 186, core: [0, -70], mouth: [90, -110],
    draw(ctx, x, y, t, o) {
      const bob = Math.round(Math.sin(t * 0.04) * 1.5), a = o.atk ? Math.sin(o.atk * Math.PI) : 0;
      const bx = Math.round(x - 75 + a * 8), by = Math.round(y - 136 + bob);
      const hx = bx + 105 + Math.round(Math.sin(t * 0.027) * 2 + a * 16), hy = by - 60 + Math.round(Math.sin(t * 0.04 - 0.9) * 2.5 + a * 14);
      dp(ctx, pb, bx, by, o.white); dp(ctx, ph, hx, hy, o.white);
      if (!o.white) {
        glow(ctx, hx + 56 * S + 1, hy + 105 * S + 1, 8, '#b0ffe8', 0.9);
        tips.forEach(([tx, ty], i) => { if (i % 2 === 0) glow(ctx, hx + tx, hy + ty, 7, '#60ffd8', 0.5 + Math.sin(t * 0.07 + i) * 0.3); });
        glow(ctx, bx + 100 * S, by + 86 * S, 18, '#40e0c0', 0.3 + Math.sin(t * 0.05) * 0.15);
      }
      self.mouth = [hx + 84 * S - x, hy + 122 * S - y]; self.core = [bx + 75 - x, by + 62 - y];
    },
  };
  return self;
}

// ------------------------------------------------------------ 骸竜 ヴァルガノス
function valganos(): Boss {
  const bone = P('#fffbe8 #efdcc0 #c8a8a0 #96788c #5e4868');
  const bp = (lx: number, w = 60): Paint => (x, y) => ramp(bone, clamp(0.25 + (x - lx) / w + (fbm(x * 0.22, y * 0.22, 4) - 0.5) * 0.75, 0, 1), x, y);
  const dkb: Paint = (x, y) => ramp(bone.slice(2), clamp(0.3 + (fbm(x * 0.2, y * 0.2, 2) - 0.5), 0, 1), x, y);
  const base = new Pix(250, 118);
  base.curve(18, 110, 20, 60, 46, 84, 5, 1.2, bp(10, 40));
  base.limb(118, 46, 138, 78, 4.5, 3.5, dkb); base.limb(138, 78, 146, 104, 3.5, 2.8, dkb);
  base.curve(62, 110, 68, 44, 124, 38, 9, 7.5, bp(60, 70));
  for (let i = 0; i < 9; i++) { const u = i / 8, v = 1 - u, sx = v * v * 62 + 2 * v * u * 68 + u * u * 124, sy = v * v * 110 + 2 * v * u * 44 + u * u * 38; base.poly([[sx - 5, sy - 5], [sx - 9 + u * 6, sy - 15 - u * 2], [sx - 1, sy - 8]], bone[1]); }
  for (let i = 0; i < 6; i++) { const sx = 70 + i * 9, sy = 86 - i * 8; base.curve(sx, sy, sx + 32, sy + 2, sx + 24, sy + 36 - i * 2, 3, 1, bp(sx, 34)); }
  base.disc(105, 80, 6.5, hex('#ff50c0')); base.disc(105, 80, 4, hex('#ffc0f0')); base.disc(104, 79, 1.5, hex('#ffffff'));
  base.limb(122, 42, 152, 70, 5.5, 4.2, bp(120, 40)); base.limb(152, 70, 164, 102, 4.2, 3.2, bp(140, 30));
  for (const [cx, cy] of [[174, 109], [178, 104], [170, 112]]) base.limb(164, 103, cx, cy, 2, 0.8, bone[0]);
  base.outline(OUT);
  const sand = P('#fff0b8 #f4c070 #d09850 #a06c44');
  base.ell(125, 113, 116, 9, (x, y) => (y > 114 ? 0 : ramp(sand, clamp(0.2 + (y - 104) / 14 + (x - 20) / 400, 0, 1), x, y)));

  const wing = (dark: boolean) => {
    const b = new Pix(126, 122), rx = 118, ry = 114, angs = [0.18, 0.55, 0.93, 1.32], lens = [98, 110, 106, 90];
    const tp = angs.map((a, i) => [rx - Math.cos(a) * lens[i], ry - Math.sin(a) * lens[i]]);
    for (let i = 0; i < 4; i++) b.limb(rx, ry, tp[i][0], tp[i][1], 2.8, 0.8, dark ? dkb : bp(20, 100));
    b.outline(OUT);
    const m = new Pix(126, 122), mem = P(dark ? '#6a3088 #44206a #2c1248' : '#c060d8 #8838a8 #582470 #381850');
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = tp[i], [qx, qy] = tp[i + 1], mx = ((ax + qx) / 2) * 0.7 + rx * 0.3, my = ((ay + qy) / 2) * 0.7 + ry * 0.3;
      m.poly([[rx, ry], [ax, ay], [mx, my], [qx, qy]], (x, y) => (fbm(x * 0.11, y * 0.11, 7 + i) > 0.34 ? ramp(mem, clamp(1 - Math.hypot(x - rx, y - ry) / 105 + (bayer(x, y) - 0.5) * 0.1, 0, 1), x, y) : 0));
    }
    m.blit(b, 0, 0);
    return part(m);
  };
  const wFar = wing(true), wNear = wing(false);
  const vert = [6, 5, 4].map((r) => { const p = new Pix(18, 22); p.poly([[6, 9], [8, 1], [11, 9]], bone[0]); p.disc(9, 13, r, bp(4, 12)); p.px(9, 13, bone[3]); return part(p.outline(OUT)); });
  const head = new Pix(78, 52);
  head.curve(18, 16, 8, 4, 1, 10, 3.6, 1, bp(0, 30)); head.curve(24, 13, 18, 2, 7, 1, 3, 1, bp(0, 30));
  head.ell(22, 23, 13, 10, bp(8, 40));
  head.poly([[26, 13], [64, 21], [70, 27], [62, 31], [28, 32]], bp(20, 60));
  head.ell(33, 21, 4.5, 3.5, hex('#1c0c2c')); head.px(33, 21, hex('#ff60d0')); head.px(34, 21, hex('#ffc0f0'));
  head.px(66, 25, hex('#1c0c2c')); head.px(64, 24, hex('#1c0c2c'));
  for (let x = 36; x < 66; x += 5) head.poly([[x, 31], [x + 2, 37], [x + 4, 31]], bone[0]);
  for (let i = 0; i < 4; i++) head.px(40 + i * 6, 22 + (i % 2), bone[3]);
  head.outline(OUT);
  const jaw = new Pix(62, 24);
  jaw.poly([[2, 6], [46, 9], [50, 13], [42, 17], [4, 14]], bp(0, 60));
  for (let x = 14; x < 46; x += 5) jaw.poly([[x, 9], [x + 2, 3], [x + 4, 9]], bone[0]);
  jaw.outline(OUT);
  const pBase = part(base), pHead = part(head), pJaw = part(jaw);
  const self: Boss = {
    h: 180, core: [-20, -30], mouth: [110, -140],
    draw(ctx, x, y, t, o) {
      const a = o.atk ? Math.sin(o.atk * Math.PI) : 0, br = Math.sin(t * 0.035);
      dp(ctx, wFar, x - 2 - 118 - 16, y - 70 - 114 - 4 + br * 3, o.white);
      dp(ctx, wNear, x - 2 - 118 + 12, y - 70 - 114 + 18 - br * 3, o.white);
      dp(ctx, pBase, x - 125, y - 114, o.white);
      let hx = 0, hy = 0;
      const N = 11;
      for (let i = 1; i <= N; i++) {
        const u = i / N;
        hx = x - 2 + u * 64 + Math.sin(u * 3.2 + t * 0.03) * 9 * u + a * u * u * 50;
        hy = y - 70 - u * 78 + Math.cos(u * 4 + t * 0.025) * 5 * u + a * u * u * 56;
        if (i < N) dp(ctx, vert[i < 4 ? 0 : i < 8 ? 1 : 2], hx - 9, hy - 13, o.white);
      }
      const open = 1 + Math.max(0, br) * 2 + a * 11;
      dp(ctx, pJaw, hx, hy + 2 + open, o.white);
      dp(ctx, pHead, hx - 14, hy - 26, o.white);
      if (!o.white) {
        glow(ctx, hx + 19, hy - 5, 10, '#ff60d0', 0.8 + br * 0.2);
        glow(ctx, x - 20, y - 34, 20, '#ff40c0', 0.55 + Math.sin(t * 0.09) * 0.25);
        if (a > 0.3) glow(ctx, hx + 44, hy + 8, 16, '#c040ff', a);
      }
      self.mouth = [hx + 46 - x, hy + 8 - y]; self.core = [-20, -34];
    },
  };
  return self;
}

// ------------------------------------------------------------ 星喰み アル=ゼノス
function zenos(): Boss {
  const cs = P('#6a44b8 #44288e #2a1664 #180c42 #0c0626'), gold = P('#fffbd0 #ffe080 #e0a040 #a06030');
  const cosmic: Paint = (x, y) => {
    const k = (Math.imul(x, 7919) + Math.imul(y, 104729)) >>> 0;
    if (k % 47 === 0) return hex('#ffffff');
    if (k % 31 === 0) return hex('#b890ff');
    return ramp(cs, clamp(fbm(x * 0.05, y * 0.05, 8) * 1.2 - 0.05, 0, 1), x, y);
  };
  const gp: Paint = (x, y) => ramp(gold, clamp(0.2 + ((x + y) % 9) / 14 + (fbm(x * 0.3, y * 0.3, 1) - 0.5) * 0.4, 0, 1), x, y);
  const T = new Pix(144, 178);
  T.poly([[30, 60], [52, 48], [92, 48], [114, 60], [130, 78], [116, 88], [100, 80], [94, 122], [110, 174], [34, 174], [50, 122], [44, 80], [28, 88], [14, 78]], cosmic);
  T.rect(66, 42, 12, 8, cosmic);
  T.rim(hex('#b8d0ff'), -1, 0); T.rim(hex('#7088e8'), 1, 0);
  T.poly([[14, 78], [4, 54], [32, 60]], gp); T.poly([[130, 78], [140, 54], [112, 60]], gp);
  for (let x = 50; x <= 94; x++) { T.px(x, 49 + Math.abs(x - 72) * 0.12, gold[1]); T.px(x, 50 + Math.abs(x - 72) * 0.12, gold[2]); }
  T.disc(72, 84, 10.5, hex('#05020f'));
  for (let a = 0; a < TAU; a += 0.05) T.px(72 + Math.cos(a) * 11.5, 84 + Math.sin(a) * 11.5, gold[1]);
  T.disc(72, 84, 4.5, hex('#fff4c0')); T.disc(72, 84, 2.5, hex('#ffffff'));
  for (let k = 0; k < 4; k++) for (const d of [-1, 1]) T.limb(72 + d * 13, 78 + k * 5, 72 + d * (24 - k * 2), 74 + k * 8, 0.5, 0.5, gold[2]);
  for (let y = 100; y < 160; y += 9) T.px(72, y, gold[1]);
  T.ell(72, 34, 9, 13, (x, y) => ramp(P('#ffffff #ececff #b4b4e4 #7c7cbc'), clamp(0.1 + (x - 64) / 24 + (y - 22) / 70, 0, 1), x, y));
  T.rect(71, 27, 2, 13, hex('#ff40c0')); T.px(70, 33, hex('#ff40c0')); T.px(73, 33, hex('#ff40c0')); T.rect(71, 32, 2, 3, hex('#ffffff'));
  T.curve(64, 26, 52, 20, 50, 3, 3, 0.8, gp); T.curve(80, 26, 92, 20, 94, 3, 3, 0.8, gp); T.curve(72, 22, 72, 14, 72, 5, 2, 0.6, gp);
  T.outline(hex('#0a0420'));
  for (let y = 124; y < T.h; y++) for (let x = 0; x < T.w; x++) if (bayer(x, y) < (y - 124) / 44) T.clr(x, y);

  const wingP = (angs: number[], lens: number[]) => {
    const p = new Pix(164, 152), rx = 6, ry = 96, wc = P('#ffffff #e0f6ff #98ccff #7890f4 #6850c8');
    angs.forEach((a, i) => {
      const L = lens[i], c = Math.cos(a), s = Math.sin(a), w = 6.5;
      p.poly([[rx, ry], [rx + c * L * 0.35 - s * w, ry + s * L * 0.35 + c * w], [rx + c * L, ry + s * L], [rx + c * L * 0.35 + s * w, ry + s * L * 0.35 - c * w]],
        (x, y) => ramp(wc, clamp((Math.hypot(x - rx, y - ry) / L) * 0.85 + (i % 2) * 0.14 + ((x * s - y * c) > (rx * s - ry * c) ? 0.12 : 0), 0, 1), x, y));
    });
    return part(p.outline(hex('#28104e')));
  };
  const wUp = wingP([-1.28, -1.02, -0.76, -0.5, -0.24, 0.02], [100, 126, 142, 136, 116, 92]);
  const wLo = wingP([0.3, 0.56, 0.82, 1.08], [84, 92, 80, 60]);
  const hp = new Pix(48, 58);
  for (let i = 0; i < 4; i++) { const a = -1.98 + i * 0.27, fx = 24 + (i - 1.5) * 5.5, tx = fx + Math.cos(a) * 21, ty = 32 + Math.sin(a) * 21; hp.limb(fx, 32, tx, ty, 3, 1.6, cosmic); hp.disc(tx, ty, 1.3, gold[1]); }
  hp.limb(13, 38, 3, 29, 3, 1.5, cosmic); hp.disc(3, 29, 1.3, gold[1]);
  hp.ell(24, 39, 11.5, 11, cosmic);
  hp.rim(hex('#b8d0ff'), -1, 0); hp.rim(hex('#7088e8'), 1, 0);
  hp.ell(24, 39, 5, 3, hex('#ffffff')); hp.disc(24, 39, 2, hex('#ff40c0')); hp.px(24, 39, hex('#30082c'));
  hp.outline(hex('#0a0420'));
  const haloP = (cols: number[]) => {
    const p = new Pix(200, 200);
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) {
      const d = Math.hypot(x - 100, y - 100), a = Math.atan2(y - 100, x - 100);
      if (d > 88 && d < 94) p.px(x, y, ramp(cols, clamp(0.5 + Math.sin(a * 6) * 0.45, 0, 1), x, y));
      else if (d > 96 && d < 97.4) p.px(x, y, cols[2]);
      else if (d > 72 && d < 73.6) p.px(x, y, cols[1]);
      else if (d > 76 && d < 86 && ((((a + TAU) * 24) / TAU) % 1) < 0.14) p.px(x, y, cols[1]);
      else if (d > 78 && d < 84 && ((((a + TAU) * 6) / TAU + 0.5) % 1) < 0.1) p.px(x, y, cols[0]);
    }
    return part(p);
  };
  const halo1 = haloP(gold), halo2 = haloP(P('#fff0f0 #ff80a0 #e03068 #901848'));
  const pT = part(T), pH = part(hp);
  const self: Boss = {
    h: 196, core: [0, -104], mouth: [0, -156],
    draw(ctx, x, y, t, o) {
      const ph2 = (o.phase || 0) > 0, a = o.atk ? Math.sin(o.atk * Math.PI) : 0;
      const cx = Math.round(x), cy = Math.round(y - 104 + Math.sin(t * 0.03) * 3);
      dp(ctx, ph2 ? halo2 : halo1, cx - 100, cy - 112, o.white);
      if (!o.white) for (let i = 0; i < 16; i++) {
        const an = (i / 16) * TAU + t * (ph2 ? 0.016 : 0.007), sx = Math.round(cx + Math.cos(an) * 106), sy = Math.round(cy - 12 + Math.sin(an) * 106);
        ctx.fillStyle = ph2 ? '#ff80a0' : '#ffe080'; ctx.fillRect(sx - 1, sy - 2, 3, 5); ctx.fillRect(sx - 2, sy - 1, 5, 3);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy - 1, 1, 3);
      }
      const wv = Math.sin(t * 0.04) * 3, sp = ph2 ? 6 : 0;
      dp(ctx, wLo, cx + 8, cy - 100 - wv + sp, o.white); dpf(ctx, wLo, cx - 8, cy - 100 - wv + sp, o.white);
      dp(ctx, wUp, cx + 8, cy - 114 + wv - sp, o.white); dpf(ctx, wUp, cx - 8, cy - 114 + wv - sp, o.white);
      dp(ctx, pT, cx - 72, cy - 84, o.white);
      const hx = 80 + Math.sin(t * 0.035) * 4 + a * 34, hy = -34 + Math.cos(t * 0.03) * 5 + a * 30;
      dp(ctx, pH, cx + hx - 24, cy + hy, o.white); dpf(ctx, pH, cx - hx + 24, cy + hy + Math.sin(t * 0.045) * 3, o.white);
      if (!o.white) {
        const pu = 0.6 + Math.sin(t * 0.1) * 0.3;
        glow(ctx, cx, cy, 44, ph2 ? '#ff4080' : '#ff60c0', 0.35 * pu); glow(ctx, cx, cy, 20, '#ffd080', pu);
        glow(ctx, cx, cy - 50, 10, '#ff40c0', 0.9);
        glow(ctx, cx + hx, cy + hy + 39, 8, '#ff40c0', 0.6); glow(ctx, cx - hx, cy + hy + 39, 8, '#ff40c0', 0.6);
      }
      self.core = [0, cy - y]; self.mouth = [hx, cy + hy + 39 - y];
    },
  };
  return self;
}

const cache = new Map<string, Boss>();
export function getBoss(kind: string): Boss {
  let b = cache.get(kind);
  if (!b) { b = kind === 'eldra' ? eldra() : kind === 'valganos' ? valganos() : zenos(); cache.set(kind, b); }
  return b;
}
