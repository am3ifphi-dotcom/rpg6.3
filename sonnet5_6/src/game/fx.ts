// パーティクル・ライティング・天候エフェクト
import { TAU, rand, makeCanvas, ctxOf, hash2 } from "./core";
import type { RegionId } from "./world";

export type PKind = "px" | "spark" | "leaf" | "petal" | "snow" | "ember" | "firefly" | "ring" | "smoke" | "star" | "glow" | "mote" | "shard" | "ghost" | "butterfly";

export interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  drag: number;
  life: number;
  max: number;
  color: string;
  size: number;
  kind: PKind;
  seed: number;
  img?: HTMLCanvasElement;
}

export class Particles {
  list: P[] = [];
  add(p: Partial<P> & { x: number; y: number }) {
    if (this.list.length > 900) this.list.shift();
    const life = p.life ?? p.max ?? 1;
    this.list.push({ vx: 0, vy: 0, g: 0, drag: 0, color: "#fff", size: 1, kind: "px", seed: Math.random() * 100, ...p, life, max: life });
  }
  burst(x: number, y: number, colors: string[], n: number, speed: number, opts: Partial<P> = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.add({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        color: colors[(Math.random() * colors.length) | 0],
        life: 0.25 + Math.random() * 0.45,
        size: Math.random() < 0.3 ? 2 : 1,
        drag: 3,
        ...opts,
      });
    }
  }
  update(dt: number) {
    const l = this.list;
    let j = 0;
    for (let i = 0; i < l.length; i++) {
      const p = l[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy += p.g * dt;
      if (p.drag) {
        const k = Math.max(0, 1 - p.drag * dt);
        p.vx *= k;
        p.vy *= k;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "butterfly") {
        p.vx = Math.sin(p.life * 1.3 + p.seed) * 18 + Math.sin(p.life * 3.1 + p.seed) * 8;
        p.vy = Math.cos(p.life * 1.7 + p.seed) * 12 + Math.sin(p.life * 7 + p.seed) * 14;
      }
      if (p.kind === "leaf" || p.kind === "petal" || p.kind === "snow") p.x += Math.sin(p.life * 2.6 + p.seed) * 12 * dt;
      if (p.kind === "firefly" || p.kind === "mote") {
        p.x += Math.sin(p.life * 1.7 + p.seed) * 9 * dt;
        p.y += Math.cos(p.life * 1.3 + p.seed * 2) * 6 * dt;
      }
      l[j++] = p;
    }
    l.length = j;
  }
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number) {
    for (const p of this.list) {
      const x = p.x - camX;
      const y = p.y - camY;
      if (x < -40 || y < -40 || x > vw + 40 || y > vh + 40) continue;
      const k = p.life / p.max;
      ctx.globalAlpha = Math.min(1, k * 2.2);
      ctx.fillStyle = p.color;
      const ix = Math.round(x), iy = Math.round(y);
      switch (p.kind) {
        case "px":
        case "snow":
          ctx.fillRect(ix, iy, p.size, p.size);
          break;
        case "spark": {
          for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x - p.vx * 0.012 * i), Math.round(y - p.vy * 0.012 * i), 1, 1);
          ctx.fillRect(ix, iy, p.size, p.size);
          break;
        }
        case "leaf":
        case "petal": {
          const f = Math.sin(p.life * 7 + p.seed);
          if (f > 0.4) ctx.fillRect(ix, iy, 3, 1), ctx.fillRect(ix + 1, iy + 1, 1, 1);
          else if (f < -0.4) ctx.fillRect(ix, iy, 1, 3);
          else ctx.fillRect(ix, iy, 2, 2);
          break;
        }
        case "ember": {
          if (Math.sin(p.life * 20 + p.seed) > 0.5) ctx.fillStyle = "#fff0a0";
          ctx.fillRect(ix, iy, p.size, p.size);
          break;
        }
        case "butterfly": {
          const open = Math.sin(p.life * 22 + p.seed) > 0;
          ctx.fillRect(ix - (open ? 3 : 1), iy - 1, open ? 3 : 1, 3);
          ctx.fillRect(ix + 1, iy - 1, open ? 3 : 1, 3);
          ctx.fillStyle = "#2a1430";
          ctx.fillRect(ix, iy - 1, 1, 4);
          break;
        }
        case "firefly": {
          const b = 0.5 + 0.5 * Math.sin(p.life * 4 + p.seed);
          ctx.globalAlpha = Math.min(1, k * 2) * b;
          ctx.fillRect(ix, iy, 1, 1);
          ctx.globalAlpha *= 0.35;
          ctx.fillRect(ix - 1, iy, 3, 1);
          ctx.fillRect(ix, iy - 1, 1, 3);
          break;
        }
        case "mote": {
          ctx.globalAlpha = Math.min(1, k * 3, (1 - k) * 5);
          ctx.fillRect(ix, iy, 1, p.size);
          if (Math.sin(p.life * 5 + p.seed) > 0.8) ctx.fillRect(ix - 1, iy, 3, 1);
          break;
        }
        case "star": {
          const s = Math.ceil(p.size * Math.min(1, k * 1.5));
          ctx.fillRect(ix - s, iy, s * 2 + 1, 1);
          ctx.fillRect(ix, iy - s, 1, s * 2 + 1);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(ix, iy, 1, 1);
          break;
        }
        case "ring": {
          ctx.globalAlpha = k;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1, 3 * k);
          ctx.beginPath();
          ctx.arc(ix, iy, p.size * (1 - k * k) + 2, 0, TAU);
          ctx.stroke();
          break;
        }
        case "smoke": {
          ctx.globalAlpha = 0.4 * k;
          ctx.beginPath();
          ctx.arc(ix, iy, p.size * (1.6 - k), 0, TAU);
          ctx.fill();
          break;
        }
        case "glow": {
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.35 * k;
          ctx.beginPath();
          ctx.arc(ix, iy, p.size * k + 1, 0, TAU);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          break;
        }
        case "shard": {
          ctx.fillRect(ix, iy - 2, 1, 5);
          ctx.fillRect(ix - 1, iy, 3, 1);
          break;
        }
        case "ghost": {
          if (p.img) {
            ctx.globalAlpha = k * 0.6;
            ctx.drawImage(p.img, ix, iy);
          }
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

export class Lighting {
  canvas = makeCanvas(1, 1);
  private ctx = ctxOf(this.canvas);
  private sprites = new Map<string, HTMLCanvasElement>();
  resize(w: number, h: number) {
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = ctxOf(this.canvas);
  }
  sprite(color: string) {
    let s = this.sprites.get(color);
    if (!s) {
      s = makeCanvas(128, 128);
      const x = ctxOf(s);
      const r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
      const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
      gr.addColorStop(0.25, `rgba(${r},${g},${b},0.72)`);
      gr.addColorStop(0.55, `rgba(${r},${g},${b},0.28)`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      x.fillStyle = gr;
      x.fillRect(0, 0, 128, 128);
      this.sprites.set(color, s);
    }
    return s;
  }
  begin(ambient: number[]) {
    const c = this.ctx;
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.fillStyle = `rgb(${ambient[0] | 0},${ambient[1] | 0},${ambient[2] | 0})`;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.globalCompositeOperation = "lighter";
  }
  add(x: number, y: number, r: number, color: string, alpha = 1) {
    if (x + r < 0 || y + r < 0 || x - r > this.canvas.width || y - r > this.canvas.height) return;
    this.ctx.globalAlpha = Math.min(1, alpha);
    this.ctx.drawImage(this.sprite(color), x - r, y - r, r * 2, r * 2);
  }
  apply(target: CanvasRenderingContext2D) {
    target.globalCompositeOperation = "multiply";
    target.drawImage(this.canvas, 0, 0);
    target.globalCompositeOperation = "source-over";
  }
  glow(target: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
    if (x + r < 0 || y + r < 0 || x - r > this.canvas.width || y - r > this.canvas.height) return;
    target.globalCompositeOperation = "lighter";
    target.globalAlpha = Math.max(0, Math.min(1, alpha));
    target.drawImage(this.sprite(color), x - r, y - r, r * 2, r * 2);
    target.globalAlpha = 1;
    target.globalCompositeOperation = "source-over";
  }
}

export class PostFX {
  private b1 = makeCanvas(1, 1);
  private b2 = makeCanvas(1, 1);
  private vignette = makeCanvas(1, 1);
  private tilt = makeCanvas(1, 1);
  resize(w: number, h: number) {
    this.b1.width = Math.ceil(w / 4);
    this.b1.height = Math.ceil(h / 4);
    this.b2.width = Math.ceil(w / 8);
    this.b2.height = Math.ceil(h / 8);
    this.tilt.width = Math.ceil(w / 2);
    this.tilt.height = Math.ceil(h / 2);
    this.vignette.width = w;
    this.vignette.height = h;
    const x = ctxOf(this.vignette);
    const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.7, "rgba(8,4,24,0.28)");
    g.addColorStop(1, "rgba(4,0,16,0.66)");
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
  }
  bloom(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, strength: number) {
    const a = this.b1.getContext("2d")!;
    const b = this.b2.getContext("2d")!;
    a.imageSmoothingEnabled = true;
    b.imageSmoothingEnabled = true;
    a.globalCompositeOperation = "copy";
    a.drawImage(src, 0, 0, this.b1.width, this.b1.height);
    a.globalCompositeOperation = "multiply";
    a.drawImage(this.b1, 0, 0);
    a.drawImage(this.b1, 0, 0);
    b.globalCompositeOperation = "copy";
    b.drawImage(this.b1, 0, 0, this.b2.width, this.b2.height);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = strength;
    ctx.drawImage(this.b1, 0, 0, src.width, src.height);
    ctx.drawImage(this.b2, 0, 0, src.width, src.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingEnabled = false;
  }
  /** 画面上下をぼかして奥行きを演出(HD-2D風) */
  tiltShift(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement) {
    const t = this.tilt.getContext("2d")!;
    t.imageSmoothingEnabled = true;
    t.globalCompositeOperation = "copy";
    t.drawImage(src, 0, 0, this.tilt.width, this.tilt.height);
    const w = src.width, h = src.height;
    ctx.imageSmoothingEnabled = true;
    for (const [y0, y1, a] of [[0, 0.05, 0.9], [0.05, 0.09, 0.45], [0.91, 0.95, 0.45], [0.95, 1, 0.9]]) {
      const sy = Math.floor(h * y0), sh = Math.ceil(h * (y1 - y0));
      ctx.globalAlpha = a;
      ctx.drawImage(this.tilt, 0, sy / 2, this.tilt.width, sh / 2, 0, sy, w, sh);
    }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
  }
  drawVignette(ctx: CanvasRenderingContext2D) {
    ctx.drawImage(this.vignette, 0, 0);
  }
}

export class Weather {
  private acc: Record<string, number> = {};
  private shadow = this.makeShadow();

  private makeShadow() {
    const c = makeCanvas(640, 480);
    const x = ctxOf(c);
    for (let i = 0; i < 16; i++) {
      const cx = hash2(i, 1, 80) * 640, cy = hash2(i, 2, 80) * 480;
      for (let k = 0; k < 5; k++) {
        const px = cx + (hash2(i, k, 81) - 0.5) * 90, py = cy + (hash2(i, k, 82) - 0.5) * 40;
        const r = 30 + hash2(i, k, 83) * 40;
        for (const ox of [-640, 0, 640])
          for (const oy of [-480, 0, 480]) {
            const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
            g.addColorStop(0, "rgba(10,10,40,0.20)");
            g.addColorStop(1, "rgba(10,10,40,0)");
            x.fillStyle = g;
            x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2);
          }
      }
    }
    return c;
  }

  private every(key: string, rate: number, dt: number, f: () => void) {
    this.acc[key] = (this.acc[key] ?? 0) + rate * dt;
    while (this.acc[key] >= 1) {
      this.acc[key] -= 1;
      f();
    }
  }

  spawn(dt: number, ps: Particles, region: RegionId, camX: number, camY: number, vw: number, vh: number) {
    const rx = () => camX + rand(-30, vw + 30);
    const ry = () => camY + rand(-30, vh + 30);
    const area = (vw * vh) / (480 * 270);
    if (region === "village") {
      this.every("bf", 0.45 * area, dt, () => ps.add({ x: rx(), y: ry(), kind: "butterfly", color: ["#ffd84a", "#ff8ab4", "#9ac8ff", "#ffffff"][(Math.random() * 4) | 0], life: rand(6, 10) }));
      this.every("ff", 2.5 * area, dt, () => ps.add({ x: rx(), y: ry(), kind: "firefly", color: "#ffe890", life: rand(3, 6) }));
      this.every("pt", 1.6 * area, dt, () => ps.add({ x: rx(), y: camY - 6, vx: rand(8, 20), vy: rand(14, 24), kind: "petal", color: Math.random() < 0.5 ? "#ffc0d8" : "#fff0f6", life: 12 }));
    } else if (region === "tree") {
      this.every("bf", 0.5 * area, dt, () => ps.add({ x: rx(), y: ry(), kind: "butterfly", color: ["#ffe878", "#8affe0", "#ffffff"][(Math.random() * 3) | 0], life: rand(6, 10) }));
      this.every("mt", 14 * area, dt, () => ps.add({ x: rx(), y: camY + rand(-40, vh * 0.8), vy: rand(8, 20), kind: "mote", color: Math.random() < 0.7 ? "#ffe680" : "#c0fff0", life: rand(3, 6), size: Math.random() < 0.3 ? 3 : 1 }));
      this.every("lf", 1.5 * area, dt, () => ps.add({ x: rx(), y: camY - 6, vx: rand(-8, 14), vy: rand(14, 26), kind: "leaf", color: ["#8ee0a0", "#ffe27a", "#4cc090"][(Math.random() * 3) | 0], life: 12 }));
    } else if (region === "forest") {
      this.every("ff", 7 * area, dt, () => ps.add({ x: rx(), y: ry(), kind: "firefly", color: Math.random() < 0.6 ? "#b0ff90" : "#80ffe0", life: rand(3, 7) }));
      this.every("lf", 3 * area, dt, () => ps.add({ x: rx(), y: camY - 6, vx: rand(-4, 18), vy: rand(16, 28), kind: "leaf", color: ["#4a9a50", "#8ac050", "#c09030"][(Math.random() * 3) | 0], life: 11 }));
    } else if (region === "fire") {
      this.every("em", 20 * area, dt, () => ps.add({ x: rx(), y: camY + rand(0, vh + 20), vx: rand(-6, 14), vy: rand(-34, -12), kind: "ember", color: Math.random() < 0.6 ? "#ff8a20" : "#ff4a10", life: rand(1.5, 4), size: Math.random() < 0.2 ? 2 : 1 }));
      this.every("as", 8 * area, dt, () => ps.add({ x: rx(), y: camY - 6, vx: rand(10, 24), vy: rand(10, 20), kind: "snow", color: "#8a7a80", life: 9 }));
    } else if (region === "ice") {
      this.every("sn", 55 * area, dt, () => ps.add({ x: camX + rand(-80, vw + 30), y: camY + rand(-20, vh * 0.7), vx: rand(6, 22), vy: rand(18, 40), kind: "snow", color: Math.random() < 0.7 ? "#ffffff" : "#c0e0ff", life: rand(2, 6), size: Math.random() < 0.15 ? 2 : 1 }));
    } else {
      this.every("vm", 16 * area, dt, () => ps.add({ x: rx(), y: ry(), vy: rand(-18, -4), kind: "mote", color: Math.random() < 0.5 ? "#d080ff" : "#ff80c0", life: rand(2, 5), size: 1 }));
    }
  }

  drawCloudShadows(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, t: number, region: RegionId) {
    if (region === "void" || region === "fire") return;
    const W = this.shadow.width, H = this.shadow.height;
    const ox = -((((camX + t * 9) % W) + W) % W), oy = -((((camY + t * 3) % H) + H) % H);
    for (let y = oy; y < vh; y += H) for (let x = ox; x < vw; x += W) ctx.drawImage(this.shadow, x | 0, y | 0);
  }

  drawAtmosphere(ctx: CanvasRenderingContext2D, region: RegionId, t: number, vw: number, vh: number, camX: number) {
    if (region === "forest" || region === "tree" || region === "village") {
      // 光芒
      ctx.globalCompositeOperation = "lighter";
      const col = region === "forest" ? "150,255,200" : region === "tree" ? "255,230,140" : "255,190,140";
      for (let i = 0; i < 5; i++) {
        const base = ((i * 137 - camX * 0.3 + t * 4) % (vw + 200) + vw + 200) % (vw + 200) - 100;
        const w = 14 + (i % 3) * 12;
        const a = (region === "village" ? 0.035 : 0.06) * (0.6 + 0.4 * Math.sin(t * 0.7 + i * 2));
        const g = ctx.createLinearGradient(0, 0, 0, vh);
        g.addColorStop(0, `rgba(${col},${a * 1.6})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(base, -5);
        ctx.lineTo(base + w, -5);
        ctx.lineTo(base + w - vh * 0.45, vh);
        ctx.lineTo(base - vh * 0.45 - w, vh);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    }
    if (region === "ice") {
      ctx.globalCompositeOperation = "lighter";
      const cols = ["80,255,170", "80,180,255", "180,110,255"];
      for (let k = 0; k < 3; k++) {
        for (let x = 0; x < vw; x += 3) {
          const y = 4 + k * 12 + Math.sin(x * 0.018 + t * 0.5 + k * 1.7) * 14 + Math.sin(x * 0.051 - t * 0.9) * 5;
          const h = 26 + Math.sin(x * 0.07 + t + k) * 10;
          const a = 0.075 * (0.55 + 0.45 * Math.sin(x * 0.031 + t * 1.3 + k * 2));
          ctx.fillStyle = `rgba(${cols[k]},${a})`;
          ctx.fillRect(x, y, 3, h * 0.45);
          ctx.fillStyle = `rgba(${cols[k]},${a * 0.45})`;
          ctx.fillRect(x, y + h * 0.45, 3, h * 0.55);
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }
  }

  heatHaze(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, t: number) {
    for (let y = 0; y < src.height; y += 3) {
      const off = Math.round(Math.sin(y * 0.09 + t * 5) * 0.8);
      if (off) ctx.drawImage(src, 0, y, src.width, 3, off, y, src.width, 3);
    }
  }
}
