import { hex, Pix } from './pix';

// DotGothic16 を 16px で描いてアルファを二値化 → にじみゼロのドット文字
export const FONT = '16px DotGothic16';
const gc = document.createElement('canvas');
gc.width = 24; gc.height = 24;
const gx = gc.getContext('2d', { willReadFrequently: true })!;
type G = { c: HTMLCanvasElement; w: number };
const cache = new Map<string, G>();
const asked = new Set<string>();
let fontReady = false;

export function preloadFont(sample: string): Promise<void> {
  const fs = (document as any).fonts;
  if (!fs) { fontReady = true; return Promise.resolve(); }
  const done = () => { fontReady = true; cache.clear(); };
  return Promise.race([
    fs.load(FONT, sample).then(done, done),
    new Promise<void>((r) => setTimeout(() => { done(); r(); }, 4000)),
  ]);
}

function raster(ch: string): { id: ImageData; w: number } {
  gx.clearRect(0, 0, 24, 24);
  gx.font = FONT; gx.textBaseline = 'alphabetic'; gx.fillStyle = '#fff';
  const w = Math.max(2, Math.round(gx.measureText(ch).width));
  gx.fillText(ch, 2, 16);
  return { id: gx.getImageData(0, 0, 24, 24), w };
}
function glyph(ch: string, col: string): G {
  const key = col + ch;
  const hit = cache.get(key);
  if (hit) return hit;
  const { id, w } = raster(ch);
  const u = new Uint32Array(id.data.buffer), cv = hex(col);
  for (let i = 0; i < u.length; i++) u[i] = id.data[i * 4 + 3] > 96 ? cv : 0;
  const c = document.createElement('canvas');
  c.width = 24; c.height = 24;
  c.getContext('2d')!.putImageData(id, 0, 0);
  const g = { c, w };
  if (fontReady) cache.set(key, g);
  else if (!asked.has(ch)) { asked.add(ch); (document as any).fonts?.load(FONT, ch); }
  return g;
}

export function tw(s: string) { let w = 0; for (const ch of s) w += glyph(ch, '#ffffff').w; return w; }

/** align: 0=左 1=中央 2=右 / sh: 影色 (null で無し) / ol: 縁取り */
export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, col = '#ffffff', sh: string | null = '#0a0818', align = 0, ol = false) {
  if (align) x -= align === 1 ? tw(s) >> 1 : tw(s);
  x = Math.round(x); y = Math.round(y);
  for (const ch of s) {
    const g = glyph(ch, col);
    if (ch !== ' ' && ch !== ' ') {
      if (sh) {
        const s2 = glyph(ch, sh).c;
        if (ol) { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) ctx.drawImage(s2, x - 2 + dx, y - 2 + dy); ctx.drawImage(s2, x - 2, y); }
        else ctx.drawImage(s2, x - 1, y - 1);
      }
      ctx.drawImage(g.c, x - 2, y - 2);
    }
    x += g.w;
  }
}

/** ロゴ用: 文字列を拡大マスクにする */
export function textMask(s: string, scale: number, gap = 0): Pix {
  const chars = Array.from(s);
  const ws = chars.map((ch) => raster(ch).w);
  const total = ws.reduce((a, b) => a + b + gap, 0);
  const p = new Pix(total * scale + 4, 20 * scale + 4);
  let ox = 0;
  chars.forEach((ch, k) => {
    const { id } = raster(ch);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      if (id.data[(y * 24 + x) * 4 + 3] > 96) p.rect(2 + (ox + x - 2) * scale, 2 + (y - 1) * scale, scale, scale, 1);
    }
    ox += ws[k] + gap;
  });
  return p;
}

// ---- 3x5 の極小フォント (HUD 数値用) ----
const TINY: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001001010010', '8': '111101111101111', '9': '111101111001111',
  '/': '001001010100100', H: '101101111101101', P: '111101111100100', M: '101111111101101', L: '100100100100111',
  V: '101101101101010', E: '111100111100111', X: '101101010101101', '+': '000010111010000', '-': '000000111000000',
};
export function tiny(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, col: string, right = false) {
  if (right) x -= s.length * 4 - 1;
  ctx.fillStyle = col;
  for (const ch of s) {
    const g = TINY[ch];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(x + (i % 3), y + ((i / 3) | 0), 1, 1);
    x += 4;
  }
}
