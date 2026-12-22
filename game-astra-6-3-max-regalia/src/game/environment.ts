import { abs, cos, glow, image, rand, round, sin, spark, type Art, type Ctx } from './paint';
import type { Zone } from './world';

function ripple(c: Ctx, x: number, y: number, r: number, phase: number) {
  const s = 0.38 + phase * 0.73;
  c.strokeStyle = `rgba(208,255,255,${0.55 * (1 - phase)})`;
  c.lineWidth = 1;
  c.beginPath();
  c.ellipse(x, y, r * s, r * s * 0.38, 0, phase, phase + 2.24);
  c.stroke();
  c.beginPath();
  c.ellipse(x, y, r * s, r * s * 0.38, 0, phase + 3, phase + 5.87);
  c.stroke();
}

function waterfall(c: Ctx, bg: HTMLImageElement, t: number, x: number, y: number, w: number, h: number, dx: number) {
  c.save();
  c.beginPath();
  c.moveTo(x - w / 2, y);
  c.lineTo(x + w / 2, y);
  c.lineTo(x + dx + w / 2 + 3, y + h);
  c.lineTo(x + dx - w / 2 - 3, y + h);
  c.closePath();
  c.clip();
  // Shift strips of the painted water, then overlay faster, broken strands of foam.
  for (let j = 4; j < h - 4; j += 3) {
    const offset = round(3 * sin(j * 0.15 - t * 13) + sin(j * 0.38 - t * 22));
    c.drawImage(bg, x - w, y + j + offset, w * 2, 3, x - w, y + j, w * 2, 3);
  }
  for (let i = 0; i < w * 1.4; i++) {
    const a = rand(i + 8);
    const v = (t * (1.18 + a * 0.82) + rand(i)) % 1;
    const head = v * (h + 28);
    const len = a * 19 + 6;
    const side = (rand(i + 33) - 0.5) * (w + 4 * v);
    const left = side + x + round(sin(v * 8 + i)) + v * dx;
    c.globalAlpha = 0.09 + a * 0.44;
    c.strokeStyle = i % 3 ? '#dcfffc' : '#23c6ed';
    c.lineWidth = i % 4 === 0 ? 2 : 1;
    c.beginPath();
    c.moveTo(round(left), y + round(head));
    c.lineTo(round(left - (dx * len) / h), y + round(head - len));
    c.stroke();
  }
  c.restore();
  const bottom = y + h;
  const mid = x + dx;
  glow(c, mid, bottom, w * 1.98, '#6deaff', 0.2, w);
  for (let n = 0; n < 3; n++) ripple(c, mid, bottom + 6, w * 1.25, (t * 0.73 + n / 3) % 1);
  for (let i = 0; i < w; i++) {
    const p = (rand(i) * 2 + t * (1.1 + rand(i + 7))) % 1;
    const px = mid + (rand(i + 16) - 0.5) * w * (1.2 + 0.65 * p);
    const py = bottom - sin(p * Math.PI) * (4 + 10 * rand(i + 274)) + 7 * p;
    const size = round(1 + 1.6 * rand(i + 8));
    c.fillStyle = i % 3 ? '#effffed8' : '#aaf7ffb5';
    c.fillRect(round(px), round(py), size, size);
  }
}

function waterLight(c: Ctx, t: number, x: number, y: number, spread: number) {
  for (let i = 0; i < 24; i++) {
    const f = i * 17 + x;
    const v = Math.max(0, sin(t * (1.9 + rand(f) * 2) + f));
    if (v < 0.24) continue;
    const lx = x + round((rand(f + 66) - 0.5) * spread + sin(t * 2 + f) * 5);
    const ly = y + round((rand(f + 2) - 0.5) * 38 + cos(t + f));
    if (i % 7 === 1) spark(c, lx, ly, v ** 4 * 3, '#c7ffff');
    else {
      c.fillStyle = `rgba(190,255,254,${v * 0.74})`;
      c.fillRect(lx, ly, round(v * (3 + rand(i) * 7)), 1);
    }
  }
}

function wind(c: Ctx, bg: HTMLImageElement, t: number, x: number, y: number, w: number, h: number, amplitude = 1.4) {
  for (let j = 1; j < h - 1; j += 3) {
    const delta = round(sin((j / h) * Math.PI) * amplitude * sin(t * 2.2 + j * 0.05 + x));
    if (delta) c.drawImage(bg, x + 2, y + j, w - 4, 3, x + 2 + delta, y + j, w - 4, 3);
  }
}

function sunBeams(c: Ctx, t: number, x: number, warm: boolean) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const colors = warm ? '255,153,46' : '255,221,127';
  for (let i = 0; i < 12; i++) {
    const b = rand(i + 88);
    const l = x + b * 230 + sin(t * 0.27 + i * 24) * 14;
    const a = 118 + 156 * b;
    const w = (i % 4 === 0 ? 52 : 9) * (rand(i + 55) + 0.45);
    const h = 318 + 170 * rand(i + 62);
    const gradient = c.createLinearGradient(l, 0, l + a, h);
    const alpha = (0.048 + 0.025 * sin(t * 0.49 + i * 1.85)) * (i % 2 ? 1.38 : 1);
    gradient.addColorStop(0, `rgba(${colors},${alpha * 0.7})`);
    gradient.addColorStop(0.42, `rgba(${colors},${alpha})`);
    gradient.addColorStop(1, `rgba(${colors},0)`);
    c.fillStyle = gradient;
    c.beginPath();
    c.moveTo(l, 0);
    c.lineTo(l + w * 0.52, 0);
    c.lineTo(l + a + w * 1.4, h);
    c.lineTo(l + a, h);
    c.fill();
  }
  c.restore();
  glow(c, x + 104, 45, 228, '#ffe68e', 0.14 + sin(t * 0.64) * 0.035);
}

function butterfly(c: Ctx, x: number, y: number, t: number, shade: string, tip: string) {
  const a = 0.54 + 0.46 * cos(t * 14);
  const w = round(1 + 3 * a);
  x = round(x);
  y = round(y);
  c.fillStyle = '#223552';
  c.fillRect(x, y - 1, 1, 4);
  for (const f of [-1, 1]) {
    c.fillStyle = '#284865';
    const dx = x + f * (w + 1);
    const dy = y - 4 + round(a * 1.5);
    c.fillRect(f < 0 ? dx : x + 1, dy, w + 1, 4);
    c.fillStyle = shade;
    c.fillRect(f < 0 ? dx + 1 : x + 1, dy, w, 3);
    c.fillRect(f < 0 ? dx + 2 : x + 1, y + 1, Math.max(1, w - 1), 2);
    c.fillRect(x + f * w, dy - 1, 1, 1);
    c.fillStyle = tip;
    c.fillRect(x + f * w, dy, w > 2 ? 2 : 1, 1);
  }
}

function drawSanctum(c: Ctx, bg: HTMLImageElement, t: number) {
  wind(c, bg, t, 0, 0, 94, 97);
  wind(c, bg, t, 853, 7, 106, 94);
  wind(c, bg, t, 45, 411, 115, 93);
  wind(c, bg, t, 842, 411, 115, 89);
  waterfall(c, bg, t, 243, 88, 37, 108, 8);
  waterfall(c, bg, t + 0.33, 716, 87, 37, 109, -9);
  ripple(c, 255, 268, 20, (t * 0.65) % 1);
  ripple(c, 695, 262, 21, (t * 0.71) % 1);
  ripple(c, 299, 242, 16, (t * 0.71 + 0.5) % 1);
  waterLight(c, t, 261, 240, 118);
  waterLight(c, t + 0.32, 700, 238, 118);
  glow(c, 249, 243, 94, '#22edff', 0.18, 49);
  glow(c, 711, 238, 94, '#22edff', 0.18, 49);
  glow(c, 480, 182, 140, '#65edff', 0.11 + 0.05 * sin(t * 2), 72);
  for (let i = 0; i < 4; i++) {
    const a = t * 0.32 + (i * Math.PI) / 2;
    const x = 480 + cos(a) * 105;
    const y = 176 + sin(a) * 51;
    glow(c, x, y, 22, '#30dfff', 0.35, 12);
    spark(c, x, y, 1.5 + sin(i * 2 + t * 3), '#affcff');
  }
  butterfly(c, 138 + cos(t * 1.5) * 17, 318 + sin(t * 2) * 14, t, '#36deff', '#f1ffff');
  butterfly(c, 591 + cos(t * 1.07) * 21, 421 + sin(t * 1.71) * 11, t + 0.98, '#41caff', '#bffff2');
  butterfly(c, 770 + cos(t * 0.78) * 36, 291 + sin(t * 2) * 12, t + 0.55, '#ffae43', '#fffdb8');
  butterfly(c, 288 + cos(t * 0.92) * 19, 408 + sin(t * 2.1) * 14, t + 0.72, '#fff68a', '#fefff3');
}

export function crystal(c: Ctx, art: Art, t: number, active: boolean) {
  const mid = 480;
  const y = 104 + sin(t * 2.15) * 3.5;
  image(c, art.altar, mid, 190);
  glow(c, mid, 151, 47, '#51eeff', 0.48, 14);
  glow(c, mid, y, 64, '#09bfff', 0.31 + 0.09 * sin(t * 2.15), 78);
  image(c, art.crystal, mid, y + 33);
  const glowColor = active ? '#fff77b' : '#85faff';
  glow(c, mid, y, 21, glowColor, 0.34 + 0.21 * sin(t * 2.5));
  for (let i = 0; i < (active ? 23 : 14); i++) {
    const f = (t * (rand(i) * 0.33 + 0.19) + i * 0.117) % 1;
    const x = mid + sin(t + i * 8.54) * (13 + rand(i + 71) * 21);
    const py = 156 - f * 91;
    const h = sin(f * Math.PI);
    if (i % 4 === 0) spark(c, x, py, h * 3.4, glowColor);
    else {
      c.fillStyle = `rgba(184,255,255,${h})`;
      c.fillRect(round(x), round(py), 1 + round(h * 0.9), round(h * 4));
    }
  }
  spark(c, mid + 12, y - 16, Math.max(0, sin(t * 2)) ** 6 * 5, '#dfffff');
  spark(c, mid - 4, y + 3, 2.8 + 1.75 * sin(t * 3), '#ffffff');
}

export function landscape(c: Ctx, art: Art, zone: Zone, t: number) {
  const bg = art[zone];
  c.drawImage(bg, 0, 0);
  if (zone === 'sanctum') drawSanctum(c, bg, t);
  if (zone === 'grove') {
    wind(c, bg, t, 17, 4, 215, 170, 2);
    wind(c, bg, t, 242, 0, 199, 65, 2);
    wind(c, bg, t, 720, 0, 229, 115, 2);
    glow(c, 480, 122, 58, '#ff9620', 0.33 + 0.19 * sin(t * 2));
    spark(c, 480, 122, 3 + sin(t * 2), '#ffcd69');
    glow(c, 611, 387, 166, '#ffad2b', 0.16, 92);
    butterfly(c, 337 + sin(t) * 22, 309 + cos(t * 2) * 14, t, '#ff9f24', '#fff343');
  }
  if (zone === 'cavern') {
    waterfall(c, bg, t, 480, 36, 43, 57, -1);
    waterfall(c, bg, t + 0.5, 461, 120, 46, 66, -2);
    waterLight(c, t, 470, 217, 129);
    glow(c, 468, 175, 128, '#05d7ff', 0.32);
    const gems = [
      [104, 90],
      [273, 172],
      [414, 77],
      [637, 173],
      [804, 88],
      [839, 273],
      [823, 440],
      [122, 451],
      [256, 450],
    ];
    gems.forEach(([x, y], i) => {
      glow(c, x, y, 61, '#ae39ff', 0.31 + sin(t * 2 + i) * 0.14);
      spark(c, x, y + 3, Math.max(0, sin(t * 2 + i)) ** 7 * 4.5, '#ffcaff');
    });
  }
  if (zone === 'sky') {
    glow(c, 470, 76, 242, '#ffbe77', 0.24 + sin(t) * 0.05);
    glow(c, 480, 303, 166, '#ffdd8e', 0.15, 83);
    wind(c, bg, t, 48, 129, 98, 107, 2.3);
    wind(c, bg, t, 823, 119, 73, 118, 2.3);
    wind(c, bg, t + 0.36, 136, 111, 50, 80, 2);
    wind(c, bg, t + 0.36, 772, 115, 40, 85, 2);
  }
}

export function atmosphere(c: Ctx, zone: Zone, t: number) {
  const forest = zone === 'grove';
  const cavern = zone === 'cavern';
  if (zone === 'sanctum' || forest) sunBeams(c, t, forest ? 31 : 69, forest);
  const color = cavern ? '#99ddff' : '#fff37e';
  for (let i = 0; i < 98; i++) {
    const b = rand(i + 8);
    const x = round(rand(i + 27) * 960 + sin(t * 0.48 + i) * 19);
    const y = round(((rand(i + 54) * 540 + 540 - ((t * (b * 9 + 3)) % 540)) % 540) + 6 * sin(t + i * 18));
    const a = 0.12 + 0.88 * (0.5 + 0.5 * sin(t * (b * 1.47 + 1.38) + i * 73.2)) ** 1.6;
    if (x < 15 || x > 945 || a < 0.13) continue;
    c.globalAlpha = a;
    if (b > 0.9) spark(c, x, y, a * 3.3, color);
    else {
      if (b > 0.44) glow(c, x, y, 14 * b, color, 0.69);
      c.fillStyle = b > 0.57 ? '#fffdd7' : color;
      const s = b > 0.42 ? 2 : 1;
      c.fillRect(x, y, s, s);
    }
  }
  c.globalAlpha = 1;
  if (cavern) return;
  for (let i = 0; i < (forest ? 44 : 27); i++) {
    const sy = t * (17 + rand(i) * 16);
    const y = ((rand(i + 1) * 550 + sy) % 550) - 5;
    const x = ((rand(i + 18) * 990 + sy * 0.69 + sin(t * 1.34 + i) * 22) % 990) - 8;
    const tilt = sin(t * 3.3 + i * 1.78);
    const foreground = i % 4 === 0;
    const s = foreground ? 1.66 : 1;
    c.save();
    c.translate(round(x), round(y));
    c.rotate(0.5 + tilt * 1.23);
    c.scale(s, s * (0.3 + abs(sin(t * 2 + i)) * 0.86));
    const warm = forest || zone === 'sky';
    c.fillStyle = warm ? '#e85528' : i % 3 ? '#5ba42a' : '#eaa923';
    c.fillRect(-3, -1, 6, 2);
    c.fillRect(-4, -1, 1, 1);
    c.fillRect(2, 1, 2, 1);
    c.fillStyle = warm ? '#ffae37' : i % 3 ? '#ceeb44' : '#ffe975';
    c.fillRect(-2, -2, 4, 1);
    c.fillRect(-1, -1, 3, 1);
    c.restore();
  }
}

export function eclipse(c: Ctx, t: number, power: number) {
  c.save();
  c.globalAlpha = power;
  const gradient = c.createLinearGradient(0, 0, 0, 540);
  gradient.addColorStop(0, '#2b102ac9');
  gradient.addColorStop(0.4, '#aa162684');
  gradient.addColorStop(1, '#44172e91');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 960, 540);
  glow(c, 470, 112, 140, '#ff4124', 0.87);
  glow(c, 470, 112, 45, '#ffeba1', 0.85);
  c.fillStyle = '#370e30';
  c.beginPath();
  c.arc(470, 112, 26 * power, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#ffe28a';
  c.lineWidth = 2;
  c.stroke();
  spark(c, 470 + cos(t) * 26, 112 + sin(t) * 26, 6, '#ffffff');
  for (let i = 0; i < 74; i++) {
    const x = round(955 * rand(i) + sin(i + t) * 9);
    const y = round(550 - ((i * 107.17 + t * (36 + rand(i) * 34)) % 551));
    c.fillStyle = i % 3 ? '#ffa542' : '#fff598';
    c.fillRect(x, y, 2, 3);
    glow(c, x, y, 9, '#ff5417', 0.67);
  }
  c.restore();
}

export function epilogue(c: Ctx, art: Art, t: number) {
  c.save();
  const scale = c.canvas.height / 540;
  const stretch = Math.max(1, scale);
  c.translate(round((c.canvas.width - 960 * stretch) / 2), 0);
  c.scale(stretch, scale);
  c.drawImage(art.ending, 0, 0);
  wind(c, art.ending, t, 459, 425, 28, 18, 1.6);
  glow(c, 165, 96, 92, '#90cfff', 0.15 + 0.045 * sin(t * 0.8));
  glow(c, 548, 401, 21, '#2fceff', 0.49 + 0.18 * sin(t * 2.4));
  for (let i = 0; i < 94; i++) {
    const x = rand(i + 62) * 960;
    const y = rand(i + 131) * 208;
    const pulse = Math.max(0, cos(t * (0.92 + rand(i) * 1.2) + i * 7.4)) ** 4;
    if (pulse > 0.13) spark(c, x, y, pulse * (1 + 2.5 * rand(i + 9)), i % 3 ? '#89d3ff' : '#ffe2a1');
  }
  for (let i = 0; i < 55; i++) {
    const x = round(168 + rand(i) * 640 + sin(t * 1.28 + i) * 14);
    const y = round(552 - ((t * 7 + i * 94) % 113));
    c.globalAlpha = (0.6 + 0.4 * cos(t * 2 + i)) * Math.min(1, (y - 431) / 33);
    glow(c, x, y, 9, '#ffcb48', 0.5);
    c.fillStyle = '#fffcc2';
    c.fillRect(x, y, 2, 2);
  }
  for (let i = 0; i < 6; i++) {
    const f = ((t * 0.103 + i * 0.17) % 1) * 8;
    if (f > 1) continue;
    c.globalAlpha = sin(Math.PI * f);
    const x = round(442 + rand(i) * 630 - 366 * f);
    const y = round(90 * rand(i + 7) + 174 * f);
    const tail = c.createLinearGradient(x, y, x + 157, y - 76);
    tail.addColorStop(0, '#fffac7');
    tail.addColorStop(1, '#68bfff00');
    c.strokeStyle = tail;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 157, y - 76);
    c.stroke();
    spark(c, x, y, 3, '#ffe5a1');
  }
  c.restore();
}
