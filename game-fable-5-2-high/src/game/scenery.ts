// 各地方の多重スクロール背景を「描き下ろす」
import { W, H, GY, TAU, Pix, P, hex, ramp, bayer, fbm, rng, clamp, lerp, glow, Parts, Paint } from './pix';
import * as K from './scenekit';
import { Light, Star } from './scenekit';
import { OUT } from './sprites';

type Ctx = CanvasRenderingContext2D;
export interface Layer { c?: HTMLCanvasElement; f: number; fn?: (ctx: Ctx, cam: number, t: number, oy: number) => void }
export interface Scene {
  id: string; width: number; sky: HTMLCanvasElement; stars: Star[]; back: Layer[]; ground: HTMLCanvasElement; front: HTMLCanvasElement | null; ff: number;
  lights: Light[]; smokes: number[][]; grass: string[] | null; ambient: (ps: Parts, cam: number, t: number) => void;
}
const hsh = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function cloudLayer(defs: { c: HTMLCanvasElement; x: number; y: number; sp: number }[], f: number): Layer {
  return { f, fn: (ctx, cam, t, oy) => { for (const d of defs) { const span = W + 260, x = ((((d.x + t * d.sp - cam * f) % span) + span) % span) - 130; ctx.drawImage(d.c, Math.round(x), d.y + oy); } } };
}
function frontRidge(p: Pix, col: number, rimC: number, seed: number, base: number, amp: number, spike = 6) {
  const r = rng(seed);
  for (let x = 0; x < p.w; x++) {
    const h = Math.round(base + fbm(x * 0.025, 1, seed) * amp + (r() < 0.3 ? r() * spike : 0));
    for (let y = H - h; y < H; y++) p.px(x, y, y === H - h ? rimC : col);
  }
}
function flowers(g: Pix, x0: number, x1: number, n: number, cols: number[], seed: number, stem = hex('#3a8a50')) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) { const x = (x0 + r() * (x1 - x0)) | 0, h = 2 + ((r() * 3) | 0); g.rect(x, GY - h, 1, h, stem); g.px(x, GY - h - 1, cols[(r() * cols.length) | 0]); if (r() < 0.4) { g.px(x - 1, GY - h, cols[0]); g.px(x + 1, GY - h, cols[0]); } }
}
function mist(p: Pix, y0: number, h: number, col: number, seed: number, dens = 0.6) {
  for (let y = y0; y < y0 + h; y++) for (let x = 0; x < p.w; x++) {
    const e = Math.sin(((y - y0) / h) * Math.PI) * (0.25 + fbm(x * 0.014, y * 0.05, seed) * 1.3) * dens;
    if (p.get(x, y) && bayer(x, y) < e) p.px(x, y, col);
  }
}
function rock(g: Pix, x: number, y: number, rx: number, ry: number, cs: number[], seed: number) {
  g.ell(x, y, rx, ry, (px, py) => (py > y ? 0 : ramp(cs, clamp(0.35 + (px - x) / (rx * 3) + (py - y + ry) / (ry * 2.5) + (fbm(px * 0.3, py * 0.3, seed) - 0.5) * 0.5, 0, 1), px, py)));
}

// =============================================================== 序章: 風渡りの原
function plains(): Scene {
  const RW = 2600, lights: Light[] = [], smokes: number[][] = [], r = rng(101);
  const sky = new Pix(W, H);
  K.skyGrad(sky, P('#1b1a4a #2a2868 #4c3688 #84489a #c45c90 #f08a6c #ffbe70 #ffe8a8'), 0, 208);
  K.halo(sky, 342, 188, 26, P('#fffde8 #fff0b0 #ffd880'), P('#fff0b0 #ffd080 #ffb070 #f08a6c'), 88);

  // 遠景: 巨神の肋骨が空に架かる
  const l1 = new Pix(K.layerW(RW, 0.04), H), bone = P('#d8b0c8 #a884b8 #7c5c9e #5e4688'), fog = hex('#e0807c');
  for (let i = 6; i >= 0; i--) K.rib(l1, 40 + i * 78, 216, 215 - i * 13 - (i % 2) * 22, 1, 11.5 - i * 0.8, bone, i === 2 ? 0.6 : i === 5 ? 0.42 : 1, i + 3, fog, 140);
  for (let x = 0; x < l1.w; x++) { const y0 = 204 - Math.abs(Math.sin(x * 0.085)) * 7 - fbm(x * 0.03, 0, 3) * 6; for (let y = Math.round(y0); y < 232; y++) l1.px(x, y, bayer(x, y) < (y - y0) / 30 ? fog : bone[3]); }
  K.island(l1, 470, 64, 50, 26, P('#a884b8 #7c5c9e #5e4688'), P('#e8c0a0 #b89ab0'), 5);
  K.island(l1, 232, 38, 30, 16, P('#a884b8 #7c5c9e #5e4688'), P('#e8c0a0 #b89ab0'), 7);
  l1.rim(hex('#ffd8a8'), 1, -1, (_x, y) => y < 180);

  const cc = P('#fff0c8 #ffb888 #d07898 #8a5098'), clouds = cloudLayer([
    { c: K.cloudPix(110, 26, cc, 1).canvas(), x: 40, y: 30, sp: 0.02 }, { c: K.cloudPix(70, 18, cc, 2).canvas(), x: 260, y: 62, sp: 0.03 },
    { c: K.cloudPix(150, 30, cc, 3).canvas(), x: 420, y: 96, sp: 0.016 }, { c: K.cloudPix(60, 14, cc, 4).canvas(), x: 600, y: 44, sp: 0.035 }], 0.06);

  const l3 = new Pix(K.layerW(RW, 0.1), H);
  K.ridge(l3, { seed: 11, base: 210, amp: 100, f: 0.011, sharp: true, cs: P('#e0909c #ac6a9c #7e5092 #5e3e82'), fog: hex('#f09a78'), fogY: 150, fogA: 0.9, snow: hex('#ffe4d4'), snowY: 122 });

  const l4 = new Pix(K.layerW(RW, 0.22), H), mills: number[][] = [];
  const h4 = K.ridge(l4, { seed: 21, base: 216, amp: 48, f: 0.006, cs: P('#9c6c8c #70507e #4e3a6a'), rimC: hex('#ffb880'), fog: hex('#c0647c'), fogY: 198, fogA: 0.6 });
  for (const mx of [120, 420, 660, 880]) { const my = Math.round(h4[mx]); l4.poly([[mx - 4, my + 2], [mx - 2, my - 20], [mx + 2, my - 20], [mx + 4, my + 2]], hex('#4e3a6a')); l4.poly([[mx - 4, my - 20], [mx, my - 25], [mx + 4, my - 20]], hex('#70507e')); mills.push([mx, my - 20]); }
  for (let ax = 250; ax < 380; ax += 18) { if (ax === 304) continue; const ay = Math.round(h4[ax]); l4.rect(ax, 174, 5, ay - 172, hex('#4e3a6a')); l4.rect(ax - 7, 170, 19, 5, hex('#5c4474')); l4.rect(ax - 7, 170, 19, 1, hex('#ffb880')); }
  const millFn: Layer = { f: 0.22, fn: (ctx, cam, t, oy) => {
    ctx.fillStyle = '#3c2c58';
    for (const [mx, my] of mills) { const x = mx - Math.round(cam * 0.22); if (x < -20 || x > W + 20) continue; for (let k = 0; k < 4; k++) { const a = t * 0.012 + (k * TAU) / 4 + mx; for (let d = 2; d < 14; d++) ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(my + Math.sin(a) * d) + oy, d > 5 ? 2 : 1, d > 5 ? 2 : 1); } }
  } };

  const l5 = new Pix(K.layerW(RW, 0.45), H);
  const h5 = K.ridge(l5, { seed: 31, base: 224, amp: 34, f: 0.008, cs: P('#5e6e54 #40544a #2e3e46'), rimC: hex('#f0c878') });
  const leafFar = P('#ffd890 #b0a058 #58784a #36564a #263e48');
  for (let i = 0; i < 46; i++) { const x = (r() * l5.w) | 0, y = h5[x] + 2; if (r() < 0.55) K.tree(l5, x, y, 20 + r() * 16, 8 + r() * 6, P('#4a3a44 #2e2434'), leafFar, i + 50); else K.pine(l5, x, y, 16 + r() * 14, 10 + r() * 4, P('#c8b060 #40584a #2c4044 #20303c')); }

  // 歩行面
  const g = new Pix(RW, H), trunkC = P('#a87858 #7a5244 #50343a'), leaf = P('#fff0a0 #c8d068 #78a850 #427a4c #2a564a');
  K.groundFill(g, P('#e0e878 #98c85c #58a052 #34744e'), P('#b07a50 #845442 #5e3c3e #40293a #2a1e30'), 5, P('#c0e870 #78c060'), P('#d0b8a8 #8e7884 #5c4c62'));
  K.tree(g, 44, GY, 74, 26, trunkC, leaf, 1); K.tree(g, 228, GY, 52, 18, trunkC, leaf, 2); K.tree(g, 640, GY, 64, 22, trunkC, leaf, 3);
  K.house(g, 96, GY, 62, 40, 11, lights, smokes); K.house(g, 296, GY, 56, 36, 12, lights, smokes); K.house(g, 520, GY, 72, 44, 13, lights, smokes); K.house(g, 730, GY, 58, 38, 14, lights, smokes);
  for (const lx of [262, 480, 700, 905]) K.lamp(g, lx, GY, 30, lights);
  const fence = (x0: number, x1: number) => { for (let x = x0; x < x1; x++) { g.px(x, GY - 8, hex('#a87858')); g.px(x, GY - 4, hex('#7a5244')); if ((x - x0) % 9 === 0) g.rect(x, GY - 11, 2, 11, hex('#7a5244')); } };
  fence(370, 452); fence(820, 892);
  g.rect(940, GY - 50, 4, 50, hex('#6a4030')); g.rect(996, GY - 50, 4, 50, hex('#6a4030')); g.rect(932, GY - 54, 76, 5, hex('#8a5438')); g.rect(936, GY - 46, 68, 2, hex('#6a4030'));
  g.rect(952, GY - 44, 1, 8, OUT); g.rect(950, GY - 36, 5, 6, hex('#ffe078')); lights.push({ x: 952, y: GY - 33, r: 16, c: '#ffb050' });
  g.rect(986, GY - 44, 1, 8, OUT); g.rect(984, GY - 36, 5, 6, hex('#ffe078')); lights.push({ x: 986, y: GY - 33, r: 16, c: '#ffb050' });
  g.rect(1040, GY - 16, 2, 16, hex('#6a4030')); g.rect(1033, GY - 20, 16, 8, hex('#c89868')); g.rect(1035, GY - 17, 12, 1, hex('#6a4030')); g.rect(1035, GY - 15, 9, 1, hex('#6a4030'));
  const stone = P('#f0e0d0 #c0a8a8 #8a7488 #5c4a68');
  K.tree(g, 1110, GY, 58, 20, trunkC, leaf, 4); K.tree(g, 1290, GY, 84, 30, trunkC, leaf, 5); K.tree(g, 1900, GY, 66, 24, trunkC, leaf, 6); K.tree(g, 2140, GY, 48, 17, trunkC, leaf, 7); K.tree(g, 2520, GY, 80, 28, trunkC, leaf, 8);
  K.pillar(g, 1540, GY, 54, 11, stone, 1, hex('#78a850')); K.pillar(g, 1600, GY, 22, 11, stone, 2, hex('#78a850')); K.pillar(g, 1674, GY, 70, 12, stone, 3, hex('#78a850'));
  g.rect(1536, GY - 60, 19, 6, (x, y) => ramp(stone, (x - 1536) / 19, x, y));
  K.pillar(g, 1976, GY, 78, 13, stone, 4, hex('#78a850')); K.pillar(g, 2040, GY, 78, 13, stone, 5, hex('#78a850'));
  for (let a = Math.PI; a < TAU - 0.5; a += 0.01) { const ax = 2014.5 + Math.cos(a) * 32, ay = GY - 78 + Math.sin(a) * 26; g.disc(ax, ay, 4.5, (x, y) => ramp(stone, clamp(0.5 + (x - 2014) / 80 + (fbm(x * 0.3, y * 0.3, 2) - 0.5) * 0.5, 0, 1), x, y)); }
  // 目の前にそびえる肋骨
  const nb = P('#fff6e4 #ecd8bc #bc9c9c #846c84');
  K.rib(g, 2226, GY + 6, 210, 1, 14, nb, 1, 9); K.rib(g, 2356, GY + 6, 170, 1, 12, nb, 0.38, 10);
  for (let x = 2210; x < 2380; x++) for (let y = 40; y < GY; y++) if (g.get(x, y) && !g.get(x, y - 1) && fbm(x * 0.1, 0, 4) > 0.5) { g.px(x, y, hex('#78a850')); g.px(x, y + 1, hex('#427a4c')); }
  for (const [rx, rw] of [[1180, 7], [1460, 9], [1760, 6], [2090, 8], [2440, 7]]) rock(g, rx, GY + 1, rw, rw * 0.7, stone, rx);
  flowers(g, 1050, 2600, 150, P('#ffffff #ffe060 #ff8098 #a0d0ff'), 3); flowers(g, 60, 900, 40, P('#ffffff #ffe060 #ff8098'), 4);

  const f = new Pix(K.layerW(RW, 1.5), H), dk = hex('#150f26'), rm = hex('#3a2848');
  frontRidge(f, dk, rm, 9, 5, 14, 9);
  for (let i = 0; i < 60; i++) { const x = r() * f.w, hh = 18 + r() * 22; f.limb(x, H, x + (r() - 0.5) * 8, H - hh, 0.6, 0.4, dk); f.ell(x + (r() - 0.5) * 6, H - hh - 3, 1.5, 4, dk); }
  for (let i = 0; i < 16; i++) { const x = 200 + r() * (f.w - 300), rr = 10 + r() * 12; for (let k = 0; k < 4; k++) f.disc(x + (r() - 0.5) * rr * 2, H - rr * 0.4, rr * (0.6 + r() * 0.5), dk); }

  return {
    id: 'plains', width: RW, sky: sky.canvas(), stars: K.mkStars(70, 5, 90), ff: 1.5, lights, smokes, grass: ['#c0e870', '#98c85c', '#f0f090', '#78c060'],
    back: [{ c: l1.canvas(), f: 0.04 }, clouds, { f: 0.05, fn: (ctx, _c, t, oy) => { ctx.fillStyle = '#3a2858'; for (let i = 0; i < 9; i++) { const x = Math.round(((t * 0.22 + i * 17 + (i % 3) * 9) % (W + 120)) - 60), y = 70 + ((i * 37) % 28) + Math.round(Math.sin(t * 0.02 + i) * 3) + oy, fl = Math.sin(t * 0.18 + i * 1.7) > 0 ? -1 : 1; ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y + fl, 1, 1); ctx.fillRect(x + 1, y + fl, 1, 1); ctx.fillRect(x - 2, y + fl * 2, 1, 1); ctx.fillRect(x + 2, y + fl * 2, 1, 1); } } },
      { c: l3.canvas(), f: 0.1 }, { c: l4.canvas(), f: 0.22 }, millFn, { c: l5.canvas(), f: 0.45 }],
    ground: g.canvas(), front: f.canvas(),
    ambient: (ps, cam, t) => {
      if (t % 5 === 0) ps.add({ x: cam + Math.random() * (W + 80) - 80, y: 120 + Math.random() * 110, vx: 0.35 + Math.random() * 0.4, vy: -0.08 - Math.random() * 0.12, c: Math.random() < 0.7 ? '#fff8c8' : '#ffd078', life: 260, wob: 0.25 });
    },
  };
}

// =============================================================== 第一章: 忘却の森
function forest(): Scene {
  const RW = 2400, lights: Light[] = [], r = rng(202);
  const sky = new Pix(W, H);
  K.skyGrad(sky, P('#030714 #06122a #0a2440 #0f3c56 #18586a #2a7a80'), 0, 232);
  K.halo(sky, 352, 60, 22, [], P('#d8fff8 #8fe8e0 #48b0b8 #2a7a90'), 70);
  K.moon(sky, 352, 60, 25, P('#ffffff #e8fffa #b0ecec #78c0cc'), false);

  const canopy = (p: Pix, depth: number, cs: number[], seed: number) => {
    for (let x = 0; x < p.w; x++) {
      const d = depth * (0.45 + fbm(x * 0.018, 0, seed) * 0.9) + Math.abs(Math.sin(x * 0.13 + seed)) * 7 + fbm(x * 0.15, 3, seed) * 10;
      for (let y = 0; y < d; y++) p.px(x, y, d - y < 6 && bayer(x, y) > (d - y) / 6 ? 0 : ramp(cs, clamp(y / d * 0.6 + (fbm(x * 0.2, y * 0.2, seed) - 0.35) * 0.9, 0, 1), x, y));
    }
  };
  const fogC = hex('#226a74');
  const l1 = new Pix(K.layerW(RW, 0.05), H);
  for (let x = 14; x < l1.w; x += 26 + r() * 30) K.trunk(l1, x, 9 + r() * 14, 0, 236, P('#3e929a #2c7084 #1f5a70 #174860'), (x | 0) + 1, fogC, 110);
  canopy(l1, 34, P('#1f5a70 #174860 #123a52'), 3);
  const beam = K.beamSprite(30, 210, '#b8fff0'), beam2 = K.beamSprite(16, 190, '#b8fff0');
  const beams: Layer = { f: 0.1, fn: (ctx, cam, t, oy) => {
    const oc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const x = i * 150 + ((i * 53) % 60) - cam * 0.1 - 60; if (x < -160 || x > W + 20) continue; ctx.globalAlpha = 0.35 + Math.sin(t * 0.012 + i * 2.1) * 0.25; ctx.drawImage(i % 2 ? beam2 : beam, Math.round(x), oy); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = oc;
  } };
  const l2 = new Pix(K.layerW(RW, 0.14), H);
  for (let x = 30; x < l2.w; x += 50 + r() * 50) {
    const w = 18 + r() * 16; K.trunk(l2, x, w, 0, 240, P('#2c6e7c #1d4e62 #143c50 #0e2e42'), (x | 0) + 7, hex('#18586a'), 150);
    for (let k = 0; k < 5; k++) l2.px(x + (r() - 0.5) * w * 0.8, 60 + r() * 130, hex('#8ffce0'));
  }
  for (let i = 0; i < 70; i++) { const x = r() * l2.w, len = 20 + r() * 60; for (let y = 0; y < len; y++) l2.px(x + Math.sin(y * 0.15 + i) * 1.5, 20 + y, y % 9 === 8 ? hex('#3a9a8a') : hex('#0e2e42')); }
  mist(l2, 176, 60, hex('#2a7a80'), 5, 0.55);
  canopy(l2, 44, P('#174860 #0e2e42 #0a2236'), 5);
  const l3 = new Pix(K.layerW(RW, 0.32), H);
  for (let x = 60; x < l3.w; x += 110 + r() * 90) {
    const w = 30 + r() * 22; K.trunk(l3, x, w, 0, 246, P('#215462 #133846 #0b2636 #071a28'), (x | 0) + 9);
    for (let k = 0; k < 3; k++) { const sy = 90 + r() * 110, sd = r() < 0.5 ? -1 : 1, sx = x + sd * w * 0.5; l3.ell(sx, sy, 6, 2.5, (_px, py) => (py > sy ? 0 : hex(k % 2 ? '#7ffce0' : '#ff9ae0'))); l3.rect(sx - 5, sy + 1, 11, 1, hex('#1a6a70')); }
  }
  mist(l3, 196, 50, hex('#1c5a66'), 6, 0.5);
  canopy(l3, 60, P('#0e2e42 #081c2c #050f1c'), 8);

  const g = new Pix(RW, H), bark = P('#4a9488 #2c6468 #184450 #0d2c3a #081c28');
  K.groundFill(g, P('#98f8b8 #50c090 #2c886c #1a5852'), P('#2c4e54 #1d3a44 #142a36 #0e1e2a #0a1420'), 8, P('#60e0a0 #2c9874'), P('#6a9098 #30505c #1a303e'));
  for (const [tx, tw] of [[120, 40], [470, 50], [770, 38], [1130, 54], [1470, 42], [1790, 48], [2330, 70]]) {
    K.trunk(g, tx, tw, 0, GY + 8, bark, tx);
    for (const sd of [-1, 1]) g.curve(tx + sd * tw * 0.5, GY - 14, tx + sd * (tw * 0.5 + 20), GY - 16, tx + sd * (tw * 0.5 + 44), GY + 4, 4, 1.5, (px, py) => ramp(bark, clamp(0.3 + (py - (GY - 18)) / 26, 0, 1), px, py));
    for (let k = 0; k < 4; k++) { const sy = 70 + r() * 120, sd = r() < 0.5 ? -1 : 1, sx = tx + sd * tw * 0.52, col = k % 2 ? '#7ffce0' : '#ffa0e8'; g.ell(sx, sy, 7, 3, (_px, py) => (py > sy ? 0 : hex(col))); g.rect(sx - 6, sy + 1, 13, 1, hex('#1a6a70')); lights.push({ x: sx, y: sy, r: 12, c: k % 2 ? '#40e0c0' : '#e060c0' }); }
    for (let y = 30; y < GY; y += 3) if (hsh(y + tx) > 0.6) g.px(tx - tw * 0.3 + hsh(y * 3 + tx) * tw * 0.6, y, hex('#60e0a0'));
  }
  const shroom = (x: number, hgt: number, col: string, big = false) => {
    g.rect(x, GY - hgt, big ? 2 : 1, hgt, hex('#d8fff0'));
    g.ell(x + (big ? 0.5 : 0), GY - hgt, big ? 5 : 3, big ? 3.5 : 2, (_px, py) => (py > GY - hgt ? 0 : hex(col)));
    g.px(x - 1, GY - hgt - 1, hex('#ffffff'));
    lights.push({ x, y: GY - hgt, r: big ? 16 : 9, c: col });
  };
  for (let i = 0; i < 70; i++) { const x = 40 + r() * (RW - 80); shroom(x | 0, 3 + ((r() * 7) | 0), ['#60ffd8', '#ff90e8', '#90b8ff'][i % 3], r() < 0.25); }
  for (let i = 0; i < 80; i++) { const x = r() * RW, n = 4 + ((r() * 3) | 0); for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (k - (n - 1) / 2) * 0.42; g.limb(x, GY, x + Math.cos(a) * 9, GY + Math.sin(a) * 8, 0.6, 0.4, k % 2 ? hex('#2c9874') : hex('#50c090')); } }
  const st = P('#a8d8d0 #6a9a9c #3c6470 #203c4c');
  for (const lx of [400, 1010, 1700]) {
    K.pillar(g, lx, GY, 26, 8, st, lx, hex('#50c090')); g.rect(lx - 3, GY - 36, 14, 10, (x, y) => ramp(st, (x - lx + 3) / 14, x, y)); g.rect(lx - 5, GY - 39, 18, 3, st[1]); g.rect(lx, GY - 44, 8, 5, st[2]);
    g.rect(lx + 1, GY - 33, 6, 5, hex('#c8fff0')); lights.push({ x: lx + 4, y: GY - 31, r: 26, c: '#60ffd0' });
  }
  // 森の主の座 — 注連縄の巨木と石環
  for (let x = 2296; x < 2366; x++) { const y = GY - 70 + Math.sin((x - 2296) / 70 * Math.PI) * 7; g.rect(x, y, 1, 4, (x >> 2) % 2 ? hex('#f0e8c0') : hex('#c8b890')); if (x % 14 === 4) { g.rect(x, y + 4, 3, 7, hex('#ffffff')); g.px(x + 1, y + 11, hex('#ffffff')); } }
  for (const sx of [2040, 2084, 2236]) { K.pillar(g, sx, GY, 30 + (sx % 9), 9, st, sx, hex('#50c090')); g.rect(sx + 3, GY - 22, 3, 3, hex('#8ffce0')); lights.push({ x: sx + 4, y: GY - 20, r: 12, c: '#60ffd0' }); }

  const f = new Pix(K.layerW(RW, 1.5), H), dk = hex('#03070e'), rm = hex('#0e2a30');
  frontRidge(f, dk, rm, 12, 6, 16, 12);
  for (let x = 300; x < f.w; x += 560 + r() * 420) { const w = 26 + r() * 14; K.trunk(f, x, w, 0, H, P('#143640 #0b212c #06131c #03090f'), x | 0); }
  for (let i = 0; i < 50; i++) { const x = r() * f.w, n = 5; for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (k - 2) * 0.4; f.limb(x, H - 4, x + Math.cos(a) * 22, H - 4 + Math.sin(a) * 26, 1.4, 0.4, dk); } }
  for (let x = 0; x < f.w; x++) { const d = fbm(x * 0.02, 0, 44) * 34 - 8 + Math.abs(Math.sin(x * 0.2)) * 5; for (let y = 0; y < d; y++) f.px(x, y, d - y < 2 ? rm : dk); }

  return {
    id: 'forest', width: RW, sky: sky.canvas(), stars: K.mkStars(50, 9, 70), ff: 1.5, lights, smokes: [], grass: ['#60e0a0', '#2c9874', '#98f8b8'],
    back: [{ c: l1.canvas(), f: 0.05 }, beams, { c: l2.canvas(), f: 0.14 }, { c: l3.canvas(), f: 0.32 }],
    ground: g.canvas(), front: f.canvas(),
    ambient: (ps, cam, t) => {
      if (t % 9 === 0) ps.add({ x: cam + Math.random() * W, y: 110 + Math.random() * 110, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.2, c: Math.random() < 0.6 ? '#d8ff90' : '#90ffe0', life: 200 + Math.random() * 100, wob: 0.4, glow: 5 });
      if (t % 37 === 0) ps.add({ x: cam + Math.random() * W, y: 50, vx: -0.2, vy: 0.35, c: '#2c9874', life: 400, wob: 0.6, s: 2 });
    },
  };
}

// =============================================================== 第二章: 骸の砂海
function giantSkull(p: Pix, cx: number, gy: number) {
  const cs = P('#ffd8b0 #e0a8a0 #b07c98 #845a88 #5e3e74'), dk = hex('#3a1c4c');
  const pt: Paint = (x, y) => ramp(cs, clamp(0.42 + ((x - cx) / 190) * 0.9 + ((y - (gy - 80)) / 150) * 0.55 + (fbm(x * 0.06, y * 0.06, 3) - 0.5) * 0.6, 0, 1), x, y);
  p.ell(cx - 22, gy - 80, 80, 68, pt);
  p.poly([[cx + 30, gy - 132], [cx + 58, gy - 96], [cx + 66, gy - 66], [cx + 60, gy - 50], [cx + 78, gy - 32], [cx + 74, gy], [cx, gy], [cx, gy - 70]], pt);
  p.ell(cx + 30, gy - 74, 18, 16, dk); p.ell(cx + 27, gy - 76, 12, 10, hex('#1c0c2c'));
  p.poly([[cx + 54, gy - 54], [cx + 65, gy - 44], [cx + 52, gy - 38]], dk);
  p.ell(cx - 10, gy - 52, 16, 10, (x, y) => ramp(cs.slice(2), 0.5 + (y - gy + 52) / 20, x, y));
  for (let i = 0; i < 8; i++) { const tx = cx + 28 + i * 6; p.rect(tx, gy - 28, 5, 12 + (i % 2) * 2, (x, y) => ramp(cs, 0.15 + (x - tx) / 8, x, y)); p.rect(tx + 5, gy - 28, 1, 14, dk); }
  let kx = cx - 40, ky = gy - 146;
  for (let i = 0; i < 46; i++) { p.px(kx, ky, dk); p.px(kx + 1, ky, cs[4]); ky += 1.6; kx += Math.sin(i * 1.3) * 1.6 + 0.5; }
  kx = cx - 80; ky = gy - 96;
  for (let i = 0; i < 30; i++) { p.px(kx, ky, dk); ky += 1.3; kx += Math.cos(i * 0.9) * 1.4 + 0.9; }
}
function desert(): Scene {
  const RW = 2400, lights: Light[] = [], r = rng(303);
  const sky = new Pix(W, H);
  K.skyGrad(sky, P('#1a0f33 #3a1748 #742250 #b83a40 #ee7636 #ffb450 #ffe6a0'), 0, 214);
  K.halo(sky, 150, 170, 38, P('#ffffee #fff4b8 #ffe080'), P('#fff0b0 #ffc868 #f89040 #e06038'), 116);

  const l1 = new Pix(K.layerW(RW, 0.03), H), sw = P('#f0b8a8 #c08498 #946088 #70487c'), fog = hex('#f08a48');
  const fg = (c: number, x: number, y: number) => (y > 150 && bayer(x, y) < (y - 150) / 70 ? fog : c);
  l1.poly([[84, 0], [100, 0], [124, 216], [114, 216]], (x, y) => fg(x < 92 + y * 0.125 ? sw[0] : ramp(sw.slice(1), y / 216, x, y), x, y));
  l1.poly([[52, 30], [136, 44], [135, 51], [51, 37]], (x, y) => ramp(sw, (x - 52) / 84, x, y)); l1.disc(53, 33, 5, sw[1]); l1.disc(135, 48, 5, sw[2]);
  for (let i = 0; i <= 60; i++) { const u = i / 60; if (i % 2) { l1.px(lerp(56, 20, u), lerp(38, 210, u) - Math.sin(u * Math.PI) * -26, sw[2]); if (u < 0.55) l1.px(lerp(134, 190, u), lerp(52, 200, u) + Math.sin(u * Math.PI) * 30, sw[2]); } }
  giantSkull(l1, 372, 216);
  l1.rim(hex('#ffe0a0'), -1, -1, (_x, y) => y < 190);
  for (let x = 0; x < l1.w; x++) for (let y = 150; y < 232; y++) if (l1.get(x, y) && bayer(x, y) < (y - 160) / 60) l1.px(x, y, fog);

  const cc = P('#ffe8b0 #ff9860 #c04858 #6a2858'), clouds = cloudLayer([
    { c: K.cloudPix(160, 14, cc, 11).canvas(), x: 30, y: 48, sp: 0.03 }, { c: K.cloudPix(110, 10, cc, 12).canvas(), x: 300, y: 78, sp: 0.04 }, { c: K.cloudPix(200, 16, cc, 13).canvas(), x: 520, y: 22, sp: 0.022 }], 0.05);
  const l2 = new Pix(K.layerW(RW, 0.1), H);
  K.ridge(l2, { seed: 41, base: 212, amp: 86, f: 0.008, step: 5, cs: P('#e88054 #b4544a #80364a #5c2846'), fog, fogY: 165, fogA: 0.8 });
  const l3 = new Pix(K.layerW(RW, 0.25), H), b3 = P('#fff0d0 #e8b890 #b07c78 #7c4c60');
  const h3 = K.ridge(l3, { seed: 43, base: 224, amp: 46, f: 0.006, cs: P('#ffc474 #ea9c54 #ba6c46 #86463e'), rimC: hex('#ffecb0') });
  for (const bx of [140, 520, 800]) for (let k = 0; k < 6; k++) { const x = bx + k * 15, y = h3[x] + 4, hh = 44 - Math.abs(k - 2.5) * 6; l3.curve(x, y, x + 3, y - hh, x + 22, y - hh - 6, 3.2, 0.8, (px, py) => ramp(b3, clamp(0.2 + (px - x) / 26 + (py - y + hh) / 90, 0, 1), px, py)); }
  { // 砂から突き出す石の巨手
    const hx = 360, hy = h3[360] + 6, st = P('#f0c890 #c89468 #96644e #6a4040'), pt: Paint = (x, y) => ramp(st, clamp(0.25 + (x - hx + 16) / 44 + (fbm(x * 0.2, y * 0.2, 6) - 0.5) * 0.5, 0, 1), x, y);
    l3.limb(hx, hy, hx, hy - 30, 13, 12, pt);
    [[-11, -62, -14], [-3, -72, -3], [6, -70, 8], [14, -58, 18]].forEach(([dx, dy, tx]) => { l3.limb(hx + dx, hy - 34, hx + tx, hy + dy, 3.6, 2.6, pt); });
    l3.limb(hx + 12, hy - 22, hx + 26, hy - 36, 4, 2.6, pt);
  }
  const l4 = new Pix(K.layerW(RW, 0.5), H);
  const h4 = K.ridge(l4, { seed: 47, base: 236, amp: 38, f: 0.007, cs: P('#f4ac5c #cc7c46 #98543e #68343a'), rimC: hex('#ffe0a0') });
  const sand = P('#ffe4ac #e4b47c #ac7c54 #74483e');
  for (let i = 0; i < 16; i++) { const x = 60 + r() * (l4.w - 120), y = h4[x | 0] + 3; if (i % 3 === 0) { l4.poly([[x - 5, y], [x - 3, y - 50], [x, y - 58], [x + 3, y - 50], [x + 5, y]], (px, py) => ramp(sand.slice(1), (px - x + 5) / 10, px, py)); } else K.pillar(l4, x | 0, y, 18 + r() * 30, 8, sand, i); }

  const g = new Pix(RW, H);
  K.groundFill(g, P('#fff4c0 #ffdc8c #f4bc6c #dc9c54'), P('#e4a45c #c48448 #9e6442 #78463a #522e32'), 9, undefined, P('#fff0d0 #c8a888 #8a6860'));
  for (let x = 0; x < RW; x++) { const y = GY + 5 + Math.round(Math.sin(x * 0.07) * 1.5 + fbm(x * 0.02, 0, 3) * 5); if (hsh(x >> 3) > 0.35) g.px(x, y, hex('#fff4c0')); if (hsh((x >> 4) + 9) > 0.5) g.px(x, y + 9, hex('#f4bc6c')); }
  const nb = P('#fffbe8 #f0dcc0 #c4a09c #8c6c80');
  for (const [bx, n, hh] of [[330, 5, 46], [1290, 6, 58], [1720, 4, 40]]) for (let k = 0; k < n; k++) K.rib(g, bx + k * 17, GY + 3, hh - Math.abs(k - (n - 1) / 2) * 6, 1, 3.4, nb, 1, k + bx);
  K.rib(g, 1050, GY + 6, 196, 1, 13, nb, 1, 21); K.rib(g, 1150, GY + 6, 160, 1, 11, nb, 0.5, 22); K.rib(g, 1960, GY + 6, 220, 1, 14, nb, 1, 23); K.rib(g, 2300, GY + 6, 180, -1, 13, nb, 0.8, 24);
  for (const px of [180, 240, 620, 1500, 1560, 1840]) K.pillar(g, px, GY, 24 + hsh(px) * 44, 11, sand, px);
  for (const ox of [700, 1420]) {
    g.poly([[ox - 7, GY], [ox - 5, GY - 62], [ox, GY - 72], [ox + 5, GY - 62], [ox + 7, GY]], (x, y) => ramp(sand, clamp((x - ox + 7) / 14 + (fbm(x * 0.2, y * 0.1, 1) - 0.5) * 0.3, 0, 1), x, y));
    for (let k = 0; k < 5; k++) { g.rect(ox - 2, GY - 54 + k * 9, 4, 1, hex('#8ffcff')); g.px(ox - 1 + (k % 2) * 2, GY - 52 + k * 9, hex('#8ffcff')); lights.push({ x: ox, y: GY - 53 + k * 9, r: 8, c: '#40d0ff' }); }
  }
  for (const [sx, s] of [[480, 9], [900, 12], [1640, 8], [2080, 10]]) { rock(g, sx, GY + 1, s * 1.2, s, nb, sx); g.rect(sx + s * 0.2, GY - s * 0.5, s * 0.35, s * 0.3, OUT); g.rect(sx - s * 0.5, GY - s * 0.5, s * 0.35, s * 0.3, OUT); }
  for (const tx of [820, 1240, 2010]) { const dc = hex('#4a2c34'); g.limb(tx, GY, tx + 3, GY - 30, 2, 1, dc); g.limb(tx + 2, GY - 18, tx - 10, GY - 34, 1, 0.5, dc); g.limb(tx + 3, GY - 26, tx + 14, GY - 40, 1, 0.5, dc); g.limb(tx + 3, GY - 30, tx + 1, GY - 44, 0.8, 0.4, dc); }

  const f = new Pix(K.layerW(RW, 1.5), H), dk = hex('#1c0b1c'), rm = hex('#6a2838');
  frontRidge(f, dk, rm, 14, 4, 12, 3);
  for (let i = 0; i < 26; i++) { const x = r() * f.w, s = 10 + r() * 20; f.poly([[x - s, H], [x - s * 0.5, H - s * 0.9], [x + s * 0.2, H - s * 1.2], [x + s, H]], dk); }
  for (let i = 0; i < 14; i++) { const x = r() * f.w, hh = 40 + r() * 50, d = r() < 0.5 ? -1 : 1; f.curve(x, H, x + d * 6, H - hh, x + d * 30, H - hh - 8, 5, 1, dk); }

  return {
    id: 'desert', width: RW, sky: sky.canvas(), stars: K.mkStars(40, 12, 60), ff: 1.5, lights, smokes: [], grass: null,
    back: [{ c: l1.canvas(), f: 0.03 }, clouds, { c: l2.canvas(), f: 0.1 }, { c: l3.canvas(), f: 0.25 }, { c: l4.canvas(), f: 0.5 }],
    ground: g.canvas(), front: f.canvas(),
    ambient: (ps, _cam, t) => {
      if (t % 2 === 0) ps.add({ x: W + 10, y: 60 + Math.random() * 200, vx: -3 - Math.random() * 3, vy: (Math.random() - 0.4) * 0.3, c: Math.random() < 0.5 ? '#ffe8b0' : '#f4bc6c', life: 200, sx: true, s: Math.random() < 0.2 ? 2 : 1 });
    },
  };
}

// =============================================================== 終章: 星樹の頂
function milky(sky: Pix, c0: number, slope: number, wid: number, seed: number) {
  const r = rng(seed), neb = P('#5a4ab0 #3a3488 #7a50b8');
  for (let y = 0; y < sky.h; y++) for (let x = 0; x < sky.w; x++) {
    const b = 1 - Math.abs(x * slope + y - c0) / wid;
    if (b <= 0) continue;
    const n = fbm(x * 0.04, y * 0.04, seed);
    if (bayer(x, y) < b * (n - 0.42) * 2.2) sky.px(x, y, neb[n > 0.62 ? 2 : n > 0.52 ? 0 : 1]);
    if (r() < b * n * 0.05) sky.px(x, y, r() < 0.3 ? hex('#ffffff') : hex('#a8b8f0'));
  }
}
function summit(): Scene {
  const RW = 2200, lights: Light[] = [], r = rng(404);
  const sky = new Pix(W, H);
  K.skyGrad(sky, P('#03020c #080822 #131648 #262874 #45389a #7448ae #a85cb6 #d87cb0'), 0, 252);
  milky(sky, 170, 0.45, 70, 6);
  K.halo(sky, 92, 64, 36, [], P('#d8d8ff #9a98e0 #6a60c0 #4a40a0'), 84);
  K.moon(sky, 92, 64, 38, P('#ffffff #f0f0ff #c8c8f4 #9494d8 #6464b0'), true, 4);
  const whale = K.whalePix().canvas();

  const l1 = new Pix(K.layerW(RW, 0.04), H);
  const tips = K.starTree(l1, 318, 256, 212, 1, 5, hex('#8458b4'), 170);
  const treeGlow: Layer = { f: 0.04, fn: (ctx, cam, t, oy) => { tips.forEach(([x, y], i) => { if (i % 3 === 0 && y > 4) glow(ctx, x - cam * 0.04, y + oy, 18, '#40c8d0', 0.35 + Math.sin(t * 0.03 + i) * 0.15); }); glow(ctx, 318 - cam * 0.04, 70 + oy, 80, '#3090c0', 0.5); } };
  const l2 = new Pix(K.layerW(RW, 0.1), H), falls: number[][] = [], rk = P('#a890d8 #7a68b8 #54489a #3a3078'), gr = P('#b8f8d0 #68c0a8');
  for (const [ix, iy, iw, ih] of [[70, 150, 84, 44], [250, 176, 40, 22], [420, 132, 64, 36], [560, 168, 96, 48], [640, 110, 34, 18]]) {
    K.island(l2, ix, iy, iw, ih, rk, gr, ix);
    K.pine(l2, ix - iw * 0.2, iy - 2, 14, 9, P('#b8f8d0 #54a898 #3a7888 #2c5878')); K.pine(l2, ix + iw * 0.1, iy - 3, 10, 7, P('#b8f8d0 #54a898 #3a7888 #2c5878'));
    if (iw > 50) { l2.rect(ix + iw * 0.25, iy - 14, 3, 12, rk[0]); l2.rect(ix + iw * 0.25 - 1, iy - 15, 5, 2, hex('#d8c8f8')); falls.push([ix - iw * 0.32, iy + 1, 50 + ih]); }
  }
  const fallFn: Layer = { f: 0.1, fn: (ctx, cam, t, oy) => { for (const [fx, fy, len] of falls) { const x = Math.round(fx - cam * 0.1); if (x > -10 && x < W + 10) K.drawFall(ctx, x, fy + oy, len, t); } } };
  const seaFar = new Pix(512, 80); K.ridge(seaFar, { seed: 61, base: 30, amp: 28, f: 0.02, period: true, cs: P('#d0c0f4 #9c8cdc #6c62bc #4a4696') });
  const seaNear = new Pix(512, 70); K.ridge(seaNear, { seed: 67, base: 30, amp: 30, f: 0.016, period: true, cs: P('#f4ecff #c4b4f4 #8e84d4 #5e5cac') });
  const sea = (c: HTMLCanvasElement, f: number, y: number, sp: number): Layer => ({ f, fn: (ctx, cam, t, oy) => { const x = -Math.round((((cam * f + t * sp) % 512) + 512) % 512); ctx.drawImage(c, x, y + oy); ctx.drawImage(c, x + 512, y + oy); } });
  const l3 = new Pix(K.layerW(RW, 0.4), H), st = P('#f0f0ff #b4bce8 #7480c0 #485094 #2c3068');
  for (let x = 60; x < l3.w; x += 120 + r() * 120) {
    const hh = 60 + r() * 90, w = 16 + r() * 10; K.pillar(l3, x | 0, 262, hh, w, st.slice(1), x | 0);
    if (r() < 0.5) { l3.rect(x - 4, 262 - hh - 5, w + 8, 5, st[1]); l3.rect(x - 4, 262 - hh - 5, w + 8, 1, st[0]); }
  }
  l3.rim(st[0], -1, 0);

  // 星石の天空橋
  const g = new Pix(RW, H);
  for (let x = 0; x < RW; x++) {
    const m = x % 104, u = (m - 63) / 41;
    const arch = m < 22 ? 999 : GY + 10 + (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 34;
    for (let y = GY; y < H; y++) {
      if (y > arch) continue;
      const d = y - GY;
      let c = ramp(st, clamp(0.12 + d / 52 + (fbm(x * 0.12, y * 0.2, 2) - 0.5) * 0.4 + (m < 22 && m > 16 ? 0.25 : 0), 0, 1), x, y);
      if (d === 0) c = st[0]; if (d === 9) c = st[4]; if (d < 9 && x % 26 === 0) c = st[3];
      if (d === 4 && (x % 13 < 8)) c = hex('#8ffcff'); if (d === 5 && x % 13 === 3) c = hex('#8ffcff');
      g.d[y * RW + x] = c;
    }
  }
  const starLamp = (x: number) => { g.rect(x, GY - 26, 1, 26, st[3]); g.rect(x - 2, GY - 2, 5, 2, st[2]); g.poly([[x + 0.5, GY - 40], [x + 4.5, GY - 33], [x + 0.5, GY - 26], [x - 3.5, GY - 33]], (px, py) => (px <= x ? hex('#ffffff') : ramp(P('#b8f8ff #58c8f0'), (py - GY + 40) / 14, px, py))); lights.push({ x, y: GY - 33, r: 28, c: '#50d0ff' }); };
  for (let x = 130; x < 1950; x += 260) starLamp(x);
  for (const [cx2, hh] of [[330, 54], [372, 20], [760, 70], [1190, 34], [1232, 62], [1560, 48]]) K.pillar(g, cx2, GY, hh, 12, st, cx2);
  const wing = (x: number, d: number) => { for (let k = 0; k < 5; k++) g.limb(x, GY - 62, x + d * (10 + k * 5), GY - 84 + k * 9, 2, 0.6, (px, py) => ramp(st, clamp(0.2 + (py - GY + 90) / 60, 0, 1), px, py)); };
  for (const sx of [560, 1380]) { // 翼ある守護像
    K.pillar(g, sx - 9, GY, 22, 18, st, sx); wing(sx, -1); wing(sx, 1);
    g.limb(sx, GY - 24, sx, GY - 58, 6, 4.5, (px, py) => ramp(st, clamp(0.2 + (px - sx + 6) / 14, 0, 1), px, py)); g.disc(sx, GY - 67, 5, (px, py) => ramp(st, 0.2 + (px - sx + 5) / 12, px, py));
    g.rect(sx - 1, GY - 68, 3, 1, hex('#8ffcff')); lights.push({ x: sx, y: GY - 67, r: 10, c: '#50d0ff' });
  }
  const bark = P('#f0ffff #a8f0f4 #60b0d8 #3c78b0 #284e88'), leaf = P('#ffffff #e0fffa #98f4e4 #50c8d0 #2c88b0');
  const bp: Paint = (x, y) => ramp(bark, clamp(0.3 + (y % 40) / 60 + (fbm(x * 0.05, y * 0.4, 5) - 0.5) * 0.9, 0, 1), x, y);
  g.curve(880, GY + 30, 960, GY - 150, 1110, GY + 30, 12, 9, bp); g.curve(960, GY - 60, 990, GY - 130, 1040, GY - 150, 5, 2, bp); g.curve(1010, GY - 62, 1060, GY - 100, 1090, GY - 96, 4, 1.5, bp);
  for (const [lx, ly] of [[1040, GY - 152], [1090, GY - 98], [985, GY - 124], [940, GY - 84]]) for (let k = 0; k < 4; k++) { const bx = lx + (r() - 0.5) * 30, by = ly + (r() - 0.5) * 16, rr = 6 + r() * 8; g.disc(bx, by, rr, (px, py) => ramp(leaf, clamp(0.4 + ((px - bx) * 0.3 + (py - by)) / (rr * 2.2) + (fbm(px * 0.25, py * 0.25, 3) - 0.5) * 0.6, 0, 1), px, py)); lights.push({ x: bx, y: by, r: 18, c: '#40c8d0' }); }
  flowers(g, 0, RW, 120, P('#ffffff #8ffcff #c8a8ff'), 8, hex('#58c8f0'));
  // 終焉の門
  for (const gx of [2010, 2110]) { K.pillar(g, gx, GY, 222, 26, st, gx); for (let y = 20; y < GY - 10; y += 24) { g.rect(gx + 10, y, 6, 2, hex('#8ffcff')); g.rect(gx + 12, y - 3, 2, 8, hex('#8ffcff')); lights.push({ x: gx + 13, y, r: 12, c: '#50d0ff' }); } }
  for (let a = 0; a < TAU; a += 0.02) { g.px(2073 + Math.cos(a) * 30, GY - 110 + Math.sin(a) * 30, hex('#d8a8ff')); g.px(2073 + Math.cos(a) * 22, GY - 110 + Math.sin(a) * 22, hex('#8a50d0')); }
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.limb(2073 + Math.cos(a) * 22, GY - 110 + Math.sin(a) * 22, 2073 + Math.cos(a + 2.1) * 22, GY - 110 + Math.sin(a + 2.1) * 22, 0.4, 0.4, hex('#b070f0')); }
  lights.push({ x: 2073, y: GY - 110, r: 60, c: '#8040e0' }, { x: 2073, y: GY - 110, r: 30, c: '#c080ff' });

  const f = new Pix(K.layerW(RW, 1.5), H), dk = hex('#0a0820'), rm = hex('#3a3c88');
  for (let x = 0; x < f.w; x++) { f.rect(x, H - 4, 1, 4, dk); f.px(x, H - 22, rm); f.px(x, H - 21, dk); f.px(x, H - 20, dk); if (x % 14 < 3) f.rect(x, H - 20, 1, 16, x % 14 === 0 ? rm : dk); if (x % 140 < 10) f.rect(x, H - 32, 1, 28, x % 140 === 0 ? rm : dk); }

  return {
    id: 'summit', width: RW, sky: sky.canvas(), stars: K.mkStars(150, 15, 200), ff: 1.5, lights, smokes: [], grass: null,
    back: [
      { f: 0, fn: (ctx, _c, t, oy) => K.drawAurora(ctx, t, 150, W, 44, oy) },
      { c: l1.canvas(), f: 0.04 }, treeGlow,
      { f: 0.02, fn: (ctx, cam, t, oy) => { const x = W + 60 - (((t * 0.12 + 420) % 1100)) - cam * 0.02; K.drawWhale(ctx, whale, x, 92 + Math.sin(t * 0.008) * 8 + oy, t); } },
      { c: l2.canvas(), f: 0.1 }, fallFn, sea(seaFar.canvas(), 0.2, 196, 0.08), { c: l3.canvas(), f: 0.4 }, sea(seaNear.canvas(), 0.5, 222, 0.16)],
    ground: g.canvas(), front: f.canvas(),
    ambient: (ps, cam, t) => {
      if (t % 6 === 0) ps.add({ x: cam + Math.random() * W, y: 150 + Math.random() * 120, vx: (Math.random() - 0.5) * 0.2, vy: -0.25 - Math.random() * 0.3, c: Math.random() < 0.5 ? '#c8ffff' : '#ffffff', life: 240, wob: 0.3, glow: Math.random() < 0.3 ? 4 : 0 });
    },
  };
}

// =============================================================== 最終決戦: 星喰みの虚空
function voidScene(): Scene {
  const sky = new Pix(W, H), neb = P('#020108 #0c0424 #200a40 #3c1058 #6a1a6c #a83080');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - 170, (y - 110) * 1.3) / 300, n = fbm(x * 0.012, y * 0.02, 9, 5);
    sky.d[y * W + x] = ramp(neb, clamp(n * 1.15 + (1 - d) * 0.4 - 0.42 + fbm(x * 0.05, y * 0.05, 4) * 0.12, 0, 1), x, y);
  }
  const g = new Pix(W, H), st = P('#f0f0ff #b4bce8 #7480c0 #485094 #2c3068 #181a40');
  K.island(g, 400, GY, 220, 42, st.slice(2), [st[0], st[1]], 3);
  for (let x = 292; x < 480; x++) { if (x % 13 < 8) g.px(x, GY + 2, hex('#c080ff')); }
  K.island(g, 40, GY + 16, 50, 16, st.slice(3), [st[2], st[3]], 5); K.island(g, 236, GY + 24, 34, 12, st.slice(3), [st[2], st[3]], 6); K.island(g, 130, GY + 30, 26, 9, st.slice(3), [st[2], st[3]], 7);
  return {
    id: 'void', width: W, sky: sky.canvas(), stars: K.mkStars(60, 33, 260), ff: 1, lights: [], smokes: [], grass: null,
    back: [{ f: 0, fn: (ctx, _c, t, oy) => {
      for (let i = 0; i < 150; i++) {
        const rad = 280 - ((i * 37 + t * (0.25 + (i % 5) * 0.08)) % 280), a = i * 2.399 + (280 - rad) * 0.012 + t * 0.002;
        const x = 170 + Math.cos(a) * rad * 1.25, y = 110 + Math.sin(a) * rad * 0.62 + oy;
        ctx.fillStyle = rad < 60 ? '#ffffff' : i % 3 ? '#b890f0' : '#ff90d0';
        ctx.fillRect(Math.round(x), Math.round(y), rad < 90 && i % 4 === 0 ? 2 : 1, 1);
      }
    } }],
    ground: g.canvas(), front: null,
    ambient: (ps, _c, t) => { if (t % 7 === 0) ps.add({ x: 280 + Math.random() * 200, y: 230, vx: -0.3, vy: -0.4 - Math.random() * 0.4, c: '#c080ff', life: 160, wob: 0.3 }); },
  };
}

const cache = new Map<string, Scene>();
export function getScene(id: string): Scene {
  let s = cache.get(id);
  if (!s) {
    if (cache.size > 2) { const k = [...cache.keys()].find((q) => q !== 'void'); if (k) cache.delete(k); }
    const t0 = performance.now();
    s = id === 'plains' ? plains() : id === 'forest' ? forest() : id === 'desert' ? desert() : id === 'summit' ? summit() : voidScene();
    cache.set(id, s);
    (window as any).__build = Math.round(performance.now() - t0);
  }
  return s;
}

function drawGrass(ctx: Ctx, cs: string[], cam: number, t: number, oy: number) {
  const i0 = Math.floor(cam / 4) - 1, i1 = i0 + W / 4 + 3;
  for (let i = i0; i < i1; i++) {
    const hv = hsh(i);
    if (hv < 0.3) continue;
    const x = i * 4 + (((hv * 97) | 0) % 4) - cam, hh = 3 + (((hv * 31) | 0) % 5), top = hh - (hh >> 1);
    const sw = Math.round(Math.sin(t * 0.035 + i * 0.33) * 1.3 + Math.sin(t * 0.011 + i * 0.05) * 1.3);
    ctx.fillStyle = cs[((hv * 53) | 0) % cs.length];
    ctx.fillRect(x, GY - (hh >> 1) + oy, 1, hh >> 1);
    ctx.fillRect(x + Math.sign(sw), GY - hh + oy, 1, top);
    if (Math.abs(sw) > 1) ctx.fillRect(x + sw, GY - hh - 1 + oy, 1, 1);
  }
}
export function drawScene(ctx: Ctx, sc: Scene, cam: number, t: number, oy = 0) {
  cam = Math.round(cam);
  ctx.drawImage(sc.sky, 0, oy);
  K.drawStars(ctx, sc.stars, t, 0, oy);
  for (const l of sc.back) { if (l.fn) l.fn(ctx, cam, t, oy); else ctx.drawImage(l.c!, -Math.round(cam * l.f), oy); }
  ctx.drawImage(sc.ground, -cam, oy);
  for (const L of sc.lights) { const x = L.x - cam; if (x < -60 || x > W + 60) continue; glow(ctx, x, L.y + oy, L.r, L.c, 0.7 + Math.sin(t * 0.11 + L.x) * 0.14); }
  if (sc.grass) drawGrass(ctx, sc.grass, cam, t, oy);
}
export function drawFront(ctx: Ctx, sc: Scene, cam: number, oy = 0) {
  if (sc.front) ctx.drawImage(sc.front, -Math.round(Math.round(cam) * sc.ff), oy);
}

// =============================================================== タイトル画面
export interface TitleArt { draw: (ctx: Ctx, t: number, pan: number) => void; heroX: number; heroY: number }
export function buildTitle(): TitleArt {
  const PAN = 150, r = rng(909);
  const mk = (f: number) => { const off = Math.ceil(PAN * f); return { p: new Pix(W, H + off), off, f }; };
  // 空
  const S = mk(0.45), so = S.off;
  K.skyGrad(S.p, P('#04030d #090922 #141647 #26286e #473896 #8648a6 #cc5c98 #f69478 #ffd090'), 0, S.p.h - 26);
  milky(S.p, 250 + so, 0.5, 64, 6);
  K.halo(S.p, 112, 74 + so, 44, [], P('#e0e0ff #a8a4e8 #7868c8 #5448a8'), 100);
  K.moon(S.p, 112, 74 + so, 46, P('#ffffff #f4f4ff #d0d0f8 #9c9ce0 #6a6ab8'), true, 4);
  const stars = K.mkStars(190, 77, S.p.h - 90);
  // 遠景: 骸と星樹
  const F = mk(0.7), fo = F.off, bone = P('#c0a0d8 #9478c0 #6c58a4 #54448c'), fog = hex('#b0589c');
  for (let i = 4; i >= 0; i--) K.rib(F.p, 16 + i * 44, 214 + fo, 150 - i * 16, 1, 8 - i * 0.8, bone, i === 3 ? 0.55 : 1, i + 2, fog, 150 + fo);
  F.p.rim(hex('#f0d0f0'), 1, -1);
  const tips = K.starTree(F.p, 398, 226 + fo, 190, 1, 5, hex('#9a58a8'), 170 + fo);
  const M1 = new Pix(W, 120); K.ridge(M1, { seed: 71, base: 80, amp: 78, f: 0.012, sharp: true, cs: P('#b878b8 #8a5ca8 #644694 #4c3880'), fog: hex('#d86c98'), fogY: 40, fogA: 0.8, snow: hex('#f0d8f0'), snowY: 14 });
  F.p.blit(M1, 0, 150 + fo);
  // 浮島
  const I = mk(0.85), io = I.off, rk = P('#a890d8 #7a68b8 #54489a #3a3078'), gr = P('#c8ffd8 #70c8a8');
  const falls: number[][] = [];
  for (const [ix, iy, iw, ih] of [[62, 150, 92, 46], [444, 128, 58, 30], [214, 172, 36, 18]]) {
    K.island(I.p, ix, iy + io, iw, ih, rk, gr, ix + 1);
    K.pine(I.p, ix - iw * 0.2, iy + io - 2, 15, 9, P('#c8ffd8 #54a898 #3a7888 #2c5878')); K.pine(I.p, ix + iw * 0.12, iy + io - 3, 11, 7, P('#c8ffd8 #54a898 #3a7888 #2c5878'));
    if (iw > 50) { I.p.rect(ix + iw * 0.26, iy + io - 15, 3, 13, rk[0]); I.p.rect(ix + iw * 0.26 - 1, iy + io - 16, 5, 2, hex('#e0d0ff')); falls.push([ix - iw * 0.3, iy + 1, 44 + ih]); }
  }
  // 中景: 森と村の灯
  const M = mk(1), mo = M.off, mcs = P('#4a3a78 #362c64 #261f50 #1a163e');
  const hm = K.ridge(M.p, { seed: 81, base: 232 + mo, amp: 44, f: 0.009, cs: mcs, rimC: hex('#a868b0') });
  const vl: number[][] = [];
  for (let i = 0; i < 70; i++) { const x = (r() * W) | 0; K.pine(M.p, x, hm[x] + 2, 9 + r() * 10, 7 + r() * 3, [hex('#7a58a0'), mcs[1], mcs[2], mcs[3]]); }
  for (let i = 0; i < 16; i++) { const x = 250 + ((r() * 150) | 0), y = hm[x] + 6 + r() * 14; M.p.px(x, y, hex('#ffe080')); if (i % 3 === 0) { M.p.px(x + 1, y, hex('#ffb050')); vl.push([x, y - mo]); } }
  mist(M.p, 204 + mo, 24, hex('#8a5aa8'), 3, 0.55); mist(M.p, 232 + mo, 34, hex('#54408c'), 4, 0.6);
  // 近景: 断崖
  const C = mk(1.25), co = C.off, cl = P('#3a2c5c #2a2048 #1c1636 #120e28'), gcs = P('#78d8a0 #3c9878 #246858');
  for (let x = 0; x < 214; x++) {
    const top = 219 + co + Math.round(fbm(x * 0.04, 0, 2) * 5 - (x > 188 ? (x - 188) * 0.1 : 0)), edge = x > 196 ? (x - 196) * (x - 196) * 0.45 : 0;
    for (let y = top + Math.round(edge); y < C.p.h; y++) { const d = y - top; C.p.px(x, y, d < 3 && edge < 2 ? ramp(gcs, d / 3, x, y) : ramp(cl, clamp(d / 70 + (fbm(x * 0.1, y * 0.05, 3) - 0.5) * 0.9 + (x > 190 ? -0.2 : 0.1), 0, 1), x, y)); }
  }
  K.tree(C.p, 26, 221 + co, 86, 30, P('#2a2048 #1c1636 #120e28'), P('#9a70c0 #54489a #2c2a60 #1c1a44 #14122e'), 3);
  K.pillar(C.p, 92, 221 + co, 40, 10, P('#8a78c0 #5c5098 #3c3470 #282450'), 4, hex('#3c9878'));
  for (let i = 0; i < 36; i++) { const x = r() * 196; C.p.limb(x, 220 + co, x + (r() - 0.5) * 5, 212 + co - r() * 6, 0.5, 0.3, gcs[(r() * 3) | 0]); }
  const cv = { S: S.p.canvas(), F: F.p.canvas(), I: I.p.canvas(), M: M.p.canvas(), C: C.p.canvas() };
  const whale = K.whalePix().canvas();
  const shoot = { t: -1, x: 0, y: 0 };

  return {
    heroX: 168, heroY: 221,
    draw(ctx, t, pan) {
      const ly = (f: number) => -Math.ceil(PAN * f) + Math.round(pan * f);
      ctx.drawImage(cv.S, 0, ly(0.45));
      K.drawStars(ctx, stars, t, 0, ly(0.45));
      // 流れ星
      if (shoot.t < 0 && t % 170 === 60) { shoot.t = 0; shoot.x = 180 + Math.random() * 280; shoot.y = 10 + Math.random() * 50; }
      if (shoot.t >= 0) { for (let k = 0; k < 14; k++) { ctx.fillStyle = k < 3 ? '#ffffff' : k < 8 ? '#b8d0ff' : '#6878c8'; ctx.fillRect(Math.round(shoot.x - shoot.t * 5 + k * 2.4), Math.round(shoot.y + shoot.t * 2.4 - k * 1.15) + ly(0.45), k < 3 ? 2 : 1, 1); } if (++shoot.t > 28) shoot.t = -1; }
      K.drawAurora(ctx, t, 190, W, 50, ly(0.5));
      K.drawWhale(ctx, whale, 500 - ((t * 0.11 + 260) % 1000), 104 + Math.sin(t * 0.008) * 6 + ly(0.6), t);
      ctx.drawImage(cv.F, 0, ly(0.7));
      tips.forEach(([x, y], i) => { if (i % 3 === 0) glow(ctx, x, y - Math.ceil(PAN * 0.7) + ly(0.7) + Math.ceil(PAN * 0.7), 18, '#40c8d0', 0.3 + Math.sin(t * 0.03 + i) * 0.14); });
      glow(ctx, 398, 66 + ly(0.7) + Math.ceil(PAN * 0.7), 90, '#3090c0', 0.45 + Math.sin(t * 0.02) * 0.1);
      ctx.drawImage(cv.I, 0, ly(0.85));
      for (const [fx, fy, len] of falls) K.drawFall(ctx, Math.round(fx), fy + Math.round(pan * 0.85), len, t);
      ctx.drawImage(cv.M, 0, ly(1));
      for (const [x, y] of vl) glow(ctx, x, y + Math.round(pan), 7, '#ff9a40', 0.6 + Math.sin(t * 0.1 + x) * 0.2);
      // 立ち昇る星の粒
      for (let i = 0; i < 46; i++) {
        const lf = (t * (0.18 + (i % 5) * 0.05) + i * 61) % 240, x = (i * 97 + Math.sin(t * 0.01 + i) * 14) % W, y = 250 - lf + Math.round(pan * 0.9);
        ctx.fillStyle = i % 3 ? '#b8fff0' : '#ffffff'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        if (i % 6 === 0) glow(ctx, x, y, 4, '#80ffe0', 0.7);
      }
      ctx.drawImage(cv.C, 0, ly(1.25));
    },
  };
}
