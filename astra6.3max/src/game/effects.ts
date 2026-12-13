import type { Missile, Warning } from './battle';
import type { Effect } from './game';
import { cos, ellipse, glow, image, round, sin, spark, tau, type Art, type Ctx, type Sprite } from './paint';

export function warning(c: Ctx, w: Warning) {
  const f = 1 - w.remaining / w.time;
  ellipse(c, w.x, w.y, w.size, w.size * 0.74, '#e125314f');
  ellipse(c, w.x, w.y, w.size, w.size * 0.74, '#ff401f', 2);
  ellipse(c, w.x, w.y, w.size * f, w.size * 0.74 * f, '#ff672677');
  ellipse(c, w.x, w.y, w.size * f, w.size * 0.74 * f, '#ffe988', 1.3);
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8 + f;
    c.fillStyle = '#fff8aa';
    c.fillRect(round(w.x + cos(a) * w.size) - 1, round(w.y + sin(a) * w.size * 0.74) - 1, 3, 3);
  }
  if (w.time >= 1 && w.remaining < 0.46) {
    const h = w.remaining * 920;
    const x = round(w.x + 0.43 * h);
    const y = round(w.y - h);
    glow(c, x, y, 54, '#fa3914', 0.86);
    for (let i = 18; i >= 0; i--) {
      const r = round(11 - i * 0.46);
      const dx = round(x + i * 2.64 + sin(f * 21 + i * 4) * 0.41 * i);
      const dy = round(y - i * 6);
      c.fillStyle = i % 2 ? '#ff8034ce' : '#ef3b27dd';
      c.fillRect(dx - r, dy - r, r * 2, r * 2);
      c.fillStyle = '#fff597';
      c.fillRect(dx - r * 0.45, dy - r * 0.45, r, r);
    }
    spark(c, x, y, 7, '#ffdd64');
  }
}

export function missile(c: Ctx, art: Art, m: Missile) {
  const x = round(m.x);
  const y = round(m.y) - 20;
  const dx = cos(m.dir);
  const dy = sin(m.dir);
  glow(c, x, y, 33, m.color, 0.74);
  for (let i = 8; i > 0; i--) {
    c.fillStyle = m.color;
    c.globalAlpha = 0.84 - i * 0.085;
    c.fillRect(round(x - dx * 4 * i) - 2, round(y - dy * 4 * i + sin(m.life * 26 + i) * 2) - 2, 10 - i, 10 - i);
  }
  c.globalAlpha = 1;
  if (m.friendly) {
    c.save();
    c.translate(x, y);
    c.rotate(m.dir + Math.PI * 1.25);
    image(c, art.magic, 4, 8);
    c.restore();
  } else {
    ellipse(c, x, y, 8, 8, m.color);
    ellipse(c, x, y, 5, 5, '#fff4cc');
    spark(c, x, y, 4, '#fffcd1');
  }
}

function magicCircle(c: Ctx, r: number, hue: string, t: number) {
  ellipse(c, 0, 0, r, r * 0.5, hue, 1.5);
  ellipse(c, 0, 0, r * 0.83, r * 0.42, hue, 1);
  c.strokeStyle = '#fffbcd';
  c.lineWidth = 1.1;
  c.beginPath();
  for (let j = 0; j <= 5; j++) {
    const a = (j * tau * 2) / 5 + t;
    c.lineTo(r * 0.83 * cos(a), r * 0.42 * sin(a));
  }
  c.stroke();
  for (let j = 0; j < 10; j++) {
    const a = t + (j * tau) / 10;
    spark(c, cos(a) * r, sin(a) * r * 0.5, 2, hue);
  }
}

function slash(c: Ctx, f: Effect, t: number) {
  const side = f.variant === 1 ? -1 : 1;
  const full = f.variant === 2;
  const arc = (full ? tau : 3.84) * side;
  const head = f.angle - arc / 2 + arc * (1 - (1 - t) ** 2);
  const tail = head - arc * Math.min(0.74, t * 3);
  const r = f.size * (0.84 + t * 0.23);
  c.translate(0, -22);
  c.scale(1, 0.74);
  c.globalAlpha = Math.min(1, (1 - t) * 3.6);
  // Narrow at the tail so the sweep reads as a crescent even on a still frame.
  for (let j = 0; j < 4; j++) {
    const size = r + 3 - j * 4;
    c.beginPath();
    c.arc(0, 0, size, tail, head, side < 0);
    for (let i = 0; i <= 28; i++) {
      const s = i / 28;
      const d = size - (j === 1 ? 8 : 5) * (1 - s ** 1.4);
      const a = head + (tail - head) * s;
      c.lineTo(cos(a) * d, sin(a) * d);
    }
    c.fillStyle = [f.color + 'a0', f.color, '#fffff3', f.color + '88'][j];
    c.fill();
  }
  for (let j = 0; j < 16; j++) {
    const length = r + sin(j * 24) * 12;
    const a = tail + ((head - tail) * j) / 16;
    c.fillStyle = '#ffffff';
    c.fillRect(round(cos(a) * length), round(sin(a) * length), 2, 2);
  }
  c.rotate(head);
  glow(c, r - 8, 0, 28, f.color, 0.81);
  c.fillStyle = '#1c2443';
  c.fillRect(8, -3, 23, 6);
  c.fillStyle = '#ffad32';
  c.fillRect(8, -2, 4, 4);
  c.fillStyle = '#8a421c';
  c.fillRect(21, -11, 6, 22);
  c.fillStyle = '#ffda6a';
  c.fillRect(22, -10, 4, 20);
  c.fillStyle = '#9ddcff';
  c.fillRect(26, -4, r - 33, 8);
  c.fillStyle = '#ffffff';
  c.fillRect(26, -4, r - 33, 4);
  for (let i = 0; i < 4; i++) c.fillRect(r - 7 + i * 2, -4 + i, 2, 8 - i * 2);
  spark(c, r, 0, 7, f.color);
}

function offering(c: Ctx, art: Art, t: number) {
  if (t < 0.68) {
    const phase = t / 0.68;
    const radius = (1 - phase ** 3) * 106;
    magicCircle(c, 114, '#8fffff', phase * 2);
    for (const sign of [-1, 1]) {
      const a = phase * 3.9 * Math.PI;
      const x = sign * cos(a) * radius;
      const y = -64 + sin(a) * sign * radius * 0.4;
      const color = sign > 0 ? '#ffe154' : '#c476ff';
      glow(c, x, y, 28, color, 0.8);
      image(c, sign > 0 ? art.sun : art.moon, x, y + 14, 28, 28);
      for (let j = 1; j <= 10; j++) {
        const da = a - j * 0.095;
        spark(c, sign * cos(da) * radius, -64 + sin(da) * sign * radius * 0.4, 3 - j * 0.23, color);
      }
    }
  } else {
    const pulse = (t - 0.68) / 0.32;
    c.globalAlpha = 1 - pulse;
    glow(c, 0, -58, 345, '#a9fbff', 1.16);
    glow(c, 0, -50, 55, '#79ffff', 1, 344);
    const r = 30 + pulse * 348;
    ellipse(c, 0, -60, r, r * 0.86, '#fffffb', 6 * (1 - pulse));
    ellipse(c, 0, -60, r * 0.7, r * 0.58, '#64fffa', 3);
    for (let i = 0; i < 20; i++)
      spark(c, r * cos((tau * i) / 20), -62 + r * sin((tau * i) / 20) * 0.85, 6 * (1 - pulse), '#ffffcb');
  }
}

export function effect(c: Ctx, art: Art, f: Effect) {
  const t = f.age / f.duration;
  const eased = 1 - (1 - t) ** 3;
  const r = eased * f.size;
  const light = Math.min(1, (1 - t) * 2);
  const a = f.angle;
  c.save();
  c.translate(round(f.x), round(f.y));
  switch (f.kind) {
    case 'point':
      c.globalAlpha = light;
      ellipse(c, 0, 0, 6 + r, 3 + r * 0.45, '#fffdec', 1.4);
      ellipse(c, 0, 0, 5, 3, '#fff2a8');
      glow(c, 0, 0, 21, '#fff68f', 0.68, 10);
      break;
    case 'mote':
      c.globalAlpha = light;
      c.fillStyle = f.color;
      c.fillRect(0, 0, round(f.size), round(f.size));
      if (f.size > 2) glow(c, 0, 0, 8, f.color, 0.8);
      break;
    case 'dust':
      c.globalAlpha = 0.46 * (1 - t);
      ellipse(c, 3, -t * 5, r, r * 0.64, '#fff5cd');
      ellipse(c, -5, -t * 9, r * 0.65, r * 0.49, '#f2f5ca');
      break;
    case 'ghost': {
      const side = Math.abs(cos(a)) > 0.59;
      const row = side ? 1 : sin(a) > 0 ? 0 : 2;
      c.globalAlpha = 0.52 * (1 - t);
      c.globalCompositeOperation = 'lighter';
      c.scale(side && cos(a) > 0 ? -1 : 1, 1);
      c.drawImage(art.hero, 10 * 64, row * 72, 64, 72, -32, -68, 64, 72);
      glow(c, 0, -25, 32, '#5afff2', 0.64);
      break;
    }
    case 'number': {
      c.globalAlpha = Math.min(1, (1 - t) * 4.3);
      c.font = `bold ${round(f.size * (1 + sin(t * 6) * 0.1))}px Orbit, sans-serif`;
      c.textAlign = 'center';
      const h = -round(22 * eased + 15 * t);
      c.strokeStyle = '#1d152e';
      c.lineWidth = 3;
      c.strokeText(f.text, 0, h);
      c.fillStyle = f.color;
      c.fillText(f.text, 0, h);
      break;
    }
    case 'rise': {
      const y = -round(48 + 39 * eased);
      c.globalAlpha = Math.min(1, 4 * (1 - t));
      glow(c, 0, y, 34, '#ffdc77', 0.8);
      image(c, art[f.text as Sprite], 0, y + 12);
      spark(c, 9, y - 10, 4 * eased, '#fff5ae');
      break;
    }
    case 'slash':
      slash(c, f, t);
      break;
    case 'offering':
      offering(c, art, t);
      break;
    case 'circle':
      c.globalAlpha = light;
      glow(c, 0, 0, r * 1.35, f.color, 0.56, r * 0.7);
      magicCircle(c, r, f.color, t * 1.3);
      break;
    case 'nova':
      c.globalAlpha = light;
      glow(c, 0, -18, r * 1.54, f.color, 1.32);
      magicCircle(c, r, f.color, t);
      for (let i = 0; i < 8; i++) {
        const px = r * 0.8 * cos((i * tau) / 8);
        const py = r * 0.53 * sin((i * tau) / 8);
        const h = round(f.size * sin(t * Math.PI) * (0.8 + 0.53 * sin(i * 3.5)));
        c.fillStyle = f.color + 'a9';
        c.fillRect(round(px), round(py - h), 2, h);
        spark(c, px, py - h, 3, f.color);
      }
      break;
    case 'impact':
      c.globalAlpha = light;
      glow(c, 0, -14, f.size * 1.52, '#ff5b1b', 0.92);
      ellipse(c, 0, 0, r, r * 0.74, '#fff3ae', 3);
      for (let i = 0; i < 14; i++) {
        const h = sin(t * Math.PI) * f.size * (0.7 + cos(i * 2.5) * 0.64);
        const x = round(sin(i * 73) * r * 0.84);
        c.fillStyle = i % 3 ? '#ff7e4c' : '#ffed97';
        c.fillRect(x, -round(h), 3, round(h));
      }
      break;
  }
  c.restore();
}
