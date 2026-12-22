// 巨大ボスの行動と描画
import { TAU, clamp, rand, dist, tint, easeOut, easeInOut } from "./core";
import type { Game } from "./game";
import { BossLike, Target, pline, shadow, Enemy } from "./combat";
import { ballSprite, SERPENT_RADII, VOID_RAMP, ICE } from "./art/bosses";
import { audio } from "./audio";
import { BOSS_INFO } from "./data";
import { ramp, hex } from "./core";
import type { Spr } from "./art/props";

export interface BossLight {
  x: number;
  y: number;
  r: number;
  color: string;
  glow: number;
}

const blit = (ctx: CanvasRenderingContext2D, s: Spr, x: number, y: number, flash: boolean) => {
  const px = Math.round(x - s.ax), py = Math.round(y - s.ay);
  ctx.drawImage(s.c, px, py);
  if (flash) {
    ctx.globalAlpha = 0.7;
    ctx.drawImage(tint(s.c, "#ffffff"), px, py);
    ctx.globalAlpha = 1;
  }
};
const ball = (ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number) => ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2));
/** 輪郭が一続きになる管(尾・触手) pts: [x, y, r] */
const tube = (ctx: CanvasRenderingContext2D, pts: number[][], rm: number[], line: number) => {
  for (const [x, y, r] of pts) ball(ctx, ballSprite(r + 1, [line, line], 0), x, y);
  for (let i = pts.length - 1; i >= 0; i--) ball(ctx, ballSprite(pts[i][2], rm, 0), pts[i][0], pts[i][1]);
};

export abstract class Boss implements BossLike {
  hp: number;
  maxHp: number;
  atk: number;
  x: number;
  y: number;
  phase = 1;
  t = 0;
  cd = 1.6;
  attack: string | null = null;
  at = 0;
  step = 0;
  flash = 0;
  dead = false;
  deadT = 0;
  active = false;
  private lastAttack = "";

  constructor(public id: string, public cx: number, public cy: number, public R: number) {
    const info = BOSS_INFO[id];
    this.hp = this.maxHp = info.hp;
    this.atk = info.atk;
    this.x = cx;
    this.y = cy;
  }

  damage(n: number, g: Game, crit: boolean) {
    if (this.dead || !this.active) return;
    const d = Math.max(1, Math.round(n));
    this.hp -= d;
    this.flash = 0.07;
    const c = this.targets()[0];
    g.text((c?.x ?? this.x) + rand(-24, 24), (c?.y ?? this.y) + rand(-16, 8), String(d), crit ? "#ffe040" : "#ffffff", crit);
    audio.sfx(crit ? "crit" : "hit");
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.deadT = 0;
      this.attack = null;
      g.onBossDefeated();
    } else if (this.phase === 1 && this.hp < this.maxHp * 0.5) {
      this.phase = 2;
      this.enrage(g);
    }
  }

  protected enrage(g: Game) {
    audio.sfx("roar");
    g.shake(9);
    g.flashScreen(BOSS_INFO[this.id].color, 0.35);
    g.particles.add({ x: this.x, y: this.y - 40, kind: "ring", color: BOSS_INFO[this.id].color, size: 160, life: 0.8 });
    g.toast(`${BOSS_INFO[this.id].name} が本気を出した！`, BOSS_INFO[this.id].color);
  }

  protected choose(list: string[]) {
    let a = list[Math.floor(Math.random() * list.length)];
    if (a === this.lastAttack) a = list[Math.floor(Math.random() * list.length)];
    this.lastAttack = a;
    this.attack = a;
    this.at = 0;
    this.step = 0;
  }
  protected finish(cd: number) {
    this.attack = null;
    this.cd = this.phase === 2 ? cd * 0.65 : cd;
  }
  protected pushOut(g: Game, ox: number, oy: number, r: number) {
    const p = g.player;
    const d = dist(p.x, p.y, ox, oy);
    if (d < r && d > 0.01) {
      const nx = ox + ((p.x - ox) / d) * r, ny = oy + ((p.y - oy) / d) * r;
      if (!g.world.blocked(nx, ny, 5, 6)) {
        p.x = nx;
        p.y = ny;
      }
    }
  }

  update(dt: number, g: Game) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (this.dead) {
      this.deadT += dt;
      if (this.deadT < 2.4 && Math.random() < dt * 14) {
        const tg = this.targets()[0] ?? { x: this.x, y: this.y - 40 };
        const x = tg.x + rand(-60, 60), y = tg.y + rand(-50, 40);
        g.particles.burst(x, y, ["#ffffff", BOSS_INFO[this.id].color, "#fff0a0"], 18, 120, { size: 2 });
        g.particles.add({ x, y, kind: "ring", color: BOSS_INFO[this.id].color, size: rand(14, 30), life: 0.35 });
        if (Math.random() < 0.4) audio.sfx("explode");
        g.shake(3);
      }
      return;
    }
    if (!this.active) return;
    this.cd -= dt;
    if (this.attack) this.at += dt;
    this.think(dt, g);
  }

  protected deathAlpha() {
    return this.dead ? clamp(1 - (this.deadT - 1.4) / 1.2, 0, 1) : 1;
  }
  protected jitter() {
    return this.dead ? rand(-2, 2) : 0;
  }

  abstract think(dt: number, g: Game): void;
  abstract draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: Game): void;
  abstract targets(): Target[];
  abstract lights(): BossLight[];
  abstract focus(): { x: number; y: number };
  /** カメラに収めたい上下の範囲 */
  abstract frame(): { top: number; bottom: number };
}

// ====================== 翠巨神 ガイオン ======================
interface Fist {
  side: number;
  x: number;
  y: number;
  z: number;
  state: "rest" | "raise" | "hover" | "slam" | "ground" | "return";
  t: number;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
}

export class Golem extends Boss {
  fists: Fist[];
  constructor(cx: number, cy: number, R: number) {
    super("gaion", cx, cy, R);
    this.x = cx - 10;
    this.y = cy - 10;
    this.fists = [-1, 1].map((side) => ({ side, x: this.x + side * 70, y: this.y - 6, z: 26, state: "rest", t: 0, tx: 0, ty: 0, sx: 0, sy: 0 }));
  }

  private rest(f: Fist) {
    return { x: this.x + f.side * 70, y: this.y - 8, z: 28 + Math.sin(this.t * 2 + f.side) * 5 };
  }

  private slamWith(f: Fist) {
    if (f.state !== "rest") return;
    f.state = "raise";
    f.t = 0;
    f.sx = f.x;
    f.sy = f.y;
  }

  think(dt: number, g: Game) {
    const p = g.player;
    const slamming = this.fists.some((f) => f.state !== "rest");
    if (!this.attack && !slamming) {
      const tx = p.x, ty = p.y - 46;
      const d = dist(this.x, this.y, tx, ty);
      if (d > 30) {
        this.x += ((tx - this.x) / d) * (this.phase === 2 ? 22 : 14) * dt;
        this.y += ((ty - this.y) / d) * (this.phase === 2 ? 22 : 14) * dt;
      }
    }
    const dc = dist(this.x, this.y, this.cx, this.cy);
    if (dc > this.R - 80) {
      this.x = this.cx + ((this.x - this.cx) / dc) * (this.R - 80);
      this.y = this.cy + ((this.y - this.cy) / dc) * (this.R - 80);
    }
    this.pushOut(g, this.x, this.y - 16, 40);

    if (!this.attack && this.cd <= 0) this.choose(this.phase === 2 ? ["slam", "slam", "roots", "leaves", "summon"] : ["slam", "slam", "roots", "leaves"]);
    if (this.attack === "slam") {
      if (this.step === 0) {
        this.step = 1;
        const f = this.fists[p.x < this.x ? 0 : 1];
        this.slamWith(f);
      } else if (this.phase === 2 && this.step === 1 && this.at > 0.75) {
        this.step = 2;
        this.slamWith(this.fists[p.x < this.x ? 1 : 0]);
      } else if (this.at > 1.4 && !this.fists.some((f) => f.state !== "rest")) this.finish(1.3);
    } else if (this.attack === "roots") {
      if (this.step === 0) {
        this.step = 1;
        audio.sfx("roar");
        const base = Math.atan2(p.y - (this.y - 10), p.x - this.x);
        const lines = this.phase === 2 ? [-0.45, 0, 0.45] : [0];
        for (const off of lines) {
          const a = base + off;
          for (let i = 1; i <= 10; i++) {
            const hx = this.x + Math.cos(a) * (i * 21 + 24), hy = this.y - 10 + Math.sin(a) * (i * 21 + 24);
            g.hazards.push({ kind: "circle", x: hx, y: hy, r: 12, warn: 0.6 + i * 0.07, active: 0.3, t: 0, dmg: this.atk, hit: false, style: "root", owner: "enemy" });
          }
        }
      } else if (this.at > 1.7) this.finish(1.6);
    } else if (this.attack === "leaves") {
      const waves = this.phase === 2 ? 4 : 3;
      if (this.at > 0.5 + this.step * 0.38 && this.step < waves) {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU + this.step * 0.2;
          g.shoot({ x: this.x + Math.cos(a) * 30, y: this.y - 50 + Math.sin(a) * 20, vx: Math.cos(a) * 78, vy: Math.sin(a) * 78, r: 4, dmg: this.atk * 0.75, from: "enemy", kind: "leaf", life: 3.2 });
        }
        audio.sfx("shoot");
        this.step++;
      }
      if (this.at > 2.2) this.finish(1.5);
    } else if (this.attack === "summon") {
      if (this.step === 0 && this.at > 0.4) {
        this.step = 1;
        audio.sfx("shrine");
        for (const s of [-1, 1]) {
          const e = new Enemy("mossSlime", this.cx + s * 90, this.cy + 50);
          e.summoned = true;
          e.state = "chase";
          g.enemies.push(e);
          g.particles.burst(e.x, e.y - 8, ["#8ae060", "#ffffff"], 30, 90, { kind: "leaf" });
        }
      }
      if (this.at > 1.2) this.finish(1.4);
    }

    for (const f of this.fists) {
      f.t += dt;
      const r = this.rest(f);
      switch (f.state) {
        case "rest":
          f.x += (r.x - f.x) * Math.min(1, dt * 8);
          f.y += (r.y - f.y) * Math.min(1, dt * 8);
          f.z += (r.z - f.z) * Math.min(1, dt * 8);
          break;
        case "raise": {
          const k = easeInOut(f.t / 0.5);
          f.x = f.sx + (p.x - f.sx) * k;
          f.y = f.sy + (p.y - f.sy) * k;
          f.z = 28 + 70 * k;
          if (f.t > 0.5) {
            f.state = "hover";
            f.t = 0;
            f.tx = p.x;
            f.ty = p.y;
            g.hazards.push({ kind: "circle", x: f.tx, y: f.ty, r: 34, warn: 0.55, active: 0.18, t: 0, dmg: this.atk * 1.35, hit: false, style: "slam", owner: "enemy" });
            audio.sfx("warn");
          }
          break;
        }
        case "hover":
          f.x += (f.tx - f.x) * Math.min(1, dt * 12);
          f.y += (f.ty - f.y) * Math.min(1, dt * 12);
          f.z = 98 + Math.sin(f.t * 40) * 1.5;
          if (f.t > 0.46) {
            f.state = "slam";
            f.t = 0;
          }
          break;
        case "slam":
          f.z = Math.max(8, 98 - easeOut(f.t / 0.1) * 92);
          if (f.t > 0.1) {
            f.state = "ground";
            f.t = 0;
          }
          break;
        case "ground":
          f.z = 8;
          if (f.t > (this.phase === 2 ? 0.7 : 1.0)) {
            f.state = "return";
            f.t = 0;
            f.sx = f.x;
            f.sy = f.y;
          }
          break;
        case "return": {
          const k = easeInOut(f.t / 0.55);
          f.x = f.sx + (r.x - f.sx) * k;
          f.y = f.sy + (r.y - f.sy) * k;
          f.z = 8 + (r.z - 8) * k + Math.sin(k * Math.PI) * 24;
          if (f.t > 0.55) f.state = "rest";
          break;
        }
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: Game) {
    const art = g.art.golem;
    const sx = this.x - camX + this.jitter(), sy = this.y - camY;
    const alpha = this.deathAlpha();
    const bob = Math.sin(this.t * 1.8) * 2 + (this.attack === "roots" && this.at < 0.6 ? Math.sin(this.at * 40) * 2 : 0);
    const flash = this.flash > 0;
    shadow(ctx, sx, sy + 4, 62, 20, 0.4 * alpha);
    ctx.globalAlpha = alpha;
    blit(ctx, art.leg, sx - 30, sy + 4, flash);
    blit(ctx, art.leg, sx + 30, sy + 4, flash);
    const raise = this.attack === "leaves" || this.attack === "summon" ? Math.min(1, this.at * 3) * 6 : 0;
    blit(ctx, art.antlers, sx, sy - 112 + bob * 1.4 - raise, flash);
    blit(ctx, art.torso, sx, sy - 22 + bob - raise * 0.5, flash);
    // 星核の光
    const coreY = sy - 68 + bob - raise * 0.5;
    const pulse = 0.5 + 0.5 * Math.sin(this.t * (this.phase === 2 ? 9 : 4));
    ctx.fillStyle = this.phase === 2 ? "#ff8a40" : "#40ff90";
    ctx.beginPath();
    ctx.moveTo(sx, coreY - 9 - pulse * 2);
    ctx.lineTo(sx + 7 + pulse, coreY);
    ctx.lineTo(sx, coreY + 9 + pulse * 2);
    ctx.lineTo(sx - 7 - pulse, coreY);
    ctx.fill();
    ctx.fillStyle = "#e8fff0";
    ctx.fillRect(Math.round(sx - 2), Math.round(coreY - 5), 3, 8);
    blit(ctx, art.head, sx, sy - 98 + bob * 1.6 - raise, flash);
    if (this.phase === 2) {
      ctx.fillStyle = "#ffb040";
      ctx.fillRect(Math.round(sx - 12), Math.round(sy - 106 + bob * 1.6 - raise), 5, 2);
      ctx.fillRect(Math.round(sx + 8), Math.round(sy - 106 + bob * 1.6 - raise), 5, 2);
    }
    for (const f of this.fists) {
      const fx = f.x - camX + this.jitter(), fy = f.y - camY;
      if (f.state !== "rest") shadow(ctx, fx, fy + 2, 24 - f.z * 0.08, 9 - f.z * 0.03, 0.4 * alpha);
      ctx.globalAlpha = alpha;
      blit(ctx, art.fist[f.side < 0 ? 0 : 1], fx, fy - f.z - 8, flash);
    }
    ctx.globalAlpha = 1;
  }

  targets(): Target[] {
    const list: Target[] = [
      { x: this.x, y: this.y - 48, r: 40, mult: 1, owner: this },
      { x: this.x, y: this.y - 100, r: 22, mult: 1.2, owner: this },
    ];
    for (const f of this.fists) if (f.state === "ground") list.push({ x: f.x, y: f.y - 16, r: 22, mult: 1.3, owner: this });
    return list;
  }
  lights(): BossLight[] {
    return [{ x: this.x, y: this.y - 68, r: 90, color: this.phase === 2 ? "#ff9040" : "#60ff90", glow: 0.55 * this.deathAlpha() }];
  }
  focus() {
    return { x: this.x, y: this.y - 80 };
  }
  frame() {
    return { top: this.y - 180, bottom: this.y + 8 };
  }
}

// ====================== 焔竜王 イグニス ======================
export class Dragon extends Boss {
  private tx: number;
  private ty: number;
  private moveT = 0;
  private dive = { x0: 0, y0: 0, a: 0, len: 0 };
  private headX = 0;
  private headY = 0;
  private hover = 12;
  private mouth = false;

  constructor(cx: number, cy: number, R: number) {
    super("ignis", cx, cy, R);
    this.y = cy - 40;
    this.tx = this.x;
    this.ty = this.y;
  }

  private headPos() {
    return { x: this.x + this.headX, y: this.y - 82 - this.hover + this.headY };
  }

  think(dt: number, g: Game) {
    const p = g.player;
    this.hover = 12 + Math.sin(this.t * 3.4) * 4;
    this.headX += (clamp((p.x - this.x) * 0.18, -26, 26) - this.headX) * dt * 4;
    this.headY += ((this.mouth ? 10 : Math.sin(this.t * 2) * 3) - this.headY) * dt * 5;
    if (!this.attack) {
      this.moveT -= dt;
      if (this.moveT <= 0) {
        this.moveT = rand(1.8, 3);
        this.tx = this.cx + rand(-this.R * 0.45, this.R * 0.45);
        this.ty = this.cy + rand(-this.R * 0.4, this.R * 0.15);
      }
      this.x += (this.tx - this.x) * dt * 1.2;
      this.y += (this.ty - this.y) * dt * 1.2;
      if (this.cd <= 0) this.choose(this.phase === 2 ? ["breath", "meteor", "dive", "spiral"] : ["breath", "meteor", "dive"]);
    }
    if (this.attack === "breath") {
      this.mouth = this.at > 0.2;
      const h = this.headPos();
      if (this.at < 0.7) {
        if (Math.random() < dt * 30) {
          const a = rand(0, TAU);
          g.particles.add({ x: h.x + Math.cos(a) * 30, y: h.y + 28 + Math.sin(a) * 30, vx: -Math.cos(a) * 90, vy: -Math.sin(a) * 90, color: "#ffb030", life: 0.3 });
        }
        if (this.step === 0) {
          this.step = 1;
          audio.sfx("charge");
        }
      } else if (this.at < 2.2) {
        const k = Math.floor((this.at - 0.7) / 0.065);
        if (k >= this.step - 1) {
          this.step = k + 2;
          const base = Math.atan2(p.y - 8 - (h.y + 24), p.x - h.x);
          const a = base + Math.sin((this.at - 0.7) * 4.4) * (this.phase === 2 ? 0.75 : 0.55);
          g.shoot({ x: h.x, y: h.y + 26, vx: Math.cos(a) * 145, vy: Math.sin(a) * 145, r: 5, dmg: this.atk * 0.8, from: "enemy", kind: "fire", life: 1.8 });
          if (k % 4 === 0) audio.sfx("shoot");
        }
      } else {
        this.mouth = false;
        this.finish(1.6);
      }
    } else if (this.attack === "meteor") {
      if (this.step === 0) {
        this.step = 1;
        audio.sfx("roar");
        g.shake(5);
        const n = this.phase === 2 ? 14 : 9;
        for (let i = 0; i < n; i++) {
          let mx = this.cx + rand(-this.R * 0.8, this.R * 0.8), my = this.cy + rand(-this.R * 0.7, this.R * 0.8);
          if (i % 4 === 0) {
            mx = p.x;
            my = p.y;
          }
          g.hazards.push({ kind: "circle", x: mx, y: my, r: 24, warn: 1.0 + i * 0.16, active: 0.25, t: 0, dmg: this.atk * 1.2, hit: false, style: "meteor", owner: "enemy" });
        }
      }
      this.mouth = this.at < 0.9;
      if (this.at > 2.4) this.finish(1.2);
    } else if (this.attack === "dive") {
      if (this.step === 0) {
        this.step = 1;
        const a = Math.atan2(p.y - this.y, p.x - this.x);
        const len = Math.min(this.R * 1.6, dist(this.x, this.y, p.x, p.y) + 80);
        this.dive = { x0: this.x, y0: this.y, a, len };
        g.hazards.push({ kind: "line", x: this.x, y: this.y - 6, r: 24, warn: 0.85, active: 0.1, t: 0, dmg: this.atk, hit: false, style: "slash", owner: "enemy", angle: a, len });
        audio.sfx("roar");
      }
      if (this.at > 0.85 && this.at < 1.45) {
        const k = easeInOut((this.at - 0.85) / 0.55);
        const nx = this.dive.x0 + Math.cos(this.dive.a) * this.dive.len * k;
        const ny = this.dive.y0 + Math.sin(this.dive.a) * this.dive.len * k;
        const d = dist(nx, ny, this.cx, this.cy);
        this.x = d > this.R ? this.cx + ((nx - this.cx) / d) * this.R : nx;
        this.y = d > this.R ? this.cy + ((ny - this.cy) / d) * this.R : ny;
        if (dist(this.x, this.y - 10, p.x, p.y - 6) < 30) p.hurt(this.atk * 1.3, this.x, this.y, g);
        const kk = Math.floor((this.at - 0.85) / 0.07);
        if (kk >= this.step - 1) {
          this.step = kk + 2;
          g.hazards.push({ kind: "circle", x: this.x, y: this.y, r: 16, warn: 0.35, active: 0.3, t: 0, dmg: this.atk * 0.8, hit: false, style: "fire", owner: "enemy" });
        }
      }
      if (this.at > 1.7) this.finish(1.4);
    } else if (this.attack === "spiral") {
      this.mouth = true;
      this.x += (this.cx - this.x) * dt * 3;
      this.y += (this.cy - 20 - this.y) * dt * 3;
      const k = Math.floor((this.at - 0.6) / 0.11);
      if (this.at > 0.6 && k >= this.step) {
        this.step = k + 1;
        for (let j = 0; j < 4; j++) {
          const a = k * 0.23 + (j * TAU) / 4;
          g.shoot({ x: this.x, y: this.y - 50, vx: Math.cos(a) * 92, vy: Math.sin(a) * 92, r: 4, dmg: this.atk * 0.7, from: "enemy", kind: "fire", life: 3.2 });
        }
        if (k % 3 === 0) audio.sfx("shoot");
      }
      if (this.at > 3) {
        this.mouth = false;
        this.finish(1.8);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: Game) {
    const art = g.art.dragon;
    const sx = this.x - camX + this.jitter(), sy = this.y - camY;
    const h = this.hover;
    const flash = this.flash > 0;
    const alpha = this.deathAlpha();
    shadow(ctx, sx, sy + 2, 56, 17, 0.36 * alpha);
    ctx.globalAlpha = alpha;
    const speed = this.attack === "dive" ? 18 : this.phase === 2 ? 13 : 10;
    const wf = Math.floor(this.t * speed) % 8;
    blit(ctx, art.wingL[wf], sx - 18, sy - 56 - h, flash);
    blit(ctx, art.wingR[wf], sx + 18, sy - 56 - h, flash);
    // 尾
    const red = ramp("#3a0608", "#6a0c10", "#981a16", "#c83220", "#ee582a", "#ff8c40");
    const line = hex("#200404");
    let tx = sx + 10, ty = sy - 18 - h;
    const pts: number[][] = [];
    for (let i = 0; i < 16; i++) {
      const a = 0.9 - i * 0.12 + Math.sin(this.t * 3 - i * 0.45) * 0.35;
      tx += Math.cos(a) * 6.5;
      ty += Math.sin(a) * 5;
      pts.push([tx, ty, Math.max(2, 12 - i * 0.65)]);
    }
    tube(ctx, pts, red, line);
    ctx.fillStyle = "#ffb030";
    for (let i = 1; i < pts.length - 2; i += 2) ctx.fillRect(Math.round(pts[i][0]) - 1, Math.round(pts[i][1] - pts[i][2]), 2, 3);
    const tip = pts[pts.length - 1];
    ctx.fillStyle = "#ffb030";
    ctx.beginPath();
    ctx.moveTo(tip[0] + 9, tip[1] - 2);
    ctx.lineTo(tip[0] - 3, tip[1] - 7);
    ctx.lineTo(tip[0] - 1, tip[1] + 5);
    ctx.fill();
    blit(ctx, art.body, sx, sy - 40 - h, flash);
    const hx = sx + this.headX, hy = sy - 82 - h + this.headY;
    for (let i = 0; i < 4; i++) {
      const k = i / 4;
      ball(ctx, ballSprite(13 - i, red, line), sx + this.headX * k * k, sy - 62 - h + (hy - (sy - 62 - h)) * k + 6);
    }
    blit(ctx, art.head[this.mouth ? 1 : 0], hx, hy, flash);
    if (this.mouth && Math.random() < 0.7) {
      g.particles.add({ x: this.x + this.headX + rand(-6, 6), y: this.y - 82 - h + this.headY + 26, vy: rand(10, 40), vx: rand(-30, 30), kind: "ember", color: "#ff8a20", life: 0.4, size: 2 });
    }
    ctx.globalAlpha = 1;
  }

  targets(): Target[] {
    const h = this.headPos();
    return [
      { x: this.x, y: this.y - 40 - this.hover, r: 32, mult: 1, owner: this },
      { x: h.x, y: h.y + 6, r: 22, mult: 1.25, owner: this },
    ];
  }
  lights(): BossLight[] {
    const h = this.headPos();
    const a = this.deathAlpha();
    return [
      { x: this.x, y: this.y - 50, r: 120, color: "#ff7a30", glow: 0.09 * a },
      { x: h.x, y: h.y + 24, r: this.mouth ? 70 : 30, color: "#ffd060", glow: (this.mouth ? 0.8 : 0.3) * a },
    ];
  }
  focus() {
    return { x: this.x, y: this.y - 62 };
  }
  frame() {
    return { top: this.y - 122, bottom: this.y + 10 };
  }
}

// ====================== 氷晶龍 グラキエス ======================
export class Serpent extends Boss {
  private trail: { x: number; y: number }[] = [];
  private vx = 60;
  private vy = 0;
  private orbit = 0;
  private charging = 0;
  private chargeA = 0;
  private readonly N = 17;

  constructor(cx: number, cy: number, R: number) {
    super("glacies", cx, cy, R);
    this.x = cx - 40;
    this.y = cy - 40;
    for (let i = 0; i < 140; i++) this.trail.push({ x: this.x - i * 2 + Math.sin(i * 0.05) * 20, y: this.y - Math.sin(i * 0.04) * 40 });
  }

  private seg(i: number) {
    const idx = Math.min(this.trail.length - 1, Math.round((i + 1) * 6.5 + 2));
    return this.trail[idx];
  }

  private advance(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const last = this.trail[0];
    const d = dist(this.x, this.y, last.x, last.y);
    if (d >= 2) {
      const n = Math.floor(d / 2);
      for (let i = 1; i <= n; i++) this.trail.unshift({ x: last.x + ((this.x - last.x) * i) / n, y: last.y + ((this.y - last.y) * i) / n });
      if (this.trail.length > 160) this.trail.length = 160;
    }
  }

  think(dt: number, g: Game) {
    const p = g.player;
    if (this.charging > 0) {
      this.charging -= dt;
      this.vx = Math.cos(this.chargeA) * 300;
      this.vy = Math.sin(this.chargeA) * 300;
      const d = dist(this.x, this.y, this.cx, this.cy);
      if (d > this.R + 10) this.charging = 0;
    } else if (this.attack === "charge" && this.at < 0.8) {
      this.vx *= 1 - dt * 6;
      this.vy *= 1 - dt * 6;
    } else {
      this.orbit += dt * (this.phase === 2 ? 0.95 : 0.7);
      const tx = this.cx + Math.cos(this.orbit) * this.R * 0.62;
      const ty = this.cy - 10 + Math.sin(this.orbit * 1.9) * this.R * 0.42;
      const sp = this.phase === 2 ? 115 : 85;
      const a = Math.atan2(ty - this.y, tx - this.x);
      this.vx += (Math.cos(a) * sp - this.vx) * dt * 2.4;
      this.vy += (Math.sin(a) * sp - this.vy) * dt * 2.4;
    }
    this.advance(dt);

    if (dist(this.x, this.y - 4, p.x, p.y - 6) < 18) p.hurt(this.atk * (this.charging > 0 ? 1.4 : 0.8), this.x, this.y, g);
    for (let i = 1; i < this.N; i += 2) {
      const s = this.seg(i);
      if (dist(s.x, s.y, p.x, p.y - 4) < 9) p.hurt(this.atk * 0.5, s.x, s.y, g);
    }
    if (this.phase === 2 && this.attack !== "charge") {
      const wx = Math.sin(this.t * 0.5) * 14;
      if (!g.world.blocked(p.x + wx * dt, p.y, 5, 6)) p.x += wx * dt;
      if (Math.random() < dt * 30) g.particles.add({ x: g.cam.x + rand(-40, g.vw), y: g.cam.y + rand(0, g.vh), vx: wx * 12, vy: rand(10, 40), color: "#ffffff", life: 0.8 });
    }

    if (!this.attack && this.cd <= 0) this.choose(["charge", "volley", "ring", "spikes"]);
    if (this.attack === "charge") {
      if (this.step === 0) {
        this.step = 1;
        this.chargeA = Math.atan2(p.y - this.y, p.x - this.x);
        g.hazards.push({ kind: "line", x: this.x, y: this.y - 6, r: 16, warn: 0.8, active: 0.05, t: 0, dmg: 0, hit: true, style: "ice", owner: "enemy", angle: this.chargeA, len: dist(this.x, this.y, p.x, p.y) + 120 });
        audio.sfx("warn");
      }
      if (this.step === 1 && this.at > 0.8) {
        this.step = 2;
        this.charging = 0.8;
        audio.sfx("roar");
      }
      if (this.at > 1.9) this.finish(this.phase === 2 ? 1.0 : 1.4);
    } else if (this.attack === "volley") {
      const k = Math.floor((this.at - 0.4) / 0.1);
      if (this.at > 0.4 && k >= this.step && k < (this.phase === 2 ? 16 : 10)) {
        this.step = k + 1;
        const s = this.seg((k * 2) % this.N);
        const a = Math.atan2(p.y - 8 - (s.y - 18), p.x - s.x) + rand(-0.12, 0.12);
        g.shoot({ x: s.x, y: s.y - 18, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, r: 4, dmg: this.atk * 0.75, from: "enemy", kind: "ice", life: 2.4 });
        audio.sfx("shoot");
      }
      if (this.at > 2.4) this.finish(1.4);
    } else if (this.attack === "ring") {
      const waves = this.phase === 2 ? 3 : 2;
      if (this.at > 0.5 + this.step * 0.55 && this.step < waves) {
        const gap = Math.floor(rand(0, 24));
        for (let i = 0; i < 24; i++) {
          if ((i - gap + 24) % 24 < 4) continue;
          const a = (i / 24) * TAU;
          g.shoot({ x: this.x, y: this.y - 22, vx: Math.cos(a) * 80, vy: Math.sin(a) * 80, r: 4, dmg: this.atk * 0.8, from: "enemy", kind: "ice", life: 3.4 });
        }
        audio.sfx("frost");
        this.step++;
      }
      if (this.at > 2.2) this.finish(1.6);
    } else if (this.attack === "spikes") {
      if (this.step === 0) {
        this.step = 1;
        audio.sfx("charge");
        for (let j = -1; j <= 1; j++)
          for (let i = -2; i <= 2; i++) {
            if ((i + j) % 2 && this.phase === 1) continue;
            g.hazards.push({ kind: "circle", x: p.x + i * 34, y: p.y + j * 30, r: 16, warn: 0.75 + Math.abs(i) * 0.14, active: 0.35, t: 0, dmg: this.atk, hit: false, style: "ice", owner: "enemy" });
          }
      }
      if (this.at > 1.8) this.finish(1.3);
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: Game) {
    const art = g.art.serpent;
    const alpha = this.deathAlpha();
    const flash = this.flash > 0;
    for (let i = this.N - 1; i >= 0; i -= 1) {
      const s = this.seg(i);
      shadow(ctx, s.x - camX, s.y - camY + 2, SERPENT_RADII[Math.min(8, i >> 1)] * 0.9, 4, 0.22 * alpha);
    }
    shadow(ctx, this.x - camX, this.y - camY + 2, 20, 8, 0.34 * alpha);
    ctx.globalAlpha = alpha;
    const drawImg = (img: HTMLCanvasElement, x: number, y: number) => {
      const px = Math.round(x - img.width / 2 + this.jitter()), py = Math.round(y - img.height / 2);
      ctx.drawImage(img, px, py);
      if (flash) {
        ctx.globalAlpha = 0.65 * alpha;
        ctx.drawImage(tint(img, "#ffffff"), px, py);
        ctx.globalAlpha = alpha;
      }
    };
    const tailS = this.seg(this.N);
    const tailP = this.seg(this.N - 1);
    const ta = Math.atan2(tailP.y - tailS.y, tailP.x - tailS.x);
    const tr = ((Math.round((ta / TAU) * 32) % 32) + 32) % 32;
    drawImg(art.tail[tr], tailS.x - camX, tailS.y - camY - 14);
    const order = Array.from({ length: this.N }, (_, i) => i).reverse();
    for (const i of order) {
      const s = this.seg(i);
      const wave = Math.sin(this.t * 4 - i * 0.55) * 4;
      const si = Math.min(SERPENT_RADII.length - 1, i >> 1);
      drawImg(art.segs[si], s.x - camX, s.y - camY - 19 + wave);
    }
    for (const i of order) {
      const s = this.seg(i);
      const wave = Math.sin(this.t * 4 - i * 0.55) * 4;
      const si = Math.min(SERPENT_RADII.length - 1, i >> 1);
      drawImg(art.crest[si], s.x - camX, s.y - camY - 19 + wave - SERPENT_RADII[si] * 0.55);
    }
    const ha = this.charging > 0 ? this.chargeA : Math.atan2(this.vy, this.vx);
    const hr = ((Math.round((ha / TAU) * 32) % 32) + 32) % 32;
    const rear = this.attack === "charge" && this.at < 0.8 ? -this.at * 10 : 0;
    drawImg(art.head[hr], this.x - camX, this.y - camY - 22 + Math.sin(this.t * 4) * 3 + rear);
    ctx.globalAlpha = 1;
    if (Math.random() < 0.4) {
      const s = this.seg(Math.floor(rand(0, this.N)));
      g.particles.add({ x: s.x + rand(-10, 10), y: s.y - 20 + rand(-10, 10), vy: rand(4, 16), color: "#c8f4ff", life: rand(0.4, 0.9), kind: Math.random() < 0.2 ? "star" : "px", size: 1 });
    }
    void ICE;
  }

  targets(): Target[] {
    const list: Target[] = [{ x: this.x, y: this.y - 22, r: 20, mult: 1, owner: this }];
    for (let i = 1; i < this.N - 4; i += 2) {
      const s = this.seg(i);
      list.push({ x: s.x, y: s.y - 18, r: 11, mult: 0.75, owner: this });
    }
    return list;
  }
  lights(): BossLight[] {
    const a = this.deathAlpha();
    const s = this.seg(6);
    return [
      { x: this.x, y: this.y - 22, r: 70, color: "#70e0ff", glow: 0.16 * a },
      { x: s.x, y: s.y - 18, r: 60, color: "#60a0ff", glow: 0.1 * a },
    ];
  }
  focus() {
    return { x: (this.x + this.cx) / 2, y: (this.y + this.cy) / 2 - 20 };
  }
  frame() {
    return { top: this.y - 56, bottom: this.y + 8 };
  }
}

// ====================== 星喰み ノクス ======================
export class Nox extends Boss {
  private look = { x: 0, y: 0.5 };
  private blink = 0;
  private strikes: { x: number; y: number; a: number; len: number; t: number; warn: number }[] = [];
  private hole: { x: number; y: number; t: number } | null = null;
  private summonT = 6;
  dim = 0;

  constructor(cx: number, cy: number, R: number) {
    super("nox", cx, cy, R);
    this.y = cy - 100;
  }

  private get float() {
    return Math.sin(this.t * 1.2) * 6;
  }

  protected enrage(g: Game) {
    super.enrage(g);
    this.attack = null;
    this.cd = 2;
    this.strikes = [];
    this.hole = null;
    g.hazards = [];
    g.projectiles = [];
    g.onNoxPhase2();
  }

  think(dt: number, g: Game) {
    const p = g.player;
    const a = Math.atan2(p.y - (this.y + this.float), p.x - this.x);
    this.look.x += (Math.cos(a) - this.look.x) * dt * 5;
    this.look.y += (Math.sin(a) - this.look.y) * dt * 5;
    this.blink = Math.max(0, this.blink - dt);
    if (Math.random() < dt * 0.2) this.blink = 0.22;
    this.x = this.cx + Math.sin(this.t * 0.37) * (this.phase === 2 ? 60 : 24);
    this.pushOut(g, this.x, this.y + 4, 52);

    if (this.phase === 2) {
      this.summonT -= dt;
      if (this.summonT <= 0 && g.enemies.filter((e) => !e.dead).length < 2) {
        this.summonT = 13;
        for (const s of [-1, 1]) {
          const e = new Enemy("voidling", this.cx + s * 140, this.cy + 20);
          e.summoned = true;
          e.state = "chase";
          g.enemies.push(e);
          g.particles.burst(e.x, e.y - 16, ["#c050ff", "#ff60d0"], 30, 100);
        }
      }
    }

    if (!this.attack && this.cd <= 0)
      this.choose(this.phase === 2 ? ["spiral", "tentacle", "meteor", "hole", "beam", "beam"] : ["spiral", "tentacle", "meteor", "beam"]);

    if (this.attack === "spiral") {
      const k = Math.floor((this.at - 0.6) / (this.phase === 2 ? 0.13 : 0.15));
      if (this.at > 0.6 && k >= this.step && this.at < 3) {
        this.step = k + 1;
        const n = 3;
        for (let j = 0; j < n; j++) {
          const ang = k * 0.21 * (this.phase === 2 && Math.floor(this.at) % 2 ? -1 : 1) + (j * TAU) / n;
          g.shoot({ x: this.x + Math.cos(ang) * 20, y: this.y + this.float + Math.sin(ang) * 14, vx: Math.cos(ang) * 82, vy: Math.sin(ang) * 82, r: 4, dmg: this.atk * 0.65, from: "enemy", kind: "void", life: 4.4 });
        }
        if (k % 4 === 0) audio.sfx("shoot");
      }
      if (this.at > 3.4) this.finish(1.6);
    } else if (this.attack === "tentacle") {
      const n = this.phase === 2 ? 6 : 4;
      if (this.at > this.step * 0.42 && this.step < n) {
        this.step++;
        const ox = this.x + (this.step % 2 ? -60 : 60), oy = this.y + 20;
        const tx = p.x + rand(-6, 6), ty = p.y - 6;
        const ang = Math.atan2(ty - oy, tx - ox);
        const len = dist(ox, oy, tx, ty) + 60;
        g.hazards.push({ kind: "line", x: ox, y: oy, r: 9, warn: 0.75, active: 0.22, t: 0, dmg: this.atk, hit: false, style: "void", owner: "enemy", angle: ang, len });
        this.strikes.push({ x: ox, y: oy, a: ang, len, t: 0, warn: 0.75 });
        audio.sfx("warn");
      }
      if (this.at > n * 0.42 + 1.1) this.finish(1.4);
    } else if (this.attack === "meteor") {
      if (this.step === 0) {
        this.step = 1;
        audio.sfx("roar");
        const n = this.phase === 2 ? 16 : 10;
        for (let i = 0; i < n; i++) {
          let mx = this.cx + rand(-190, 190), my = this.cy + rand(-60, 140);
          if (i % 4 === 0) {
            mx = p.x;
            my = p.y;
          }
          g.hazards.push({ kind: "circle", x: mx, y: my, r: 24, warn: 1.0 + i * 0.14, active: 0.25, t: 0, dmg: this.atk, hit: false, style: "void", owner: "enemy" });
        }
      }
      if (this.at > 2.6) this.finish(1.2);
    } else if (this.attack === "hole") {
      if (this.step === 0) {
        this.step = 1;
        this.hole = { x: this.cx + rand(-80, 80), y: this.cy + rand(10, 80), t: 0 };
        audio.sfx("charge");
        g.hazards.push({ kind: "circle", x: this.hole.x, y: this.hole.y, r: 42, warn: 2.6, active: 0.2, t: 0, dmg: this.atk * 1.4, hit: false, style: "void", owner: "enemy" });
      }
      if (this.hole) {
        const h = this.hole;
        h.t += dt;
        const d = dist(p.x, p.y, h.x, h.y);
        if (d > 4) {
          const pull = 48 * dt;
          const nx = p.x + ((h.x - p.x) / d) * pull, ny = p.y + ((h.y - p.y) / d) * pull;
          if (!g.world.blocked(nx, ny, 5, 6)) {
            p.x = nx;
            p.y = ny;
          }
        }
        for (let i = 0; i < 2; i++) {
          const ang = rand(0, TAU), r = rand(50, 110);
          g.particles.add({ x: h.x + Math.cos(ang) * r, y: h.y + Math.sin(ang) * r * 0.7, vx: -Math.cos(ang + 0.5) * r * 1.6, vy: -Math.sin(ang + 0.5) * r * 1.1, color: i ? "#c060ff" : "#ff70d0", life: 0.55 });
        }
        if (h.t > 2.8) this.hole = null;
      }
      if (this.at > 3.2) this.finish(1.4);
    } else if (this.attack === "beam") {
      if (this.step === 0) {
        this.step = 1;
        const ox = this.x, oy = this.y + this.float;
        const base = Math.atan2(p.y - 6 - oy, p.x - ox);
        const dir = Math.random() < 0.5 ? 1 : -1;
        g.hazards.push({ kind: "beam", x: ox, y: oy, r: 6, warn: 1.0, active: 1.5, t: 0, dmg: this.atk * 1.2, hit: false, style: "beam", owner: "enemy", angle: base - 0.85 * dir, len: 420, spin: (1.7 * dir) / 1.5 });
        audio.sfx("charge");
      }
      if (this.at > 2.8) this.finish(1.4);
    }
    for (const s of this.strikes) s.t += dt;
    this.strikes = this.strikes.filter((s) => s.t < s.warn + 0.5);
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: Game) {
    const art = g.art.nox;
    const fl = this.float;
    const x = this.x - camX + this.jitter(), y = this.y - camY + fl;
    const alpha = this.deathAlpha();
    const flash = this.flash > 0;
    const P2 = this.phase === 2;
    shadow(ctx, x, this.y - camY + 112, 90, 22, 0.35 * alpha);
    ctx.globalAlpha = alpha;

    const ring = (rx: number, ry: number, tilt: number, spin: number, front: boolean) => {
      const N = 64;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      const pt = (a: number) => {
        const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
        return [x + ex * ct - ey * st, y - 4 + ex * st + ey * ct];
      };
      const segs: number[][] = [];
      for (let k = 0; k < N; k++) {
        const a = (k / N) * TAU + this.t * spin;
        if ((Math.sin(a + TAU / N / 2) > 0) !== front) continue;
        const [x0, y0] = pt(a), [x1, y1] = pt(a + TAU / N);
        segs.push([x0, y0, x1, y1, k]);
      }
      for (const [x0, y0, x1, y1] of segs) pline(ctx, x0, y0, x1, y1, "#10041c", 7);
      for (const [x0, y0, x1, y1, k] of segs) {
        pline(ctx, x0, y0, x1, y1, front ? "#4c1a6c" : "#2a0e40", 5);
        pline(ctx, x0, y0 - 2, x1, y1 - 2, P2 ? "#ff5070" : "#e060ff", 1);
        if (k % 4 === 0) {
          const h = k % 8 === 0 ? 17 : 10;
          pline(ctx, x0, y0 - 2, x0, y0 - h, "#1c0a2c", 3);
          ctx.fillStyle = "#ffd0ff";
          ctx.fillRect(Math.round(x0) - 1, Math.round(y0 - h) - 2, 2, 3);
          ctx.fillStyle = P2 ? "#ff3050" : "#c040ff";
          ctx.fillRect(Math.round(x0) - 1, Math.round(y0) - 1, 2, 2);
        }
      }
    };
    const scale = P2 ? 1.18 : 1;
    ring(140 * scale, 34 * scale, -0.12, 0.35, false);
    ring(112 * scale, 46 * scale, 0.42, -0.5, false);

    // 触手
    const tn = P2 ? 11 : 9;
    for (let i = 0; i < tn; i++) {
      const base = -0.25 + (i / (tn - 1)) * (Math.PI + 0.5);
      let tx = x + Math.cos(base) * 52, ty = y + 18 + Math.sin(base) * 34;
      let ang = base;
      const pts: number[][] = [];
      const len = (i % 2 ? 26 : 33) + (P2 ? 5 : 0);
      for (let k = 0; k < len; k++) {
        ang += Math.sin(this.t * (P2 ? 3 : 2) + k * 0.25 + i * 1.7) * 0.12 + (Math.cos(base) > 0 ? -0.007 : 0.007);
        tx += Math.cos(ang) * 3.6;
        ty += Math.sin(ang) * 3;
        pts.push([tx, ty, Math.max(1, 10 - (k * 9) / len)]);
      }
      tube(ctx, pts, VOID_RAMP, hex(P2 ? "#c0185a" : "#8a2ab0"));
      for (let k = 3; k < pts.length - 4; k += 4) {
        ctx.fillStyle = P2 ? "#ff6080" : "#ff80e8";
        ctx.fillRect(Math.round(pts[k][0]), Math.round(pts[k][1] + pts[k][2] * 0.4), 2, 1);
      }
    }
    blit(ctx, art.mass, x, y, flash);
    blit(ctx, art.eye, x, y - 4, flash);
    // 虹彩と瞳
    const lx = x + this.look.x * 13, ly = y - 4 + this.look.y * 7;
    const disc = (cx: number, cy: number, rx: number, ry: number, c: string) => {
      ctx.fillStyle = c;
      for (let dy = -ry; dy <= ry; dy++) {
        const w = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry + 0.5)));
        ctx.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2 + 1, 1);
      }
    };
    disc(lx, ly, 17, 17, "#3a0428");
    disc(lx, ly, 15, 15, P2 ? "#ff3020" : "#e0208a");
    disc(lx, ly, 11, 11, P2 ? "#ffb030" : "#ff70d0");
    disc(lx, ly, 6, 6, "#ffe8f8");
    const slit = 3 + Math.round(Math.sin(this.t * 3));
    disc(lx + this.look.x * 2, ly + this.look.y, slit, 14, "#0a0010");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(Math.round(lx - 8), Math.round(ly - 9), 4, 3);
    ctx.fillRect(Math.round(lx + 6), Math.round(ly + 6), 2, 2);
    if (this.blink > 0) {
      const k = Math.sin((this.blink / 0.22) * Math.PI);
      ctx.fillStyle = "#12041e";
      ctx.fillRect(Math.round(x - 46), Math.round(y - 34), 92, Math.round(30 * k));
      ctx.fillRect(Math.round(x - 46), Math.round(y + 26 - 28 * k), 92, Math.round(28 * k));
    }
    ring(140 * scale, 34 * scale, -0.12, 0.35, true);
    ring(112 * scale, 46 * scale, 0.42, -0.5, true);
    for (let i = 0; i < (P2 ? 6 : 4); i++) {
      const a = this.t * 0.6 + (i / (P2 ? 6 : 4)) * TAU;
      ball(ctx, art.orb, x + Math.cos(a) * 118, y - 20 + Math.sin(a) * 42);
    }
    // 触手の叩きつけ
    for (const s of this.strikes) {
      if (s.t < s.warn) continue;
      const k = s.t - s.warn;
      const ext = k < 0.08 ? k / 0.08 : k > 0.25 ? Math.max(0, 1 - (k - 0.25) / 0.25) : 1;
      const n = Math.floor((s.len * ext) / 4);
      const pts: number[][] = [];
      for (let j = 0; j <= n; j++) {
        const d = j * 4;
        const wob = Math.sin(j * 0.35 + this.t * 20) * 2.5;
        const px = s.x + Math.cos(s.a) * d - Math.sin(s.a) * wob - camX;
        const py = s.y + Math.sin(s.a) * d + Math.cos(s.a) * wob - camY;
        pts.push([px, py, Math.max(2, 9 - (j * 6) / Math.max(1, n))]);
      }
      tube(ctx, pts, VOID_RAMP, hex("#ff50d0"));
    }
    if (this.hole) {
      const h = this.hole;
      const hx = h.x - camX, hy = h.y - camY - 6;
      const r = Math.min(20, h.t * 14);
      for (let i = 3; i >= 0; i--) {
        ctx.strokeStyle = i % 2 ? "#ff60d0" : "#8030ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(hx, hy, r + i * 7, (r + i * 7) * 0.45, this.t * (i + 1), 0, TAU * 0.75);
        ctx.stroke();
      }
      disc(hx, hy, r, r, "#000000");
    }
    ctx.globalAlpha = 1;
    if (Math.random() < 0.5) g.particles.add({ x: this.x + rand(-110, 110), y: this.y + rand(-40, 80), vy: rand(-30, -8), kind: "mote", color: P2 ? "#ff4070" : "#b060ff", life: rand(0.8, 2) });
  }

  targets(): Target[] {
    return [
      { x: this.x, y: this.y + this.float - 4, r: 32, mult: 1.15, owner: this },
      { x: this.x, y: this.y + this.float + 36, r: 34, mult: 0.9, owner: this },
    ];
  }
  lights(): BossLight[] {
    const a = this.deathAlpha();
    return [
      { x: this.x, y: this.y + this.float, r: 150, color: this.phase === 2 ? "#ff3060" : "#d040ff", glow: 0.3 * a },
      { x: this.x, y: this.y + this.float - 4, r: 60, color: "#ff80d0", glow: 0.55 * a },
    ];
  }
  focus() {
    return { x: this.x, y: this.y + 20 };
  }
  frame() {
    return { top: this.y - 84, bottom: this.y + 80 };
  }
}

export function createBoss(id: string, cx: number, cy: number, R: number): Boss {
  if (id === "gaion") return new Golem(cx, cy, R);
  if (id === "ignis") return new Dragon(cx, cy, R);
  if (id === "glacies") return new Serpent(cx, cy, R);
  return new Nox(cx, cy, R);
}
