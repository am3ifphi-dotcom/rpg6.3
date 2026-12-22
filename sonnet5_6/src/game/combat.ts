// 主人公・敵・弾・範囲攻撃
import { TAU, TILE, clamp, rand, dist, angleDiff, tint, flipCanvas } from "./core";
import type { Game } from "./game";
import { input } from "./io";
import { audio } from "./audio";
import { ENEMY, SKILLS, SkillId } from "./data";
import { ballSprite } from "./art/bosses";
import { ramp, hex } from "./core";

export interface Target {
  x: number;
  y: number;
  r: number;
  mult: number;
  owner: Enemy | BossLike;
}
export interface BossLike {
  dead: boolean;
  damage(n: number, g: Game, crit: boolean): void;
}

export const pline = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, th = 1) => {
  ctx.fillStyle = color;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - (th > 1 ? 1 : 0)), Math.round(y0 + ((y1 - y0) * i) / n - (th > 1 ? 1 : 0)), th, th);
};
export const shadow = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry = rx * 0.38, a = 0.32) => {
  ctx.fillStyle = `rgba(8,4,24,${a})`;
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, TAU);
  ctx.fill();
};

// ====================== 主人公 ======================
const DUR = [0.24, 0.24, 0.4];

export class Player {
  x = 0;
  y = 0;
  facing = 0;
  dx = 0;
  dy = 1;
  moving = false;
  walkT = 0;
  state: "idle" | "attack" | "dash" | "hurt" | "cast" | "dead" = "idle";
  t = 0;
  combo = 0;
  comboTimer = 0;
  queued = false;
  atkAngle = 0;
  private hitSet = new Set<object>();
  invuln = 0;
  dashCd = 0;
  kbx = 0;
  kby = 0;
  level = 1;
  exp = 0;
  gold = 0;
  potions = 3;
  weapon = 0;
  bonusHp = 0;
  bonusMp = 0;
  hp = 100;
  mp = 40;
  ult = 0;
  cds: Record<SkillId, number> = { bolt: 0, heal: 0, flame: 0, frost: 0 };
  scarf: { x: number; y: number }[] = [];
  private ghostT = 0;
  private stepT = 0;

  get maxHp() {
    return 100 + (this.level - 1) * 16 + this.bonusHp;
  }
  get maxMp() {
    return 40 + (this.level - 1) * 5 + this.bonusMp;
  }
  get atk() {
    return Math.round(10 + (this.level - 1) * 2.6 + this.weapon * 5);
  }
  get def() {
    return Math.round((this.level - 1) * 1.2);
  }
  get nextExp() {
    return Math.floor(30 * Math.pow(this.level, 1.5));
  }

  place(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.state = "idle";
    this.invuln = 1;
    this.kbx = this.kby = 0;
    this.scarf = Array.from({ length: 7 }, () => ({ x, y: y - 10 }));
  }

  gainExp(n: number, g: Game) {
    this.exp += n;
    let up = false;
    while (this.exp >= this.nextExp) {
      this.exp -= this.nextExp;
      this.level++;
      up = true;
    }
    if (up) {
      this.hp = this.maxHp;
      this.mp = this.maxMp;
      g.levelUp();
    }
  }

  hurt(raw: number, fromX: number, fromY: number, g: Game) {
    if (this.invuln > 0 || this.state === "dead" || g.busy) return false;
    const dmg = Math.max(1, Math.round(raw * rand(0.9, 1.1) - this.def));
    this.hp -= dmg;
    g.text(this.x, this.y - 22, String(dmg), "#ff5a5a", true);
    this.invuln = 0.85;
    const a = Math.atan2(this.y - fromY, this.x - fromX);
    this.kbx = Math.cos(a) * 150;
    this.kby = Math.sin(a) * 150;
    g.shake(5);
    g.flashScreen("#ff2040", 0.22);
    audio.sfx("hurt");
    g.particles.burst(this.x, this.y - 10, ["#ff6a6a", "#ffd0d0"], 12, 90);
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = "dead";
      this.t = 0;
      g.onPlayerDeath();
    } else if (this.state !== "attack") {
      this.state = "hurt";
      this.t = 0;
    }
    return true;
  }

  private setDir(x: number, y: number) {
    const m = Math.hypot(x, y) || 1;
    this.dx = x / m;
    this.dy = y / m;
    if (Math.abs(x) > Math.abs(y) * 1.05) this.facing = x < 0 ? 1 : 2;
    else this.facing = y < 0 ? 3 : 0;
  }

  private startAttack(g: Game, combo: number) {
    this.state = "attack";
    this.t = 0;
    this.combo = combo;
    this.queued = false;
    this.hitSet.clear();
    this.atkAngle = Math.atan2(this.dy, this.dx);
    // 近くの敵へ軽く吸い付く
    let best = 48;
    for (const tg of g.targets()) {
      const d = dist(this.x, this.y - 8, tg.x, tg.y) - tg.r;
      const a = Math.atan2(tg.y - (this.y - 8), tg.x - this.x);
      if (d < best && Math.abs(angleDiff(a, this.atkAngle)) < 1.5) {
        best = d;
        this.atkAngle = a;
      }
    }
    this.setDir(Math.cos(this.atkAngle), Math.sin(this.atkAngle));
    audio.sfx(combo === 2 ? "slash3" : "slash");
  }

  private move(vx: number, vy: number, dt: number, g: Game) {
    const nx = this.x + vx * dt;
    if (!g.world.blocked(nx, this.y, 5, 6)) this.x = nx;
    else if (vy === 0 && Math.abs(vx) > 0) {
      // 角を滑る
      if (!g.world.blocked(nx, this.y - 5, 5, 6)) this.y -= 40 * dt;
      else if (!g.world.blocked(nx, this.y + 5, 5, 6)) this.y += 40 * dt;
    }
    const ny = this.y + vy * dt;
    if (!g.world.blocked(this.x, ny, 5, 6)) this.y = ny;
    else if (vx === 0 && Math.abs(vy) > 0) {
      if (!g.world.blocked(this.x - 6, ny, 5, 6)) this.x -= 40 * dt;
      else if (!g.world.blocked(this.x + 6, ny, 5, 6)) this.x += 40 * dt;
    }
  }

  update(dt: number, g: Game) {
    this.invuln = Math.max(0, this.invuln - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    for (const k in this.cds) this.cds[k as SkillId] = Math.max(0, this.cds[k as SkillId] - dt);
    if (this.state === "dead") {
      this.t += dt;
      this.updateScarf(dt, g);
      return;
    }
    this.mp = Math.min(this.maxMp, this.mp + dt * (1.4 + this.level * 0.08));
    this.kbx *= Math.max(0, 1 - 9 * dt);
    this.kby *= Math.max(0, 1 - 9 * dt);
    const control = !g.busy;
    const v = control ? input.vector() : { x: 0, y: 0 };

    if (control) {
      if (input.aim) {
        const sx = this.x - g.cam.x, sy = this.y - 10 - g.cam.y;
        this.setDir(input.aim.x - sx, input.aim.y - sy);
      }
      if (input.hit("dash") && this.dashCd <= 0 && this.state !== "dash") {
        if (v.x || v.y) this.setDir(v.x, v.y);
        this.state = "dash";
        this.t = 0;
        this.invuln = Math.max(this.invuln, 0.3);
        this.dashCd = 0.55;
        audio.sfx("dash");
        g.particles.burst(this.x, this.y, ["#c8f0ff", "#8ad0ff"], 8, 60);
      }
      if (input.hit("attack") && this.state !== "dash") {
        if (this.state === "attack") this.queued = true;
        else {
          if (v.x || v.y) this.setDir(v.x, v.y);
          this.startAttack(g, this.comboTimer > 0 ? (this.combo + 1) % 3 : 0);
        }
      }
      if (input.hit("s1")) this.cast("bolt", g);
      if (input.hit("s2")) this.cast("heal", g);
      if (input.hit("s3")) this.cast("flame", g);
      if (input.hit("s4")) this.cast("frost", g);
      if (input.hit("ult")) this.ultimate(g);
      if (input.hit("potion")) this.drink(g);
    }

    this.moving = false;
    if (this.state === "attack") {
      this.t += dt;
      const dur = DUR[this.combo];
      if (this.t < 0.09) this.move(Math.cos(this.atkAngle) * (this.combo === 2 ? 110 : 60), Math.sin(this.atkAngle) * (this.combo === 2 ? 110 : 60), dt, g);
      else if (v.x || v.y) this.move(v.x * 20, v.y * 20, dt, g);
      const a0 = this.combo === 2 ? 0.05 : 0.02;
      const a1 = this.combo === 2 ? 0.24 : 0.14;
      if (this.t >= a0 && this.t <= a1) this.checkHits(g);
      if (this.queued && this.t > dur * 0.72 && this.combo < 2) this.startAttack(g, this.combo + 1);
      else if (this.t >= dur) {
        this.state = "idle";
        this.comboTimer = 0.32;
        if (this.combo === 2) this.comboTimer = 0;
      }
    } else if (this.state === "dash") {
      this.t += dt;
      this.move(this.dx * 250, this.dy * 250, dt, g);
      this.ghostT -= dt;
      if (this.ghostT <= 0) {
        this.ghostT = 0.028;
        const img = g.art.hero.frames[this.facing][1];
        g.particles.add({ x: this.x - 8, y: this.y - 21, kind: "ghost", img: tint(img, "#6ad8ff"), life: 0.28 });
      }
      if (this.t > 0.17) this.state = "idle";
    } else if (this.state === "hurt" || this.state === "cast") {
      this.t += dt;
      if (this.t > (this.state === "hurt" ? 0.16 : 0.22)) this.state = "idle";
    } else if (v.x || v.y) {
      this.moving = true;
      this.setDir(v.x, v.y);
      this.move(v.x * 82, v.y * 82, dt, g);
      this.walkT += dt;
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.stepT = 0.22;
        const reg = g.world.regionAt(this.x, this.y);
        const col = reg === "ice" ? "#e8f4ff" : reg === "fire" ? "#a07060" : reg === "forest" ? "#3a7a50" : "#b0a080";
        g.particles.add({ x: this.x + rand(-3, 3), y: this.y, vy: -8, vx: rand(-10, 10), color: col, life: 0.35, drag: 4 });
      }
    }
    if (Math.abs(this.kbx) + Math.abs(this.kby) > 4) this.move(this.kbx, this.kby, dt, g);
    this.updateScarf(dt, g);
  }

  private updateScarf(dt: number, g: Game) {
    const nx = this.x + (this.facing === 1 ? 2 : this.facing === 2 ? -2 : 0);
    const ny = this.y - 9 + (this.state === "dead" ? 6 : 0);
    let prev = { x: nx, y: ny };
    const wind = -1 + Math.sin(g.time * 0.7) * 0.4;
    this.scarf.forEach((p, i) => {
      const bx = this.facing === 1 ? 1 : this.facing === 2 ? -1 : wind * 0.6;
      const by = this.facing === 3 ? 0.8 : this.facing === 0 ? -0.35 : 0.2;
      p.x += (bx * 22 + Math.sin(g.time * 9 - i * 0.9) * 14) * dt;
      p.y += (by * 14 + 6 + Math.cos(g.time * 7 - i * 1.1) * 10) * dt;
      const d = Math.hypot(p.x - prev.x, p.y - prev.y);
      if (d > 2.4) {
        p.x = prev.x + ((p.x - prev.x) / d) * 2.4;
        p.y = prev.y + ((p.y - prev.y) / d) * 2.4;
      }
      prev = p;
    });
  }

  private checkHits(g: Game) {
    const spin = this.combo === 2;
    const reach = spin ? 34 : 27;
    for (const tg of g.targets()) {
      if (this.hitSet.has(tg.owner)) continue;
      const d = dist(this.x, this.y - 8, tg.x, tg.y);
      if (d > reach + tg.r) continue;
      const a = Math.atan2(tg.y - (this.y - 8), tg.x - this.x);
      if (!spin && d > 12 + tg.r && Math.abs(angleDiff(a, this.atkAngle)) > 1.45) continue;
      this.hitSet.add(tg.owner);
      const crit = Math.random() < 0.12;
      const dmg = this.atk * (spin ? 1.8 : 1) * rand(0.9, 1.1) * (crit ? 1.7 : 1) * tg.mult;
      g.damageTarget(tg, dmg, crit, this.x, this.y);
      this.ult = Math.min(1, this.ult + (spin ? 0.045 : 0.025));
      this.mp = Math.min(this.maxMp, this.mp + 1);
      g.hitstop = Math.max(g.hitstop, spin || crit ? 0.08 : 0.045);
      g.shake(spin || crit ? 3.5 : 1.8);
      const ca = Math.atan2(tg.y - this.y, tg.x - this.x);
      for (let i = 0; i < (spin || crit ? 10 : 6); i++)
        g.particles.add({ x: tg.x - Math.cos(ca) * tg.r * 0.5, y: tg.y - Math.sin(ca) * tg.r * 0.5, vx: Math.cos(ca + rand(-1, 1)) * rand(60, 180), vy: Math.sin(ca + rand(-1, 1)) * rand(60, 180), kind: "spark", color: crit ? "#ffe060" : "#e8ffff", life: rand(0.12, 0.28), drag: 5 });
      g.particles.add({ x: tg.x, y: tg.y, kind: "ring", color: crit ? "#ffd040" : "#ffffff", size: crit ? 16 : 10, life: 0.22 });
    }
  }

  cast(id: SkillId, g: Game) {
    if (!g.skillUnlocked(id)) return;
    const s = SKILLS[id];
    if (this.cds[id] > 0) return;
    if (this.mp < s.mp) {
      g.toast("MPが足りない", "#8ab4ff");
      audio.sfx("cancel");
      return;
    }
    if (id === "heal" && this.hp >= this.maxHp) return;
    this.mp -= s.mp;
    this.cds[id] = s.cd;
    this.state = "cast";
    this.t = 0;
    const cx = this.x, cy = this.y - 8;
    if (id === "bolt") {
      let a = Math.atan2(this.dy, this.dx);
      let best = 200;
      for (const tg of g.targets()) {
        const d = dist(cx, cy, tg.x, tg.y);
        const ta = Math.atan2(tg.y - cy, tg.x - cx);
        if (d < best && Math.abs(angleDiff(ta, a)) < 1.2) {
          best = d;
          a = ta;
        }
      }
      const n = this.level >= 8 ? 3 : this.level >= 4 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * 0.28;
        g.shoot({ x: cx + Math.cos(a) * 10, y: cy + Math.sin(a) * 10, vx: Math.cos(a + off) * 210, vy: Math.sin(a + off) * 210, r: 5, dmg: this.atk * 1.25, from: "player", kind: "star", life: 1.3, homing: 5 });
      }
      audio.sfx("bolt");
      g.particles.burst(cx, cy, ["#fff6b0", "#ffd860"], 10, 80);
    } else if (id === "heal") {
      const amt = Math.round(this.maxHp * 0.45);
      this.hp = Math.min(this.maxHp, this.hp + amt);
      g.text(this.x, this.y - 24, "+" + amt, "#80ff90", true);
      audio.sfx("heal");
      g.particles.add({ x: this.x, y: this.y, kind: "ring", color: "#80ffa0", size: 40, life: 0.6 });
      for (let i = 0; i < 36; i++) {
        const a = rand(0, TAU);
        g.particles.add({ x: this.x + Math.cos(a) * rand(4, 18), y: this.y + Math.sin(a) * rand(2, 8), vy: rand(-50, -15), color: i % 2 ? "#a0ff80" : "#e0ffd0", kind: i % 3 ? "leaf" : "star", size: 2, life: rand(0.6, 1.2) });
      }
    } else if (id === "flame") {
      audio.sfx("flame");
      g.shake(3);
      g.hazards.push({ kind: "playerRing", x: this.x, y: this.y - 4, r: 72, warn: 0, active: 0.45, t: 0, dmg: this.atk * 2.4, hit: false, style: "flame", owner: "player", hitSet: new Set() });
    } else if (id === "frost") {
      audio.sfx("frost");
      const tgs = g.targets().filter((tg) => dist(cx, cy, tg.x, tg.y) < 150);
      const spots: { x: number; y: number }[] = tgs.slice(0, 6).map((t) => ({ x: t.x, y: t.y }));
      while (spots.length < 9) spots.push({ x: cx + rand(-90, 90), y: cy + rand(-60, 60) });
      spots.forEach((sp, i) => g.hazards.push({ kind: "circle", x: sp.x, y: sp.y, r: 22, warn: 0.15 + i * 0.07, active: 0.25, t: 0, dmg: this.atk * 1.7, hit: false, style: "starfall", owner: "player", hitSet: new Set() }));
    }
  }

  ultimate(g: Game) {
    if (this.ult < 1) return;
    this.ult = 0;
    this.invuln = 2.2;
    this.state = "cast";
    this.t = -0.8;
    audio.sfx("ult");
    g.startUltimate();
  }

  drink(g: Game) {
    if (this.potions <= 0) {
      g.toast("薬草の雫がない", "#ff9a9a");
      return;
    }
    if (this.hp >= this.maxHp && this.mp >= this.maxMp) return;
    this.potions--;
    const amt = Math.round(this.maxHp * 0.5);
    this.hp = Math.min(this.maxHp, this.hp + amt);
    this.mp = Math.min(this.maxMp, this.mp + this.maxMp * 0.35);
    g.text(this.x, this.y - 24, "+" + amt, "#80ff90", true);
    audio.sfx("heal");
    g.particles.burst(this.x, this.y - 10, ["#80ff90", "#ffffff", "#ff8a9a"], 24, 70, { g: -60 });
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: Game) {
    const sx = Math.round(this.x - camX);
    const sy = Math.round(this.y - camY);
    shadow(ctx, sx, sy + 1, 7, 3, 0.36);
    if (this.state !== "dead") {
      // 足元の星灯(主人公の目印)
      ctx.strokeStyle = `rgba(255,236,160,${g.boss ? 0.75 : 0.28})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 1, 9, 3.6, 0, 0, TAU);
      ctx.stroke();
    }
    if (this.state === "dead") {
      const img = g.art.hero.lying;
      ctx.drawImage(img, sx - img.width / 2, sy - img.height / 2 - 4);
      return;
    }
    const blink = this.invuln > 0 && this.state !== "dash" && this.state !== "cast" && Math.floor(g.time * 18) % 2 === 0;
    let frame = 0;
    if (this.moving) frame = Math.floor(this.walkT * 8.5) % 4;
    else if (this.state === "attack") frame = this.t < 0.16 ? 1 : 0;
    else if (this.state === "dash") frame = 3;
    const img = g.art.hero.frames[this.facing][frame];
    const scarfBehind = this.facing !== 3;
    if (scarfBehind) this.drawScarf(ctx, camX, camY);
    const behindSword = this.state === "attack" && Math.sin(this.swingAngle()) < -0.2;
    if (behindSword) this.drawSword(ctx, sx, sy);
    if (blink) ctx.globalAlpha = 0.35;
    {
      const breathe = !this.moving && this.state === "idle" && Math.sin(g.time * 3.2) > 0.55 ? 1 : 0;
      ctx.drawImage(img, 0, 0, 16, 18, sx - 8, sy - 21 + breathe, 16, 18);
      ctx.drawImage(img, 0, 18, 16, 5, sx - 8, sy - 3, 16, 5);
    }
    ctx.globalAlpha = 1;
    if (!scarfBehind) this.drawScarf(ctx, camX, camY);
    if (this.state === "attack") {
      if (!behindSword) this.drawSword(ctx, sx, sy);
      this.drawTrail(ctx, sx, sy);
    }
    if (this.state === "cast") {
      ctx.fillStyle = "#fff6b0";
      for (let i = 0; i < 6; i++) {
        const a = g.time * 9 + (i * TAU) / 6;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 12), Math.round(sy - 9 + Math.sin(a) * 6), 2, 2);
      }
    }
  }

  private drawScarf(ctx: CanvasRenderingContext2D, camX: number, camY: number) {
    let px = this.scarf[0].x, py = this.scarf[0].y;
    for (let i = 1; i < this.scarf.length; i++) {
      const p = this.scarf[i];
      const th = i < 4 ? 3 : 2;
      pline(ctx, px - camX, py - camY + 1, p.x - camX, p.y - camY + 1, "#7e1430", th);
      pline(ctx, px - camX, py - camY, p.x - camX, p.y - camY, i % 3 === 1 ? "#ff6a55" : "#e23a3a", Math.max(1, th - 1));
      px = p.x;
      py = p.y;
    }
  }

  private swingAngle() {
    const dur = DUR[this.combo];
    const p = 1 - Math.pow(1 - clamp(this.t / (dur * 0.62), 0, 1), 3);
    if (this.combo === 0) return this.atkAngle - 2.0 + 3.3 * p;
    if (this.combo === 1) return this.atkAngle + 2.0 - 3.3 * p;
    return this.atkAngle - 1.8 + (TAU + 1.4) * p;
  }

  private drawSword(ctx: CanvasRenderingContext2D, sx: number, sy: number) {
    const a = this.swingAngle();
    const c = Math.cos(a), s = Math.sin(a);
    const px = sx, py = sy - 8;
    const long = this.combo === 2 ? 22 : 18;
    pline(ctx, px + c * 4, py + s * 4, px + c * 8, py + s * 8, "#80502f", 2);
    pline(ctx, px + c * 8 - s * 3, py + s * 8 + c * 3, px + c * 8 + s * 3, py + s * 8 - c * 3, "#f6c552", 2);
    pline(ctx, px + c * 9, py + s * 9, px + c * long, py + s * long, "#1a1028", 3);
    pline(ctx, px + c * 9, py + s * 9, px + c * long, py + s * long, "#c8d4e6", 2);
    pline(ctx, px + c * 10, py + s * 10, px + c * (long - 1), py + s * (long - 1), "#ffffff", 1);
  }

  private drawTrail(ctx: CanvasRenderingContext2D, sx: number, sy: number) {
    const dur = DUR[this.combo];
    const fade = 1 - clamp((this.t - dur * 0.55) / (dur * 0.45), 0, 1);
    if (fade <= 0) return;
    const cur = this.swingAngle();
    const dirSign = this.combo === 1 ? -1 : 1;
    const span = this.combo === 2 ? 3.6 : 2.0;
    const startA = this.combo === 0 ? this.atkAngle - 2.0 : this.combo === 1 ? this.atkAngle + 2.0 : this.atkAngle - 1.8;
    const swept = Math.min(span, Math.abs(cur - startA));
    const r0 = this.combo === 2 ? 14 : 12;
    const r1 = this.combo === 2 ? 33 : 26;
    const cx = sx, cy = sy - 8;
    ctx.globalCompositeOperation = "lighter";
    for (let y = -r1; y <= r1; y++) {
      for (let x = -r1; x <= r1; x++) {
        const d = Math.sqrt(x * x + y * y);
        if (d < r0 || d > r1) continue;
        const a = Math.atan2(y, x);
        let behind = ((cur - a) * dirSign) % TAU;
        if (behind < 0) behind += TAU;
        if (behind > swept) continue;
        const k = 1 - behind / Math.max(0.01, swept);
        const edge = (d - r0) / (r1 - r0);
        const alpha = k * edge * fade;
        if (alpha < 0.08) continue;
        ctx.fillStyle = this.combo === 2
          ? alpha > 0.55 ? `rgba(255,255,230,${alpha})` : `rgba(255,190,70,${alpha})`
          : alpha > 0.55 ? `rgba(240,255,255,${alpha})` : `rgba(90,190,255,${alpha})`;
        ctx.fillRect(cx + x, cy + y, 1, 1);
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }
}

// ====================== 敵 ======================
export class Enemy implements BossLike {
  type: string;
  x: number;
  y: number;
  hx: number;
  hy: number;
  hp: number;
  maxHp: number;
  atk: number;
  state: "idle" | "chase" | "windup" | "attack" | "recover" = "idle";
  t = 0;
  anim = Math.random() * 10;
  face = 1;
  flash = 0;
  frozen = 0;
  kbx = 0;
  kby = 0;
  vx = 0;
  vy = 0;
  dead = false;
  deadT = 0;
  cd = rand(0.5, 2);
  summoned = false;
  private didHit = false;

  constructor(type: string, x: number, y: number) {
    this.type = type;
    this.x = this.hx = x;
    this.y = this.hy = y;
    const d = ENEMY[type];
    this.hp = this.maxHp = d.hp;
    this.atk = d.atk;
  }
  get def() {
    return ENEMY[this.type];
  }
  revive() {
    this.x = this.hx;
    this.y = this.hy;
    this.hp = this.maxHp;
    this.dead = false;
    this.state = "idle";
    this.frozen = 0;
    this.kbx = this.kby = 0;
  }
  center() {
    return { x: this.x, y: this.y - (this.def.flying ? 16 : 8) };
  }

  damage(n: number, g: Game, crit: boolean) {
    if (this.dead) return;
    const dmg = Math.max(1, Math.round(n));
    this.hp -= dmg;
    this.flash = 0.12;
    g.text(this.x + rand(-4, 4), this.y - 22, String(dmg), crit ? "#ffe040" : "#ffffff", crit);
    audio.sfx(crit ? "crit" : "hit");
    const p = g.player;
    const a = Math.atan2(this.y - p.y, this.x - p.x);
    const k = this.type === "magma" || this.type === "knight" ? 60 : 170;
    this.kbx = Math.cos(a) * k;
    this.kby = Math.sin(a) * k;
    if (this.state === "idle") this.state = "chase";
    if (this.hp <= 0) this.die(g);
  }

  private die(g: Game) {
    this.dead = true;
    this.deadT = 0;
    const d = this.def;
    const c = this.center();
    g.particles.burst(c.x, c.y, d.colors, 26, 130, { size: 2, life: 0.55 });
    g.particles.burst(c.x, c.y, ["#ffffff"], 10, 90);
    g.particles.add({ x: c.x, y: c.y, kind: "ring", color: d.colors[0], size: 22, life: 0.35 });
    for (let i = 0; i < 4; i++) g.particles.add({ x: c.x + rand(-6, 6), y: c.y + rand(-4, 4), vy: -20, kind: "smoke", color: "#3a2a5a", size: 5, life: 0.6 });
    g.drop(this.x, this.y, d.gold, Math.random() < 0.09);
    g.player.gainExp(d.exp, g);
    g.player.ult = Math.min(1, g.player.ult + 0.06);
  }

  private moveBy(dx: number, dy: number, g: Game) {
    const fly = !!this.def.flying;
    const r = Math.min(7, this.def.r * 0.6);
    let moved = false;
    if (!g.world.blocked(this.x + dx, this.y, r, 5, fly)) {
      this.x += dx;
      moved = true;
    }
    if (!g.world.blocked(this.x, this.y + dy, r, 5, fly)) {
      this.y += dy;
      moved = true;
    }
    return moved;
  }

  update(dt: number, g: Game) {
    if (this.dead) return;
    this.flash = Math.max(0, this.flash - dt);
    this.kbx *= Math.max(0, 1 - 8 * dt);
    this.kby *= Math.max(0, 1 - 8 * dt);
    if (Math.abs(this.kbx) > 3 || Math.abs(this.kby) > 3) this.moveBy(this.kbx * dt, this.kby * dt, g);
    if (this.frozen > 0) {
      this.frozen -= dt;
      return;
    }
    this.anim += dt;
    const d = this.def;
    const p = g.player;
    const toP = dist(this.x, this.y, p.x, p.y);
    const ang = Math.atan2(p.y - this.y, p.x - this.x);
    this.cd -= dt;
    const alive = p.state !== "dead" && !g.busy;

    switch (this.state) {
      case "idle": {
        this.t -= dt;
        if (this.t <= 0) {
          this.t = rand(1, 3);
          const a = rand(0, TAU);
          const away = dist(this.x, this.y, this.hx, this.hy) > 50;
          const back = Math.atan2(this.hy - this.y, this.hx - this.x);
          const s = Math.random() < 0.4 && !away ? 0 : d.speed * 0.45;
          this.vx = Math.cos(away ? back : a) * s;
          this.vy = Math.sin(away ? back : a) * s;
        }
        if (!this.moveBy(this.vx * dt, this.vy * dt, g)) this.t = 0;
        if (alive && toP < d.aggro) {
          this.state = "chase";
          g.particles.add({ x: this.x, y: this.y - 26, kind: "star", color: "#ffd040", size: 3, life: 0.4 });
        }
        break;
      }
      case "chase": {
        if (!alive || (toP > d.aggro * 2.2 && !this.summoned)) {
          this.state = "idle";
          break;
        }
        const ranged = this.type === "fireWisp" || this.type === "iceWisp" || this.type === "voidling";
        let dir = ang;
        if (ranged && toP < 70) dir = ang + Math.PI;
        else if (ranged && toP < 110) dir = ang + Math.PI / 2;
        if (this.type === "bat") dir = ang + Math.sin(this.anim * 3) * 1.1;
        let sp = d.speed;
        if (this.type === "slime" || this.type === "mossSlime") sp *= Math.max(0, Math.sin(this.anim * 6)) * 1.8;
        this.vx = Math.cos(dir) * sp;
        this.vy = Math.sin(dir) * sp;
        this.moveBy(this.vx * dt, this.vy * dt, g);
        const range = { slime: 36, mossSlime: 40, shroom: 90, wolf: 70, bat: 80, magma: 34, fireWisp: 140, frostWolf: 80, knight: 30, iceWisp: 140, voidling: 140 }[this.type] ?? 30;
        if (this.cd <= 0 && toP < range) {
          this.state = "windup";
          this.t = 0;
          this.didHit = false;
        }
        break;
      }
      case "windup": {
        this.t += dt;
        const w = this.type === "magma" ? 0.8 : this.type === "knight" ? 0.55 : this.type.includes("olf") ? 0.45 : 0.5;
        if (this.t >= w) {
          this.state = "attack";
          this.t = 0;
          this.beginAttack(g, ang);
        }
        break;
      }
      case "attack": {
        this.t += dt;
        const lunge = this.type.includes("olf") || this.type === "bat" || this.type.includes("lime");
        if (lunge) {
          this.moveBy(this.vx * dt, this.vy * dt, g);
          if (!this.didHit && dist(this.x, this.y - 6, p.x, p.y - 6) < d.r + 7) {
            this.didHit = p.hurt(this.atk, this.x, this.y, g);
          }
        }
        if (this.t > (lunge ? 0.36 : 0.3)) {
          this.state = "recover";
          this.t = 0;
          this.cd = rand(1.1, 2.2);
        }
        break;
      }
      case "recover": {
        this.t += dt;
        if (this.t > 0.45) this.state = "chase";
        break;
      }
    }
    if (Math.abs(p.x - this.x) > 1) this.face = p.x > this.x ? 1 : -1;
    if (this.state === "idle" && Math.abs(this.vx) > 2) this.face = this.vx > 0 ? 1 : -1;
    // 体当たり
    if (alive && this.state !== "attack" && (this.type === "slime" || this.type === "mossSlime" || this.type === "bat") && toP < d.r + 3) p.hurt(this.atk * 0.6, this.x, this.y, g);
  }

  private beginAttack(g: Game, ang: number) {
    const c = this.center();
    const p = g.player;
    switch (this.type) {
      case "slime":
      case "mossSlime":
        this.vx = Math.cos(ang) * 130;
        this.vy = Math.sin(ang) * 130;
        break;
      case "wolf":
      case "frostWolf":
        this.vx = Math.cos(ang) * 230;
        this.vy = Math.sin(ang) * 230;
        audio.sfx("dash");
        break;
      case "bat": {
        this.vx = Math.cos(ang) * 200;
        this.vy = Math.sin(ang) * 200;
        break;
      }
      case "magma":
        g.hazards.push({ kind: "circle", x: this.x + Math.cos(ang) * 14, y: this.y + Math.sin(ang) * 14, r: 32, warn: 0.15, active: 0.2, t: 0, dmg: this.atk, hit: false, style: "slam", owner: "enemy" });
        break;
      case "knight":
        g.hazards.push({ kind: "circle", x: this.x + Math.cos(ang) * 18, y: this.y - 4 + Math.sin(ang) * 14, r: 20, warn: 0.05, active: 0.15, t: 0, dmg: this.atk, hit: false, style: "slash", owner: "enemy" });
        audio.sfx("slash3");
        break;
      case "shroom":
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * TAU + this.anim;
          g.shoot({ x: c.x, y: c.y, vx: Math.cos(a) * 62, vy: Math.sin(a) * 62, r: 4, dmg: this.atk, from: "enemy", kind: "spore", life: 1.8 });
        }
        audio.sfx("shoot");
        break;
      case "fireWisp":
      case "iceWisp": {
        const kind = this.type === "fireWisp" ? "fire" : "ice";
        const a = Math.atan2(p.y - 8 - c.y, p.x - c.x);
        for (let i = -1; i <= 1; i++) g.shoot({ x: c.x, y: c.y, vx: Math.cos(a + i * 0.3) * 100, vy: Math.sin(a + i * 0.3) * 100, r: 4, dmg: this.atk, from: "enemy", kind, life: 2.2 });
        audio.sfx("shoot");
        break;
      }
      case "voidling": {
        const a = Math.atan2(p.y - 8 - c.y, p.x - c.x);
        g.shoot({ x: c.x, y: c.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, r: 5, dmg: this.atk, from: "enemy", kind: "void", life: 3, homing: 1 });
        break;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, g: Game) {
    if (this.dead) return;
    const d = this.def;
    const art = g.art.enemies[this.type];
    const set = this.face > 0 ? art.r : art.l;
    let rate = this.type === "bat" ? 12 : this.type.includes("Wisp") ? 9 : this.type.includes("olf") ? (this.state === "chase" || this.state === "attack" ? 11 : 6) : 6;
    if (this.state === "windup") rate *= 2;
    const fr = this.frozen > 0 ? 0 : Math.floor(this.anim * rate) % set.length;
    const img = set[fr];
    let hover = 0;
    if (d.flying) hover = -10 + Math.round(Math.sin(this.anim * 4) * 3);
    if ((this.type === "slime" || this.type === "mossSlime") && this.state === "attack") hover = -Math.round(Math.sin((this.t / 0.36) * Math.PI) * 12);
    if (this.state === "windup" && Math.floor(this.t * 24) % 2) hover -= 1;
    const sx = Math.round(this.x - camX);
    const sy = Math.round(this.y - camY);
    shadow(ctx, sx, sy + 1, d.r * 0.95, d.r * 0.36, d.flying ? 0.2 : 0.34);
    const ox = sx - Math.floor(img.width / 2);
    const oy = sy - img.height + 3 + hover;
    ctx.drawImage(img, ox, oy);
    if (this.flash > 0) ctx.drawImage(tint(img, "#ffffff"), ox, oy);
    else if (this.frozen > 0) {
      ctx.globalAlpha = 0.6;
      ctx.drawImage(tint(img, "#90e0ff"), ox, oy);
      ctx.globalAlpha = 1;
    } else if (this.state === "windup") {
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(this.t * 30);
      ctx.drawImage(tint(img, "#ff3030"), ox, oy);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#1a0410";
      ctx.fillRect(sx - 2, oy - 9, 5, 9);
      ctx.fillStyle = "#ffdd30";
      ctx.fillRect(sx - 1, oy - 8, 3, 4);
      ctx.fillRect(sx - 1, oy - 3, 3, 2);
    }
    if (this.hp < this.maxHp) {
      const w = Math.max(14, d.r * 2);
      ctx.fillStyle = "#140818";
      ctx.fillRect(sx - w / 2 - 1, oy - 4, w + 2, 4);
      ctx.fillStyle = "#ff4a5a";
      ctx.fillRect(sx - w / 2, oy - 3, Math.ceil((w * this.hp) / this.maxHp), 2);
      ctx.fillStyle = "#ffb0b0";
      ctx.fillRect(sx - w / 2, oy - 3, Math.ceil((w * this.hp) / this.maxHp), 1);
    }
  }
}

// ====================== 弾 ======================
export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  from: "player" | "enemy";
  kind: "star" | "fire" | "ice" | "spore" | "void" | "leaf";
  life: number;
  homing?: number;
  t?: number;
}

const BALLS = {
  fire: [ramp("#c02008", "#ff6a10", "#ffb030", "#fff0a0"), hex("#5a0800")],
  spore: [ramp("#781c50", "#d8486c", "#ff9aa0", "#ffe6d0"), hex("#2a0c24")],
  void: [ramp("#000000", "#1a0630", "#5a1a8a", "#c050ff"), hex("#ff60d0")],
} as const;

export function updateProjectiles(dt: number, g: Game) {
  const out: Projectile[] = [];
  const p = g.player;
  for (const b of g.projectiles) {
    b.life -= dt;
    b.t = (b.t ?? 0) + dt;
    if (b.life <= 0) continue;
    if (b.homing) {
      let tx = 0, ty = 0, best = 140;
      if (b.from === "player") {
        for (const tg of g.targets()) {
          const d = dist(b.x, b.y, tg.x, tg.y);
          if (d < best) {
            best = d;
            tx = tg.x;
            ty = tg.y;
          }
        }
      } else {
        tx = p.x;
        ty = p.y - 8;
        best = 1;
      }
      if (best < 140) {
        const cur = Math.atan2(b.vy, b.vx);
        const want = Math.atan2(ty - b.y, tx - b.x);
        const na = cur + clamp(angleDiff(want, cur), -b.homing * dt, b.homing * dt);
        const s = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(na) * s;
        b.vy = Math.sin(na) * s;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (Math.random() < dt * 40) {
      const col = { star: "#ffe680", fire: "#ff7a20", ice: "#c0f0ff", spore: "#ff90a0", void: "#a040ff", leaf: "#80e060" }[b.kind];
      g.particles.add({ x: b.x + rand(-2, 2), y: b.y + rand(-2, 2), color: col, life: rand(0.15, 0.35), vx: -b.vx * 0.1, vy: -b.vy * 0.1, size: Math.random() < 0.3 ? 2 : 1 });
    }
    let dead = false;
    if (b.from === "player") {
      for (const tg of g.targets()) {
        if (dist(b.x, b.y, tg.x, tg.y) < tg.r + b.r) {
          g.damageTarget(tg, b.dmg * rand(0.9, 1.1) * tg.mult, false, b.x, b.y);
          g.particles.burst(b.x, b.y, ["#fff6b0", "#ffd040", "#ffffff"], 14, 110);
          g.particles.add({ x: b.x, y: b.y, kind: "ring", color: "#ffe680", size: 14, life: 0.25 });
          dead = true;
          break;
        }
      }
    } else if (dist(b.x, b.y, p.x, p.y - 8) < b.r + 5) {
      if (p.hurt(b.dmg, b.x - b.vx, b.y - b.vy, g)) {
        g.particles.burst(b.x, b.y, ["#ffffff", "#ff8080"], 10, 80);
        dead = true;
      }
    }
    if (!dead) out.push(b);
  }
  g.projectiles = out;
}

export function drawProjectile(ctx: CanvasRenderingContext2D, b: Projectile, camX: number, camY: number) {
  const x = Math.round(b.x - camX), y = Math.round(b.y - camY);
  const t = b.t ?? 0;
  if (b.kind === "star") {
    const s = 5 + Math.round(Math.sin(t * 30));
    ctx.fillStyle = "#ffd040";
    ctx.fillRect(x - s, y - 1, s * 2 + 1, 3);
    ctx.fillRect(x - 1, y - s, 3, s * 2 + 1);
    ctx.fillStyle = "#fff6c0";
    ctx.fillRect(x - 3, y - 2, 7, 5);
    ctx.fillRect(x - 2, y - 3, 5, 7);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 1, y - 1, 3, 3);
  } else if (b.kind === "ice") {
    const a = Math.atan2(b.vy, b.vx);
    const c = Math.cos(a), s = Math.sin(a);
    pline(ctx, x - c * 7, y - s * 7, x + c * 6, y + s * 6, "#1a3a8a", 4);
    pline(ctx, x - c * 6, y - s * 6, x + c * 5, y + s * 5, "#8ae0ff", 2);
    pline(ctx, x, y, x + c * 6, y + s * 6, "#ffffff", 1);
  } else if (b.kind === "leaf") {
    const a = t * 14;
    const c = Math.cos(a), s = Math.sin(a);
    pline(ctx, x - c * 4, y - s * 4, x + c * 4, y + s * 4, "#1c5a24", 3);
    pline(ctx, x - c * 3, y - s * 3, x + c * 3, y + s * 3, "#a0f060", 1);
  } else {
    const [rm, line] = BALLS[b.kind];
    const img = ballSprite(b.r + (Math.sin(t * 20) > 0 ? 1 : 0), rm as unknown as number[], line as number);
    ctx.drawImage(img, x - Math.floor(img.width / 2), y - Math.floor(img.height / 2));
  }
}

// ====================== 範囲攻撃 ======================
export interface Hazard {
  kind: "circle" | "line" | "beam" | "playerRing";
  x: number;
  y: number;
  r: number;
  warn: number;
  active: number;
  t: number;
  dmg: number;
  hit: boolean;
  style: "rock" | "root" | "fire" | "meteor" | "ice" | "void" | "slam" | "slash" | "flame" | "starfall" | "beam";
  owner: "player" | "enemy";
  angle?: number;
  len?: number;
  spin?: number;
  hitSet?: Set<object>;
  fired?: boolean;
}

export function updateHazards(dt: number, g: Game) {
  const p = g.player;
  const out: Hazard[] = [];
  for (const h of g.hazards) {
    h.t += dt;
    const live = h.t >= h.warn && h.t <= h.warn + h.active;
    if (h.t >= h.warn && !h.fired) {
      h.fired = true;
      activate(h, g);
    }
    if (h.kind === "beam" && live && h.spin) h.angle = (h.angle ?? 0) + h.spin * dt;
    if (live) {
      if (h.owner === "player") {
        for (const tg of g.targets()) {
          if (h.hitSet!.has(tg.owner)) continue;
          const d = dist(h.x, h.y, tg.x, tg.y);
          let inside = d < h.r + tg.r;
          if (h.kind === "playerRing") {
            const rr = h.r * Math.min(1, (h.t - h.warn) / (h.active * 0.8));
            inside = d < rr + tg.r;
          }
          if (inside) {
            h.hitSet!.add(tg.owner);
            g.damageTarget(tg, h.dmg * rand(0.9, 1.1) * tg.mult, false, h.x, h.y);
            if (h.style === "starfall" && tg.owner instanceof Enemy) tg.owner.frozen = 2.5;
          }
        }
      } else if (!h.hit && p.state !== "dead") {
        let inside = false;
        if (h.kind === "circle") inside = dist(h.x, h.y, p.x, p.y - 3) < h.r + 3;
        else if (h.kind === "line" || h.kind === "beam") {
          const c = Math.cos(h.angle!), s = Math.sin(h.angle!);
          const rx = p.x - h.x, ry = p.y - 6 - h.y;
          const along = rx * c + ry * s;
          const perp = Math.abs(-rx * s + ry * c);
          inside = along > 0 && along < h.len! && perp < h.r + 3;
        }
        if (inside && p.hurt(h.dmg, h.kind === "circle" ? h.x : p.x - 1, h.kind === "circle" ? h.y : p.y, g)) h.hit = h.kind !== "beam";
      }
    }
    if (h.t < h.warn + h.active + 0.35) out.push(h);
  }
  g.hazards = out;
}

function activate(h: Hazard, g: Game) {
  const ps = g.particles;
  if (h.owner === "player") {
    if (h.style === "starfall") {
      ps.burst(h.x, h.y, ["#ffffff", "#c0f0ff", "#60b0ff"], 20, 120, { size: 2 });
      ps.add({ x: h.x, y: h.y, kind: "ring", color: "#a0e8ff", size: 24, life: 0.3 });
      audio.sfx("hit");
    }
    return;
  }
  switch (h.style) {
    case "slam":
      audio.sfx("slam");
      g.shake(7);
      ps.add({ x: h.x, y: h.y, kind: "ring", color: "#e8d8b0", size: h.r * 1.4, life: 0.4 });
      for (let i = 0; i < 26; i++) {
        const a = rand(0, TAU);
        ps.add({ x: h.x + Math.cos(a) * h.r * 0.6, y: h.y + Math.sin(a) * h.r * 0.4, vx: Math.cos(a) * rand(30, 100), vy: Math.sin(a) * rand(20, 60) - 50, g: 180, color: i % 2 ? "#8a7a6a" : "#5a4a3a", size: 2, life: rand(0.3, 0.8) });
      }
      break;
    case "rock":
    case "root":
      audio.sfx("hit");
      ps.burst(h.x, h.y, h.style === "root" ? ["#6a4a2a", "#8ac050", "#c8a070"] : ["#8a7a6a", "#c0b0a0"], 12, 70, { g: 120 });
      break;
    case "meteor":
    case "fire":
      audio.sfx("explode");
      g.shake(4);
      ps.add({ x: h.x, y: h.y, kind: "ring", color: "#ffb040", size: h.r * 1.5, life: 0.35 });
      ps.burst(h.x, h.y - 4, ["#ff4a10", "#ff8a20", "#ffd040", "#fff0a0"], 30, 130, { size: 2, g: -30 });
      for (let i = 0; i < 4; i++) ps.add({ x: h.x + rand(-10, 10), y: h.y + rand(-6, 6), vy: -18, kind: "smoke", color: "#2a1a1a", size: 8, life: 1 });
      break;
    case "ice":
      audio.sfx("frost");
      g.shake(2);
      ps.burst(h.x, h.y, ["#ffffff", "#b0e8ff", "#60b0f0"], 18, 90, { kind: "shard" });
      break;
    case "void":
      audio.sfx("slam");
      g.shake(4);
      ps.burst(h.x, h.y, ["#c050ff", "#ff60d0", "#20083a"], 20, 100, { size: 2 });
      break;
    case "beam":
      audio.sfx("beam");
      g.shake(3);
      break;
  }
}

export function drawHazardWarn(ctx: CanvasRenderingContext2D, h: Hazard, camX: number, camY: number, time: number) {
  if (h.t >= h.warn || h.owner === "player") return;
  const k = h.t / h.warn;
  const x = h.x - camX, y = h.y - camY;
  const pulse = 0.18 + 0.12 * Math.sin(time * 18);
  if (h.kind === "circle") {
    ctx.fillStyle = `rgba(255,40,60,${pulse})`;
    ctx.beginPath();
    ctx.ellipse(x, y, h.r, h.r * 0.7, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(255,80,60,${0.22 + k * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(x, y, h.r * k, h.r * 0.7 * k, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,200,180,0.9)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -time * 30;
    ctx.beginPath();
    ctx.ellipse(x, y, h.r, h.r * 0.7, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(h.angle!);
    ctx.fillStyle = `rgba(255,40,60,${pulse})`;
    ctx.fillRect(0, -h.r, h.len!, h.r * 2);
    ctx.fillStyle = `rgba(255,90,60,0.3)`;
    ctx.fillRect(0, -h.r * k, h.len!, h.r * 2 * k);
    ctx.fillStyle = "rgba(255,200,180,0.8)";
    ctx.fillRect(0, -h.r, h.len!, 1);
    ctx.fillRect(0, h.r - 1, h.len!, 1);
    ctx.restore();
  }
  if (h.style === "meteor" && k > 0.35) {
    const f = (k - 0.35) / 0.65;
    const mx = x + (1 - f) * 70;
    const my = y - (1 - f) * 190 - 6;
    for (let i = 8; i > 0; i--) {
      ctx.fillStyle = i > 4 ? "rgba(255,80,20,0.45)" : "rgba(255,190,60,0.8)";
      const r = 9 - i * 0.8;
      ctx.fillRect(mx + i * 3 - r / 2, my - i * 8 - r / 2, r, r);
    }
    const img = ballSprite(8, BALLS.fire[0] as unknown as number[], BALLS.fire[1] as number);
    ctx.drawImage(img, Math.round(mx - img.width / 2), Math.round(my - img.height / 2));
  }
}

export function drawHazardActive(ctx: CanvasRenderingContext2D, h: Hazard, camX: number, camY: number, time: number) {
  if (h.t < h.warn) {
    if (h.style === "starfall") {
      const k = h.t / h.warn;
      if (k < 0.3) return;
      const y = h.y - camY - (1 - k) * 160;
      const x = h.x - camX + (1 - k) * 30;
      pline(ctx, x + 8, y - 36, x, y, "rgba(140,220,255,0.6)", 2);
      ctx.fillStyle = "#e8fcff";
      ctx.fillRect(x - 4, y - 1, 9, 3);
      ctx.fillRect(x - 1, y - 4, 3, 9);
    }
    return;
  }
  const lt = h.t - h.warn;
  const x = Math.round(h.x - camX), y = Math.round(h.y - camY);
  const fade = lt < h.active ? 1 : Math.max(0, 1 - (lt - h.active) / 0.35);
  ctx.globalAlpha = fade;
  if (h.style === "root" || h.style === "rock" || h.style === "ice" || h.style === "void" || h.style === "starfall") {
    const rise = Math.min(1, lt / 0.08);
    const cols = {
      root: ["#2a1808", "#6a4420", "#a87a40"],
      rock: ["#1a2018", "#506050", "#8a9a80"],
      ice: ["#1a3a8a", "#60b8f0", "#e8fcff"],
      starfall: ["#1a3a8a", "#80d0ff", "#ffffff"],
      void: ["#10021c", "#4a1070", "#e060ff"],
    }[h.style];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + h.x;
      const rr = i === 0 ? 0 : h.r * 0.55;
      const bx = x + Math.cos(a) * rr, by = y + Math.sin(a) * rr * 0.6;
      const height = (i === 0 ? h.r * 1.4 : h.r * 0.8) * rise;
      const w = i === 0 ? 6 : 4;
      const lean = Math.cos(a) * (h.style === "root" ? 8 : 3);
      ctx.fillStyle = cols[0];
      ctx.beginPath();
      ctx.moveTo(bx - w - 1, by + 1);
      ctx.lineTo(bx + lean, by - height - 2);
      ctx.lineTo(bx + w + 1, by + 1);
      ctx.fill();
      ctx.fillStyle = cols[1];
      ctx.beginPath();
      ctx.moveTo(bx - w, by);
      ctx.lineTo(bx + lean, by - height);
      ctx.lineTo(bx + w, by);
      ctx.fill();
      ctx.fillStyle = cols[2];
      ctx.beginPath();
      ctx.moveTo(bx - w * 0.5, by - 1);
      ctx.lineTo(bx + lean, by - height);
      ctx.lineTo(bx, by - 1);
      ctx.fill();
    }
  } else if (h.style === "flame") {
    const rr = h.r * Math.min(1, lt / (h.active * 0.8));
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * TAU + time * 3;
      const fx = x + Math.cos(a) * rr, fy = y + Math.sin(a) * rr * 0.72;
      const hh = 8 + Math.sin(time * 30 + i * 2.3) * 4;
      ctx.fillStyle = "rgba(255,80,10,0.9)";
      ctx.fillRect(fx - 3, fy - hh * 0.5, 6, hh * 0.8);
      ctx.fillStyle = "rgba(255,190,60,0.9)";
      ctx.fillRect(fx - 1.5, fy - hh, 3, hh);
      ctx.fillStyle = "rgba(255,255,200,0.9)";
      ctx.fillRect(fx - 1, fy - 2, 2, 3);
    }
    ctx.globalCompositeOperation = "source-over";
  } else if (h.style === "fire" || h.style === "meteor") {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4 + h.x;
      const rr = (i % 5) / 5;
      const fx = x + Math.cos(a) * h.r * rr, fy = y + Math.sin(a) * h.r * rr * 0.6;
      const hh = (14 + Math.sin(time * 28 + i) * 6) * fade * (1.3 - rr);
      ctx.fillStyle = "rgba(255,70,10,0.8)";
      ctx.fillRect(fx - 4, fy - hh * 0.6, 8, hh * 0.7);
      ctx.fillStyle = "rgba(255,200,70,0.8)";
      ctx.fillRect(fx - 2, fy - hh, 4, hh);
    }
    ctx.globalCompositeOperation = "source-over";
  } else if (h.style === "slash") {
    ctx.strokeStyle = "#d8f4ff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, h.r * 0.8, -2.4 + lt * 10, 0.6 + lt * 10);
    ctx.stroke();
  } else if (h.style === "slam") {
    ctx.strokeStyle = "rgba(255,240,200,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, h.r * (0.6 + lt * 2), h.r * 0.7 * (0.6 + lt * 2), 0, 0, TAU);
    ctx.stroke();
  } else if (h.style === "beam") {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(h.angle!);
    ctx.globalCompositeOperation = "lighter";
    const flick = 1 + Math.sin(time * 40) * 0.15;
    ctx.fillStyle = "rgba(160,40,220,0.5)";
    ctx.fillRect(0, -h.r * 1.6 * flick, h.len!, h.r * 3.2 * flick);
    ctx.fillStyle = "rgba(255,80,200,0.8)";
    ctx.fillRect(0, -h.r * flick, h.len!, h.r * 2 * flick);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, -h.r * 0.4, h.len!, h.r * 0.8);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

// ====================== 浮遊テキスト / ドロップ ======================
export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  t: number;
  big: boolean;
}
const GLYPH: Record<string, string> = {
  "0": "111101101101111", "1": "010110010010111", "2": "111001111100111", "3": "111001111001111", "4": "101101111001001",
  "5": "111100111001111", "6": "111100111101111", "7": "111001001001001", "8": "111101111101111", "9": "111101111001111",
  "+": "000010111010000", "-": "000000111000000",
};
export function drawFloat(ctx: CanvasRenderingContext2D, f: FloatText, camX: number, camY: number) {
  const s = f.big ? 2 : 1;
  const pop = f.t < 0.12 ? -Math.sin((f.t / 0.12) * Math.PI) * 4 : 0;
  const w = f.text.length * 4 * s - s;
  let x = Math.round(f.x - camX - w / 2);
  const y = Math.round(f.y - camY - Math.min(14, f.t * 40) + pop);
  ctx.globalAlpha = f.t > 0.65 ? Math.max(0, 1 - (f.t - 0.65) / 0.25) : 1;
  for (const ch of f.text) {
    const g = GLYPH[ch];
    if (g) {
      ctx.fillStyle = "#12061e";
      for (let i = 0; i < 15; i++) if (g[i] === "1") ctx.fillRect(x + (i % 3) * s - 1, y + Math.floor(i / 3) * s - 1, s + 2, s + 2);
      ctx.fillStyle = f.color;
      for (let i = 0; i < 15; i++) if (g[i] === "1") ctx.fillRect(x + (i % 3) * s, y + Math.floor(i / 3) * s, s, s);
    }
    x += 4 * s;
  }
  ctx.globalAlpha = 1;
}

export interface Pickup {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  t: number;
  kind: "gold" | "potion";
  value: number;
}
export function updatePickups(dt: number, g: Game) {
  const p = g.player;
  g.pickups = g.pickups.filter((it) => {
    it.t += dt;
    it.vz -= 260 * dt;
    it.z = Math.max(0, it.z + it.vz * dt);
    if (it.z === 0 && it.vz < 0) it.vz = -it.vz * 0.45;
    const d = dist(it.x, it.y, p.x, p.y - 4);
    if (it.t > 0.45 && d < 80 && p.state !== "dead") {
      const a = Math.atan2(p.y - 4 - it.y, p.x - it.x);
      const s = 60 + it.t * 180;
      it.x += Math.cos(a) * s * dt;
      it.y += Math.sin(a) * s * dt;
    } else {
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.vx *= 1 - 3 * dt;
      it.vy *= 1 - 3 * dt;
    }
    if (it.t > 0.35 && d < 9) {
      if (it.kind === "gold") {
        p.gold += it.value;
        audio.sfx("pickup");
      } else {
        p.potions += it.value;
        g.toast("薬草の雫を拾った", "#ff9aa8");
        audio.sfx("chest");
      }
      g.particles.burst(it.x, it.y - 4, ["#fff6b0", "#ffffff"], 5, 40);
      return false;
    }
    return it.t < 25;
  });
}
export function drawPickup(ctx: CanvasRenderingContext2D, it: Pickup, camX: number, camY: number) {
  const x = Math.round(it.x - camX), y = Math.round(it.y - camY - it.z);
  shadow(ctx, x, it.y - camY, 3, 1.5, 0.3);
  if (it.kind === "gold") {
    const spin = Math.abs(Math.sin(it.t * 8));
    const w = Math.max(1, Math.round(spin * 5));
    ctx.fillStyle = "#6a3a08";
    ctx.fillRect(x - Math.ceil(w / 2) - 1, y - 7, w + 2, 7);
    ctx.fillStyle = "#ffd040";
    ctx.fillRect(x - Math.floor(w / 2), y - 6, w, 5);
    ctx.fillStyle = "#fff6b0";
    ctx.fillRect(x - Math.floor(w / 2), y - 6, 1, 3);
  } else {
    ctx.fillStyle = "#1a0818";
    ctx.fillRect(x - 4, y - 9, 8, 9);
    ctx.fillStyle = "#ff4a60";
    ctx.fillRect(x - 3, y - 6, 6, 5);
    ctx.fillStyle = "#c8a070";
    ctx.fillRect(x - 1, y - 9, 2, 3);
    ctx.fillStyle = "#ffd0d0";
    ctx.fillRect(x - 2, y - 5, 1, 2);
  }
}

export const enemyTargetOf = (e: Enemy): Target => {
  const c = e.center();
  return { x: c.x, y: c.y, r: e.def.r, mult: 1, owner: e };
};

export const flip = flipCanvas;
export const tileOf = (v: number) => Math.floor(v / TILE);
