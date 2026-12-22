import type { Enemy } from './battle';
import { effect, missile, warning } from './effects';
import { atmosphere, crystal, eclipse, epilogue, landscape } from './environment';
import type { Game } from './game';
import { abs, cos, ellipse, floor, glow, image, round, shadow, sin, spark, type Art, type Ctx } from './paint';
import { canTravel, cleared, quest } from './story';
import { areas, clamp, HEIGHT, WIDTH, type Landmark, type Point, type Zone } from './world';

function exclamation(c: Ctx, x: number, y: number, t: number) {
  c.save();
  c.translate(round(x), round(y + sin(t * 3.2) * 2.25));
  glow(c, 0, -13, 26, '#ffbb32', 0.6 + 0.14 * sin(t * 3.2));
  c.fillStyle = '#402019';
  c.fillRect(-5, -27, 10, 14);
  c.fillRect(-4, -13, 8, 4);
  c.fillRect(-3, -9, 6, 1);
  c.fillRect(-4, -7, 8, 7);
  c.fillStyle = '#eb8110';
  c.fillRect(-4, -26, 8, 12);
  c.fillRect(-3, -14, 6, 4);
  c.fillRect(-3, -6, 6, 5);
  c.fillStyle = '#ffdf13';
  c.fillRect(-4, -26, 7, 11);
  c.fillRect(-3, -15, 5, 3);
  c.fillRect(-2, -12, 4, 1);
  c.fillRect(-3, -6, 5, 4);
  c.fillStyle = '#fff6a6';
  c.fillRect(-3, -26, 6, 2);
  c.fillRect(-3, -24, 2, 8);
  c.fillRect(-2, -6, 3, 2);
  spark(c, 3, -24, Math.max(0, cos(t * 3.2)) ** 5 * 3, '#fff184');
  c.restore();
}

function drawExit(c: Ctx, o: Landmark, t: number, active: boolean) {
  c.save();
  const south = o.y > 500;
  c.translate(o.x, south ? 503 : o.y);
  c.rotate(south ? Math.PI * 0.5 : o.x > 500 ? 0 : Math.PI);
  c.translate(round(sin(t * 3) * 3), 0);
  if (active) glow(c, 0, 0, 25, '#ffc138', 0.68);
  for (const off of [-8, 0]) {
    c.fillStyle = '#502b23';
    for (let i = 0; i <= 4; i++) {
      c.fillRect(off + i * 2, -10 + i * 2, 6, 4);
      c.fillRect(off + i * 2, 6 - i * 2, 6, 4);
    }
    c.fillStyle = active ? '#ffdf53' : '#fff2cf';
    for (let i = 0; i <= 4; i++) {
      c.fillRect(off + i * 2 + 1, -9 + i * 2, 3, 3);
      c.fillRect(off + i * 2 + 1, 6 - i * 2, 3, 3);
    }
  }
  c.restore();
}

function drawObject(c: Ctx, art: Art, g: Game, o: Landmark, active: boolean) {
  const { x, y, id } = o;
  const t = g.ambient;
  if (o.to) {
    if (canTravel(g.p, o.to)) drawExit(c, o, t, active);
    return;
  }
  if (id === 'altar') {
    crystal(c, art, t, g.p.awakened);
    if (active) exclamation(c, x + 31, 99, t);
  }
  if (id === 'chest') {
    const open = g.p.chests.includes(g.p.zone);
    shadow(c, x, y, 20);
    image(c, open ? art.opened : art.chest, x, y);
    if (!open) {
      glow(c, x - 1, y - 14, 19, '#ffd135', 0.27);
      spark(c, x + 12, y - 32, Math.max(0, cos(t * 2.3)) ** 6 * 4, '#ffe08d');
      spark(c, x - 9, y - 20, Math.max(0, cos(t * 2.3 - 1.25)) ** 6 * 3, '#fffdb5');
    }
  }
  if (id === 'sign') {
    shadow(c, x, y, 11);
    image(c, art.sign, x, y + 1);
  }
  if (id === 'lilia') {
    shadow(c, x, y, 18, 5);
    const bob = sin(t * 2.8) > 0.27 ? 1 : 0;
    image(c, art.lilia, x - 4, y + 1, 42, 54 + bob);
    glow(c, x - 19, y - 42 - bob, 14, '#54ffde', 0.4 + 0.28 * sin(t * 3));
    spark(c, x - 19, y - 43 - bob, Math.max(0, sin(t * 3)) * 2, '#b2ffef');
    if (active && g.panel !== 'talk') exclamation(c, x, y - 60, t);
  }
}

function hero(c: Ctx, art: Art, g: Game) {
  const t = g.ambient;
  const { facing, p, battle } = g;
  const side = abs(facing.x) >= abs(facing.y);
  const row = side ? 1 : facing.y < 0 ? 2 : 0;
  const idle = floor(t * 5.3) % 8;
  const blink = t % 4.45 > 4.33;
  const frame = g.moving ? 9 + (floor(g.pace / 8) % 8) : blink ? 8 : idle;
  const x = round(p.x);
  const y = round(p.y);
  const swing = sin((battle.swing / 0.23) * Math.PI);
  shadow(c, x, y, 20, 6);
  c.save();
  c.translate(x + round(swing * facing.x * 5), y + round(swing * facing.y * 4));
  if (side && facing.x > 0) c.scale(-1, 1);
  if (battle.dash > 0 || battle.swing > 0) {
    c.rotate(side ? -0.13 * (swing || 1) : 0.065 * swing);
    c.scale(1, 0.92);
  }
  if (battle.hurt > 0 && floor(t * 16) % 2) c.globalAlpha = 0.48;
  c.drawImage(art.hero, frame * 64, row * 72, 64, 72, -32, -68, 64, 72);
  if (battle.hurt > 0) glow(c, 0, -30, 43, '#ff4629', battle.hurt * 2.3);
  c.restore();
}

function wisp(c: Ctx, g: Game) {
  const t = g.ambient;
  const { x, y } = g.p;
  const r = x > 911 ? -1 : 1;
  const lx = round(x + r * (34 + cos(t * 1.97) * 4));
  const ly = round(y - 48 + sin(t * 3) * 4);
  glow(c, lx, ly, 21, '#18d4ff', 0.53);
  for (const d of [-1, 1]) {
    const step = round(2.4 * sin(t * 18));
    for (let i = 2; i <= 8; i++) {
      const dy = ly - round(i * 0.67) + round(i * 0.16 * step);
      c.fillStyle = '#1589d0';
      c.fillRect(lx + d * i, dy, 1, 4);
      c.fillStyle = i < 6 ? '#adffff' : '#f9ffff';
      c.fillRect(lx + d * i, dy - 1, 1, 3);
    }
    c.fillStyle = '#26d6ff';
    c.fillRect(lx + d * 5 - 1, ly + 2, 3, 3);
    c.fillStyle = '#eeffff';
    c.fillRect(lx + d * 5 - 1, ly + 1, 3, 2);
  }
  c.fillStyle = '#067bc0';
  c.fillRect(lx - 2, ly - 4, 5, 9);
  c.fillRect(lx - 4, ly - 2, 9, 5);
  c.fillStyle = '#27e3ff';
  c.fillRect(lx - 3, ly - 2, 7, 5);
  c.fillRect(lx - 2, ly - 3, 5, 7);
  c.fillStyle = '#fffbca';
  c.fillRect(lx - 1, ly - 3, 3, 5);
  glow(c, lx, ly, 9, '#9ffcff', 0.36);
  spark(c, lx + round(4 * sin(t * 4)), ly + 7 + ((t * 13) % 7), 1, '#44e8ff');
}

function wings(c: Ctx, sprite: HTMLImageElement, x: number, y: number, flap: number, span: number) {
  const w = sprite.width;
  const h = sprite.height;
  const strip = w > 100 ? 3 : 2;
  const left = round(x - w / 2);
  const top = round(y - h);
  for (let n = 0; n < w; n += strip) {
    const offset = round(flap * Math.max(0, 1 - Math.min(n, w - n) / span) ** 1.7);
    c.drawImage(sprite, n, 0, strip, h, left + n, top + offset, strip, h);
  }
}

function enemy(c: Ctx, art: Art, e: Enemy, t: number, targeted: boolean, player: Point) {
  const x = round(e.x);
  const y = round(e.y);
  const dragon = e.kind === 'dragon';
  const bat = e.kind === 'bat';
  const bounce = bat
    ? 14 + round(sin(e.hop) * 4)
    : dragon
      ? 14 + round(sin(t * 3) * 5)
      : round(Math.max(0, sin(e.hop)) * (e.awake ? 11 : 4));
  shadow(c, x, y, e.radius, dragon ? 15 : 5);
  if (targeted) {
    ellipse(c, x, y, e.radius + 7, (e.radius + 7) * 0.41, '#fff397', 1.6);
    ellipse(c, x, y, e.radius + 10, (e.radius + 10) * 0.41, '#ffc74a', 1);
  }
  const angry = e.casting > 0;
  if (angry) glow(c, x, y - 19, e.radius * 2, '#ff4b34', 0.9);
  const dx = e.flash > 0 ? round(3 * cos(t * 111)) : 0;
  const top = y - bounce;
  const abovePlayer = dragon && player.y < y && y - player.y < 169 && abs(x - player.x) < 105;
  c.globalAlpha = abovePlayer ? 0.49 : e.flash > 0.05 ? 0.63 : 1;
  if (dragon) {
    wings(c, art.dragon, x + dx, top, round(sin(t * 3) * 22), 84);
    glow(c, x, top - 69, 26, '#ff4b20', angry ? 1 : 0.35 + sin(t * 6) * 0.2);
    for (const side of [-1, 1]) glow(c, x + side * 5, top - 110, 6, '#ff2b11', 0.9);
    if (angry) spark(c, x, top - 69, 5, '#ff9864');
  } else if (bat) {
    wings(c, art.bat, x + dx, top, round(sin(t * 17 + e.id) * 12), 22);
  } else {
    const scale = e.id === 3 ? 1.28 : 1;
    const squash = round(sin(e.hop) * 3);
    image(c, art.slime, x + dx, top, 34 * scale - squash, 36 * scale + squash);
  }
  c.globalAlpha = 1;
  if (e.flash > 0) glow(c, x, top - e.radius, e.radius * 1.74, '#fffdec', e.flash * 6);
  if (!dragon && (e.hp < e.max || targeted)) {
    const barY = top - (bat ? 36 : e.id === 3 ? 57 : 47);
    c.fillStyle = '#201226';
    c.fillRect(x - 17, barY, 34, 5);
    c.fillStyle = '#ed5251';
    c.fillRect(x - 16, barY + 1, round((32 * e.hp) / e.max), 3);
    c.fillStyle = '#ffa570';
    c.fillRect(x - 16, barY + 1, round((32 * e.hp) / e.max), 1);
  }
}

export class WorldRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: Ctx;
  private art: Art;
  private cx = 0;
  private cy = 0;
  private lastZone?: Zone;

  constructor(canvas: HTMLCanvasElement, art: Art) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.art = art;
    this.resize();
  }

  resize() {
    const ratio = this.canvas.clientWidth / this.canvas.clientHeight || 16 / 9;
    const extra = ratio <= 1 ? 84 : 0;
    this.canvas.height = Math.max(447, Math.min(HEIGHT + extra, round(WIDTH / ratio)));
    this.canvas.width = clamp(round(this.canvas.height * ratio), 295, WIDTH);
    this.ctx.imageSmoothingEnabled = false;
    this.lastZone = undefined;
  }

  toWorld(pos: Point) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((pos.x - rect.left) * this.canvas.width) / rect.width + this.cx,
      y: ((pos.y - rect.top) * this.canvas.height) / rect.height + this.cy,
    };
  }

  private track(p: Point, zone: Zone, dt: number) {
    const { width: w, height: h } = this.canvas;
    const follow = this.lastZone !== zone ? 1 : 1 - Math.exp(-11 * dt);
    this.lastZone = zone;
    const targetX = clamp(p.x - w / 2, 0, WIDTH - w);
    const targetY = h > HEIGHT ? (HEIGHT - h) / 2 : (HEIGHT - h) * clamp(0.24 + (p.y - 399) / 150, 0, 1);
    this.cx += (targetX - this.cx) * follow;
    this.cy += (targetY - this.cy) * follow;
  }

  draw(g: Game, dt: number) {
    const c = this.ctx;
    const art = this.art;
    const p = g.p;
    const zone = p.zone;
    const t = g.ambient;
    const b = g.battle;
    if (g.panel === 'victory') {
      epilogue(c, art, t);
      return;
    }
    this.track(p, zone, dt);
    const shake = g.settings.shake && !g.panel ? g.shake : 0;
    c.save();
    c.translate(round(-this.cx + sin(t * 116) * shake), round(-this.cy + cos(t * 97) * shake));
    if (this.canvas.height > HEIGHT) {
      c.save();
      c.scale(1, -1);
      c.drawImage(art[zone], 0, 0);
      c.drawImage(art[zone], 0, -HEIGHT * 2);
      c.restore();
    }
    landscape(c, art, zone, t);
    if (b.eclipse) eclipse(c, t, b.eclipse);
    for (const w of b.warnings) warning(c, w);
    const target = quest(p).target;
    const objects: { y: number; draw: () => void }[] = [{ y: p.y, draw: () => hero(c, art, g) }];
    for (const o of areas[zone]) {
      const active = o.id === target || (o.id === 'east' && target === 'west' && !cleared(p, 'cavern'));
      objects.push({
        y: o.y,
        draw: () => {
          const overlaps = o.y > p.y && o.y - p.y < o.h && abs(p.x - o.x) < o.w * 0.7;
          if (overlaps && !o.to) c.globalAlpha = 0.45;
          drawObject(c, art, g, o, active);
          c.globalAlpha = 1;
        },
      });
    }
    for (const e of b.enemies) objects.push({ y: e.y, draw: () => enemy(c, art, e, t, b.target === e, p) });
    for (const f of g.effects) if (f.kind === 'ghost') effect(c, art, f);
    objects.sort((a, b) => a.y - b.y).forEach((v) => v.draw());
    if (zone === 'sanctum') wisp(c, g);
    for (const s of b.shots) missile(c, art, s);
    for (const f of g.effects) if (f.kind !== 'ghost') effect(c, art, f);
    atmosphere(c, zone, t);
    c.restore();
    if (b.hurt > 0 && !g.panel) {
      c.fillStyle = `rgba(255,41,29,${b.hurt * 0.71})`;
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    if (g.fade > 0) {
      c.fillStyle = `rgba(4,9,25,${g.fade * 2})`;
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
}
