import type { Game } from './game';
import { stats } from './story';
import { clamp, distance, spawns, walkable, type Point } from './world';

export const skills = ['blade', 'magic', 'wing', 'potion'] as const;
export type Skill = (typeof skills)[number];
export const cooldown: Record<Skill, number> = { blade: 0.34, magic: 1.6, wing: 0.92, potion: 1.2 };
export const spellCost = 16;
export type Enemy = Point & {
  id: number;
  kind: 'bat' | 'slime' | 'dragon';
  max: number;
  hp: number;
  radius: number;
  cooldown: number;
  flash: number;
  casting: number;
  turns: number;
  hop: number;
  awake: boolean;
};

export type Missile = Point & {
  dir: number;
  life: number;
  speed: number;
  color: string;
  damage: number;
  enemy?: Enemy;
  friendly: boolean;
};

export type Warning = Point & { size: number; remaining: number; time: number; damage: number };

export class Battle {
  private g: Game;
  enemies: Enemy[] = [];
  shots: Missile[] = [];
  warnings: Warning[] = [];
  timers = { blade: 0, magic: 0, wing: 0, potion: 0 };
  target?: Enemy;
  dash = 0;
  dashAngle = 0;
  invincible = 0;
  hurt = 0;
  swing = 0;
  combo = 0;
  eclipse = 0;
  enraged = false;
  private lastBlade = -10;
  private nextTrail = 0;

  constructor(game: Game) {
    this.g = game;
  }

  reset() {
    const p = this.g.p;
    this.target = undefined;
    this.enemies = [];
    this.shots = [];
    this.warnings = [];
    this.dash = this.hurt = this.swing = this.eclipse = 0;
    this.enraged = false;
    this.lastBlade = -10;
    this.invincible = 0.8;
    this.timers = { blade: 0, magic: 0, wing: 0, potion: 0 };
    spawns[p.zone].forEach((location, id) => {
      if (p.defeated[p.zone].includes(id)) return;
      const kind = p.zone === 'grove' ? 'slime' : p.zone === 'cavern' ? 'bat' : 'dragon';
      const hp = kind === 'dragon' ? 1480 : kind === 'bat' ? 85 : id === 3 ? 108 : 70;
      this.enemies.push({
        ...location,
        id,
        kind,
        hp,
        max: hp,
        radius: kind === 'dragon' ? 58 : 17,
        cooldown: 0.95 + id * 0.33,
        flash: 0,
        casting: 0,
        turns: 0,
        hop: id * 2,
        awake: kind === 'dragon',
      });
    });
  }

  nearest(range = 1000) {
    let nearest: Enemy | undefined;
    for (const enemy of this.enemies) {
      const d = distance(this.g.p, enemy) - enemy.radius;
      if (d < range && enemy.hp > 0) {
        nearest = enemy;
        range = d;
      }
    }
    return nearest;
  }

  use(skill: Skill) {
    if (this.timers[skill] > 0 || this.dash > 0) return;
    const g = this.g;
    const p = g.p;
    const power = stats(p).attack;
    if (skill === 'potion') {
      if (!g.consume('potion')) return;
    } else if (skill === 'wing') {
      const move = g.direction();
      const facing = move.x || move.y ? move : g.facing;
      this.dashAngle = Math.atan2(facing.y, facing.x);
      this.dash = 0.17;
      this.invincible = 0.36;
      this.nextTrail = 0;
      this.target = undefined;
      g.stopWalking();
      g.sound.play('dash');
      g.burst(p, '#84ffeb', 12, 80);
    } else if (skill === 'blade') {
      const now = g.time;
      this.swing = 0.23;
      this.combo = now - this.lastBlade < 0.77 ? (this.combo + 1) % 3 : 0;
      this.lastBlade = now;
      const finisher = this.combo === 2;
      const range = finisher ? 85 : 68;
      const aim = this.nearest(range + 12);
      if (aim) g.face(aim.x - p.x, aim.y - p.y);
      const angle = Math.atan2(g.facing.y, g.facing.x);
      g.effect('slash', p, {
        angle,
        size: range,
        color: finisher ? '#ffe987' : '#8eecff',
        duration: 0.235,
        variant: this.combo,
      });
      g.sound.play('slash');
      for (const enemy of this.enemies) {
        const delta = Math.atan2(enemy.y - p.y, enemy.x - p.x) - angle;
        if (distance(p, enemy) <= range + enemy.radius && (finisher || Math.cos(delta) >= -0.3)) {
          this.hit(enemy, Math.round(power * [1, 1.14, 1.72][this.combo]), finisher);
          p.mp = Math.min(stats(p).mp, p.mp + 3);
        }
      }
    } else {
      if (p.mp < spellCost) {
        g.toast('MPが足りない', 'ether');
        return;
      }
      p.mp -= spellCost;
      const enemy = this.target ?? this.nearest(365);
      if (enemy) g.face(enemy.x - p.x, enemy.y - p.y);
      const dir = Math.atan2(g.facing.y, g.facing.x);
      this.shots.push({
        x: p.x,
        y: p.y,
        friendly: true,
        dir,
        speed: 380,
        enemy,
        life: 1.2,
        color: '#c893ff',
        damage: power * 3,
      });
      g.sound.play('cast');
      g.effect('circle', p, { size: 54, color: '#bba1ff', duration: 0.48 });
      g.burst({ x: p.x, y: p.y - 17 }, '#cd89ff', 16, 55);
    }
    this.timers[skill] = cooldown[skill];
  }

  private hit(enemy: Enemy, amount: number, crit: boolean) {
    if (enemy.hp <= 0) return;
    const g = this.g;
    enemy.hp -= amount;
    enemy.awake = true;
    enemy.flash = 0.13;
    const spot = { x: enemy.x, y: enemy.y - (enemy.kind === 'dragon' ? 106 : 42) };
    g.number(spot, `${amount}`, crit ? '#ffdf72' : '#ffffff', crit);
    g.burst({ x: spot.x, y: spot.y + 16 }, crit ? '#ffe37d' : '#abf7ff', 12, 115);
    g.shake = Math.max(g.shake, crit ? 3.1 : 1.45);
    g.sound.play('hit');
    if (enemy.hp > 0) {
      if (enemy.kind === 'dragon' && !this.enraged && enemy.hp < enemy.max * 0.5) this.eclipseAttack(enemy);
      return;
    }
    const boss = enemy.kind === 'dragon';
    const color = boss ? '#ffcb74' : enemy.kind === 'bat' ? '#bc89fc' : '#b4ff88';
    g.burst(spot, color, boss ? 100 : 24, boss ? 240 : 90);
    g.effect('nova', enemy, { color, size: boss ? 167 : 32, duration: boss ? 1.6 : 0.45 });
    this.enemies = this.enemies.filter((v) => v !== enemy);
    if (enemy === this.target) this.target = undefined;
    if (!this.enemies.length) {
      this.warnings.length = 0;
      this.shots.length = 0;
      this.enraged = false;
    }
    g.reward(enemy);
  }

  private damage(amount: number) {
    const g = this.g;
    if (this.invincible > 0 || g.p.hp <= 0) return;
    g.p.hp = Math.max(0, g.p.hp - amount);
    this.hurt = 0.23;
    this.invincible = 0.79;
    g.shake = 3.5;
    g.sound.play('hurt');
    g.number({ x: g.p.x, y: g.p.y - 62 }, `-${amount}`, '#ff8669', true);
    g.burst({ x: g.p.x, y: g.p.y - 20 }, '#ff694e', 9, 112);
    if (g.p.hp === 0) {
      g.sound.play('fall');
      g.open('lost');
    }
  }

  private warn(point: Point, size: number, time: number, damage: number) {
    this.warnings.push({ x: point.x, y: point.y, size, remaining: time, time, damage });
  }

  private eclipseAttack(dragon: Enemy) {
    this.enraged = true;
    this.shots = this.shots.filter((s) => s.friendly);
    this.warnings.length = 0;
    this.g.sound.play('roar');
    this.g.shake = 4;
    dragon.casting = 0.93;
    dragon.turns = 1;
    dragon.cooldown = 2.15;
    this.g.effect('nova', { x: dragon.x, y: dragon.y - 70 }, { color: '#ff7743', size: 136, duration: 1.05 });
    const p = this.g.p;
    this.warn(p, 64, 1.47, 28);
    for (let i = 0; i < 6; i++) {
      const dir = (Math.PI * i) / 3;
      this.warn({ x: p.x + Math.cos(dir) * 134, y: p.y + Math.sin(dir) * 119 }, 42, 1.65 + 0.05 * i, 22);
    }
  }

  private volley(e: Enemy, count: number, step: number) {
    const dragon = e.kind === 'dragon';
    const a = Math.atan2(this.g.p.y - e.y, this.g.p.x - e.x);
    for (let i = 0; i < count; i++) {
      this.shots.push({
        x: e.x,
        y: e.y,
        dir: a + step * (i - (count - 1) / 2),
        life: 3.1,
        damage: dragon ? 18 : 11,
        color: dragon ? '#ff8155' : '#e096ff',
        speed: dragon ? 168 : 117,
        friendly: false,
      });
    }
    this.g.sound.play('warn');
  }

  private updateEnemy(e: Enemy, dt: number) {
    const g = this.g;
    const p = g.p;
    const range = distance(p, e);
    const dragon = e.kind === 'dragon';
    const bat = e.kind === 'bat';
    const angry = this.enraged;
    e.hop += dt * (e.awake ? 8.4 : 3.4);
    e.flash = Math.max(0, e.flash - dt);
    if (!e.awake && range < (bat ? 272 : 228)) e.awake = true;
    if (!e.awake) return;
    e.cooldown -= dt;
    if (e.casting > 0) {
      e.casting -= dt;
      if (e.casting <= 0) {
        if (bat) this.volley(e, 1, 0);
        if (dragon && e.turns % 2 === 0) this.volley(e, angry ? 9 : 5, 0.42);
      }
      return;
    }
    if (dragon) {
      e.x += clamp(p.x - e.x, -60, 60) * dt;
      e.y += clamp(p.y - e.y - 65, -42, 42) * dt;
      e.y = clamp(e.y, 288, 376);
      e.x = clamp(e.x, 225, 735);
      if (e.cooldown <= 0) {
        e.turns++;
        e.cooldown = angry ? 1.42 : 1.88;
        e.casting = 0.72;
        if (e.turns % 2) {
          this.warn(p, 62, 1.02, 26);
          if (angry) {
            this.warn({ x: p.x - 120, y: p.y }, 52, 1.15, 22);
            this.warn({ x: p.x + 120, y: p.y }, 52, 1.15, 22);
          }
          g.sound.play('warn');
        }
      }
      return;
    }
    const dir = Math.atan2(p.y - e.y, p.x - e.x);
    if (range > (bat ? 126 : 32) && e.flash < 0.05) {
      const speed = dt * (bat ? 50 : 42 + Math.sin(e.hop) * 24);
      const dx = Math.cos(dir) * speed;
      const dy = Math.sin(dir) * speed;
      if (walkable(p.zone, e.x + dx, e.y)) e.x += dx;
      if (walkable(p.zone, e.x, e.y + dy)) e.y += dy;
    }
    for (const other of this.enemies) {
      if (other === e || distance(e, other) > 40) continue;
      const away = Math.atan2(e.y - other.y, e.x - other.x);
      const x = e.x + Math.cos(away) * dt * 21;
      const y = e.y + Math.sin(away) * dt * 21;
      if (walkable(p.zone, x, y)) {
        e.x = x;
        e.y = y;
      }
    }
    if (range < (bat ? 235 : 54) && e.cooldown <= 0) {
      e.turns++;
      e.casting = bat ? 0.64 : 0.53;
      e.cooldown = bat ? 2.45 : 2;
      if (!bat) this.warn(p, 45, 0.58, 12);
    }
  }

  private updateShot(s: Missile, dt: number) {
    s.life -= dt;
    if (s.friendly && s.enemy && s.enemy.hp > 0) s.dir = Math.atan2(s.enemy.y - s.y, s.enemy.x - s.x);
    s.x += Math.cos(s.dir) * s.speed * dt;
    s.y += Math.sin(s.dir) * s.speed * dt;
    if (s.friendly) {
      if (this.enemies.some((e) => distance(s, e) < e.radius + 11) || s.life <= 0) {
        this.g.burst({ ...s, y: s.y - 22 }, '#dfb8ff', 32, 165);
        this.g.effect('nova', s, { color: s.color, size: 78, duration: 0.48 });
        for (const enemy of this.enemies) {
          if (distance(s, enemy) < enemy.radius + 80) this.hit(enemy, s.damage, true);
        }
        s.life = 0;
      }
    } else if (distance(s, this.g.p) < 22) {
      s.life = 0;
      this.damage(s.damage);
    }
  }

  tick(dt: number) {
    const g = this.g;
    this.eclipse = clamp(this.eclipse + (this.enraged ? dt * 1.3 : -dt * 0.55), 0, 1);
    for (const key of skills) this.timers[key] = Math.max(0, this.timers[key] - dt);
    this.invincible = Math.max(0, this.invincible - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.swing = Math.max(0, this.swing - dt);
    if (this.dash > 0) {
      const stride = 625 * Math.min(dt, this.dash);
      this.dash -= dt;
      this.nextTrail -= dt;
      if (this.nextTrail <= 0) {
        g.effect('ghost', g.p, { duration: 0.24, angle: this.dashAngle });
        this.nextTrail = 0.024;
      }
      g.moveBy(Math.cos(this.dashAngle) * stride, Math.sin(this.dashAngle) * stride);
    }
    if (g.keys.has('blade') || g.holdAttack || (this.target && distance(this.target, g.p) < this.target.radius + 63))
      this.use('blade');
    for (const e of this.enemies) this.updateEnemy(e, dt);
    for (const s of this.shots) this.updateShot(s, dt);
    this.shots = this.shots.filter((s) => s.life > 0);
    for (const w of this.warnings) {
      w.remaining -= dt;
      if (w.remaining > 0) continue;
      if (distance(w, g.p) < w.size) this.damage(w.damage);
      g.effect('impact', w, { color: '#ff7845', duration: 0.42, size: w.size });
      g.burst(w, '#ffad60', 11, 120);
    }
    this.warnings = this.warnings.filter((w) => w.remaining > 0);
  }
}
