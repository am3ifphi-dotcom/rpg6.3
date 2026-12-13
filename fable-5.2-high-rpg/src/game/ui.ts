// ウィンドウ・メニュー・会話 — コルーチンで書く UI
import { Pix, P, hex, ramp, W, H } from './pix';
import { text, tw } from './text';
import { input } from './input';
import { se } from './audio';
import { props } from './sprites';

export type Ctx = CanvasRenderingContext2D;
export type Co<T = void> = Generator<void, T, void>;
export const ui: Array<(ctx: Ctx) => void> = [];
export const clock = { t: 0 };
export function* wait(n: number): Co { for (let i = 0; i < n; i++) yield; }

const winCache = new Map<string, HTMLCanvasElement>();
export function win(ctx: Ctx, x: number, y: number, w: number, h: number) {
  const key = w + 'x' + h;
  let c = winCache.get(key);
  if (!c) {
    const p = new Pix(w, h), bg = P('#2a3276 #1c2058 #11133c #0a0a28'), g1 = hex('#f6e8b8'), g2 = hex('#a88c54'), dk = hex('#07061a');
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
      const e = Math.min(xx, yy, w - 1 - xx, h - 1 - yy);
      if ((xx === 0 || xx === w - 1) && (yy === 0 || yy === h - 1)) continue;
      p.d[yy * w + xx] = e === 0 ? dk : e === 1 ? g1 : e === 2 ? g2 : e === 3 ? dk : ramp(bg, yy / h, xx, yy);
    }
    for (const [cx, cy] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) { p.px(cx, cy, dk); }
    for (const [cx, cy, sx, sy] of [[4, 4, 1, 1], [w - 5, 4, -1, 1], [4, h - 5, 1, -1], [w - 5, h - 5, -1, -1]]) { p.px(cx, cy, g1); p.px(cx + sx, cy, g2); p.px(cx, cy + sy, g2); }
    c = p.canvas();
    winCache.set(key, c);
  }
  ctx.drawImage(c, x, y);
}

export interface MItem { label: string; right?: string; off?: boolean }
export function* menu(items: MItem[], x: number, y: number, w: number, o: { cols?: number; cancel?: boolean; onMove?: (i: number) => void; start?: number; colW?: number; h?: number } = {}): Co<number> {
  const cols = o.cols || 1, rows = Math.ceil(items.length / cols), h = o.h ?? rows * 18 + 14, colW = o.colW || (w - 16) / cols;
  const y0 = y + Math.round((h - rows * 18) / 2) + 1;
  let i = Math.min(o.start || 0, items.length - 1);
  o.onMove?.(i);
  const draw = (ctx: Ctx) => {
    win(ctx, x, y, w, h);
    items.forEach((it, k) => {
      const cx = x + 22 + (k % cols) * colW, cy = y0 + ((k / cols) | 0) * 18;
      text(ctx, it.label, cx, cy, it.off ? '#7c7ca0' : k === i ? '#fff0a0' : '#ffffff');
      if (it.right) text(ctx, it.right, x + w - 10, cy, it.off ? '#7c7ca0' : '#9fe8ff', '#0a0818', 2);
      if (k === i) ctx.drawImage(props().cur, cx - 13 + Math.round(Math.sin(clock.t * 0.2)), cy + 3);
    });
  };
  ui.push(draw);
  try {
    yield;
    for (;;) {
      let n = i;
      if (input.hit('down')) n = i + cols;
      if (input.hit('up')) n = i - cols;
      if (input.hit('right')) n = i + 1;
      if (input.hit('left')) n = i - 1;
      if (cols === 1) n = (n + items.length) % items.length;
      if (n !== i && n >= 0 && n < items.length) { i = n; se('cur'); o.onMove?.(i); }
      if (input.hit('ok')) { if (items[i].off) se('no'); else { se('ok'); return i; } }
      if (o.cancel && input.hit('cancel')) { se('no'); return -1; }
      yield;
    }
  } finally { const k = ui.indexOf(draw); if (k >= 0) ui.splice(k, 1); }
}

const NOHEAD = '、。！？」』》】…）ー', OPEN = '「『《【（';
export function wrap(s: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of s.split('\n')) {
    let line = '', w = 0;
    for (const ch of para) {
      const cw = tw(ch);
      if ((w + cw > maxW && !NOHEAD.includes(ch)) || (OPEN.includes(ch) && w + cw + 16 > maxW)) { out.push(line); line = ''; w = 0; }
      line += ch; w += cw;
    }
    out.push(line);
  }
  return out;
}
/** 会話ウィンドウ (タイプライタ表示) */
export function* say(name: string, body: string, top = false): Co {
  const x = 28, w = W - 56, h = 68, y = top ? 8 : H - h - 8, lines = wrap(body, w - 30);
  for (let p0 = 0; p0 < lines.length; p0 += 3) {
    const page = lines.slice(p0, p0 + 3), n = Array.from(page.join('')).length;
    let shown = 0, done = false;
    const draw = (ctx: Ctx) => {
      win(ctx, x, y, w, h);
      if (name) { const nw = tw(name) + 22, ny = top ? y + h - 6 : y - 16; win(ctx, x + 8, ny, nw, 22); text(ctx, name, x + 19, ny + 3, '#ffe890'); }
      let left = shown;
      page.forEach((ln, k) => { const chars = Array.from(ln); if (left > 0) text(ctx, chars.slice(0, left).join(''), x + 14, y + 8 + k * 18); left -= chars.length; });
      if (done && (clock.t >> 4) & 1) ctx.drawImage(props().curD, x + w - 22, y + h - 15);
    };
    ui.push(draw);
    try {
      yield;
      for (;;) {
        if (!done) {
          if (clock.t % 2 === 0) { shown++; if (shown % 3 === 0) se('txt'); }
          if (input.hit('ok') || input.hit('cancel')) shown = n;
          if (shown >= n) done = true;
        } else if (input.hit('ok') || input.hit('cancel')) { se('cur'); break; }
        yield;
      }
    } finally { const k = ui.indexOf(draw); if (k >= 0) ui.splice(k, 1); }
  }
}
/** 2倍角の見出し文字 */
const bigCache = new Map<string, HTMLCanvasElement>();
export function bigText(ctx: Ctx, s: string, cx: number, y: number, col = '#ffffff', sh = '#0a0818') {
  const key = s + col;
  let c = bigCache.get(key);
  if (!c) {
    const a = document.createElement('canvas');
    a.width = tw(s) + 4; a.height = 20;
    text(a.getContext('2d')!, s, 2, 2, col, sh, 0, true);
    c = document.createElement('canvas');
    c.width = a.width * 2; c.height = 40;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(a, 0, 0, c.width, c.height);
    bigCache.set(key, c);
  }
  ctx.drawImage(c, Math.round(cx - c.width / 2), y);
}
export function bar(ctx: Ctx, x: number, y: number, w: number, k: number, col: string, hi: string) {
  ctx.fillStyle = '#07061a'; ctx.fillRect(x - 1, y - 1, w + 2, 5);
  ctx.fillStyle = '#2a2c50'; ctx.fillRect(x, y, w, 3);
  const f = Math.max(0, Math.min(w, Math.round(w * k)));
  if (f > 0) { ctx.fillStyle = col; ctx.fillRect(x, y, f, 3); ctx.fillStyle = hi; ctx.fillRect(x, y, f, 1); }
}
