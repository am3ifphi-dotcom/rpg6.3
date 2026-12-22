// ワールド生成(浮遊大陸アルカディア & 星喰みの座)
import { TILE, noise2, fbm, mulberry32, hash2 } from "./core";

export const T = {
  SKY: 0, GRASS: 1, FOREST: 2, DIRT: 3, PAVE: 4, WATER: 5, SAND: 6, ASH: 7, LAVA: 8,
  SNOW: 9, ICE: 10, BRIDGE: 11, FLOWER: 12, ARENA_F: 13, ARENA_V: 14, ARENA_I: 15, ROOT: 16, VOID: 17, GOLD: 18,
} as const;

const SOLID_TILE = [true, false, false, false, false, true, false, false, true, false, false, false, false, false, false, false, true, false, false];

export type RegionId = "village" | "tree" | "forest" | "fire" | "ice" | "void";
export const REGION_IDS: RegionId[] = ["village", "tree", "forest", "fire", "ice", "void"];

export interface Rect { x: number; y: number; w: number; h: number }
export interface Light { r: number; color: string; dy?: number; flicker?: number; glow?: number }
export interface Prop {
  t: string;
  v: number;
  x: number;
  y: number;
  solid?: Rect;
  light?: Light;
  flip?: boolean;
  sway?: number;
  gate?: "forest" | "fire";
}
export interface Spawn { type: string; x: number; y: number }
export interface Chest { id: string; x: number; y: number; item: "potion" | "gold" | "life" | "mana"; amount: number }
export interface Shrine { id: string; name: string; x: number; y: number; region: RegionId }
export interface Arena { boss: string; x: number; y: number; r: number }

export class World {
  id: "over" | "void";
  w: number;
  h: number;
  tiles: Uint8Array;
  region: Uint8Array;
  props: Prop[] = [];
  spawns: Spawn[] = [];
  npcs: { id: string; x: number; y: number }[] = [];
  chests: Chest[] = [];
  shrines: Shrine[] = [];
  lores: { id: string; x: number; y: number }[] = [];
  arenas: Arena[] = [];
  waterfalls: { x: number; y: number; lava: boolean }[] = [];
  private grid = new Map<number, Rect[]>();

  constructor(id: "over" | "void", w: number, h: number) {
    this.id = id;
    this.w = w;
    this.h = h;
    this.tiles = new Uint8Array(w * h);
    this.region = new Uint8Array(w * h);
  }
  tile(tx: number, ty: number) {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return T.SKY;
    return this.tiles[ty * this.w + tx];
  }
  set(tx: number, ty: number, t: number) {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return;
    this.tiles[ty * this.w + tx] = t;
  }
  regionAt(px: number, py: number): RegionId {
    const tx = Math.max(0, Math.min(this.w - 1, Math.floor(px / TILE)));
    const ty = Math.max(0, Math.min(this.h - 1, Math.floor(py / TILE)));
    return REGION_IDS[this.region[ty * this.w + tx]];
  }
  rebuildSolids(open: Record<string, boolean>) {
    this.grid.clear();
    for (const p of this.props) {
      if (!p.solid) continue;
      if (p.gate && open[p.gate]) continue;
      const r = p.solid;
      for (let gy = Math.floor(r.y / 64); gy <= Math.floor((r.y + r.h) / 64); gy++)
        for (let gx = Math.floor(r.x / 64); gx <= Math.floor((r.x + r.w) / 64); gx++) {
          const k = gy * 1000 + gx;
          let a = this.grid.get(k);
          if (!a) this.grid.set(k, (a = []));
          a.push(r);
        }
    }
  }
  /** 足元の当たり判定。flying は水や溶岩の上を移動できる */
  blocked(x: number, y: number, hw: number, hh: number, flying = false) {
    const x0 = x - hw, x1 = x + hw, y0 = y - hh, y1 = y + 1;
    for (const [px, py] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      const t = this.tile(Math.floor(px / TILE), Math.floor(py / TILE));
      if (flying ? t === T.SKY || t === T.ROOT : SOLID_TILE[t]) return true;
    }
    if (flying) return false;
    for (let gy = Math.floor(y0 / 64); gy <= Math.floor(y1 / 64); gy++)
      for (let gx = Math.floor(x0 / 64); gx <= Math.floor(x1 / 64); gx++) {
        const a = this.grid.get(gy * 1000 + gx);
        if (!a) continue;
        for (const r of a) if (x1 > r.x && x0 < r.x + r.w && y1 > r.y && y0 < r.y + r.h) return true;
      }
    return false;
  }
}

const px = (t: number) => t * TILE + 8;
const solidAt = (x: number, y: number, w: number, h: number): Rect => ({ x: x - w / 2, y: y - h, w, h });

export function generateOverworld(): World {
  const W = 192, H = 160;
  const w = new World("over", W, H);
  const rng = mulberry32(2024);
  const ellipses = [
    [96, 86, 34, 32], [96, 122, 31, 25], [48, 84, 36, 40], [144, 84, 37, 40], [96, 31, 39, 25], [96, 11, 15, 6],
  ];
  const baseFor = (x: number, y: number) => {
    const r = REGION_IDS[w.region[y * W + x]];
    if (r === "village") return fbm(x * 0.16, y * 0.16, 2, 21) > 0.66 ? T.FLOWER : T.GRASS;
    if (r === "tree") return fbm(x * 0.14, y * 0.14, 2, 23) > 0.62 ? T.FLOWER : T.GOLD;
    if (r === "forest") return T.FOREST;
    if (r === "fire") return fbm(x * 0.09, y * 0.09, 3, 33) > 0.52 ? T.SAND : T.ASH;
    return T.SNOW;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const jx = x + (noise2(x * 0.1, y * 0.1, 9) - 0.5) * 10;
      const jy = y + (noise2(x * 0.1, y * 0.1, 11) - 0.5) * 10;
      const reg: RegionId = jy < 52 ? "ice" : jx > 119 ? "fire" : jx < 72 ? "forest" : jy > 101 ? "village" : "tree";
      w.region[y * W + x] = REGION_IDS.indexOf(reg);
      let d = 9;
      for (const [cx, cy, rx, ry] of ellipses) d = Math.min(d, Math.hypot((x - cx) / rx, (y - cy) / ry));
      d += (fbm(x * 0.07, y * 0.07, 3, 5) - 0.5) * 0.45;
      if (d < 1 && x > 3 && y > 2 && x < W - 4 && y < H - 8) w.set(x, y, baseFor(x, y));
    }
  }
  // 大裂け目
  const chasmY = (x: number) => 52 + Math.round((noise2(x * 0.12, 3.3, 41) - 0.5) * 3);
  for (let x = 0; x < W; x++) for (let d = -1; d <= 1; d++) w.set(x, chasmY(x) + d, T.SKY);
  for (let y = 52; y < H; y++) {
    const cx = 119 + Math.round((noise2(7.7, y * 0.12, 43) - 0.5) * 3);
    for (let d = -1; d <= 1; d++) w.set(cx + d, y, T.SKY);
  }

  const reserved = new Uint8Array(W * H);
  const reserve = (tx: number, ty: number, r: number) => {
    for (let y = ty - r; y <= ty + r; y++)
      for (let x = tx - r; x <= tx + r; x++) if (x >= 0 && y >= 0 && x < W && y < H) reserved[y * W + x] = 1;
  };
  const circle = (cx: number, cy: number, r: number, f: (x: number, y: number, d: number) => void) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r && x >= 0 && y >= 0 && x < W && y < H) f(x, y, d);
      }
  };
  const carve = (pts: number[][], width: number, tile: number) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const wob = (noise2((ax + (bx - ax) * t) * 0.2, (ay + (by - ay) * t) * 0.2, 55) - 0.5) * 3;
        const x = ax + (bx - ax) * t + wob;
        const y = ay + (by - ay) * t;
        circle(x, y, width / 2, (cx, cy) => {
          if (w.tile(cx, cy) !== T.SKY) w.set(cx, cy, tile);
        });
      }
    }
  };
  // 川・湖・溶岩・凍った湖
  carve([[87, 72], [80, 86], [72, 96], [68, 110], [66, 124], [62, 142]], 2.6, T.WATER);
  carve([[105, 74], [110, 90], [114, 101], [116, 112], [112, 130], [114, 144], [111, 158]], 2.6, T.WATER);
  carve([[58, 56], [46, 64], [45, 84], [42, 100]], 2.4, T.WATER);
  carve([[38, 104], [28, 112], [22, 122], [17, 134]], 2.6, T.WATER);
  circle(42, 101, 6.5, (x, y) => w.tile(x, y) !== T.SKY && w.set(x, y, T.WATER));
  circle(82, 139, 4.2, (x, y) => w.tile(x, y) !== T.SKY && w.set(x, y, T.WATER));
  carve([[138, 54], [142, 68], [136, 86], [146, 102], [141, 118], [145, 132], [150, 152]], 2.8, T.LAVA);
  carve([[176, 52], [182, 62], [184, 80], [180, 100], [188, 114]], 2.4, T.LAVA);
  circle(154, 100, 4, (x, y) => w.tile(x, y) !== T.SKY && w.set(x, y, T.LAVA));
  circle(131, 112, 3, (x, y) => w.tile(x, y) !== T.SKY && w.set(x, y, T.LAVA));
  circle(72, 30, 8, (x, y, d) => w.tile(x, y) !== T.SKY && w.set(x, y, d < 2 ? T.WATER : T.ICE));
  circle(122, 37, 6.5, (x, y) => w.tile(x, y) !== T.SKY && w.set(x, y, T.ICE));

  // 闘技場
  w.arenas = [
    { boss: "gaion", x: 24, y: 70, r: 11 },
    { boss: "ignis", x: 168, y: 70, r: 11 },
    { boss: "glacies", x: 96, y: 24, r: 10 },
  ];
  const arenaTile = [T.ARENA_F, T.ARENA_V, T.ARENA_I];
  w.arenas.forEach((a, i) => {
    circle(a.x, a.y, a.r + 2.5, (x, y, d) => {
      if (d <= a.r + 0.4) w.set(x, y, arenaTile[i]);
      else if (w.tile(x, y) === T.SKY || w.tile(x, y) === T.WATER || w.tile(x, y) === T.LAVA) w.set(x, y, baseFor(x, y));
    });
    circle(a.x, a.y, a.r + 2, (x, y) => (reserved[y * W + x] = 1));
  });

  // 街道
  const road = (pts: number[][], tile: number, width: number) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 3);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        circle(ax + (bx - ax) * t, ay + (by - ay) * t, width / 2, (x, y) => {
          const cur = w.tile(x, y);
          if (cur === T.SKY || cur === T.WATER || cur === T.LAVA) w.set(x, y, T.BRIDGE);
          else if (cur !== T.BRIDGE && cur !== T.ARENA_F && cur !== T.ARENA_V && cur !== T.ARENA_I && cur !== T.PAVE) w.set(x, y, tile);
          reserve(x, y, 1);
        });
      }
    }
  };
  circle(96, 122, 6.3, (x, y) => w.set(x, y, T.PAVE));
  reserve(96, 122, 7);
  road([[96, 122], [96, 100], [96, 75]], T.PAVE, 3);
  road([[96, 90], [88, 88], [84, 80], [84, 64], [84, 47], [88, 42], [96, 38], [96, 34]], T.DIRT, 2.2);
  road([[96, 91], [80, 91], [66, 87], [54, 82], [47, 74], [39, 70], [35, 70]], T.DIRT, 2.4);
  road([[96, 90], [108, 89], [118, 88], [130, 88], [141, 84], [150, 76], [157, 70]], T.DIRT, 2.4);
  road([[96, 128], [96, 137]], T.PAVE, 2);

  // 神樹の根(通行不可)
  for (let y = 62; y < 76; y++)
    for (let x = 84; x < 110; x++) if (((x + 0.5 - 96.5) / 10) ** 2 + ((y + 0.5 - 69) / 5) ** 2 < 1) w.set(x, y, T.ROOT);
  reserve(96, 69, 11);

  const ensureLand = (tx: number, ty: number, r: number) =>
    circle(tx, ty, r, (x, y) => {
      const c = w.tile(x, y);
      if (c === T.SKY || c === T.WATER || c === T.LAVA || c === T.ICE) w.set(x, y, baseFor(x, y));
    });

  const add = (t: string, tx: number, ty: number, v = 0, extra: Partial<Prop> = {}) => {
    const p: Prop = { t, v, x: px(tx), y: ty * TILE + 14, ...extra };
    w.props.push(p);
    return p;
  };

  // ---- NPC / 祠 / 宝箱 / 石碑 ----
  const npcs: [string, number, number][] = [["elder", 96, 117], ["smith", 88, 122], ["mirei", 104, 122], ["nono", 101, 128], ["cecil", 91, 118], ["baldo", 99, 109]];
  for (const [id, tx, ty] of npcs) {
    ensureLand(tx, ty, 1.5);
    reserve(tx, ty, 1);
    w.npcs.push({ id, x: px(tx), y: ty * TILE + 14 });
  }
  const shrines: [string, string, number, number, RegionId][] = [
    ["village", "灯の里の祠", 96, 134, "village"],
    ["forest", "翠緑の祠", 66, 93, "forest"],
    ["fire", "焔の祠", 126, 93, "fire"],
    ["ice", "氷晶の祠", 89, 45, "ice"],
    ["tree", "神樹の祠", 90, 82, "tree"],
  ];
  for (const [id, name, tx, ty, region] of shrines) {
    ensureLand(tx, ty, 3);
    reserve(tx, ty, 3);
    w.shrines.push({ id, name, x: px(tx), y: ty * TILE + 10, region });
    add("shrine", tx, ty, 0, { y: ty * TILE + 10, solid: solidAt(px(tx), ty * TILE + 8, 30, 10), light: { r: 62, color: "#6ae8ff", dy: -20, glow: 0.22 } });
  }
  const chests: [string, number, number, Chest["item"], number][] = [
    ["c1", 111, 137, "potion", 2], ["c2", 79, 104, "gold", 80], ["c3", 56, 63, "life", 1], ["c4", 15, 90, "gold", 160],
    ["c5", 33, 120, "potion", 3], ["c6", 31, 55, "mana", 1], ["c7", 175, 94, "life", 1], ["c8", 160, 118, "potion", 3],
    ["c9", 129, 60, "gold", 260], ["c10", 64, 38, "mana", 1], ["c11", 126, 22, "life", 1], ["c12", 111, 47, "potion", 3], ["c13", 110, 66, "gold", 200],
  ];
  for (const [id, tx, ty, item, amount] of chests) {
    ensureLand(tx, ty, 2);
    reserve(tx, ty, 1);
    w.chests.push({ id, x: px(tx), y: ty * TILE + 14, item, amount });
  }
  const lores: [string, number, number][] = [["village", 104, 109], ["forest1", 51, 76], ["forest2", 30, 88], ["fire1", 150, 110], ["fire2", 132, 62], ["ice", 103, 43], ["tree", 104, 82]];
  for (const [id, tx, ty] of lores) {
    ensureLand(tx, ty, 2);
    reserve(tx, ty, 1);
    w.lores.push({ id, x: px(tx), y: ty * TILE + 14 });
    add("lore", tx, ty, 0, { solid: solidAt(px(tx), ty * TILE + 14, 16, 8), light: { r: 36, color: "#7ff6ff", dy: -14 } });
  }

  // ---- 神樹 ----
  w.props.push({ t: "worldtree", v: 0, x: px(96), y: 74 * TILE });

  // ---- 灯の里 ----
  const house = (tx: number, ty: number, v: number) => {
    reserve(tx, ty - 2, 3);
    ensureLand(tx, ty - 1, 3.5);
    add("house", tx, ty, v, { solid: solidAt(px(tx), ty * TILE + 14, 72, 40), light: { r: 60, color: "#ffc870", dy: -22 } });
  };
  house(86, 117, 0);
  house(107, 117, 1);
  house(85, 130, 2);
  house(106, 133, 0);
  house(90, 141, 1);
  add("fountain", 96, 125, 0, { y: 125 * TILE, solid: solidAt(px(96), 125 * TILE - 2, 60, 20), light: { r: 90, color: "#7ad8ff", dy: -40, glow: 0.25 } });
  reserve(79, 112, 3);
  ensureLand(79, 112, 3);
  add("windmill", 79, 112, 0, { solid: solidAt(px(79), 112 * TILE + 14, 36, 20), light: { r: 30, color: "#ffc870", dy: -42 } });
  add("well", 101, 137, 0, { solid: solidAt(px(101), 137 * TILE + 14, 26, 14) });
  reserve(101, 137, 2);
  for (const [x, y] of [[91, 116], [101, 116], [91, 128], [101, 128], [94, 112], [98, 112], [94, 103], [98, 103], [94, 95], [98, 95], [94, 133], [98, 133], [94, 85], [98, 85], [94, 77], [98, 77]]) {
    add("lantern", x, y, 0, { solid: solidAt(px(x), y * TILE + 14, 6, 5), light: { r: 58, color: "#ffaa55", dy: -24, flicker: 0.12, glow: 0.2 } });
    reserve(x, y, 0);
  }
  for (const x of [78, 79, 80, 81, 82]) add("fence", x, 121, 0, { solid: solidAt(px(x), 121 * TILE + 14, 16, 4) });
  for (const x of [110, 111, 112]) add("fence", x, 122, 0, { solid: solidAt(px(x), 122 * TILE + 14, 16, 4) });
  add("sign", 99, 93, 0, { solid: solidAt(px(99), 93 * TILE + 14, 12, 5) });
  for (let i = 0; i < 90; i++) {
    const tx = 80 + Math.floor(rng() * 34), ty = 108 + Math.floor(rng() * 34);
    const c = w.tile(tx, ty);
    if (c === T.GRASS || c === T.FLOWER) add("flower", tx, ty, Math.floor(rng() * 5), { x: px(tx) + rng() * 10 - 5, sway: rng() * 6 });
  }

  // ---- 翠緑の森 ----
  const ringProps = (a: Arena, entranceAngle: number, items: (i: number, x: number, y: number) => void) => {
    const n = 16;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      let diff = Math.abs(ang - entranceAngle);
      diff = Math.min(diff, Math.PI * 2 - diff);
      if (diff < 0.45) continue;
      const x = px(a.x) + Math.cos(ang) * (a.r + 0.9) * TILE;
      const y = a.y * TILE + 10 + Math.sin(ang) * (a.r + 0.9) * TILE;
      items(i, x, y);
    }
  };
  ringProps(w.arenas[0], 0, (i, x, y) => {
    w.props.push({ t: i % 3 === 0 ? "brokenPillar" : "pillar", v: 1, x, y, solid: solidAt(x, y, 16, 10) });
  });
  for (const ty of [66, 74]) {
    add("statue", 37, ty, 0, { solid: solidAt(px(37), ty * TILE + 14, 34, 14) });
    add("brazier", 39, ty + (ty < 70 ? 1 : -1), 0, { solid: solidAt(px(39), (ty + (ty < 70 ? 1 : -1)) * TILE + 14, 14, 8), light: { r: 70, color: "#7affb0", dy: -20, flicker: 0.2, glow: 0.4 } });
  }
  const arch = (tx: number, ty: number) => {
    reserve(tx, ty, 2);
    ensureLand(tx, ty, 3);
    add("arch", tx, ty, 0);
    w.props.push({ t: "none", v: 0, x: px(tx) - 30, y: ty * TILE + 14, solid: solidAt(px(tx) - 32, ty * TILE + 14, 16, 8) });
    w.props.push({ t: "none", v: 0, x: px(tx) + 30, y: ty * TILE + 14, solid: solidAt(px(tx) + 32, ty * TILE + 14, 16, 8) });
  };
  arch(55, 82);
  arch(68, 77);
  arch(30, 96);
  for (const [tx, ty] of [[52, 92], [34, 84], [60, 72], [22, 98]]) {
    reserve(tx, ty, 1);
    ensureLand(tx, ty, 2);
    add("crystalL", tx, ty, 2, { solid: solidAt(px(tx), ty * TILE + 14, 28, 12), light: { r: 80, color: "#60ffa8", dy: -26, glow: 0.45 } });
  }

  // ---- 焔の荒野 ----
  const big = (t: string, tx: number, ty: number, sw: number, sh: number, extra: Partial<Prop> = {}) => {
    reserve(tx, ty - 1, Math.ceil(sw / 32) + 1);
    ensureLand(tx, ty - 1, sw / 32 + 1);
    add(t, tx, ty, 0, { solid: solidAt(px(tx), ty * TILE + 14, sw, sh), ...extra });
  };
  big("sword", 163, 96, 56, 18, { light: { r: 90, color: "#ff8a40", dy: -120, glow: 0.3 } });
  big("ribcage", 170, 110, 160, 16);
  big("head", 130, 72, 110, 30, { light: { r: 60, color: "#ffb060", dy: -50 } });
  big("skull", 154, 58, 64, 18, { light: { r: 50, color: "#ff7a20", dy: -36 } });
  big("skull", 134, 120, 64, 18);
  ringProps(w.arenas[1], Math.PI, (i, x, y) => {
    if (i % 2 === 0) w.props.push({ t: "brazier", v: 0, x, y, solid: solidAt(x, y, 14, 8), light: { r: 80, color: "#ff6a20", dy: -22, flicker: 0.25, glow: 0.5 } });
    else w.props.push({ t: "obsidian", v: i % 3, x, y, solid: solidAt(x, y, 18, 8) });
  });

  // ---- 氷晶の聖域 ----
  reserve(96, 11, 11);
  add("cathedral", 96, 13, 0, { y: 14 * TILE + 2, solid: solidAt(px(96), 14 * TILE, 290, 70), light: { r: 160, color: "#8ad8ff", dy: -110, glow: 0.3 } });
  for (const tx of [80, 112]) {
    reserve(tx, 19, 3);
    ensureLand(tx, 18, 4);
    add("titan", tx, 20, 0, { solid: solidAt(px(tx), 20 * TILE + 14, 90, 20), light: { r: 90, color: "#6ac8ff", dy: -90, glow: 0.3 } });
  }
  ringProps(w.arenas[2], Math.PI / 2, (i, x, y) => {
    if (y < 16 * TILE + 8) return;
    if (i % 2 === 0) w.props.push({ t: "crystalL", v: 0, x, y, solid: solidAt(x, y, 24, 10), light: { r: 60, color: "#6ac8ff", dy: -24, glow: 0.4 } });
    else w.props.push({ t: "pillar", v: 3, x, y, solid: solidAt(x, y, 16, 10) });
  });
  for (const [tx, ty] of [[64, 24], [130, 30], [76, 44], [118, 46], [60, 36]]) {
    reserve(tx, ty, 2);
    ensureLand(tx, ty, 2);
    add("crystalH", tx, ty, tx % 2, { solid: solidAt(px(tx), ty * TILE + 14, 44, 16), light: { r: 110, color: tx % 2 ? "#b080ff" : "#6ac8ff", dy: -50, glow: 0.4 } });
  }

  // ---- 神樹の周り ----
  for (const tx of [81, 111]) big("statue", tx, 74, 36, 14, { light: { r: 50, color: "#fff0b0", dy: -80 } });
  for (const tx of [93, 99]) add("brazier", tx, 76, 0, { solid: solidAt(px(tx), 76 * TILE + 14, 14, 8), light: { r: 72, color: "#ffc860", dy: -20, flicker: 0.15, glow: 0.22 } });
  for (let i = 0; i < 220; i++) {
    const tx = 78 + Math.floor(rng() * 36), ty = 74 + Math.floor(rng() * 26);
    const c = w.tile(tx, ty);
    if (c === T.GOLD || c === T.FLOWER) add("flower", tx, ty, rng() < 0.6 ? 2 : Math.floor(rng() * 5), { x: px(tx) + rng() * 10 - 5, sway: rng() * 6 });
  }

  // ---- 散布 ----
  const free = (tx: number, ty: number) => {
    if (tx < 1 || ty < 1 || tx >= W - 1 || ty >= H - 1) return false;
    if (reserved[ty * W + tx]) return false;
    const c = w.tile(tx, ty);
    return c === T.GRASS || c === T.FLOWER || c === T.FOREST || c === T.ASH || c === T.SAND || c === T.SNOW || c === T.GOLD;
  };
  const tree = (t: string, v: number, x: number, y: number, extra: Partial<Prop> = {}) =>
    w.props.push({ t, v, x, y, solid: solidAt(x, y, 12, 8), sway: rng() * 6, ...extra });
  for (let gy = 0; gy < H; gy += 3) {
    for (let gx = 0; gx < W; gx += 3) {
      const tx = gx + Math.floor(rng() * 2), ty = gy + Math.floor(rng() * 2);
      if (!free(tx, ty)) continue;
      const reg = w.regionAt(px(tx), ty * TILE);
      const x = px(tx) + rng() * 6 - 3, y = ty * TILE + 12 + rng() * 4;
      const dens = fbm(tx * 0.09, ty * 0.09, 3, 71);
      const r = rng();
      if (reg === "forest") {
        if (dens > 0.42 && r < 0.75) {
          const k = rng();
          if (k < 0.2) tree("giant", Math.floor(rng() * 3), x, y, { solid: solidAt(x, y, 20, 12) });
          else if (k < 0.75) tree("forestOak", Math.floor(rng() * 3), x, y);
          else tree("pine", Math.floor(rng() * 2), x, y);
        } else if (r < 0.06) w.props.push({ t: "mushroom", v: Math.floor(rng() * 3), x, y, solid: solidAt(x, y, 14, 8), light: { r: 58, color: ["#40f0d0", "#a070ff", "#ff60b0"][Math.floor(rng() * 3)], dy: -40, glow: 0.35 } });
        else if (r < 0.14) w.props.push({ t: "bush", v: 1, x, y, sway: rng() * 6 });
        else if (r < 0.17) w.props.push({ t: "boulder", v: 1, x, y, solid: solidAt(x, y, 28, 14) });
      } else if (reg === "village" || reg === "tree") {
        if (dens > 0.54 && r < 0.6) tree("oak", reg === "tree" ? (rng() < 0.6 ? 4 : 0) : rng() < 0.15 ? 3 : Math.floor(rng() * 3), x, y);
        else if (r < 0.07) w.props.push({ t: "bush", v: reg === "tree" ? 2 : 0, x, y, sway: rng() * 6 });
        else if (r < 0.09) w.props.push({ t: "rock", v: 0, x, y, solid: solidAt(x, y, 14, 7) });
      } else if (reg === "fire") {
        if (r < 0.09) tree("dead", Math.floor(rng() * 3), x, y);
        else if (r < 0.14) w.props.push({ t: "rock", v: 2, x, y, solid: solidAt(x, y, 14, 7) });
        else if (r < 0.19) w.props.push({ t: "boulder", v: 2, x, y, solid: solidAt(x, y, 28, 14) });
        else if (r < 0.23) w.props.push({ t: "obsidian", v: Math.floor(rng() * 3), x, y, solid: solidAt(x, y, 16, 8) });
      } else if (reg === "ice") {
        if (dens > 0.5 && r < 0.65) tree("snowpine", Math.floor(rng() * 3), x, y);
        else if (r < 0.06) w.props.push({ t: "crystalS", v: rng() < 0.7 ? 0 : 1, x, y, solid: solidAt(x, y, 14, 7), light: { r: 40, color: "#70b8ff", dy: -10, glow: 0.3 } });
        else if (r < 0.1) w.props.push({ t: "rock", v: 3, x, y, solid: solidAt(x, y, 14, 7) });
        else if (r < 0.12) w.props.push({ t: "boulder", v: 3, x, y, solid: solidAt(x, y, 28, 14) });
        else if (r < 0.14) w.props.push({ t: "snowbush", v: 0, x, y });
      }
    }
  }
  // 草むらと小物
  for (let ty = 1; ty < H - 1; ty++) {
    for (let tx = 1; tx < W - 1; tx++) {
      const h = hash2(tx, ty, 5);
      if (h > 0.11) continue;
      const c = w.tile(tx, ty);
      const reg = w.regionAt(px(tx), ty * TILE);
      const v = c === T.GRASS ? 0 : c === T.FOREST ? 1 : c === T.GOLD ? 2 : c === T.SNOW ? 3 : -1;
      if (v < 0) continue;
      const x = tx * TILE + hash2(tx, ty, 6) * 16, y = ty * TILE + hash2(tx, ty, 7) * 16;
      if (reg === "forest" && h < 0.006) w.props.push({ t: "crystalS", v: 2, x, y, light: { r: 34, color: "#60ffa0", dy: -10, glow: 0.3 } });
      else w.props.push({ t: "tuft", v, x, y, sway: h * 60 });
    }
  }

  // ---- 門 ----
  for (let y = 84; y < 94; y++) {
    const cx = 119 + Math.round((noise2(7.7, y * 0.12, 43) - 0.5) * 3);
    if (w.tile(cx, y) === T.BRIDGE) add("thorn", cx, y, y % 3, { gate: "forest", solid: { x: cx * TILE - 4, y: y * TILE, w: 24, h: 17 }, light: { r: 40, color: "#d040ff", dy: -16, glow: 0.3 } });
  }
  for (let x = 78; x < 92; x++) {
    const cy = chasmY(x);
    if (w.tile(x, cy) === T.BRIDGE) add("icewall", x, cy, x % 3, { gate: "fire", solid: { x: x * TILE, y: cy * TILE - 4, w: 17, h: 24 }, light: { r: 40, color: "#80d0ff", dy: -18, glow: 0.3 } });
  }

  // ---- 敵の出現地点 ----
  const spawn = (region: RegionId, type: string, count: number, minFrom: [number, number, number][] = []) => {
    let n = 0, guard = 0;
    while (n < count && guard++ < 5000) {
      const tx = Math.floor(rng() * W), ty = Math.floor(rng() * H);
      if (!free(tx, ty) || w.regionAt(px(tx), ty * TILE) !== region) continue;
      if (w.shrines.some((s) => Math.hypot(s.x - px(tx), s.y - ty * TILE) < 110)) continue;
      if (w.arenas.some((a) => Math.hypot(a.x - tx, a.y - ty) < a.r + 4)) continue;
      if (Math.hypot(tx - 96, ty - 121) < 17) continue;
      if (minFrom.some(([x, y, d]) => Math.hypot(tx - x, ty - y) < d)) continue;
      w.spawns.push({ type, x: px(tx), y: ty * TILE + 8 });
      n++;
    }
  };
  spawn("village", "slime", 10);
  spawn("tree", "slime", 7, [[96, 75, 10]]);
  spawn("tree", "mossSlime", 3, [[96, 75, 14]]);
  spawn("forest", "mossSlime", 14);
  spawn("forest", "shroom", 9);
  spawn("forest", "wolf", 9);
  spawn("fire", "bat", 12);
  spawn("fire", "magma", 8);
  spawn("fire", "fireWisp", 8);
  spawn("ice", "frostWolf", 10);
  spawn("ice", "knight", 7);
  spawn("ice", "iceWisp", 8);

  // ---- 滝 ----
  for (let y = 0; y < H - 1; y++)
    for (let x = 0; x < W; x++) {
      const c = w.tile(x, y);
      if ((c === T.WATER || c === T.LAVA) && w.tile(x, y + 1) === T.SKY) w.waterfalls.push({ x, y, lava: c === T.LAVA });
    }
  return w;
}

export function generateVoid(): World {
  const W = 40, H = 36;
  const w = new World("void", W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      w.region[y * W + x] = REGION_IDS.indexOf("void");
      const d = Math.hypot((x + 0.5 - 20) / 15, (y + 0.5 - 20) / 12.5) + (noise2(x * 0.4, y * 0.4, 3) - 0.5) * 0.12;
      if (d < 1) w.set(x, y, T.VOID);
    }
  w.arenas = [{ boss: "nox", x: 20, y: 20, r: 12 }];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.35) continue;
    const x = 20 * TILE + Math.cos(a) * 13.6 * TILE;
    const y = 20 * TILE + Math.sin(a) * 11.2 * TILE;
    if (i % 2) w.props.push({ t: "crystalL", v: 1, x, y, solid: solidAt(x, y, 20, 8), light: { r: 70, color: "#b060ff", dy: -24, glow: 0.45 } });
    else w.props.push({ t: "brokenPillar", v: 0, x, y, solid: solidAt(x, y, 14, 8), light: { r: 30, color: "#ff60c0", dy: -30 } });
  }
  return w;
}
