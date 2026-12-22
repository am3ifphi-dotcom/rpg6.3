// 描画パイプライン
import { TILE, TAU, hash2, rand, tint, makeCanvas } from "./core";
import type { Game } from "./game";
import { REGIONS } from "./data";
import { ui } from "./io";
import { drawHazardWarn, drawHazardActive, drawProjectile, drawFloat, drawPickup, pline, shadow } from "./combat";
import type { Prop, Light } from "./world";
import { T } from "./world";

type Item = { y: number; f: () => void };
let hole: HTMLCanvasElement | null = null;
type L = { x: number; y: number; r: number; color: string; a: number; glow?: number };

export function render(g: Game) {
  const ctx = g.ctx;
  const vw = g.vw, vh = g.vh;
  const sh = g.shakeAmt;
  const camX = Math.round(g.cam.x + (sh ? rand(-sh, sh) : 0));
  const camY = Math.round(g.cam.y + (sh ? rand(-sh, sh) : 0));
  const settings = ui.get().settings;
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";

  g.sky.draw(ctx, camX, camY, vw, vh, g.time, g.region);
  g.terrain.draw(ctx, camX, camY, vw, vh);
  g.terrain.drawAnimated(ctx, camX, camY, vw, vh, g.time);
  g.terrain.drawWaterfalls(ctx, camX, camY, vw, vh, g.time);

  drawArenaBarrier(g, camX, camY);
  if (g.whale) drawWhaleShadow(g, camX, camY);
  for (const h of g.hazards) drawHazardWarn(ctx, h, camX, camY, g.time);

  const items: Item[] = [];
  const lights: L[] = [];
  const props = g.propsIn(camX - 180, camY - 60, camX + vw + 180, camY + vh + 300);
  const over = g.world.id === "over";
  const tree = over ? g.treePos : null;

  for (const p of props) {
    if (p.gate && g.flags.cores[p.gate]) continue;
    if (p.light) addPropLight(g, p, p.light, camX, camY, lights);
    if (p.t === "none" || p.t === "worldtree") continue;
    const set = g.art.props[p.t];
    if (!set) continue;
    const spr = p.t === "chest" ? set[0] : set[p.v % set.length];
    const x = p.x - camX - spr.ax, y = p.y - camY - spr.ay;
    if (x > vw + 20 || x + spr.c.width < -20 || y > vh + 20 || y + spr.c.height < -120) continue;
    const flat = p.t === "flower" || p.t === "tuft" || p.t === "shrine";
    items.push({ y: flat ? p.y - 6 : p.y, f: () => drawProp(g, p, camX, camY) });
  }
  if (tree && Math.abs(tree.x - camX - vw / 2) < vw + 200 && tree.y - camY > -60 && tree.y - camY < vh + 320) {
    items.push({ y: tree.y - 6, f: () => drawTrunk(g, camX, camY) });
    lights.push({ x: tree.x - camX, y: tree.y - 40 - camY, r: 90, color: "#ffe8a0", a: 0.7, glow: 0.2 });
    lights.push({ x: tree.x - camX, y: tree.y - 160 - camY, r: 200, color: "#c8ffe0", a: 0.35, glow: 0.03 });
  }

  if (over) {
    for (const c of g.world.chests) {
      const x = c.x - camX, y = c.y - camY;
      if (x < -30 || y < -30 || x > vw + 30 || y > vh + 40) continue;
      const open = g.flags.chests.includes(c.id);
      items.push({
        y: c.y,
        f: () => {
          const s = g.art.props.chest[open ? 1 : 0];
          shadow(ctx, x, y + 1, 10, 4);
          ctx.drawImage(s.c, Math.round(x - s.ax), Math.round(y - s.ay));
          if (!open && Math.sin(g.time * 3 + c.x) > 0.85) {
            ctx.fillStyle = "#fffbe0";
            ctx.fillRect(x + 5, y - 17, 1, 5);
            ctx.fillRect(x + 3, y - 15, 5, 1);
          }
        },
      });
      if (!open) lights.push({ x, y: y - 6, r: 26, color: "#ffd870", a: 0.6 });
    }
    for (const n of g.world.npcs) {
      const x = n.x - camX, y = n.y - camY;
      if (x < -30 || y < -30 || x > vw + 30 || y > vh + 40) continue;
      items.push({
        y: n.y,
        f: () => {
          const img = g.art.npcs[n.id];
          const h = img.height, w = img.width;
          const br = Math.sin(g.time * 2.4 + n.x) > 0.4 ? 1 : 0;
          shadow(ctx, x, y + 1, 8, 3);
          const split = h - 6;
          ctx.drawImage(img, 0, 0, w, split - br, Math.round(x - w / 2), Math.round(y - h + 2 + br), w, split - br);
          ctx.drawImage(img, 0, split, w, h - split, Math.round(x - w / 2), Math.round(y - h + 2 + split), w, h - split);
          if (n.id === "elder" && !g.flags.intro) exclaim(ctx, x, y - h - 4 + Math.sin(g.time * 5) * 2);
          if (n.id === "smith") {
            const k = (g.time * 1.2) % 1;
            if (k < 0.12) for (let i = 0; i < 4; i++) g.particles.add({ x: n.x + 12, y: n.y - 8, vx: rand(-40, 60), vy: rand(-70, -20), g: 200, color: "#ffc040", life: 0.3 });
            ctx.fillStyle = "#2a2438";
            ctx.fillRect(x + 8, y - 6, 10, 3);
            ctx.fillRect(x + 10, y - 3, 6, 4);
            ctx.fillStyle = "#8a86a0";
            ctx.fillRect(x + 8, y - 7, 10, 1);
          }
        },
      });
    }
  }

  for (const e of g.enemies) {
    if (e.dead) continue;
    const x = e.x - camX, y = e.y - camY;
    if (x < -40 || y < -40 || x > vw + 40 || y > vh + 60) continue;
    items.push({ y: e.y, f: () => e.draw(ctx, camX, camY, g) });
    if (e.type === "fireWisp") lights.push({ x, y: y - 20, r: 56, color: "#ff8a30", a: 0.9, glow: 0.45 });
    else if (e.type === "iceWisp") lights.push({ x, y: y - 20, r: 56, color: "#60c0ff", a: 0.9, glow: 0.45 });
    else if (e.type === "magma") lights.push({ x, y: y - 14, r: 40, color: "#ff6a20", a: 0.8, glow: 0.3 });
    else if (e.type === "voidling") lights.push({ x, y: y - 18, r: 46, color: "#d050ff", a: 0.9, glow: 0.4 });
  }
  const b = g.boss;
  if (b && !(b.dead && b.deadT > 2.7)) {
    const by = b.id === "nox" ? b.y + 60 : b.id === "ignis" ? b.y + 14 : b.y;
    items.push({ y: by, f: () => b.draw(ctx, camX, camY, g) });
    for (const l of b.lights()) lights.push({ x: l.x - camX, y: l.y - camY, r: l.r, color: l.color, a: 0.95, glow: l.glow });
  }

  const pl = g.player;
  items.push({ y: pl.y, f: () => pl.draw(ctx, camX, camY, g) });
  for (const it of g.pickups) items.push({ y: it.y, f: () => drawPickup(ctx, it, camX, camY) });

  items.sort((a, c) => a.y - c.y);
  for (const i of items) i.f();

  drawFairy(g, camX, camY);

  if (tree) drawCanopy(g, camX, camY, lights);
  if (g.whale) drawWhale(g, camX, camY, lights);
  g.weather.drawCloudShadows(ctx, camX, camY, vw, vh, g.time, g.region);

  // ---- ライティング ----
  const darkK = g.ultT > 0 ? Math.min(1, g.ultT / 0.5) * (g.ultT < 0.95 ? 1 : Math.max(0, 1 - (g.ultT - 0.95) / 0.8)) : 0;
  const amb = g.ambient.map((v) => v * (1 - darkK * 0.6));
  g.lighting.begin(amb);
  g.lighting.add(pl.x - camX, pl.y - 10 - camY, 74, "#ffdca8", pl.state === "dead" ? 0.3 : 0.7);
  g.lighting.add(g.fairy.x - camX, g.fairy.y - camY, 44, "#fff0b8", 0.8);
  // 溶岩の照り返し
  for (let ty = Math.floor(camY / TILE / 3) * 3; ty <= (camY + vh) / TILE + 2; ty += 3)
    for (let tx = Math.floor(camX / TILE / 3) * 3; tx <= (camX + vw) / TILE + 2; tx += 3)
      if (g.world.tile(tx + 1, ty + 1) === T.LAVA) {
        const flick = 0.75 + 0.2 * Math.sin(g.time * 2 + tx * 0.7 + ty);
        lights.push({ x: tx * TILE + 24 - camX, y: ty * TILE + 24 - camY, r: 54, color: "#ff6a20", a: flick, glow: 0.12 });
      }
  for (const f of g.world.waterfalls) {
    if (!f.lava) continue;
    lights.push({ x: f.x * TILE + 8 - camX, y: f.y * TILE + 40 - camY, r: 50, color: "#ff6a20", a: 0.8, glow: 0.2 });
  }
  for (const pr of g.projectiles) {
    const color = { star: "#ffe070", fire: "#ff8030", ice: "#70d0ff", spore: "#ff70a0", void: "#c040ff", leaf: "#80ff70" }[pr.kind];
    lights.push({ x: pr.x - camX, y: pr.y - camY, r: pr.kind === "star" ? 34 : 18, color, a: 0.55, glow: pr.kind === "star" ? 0.3 : 0.14 });
  }
  for (const h of g.hazards) {
    if (h.t < h.warn) continue;
    if (h.style === "flame") lights.push({ x: h.x - camX, y: h.y - camY, r: h.r * 1.4, color: "#ff8030", a: 1, glow: 0.3 });
    else if (h.style === "fire" || h.style === "meteor") lights.push({ x: h.x - camX, y: h.y - camY, r: 70, color: "#ff8030", a: 1, glow: 0.35 });
    else if (h.style === "ice" || h.style === "starfall") lights.push({ x: h.x - camX, y: h.y - camY, r: 44, color: "#80d8ff", a: 0.9, glow: 0.3 });
  }
  if (g.gateOpen > 0 && tree) lights.push({ x: tree.x - camX, y: tree.y - 30 - camY, r: 60 + g.gateOpen * 260, color: "#fff4d0", a: 1, glow: g.gateOpen * 0.8 });
  for (const l of lights) g.lighting.add(l.x, l.y, l.r, l.color, l.a);
  g.lighting.apply(ctx);
  for (const l of lights) if (l.glow) g.lighting.glow(ctx, l.x, l.y, l.r * 0.55, l.color, l.glow);

  // ---- 発光体(ライティング後) ----
  for (const h of g.hazards) drawHazardActive(ctx, h, camX, camY, g.time);
  for (const pr of g.projectiles) drawProjectile(ctx, pr, camX, camY);
  if (darkK > 0 && g.ultT < 0.95) {
    ctx.fillStyle = `rgba(12,0,36,${darkK * 0.35})`;
    ctx.fillRect(0, 0, vw, vh);
  }
  g.particles.draw(ctx, camX, camY, vw, vh);
  drawUltimate(g, camX, camY);
  if (tree && over) drawLightRain(g, camX, camY);
  if (g.region === "village" || g.region === "tree" || g.region === "forest") drawBirds(g, camX);
  g.weather.drawAtmosphere(ctx, g.region, g.time, vw, vh, camX);

  if (g.region === "fire") g.weather.heatHaze(ctx, g.canvas, g.time);
  if (settings.bloom) g.postfx.bloom(ctx, g.canvas, g.region === "ice" ? 0.16 : g.region === "void" ? 0.38 : 0.28);
  if (settings.tilt) g.postfx.tiltShift(ctx, g.canvas);

  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = REGIONS[g.region].grade;
  ctx.fillRect(0, 0, vw, vh);
  ctx.globalCompositeOperation = "source-over";
  g.postfx.drawVignette(ctx);

  // ---- 画面上の表示 ----
  for (const f of g.texts) drawFloat(ctx, f, camX, camY);
  drawGuides(g, camX, camY);
  if (g.flash.a > 0) {
    ctx.globalAlpha = Math.min(1, g.flash.a);
    ctx.fillStyle = g.flash.color;
    ctx.fillRect(0, 0, vw, vh);
    ctx.globalAlpha = 1;
  }
  if (pl.hp > 0 && pl.hp < pl.maxHp * 0.25) {
    const a = 0.18 + 0.12 * Math.sin(g.time * 6);
    ctx.strokeStyle = `rgba(255,30,60,${a})`;
    ctx.lineWidth = 16;
    ctx.strokeRect(0, 0, vw, vh);
  }
}

function addPropLight(g: Game, p: Prop, l: Light, camX: number, camY: number, lights: L[]) {
  const x = p.x - camX, y = p.y - camY + (l.dy ?? 0);
  if (x < -l.r || y < -l.r || x > g.vw + l.r || y > g.vh + l.r) return;
  const f = l.flicker ? 1 + Math.sin(g.time * 11 + p.x) * l.flicker * 0.5 + Math.sin(g.time * 23 + p.y) * l.flicker * 0.3 : 1;
  const pulse = p.t.startsWith("crystal") ? 0.85 + 0.15 * Math.sin(g.time * 1.8 + p.x) : 1;
  lights.push({ x, y, r: l.r * f, color: l.color, a: 0.95 * pulse, glow: l.glow ? l.glow * pulse : undefined });
}

function exclaim(ctx: CanvasRenderingContext2D, x: number, y: number) {
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = "#1a0a20";
  ctx.fillRect(x - 3, y - 10, 6, 13);
  ctx.fillStyle = "#ffe040";
  ctx.fillRect(x - 2, y - 9, 4, 7);
  ctx.fillRect(x - 2, y - 1, 4, 3);
}

function drawProp(g: Game, p: Prop, camX: number, camY: number) {
  const ctx = g.ctx;
  const set = g.art.props[p.t];
  const s = set[p.v % set.length];
  const x = Math.round(p.x - camX - s.ax), y = Math.round(p.y - camY - s.ay);
  const c = s.c;
  const pl = g.player;
  const isTree = p.t === "oak" || p.t === "forestOak" || p.t === "pine" || p.t === "snowpine" || p.t === "giant" || p.t === "dead" || p.t === "bush";
  const behind = (isTree || p.t === "house" || p.t === "mushroom" || p.t === "windmill" || p.t === "statue" || p.t === "crystalH" || p.t === "fountain" || p.t === "sword" || p.t === "titan" || p.t === "head") &&
    pl.y < p.y - 4 && pl.y > p.y - s.ay + 8 && Math.abs(pl.x - p.x) < c.width / 2 - 4;
  if (behind) ctx.globalAlpha = 0.45;
  if (p.t !== "cathedral" && p.t !== "house" && p.t !== "fountain" && p.t !== "tuft" && p.t !== "flower" && p.solid && p.t !== "shrine") shadow(ctx, p.x - camX, p.y - camY - 1, Math.min(c.width * 0.42, 40), Math.min(c.width * 0.13, 10), 0.26);
  if (p.t === "tuft" || p.t === "flower") {
    let off = Math.round(Math.sin(g.time * 2 + (p.sway ?? 0) + p.x * 0.03) * 0.8);
    if (Math.abs(pl.x - p.x) < 7 && Math.abs(pl.y - p.y) < 6) off = pl.x < p.x ? 2 : -2;
    const split = Math.floor(c.height * 0.55);
    ctx.drawImage(c, 0, 0, c.width, split, x + off, y, c.width, split);
    ctx.drawImage(c, 0, split, c.width, c.height - split, x, y + split, c.width, c.height - split);
  } else if (isTree && p.sway !== undefined) {
    const off = Math.round(Math.sin(g.time * 1.3 + p.sway) * 0.75);
    const split = Math.floor(c.height * 0.62);
    ctx.drawImage(c, 0, 0, c.width, split, x + off, y, c.width, split);
    ctx.drawImage(c, 0, split, c.width, c.height - split, x, y + split, c.width, c.height - split);
  } else ctx.drawImage(c, x, y);
  ctx.globalAlpha = 1;

  const px = p.x - camX, py = p.y - camY;
  // 主人公が浮遊水晶の裏にいるときは透かす
  const occluding = (p.t === "fountain" || p.t === "shrine") && Math.abs(pl.x - p.x) < 14 && pl.y < p.y - 3 && pl.y > p.y - 72;
  switch (p.t) {
    case "windmill": {
      const hx = px, hy = py - 62;
      for (let k = 0; k < 4; k++) {
        const a = g.time * 0.9 + (k * TAU) / 4;
        const ca = Math.cos(a), sa = Math.sin(a);
        ctx.fillStyle = "#e8dcc0";
        ctx.beginPath();
        ctx.moveTo(hx + ca * 12, hy + sa * 12);
        ctx.lineTo(hx + ca * 46, hy + sa * 46);
        ctx.lineTo(hx + ca * 46 - sa * 11, hy + sa * 46 + ca * 11);
        ctx.lineTo(hx + ca * 14 - sa * 9, hy + sa * 14 + ca * 9);
        ctx.fill();
        pline(ctx, hx, hy, hx + ca * 48, hy + sa * 48, "#4a2c14", 2);
        for (let d = 18; d < 46; d += 9) pline(ctx, hx + ca * d, hy + sa * d, hx + ca * d - sa * 11, hy + sa * d + ca * 11, "#8a6a48");
      }
      ctx.fillStyle = "#3a2014";
      ctx.fillRect(hx - 3, hy - 3, 6, 6);
      ctx.fillStyle = "#f2c14e";
      ctx.fillRect(hx - 1, hy - 1, 2, 2);
      break;
    }
    case "fountain": {
      const hx = px, hy = py - 32;
      for (let i = 0; i < 26; i++) {
        const side = i % 2 ? 1 : -1;
        const k = (g.time * 1.1 + i / 26) % 1;
        const xx = hx + side * (4 + k * (14 + (i % 3) * 5));
        const yy = hy - Math.sin(k * Math.PI) * (12 + (i % 3) * 4) + k * 18;
        ctx.fillStyle = k < 0.5 ? "#e8fbff" : "#8ad8ff";
        ctx.fillRect(Math.round(xx), Math.round(yy), 1, 2);
      }
      ctx.globalAlpha = occluding ? 0.4 : 1;
      crystalGem(ctx, hx, py - 54 + Math.sin(g.time * 2) * 3, 7, "#6ae8ff", "#e8ffff", "#1a5aa0");
      ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const a = g.time * 1.5 + (i * TAU) / 6;
        ctx.fillStyle = "#c8fcff";
        ctx.fillRect(Math.round(hx + Math.cos(a) * 13), Math.round(py - 54 + Math.sin(a) * 4), 1, 1);
      }
      break;
    }
    case "shrine": {
      const sh = g.world.shrines.find((s2) => Math.abs(s2.x - p.x) < 2);
      const on = !!sh && g.flags.shrines.includes(sh.id);
      const cy = py - 30 + Math.sin(g.time * 2.2 + p.x) * 3;
      ctx.globalAlpha = occluding ? 0.4 : 1;
      crystalGem(ctx, px, cy, 9, on ? "#6ae8ff" : "#4a5a8a", on ? "#f0ffff" : "#8a9ac0", on ? "#1a6ab0" : "#1c2444");
      ctx.globalAlpha = 1;
      if (on) {
        for (let i = 0; i < 8; i++) {
          const a = g.time * 1.2 + (i * TAU) / 8;
          ctx.fillStyle = i % 2 ? "#ffffff" : "#8af0ff";
          ctx.fillRect(Math.round(px + Math.cos(a) * 16), Math.round(cy + Math.sin(a) * 5 + Math.sin(g.time * 3 + i) * 2), 1, 1);
        }
      }
      break;
    }
    case "brazier": {
      const col = p.light?.color === "#7affb0" ? ["#10804a", "#40e890", "#e0fff0"] : ["#d03808", "#ff9a20", "#fff2a0"];
      for (let l = 0; l < 3; l++) {
        ctx.fillStyle = col[l];
        const w = 7 - l * 2;
        const h = 13 - l * 3 + Math.sin(g.time * (13 + l * 4) + p.x) * 2.5;
        ctx.beginPath();
        ctx.moveTo(px - w, py - 19);
        ctx.quadraticCurveTo(px - w * 0.4, py - 19 - h * 0.6, px + Math.sin(g.time * 9 + p.y + l) * 2.5, py - 20 - h);
        ctx.quadraticCurveTo(px + w * 0.6, py - 19 - h * 0.5, px + w, py - 19);
        ctx.fill();
      }
      break;
    }
    case "lantern":
      ctx.fillStyle = Math.sin(g.time * 7 + p.x) > 0 ? "#fffbe0" : "#ffe8a0";
      ctx.fillRect(Math.round(px - 1), Math.round(py - 27), 2, 4);
      break;
    case "lore":
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(g.time * 3);
      ctx.fillStyle = "#c0ffff";
      ctx.fillRect(Math.round(px), Math.round(py - 24), 1, 2);
      ctx.globalAlpha = 1;
      break;
    case "thorn":
      if (Math.random() < 0.05) g.particles.add({ x: p.x + rand(-10, 10), y: p.y - rand(4, 30), vy: -12, kind: "smoke", color: "#7a2aa0", size: 3, life: 0.9 });
      break;
    case "icewall":
      if (Math.random() < 0.03) g.particles.add({ x: p.x + rand(-10, 10), y: p.y - rand(4, 36), vy: -5, kind: "star", color: "#e0f8ff", size: 2, life: 0.6 });
      break;
  }
}

function crystalGem(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, mid: string, hi: string, dark: string) {
  x = Math.round(x);
  y = Math.round(y);
  const d = (rr: number, c: string) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x, y - rr * 1.5);
    ctx.lineTo(x + rr * 0.8, y);
    ctx.lineTo(x, y + rr * 1.3);
    ctx.lineTo(x - rr * 0.8, y);
    ctx.fill();
  };
  d(r + 1, dark);
  d(r - 0.5, mid);
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.3);
  ctx.lineTo(x - r * 0.6, y);
  ctx.lineTo(x, y);
  ctx.fill();
}

function drawTrunk(g: Game, camX: number, camY: number) {
  const ctx = g.ctx;
  const t = g.treePos;
  const s = g.art.tree.trunk;
  const x = Math.round(t.x - camX - s.ax), y = Math.round(t.y - camY - s.ay);
  shadow(ctx, t.x - camX, t.y - camY - 8, 150, 22, 0.3);
  ctx.drawImage(s.c, x, y);
  const cores = g.flags.cores;
  const gems: [boolean, number, number, string, string][] = [
    [cores.forest, -34, -138, "#5aff90", "#1a8a50"],
    [cores.fire, 34, -138, "#ff8a40", "#a0300a"],
    [cores.ice, 0, -158, "#70e0ff", "#1a5aa0"],
  ];
  for (const [on, ox, oy, mid, dk] of gems) {
    if (!on) continue;
    crystalGem(ctx, t.x - camX + ox, t.y - camY + oy + Math.sin(g.time * 2 + ox) * 2, 6, mid, "#ffffff", dk);
  }
  if (g.flags.cores.forest && g.flags.cores.fire && g.flags.cores.ice) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(g.time * 3) + g.gateOpen;
    ctx.fillStyle = "#ffe8a0";
    ctx.fillRect(t.x - camX - 1, t.y - camY - 70, 2, 66);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  if (g.gateOpen > 0) {
    const w = g.gateOpen * 40;
    ctx.fillStyle = "#fff8e0";
    ctx.fillRect(Math.round(t.x - camX - w / 2), Math.round(t.y - camY - 62), Math.round(w), 58);
  }
}

function drawCanopy(g: Game, camX: number, camY: number, lights: L[]) {
  const ctx = g.ctx;
  const t = g.treePos;
  const s = g.art.tree.canopy;
  const bx = t.x, by = t.y - 150;
  const x = Math.round(bx - camX - s.ax + Math.sin(g.time * 0.6) * 1.5);
  const y = Math.round(by - camY - s.ay);
  if (x > g.vw || x + s.c.width < 0 || y > g.vh || y + s.c.height < 0) return;
  const p = g.player;
  const dx = (p.x - t.x) / 330, dy = (p.y - 20 - (by - 215)) / 200;
  const d = Math.hypot(dx, dy);
  const under = g.camFocus ? 0 : Math.max(0, Math.min(1, (1.15 - d) / 0.35));
  if (under <= 0.01) {
    ctx.globalAlpha = 0.97;
    ctx.drawImage(s.c, x, y);
    ctx.globalAlpha = 1;
  } else {
    // 主人公の周囲だけ葉を透かす
    if (!hole || hole.width !== g.vw || hole.height !== g.vh) hole = makeCanvas(g.vw, g.vh);
    const h = hole.getContext("2d")!;
    h.imageSmoothingEnabled = false;
    h.globalCompositeOperation = "source-over";
    h.clearRect(0, 0, g.vw, g.vh);
    h.drawImage(s.c, x, y);
    h.globalCompositeOperation = "destination-out";
    const hx = p.x - camX, hy = p.y - camY - 12;
    const R = 112;
    const gr = h.createRadialGradient(hx, hy, 34, hx, hy, R);
    gr.addColorStop(0, `rgba(0,0,0,${0.94 * under})`);
    gr.addColorStop(0.55, `rgba(0,0,0,${0.7 * under})`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    h.fillStyle = gr;
    h.fillRect(hx - R, hy - R, R * 2, R * 2);
    const north = p.y < 53 * TILE ? 0.62 : 0.78;
    ctx.globalAlpha = 0.97 - (0.97 - north) * under;
    ctx.drawImage(hole, 0, 0);
    ctx.globalAlpha = 1;
  }
  const alpha = 1 - under * 0.3;
  // 樹冠の輝き
  for (let i = 0; i < 40; i++) {
    const sx = x + hash2(i, 1, 100) * 680 + 20, sy = y + hash2(i, 2, 100) * 340 + 50;
    const tw = Math.sin(g.time * (1.5 + hash2(i, 3, 100) * 2) + i);
    if (tw < 0.7 || sx < 0 || sy < 0 || sx > g.vw || sy > g.vh) continue;
    ctx.fillStyle = "#fffbe0";
    const r = tw > 0.92 ? 3 : 1;
    ctx.fillRect(Math.round(sx) - r, Math.round(sy), r * 2 + 1, 1);
    ctx.fillRect(Math.round(sx), Math.round(sy) - r, 1, r * 2 + 1);
    lights.push({ x: sx, y: sy, r: 12, color: "#fff0a0", a: 0.45, glow: 0.22 });
  }
  lights.push({ x: bx - camX, y: by - camY - 90, r: 230, color: "#ffe8b0", a: 0.3 * alpha, glow: 0.04 });
  lights.push({ x: bx - camX - 180, y: by - camY - 170, r: 170, color: "#b0ffd8", a: 0.3 * alpha });
  lights.push({ x: bx - camX + 180, y: by - camY - 170, r: 170, color: "#b0ffd8", a: 0.3 * alpha });
  if (Math.random() < 0.3) g.particles.add({ x: t.x + rand(-300, 300), y: by - rand(20, 120), vy: rand(10, 22), vx: rand(-6, 6), kind: Math.random() < 0.5 ? "leaf" : "mote", color: Math.random() < 0.5 ? "#ffe680" : "#90f0c0", life: rand(4, 8), size: 2 });
}

function drawLightRain(g: Game, camX: number, camY: number) {
  const ctx = g.ctx;
  const t = g.treePos;
  if (Math.abs(t.x - camX - g.vw / 2) > g.vw / 2 + 320 || Math.abs(t.y - 200 - camY - g.vh / 2) > g.vh / 2 + 260) return;
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 34; i++) {
    const h = hash2(i, 9, 101);
    const rel = (i / 34) * 2 - 1;
    const x = Math.round(t.x - camX + rel * 290 + (h - 0.5) * 16);
    if (x < -4 || x > g.vw + 4) continue;
    const top = t.y - camY - 205 + Math.abs(rel) * -22 + hash2(i, 8, 101) * 40;
    const len = 26 + h * 60;
    const ph = (g.time * (0.16 + h * 0.2) + h) % 1;
    const y = top + ph * 90;
    const a = Math.sin(ph * Math.PI) * 0.55;
    const col = i % 3 === 0 ? "150,255,230" : "255,236,150";
    const gr = ctx.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(${col},0)`);
    gr.addColorStop(0.7, `rgba(${col},${a})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(x, y, 1, len);
    ctx.fillStyle = `rgba(255,255,230,${a})`;
    ctx.fillRect(x - 1, Math.round(y + len * 0.7), 3, 1);
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawBirds(g: Game, camX: number) {
  const ctx = g.ctx;
  const cycle = 22;
  const k = g.time % cycle;
  if (k > 11) return;
  const n = Math.floor(g.time / cycle);
  const dir = n % 2 ? 1 : -1;
  const bx = dir > 0 ? -40 + k * (g.vw + 80) / 11 : g.vw + 40 - k * (g.vw + 80) / 11;
  const by = g.vh * (0.12 + hash2(n, 1, 110) * 0.3) - k * 3 - ((camX * 0.02) % 3);
  ctx.fillStyle = "rgba(255,250,240,0.85)";
  for (let i = 0; i < 6; i++) {
    const row = Math.ceil(i / 2);
    const side = i % 2 ? 1 : -1;
    const x = Math.round(bx - dir * row * 11), y = Math.round(by + side * row * 6);
    const f = Math.sin(g.time * 9 + i) > 0 ? -1 : 1;
    ctx.fillRect(x, y, 2, 1);
    ctx.fillRect(x - 2, y + f, 2, 1);
    ctx.fillRect(x + 2, y + f, 2, 1);
  }
}

function drawWhaleShadow(g: Game, camX: number, camY: number) {
  const w = g.whale!;
  const img = g.sky.whale[Math.floor(g.time * 3.2) % 6];
  g.ctx.globalAlpha = 0.2;
  g.ctx.drawImage(tint(img, "#000010"), Math.round(w.x - camX + 70), Math.round(w.y - camY + 210), img.width * w.scale, img.height * w.scale * 0.7);
  g.ctx.globalAlpha = 1;
}

function drawWhale(g: Game, camX: number, camY: number, lights: L[]) {
  const w = g.whale!;
  const img = g.sky.whale[Math.floor(g.time * 3.2) % 6];
  const x = Math.round(w.x - camX), y = Math.round(w.y - camY + Math.sin(g.time * 0.9) * 8);
  const W = img.width * w.scale, H = img.height * w.scale;
  if (x > g.vw || x + W < 0 || y > g.vh || y + H < 0) return;
  const px = g.player.x - camX, py = g.player.y - camY;
  const over = !g.camFocus && px > x && px < x + W && py > y && py < y + H;
  g.ctx.globalAlpha = over ? 0.55 : 0.96;
  g.ctx.drawImage(img, x, y, W, H);
  g.ctx.globalAlpha = 1;
  for (let k = 0; k < 6; k++) lights.push({ x: x + W * (0.28 + k * 0.11), y: y + H * 0.48, r: 46, color: "#80f0ff", a: 0.7, glow: 0.14 });
  lights.push({ x: x + W * 0.52, y: y + H * 0.3, r: 34, color: "#ffd870", a: 0.8, glow: 0.3 });
  if (Math.random() < 0.6) g.particles.add({ x: w.x + rand(0, W * 0.5), y: w.y + H * 0.55 + rand(-20, 20), vx: rand(-20, 0), vy: rand(2, 16), kind: Math.random() < 0.3 ? "star" : "px", size: Math.random() < 0.3 ? 2 : 1, color: "#b0f4ff", life: rand(0.8, 1.8) });
}

function drawFairy(g: Game, camX: number, camY: number) {
  const ctx = g.ctx;
  const x = Math.round(g.fairy.x - camX), y = Math.round(g.fairy.y - camY);
  shadow(ctx, g.player.x - camX - g.player.dx * 14, g.player.y - camY + 2, 3, 1.2, 0.18);
  const f = Math.sin(g.time * 28) > 0;
  ctx.fillStyle = "rgba(180,240,255,0.85)";
  if (f) {
    ctx.fillRect(x - 5, y - 4, 3, 3);
    ctx.fillRect(x + 3, y - 4, 3, 3);
    ctx.fillRect(x - 4, y - 1, 2, 2);
    ctx.fillRect(x + 3, y - 1, 2, 2);
  } else {
    ctx.fillRect(x - 6, y - 1, 4, 2);
    ctx.fillRect(x + 3, y - 1, 4, 2);
  }
  ctx.fillStyle = "#ffe890";
  ctx.fillRect(x - 1, y - 3, 3, 3);
  ctx.fillStyle = "#fff8d8";
  ctx.fillRect(x - 1, y, 3, 3);
  ctx.fillStyle = "#4a3a80";
  ctx.fillRect(x - 1, y - 2, 1, 1);
  ctx.fillRect(x + 1, y - 2, 1, 1);
  ctx.fillStyle = "#7ae0c8";
  ctx.fillRect(x, y + 2, 1, 2);
}

function drawArenaBarrier(g: Game, camX: number, camY: number) {
  const b = g.boss;
  if (!b || b.dead || b.id === "nox") return;
  const ctx = g.ctx;
  const col = b.id === "gaion" ? "120,255,150" : b.id === "ignis" ? "255,140,50" : "120,220,255";
  const n = Math.floor((TAU * b.R) / 7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + g.time * 0.15;
    const x = b.cx - camX + Math.cos(a) * b.R, y = b.cy - camY + Math.sin(a) * b.R;
    if (x < -4 || y < -20 || x > g.vw + 4 || y > g.vh + 4) continue;
    const h = 6 + Math.sin(g.time * 5 + i * 0.7) * 4;
    ctx.fillStyle = `rgba(${col},0.35)`;
    ctx.fillRect(Math.round(x), Math.round(y - h), 2, Math.round(h));
    ctx.fillStyle = `rgba(${col},0.95)`;
    ctx.fillRect(Math.round(x), Math.round(y - 1), 2, 2);
  }
}

function drawUltimate(g: Game, camX: number, camY: number) {
  if (g.ultT <= 0) return;
  const ctx = g.ctx;
  const x = Math.round(g.player.x - camX), y = Math.round(g.player.y - camY - 10);
  const t = g.ultT;
  ctx.globalCompositeOperation = "lighter";
  if (t < 0.9) {
    for (let k = 0; k < 3; k++) {
      const r = (1 - ((t * 1.6 + k / 3) % 1)) * 70 + 6;
      ctx.strokeStyle = k % 2 ? "rgba(200,140,255,0.8)" : "rgba(255,230,140,0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y + 8, r, r * 0.45, 0, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = t * 4 + (i / 6) * TAU;
      ctx.fillStyle = "#fff0c0";
      ctx.fillRect(Math.round(x + Math.cos(a) * 22), Math.round(y + Math.sin(a) * 9 - t * 10), 2, 2);
    }
  } else {
    const k = (t - 0.9) / 1.1;
    const w = Math.max(0, 1 - k) * 60 + 2;
    const g1 = ctx.createLinearGradient(x - w, 0, x + w, 0);
    g1.addColorStop(0, "rgba(160,80,255,0)");
    g1.addColorStop(0.35, `rgba(200,140,255,${1 - k})`);
    g1.addColorStop(0.5, `rgba(255,255,240,${1 - k})`);
    g1.addColorStop(0.65, `rgba(255,220,120,${1 - k})`);
    g1.addColorStop(1, "rgba(160,80,255,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(x - w, 0, w * 2, y + 10);
    for (let i = 0; i < 4; i++) {
      const r = (k * 1.4 - i * 0.12) * Math.max(g.vw, g.vh);
      if (r <= 0) continue;
      ctx.strokeStyle = ["#ffffff", "#ffe890", "#c890ff", "#80f0ff"][i];
      ctx.lineWidth = Math.max(1, (1 - k) * 8);
      ctx.beginPath();
      ctx.ellipse(x, y + 8, r, r * 0.6, 0, 0, TAU);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + k;
      ctx.strokeStyle = `rgba(255,240,200,${(1 - k) * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 14, y + Math.sin(a) * 9);
      ctx.lineTo(x + Math.cos(a) * g.vw, y + Math.sin(a) * g.vw * 0.7);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawGuides(g: Game, camX: number, camY: number) {
  const ctx = g.ctx;
  if (g.busy) return;
  if (g.interact) {
    const x = Math.round(g.interact.x - camX), y = Math.round(g.interact.y - camY - 34 + Math.sin(g.time * 6) * 2);
    ctx.fillStyle = "#14082a";
    ctx.fillRect(x - 5, y - 1, 11, 5);
    ctx.fillRect(x - 3, y + 4, 7, 2);
    ctx.fillRect(x - 1, y + 6, 3, 2);
    ctx.fillStyle = "#fff0a0";
    ctx.fillRect(x - 4, y, 9, 3);
    ctx.fillRect(x - 2, y + 3, 5, 2);
    ctx.fillRect(x, y + 5, 1, 2);
  }
  const t = g.questTarget();
  if (!t || (g.boss && g.boss.active)) return;
  const sx = t.x - camX, sy = t.y - camY;
  if (sx > 24 && sy > 40 && sx < g.vw - 24 && sy < g.vh - 40) return;
  const a = Math.atan2(sy - g.vh / 2, sx - g.vw / 2);
  const ex = Math.cos(a), ey = Math.sin(a);
  const k = Math.min((g.vw / 2 - 18) / Math.max(0.001, Math.abs(ex)), (g.vh / 2 - 46) / Math.max(0.001, Math.abs(ey)));
  const pulse = Math.sin(g.time * 5) * 3;
  const x = g.vw / 2 + ex * (k - 4 + pulse), y = g.vh / 2 + ey * (k - 4 + pulse);
  ctx.fillStyle = "#1a0c28";
  ctx.beginPath();
  ctx.moveTo(x + ex * 10, y + ey * 10);
  ctx.lineTo(x - ex * 4 - ey * 8, y - ey * 4 + ex * 8);
  ctx.lineTo(x - ex * 4 + ey * 8, y - ey * 4 - ex * 8);
  ctx.fill();
  ctx.fillStyle = "#ffd850";
  ctx.beginPath();
  ctx.moveTo(x + ex * 7, y + ey * 7);
  ctx.lineTo(x - ex * 2.5 - ey * 5, y - ey * 2.5 + ex * 5);
  ctx.lineTo(x - ex * 2.5 + ey * 5, y - ey * 2.5 - ex * 5);
  ctx.fill();
  void tint;
}
