import { Pix, P, hex, mixc, ramp, clamp, fbm, Paint, TAU } from './pix';

export const OUT = hex('#171024');

// ================= キャラクター =================
export interface Look { style: string; hair: string; hair2: string; skin: string; skin2: string; cloth: string; cloth2: string; pants: string; boots: string; acc: string }
interface Pose { bob?: number; la?: number; lb?: number; arm?: number; up?: boolean; lean?: number; shut?: boolean; wpn?: number }

export const LOOKS: Record<string, Look> = {
  rio: { style: 'hero', hair: '#c9552f', hair2: '#f29a4a', skin: '#f8d7ae', skin2: '#d99b7c', cloth: '#3567b5', cloth2: '#234282', pants: '#3b3658', boots: '#6b4030', acc: '#e8394f' },
  sera: { style: 'mage', hair: '#dccdf5', hair2: '#ffffff', skin: '#fbe0c4', skin2: '#dba58e', cloth: '#7a48b8', cloth2: '#4d2a86', pants: '#4d2a86', boots: '#3a2350', acc: '#ffd45e' },
  elder: { style: 'elder', hair: '#e8e4f0', hair2: '#ffffff', skin: '#e8c09a', skin2: '#c08f70', cloth: '#8a5a3c', cloth2: '#5e3a2a', pants: '#5e3a2a', boots: '#3a2620', acc: '#e0b050' },
  woman: { style: 'woman', hair: '#7a4a2c', hair2: '#a86c3c', skin: '#f8d7ae', skin2: '#d99b7c', cloth: '#4f9a6a', cloth2: '#2f6a50', pants: '#2f6a50', boots: '#5a3a2e', acc: '#f4e8c8' },
  child: { style: 'child', hair: '#3c3048', hair2: '#6a5a80', skin: '#f8d7ae', skin2: '#d99b7c', cloth: '#e8b040', cloth2: '#b87a28', pants: '#4a5a8a', boots: '#5a3a2e', acc: '#e8394f' },
  guard: { style: 'knight', hair: '#b8c4d8', hair2: '#f0f6ff', skin: '#e8c09a', skin2: '#c08f70', cloth: '#9aa8c0', cloth2: '#66728e', pants: '#4a4a66', boots: '#3a3a4a', acc: '#e8394f' },
  traveler: { style: 'man', hair: '#5a6a4a', hair2: '#7f9060', skin: '#e8c09a', skin2: '#c08f70', cloth: '#6a7a52', cloth2: '#48583a', pants: '#5a4a3a', boots: '#3a2a20', acc: '#d0a060' },
  nomad: { style: 'elder', hair: '#f0e0c0', hair2: '#fff8e8', skin: '#c88a60', skin2: '#9a6040', cloth: '#b84a3a', cloth2: '#7a2a2a', pants: '#7a2a2a', boots: '#3a2620', acc: '#f0d080' },
  spirit: { style: 'spirit', hair: '#eaffff', hair2: '#ffffff', skin: '#d0fff8', skin2: '#9ae8e8', cloth: '#aef4f0', cloth2: '#6ad0dc', pants: '#6ad0dc', boots: '#9ae8e8', acc: '#ffffff' },
};

function charPix(L: Look, o: Pose): Pix {
  const p = new Pix(44, 44), cx = 20, fy = 41;
  const bob = o.bob || 0, la = o.la || 0, lb = o.lb || 0, lean = o.lean || 0;
  const robe = L.style === 'mage' || L.style === 'elder' || L.style === 'woman' || L.style === 'spirit';
  const small = L.style === 'child';
  const legL = small ? 5 : 7, torH = small ? 6 : 8;
  const hipY = fy - legL, shY = hipY - torH + bob, hx = cx + lean, hy = shY - 5;
  const hair = hex(L.hair), hair2 = hex(L.hair2), skin = hex(L.skin), skin2 = hex(L.skin2), cl = hex(L.cloth), cl2 = hex(L.cloth2);
  const pants = hex(L.pants), boots = hex(L.boots), acc = hex(L.acc), steel = hex('#eef6ff'), steel2 = hex('#94a8c4'), wood = hex('#8a5a34');
  const eye = L.style === 'spirit' ? hex('#2a7a9a') : OUT;

  // --- 背面 ---
  if (L.style === 'hero' && !o.wpn) { p.limb(hx - 7, shY - 3, hx - 4, shY + 7, 0.6, 0.6, steel2); p.px(hx - 8, shY - 3, acc); p.px(hx - 7, shY - 4, acc); p.px(hx - 6, shY - 3, hex('#ffd45e')); }
  if (L.style === 'mage' || L.style === 'woman') p.rect(hx - 6, hy + 1, 3, L.style === 'mage' ? 12 : 8, hair);
  if (L.style === 'man') p.rect(hx - 8, shY + 1, 5, 7, wood);

  // --- 脚 / ローブ ---
  if (!robe) {
    p.limb(cx - 1, hipY, cx - 1 + la, fy - 2, 1.3, 1.1, mixc(pants, OUT, 0.4)); p.rect(cx - 2 + la, fy - 1, 4, 2, mixc(boots, OUT, 0.35));
    p.limb(cx + 1, hipY, cx + 1 + lb, fy - 2, 1.3, 1.1, pants); p.rect(cx + lb, fy - 1, 4, 2, boots);
  } else {
    const top = shY + 5;
    for (let y = top; y <= fy - 1; y++) {
      const k = (y - top) / (fy - 1 - top), hw = 4 + k * 2.6, sw = Math.round(la * 0.3 * k), x0 = Math.round(cx - hw + sw), x1 = Math.round(cx + hw + sw);
      for (let x = x0; x < x1; x++) p.px(x, y, x < x0 + 2 || y === fy - 1 ? cl2 : cl);
    }
    p.rect(cx - 2 + Math.round(la * 0.3), fy, 2, 1, boots); p.rect(cx + 1 + Math.round(lb * 0.3), fy, 3, 1, boots);
  }
  // --- 胴 ---
  p.rect(hx - 4, shY, 8, hipY - shY + 1, cl); p.rect(hx - 4, shY, 2, hipY - shY + 1, cl2);
  if (!robe) { p.rect(hx - 4, hipY - 1, 8, 1, boots); p.px(hx + 1, hipY - 1, hex('#ffd45e')); }
  else p.rect(hx - 4, shY + 5, 8, 1, acc);
  if (L.style === 'knight') { p.rect(hx - 3, shY + 1, 6, 1, steel); p.px(hx + 2, shY + 3, steel); }

  // --- 頭 ---
  p.ell(hx, hy, 5, 5, hair);
  for (let y = hy; y <= hy + 4; y++) for (let x = hx - 1; x <= hx + 5; x++) if (p.get(x, y)) p.px(x, y, y === hy + 4 ? skin2 : skin);
  p.px(hx - 1, hy, hair); p.px(hx + 1, hy, hair); p.px(hx + 3, hy, hair); p.px(hx - 1, hy + 1, hair); p.px(hx - 1, hy + 2, hair);
  if (o.shut) p.rect(hx + 2, hy + 2, 2, 1, eye); else p.rect(hx + 3, hy + 1, 1, 2, eye);
  p.px(hx - 2, hy - 4, hair2); p.px(hx - 1, hy - 4, hair2); p.px(hx, hy - 4, hair2); p.px(hx - 3, hy - 3, hair2);
  if (L.style === 'hero') {
    for (const [dx, dy] of [[-6, -1], [-6, 2], [-5, 4], [-4, -5], [-1, -6], [2, -6], [4, -4], [-7, 1]]) p.px(hx + dx, hy + dy, hair);
    p.rect(hx - 4, shY, 9, 2, acc); p.px(hx - 5, shY + 1, acc);
  }
  if (L.style === 'mage') {
    p.poly([[hx - 5, hy - 3], [hx + 5, hy - 3], [hx + 1, hy - 9], [hx - 6, hy - 13], [hx - 3, hy - 8]], cl);
    p.rect(hx - 8, hy - 3, 17, 2, cl2); p.rect(hx - 5, hy - 4, 10, 1, acc); p.px(hx - 6, hy - 13, acc); p.px(hx + 1, hy - 6, hex('#ffffff'));
  }
  if (L.style === 'elder') {
    for (let y = hy - 5; y <= hy - 2; y++) for (let x = hx - 1; x <= hx + 5; x++) if (p.get(x, y)) p.px(x, y, skin);
    p.rect(hx + 1, hy + 4, 4, 2, hair2); p.rect(hx + 2, hy + 6, 2, 2, hair); p.px(hx + 2, hy, hair2); p.px(hx + 3, hy, hair2);
    p.limb(hx + 8, shY - 9, hx + 8, fy, 0.6, 0.6, wood); p.disc(hx + 8, shY - 10, 1.5, acc);
  }
  if (L.style === 'woman') { p.px(hx - 4, hy - 4, acc); p.px(hx - 5, hy - 5, acc); p.px(hx - 5, hy - 3, acc); p.rect(hx - 2, shY + 6, 5, 5, acc); }
  if (L.style === 'knight') {
    for (let y = hy - 5; y <= hy + 4; y++) for (let x = hx - 5; x <= hx + 5; x++) if (p.get(x, y) && (y < hy || x < hx - 1)) p.px(x, y, x < hx - 2 ? steel2 : hex(L.hair));
    p.rect(hx - 1, hy - 1, 7, 1, steel2);
    for (const [dx, dy] of [[-2, -6], [-3, -7], [-4, -7], [-5, -6], [-6, -5]]) p.px(hx + dx, hy + dy, acc);
    p.limb(hx + 8, shY - 15, hx + 8, fy, 0.5, 0.5, wood); p.poly([[hx + 6.5, shY - 14], [hx + 8.5, shY - 20], [hx + 10.5, shY - 14]], steel);
  }

  // --- 腕と武器 ---
  let ax = hx + (o.arm || 0), ay = shY + 6;
  if (o.up) { ax = hx + 5; ay = shY - 2; }
  if (o.wpn === 1) { ax = hx + 3; ay = shY + 5; }
  if (o.wpn === 2) { ax = hx + 3; ay = shY - 3; }
  if (o.wpn === 3) { ax = hx + 7; ay = shY + 3; }
  p.limb(hx, shY + 2, ax, ay, 1.1, 1, cl2);
  p.rect(ax, ay, 2, 2, skin);
  if (o.wpn && L.style === 'hero') {
    const [bx, by] = o.wpn === 1 ? [ax + 7, ay - 9] : o.wpn === 2 ? [ax - 6, ay - 11] : [ax + 13, ay + 1];
    p.limb(ax + 1, ay, bx, by, 0.75, 0.6, steel); p.px(ax + 1, ay, hex('#ffd45e')); p.px(ax, ay - 1, hex('#ffd45e')); p.px(ax + 2, ay + 1, hex('#ffd45e'));
  }
  if (o.wpn && L.style === 'mage') {
    const up = o.wpn >= 2;
    p.limb(ax + 1, ay + 7, ax + (up ? 3 : 1), ay - 9, 0.6, 0.6, wood);
    p.disc(ax + (up ? 3 : 1), ay - 10, 2, hex('#8ff4ff')); p.px(ax + (up ? 3 : 1), ay - 11, hex('#ffffff'));
  }
  p.outline(L.style === 'spirit' ? hex('#3a9ab8') : OUT);
  return p;
}

export interface CharSpr { idle: HTMLCanvasElement[]; walk: HTMLCanvasElement[]; ready: HTMLCanvasElement[]; atk: HTMLCanvasElement[]; cast: HTMLCanvasElement; hurt: HTMLCanvasElement; down: HTMLCanvasElement; win: HTMLCanvasElement; white: HTMLCanvasElement }
const charCache = new Map<string, CharSpr>();
export function getChar(key: string): CharSpr {
  let s = charCache.get(key);
  if (!s) {
    const L = LOOKS[key], c = (o: Pose) => charPix(L, o).canvas();
    const hurt = charPix(L, { lean: -2, shut: true, arm: -2, wpn: 1 });
    s = {
      idle: [c({}), c({ bob: 1 })],
      walk: [c({ la: -3, lb: 3, arm: -2 }), c({ la: -1, lb: 1, bob: -1 }), c({ la: 3, lb: -3, arm: 2 }), c({ la: 1, lb: -1, bob: -1 })],
      ready: [c({ wpn: 1, la: -2, lb: 2 }), c({ wpn: 1, la: -2, lb: 2, bob: 1 })],
      atk: [c({ wpn: 2, la: -3, lb: 3, lean: -1 }), c({ wpn: 3, la: -3, lb: 4, lean: 2 })],
      cast: c({ wpn: 2, up: true }),
      hurt: hurt.canvas(),
      down: charPix(L, { shut: true }).rot().canvas(),
      win: c({ wpn: 2, up: true, bob: -1 }),
      white: charPix(L, { wpn: 1, la: -2, lb: 2 }).white().canvas(),
    };
    charCache.set(key, s);
  }
  return s;
}
/** 足元 (x,y) を基準に描画。flip=true で左向き */
export function drawChar(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, x: number, y: number, flip: boolean) {
  x = Math.round(x); y = Math.round(y);
  if (!flip) ctx.drawImage(c, x - 20, y - 42);
  else { ctx.save(); ctx.translate(x, y); ctx.scale(-1, 1); ctx.drawImage(c, -20, -42); ctx.restore(); }
}
/** 風になびくマフラー */
export function drawScarf(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, t: number, wind: number) {
  let px = x - dir * 5, py = y - 14;
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    px -= dir * (0.6 + wind * 1.3);
    py += (1 - wind) * 1.1 * (1 - k * 0.3) + Math.sin(t * 0.22 + i * 0.9) * (0.25 + wind * 0.75) * (0.4 + k);
    ctx.fillStyle = i > 6 ? '#b02240' : '#e8394f';
    ctx.fillRect(Math.round(px), Math.round(py), 2, i < 6 ? 2 : 1);
    ctx.fillStyle = '#171024';
    ctx.fillRect(Math.round(px), Math.round(py) + (i < 6 ? 2 : 1), 2, 1);
  }
}

// ================= モンスター =================
const ball = (cs: number[], cx: number, cy: number, r: number, seed = 0): Paint => (x, y) =>
  ramp(cs, clamp(Math.hypot(x - (cx - r * 0.35), y - (cy - r * 0.45)) / (r * 1.55) + (seed ? (fbm(x * 0.15, y * 0.15, seed) - 0.5) * 0.4 : 0), 0, 1), x, y);
const WH = hex('#ffffff');

function slime(f: number) {
  const p = new Pix(36, 30), cs = P('#f0fdff #9aeaf8 #45b8e2 #2678bd #1c4290'), q = f ? 1 : 0;
  p.ell(18, 17 + q, 12 + q, 10 - q, ball(cs, 18, 15, 13));
  for (let x = 0; x < 36; x++) for (let y = 26; y < 30; y++) p.clr(x, y);
  p.rect(11, 11 + q, 3, 2, WH); p.px(10, 14 + q, WH);
  for (const [x, y] of [[22, 21], [14, 22], [24, 14], [19, 11]]) p.px(x, y + q, hex('#fff6a0'));
  p.px(25, 18 + q, WH); p.px(24, 19 + q, hex('#fff6a0')); p.px(26, 19 + q, hex('#fff6a0')); p.px(25, 20 + q, hex('#fff6a0'));
  p.rect(14, 16 + q, 2, 3, OUT); p.rect(20, 16 + q, 2, 3, OUT); p.px(14, 16 + q, WH); p.px(20, 16 + q, WH);
  p.rect(17, 21 + q, 2, 1, hex('#1c4290'));
  return p.outline(hex('#12235a'));
}
function wolf() {
  const p = new Pix(56, 38), cs = P('#b4c0f0 #6a70b0 #423f80 #2a2558 #18133a'), pt = ball(cs, 26, 10, 24, 5), dk = hex('#18133a');
  p.limb(15, 21, 12, 33, 2.2, 1.5, dk); p.limb(34, 21, 37, 33, 2.2, 1.5, dk);
  p.curve(11, 17, 2, 14, 4, 4, 3.2, 1, pt);
  p.ell(23, 18, 12, 6.5, pt); p.ell(33, 16, 7, 8, pt);
  p.limb(18, 22, 16, 33, 2.5, 1.6, pt); p.limb(31, 22, 32, 33, 2.5, 1.6, pt);
  p.rect(15, 33, 5, 2, pt); p.rect(31, 33, 5, 2, pt);
  for (let x = 14; x < 34; x += 3) { p.px(x, 10 + ((x * 7) % 3), cs[1]); p.px(x + 1, 11, cs[1]); }
  p.limb(36, 14, 42, 10, 5, 4.6, pt);
  p.poly([[42, 7], [52, 10], [52, 13], [42, 15]], pt);
  p.poly([[37, 7], [38, 0], [42, 6]], pt); p.poly([[41, 7], [44, 1], [46, 7]], cs[3]);
  p.rect(44, 9, 2, 1, hex('#ff3050')); p.px(46, 9, hex('#ffe060'));
  p.px(52, 10, dk); p.px(47, 14, WH); p.px(49, 14, WH); p.px(47, 15, WH);
  return p.outline(OUT);
}
function wisp(f: number) {
  const p = new Pix(28, 36), cs = P('#ffffff #e0fff2 #86f8cc #34c8aa #1c8490'), q = f % 3;
  const pt: Paint = (x, y) => ramp(cs, clamp(Math.hypot(x - 14, (y - 23) * 0.8) / 13, 0, 1), x, y);
  p.poly([[6, 22], [8 + q, 11], [12, 15], [15 - q, 2 + q], [18, 13], [21 - q, 8 + q], [22, 22]], pt);
  p.disc(14, 23, 8.4, pt);
  p.rect(10, 22, 2, 3, hex('#0c3a4a')); p.rect(16, 22, 2, 3, hex('#0c3a4a')); p.rect(13, 27, 2, 1, hex('#0c3a4a'));
  return p.outline(hex('#14606e'));
}
function mush() {
  const p = new Pix(36, 36), cap = P('#ffb8e8 #e060c0 #a030a0 #601c78 #36104c'), st = P('#fff8e0 #e8d8b8 #b89a88');
  p.ell(18, 16, 15, 13, ball(cap, 18, 12, 15, 3));
  for (let x = 0; x < 36; x++) for (let y = 19; y < 36; y++) p.clr(x, y);
  for (let x = 4; x < 32; x++) if (p.get(x, 18)) p.px(x, 18, x % 2 ? hex('#36104c') : hex('#601c78'));
  p.ell(18, 25, 7, 8, ball(st, 18, 23, 8));
  p.rect(10, 31, 6, 2, hex('#7a5a58')); p.rect(20, 31, 6, 2, hex('#7a5a58'));
  p.disc(10, 10, 2.6, hex('#fff0fa')); p.disc(21, 6, 2, hex('#fff0fa')); p.disc(27, 13, 1.6, hex('#fff0fa')); p.disc(15, 14, 1.2, hex('#ffd0f0'));
  p.rect(14, 23, 2, 2, OUT); p.rect(20, 23, 2, 2, OUT); p.px(13, 22, OUT); p.px(22, 22, OUT); p.rect(16, 27, 4, 1, hex('#7a3a48'));
  return p.outline(OUT);
}
function skel() {
  const p = new Pix(40, 50), b = P('#fffbe8 #e6dab8 #ad9f8c #6c606c'), pt = ball(b, 19, 10, 9), rust = hex('#8a4a38'), st = hex('#a8b0b8');
  p.limb(16, 32, 14, 45, 0.9, 0.9, b[2]); p.limb(22, 32, 24, 45, 0.9, 0.9, b[1]); p.rect(12, 45, 5, 2, b[2]); p.rect(23, 45, 5, 2, b[1]);
  p.rect(14, 30, 10, 3, b[1]); p.rect(18, 17, 2, 13, b[2]);
  for (let i = 0; i < 4; i++) { p.rect(14, 18 + i * 3, 10, 1, b[1]); p.px(13, 19 + i * 3, b[2]); p.px(24, 19 + i * 3, b[2]); }
  p.limb(14, 18, 9, 27, 0.9, 0.9, b[2]); p.disc(8, 27, 5.5, rust); p.disc(8, 27, 3.5, hex('#b06a48')); p.disc(8, 27, 1.2, st);
  p.limb(24, 18, 29, 26, 0.9, 0.9, b[1]); p.limb(29, 26, 37, 9, 0.8, 0.6, st); p.px(28, 24, rust); p.px(30, 27, rust); p.px(31, 24, rust);
  p.ell(19, 10, 6.5, 6, pt); p.rect(16, 14, 8, 3, b[1]);
  p.rect(19, 9, 2, 3, OUT); p.rect(23, 9, 2, 3, OUT); p.px(19, 10, hex('#ff4060')); p.px(23, 10, hex('#ff4060'));
  for (let x = 17; x < 24; x += 2) p.px(x, 16, OUT);
  p.rect(12, 3, 14, 2, rust); p.rect(14, 1, 10, 2, rust); p.px(19, 0, rust);
  return p.outline(OUT);
}
function worm() {
  const p = new Pix(50, 54), cs = P('#ffe0b0 #e09a60 #a85a40 #6a3038 #3a1828');
  const pt: Paint = (x, y) => ((y + x * 0.4) % 6 < 1 ? cs[4] : ramp(cs, clamp((x - 4) / 30 + (y % 6) * 0.03, 0, 1), x, y));
  p.curve(14, 52, 8, 12, 34, 14, 9.5, 8.5, pt);
  p.disc(37, 15, 7.5, hex('#5a1020')); p.disc(37, 15, 3.5, hex('#12040c'));
  for (let a = 0; a < TAU; a += TAU / 10) p.px(37 + Math.cos(a) * 6, 15 + Math.sin(a) * 6, WH);
  for (let a = 0.3; a < TAU; a += TAU / 6) p.px(37 + Math.cos(a) * 4.5, 15 + Math.sin(a) * 4.5, hex('#ffd0a0'));
  p.limb(40, 7, 46, 2, 1.6, 0.5, hex('#fff0d0')); p.limb(42, 22, 47, 27, 1.6, 0.5, hex('#fff0d0')); p.limb(31, 6, 30, 0, 1.4, 0.5, hex('#fff0d0'));
  p.ell(14, 51, 13, 3, hex('#e8b870')); p.px(4, 49, hex('#e8b870')); p.px(25, 48, hex('#e8b870'));
  return p.outline(OUT);
}
function eye() {
  const p = new Pix(44, 48), body = P('#c080ff #7a40c8 #4a2090 #2a1060 #140830'), dk = hex('#2a1060');
  p.curve(14, 26, 8, 36, 12, 45, 2, 0.6, dk); p.curve(20, 28, 20, 38, 17, 46, 2, 0.6, body[2]); p.curve(26, 28, 30, 38, 26, 45, 2, 0.6, dk); p.curve(30, 24, 38, 32, 36, 42, 2, 0.6, body[2]);
  p.disc(21, 18, 13.5, ball(body, 21, 18, 14, 7));
  p.ell(23, 18, 9, 8, ball(P('#ffffff #ffe0f4 #e098c8'), 23, 17, 9));
  p.disc(25, 18, 5.2, ball(P('#fff080 #ff60a0 #c01870 #600840'), 25, 18, 5));
  p.ell(26, 18, 1.4, 4, hex('#12040c')); p.px(23, 15, WH); p.px(24, 15, WH); p.px(23, 16, WH);
  p.poly([[3, 8], [7, 4], [8, 10]], hex('#ffe060')); p.poly([[38, 30], [42, 34], [37, 36]], hex('#ffe060')); p.poly([[36, 3], [40, 6], [36, 8]], hex('#ff80c0'));
  return p.outline(OUT);
}
function shard() {
  const p = new Pix(40, 52), L = P('#ffffff #c8fbff #70e0f0 #38a0d8'), D = P('#58c0e8 #3070c0 #283c98 #201860');
  const pt = (mid: number): Paint => (x, y) => (x < mid ? ramp(L, clamp(y / 44 + ((x + y) % 7 === 0 ? -0.3 : 0), 0, 1), x, y) : ramp(D, clamp(y / 44, 0, 1), x, y));
  p.poly([[5, 16], [10, 24], [7, 36], [2, 25]], pt(6)); p.poly([[33, 10], [38, 21], [34, 33], [29, 21]], pt(33));
  p.poly([[20, 2], [29, 17], [24, 42], [15, 42], [10, 17]], pt(19));
  p.limb(20, 4, 19, 40, 0.5, 0.5, hex('#e8ffff'));
  p.disc(19, 19, 3, WH); p.rect(14, 18, 2, 1, hex('#201860')); p.rect(23, 18, 2, 1, hex('#201860'));
  p.px(12, 46, L[2]); p.px(20, 48, L[1]); p.px(26, 46, D[1]); p.px(17, 50, D[0]);
  return p.outline(hex('#141040'));
}

export interface FoeSpr { f: HTMLCanvasElement[]; white: HTMLCanvasElement; w: number; h: number; float?: number }
const foeCache = new Map<string, FoeSpr>();
export function getFoe(kind: string): FoeSpr {
  let s = foeCache.get(kind);
  if (!s) {
    let ps: Pix[], fl = 0;
    switch (kind) {
      case 'slime': ps = [slime(0), slime(1)]; break;
      case 'wolf': ps = [wolf()]; break;
      case 'wisp': ps = [wisp(0), wisp(1), wisp(2)]; fl = 6; break;
      case 'mush': ps = [mush()]; break;
      case 'skel': ps = [skel()]; break;
      case 'worm': ps = [worm()]; break;
      case 'eye': ps = [eye()]; fl = 8; break;
      default: ps = [shard()]; fl = 6;
    }
    s = { f: ps.map((p) => p.canvas()), white: ps[0].white().canvas(), w: ps[0].w, h: ps[0].h, float: fl };
    foeCache.set(kind, s);
  }
  return s;
}

// ================= 小物 =================
let _props: Record<string, HTMLCanvasElement> | null = null;
export function props() {
  if (_props) return _props;
  // 星晶(セーブポイント)
  const cr = new Pix(18, 28), L = P('#ffffff #d0fcff #7ae8f8 #3aa8e0'), D = P('#6ad0f0 #3a80d0 #2a48a8 #201c70');
  cr.poly([[9, 1], [15, 10], [9, 26], [3, 10]], (x, y) => (x < 9 ? ramp(L, y / 28, x, y) : ramp(D, y / 28, x, y)));
  cr.limb(3, 10, 15, 10, 0.4, 0.4, hex('#e8ffff')); cr.px(7, 6, WH); cr.px(6, 8, WH);
  cr.outline(hex('#141850'));
  // 宝箱
  const chest = (open: boolean) => {
    const p = new Pix(22, 20), w = P('#e8a050 #b86a30 #7a4020 #4a2414'), g = hex('#ffd45e');
    p.rect(2, 9, 18, 9, (x, y) => ramp(w, (y - 9) / 10 + (x > 14 ? 0.2 : 0), x, y));
    if (!open) { p.rect(2, 4, 18, 5, (x, y) => ramp(w, (y - 4) / 9, x, y)); p.rect(2, 8, 18, 1, g); p.rect(10, 7, 3, 4, g); p.px(11, 9, OUT); }
    else { p.rect(3, 1, 16, 4, w[2]); p.rect(3, 5, 16, 4, hex('#1a0c14')); p.rect(2, 8, 18, 1, g); p.rect(6, 6, 2, 2, hex('#fff6a0')); p.rect(12, 5, 3, 3, hex('#fff6a0')); }
    p.rect(2, 4 + (open ? 5 : 0), 1, open ? 9 : 14, g); p.rect(19, 4 + (open ? 5 : 0), 1, open ? 9 : 14, g);
    return p.outline(OUT).canvas();
  };
  // カーソル
  const cur = new Pix(10, 10);
  cur.poly([[1, 1], [8, 4.5], [1, 8]], WH); cur.outline(OUT);
  const curD = new Pix(11, 9);
  curD.poly([[1, 1], [9, 1], [5, 7]], hex('#ffe060')); curD.outline(OUT);
  // 星
  const star = new Pix(9, 9);
  star.rect(4, 0, 1, 9, WH); star.rect(0, 4, 9, 1, WH); star.rect(3, 3, 3, 3, WH);
  _props = { crystal: cr.canvas(), chest: chest(false), chestOpen: chest(true), cur: cur.canvas(), curD: curD.canvas(), star: star.canvas() };
  return _props;
}
