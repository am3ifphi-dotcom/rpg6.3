// 地形・水・滝・雲海の描画
import { TILE, TAU, noise2, fbm, hash2, hex, clamp, makeCanvas, ctxOf } from "./core";
import { World, T, RegionId } from "./world";
import { makeCloudLayer, makeIsland, makeAirship, makeWhale } from "./art/props";

const CPX = 256;
const MT = 72;
const M = 4;

const H = (a: string[]) => a.map((c) => hex(c));
const P = {
  grass: H(["#265a34", "#33733d", "#3f8644", "#519c4a", "#74b85a"]),
  gold: H(["#476a32", "#5f8238", "#7a9a3e", "#9cb24a", "#c8d066"]),
  forest: H(["#0e2a2a", "#143834", "#1a463c", "#235544", "#346a4e"]),
  dirt: H(["#56402e", "#6e503a", "#846246", "#987454", "#b08c66"]),
  pave: H(["#4a4456", "#6c6678", "#847e90", "#9a94a4", "#b4aebc"]),
  sand: H(["#4e2624", "#66322a", "#7c4032", "#8e4e3a", "#a66248"]),
  ash: H(["#1e1624", "#291f2d", "#342936", "#40343f", "#504249"]),
  snow: H(["#94aad2", "#aec2e4", "#c8d8f0", "#dfe9fa", "#f6faff"]),
  ice: H(["#4e86c0", "#66a0d4", "#84bce6", "#a8d8f4", "#e0f8ff"]),
  water: H(["#143866", "#1b4a80", "#235e96", "#2f76aa", "#54a0c4"]),
  lava: H(["#5a1008", "#a22208", "#d8420a", "#ff7614", "#ffae30", "#ffe47a"]),
  void: H(["#0a0514", "#120920", "#1a0d2e", "#251240", "#6a2a9a"]),
  wood: H(["#3a2216", "#5c3a24", "#7a5030", "#94663e", "#b07e4c"]),
};
const CLIFF = {
  stone: H(["#1a1226", "#2a2038", "#3e3050", "#56426a", "#70587e"]),
  forest: H(["#0c1a1e", "#16282c", "#22383a", "#324e4a", "#46665a"]),
  fire: H(["#180a10", "#2a1018", "#401a1e", "#5a2a26", "#783c30"]),
  ice: H(["#122044", "#1e3264", "#2e4a86", "#4668a8", "#6c90c8"]),
  void: H(["#05020c", "#0c0618", "#160a2a", "#24103e", "#361a58"]),
};
const FLOWERS = H(["#ffffff", "#ffd24a", "#ff8ab4", "#9ac8ff", "#e0a0ff"]);

export class Terrain {
  private chunks = new Map<number, HTMLCanvasElement>();
  constructor(public world: World) {}

  private get(cx: number, cy: number) {
    const k = cy * 1000 + cx;
    let c = this.chunks.get(k);
    if (!c) {
      c = this.render(cx, cy);
      this.chunks.set(k, c);
    }
    return c;
  }

  /** 画面周囲のチャンクを少しずつ事前生成 */
  warm(camX: number, camY: number, vw: number, vh: number) {
    for (let cy = Math.floor((camY - 200) / CPX); cy <= Math.floor((camY + vh + 200) / CPX); cy++)
      for (let cx = Math.floor((camX - 200) / CPX); cx <= Math.floor((camX + vw + 200) / CPX); cx++) {
        if (!this.chunks.has(cy * 1000 + cx)) {
          this.get(cx, cy);
          return;
        }
      }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number) {
    for (let cy = Math.floor(camY / CPX); cy <= Math.floor((camY + vh) / CPX); cy++)
      for (let cx = Math.floor(camX / CPX); cx <= Math.floor((camX + vw) / CPX); cx++)
        ctx.drawImage(this.get(cx, cy), cx * CPX - camX, cy * CPX - camY);
  }

  private render(cx: number, cy: number) {
    const w = this.world;
    const x0 = cx * CPX, y0 = cy * CPX;
    const tw = CPX + M * 2, th = CPX + MT + M;
    const types = new Uint8Array(tw * th);
    for (let j = 0; j < th; j++) {
      const wy = y0 - MT + j;
      for (let i = 0; i < tw; i++) {
        const wx = x0 - M + i;
        const raw = w.tile(Math.floor(wx / TILE), Math.floor(wy / TILE));
        let t = raw;
        if (!(raw === T.BRIDGE || (raw >= T.ARENA_F && raw <= T.ARENA_I))) {
          const dx = (noise2(wx / 11, wy / 11, 1) - 0.5) * 9 + (noise2(wx / 3.5, wy / 3.5, 2) - 0.5) * 2.5;
          const dy = (noise2(wx / 11, wy / 11, 3) - 0.5) * 9 + (noise2(wx / 3.5, wy / 3.5, 4) - 0.5) * 2.5;
          const d = w.tile(Math.floor((wx + dx) / TILE), Math.floor((wy + dy) / TILE));
          if (!(d === T.BRIDGE || (d >= T.ARENA_F && d <= T.ARENA_I))) t = d;
        }
        types[j * tw + i] = t;
      }
    }
    const landAbove = new Int16Array(tw * th);
    for (let i = 0; i < tw; i++) {
      let last = -1000;
      for (let j = 0; j < th; j++) {
        if (types[j * tw + i] !== T.SKY) last = j;
        landAbove[j * tw + i] = last;
      }
    }
    const canvas = makeCanvas(CPX, CPX);
    const ctx = ctxOf(canvas);
    const img = ctx.createImageData(CPX, CPX);
    const out = new Uint32Array(img.data.buffer);
    const at = (i: number, j: number) => types[clamp(j, 0, th - 1) * tw + clamp(i, 0, tw - 1)];
    for (let py = 0; py < CPX; py++) {
      const j = py + MT;
      const wy = y0 + py;
      for (let px = 0; px < CPX; px++) {
        const i = px + M;
        const wx = x0 + px;
        const t = types[j * tw + i];
        let c = 0;
        if (t === T.SKY) {
          const lj = landAbove[j * tw + i];
          if (lj >= 0) c = this.cliff(types[lj * tw + i], j - lj - 1, wx, wy);
        } else {
          c = this.surface(t, wx, wy, at, i, j);
        }
        out[py * CPX + px] = c;
      }
    }
    // 草の穂・小石などの装飾
    const put = (x: number, y: number, c: number) => {
      if (x >= 0 && y >= 0 && x < CPX && y < CPX) out[y * CPX + x] = c;
    };
    for (let k = 0; k < 700; k++) {
      const x = Math.floor(hash2(cx * 131 + k, cy, 20) * CPX);
      const y = Math.floor(hash2(cx, cy * 137 + k, 21) * CPX);
      const t = at(x + M, y + MT);
      const r = t === T.GRASS || t === T.FLOWER ? P.grass : t === T.FOREST ? P.forest : t === T.GOLD ? P.gold : null;
      if (r) {
        put(x, y - 1, r[4]);
        put(x - 1, y, r[3]);
        put(x + 1, y, r[3]);
        put(x, y, r[3]);
        put(x, y + 1, r[0]);
        put(x + 1, y + 1, r[0]);
      } else if ((t === T.ASH || t === T.SAND) && k % 9 === 0) {
        const s = t === T.ASH ? P.ash : P.sand;
        put(x, y, s[4]);
        put(x + 1, y, s[4]);
        put(x, y + 1, s[0]);
        put(x + 1, y + 1, s[0]);
        put(x + 2, y + 1, s[0]);
      } else if (t === T.SNOW && k % 5 === 0) {
        put(x, y, P.snow[4]);
        put(x + 1, y, P.snow[4]);
        put(x + 2, y, P.snow[4]);
        put(x, y + 1, P.snow[1]);
        put(x + 1, y + 1, P.snow[1]);
      }
    }
    // 小さな花
    for (let k = 0; k < 420; k++) {
      const x = Math.floor(hash2(cx * 211 + k, cy, 24) * CPX);
      const y = Math.floor(hash2(cx, cy * 223 + k, 25) * CPX);
      if (at(x + M, y + MT) !== T.FLOWER || noise2((cx * CPX + x) / 22, (cy * CPX + y) / 22, 26) < 0.55) continue;
      const c = FLOWERS[Math.floor(noise2((cx * CPX + x) / 40, (cy * CPX + y) / 40, 27) * 4.99)];
      put(x, y - 1, c);
      put(x - 1, y, c);
      put(x + 1, y, c);
      put(x, y + 1, c);
      put(x, y, hex("#ffe878"));
      put(x + 1, y + 2, P.grass[0]);
      put(x, y + 2, P.grass[0]);
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }

  private cliff(land: number, depth: number, wx: number, wy: number) {
    if (land === T.BRIDGE) {
      if (depth < 14 && wx % 16 < 3) return P.wood[depth > 10 ? 0 : 1];
      if (depth === 5) return P.wood[0];
      return 0;
    }
    const cliffH = 18 + noise2(wx / 9, 0.5, 8) * 22 + Math.max(0, noise2(wx / 27, 1.5, 9) - 0.45) * 70;
    if (depth >= cliffH) return 0;
    const r =
      land === T.SNOW || land === T.ICE || land === T.ARENA_I ? CLIFF.ice
        : land === T.ASH || land === T.SAND || land === T.LAVA || land === T.ARENA_V ? CLIFF.fire
          : land === T.FOREST || land === T.ARENA_F ? CLIFF.forest
            : land === T.VOID ? CLIFF.void : CLIFF.stone;
    const cap = 2 + noise2(wx / 3, 0.2, 12) * 5;
    if (depth < cap) {
      if (land === T.GRASS || land === T.FLOWER) return P.grass[depth < 2 ? 1 : 0];
      if (land === T.GOLD || land === T.ROOT) return P.gold[depth < 2 ? 1 : 0];
      if (land === T.FOREST) return P.forest[depth < 2 ? 3 : 1];
      if (land === T.SNOW) return P.snow[depth < 2 ? 3 : 1];
      if (land === T.VOID) return P.void[4];
    }
    const s = noise2(wx / 5, wy / 24, 13) + noise2(wx / 13, wy / 5, 14) * 0.45;
    let idx = Math.floor(s * 3.6);
    const s2 = noise2((wx - 1.5) / 5, wy / 24, 13) + noise2((wx - 1.5) / 13, wy / 5, 14) * 0.45;
    if (s - s2 > 0.07) idx += 1;
    if (s2 - s > 0.09) idx -= 1;
    idx -= Math.floor((depth / cliffH) * 2.4);
    if (depth >= cliffH - 1.5) idx = 0;
    if (noise2(wx / 2, wy / 2, 15) > 0.82) idx += 1;
    return r[clamp(idx, 0, 4)];
  }

  private surface(t: number, wx: number, wy: number, at: (i: number, j: number) => number, i: number, j: number): number {
    const up = at(i, j - 3);
    const down = at(i, j + 3);
    const g = hash2(wx, wy, 1);
    switch (t) {
      case T.GRASS:
      case T.FLOWER:
      case T.GOLD:
      case T.ROOT: {
        const r = t === T.GOLD || t === T.ROOT ? P.gold : P.grass;
        const patch = fbm(wx / 38, wy / 38, 2, 3);
        let idx = patch < 0.4 ? 1 : patch < 0.6 ? 2 : 3;
        if (g < 0.08) idx--;
        else if (g > 0.94) idx++;
        if (t === T.GOLD && hash2(wx, wy, 6) < 0.003) return hex("#fff6b0");
        if (t === T.ROOT) {
          const v = Math.abs(noise2(wx / 14, wy / 22, 30) - 0.5);
          if (v < 0.05) return P.wood[v < 0.02 ? 3 : 1];
          if (v < 0.07) return P.wood[0];
        }
        if (down === T.DIRT || down === T.PAVE || down === T.WATER) idx = 0;
        else if (up === T.SKY) idx = 4;
        return r[clamp(idx, 0, 4)];
      }
      case T.FOREST: {
        const patch = fbm(wx / 34, wy / 34, 2, 7);
        let idx = patch < 0.4 ? 1 : patch < 0.62 ? 2 : 3;
        if (g < 0.09) idx--;
        else if (g > 0.95) idx++;
        if (hash2(wx >> 1, wy, 6) < 0.008) return [hex("#7a5a2a"), hex("#a0702e"), hex("#3e7a50")][Math.floor(g * 3)];
        if (hash2(wx, wy, 66) < 0.0015) return hex("#7ffcd0");
        if (down === T.DIRT || down === T.WATER) idx = 0;
        return P.forest[clamp(idx, 0, 4)];
      }
      case T.DIRT: {
        const patch = fbm(wx / 24, wy / 24, 2, 9);
        let idx = patch < 0.42 ? 1 : patch < 0.6 ? 2 : 3;
        if (g < 0.1) idx--;
        else if (g > 0.93) idx++;
        if (hash2(wx >> 1, wy >> 1, 7) < 0.035) idx = 4;
        else if (hash2(wx >> 1, (wy - 2) >> 1, 7) < 0.035) idx = 0;
        if (up !== T.DIRT && up !== T.BRIDGE && up !== T.PAVE) idx = 0;
        else if (at(i, j - 5) !== T.DIRT && at(i, j - 5) !== T.BRIDGE && at(i, j - 5) !== T.PAVE) idx = 1;
        return P.dirt[clamp(idx, 0, 4)];
      }
      case T.PAVE: {
        const row = Math.floor(wy / 8);
        const ox = wx + (row % 2) * 7;
        const col = Math.floor(ox / 13);
        const lx = ((ox % 13) + 13) % 13, ly = ((wy % 8) + 8) % 8;
        if (up !== T.PAVE && up !== T.BRIDGE) return P.pave[0];
        if (lx === 0 || ly === 0) return P.pave[0];
        let idx = 2 + (hash2(col, row, 8) < 0.3 ? -1 : hash2(col, row, 8) > 0.75 ? 1 : 0);
        if (lx === 1 || ly === 1) idx++;
        if (lx === 12 || ly === 7) idx--;
        if (g < 0.05) idx--;
        if (hash2(col, row, 9) < 0.1 && g < 0.3) return P.forest[4];
        return P.pave[clamp(idx, 0, 4)];
      }
      case T.WATER: {
        const near = (d: number) => {
          for (const [a, b] of [[d, 0], [-d, 0], [0, d], [0, -d]]) {
            const n = at(i + a, j + b);
            if (n !== T.WATER && n !== T.BRIDGE && n !== T.SKY) return true;
          }
          return false;
        };
        if (near(2)) return g < 0.55 ? hex("#c8f0f4") : P.water[4];
        const above = at(i, j - 6);
        if (above !== T.WATER && above !== T.SKY) return P.water[0];
        if (near(4)) return P.water[3];
        const n = fbm(wx / 26, wy / 16, 2, 11);
        let idx = n < 0.45 ? 1 : 2;
        if (near(7)) idx = 2;
        if (noise2(wx / 7, wy / 2.5, 12) > 0.74) idx++;
        return P.water[idx];
      }
      case T.SAND: {
        const patch = fbm(wx / 40, wy / 40, 2, 13);
        let idx = patch < 0.4 ? 2 : patch < 0.62 ? 3 : 3;
        const rip = (wy + Math.sin(wx / 9 + noise2(wx / 30, wy / 30) * 6) * 3) % 9;
        if (noise2(wx / 26, wy / 18, 29) > 0.52) {
          if (rip < 1) idx--;
          else if (rip < 2) idx++;
        }
        if (g < 0.06) idx--;
        if (down === T.LAVA || down === T.ASH) idx = 1;
        return P.sand[clamp(idx, 0, 4)];
      }
      case T.ASH: {
        const patch = fbm(wx / 30, wy / 30, 2, 14);
        let idx = patch < 0.42 ? 1 : patch < 0.6 ? 2 : 3;
        if (g < 0.1) idx--;
        else if (g > 0.95) idx++;
        const v = Math.abs(noise2(wx / 11, wy / 11, 15) - 0.5) + Math.abs(noise2(wx / 5, wy / 5, 16) - 0.5) * 0.18;
        if (v < 0.024 && noise2(wx / 40, wy / 40, 17) > 0.45) return v < 0.008 ? P.lava[3] : P.lava[1];
        if (v < 0.04) idx = 0;
        if (down === T.LAVA) return P.lava[1];
        return P.ash[clamp(idx, 0, 4)];
      }
      case T.LAVA: {
        const edge = at(i + 3, j) !== T.LAVA || at(i - 3, j) !== T.LAVA || up !== T.LAVA || down !== T.LAVA;
        const v = fbm(wx / 13, wy / 13, 3, 18);
        let idx = v < 0.36 ? 1 : v < 0.46 ? 2 : v < 0.56 ? 3 : v < 0.66 ? 4 : 5;
        if (edge) idx = up !== T.LAVA ? 0 : g < 0.5 ? 4 : 3;
        return P.lava[idx];
      }
      case T.SNOW: {
        const patch = fbm(wx / 36, wy / 26, 3, 19);
        let idx = patch < 0.38 ? 2 : patch < 0.6 ? 3 : 4;
        if (g < 0.04) idx--;
        if (hash2(wx, wy, 33) < 0.004) return hex("#ffffff");
        if (down === T.DIRT || down === T.WATER || down === T.ICE) idx = 1;
        return P.snow[clamp(idx, 0, 4)];
      }
      case T.ICE: {
        if (up === T.SNOW || at(i - 3, j) === T.SNOW) return P.ice[0];
        const v = fbm(wx / 30, wy / 30, 2, 22);
        let idx = v < 0.42 ? 1 : v < 0.6 ? 2 : 3;
        if ((wx + wy) % 29 < 2 && noise2(wx / 19, wy / 19, 23) > 0.52) idx = 4;
        const cr = Math.abs(noise2(wx / 13, wy / 13, 24) - 0.5);
        if (cr < 0.011) idx = 4;
        else if (cr < 0.022) idx = 0;
        if (hash2(wx, wy, 34) < 0.002) return hex("#ffffff");
        return P.ice[clamp(idx, 0, 4)];
      }
      case T.BRIDGE: {
        const tx = Math.floor(wx / TILE), ty = Math.floor(wy / TILE);
        const w = this.world;
        const walk = (a: number) => a === T.BRIDGE || a === T.DIRT || a === T.PAVE || (a >= T.GRASS && a !== T.WATER && a !== T.LAVA && a !== T.SKY && a !== T.ROOT);
        const ew = walk(w.tile(tx - 1, ty)) && walk(w.tile(tx + 1, ty));
        const void_ = (a: number) => a === T.SKY || a === T.WATER || a === T.LAVA;
        const lx = ((wx % TILE) + TILE) % TILE, ly = ((wy % TILE) + TILE) % TILE;
        if (ew) {
          if ((void_(w.tile(tx, ty - 1)) && ly < 3) || (void_(w.tile(tx, ty + 1)) && ly > 12)) return P.wood[ly === 0 || ly === 13 ? 4 : lx % 8 < 2 ? 0 : 2];
          if (wx % 5 === 0) return P.wood[0];
          return P.wood[clamp(2 + (hash2(Math.floor(wx / 5), ty, 40) > 0.6 ? 1 : 0) - (g < 0.1 ? 1 : 0), 0, 4)];
        }
        if ((void_(w.tile(tx - 1, ty)) && lx < 3) || (void_(w.tile(tx + 1, ty)) && lx > 12)) return P.wood[lx === 0 || lx === 13 ? 4 : ly % 8 < 2 ? 0 : 2];
        if (wy % 5 === 0) return P.wood[0];
        return P.wood[clamp(2 + (hash2(tx, Math.floor(wy / 5), 41) > 0.6 ? 1 : 0) - (g < 0.1 ? 1 : 0), 0, 4)];
      }
      case T.ARENA_F:
      case T.ARENA_V:
      case T.ARENA_I:
        return this.arena(t, wx, wy, g);
      case T.VOID:
        return this.voidFloor(wx, wy, g);
    }
    return P.grass[2];
  }

  private arena(t: number, wx: number, wy: number, g: number) {
    const idxA = t - T.ARENA_F;
    const a = this.world.arenas[idxA] ?? this.world.arenas[0];
    const ccx = a.x * TILE + 8, ccy = a.y * TILE + 8;
    const d = Math.hypot(wx - ccx, wy - ccy);
    const ang = Math.atan2(wy - ccy, wx - ccx);
    const R = a.r * TILE;
    const glow = [hex("#7affa0"), hex("#ff8a30"), hex("#70e8ff")][idxA];
    const glowD = [hex("#2a8a5a"), hex("#a8401a"), hex("#2a80b8")][idxA];
    const base = [
      H(["#1c2a2a", "#3a4a44", "#4c5e54", "#5e7262", "#7a8c74"]),
      H(["#120a14", "#24161e", "#301e26", "#3e282e", "#5a3a3a"]),
      H(["#121c3e", "#22345e", "#2c4474", "#365488", "#506ea6"]),
    ][idxA];
    for (const [rr, th] of [[R * 0.3, 1.5], [R * 0.34, 1], [R * 0.68, 2], [R * 0.92, 1.5]]) if (Math.abs(d - rr) < th) return g < 0.2 ? glow : glowD;
    if (d > R * 0.34 && d < R * 0.68) {
      const seg = ((ang / TAU) * 8 + 8) % 1;
      if (Math.abs(seg - 0.5) * d < 2.5) return glowD;
      if (d > R * 0.46 && d < R * 0.56) {
        const s2 = Math.floor(((ang / TAU) * 48 + 48) % 48);
        if (hash2(s2, idxA, 44) > 0.5 && hash2(Math.floor(wx / 2), Math.floor(wy / 2), 45) > 0.55) return glowD;
      }
    }
    if (d < R * 0.3) {
      const star = Math.abs(Math.cos(ang * 3)) * R * 0.2 + R * 0.06;
      if (Math.abs(d - star) < 1.4) return glow;
    }
    const ring = Math.floor(d / 18);
    const sectors = Math.max(6, ring * 6);
    const sa = ((ang / TAU) * sectors + sectors) % 1;
    if (d % 18 < 1.2 || sa * ((TAU * d) / sectors) < 1.2) return base[0];
    let idx = 2 + (hash2(ring, Math.floor(((ang / TAU) * sectors + sectors) % sectors), 46) > 0.55 ? 1 : 0);
    if (d % 18 < 2.6) idx++;
    if (d % 18 > 16.4) idx--;
    if (g < 0.08) idx--;
    if (idxA === 0 && fbm(wx / 18, wy / 18, 2, 47) > 0.62) return g < 0.4 ? P.forest[4] : P.forest[3];
    if (idxA === 1 && Math.abs(noise2(wx / 14, wy / 14, 48) - 0.5) < 0.014) return P.lava[2];
    return base[clamp(idx, 0, 4)];
  }

  private voidFloor(wx: number, wy: number, g: number) {
    const ccx = 20 * TILE + 8, ccy = 20 * TILE + 8;
    const d = Math.hypot(wx - ccx, (wy - ccy) * 1.18);
    for (const rr of [44, 48, 120, 172]) if (Math.abs(d - rr) < 1) return g < 0.3 ? hex("#ffb0f0") : hex("#c040c0");
    const u = (wx + wy * 2) % 40, v = (wx - wy * 2 + 4000) % 40;
    if (u < 1 || v < 1) return hex("#4a1a72");
    if (hash2(wx, wy, 50) < 0.004) return hex(g < 0.5 ? "#ffffff" : "#c890ff");
    const n = fbm(wx / 40, wy / 40, 3, 51);
    let idx = n < 0.42 ? 0 : n < 0.55 ? 1 : n < 0.65 ? 2 : 3;
    if (g < 0.08) idx = Math.max(0, idx - 1);
    return P.void[idx];
  }

  // ---------------- 動く水面・溶岩 ----------------
  drawAnimated(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, t: number) {
    const w = this.world;
    for (let ty = Math.floor(camY / TILE) - 1; ty <= Math.floor((camY + vh) / TILE) + 1; ty++) {
      for (let tx = Math.floor(camX / TILE) - 1; tx <= Math.floor((camX + vw) / TILE) + 1; tx++) {
        const c = w.tile(tx, ty);
        if (c !== T.WATER && c !== T.LAVA) continue;
        if (w.tile(tx - 1, ty) !== c || w.tile(tx + 1, ty) !== c || w.tile(tx, ty - 1) !== c) continue;
        const sx = tx * TILE - camX, sy = ty * TILE - camY;
        if (c === T.WATER) {
          for (let k = 0; k < 2; k++) {
            const h = hash2(tx, ty, k + 30);
            const a = Math.sin(t * (1.3 + h) + h * TAU);
            if (a > 0.25) {
              ctx.fillStyle = a > 0.8 ? "#d8fbff" : "#6cc0e0";
              const x = sx + Math.floor(h * 10) + Math.floor(Math.sin(t * 0.8 + h * 9) * 2);
              const y = sy + Math.floor(hash2(tx, ty, k + 40) * 14);
              ctx.fillRect(x, y, a > 0.8 ? 2 : 4, 1);
              if (a > 0.93) {
                ctx.fillRect(x, y - 1, 1, 3);
              }
            }
          }
        } else {
          const h = hash2(tx, ty, 61);
          const cyc = (t * (0.35 + h * 0.3) + h * 5) % 1;
          if (h > 0.45 && cyc < 0.8) {
            const r = Math.floor(cyc * 4) + 1;
            const x = sx + 4 + Math.floor(h * 8), y = sy + 4 + Math.floor(hash2(tx, ty, 62) * 8);
            ctx.fillStyle = "#ffc040";
            ctx.fillRect(x - r, y - 1, r * 2, 2);
            ctx.fillRect(x - r + 1, y - r, r * 2 - 2, r * 2);
            ctx.fillStyle = "#fff0a0";
            ctx.fillRect(x - r + 1, y - r + 1, Math.max(1, r - 1), 1);
          }
        }
      }
    }
  }

  drawWaterfalls(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, t: number) {
    for (const f of this.world.waterfalls) {
      const sx = f.x * TILE - camX;
      const sy = f.y * TILE + 12 - camY;
      if (sx < -20 || sx > vw + 4 || sy < -90 || sy > vh + 4) continue;
      const len = 68;
      const [r, g, b] = f.lava ? [255, 110, 20] : [78, 150, 214];
      for (let s = 0; s < 8; s++) {
        ctx.fillStyle = `rgba(${r},${g},${b},${0.92 * (1 - s / 8.5)})`;
        ctx.fillRect(sx + (s > 5 ? 1 : 0), sy + (s * len) / 8, TILE - (s > 5 ? 2 : 0), Math.ceil(len / 8));
      }
      for (let i = 0; i < TILE; i += 2) {
        const h = hash2(f.x * 16 + i, f.y, 70);
        const off = (t * (70 + h * 60) + h * 200) % len;
        for (let k = 0; k < 3; k++) {
          const y = (off + (k * len) / 3) % len;
          const al = 1 - y / len;
          ctx.fillStyle = f.lava ? `rgba(255,230,120,${al})` : `rgba(220,248,255,${al})`;
          ctx.fillRect(sx + i, Math.floor(sy + y), 1, 5);
        }
      }
      ctx.fillStyle = f.lava ? "#fff0a0" : "#ffffff";
      for (let i = 0; i < TILE; i += 3) ctx.fillRect(sx + i, sy - 1 + Math.round(Math.sin(t * 9 + i + f.x)), 3, 2);
      for (let i = 0; i < 5; i++) {
        const h = hash2(f.x + i, f.y, 71);
        const ph = (t * 0.6 + h) % 1;
        const x = sx + 8 + Math.sin(h * 30) * 12;
        const y = sy + len - 10 + ph * 16;
        ctx.fillStyle = f.lava ? `rgba(255,140,60,${0.3 * (1 - ph)})` : `rgba(210,230,255,${0.35 * (1 - ph)})`;
        ctx.beginPath();
        ctx.arc(x, y, 3 + ph * 9, 0, TAU);
        ctx.fill();
      }
    }
  }
}

// ====================== 雲海の背景 ======================
const SKY: Record<RegionId, [string, string, string]> = {
  village: ["#171a48", "#4e4a8e", "#d8868c"],
  tree: ["#12184a", "#32509a", "#9ab0e4"],
  forest: ["#081a30", "#16445a", "#5e9a90"],
  fire: ["#12040e", "#4e1020", "#d0602e"],
  ice: ["#060a26", "#142864", "#5a8ac0"],
  void: ["#010006", "#12031f", "#3c0a36"],
};
const rgbOf = (s: string) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

export class SkyBackdrop {
  private clouds = new Map<string, HTMLCanvasElement>();
  private islands = [makeIsland(3, 70), makeIsland(8, 44), makeIsland(15, 28), makeIsland(21, 56)];
  private airship = makeAirship();
  whale = makeWhale();
  private cur = SKY.village.map(rgbOf);

  private cloud(kind: string, near: boolean) {
    const k = kind + near;
    let c = this.clouds.get(k);
    if (!c) {
      const ramps: Record<string, string[]> = {
        day: ["#5c60a0", "#8084bc", "#a8aad8", "#d4d0ee", "#fff0ee"],
        fire: ["#3a0e1c", "#621a2a", "#92362e", "#c46044", "#f4a870"],
        ice: ["#203066", "#365290", "#5a7ebc", "#94b8e4", "#e0f4ff"],
        forest: ["#163c4a", "#245864", "#3c7a7c", "#6aa49a", "#b4dcc8"],
      };
      c = makeCloudLayer(near ? 5 : 9, ramps[kind].map((h) => hex(h)), near ? 9 : 16, near ? 26 : 15);
      this.clouds.set(k, c);
    }
    return c;
  }

  private tile(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, ox: number, oy: number, vw: number, vh: number) {
    const W = img.width, Hh = img.height;
    const sx = -((((ox % W) + W) % W) | 0);
    const sy = -((((oy % Hh) + Hh) % Hh) | 0);
    for (let y = sy; y < vh; y += Hh) for (let x = sx; x < vw; x += W) ctx.drawImage(img, x, y);
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, t: number, region: RegionId) {
    const target = SKY[region].map(rgbOf);
    this.cur = this.cur.map((c, i) => c.map((v, k) => v + (target[i][k] - v) * 0.03));
    const g = ctx.createLinearGradient(0, 0, 0, vh);
    this.cur.forEach((c, i) => g.addColorStop(i / 2, `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);
    // 星
    for (let i = 0; i < 70; i++) {
      const x = (((hash2(i, 1, 90) * 700 - camX * 0.04) % vw) + vw) % vw;
      const y = (((hash2(i, 2, 90) * 500 - camY * 0.04) % vh) + vh) % vh;
      const tw = Math.sin(t * 2 + i * 1.7);
      ctx.fillStyle = tw > 0.6 ? "#ffffff" : "rgba(200,210,255,0.55)";
      ctx.fillRect(x | 0, y | 0, 1, 1);
      if (tw > 0.93) {
        ctx.fillRect((x | 0) - 1, y | 0, 3, 1);
        ctx.fillRect(x | 0, (y | 0) - 1, 1, 3);
      }
    }
    if (region === "void") {
      this.cosmos(ctx, vw, vh, t);
      return;
    }
    const kind = region === "fire" ? "fire" : region === "ice" ? "ice" : region === "forest" ? "forest" : "day";
    ctx.globalAlpha = 0.55;
    this.tile(ctx, this.cloud(kind, false), camX * 0.16 + t * 3, camY * 0.16, vw, vh);
    ctx.globalAlpha = 1;
    // 遠くの浮島
    for (let i = 0; i < 9; i++) {
      const img = this.islands[i % 4];
      const span = 900, spanY = 640;
      const x = (((hash2(i, 3, 91) * span - camX * 0.28) % span) + span) % span - 100;
      const y = (((hash2(i, 4, 91) * spanY - camY * 0.28) % spanY) + spanY) % spanY - 100 + Math.sin(t * 0.6 + i) * 3;
      ctx.drawImage(img, x | 0, y | 0);
    }
    // 雲海を泳ぐ天鯨
    if (region !== "fire") {
      const spanX = vw + 900, spanY = vh + 360;
      const wx = ((((t * 15 - camX * 0.22) % spanX) + spanX) % spanX) - 340;
      const wy = (((vh * 0.55 - camY * 0.22 + Math.sin(t * 0.35) * 14) % spanY) + spanY) % spanY - 180;
      ctx.globalAlpha = 0.78;
      ctx.drawImage(this.whale[Math.floor(t * 3.2) % 6], wx | 0, wy | 0);
    }
    ctx.globalAlpha = 0.85;
    this.tile(ctx, this.cloud(kind, true), camX * 0.45 + t * 7, camY * 0.45 + 90, vw, vh);
    ctx.globalAlpha = 1;
    const ax = ((t * 9 - camX * 0.5) % 1400 + 1400) % 1400 - 100;
    const ay = ((200 - camY * 0.5) % 700 + 700) % 700 - 60;
    ctx.drawImage(this.airship, ax | 0, (ay + Math.sin(t) * 3) | 0);
  }

  private cosmos(ctx: CanvasRenderingContext2D, vw: number, vh: number, t: number) {
    const neb = (x: number, y: number, r: number, c: string) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    neb(vw * 0.2 + Math.sin(t * 0.1) * 20, vh * 0.3, 160, "rgba(120,30,180,0.4)");
    neb(vw * 0.8, vh * 0.65 + Math.cos(t * 0.13) * 20, 190, "rgba(200,30,90,0.35)");
    neb(vw * 0.55, vh * 0.1, 120, "rgba(40,80,220,0.35)");
    for (let arm = 0; arm < 3; arm++)
      for (let k = 0; k < 60; k++) {
        const a = arm * (TAU / 3) + k * 0.13 + t * 0.12;
        const r = 8 + k * 2.4;
        ctx.fillStyle = k % 7 === 0 ? "#ffffff" : `rgba(230,120,255,${0.7 - k / 100})`;
        ctx.fillRect((vw * 0.82 + Math.cos(a) * r) | 0, (vh * 0.2 + Math.sin(a) * r * 0.5) | 0, k % 5 === 0 ? 2 : 1, 1);
      }
  }
}

// ====================== ミニマップ ======================
const MAPC: Record<number, string> = {
  [T.GRASS]: "#4a8a48", [T.FOREST]: "#1e5a48", [T.DIRT]: "#b08a60", [T.PAVE]: "#b8b0c4", [T.WATER]: "#2e70b8",
  [T.SAND]: "#b86e48", [T.ASH]: "#564452", [T.LAVA]: "#ff7a1a", [T.SNOW]: "#dce8fa", [T.ICE]: "#90c8ee",
  [T.BRIDGE]: "#d8a86a", [T.FLOWER]: "#6aa858", [T.ARENA_F]: "#8ac89a", [T.ARENA_V]: "#c86a4a", [T.ARENA_I]: "#a8d8ff",
  [T.ROOT]: "#7a5030", [T.VOID]: "#4a2070", [T.GOLD]: "#9ab04a",
};

export function renderMinimap(world: World) {
  const c = makeCanvas(world.w, world.h);
  const x = ctxOf(c);
  for (let j = 0; j < world.h; j++)
    for (let i = 0; i < world.w; i++) {
      const t = world.tile(i, j);
      if (t === T.SKY) {
        if (world.tile(i, j - 1) !== T.SKY) {
          x.fillStyle = "#2a2040";
          x.fillRect(i, j, 1, 2);
        }
        continue;
      }
      x.fillStyle = MAPC[t] ?? "#fff";
      x.fillRect(i, j, 1, 1);
    }
  if (world.id === "over") {
    x.fillStyle = "rgba(60,150,110,0.85)";
    x.beginPath();
    x.ellipse(96.5, 61, 17, 11, 0, 0, TAU);
    x.fill();
    x.fillStyle = "rgba(255,230,120,0.9)";
    x.beginPath();
    x.ellipse(96.5, 64, 8, 5, 0, 0, TAU);
    x.fill();
    x.fillStyle = "#8a5a30";
    x.fillRect(95, 66, 3, 8);
  }
  return c;
}
