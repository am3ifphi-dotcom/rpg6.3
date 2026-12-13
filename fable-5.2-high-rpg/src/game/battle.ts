// ターン制バトル — 演出はすべてコルーチンで振り付ける
import { W, H, GY, TAU, Parts, glow, clamp, lerp } from './pix';
import { text, tw, tiny } from './text';
import { input } from './input';
import { se, playMusic } from './audio';
import { getChar, drawChar, drawScarf, getFoe, FoeSpr, props } from './sprites';
import { getBoss, Boss } from './bosses';
import { getScene, drawScene, Scene } from './scenery';
import { Member, FOES, SKILLS, ITEMS, levelUp } from './data';
import { ui, Co, wait, win, menu, say, clock, Ctx, bar } from './ui';

const OY = -40;
interface Fighter {
  party: boolean; name: string; kind: string; hp: number; mhp: number; mp: number; mmp: number; atk: number; def: number; mag: number; spd: number;
  x: number; y: number; ox: number; oy: number; flash: number; hurtT: number; pose: string; guard: boolean; alpha: number; atkA: number; phase: number; charge: boolean;
  m?: Member; spr?: FoeSpr; boss?: Boss; exp: number; hgt: number; shown: number;
}
interface Fx { t: number; life: number; draw: (ctx: Ctx, k: number, t: number) => void }
interface Pop { x: number; y: number; t: number; s: string; c: string }
class BState {
  scene!: Scene; cam = 0; foes: Fighter[] = []; heroes: Fighter[] = []; parts = new Parts(); fx: Fx[] = []; pops: Pop[] = [];
  shake = 0; flashA = 0; flashC = '#ffffff'; dark = 0; bars = 0; banner = ''; gold = false; active: Fighter | null = null; target: Fighter[] | null = null;
}
export let B: BState | null = null;
export function endBattle() { B = null; }

const center = (f: Fighter): [number, number] => (f.boss ? [f.x + f.ox + f.boss.core[0], f.y + f.oy + f.boss.core[1]] : [f.x + f.ox, f.y + f.oy - f.hgt * 0.5]);
const rnd = () => 0.9 + Math.random() * 0.2;
const phys = (a: Fighter, d: Fighter, pow: number) => Math.max(1, Math.round((a.atk * 1.5 - d.def * 0.75) * pow * rnd()));
const magic = (a: Fighter, d: Fighter, pow: number) => Math.max(1, Math.round((a.mag * 1.6 - d.def * 0.4) * pow * rnd()));

// ---------------------------------------------------------------- エフェクト部品
const slashFx = (x: number, y: number, r: number, a0 = -2.5, a1 = 0.9, c1 = '#ffffff', c2 = '#8ff4ff'): Fx => ({
  t: 0, life: 12, draw(ctx, k) {
    for (let i = 0; i < 34; i++) {
      const u = i / 34;
      if (u > k * 2.2 || u < k * 2.2 - 0.9) continue;
      const a = lerp(a0, a1, u), th = Math.ceil(Math.sin(u * Math.PI) * (r / 5) + 0.5);
      ctx.fillStyle = u > k * 2.2 - 0.3 ? c1 : c2;
      ctx.fillRect(Math.round(x + Math.cos(a) * r - th / 2), Math.round(y + Math.sin(a) * r * 0.9 - th / 2), th, th);
    }
  },
});
const clawFx = (x: number, y: number, col = '#ff6080'): Fx => ({
  t: 0, life: 12, draw(ctx, k) {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 14; i++) {
      const u = i / 14;
      if (u > k * 2 || u < k * 2 - 1) continue;
      ctx.fillStyle = u > k * 2 - 0.35 ? '#ffffff' : col;
      ctx.fillRect(Math.round(x + 12 - j * 8 - u * 12), Math.round(y - 14 + u * 28), 2, 2);
    }
  },
});
const ringFx = (x: number, y: number, r0: number, r1: number, col: string, life: number, sq = 0.4): Fx => ({
  t: 0, life, draw(ctx, k) {
    const r = lerp(r0, r1, 1 - (1 - k) * (1 - k)), n = Math.max(24, (r * 1.4) | 0), th = k < 0.4 ? 2 : 1;
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { if (k > 0.5 && i % 4 < (k - 0.5) * 8) continue; const a = (i / n) * TAU; ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * sq), th, th); }
  },
});
const flashDisc = (x: number, y: number, r = 20, col = '#ffffff'): Fx => ({ t: 0, life: 7, draw(ctx, k) { glow(ctx, x, y, r, col, 1 - k); glow(ctx, x, y, r >> 1, '#ffffff', 1 - k); } });
const pillarFx = (x: number, yb: number, life: number, w: number, cols: string[]): Fx => ({
  t: 0, life, draw(ctx, k, t) {
    const e = Math.sin(Math.min(1, k * 1.15) * Math.PI), oc = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    cols.forEach((c, i) => {
      const ww = Math.round(w * e * (1 - i * 0.3) + Math.sin(t * 0.9 + i) * 1.5);
      if (ww <= 0) return;
      ctx.globalAlpha = 0.35 + i * 0.25; ctx.fillStyle = c; ctx.fillRect(Math.round(x - ww / 2), -20, ww, yb + 20);
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = oc;
    glow(ctx, x, yb, Math.max(4, Math.round(w * e * 1.2)), cols[0], 0.9);
  },
});
const circleFx = (x: number, y: number, life: number, col: string): Fx => ({
  t: 0, life, draw(ctx, k, t) {
    const e = Math.min(1, k * 4, (1 - k) * 4);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU + t * 0.07, b = (i / 28) * TAU - t * 0.09;
      ctx.fillStyle = i % 4 ? col : '#ffffff';
      ctx.fillRect(Math.round(x + Math.cos(a) * 20 * e), Math.round(y + Math.sin(a) * 6 * e), 1, 1);
      if (i % 2) ctx.fillRect(Math.round(x + Math.cos(b) * 12 * e), Math.round(y + Math.sin(b) * 3.6 * e), 1, 1);
    }
    glow(ctx, x, y, 22, col, 0.35 * e);
  },
});
const streakFx = (x0: number, y0: number, x1: number, y1: number, life: number, col: string): Fx => ({
  t: 0, life, draw(ctx, k) {
    for (let j = 0; j < 12; j++) {
      const kk = k - j * 0.035;
      if (kk < 0) break;
      ctx.fillStyle = j < 2 ? '#ffffff' : col;
      const s = j < 3 ? 2 : 1;
      ctx.fillRect(Math.round(lerp(x0, x1, kk)), Math.round(lerp(y0, y1, kk)), s, s);
    }
    ctx.drawImage(props().star, Math.round(lerp(x0, x1, k)) - 4, Math.round(lerp(y0, y1, k)) - 4);
    glow(ctx, lerp(x0, x1, k), lerp(y0, y1, k), 8, col, 0.8);
  },
});
const boltFx = (x0: number, y0: number, x1: number, y1: number, life: number, col: string): Fx => ({
  t: 0, life, draw(ctx, k, t) {
    const x = lerp(x0, x1, k), y = lerp(y0, y1, k) - Math.sin(k * Math.PI) * 18;
    glow(ctx, x, y, 12, col, 0.9); glow(ctx, x, y, 5, '#ffffff', 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    ctx.fillStyle = col; for (let j = 1; j < 6; j++) ctx.fillRect(Math.round(lerp(x0, x1, k - j * 0.03) + Math.sin(t + j) * 2), Math.round(lerp(y0, y1, k - j * 0.03) - Math.sin((k - j * 0.03) * Math.PI) * 18), 2, 2);
  },
});

// ---------------------------------------------------------------- 共通処理
function pop(b: BState, f: Fighter, s: string, c: string, dy = 0) { const [cx, cy] = center(f); b.pops.push({ x: cx + (Math.random() - 0.5) * 14, y: Math.max(40, cy - 12 + dy), t: 0, s, c }); }
function hit(b: BState, tg: Fighter, dmg: number, crit = false) {
  if (tg.hp <= 0) return 0;
  if (tg.guard) dmg = Math.ceil(dmg / 2);
  tg.hp = Math.max(0, tg.hp - dmg); tg.flash = 12; if (tg.party) tg.hurtT = 22;
  const [cx, cy] = center(tg);
  pop(b, tg, String(dmg), crit ? '#ffe060' : tg.party ? '#ff9a9a' : '#ffffff');
  if (crit) pop(b, tg, '会心！', '#ffe060', -18);
  b.parts.burst(cx, cy, crit ? 26 : 12, ['#ffffff', '#ffe890', '#ff9050'], 2.8, 22, 0.08);
  b.shake = Math.max(b.shake, crit ? 8 : 4);
  se(crit ? 'crit' : 'hit');
  if (tg.hp <= 0) { if (tg.party) tg.pose = 'down'; else if (!tg.boss) { se('die'); b.parts.burst(cx, cy, 30, ['#ffffff', '#b8c8ff', '#8060d0'], 3, 34, 0.02); } }
  return dmg;
}
function heal(b: BState, tg: Fighter, amt: number) {
  amt = Math.min(amt, tg.mhp - tg.hp); tg.hp += amt;
  pop(b, tg, '+' + amt, '#90ffb0');
  const [cx, cy] = center(tg);
  for (let i = 0; i < 18; i++) b.parts.add({ x: cx + (Math.random() - 0.5) * 26, y: cy + 14 - Math.random() * 10, vy: -0.6 - Math.random() * 0.8, c: i % 3 ? '#90ffb0' : '#ffffff', life: 36, wob: 0.3, glow: i % 4 === 0 ? 4 : 0 });
  b.fx.push(ringFx(cx, tg.y + tg.oy, 4, 22, '#90ffb0', 26));
}
function* note(b: BState, s: string, n: number, gold = false): Co {
  b.banner = s; b.gold = gold;
  for (let i = 0; i < n; i++) { if (i > 8 && input.hit('ok')) break; yield; }
  b.banner = ''; b.gold = false;
}
function* pick(b: BState, list: Fighter[], ally = false): Co<Fighter | null> {
  const cand = ally ? list : list.filter((f) => f.hp > 0);
  if (!cand.length) return null;
  let i = 0;
  yield;
  try {
    for (;;) {
      b.target = [cand[i]]; b.banner = cand[i].name;
      if (input.hit('right') || input.hit('down')) { i = (i + 1) % cand.length; se('cur'); }
      if (input.hit('left') || input.hit('up')) { i = (i + cand.length - 1) % cand.length; se('cur'); }
      if (input.hit('ok')) { se('ok'); return cand[i]; }
      if (input.hit('cancel')) { se('no'); return null; }
      yield;
    }
  } finally { b.target = null; b.banner = ''; }
}
function* cast(b: BState, h: Fighter, n: number, col: string): Co {
  h.pose = 'cast'; se('magic');
  b.fx.push(circleFx(h.x + h.ox, h.y + h.oy, n + 20, col));
  for (let i = 0; i < n; i++) {
    if (i % 2 === 0) b.parts.add({ x: h.x + h.ox + (Math.random() - 0.5) * 30, y: h.y + h.oy, vy: -1 - Math.random(), c: i % 4 ? col : '#ffffff', life: 26 });
    yield;
  }
}

// ---------------------------------------------------------------- 味方の行動
function* attack(b: BState, h: Fighter, tg: Fighter): Co {
  const fx0 = h.ox, tx = (tg.boss ? Math.min(tg.x + 118, 310) : tg.x + 34) - h.x, ty = tg.boss ? 0 : tg.y - h.y;
  h.pose = 'walk';
  for (let i = 1; i <= 12; i++) { const k = i / 12; h.ox = lerp(fx0, tx, k); h.oy = ty * k; yield; }
  h.pose = 'atk0'; yield* wait(5);
  h.pose = 'atk1'; se('slash');
  b.fx.push(slashFx(h.x + h.ox - 22, h.y + h.oy - 14, 20, -0.6, -3.9));
  yield* wait(3);
  const crit = Math.random() < 0.1;
  hit(b, tg, phys(h, tg, crit ? 1.7 : 1), crit);
  yield* wait(13);
  h.pose = 'walk';
  for (let i = 1; i <= 12; i++) { const k = i / 12; h.ox = lerp(tx, 0, k); h.oy = ty * (1 - k) - Math.sin(k * Math.PI) * 14; yield; }
  h.pose = 'ready'; h.oy = 0;
}
function* fxCross(b: BState, h: Fighter, tg: Fighter, pow: number): Co {
  const tx = (tg.boss ? Math.min(tg.x + 118, 310) : tg.x + 34) - h.x, ty = tg.boss ? 0 : tg.y - h.y, f0 = h.ox;
  h.pose = 'atk0'; se('charge');
  for (let i = 0; i < 22; i++) { const a = Math.random() * TAU; b.parts.add({ x: h.x + h.ox + Math.cos(a) * 30, y: h.y - 20 + Math.sin(a) * 30, vx: -Math.cos(a) * 2, vy: -Math.sin(a) * 2, c: '#8ff4ff', life: 14 }); yield; }
  for (let i = 1; i <= 6; i++) { const k = i / 6; h.ox = lerp(f0, tx, k); h.oy = ty * k; b.parts.add({ x: h.x + h.ox + 10, y: h.y + h.oy - 14, c: '#8ff4ff', life: 12, s: 2 }); yield; }
  h.pose = 'atk1';
  const sx = h.x + h.ox - 24, sy = h.y + h.oy - 16;
  se('slash'); b.fx.push(slashFx(sx, sy, 30, -0.4, -3.6, '#ffffff', '#8ff4ff')); yield* wait(5);
  se('slash'); b.fx.push(slashFx(sx, sy, 30, -2.9, 0.5, '#ffffff', '#ffe890')); yield* wait(4);
  b.flashA = 0.5; b.fx.push(ringFx(sx, sy, 6, 60, '#ffffff', 22, 1), flashDisc(sx, sy, 34, '#8ff4ff'));
  b.parts.burst(sx, sy, 40, ['#ffffff', '#8ff4ff', '#ffe890'], 4.5, 34, 0.03);
  hit(b, tg, phys(h, tg, pow), true);
  yield* wait(20);
  h.pose = 'walk';
  for (let i = 1; i <= 12; i++) { const k = i / 12; h.ox = lerp(tx, 0, k); h.oy = ty * (1 - k) - Math.sin(k * Math.PI) * 16; yield; }
  h.pose = 'ready'; h.oy = 0;
}
function* fxMulti(b: BState, h: Fighter, tgs: Fighter[], pow: number): Co {
  h.pose = 'atk0'; yield* wait(10);
  for (let r = 0; r < 2; r++) for (const tg of tgs) {
    if (tg.hp <= 0) continue;
    const [cx, cy] = center(tg);
    h.pose = 'atk1'; h.ox = (tg.boss ? Math.min(tg.x + 118, 310) : tg.x + 30) - h.x + (r ? 8 : 0); h.oy = tg.boss ? -20 * r : tg.y - h.y;
    se('slash'); b.fx.push(slashFx(cx, cy, 26, r ? -2.9 : -0.4, r ? 0.5 : -3.6, '#ffffff', r ? '#ffe890' : '#8ff4ff'), streakFx(cx + 90, cy - 50, cx - 30, cy + 16, 8, '#8ff4ff'));
    yield* wait(3);
    hit(b, tg, phys(h, tg, pow * 0.5));
    yield* wait(6);
  }
  yield* wait(8);
  h.pose = 'walk';
  const sx = h.ox, sy = h.oy;
  for (let i = 1; i <= 12; i++) { const k = i / 12; h.ox = lerp(sx, 0, k); h.oy = sy * (1 - k) - Math.sin(k * Math.PI) * 16; yield; }
  h.pose = 'ready'; h.oy = 0;
}
function* fxMeteor(b: BState, h: Fighter, tgs: Fighter[], pow: number): Co {
  h.pose = 'cast'; se('charge');
  for (let i = 0; i < 46; i++) {
    b.dark = Math.min(0.74, i / 30); b.bars = Math.min(20, i); h.oy = -Math.min(30, i * 1.1);
    const a = Math.random() * TAU, d = 44 + Math.random() * 30, px = h.x + h.ox - 6, py = h.y + h.oy - 30;
    b.parts.add({ x: px + Math.cos(a) * d, y: py + Math.sin(a) * d, vx: (-Math.cos(a) * d) / 16, vy: (-Math.sin(a) * d) / 16, life: 16, c: i % 2 ? '#8ff4ff' : '#ffffff', glow: i % 3 ? 0 : 4 });
    if (i === 30) b.fx.push(flashDisc(px, py, 30, '#8ff4ff'));
    yield;
  }
  const live = tgs.filter((t) => t.hp > 0), cs = live.map(center);
  const tx = cs.reduce((s, c) => s + c[0], 0) / Math.max(1, cs.length), ty = live.reduce((s, t) => s + t.y, 0) / Math.max(1, live.length);
  se('star');
  for (let i = 0; i < 8; i++) { b.fx.push(streakFx(300 + Math.random() * 240, -20, 40 + Math.random() * 300, 60 + Math.random() * 130, 14, '#b8c8ff')); yield* wait(3); }
  b.fx.push({ t: 0, life: 28, draw(ctx, k) {
    const e = k * k, x = lerp(540, tx, e), y = lerp(-110, ty - 14, e);
    for (let j = 14; j > 0; j--) { const kk = Math.max(0, k - j * 0.018), ee = kk * kk, s = 16 - j; ctx.fillStyle = j > 8 ? '#5068e0' : j > 4 ? '#8ff4ff' : '#ffffff'; ctx.fillRect(Math.round(lerp(540, tx, ee) - s / 2), Math.round(lerp(-110, ty - 14, ee) - s / 2), s, s); }
    glow(ctx, x, y, 60, '#60a0ff', 0.8); glow(ctx, x, y, 30, '#c8f0ff', 1); glow(ctx, x, y, 14, '#ffffff', 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x) - 9, Math.round(y) - 5, 18, 10); ctx.fillRect(Math.round(x) - 5, Math.round(y) - 9, 10, 18);
  } });
  yield* wait(27);
  se('boom'); b.flashA = 1.4; b.flashC = '#ffffff'; b.shake = 20;
  b.fx.push(ringFx(tx, ty, 10, 240, '#ffffff', 44, 0.34), ringFx(tx, ty, 6, 170, '#8ff4ff', 54, 0.34), ringFx(tx, ty - 20, 4, 110, '#ffe890', 40, 0.9), pillarFx(tx, ty, 46, 60, ['#4060e0', '#8ff4ff', '#ffffff']));
  b.parts.burst(tx, ty - 10, 110, ['#ffffff', '#8ff4ff', '#ffe890', '#6080ff'], 7, 56, 0.1);
  for (const tg of tgs) hit(b, tg, phys(h, tg, pow), true);
  for (let i = 0; i < 56; i++) { b.dark = 0.74 * (1 - i / 56); b.bars = Math.max(0, 20 - i); if (i % 5 === 0) b.shake = Math.max(b.shake, 6 - i / 10); if (i > 24) h.oy = Math.min(0, h.oy + 2); yield; }
  h.oy = 0; h.pose = 'ready'; b.dark = 0; b.bars = 0;
}
function* fxFlare(b: BState, h: Fighter, tg: Fighter, pow: number): Co {
  yield* cast(b, h, 30, '#ffb050');
  const [cx] = center(tg), by = tg.y + tg.oy;
  se('fire'); b.fx.push(pillarFx(cx, by, 44, 30, ['#e03818', '#ffa030', '#fff4b0']), ringFx(cx, by, 4, 40, '#ffa030', 30));
  for (let i = 0; i < 40; i++) {
    for (let j = 0; j < 4; j++) b.parts.add({ x: cx + (Math.random() - 0.5) * 26, y: by - Math.random() * 20, vx: (Math.random() - 0.5) * 1.2, vy: -2 - Math.random() * 3, c: ['#fff4b0', '#ffc040', '#ff7020', '#c02818'][(Math.random() * 4) | 0], life: 22 + Math.random() * 14, s: j === 0 ? 2 : 1 });
    if (i === 12) { b.flashA = 0.3; b.flashC = '#ffb060'; hit(b, tg, magic(h, tg, pow)); }
    yield;
  }
  b.flashC = '#ffffff'; h.pose = 'ready';
}
function* fxAstra(b: BState, h: Fighter, tgs: Fighter[], pow: number): Co {
  yield* cast(b, h, 30, '#b890ff');
  b.dark = 0.4;
  for (let i = 0; i < 16; i++) {
    const tg = tgs[i % tgs.length], [cx, cy] = center(tg), x1 = cx + (Math.random() - 0.5) * 50, y1 = cy + (Math.random() - 0.3) * 40;
    b.fx.push(streakFx(x1 + 110, y1 - 190, x1, y1, 11, i % 2 ? '#b890ff' : '#8ff4ff'));
    if (i % 2 === 0) se('star');
    yield* wait(3);
    if (i > 3) { b.fx.push(flashDisc(x1, y1, 14, '#b890ff')); b.parts.burst(x1, y1, 6, ['#ffffff', '#b890ff'], 2, 18); }
  }
  yield* wait(8);
  b.flashA = 0.4;
  for (const tg of tgs) { hit(b, tg, magic(h, tg, pow)); yield* wait(5); }
  for (let i = 0; i < 16; i++) { b.dark = 0.4 * (1 - i / 16); yield; }
  b.dark = 0; h.pose = 'ready';
}
function* fxHeal(b: BState, h: Fighter, tgs: Fighter[], pow: number): Co {
  yield* cast(b, h, 26, '#90ffb0');
  se('heal');
  for (const tg of tgs) if (tg.hp > 0) { heal(b, tg, Math.round(h.mag * pow * rnd())); const [cx] = center(tg); b.fx.push(pillarFx(cx, tg.y, 30, 14, ['#40c080', '#b0ffd0'])); }
  yield* wait(34);
  h.pose = 'ready';
}
function* useItem(b: BState, h: Fighter, k: string, tg: Fighter): Co {
  yield* note(b, ITEMS[k].name, 24, true);
  h.pose = 'cast'; se('heal');
  if (k === 'potion') heal(b, tg, 80);
  else if (k === 'ether') { const a = Math.min(30, tg.mmp - tg.mp); tg.mp += a; pop(b, tg, '+' + a + 'MP', '#b8a0ff'); b.fx.push(ringFx(tg.x, tg.y, 4, 22, '#b8a0ff', 26)); }
  else { tg.hp = 0; tg.pose = 'ready'; heal(b, tg, Math.round(tg.mhp / 2)); b.fx.push(pillarFx(tg.x, tg.y, 36, 18, ['#ffb050', '#fff4b0'])); }
  yield* wait(34);
  h.pose = 'ready';
}
function* heroTurn(b: BState, h: Fighter, items: Record<string, number>): Co {
  h.guard = false; b.active = h;
  for (let i = 0; i < 6; i++) { h.ox -= 2; yield; }
  let mem = 0;
  for (;;) {
    const c = yield* menu([{ label: 'たたかう' }, { label: '星術' }, { label: 'どうぐ' }, { label: 'ぼうぎょ' }], 4, 208, 168, { cols: 2, colW: 78, start: mem, h: 58 });
    mem = c;
    if (c === 0) { const tg = yield* pick(b, b.foes); if (!tg) continue; yield* attack(b, h, tg); break; }
    if (c === 1) {
      const sk = h.m!.skills;
      const idx = yield* menu(sk.map((k) => ({ label: SKILLS[k].name, right: 'MP' + SKILLS[k].mp, off: h.mp < SKILLS[k].mp })), 4, 204 - (sk.length * 18 + 14), 196, { cancel: true, onMove: (i) => { b.banner = SKILLS[sk[i]].desc; } });
      b.banner = '';
      if (idx < 0) continue;
      const s = SKILLS[sk[idx]];
      let tgs: Fighter[];
      if (s.target === 'foe') { const tg = yield* pick(b, b.foes); if (!tg) continue; tgs = [tg]; }
      else if (s.target === 'ally') { const tg = yield* pick(b, b.heroes, true); if (!tg) continue; if (tg.hp <= 0) { se('no'); continue; } tgs = [tg]; }
      else tgs = (s.target === 'foes' ? b.foes : b.heroes).filter((f) => f.hp > 0);
      h.mp -= s.mp; b.banner = s.name; b.gold = true;
      if (s.fx === 'cross') yield* fxCross(b, h, tgs[0], s.pow);
      else if (s.fx === 'multi') yield* fxMulti(b, h, tgs, s.pow);
      else if (s.fx === 'meteor') yield* fxMeteor(b, h, tgs, s.pow);
      else if (s.fx === 'flare') yield* fxFlare(b, h, tgs[0], s.pow);
      else if (s.fx === 'astra') yield* fxAstra(b, h, tgs, s.pow);
      else yield* fxHeal(b, h, tgs, s.pow);
      b.banner = ''; b.gold = false;
      break;
    }
    if (c === 2) {
      const keys = Object.keys(ITEMS).filter((k) => (items[k] || 0) > 0);
      if (!keys.length) { se('no'); yield* note(b, 'どうぐを持っていない', 40); continue; }
      const idx = yield* menu(keys.map((k) => ({ label: ITEMS[k].name, right: '×' + items[k] })), 4, 204 - (keys.length * 18 + 14), 196, { cancel: true, onMove: (i) => { b.banner = ITEMS[keys[i]].desc; } });
      b.banner = '';
      if (idx < 0) continue;
      const k = keys[idx], tg = yield* pick(b, b.heroes, true);
      if (!tg) continue;
      if ((k === 'revive') !== (tg.hp <= 0)) { se('no'); continue; }
      items[k]--;
      yield* useItem(b, h, k, tg);
      break;
    }
    if (c === 3) { h.guard = true; yield* note(b, h.name + 'は身を守っている', 34); break; }
  }
  h.pose = 'ready'; h.oy = 0;
  while (h.ox < 0) { h.ox = Math.min(0, h.ox + 3); yield; }
  h.ox = 0; b.active = null;
}

// ---------------------------------------------------------------- 敵の行動
function* bossAnim(f: Fighter, n: number, peak: () => void): Co { for (let i = 0; i <= n; i++) { f.atkA = i / n; if (i === n >> 1) peak(); yield; } f.atkA = 0; }
function* foeTurn(b: BState, f: Fighter): Co {
  const alive = b.heroes.filter((h) => h.hp > 0);
  if (!alive.length) return;
  const rt = () => alive[(Math.random() * alive.length) | 0], r = Math.random(), all = (fn: (h: Fighter) => void) => alive.forEach((h) => h.hp > 0 && fn(h));
  if (f.kind === 'eldra') {
    if (r < 0.6) { const tg = rt(); b.banner = '角撃'; yield* bossAnim(f, 28, () => { const [x, y] = center(tg); se('slash'); b.fx.push(clawFx(x, y, '#60ffd0')); hit(b, tg, phys(f, tg, 1)); }); }
    else {
      b.banner = '森羅の咆哮'; se('roar');
      yield* bossAnim(f, 60, () => all((h) => hit(b, h, magic(f, h, 0.62))));
      const [mx, my] = [f.x + f.boss!.mouth[0], f.y + f.boss!.mouth[1]];
      for (let i = 0; i < 3; i++) b.fx.push(ringFx(mx, my, 8 + i * 14, 240 + i * 30, i % 2 ? '#b8ffd8' : '#60ffd0', 40, 0.8));
      for (let i = 0; i < 70; i++) b.parts.add({ x: mx, y: my + (Math.random() - 0.5) * 40, vx: 4 + Math.random() * 5, vy: (Math.random() - 0.3) * 2.4, c: ['#60e0a0', '#b8ffd8', '#2c9874'][i % 3], life: 60, s: i % 3 ? 1 : 2, wob: 0.5 });
      b.shake = 8;
    }
  } else if (f.kind === 'valganos') {
    if (r < 0.45) { const tg = rt(); b.banner = 'かみくだく'; yield* bossAnim(f, 28, () => { const [x, y] = center(tg); se('slash'); b.fx.push(clawFx(x, y, '#ffc0f0'), clawFx(x + 6, y + 4, '#ffffff')); hit(b, tg, phys(f, tg, 1.15)); }); }
    else if (r < 0.8) {
      b.banner = '冥府の息吹'; se('fire');
      for (let i = 0; i <= 70; i++) {
        f.atkA = clamp(i / 14, 0, 0.5) + (i > 56 ? ((i - 56) / 14) * 0.5 : 0);
        const mx = f.x + f.boss!.mouth[0], my = f.y + f.boss!.mouth[1];
        if (i > 8 && i < 54) for (let j = 0; j < 5; j++) b.parts.add({ x: mx, y: my, vx: 5 + Math.random() * 3, vy: 0.4 + (Math.random() - 0.5) * 2.2, c: ['#ffffff', '#ff80e0', '#c040ff', '#6020a0'][(Math.random() * 4) | 0], life: 40, s: j < 2 ? 2 : 1, glow: j === 0 ? 5 : 0 });
        if (i === 34) { b.shake = 7; all((h) => hit(b, h, magic(f, h, 0.72))); }
        yield;
      }
      f.atkA = 0;
    } else {
      b.banner = '骨の雨'; se('roar'); yield* wait(20);
      for (let i = 0; i < 3; i++) { const tg = rt(); if (tg.hp <= 0) continue; const [x, y] = center(tg); b.fx.push(streakFx(x - 60, -20, x, y, 10, '#fff0d0')); yield* wait(10); hit(b, tg, phys(f, tg, 0.55)); yield* wait(6); }
    }
  } else if (f.kind === 'zenos') {
    const [cx, cy] = center(f);
    if (f.charge) {
      b.banner = '終焉の光'; f.charge = false; se('charge');
      for (let i = 0; i < 30; i++) { b.dark = i / 40; yield; }
      se('boom'); b.flashA = 1.2; b.shake = 16;
      all((h) => b.fx.push(pillarFx(h.x, h.y + 6, 50, 44, ['#ff4080', '#ffd080', '#ffffff'])));
      b.fx.push(ringFx(400, 190, 10, 200, '#ffd080', 44, 0.3));
      yield* wait(8);
      all((h) => hit(b, h, magic(f, h, 1.45)));
      for (let i = 0; i < 40; i++) { b.dark = 0.75 * (1 - i / 40); yield; }
      b.dark = 0;
    } else if (f.phase === 0 && f.hp < f.mhp / 2) {
      b.banner = '星喰みが真の姿を現す……！'; b.gold = true; se('roar'); playMusic('final');
      for (let i = 0; i < 90; i++) { b.shake = 5 + i / 12; if (i % 8 === 0) { b.fx.push(ringFx(cx, cy, 10, 200, i % 16 ? '#ff80a0' : '#ffffff', 36, 0.8)); se('hit'); } if (i === 60) { f.phase = 1; b.flashA = 1.3; b.flashC = '#ffd0e0'; se('boom'); f.atk = Math.round(f.atk * 1.2); f.mag = f.atk; } yield; }
      b.flashC = '#ffffff'; b.gold = false;
    } else if (r < 0.4) {
      const tg = rt(); b.banner = '虚空の掌';
      yield* bossAnim(f, 34, () => { const [x, y] = center(tg); se('crit'); b.fx.push(ringFx(x, y, 50, 4, '#c040ff', 14, 1), flashDisc(x, y, 30, '#c040ff'), clawFx(x, y, '#c040ff')); b.parts.burst(x, y, 24, ['#c040ff', '#ff80e0', '#30104c'], 3, 30); hit(b, tg, phys(f, tg, 1)); });
    } else if (r < 0.72) {
      b.banner = '星喰い'; se('magic'); let total = 0;
      all((h) => { const [x, y] = center(h); b.fx.push(boltFx(x, y, cx, cy, 34, '#ff60c0')); });
      yield* wait(10);
      all((h) => { total += hit(b, h, magic(f, h, 0.66)); });
      yield* wait(26);
      const amt = Math.min(f.mhp - f.hp, total); f.hp += amt; if (amt > 0) pop(b, f, '+' + amt, '#90ffb0'); se('heal');
    } else {
      b.banner = '星喰みは光を集めている……！'; se('charge'); f.charge = true;
      for (let i = 0; i < 56; i++) { const a = Math.random() * TAU, d = 70 + Math.random() * 60; b.parts.add({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: (-Math.cos(a) * d) / 22, vy: (-Math.sin(a) * d) / 22, c: i % 2 ? '#ffd080' : '#ff80c0', life: 22, glow: i % 3 ? 0 : 5 }); if (i % 14 === 0) b.fx.push(ringFx(cx, cy, 120, 10, '#ffd080', 20, 1)); yield; }
    }
  } else {
    const tg = rt();
    if (f.kind === 'wisp' || f.kind === 'eye' || f.kind === 'shard') {
      se('magic');
      for (let i = 0; i < 14; i++) { f.oy = -Math.sin((i / 13) * Math.PI) * 5; yield; }
      const [sx, sy] = center(f), [tx, ty] = center(tg), col = f.kind === 'wisp' ? '#80ffd0' : f.kind === 'eye' ? '#ff60c0' : '#80e0ff';
      b.fx.push(boltFx(sx, sy, tx, ty, 18, col)); yield* wait(18);
      b.fx.push(flashDisc(tx, ty, 18, col)); hit(b, tg, magic(f, tg, 0.95));
    } else {
      for (let i = 0; i < 8; i++) { f.ox += 6; f.oy = -Math.sin((i / 7) * Math.PI) * 9; yield; }
      se('slash'); const [tx, ty] = center(tg); b.fx.push(clawFx(tx, ty));
      yield* wait(4); hit(b, tg, phys(f, tg, 1)); yield* wait(8);
      for (let i = 0; i < 8; i++) { f.ox -= 6; yield; }
      f.oy = 0;
    }
  }
  yield* wait(14);
  b.banner = '';
}

// ---------------------------------------------------------------- 進行
export function* runBattle(party: Member[], items: Record<string, number>, kinds: string[], sceneId: string, cam: number): Co<boolean> {
  const b = (B = new BState());
  b.scene = getScene(sceneId); b.cam = clamp(cam, 0, b.scene.width - W);
  const bossK = kinds.find((k) => FOES[k].boss);
  const fpos = bossK ? [[bossK === 'zenos' ? 164 : 150, 198]] : [[[150, 194]], [[108, 188], [196, 202]], [[84, 188], [158, 204], [228, 188]]][kinds.length - 1];
  kinds.forEach((k, i) => {
    const d = FOES[k];
    const f: Fighter = { party: false, name: d.name, kind: k, hp: d.hp, mhp: d.hp, mp: 0, mmp: 0, atk: d.atk, def: d.def, mag: d.atk, spd: d.spd, x: fpos[i][0], y: fpos[i][1], ox: -60, oy: 0, flash: 0, hurtT: 0, pose: '', guard: false, alpha: 0, atkA: 0, phase: 0, charge: false, exp: d.exp, hgt: 30, shown: d.hp };
    if (d.boss) { f.boss = getBoss(k); f.hgt = f.boss.h; f.ox = 0; } else { f.spr = getFoe(k); f.hgt = f.spr.h; }
    b.foes.push(f);
  });
  party.forEach((m, i) => b.heroes.push({ party: true, name: m.name, kind: m.key, hp: m.hp, mhp: m.mhp, mp: m.mp, mmp: m.mmp, atk: m.atk, def: m.def, mag: m.mag, spd: m.spd, x: 392 + i * 30, y: 186 + i * 15, ox: 90, oy: 0, flash: 0, hurtT: 0, pose: 'walk', guard: false, alpha: 1, atkA: 0, phase: 0, charge: false, m, exp: 0, hgt: 28, shown: m.hp }));
  playMusic(bossK ? 'boss' : 'battle');
  yield;
  if (bossK) { se('roar'); for (let i = 0; i < 90; i++) { const k = i / 89; for (const h of b.heroes) h.ox = 90 * Math.max(0, 1 - k * 3); b.foes[0].alpha = k; b.shake = 3; yield; } }
  else for (let i = 0; i < 30; i++) { const k = i / 29; for (const h of b.heroes) h.ox = 90 * (1 - k); for (const f of b.foes) { f.alpha = k; f.ox = -60 * (1 - k); } yield; }
  for (const h of b.heroes) { h.pose = 'ready'; h.ox = 0; }
  for (const f of b.foes) { f.alpha = 1; f.ox = 0; }
  yield* note(b, bossK ? FOES[bossK].name + 'が立ちはだかる！' : b.foes[0].name + (kinds.length > 1 ? 'たち' : '') + 'があらわれた！', bossK ? 90 : 56, !!bossK);

  for (;;) {
    const order = [...b.heroes, ...b.foes].filter((f) => f.hp > 0).map((f) => ({ f, k: f.spd * (0.8 + Math.random() * 0.4) })).sort((p, q) => q.k - p.k);
    for (const { f } of order) {
      if (f.hp <= 0) continue;
      if (f.party) yield* heroTurn(b, f, items); else yield* foeTurn(b, f);
      yield* wait(8);
      if (b.foes.every((e) => e.hp <= 0)) {
        const boss = b.foes.find((e) => e.boss);
        if (boss) {
          playMusic('');
          for (let i = 0; i < 160; i++) {
            b.shake = 4;
            if (i % 6 === 0) { const x = boss.x + (Math.random() - 0.5) * 150, y = boss.y - Math.random() * boss.hgt * 0.85; b.parts.burst(x, y, 16, ['#ffffff', '#ffe890', '#ff80c0'], 3.4, 30); b.fx.push(flashDisc(x, y, 26)); se(i % 18 ? 'hit' : 'boom'); boss.flash = 5; }
            if (i > 100) { boss.alpha = 1 - (i - 100) / 60; b.flashA = ((i - 100) / 60) * 1.1; }
            yield;
          }
          boss.alpha = 0; se('boom');
          for (let i = 0; i < 60; i++) { if (i < 30) b.flashA = 1.1; b.parts.add({ x: boss.x + (Math.random() - 0.5) * 160, y: 190 - Math.random() * 150, vy: -0.6 - Math.random(), c: i % 2 ? '#ffffff' : '#ffe890', life: 80, glow: 4 }); yield; }
        }
        yield* wait(30);
        playMusic(''); se('win');
        for (const h of b.heroes) { if (h.hp > 0) h.pose = 'win'; h.m!.hp = Math.max(1, h.hp); h.m!.mp = h.mp; }
        const exp = b.foes.reduce((s, e) => s + e.exp, 0);
        yield* wait(40);
        if (exp > 0) {
          yield* say('', `戦いに勝利した！\n${exp} の経験値を得た。`, true);
          for (const m of party) { m.exp += exp; for (;;) { const msgs = levelUp(m); if (!msgs) break; se('lvup'); const h = b.heroes.find((q) => q.m === m)!; h.mhp = m.mhp; h.mmp = m.mmp; h.hp = m.hp; h.mp = m.mp; yield* say('', msgs.join('\n'), true); } }
        } else yield* wait(60);
        return true;
      }
      if (b.heroes.every((h) => h.hp <= 0)) {
        playMusic(''); b.banner = '灯は、消えた……';
        for (let i = 0; i < 130; i++) { b.dark = Math.min(0.85, i / 90); yield; }
        return false;
      }
    }
  }
}

export function tickBattle() {
  const b = B;
  if (!b) return;
  b.parts.update();
  b.fx = b.fx.filter((f) => ++f.t < f.life);
  b.pops = b.pops.filter((p) => ++p.t < 56);
  b.shake *= 0.86; if (b.shake < 0.5) b.shake = 0;
  b.flashA *= 0.88; if (b.flashA < 0.03) b.flashA = 0;
  for (const f of [...b.foes, ...b.heroes]) {
    if (f.flash > 0) f.flash--;
    if (f.hurtT > 0) f.hurtT--;
    f.shown += (f.hp - f.shown) * 0.2;
    if (!f.party && !f.boss && f.hp <= 0 && f.alpha > 0) { f.alpha -= 0.04; f.oy += 0.3; }
  }
}

function shadow(ctx: Ctx, x: number, y: number, w: number) {
  ctx.fillStyle = 'rgba(8,4,20,0.45)';
  ctx.fillRect(x - w, y - 1, w * 2, 2); ctx.fillRect(x - w + 2, y - 2, w * 2 - 4, 1); ctx.fillRect(x - w + 2, y + 1, w * 2 - 4, 1);
}
function drawFighter(ctx: Ctx, f: Fighter, t: number) {
  if (f.alpha <= 0.02) return;
  const x = Math.round(f.x + f.ox), y = Math.round(f.y + f.oy), white = f.flash > 0 && (f.flash & 2) > 0;
  if (f.alpha < 1) ctx.globalAlpha = Math.ceil(f.alpha * 5) / 5;
  if (f.party) {
    const cs = getChar(f.kind);
    shadow(ctx, x, Math.round(f.y), 9);
    if (f.hp <= 0) ctx.drawImage(cs.down, x - 16, y - 27);
    else {
      let c = cs.ready[(t >> 5) & 1];
      if (white) c = cs.white;
      else if (f.pose === 'walk') c = cs.walk[(t >> 2) & 3];
      else if (f.pose === 'atk0') c = cs.atk[0];
      else if (f.pose === 'atk1') c = cs.atk[1];
      else if (f.pose === 'cast') c = cs.cast;
      else if (f.pose === 'win') c = (t >> 4) & 1 ? cs.win : cs.ready[0];
      else if (f.hurtT > 0) c = cs.hurt;
      else if (f.hp < f.mhp * 0.25) c = cs.hurt;
      drawChar(ctx, c, x + (f.hurtT > 12 ? 3 : 0), y, true);
      if (f.kind === 'rio' && !white) drawScarf(ctx, x, y, -1, t, f.pose === 'walk' ? 1 : 0.4);
      if (f.guard) { ctx.fillStyle = '#8ff4ff'; for (let i = 0; i < 10; i++) { const a = -1.2 + i * 0.27 + Math.PI; ctx.fillRect(Math.round(x - 6 + Math.cos(a) * 14), Math.round(y - 14 + Math.sin(a) * 16), 1, 2); } }
    }
  } else if (f.boss) f.boss.draw(ctx, x, y, t, { white, atk: f.atkA, phase: f.phase });
  else {
    const s = f.spr!, bob = s.float ? Math.round(Math.sin(t * 0.06 + f.x) * 3) - s.float : 0;
    if (f.hp > 0) shadow(ctx, x, Math.round(f.y), (s.w >> 1) - 4);
    ctx.drawImage(white ? s.white : s.f[(t >> 4) % s.f.length], x - (s.w >> 1), y - s.h + bob + 2);
  }
  ctx.globalAlpha = 1;
}

export function drawBattle(ctx: Ctx) {
  const b = B;
  if (!b) return;
  const t = clock.t;
  ctx.save();
  if (b.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * b.shake), Math.round((Math.random() - 0.5) * b.shake));
  drawScene(ctx, b.scene, b.cam, t, OY);
  if (b.dark > 0) { ctx.globalAlpha = Math.min(1, b.dark); ctx.fillStyle = '#05030f'; ctx.fillRect(-24, -24, W + 48, H + 48); ctx.globalAlpha = 1; }
  for (const f of [...b.foes, ...b.heroes].sort((p, q) => p.y - q.y)) drawFighter(ctx, f, t);
  b.parts.draw(ctx);
  for (const f of b.fx) f.draw(ctx, f.t / f.life, f.t);
  if (b.flashA > 0) { ctx.globalAlpha = Math.min(1, b.flashA); ctx.fillStyle = b.flashC; ctx.fillRect(-24, -24, W + 48, H + 48); ctx.globalAlpha = 1; }
  ctx.restore();
  if (b.bars > 0) { ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, b.bars); }
  // カーソル
  if (b.target) for (const f of b.target) {
    const [cx, cy] = center(f), ty = f.boss ? cy - 46 : f.y + f.oy - f.hgt - 12;
    ctx.drawImage(props().curD, Math.round(cx) - 5, Math.round(Math.max(34, ty) + Math.sin(t * 0.2) * 2));
  }
  // ダメージ数値
  for (const p of b.pops) { const k = p.t / 56, y = p.y - Math.sin(Math.min(1, k * 2.4) * Math.PI) * 10 - k * 8; if (k > 0.8 && p.t & 1) continue; text(ctx, p.s, p.x, y, p.c, '#0a0818', 1, true); }
  // HUD
  win(ctx, 4, 208, 168, 58);
  b.foes.filter((f) => f.hp > 0).slice(0, 3).forEach((f, i) => text(ctx, f.name, 16, 212 + i * 16, '#ffffff'));
  win(ctx, 176, 208, 300, 58);
  b.heroes.forEach((h, i) => {
    const x = 186, y = 215 + i * 24, act = b.active === h;
    if (act) ctx.drawImage(props().cur, x - 5 + Math.round(Math.sin(t * 0.2)), y + 3);
    text(ctx, h.name, x + 8, y, h.hp <= 0 ? '#ff7080' : act ? '#fff0a0' : '#ffffff');
    tiny(ctx, 'HP', x + 62, y + 2, '#9fe8ff'); tiny(ctx, `${h.hp}/${h.mhp}`, x + 150, y + 2, h.hp < h.mhp * 0.25 ? '#ff9a9a' : '#ffffff', true);
    bar(ctx, x + 62, y + 10, 88, h.shown / h.mhp, h.hp < h.mhp * 0.25 ? '#ff5060' : '#50e090', h.hp < h.mhp * 0.25 ? '#ffa0a8' : '#b0ffd0');
    tiny(ctx, 'MP', x + 164, y + 2, '#c8a8ff'); tiny(ctx, `${h.mp}/${h.mmp}`, x + 282, y + 2, '#ffffff', true);
    bar(ctx, x + 164, y + 10, 118, h.mmp ? h.mp / h.mmp : 0, '#8a70ff', '#c8b8ff');
  });
  const boss = b.foes.find((f) => f.boss);
  if (boss && boss.alpha > 0.9 && boss.hp > 0) { text(ctx, boss.name, 10, 6, '#ffe890', '#0a0818', 0, true); bar(ctx, 12, 25, 150, boss.shown / boss.mhp, boss.phase ? '#ff4080' : '#e0a040', '#ffe8b0'); }
  if (b.banner) { const w = tw(b.banner) + 36, x = Math.round((W - w) / 2); win(ctx, x, 30, w, 26); text(ctx, b.banner, x + 18, 35, b.gold ? '#ffe890' : '#ffffff'); }
  void H; void GY; void ui;
}
