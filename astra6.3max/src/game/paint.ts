import { regions, type Zone } from './world';

const sprites = [
  'hero',
  'lilia',
  'bat',
  'slime',
  'dragon',
  'chest',
  'opened',
  'sign',
  'crystal',
  'altar',
  'sun',
  'moon',
  'blade',
  'magic',
  'wing',
  'potion',
  'ether',
] as const;

export type Sprite = (typeof sprites)[number];
export type Art = Record<Zone | Sprite | 'ending', HTMLImageElement>;
export type Ctx = CanvasRenderingContext2D;
export const tau = Math.PI * 2;
export const { sin, cos, round, floor, abs } = Math;

let assets: Promise<Art> | undefined;

export function artUrl(name: string, extension = 'png') {
  return `${import.meta.env.BASE_URL}art/${name}.${extension}`;
}

export function loadArt() {
  if (assets) return assets;
  const art = {} as Art;
  const files = [...regions, ...sprites, 'ending'] as const;
  assets = Promise.all(
    files.map(async (name) => {
      const image = new Image();
      image.src = artUrl(name, name === 'ending' || regions.includes(name as Zone) ? 'webp' : 'png');
      await image.decode();
      art[name] = image;
    })
  ).then(() => art);
  return assets;
}

export function rand(n: number) {
  const a = sin(n * 425.49 + 12.11) * 7442.453;
  return a - floor(a);
}

const lights = new Map<string, HTMLCanvasElement>();

// Reuse small light textures instead of rebuilding dozens of radial gradients per frame.
export function glow(c: Ctx, x: number, y: number, radius: number, color: string, intensity: number, ry = radius) {
  let light = lights.get(color);
  if (!light) {
    light = document.createElement('canvas');
    light.width = light.height = 128;
    const ctx = light.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(0.28, color + '93');
    g.addColorStop(0.65, color + '2d');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    lights.set(color, light);
  }
  const old = c.globalAlpha;
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = Math.max(0, Math.min(1, old * intensity));
  c.drawImage(light, round(x - radius), round(y - ry), round(radius * 2), round(ry * 2));
  c.globalAlpha = old;
  c.globalCompositeOperation = 'source-over';
}

export function spark(c: Ctx, x: number, y: number, size: number, color: string) {
  const r = round(size);
  if (r < 1) return;
  x = round(x);
  y = round(y);
  glow(c, x, y, r * 3.1, color, 0.57);
  c.fillStyle = color;
  c.fillRect(x - r, y, r * 2 + 1, 1);
  c.fillRect(x, y - r - 1, 1, 2 * r + 3);
  c.fillStyle = '#fffde5';
  if (r > 2) c.fillRect(x - 1, y - 1, 3, 3);
  else c.fillRect(x, y, 1, 1);
}

export function ellipse(c: Ctx, x: number, y: number, a: number, b: number, color: string, line = 0) {
  c.beginPath();
  c.ellipse(x, y, a, b, 0, 0, tau);
  if (!line) {
    c.fillStyle = color;
    c.fill();
  } else {
    c.strokeStyle = color;
    c.lineWidth = line;
    c.stroke();
  }
}

export function shadow(c: Ctx, x: number, y: number, w: number, h = w * 0.29) {
  ellipse(c, x, y - 1, w * 1.15, h + 1, '#1b163233');
  ellipse(c, x, y - 1, w, h, '#20162c66');
  ellipse(c, x, y - 1, w * 0.76, h * 0.68, '#21122952');
}

export function image(c: Ctx, sprite: HTMLImageElement, x: number, y: number, w = sprite.width, h = sprite.height) {
  c.drawImage(sprite, round(x - w / 2), round(y - h), round(w), round(h));
}
