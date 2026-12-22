// Sprite atlas: loads the baked sheet, grows it with procedurally drawn flora, derives normal maps for dynamic light.
import atlasUrl from '../assets/atlas.webp';
import meta from '../assets/atlas.json';

export interface Spr { x: number; y: number; w: number; h: number; ax: number; ay: number }
export interface AtlasData { w: number; h: number; rgba: Uint8ClampedArray; nrm: Uint8Array; s: Record<string, Spr> }

export function loadImg(url: string): Promise<HTMLImageElement> { return new Promise((res, rej) => { const i = new Image(); i.onload = () => { (i.decode ? i.decode() : Promise.resolve()).then(() => res(i), () => res(i)); }; i.onerror = () => rej(new Error('image')); i.src = url; }); }
export function pixels(img: HTMLImageElement) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height); }
const hx = (s: string): [number, number, number] => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

export async function buildAtlas(): Promise<AtlasData> {
  const img = await loadImg(atlasUrl); const src = pixels(img); const EX = 160; const W = src.width, H = src.height + EX; const px = new Uint8ClampedArray(W * H * 4); px.set(src.data); const s: Record<string, Spr> = {};
  for (const k in meta) { const m = (meta as unknown as Record<string, number[]>)[k]; s[k] = { x: m[0], y: m[1], w: m[2], h: m[3], ax: m[4], ay: m[5] }; }
  let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let cx = 1, cy = src.height + 1, rh = 0;
  const alloc = (n: string, w: number, h: number, ax = w >> 1, ay = h) => { if (cx + w + 1 > W) { cx = 1; cy += rh + 1; rh = 0; } const r = { x: cx, y: cy, w, h, ax, ay }; s[n] = r; cx += w + 1; rh = Math.max(rh, h); return r; };
  const put = (r: Spr, x: number, y: number, c: string | [number, number, number], em = 0) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= r.w || y >= r.h) return; const i = ((r.y + y) * W + r.x + x) * 4, k = typeof c === 'string' ? hx(c) : c; px[i] = k[0]; px[i + 1] = k[1]; px[i + 2] = k[2]; px[i + 3] = 255 - em * 120; };
  // grass tufts
  const tuft = (n: string, w: number, h: number, blades: number, cols: string[], plume?: string) => { const r = alloc(n, w, h); for (let b = 0; b < blades; b++) { const x0 = w / 2 + (R() - .5) * w * .5, ht = h * (.5 + R() * .5), bend = (x0 - w / 2) * .8 + (R() - .5) * 4; for (let k = 0; k < ht; k++) { const t = k / ht; const c = cols[Math.min(cols.length - 1, Math.floor(t * cols.length + R() * .4))]; put(r, x0 + bend * t * t, h - 1 - k, c); if (t < .35 && R() < .5) put(r, x0 + bend * t * t + 1, h - 1 - k, cols[0]); if (plume && t > .62) { put(r, x0 + bend * t * t, h - 1 - k, plume, .1); if (R() < .6) put(r, x0 + bend * t * t + (R() < .5 ? 1 : -1), h - 1 - k, '#fff2cf', .1); } } } };
  for (let i = 0; i < 5; i++) { tuft('gn' + i, 11 + (i % 3), 7 + i, 7, ['#13294a', '#1a4a63', '#25787c', '#3fae9a', '#86e2c0']); tuft('gs' + i, 12 + (i % 3), 8 + i, 7, ['#4a2446', '#8a4048', '#c9774a', '#f0b765', '#ffe9ab']); tuft('gt' + i, 13, 17 + i * 2, 5, ['#4a2446', '#8f4a4c', '#cf8a55', '#f2c67d'], '#ffe6b8'); tuft('gw' + i, 11, 10 + i * 2, 5, ['#20305c', '#3a5a92', '#6c9acb', '#b5dcf2']); }
  // higanbana (red spider lily)
  for (let i = 0; i < 6; i++) { const w = 17, h = 17 + (i % 3) * 2; const r = alloc('hb' + i, w, h); const fx = 8 + (i % 2 ? .6 : -.4), fy = 7; for (let k = fy; k < h; k++) put(r, fx + Math.sin(k * .3 + i) * .6, k, k > h - 4 ? '#1c3a44' : '#2f6a5a'); for (let p = 0; p < 9; p++) { const a = -Math.PI * (.02 + p / 8 * .96) + (R() - .5) * .2; const L = 6.4 + R() * 1.6; for (let k = 1; k < L; k += .5) { const t = k / L; const x = fx + Math.cos(a) * k * 1.05, y = fy + Math.sin(a) * k * .82 + t * t * 2.6; put(r, x, y, t > .85 ? '#ffb7a0' : t > .5 ? '#ff4a58' : '#e0243f', .32); } } for (let p = 0; p < 7; p++) { const a = -Math.PI * (.08 + p / 6 * .84); for (let k = 1; k < 4.6; k += .5) put(r, fx + Math.cos(a + .25) * k, fy + 1 + Math.sin(a + .25) * k * .8 + (k > 3 ? 1 : 0), k > 3 ? '#b3122f' : '#ff5e62', .25); } put(r, fx, fy, '#7d0f2a'); put(r, fx, fy + 1, '#7d0f2a'); }
  // star lilies (bloom where a star is buried)
  for (let i = 0; i < 3; i++) { const r = alloc('sf' + i, 13, 15 + i * 2); const f = 6; for (let k = 6; k < r.h; k++) put(r, 6, k, '#3d5f8a'); for (let k = 0; k <= 5; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(r, 6 + dx * k, f + dy * k, k < 2 ? '#ffffff' : k < 4 ? '#ffe9a0' : '#ffc557', 1); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let k = 1; k < 3; k++) put(r, 6 + dx * k, f + dy * k, '#ffd97a', .9); }
  // small ascii props
  const pal: Record<string, [string, number]> = { k: ['#141026', 0], d: ['#4a3424', 0], g: ['#8a6428', 0], G: ['#d9a441', 0], Y: ['#fff0b0', 1], y: ['#ffc247', 1], w: ['#ffffff', 1], r: ['#8e1d38', 0], R: ['#d8344a', 0], b: ['#3c62d8', 1], B: ['#8fd0ff', 1], v: ['#6b3bd0', .8], V: ['#c79bff', 1], s: ['#8d879c', 0], S: ['#cfc8d8', 0] };
  const asc = (n: string, rows: string[]) => { const r = alloc(n, rows[0].length, rows.length); rows.forEach((l, y) => [...l].forEach((ch, x) => { const p = pal[ch]; if (p) put(r, x, y, p[0], p[1]); })); };
  asc('hang', ['....k....', '...kGk...', '..kGGGk..', '.kgGGGgk.', '.kGyYyGk.', '.kgyYygk.', '.kGYwYGk.', '.kgyYygk.', '.kGyYyGk.', '..kGGGk..', '...kgk...', '...kRk...', '....R....', '....r....']);
  asc('candle', ['..y..', '.yYy.', '.yYy.', '..Y..', '.SSs.', '.SSs.', '.SSs.', '.SSs.', 'kgGgk']);
  asc('orb', ['..kkkk..', '.kvVVvk.', 'kvVwwVvk', 'kVwwwwVk', 'kVwwwwVk', 'kvVwwVvk', '.kvVVvk.', '..kkkk..']);
  asc('flask', ['..kGk..', '..kGk..', '.kSSSk.', 'kByyyBk', 'kyYwYyk', 'kyYYYyk', 'kyyyyyk', '.kkkkk.']);
  asc('shard', ['...k...', '..kSk..', '..kSk..', '.kSSsk.', '.kSSsk.', 'kSSSssk', 'kSSsssk', '.kssgk.', '..kkk..']);
  asc('bullet', ['...yy...', '..yYYy..', '.yYwwYy.', 'yYwwwwYy', 'yYwwwwYy', '.yYwwYy.', '..yYYy..', '...yy...']);
  asc('vbullet', ['...vv...', '..vVVv..', '.vVwwVv.', 'vVwwwwVv', 'vVwwwwVv', '.vVwwVv.', '..vVVv..', '...vv...']);
  // outlined pixel digits for damage numbers
  const DG = ['111101101101111', '010110010010111', '111001111100111', '111001011001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
  DG.forEach((d, n) => { const r = alloc('n' + n, 5, 7); for (let y = -1; y < 6; y++) for (let x = -1; x < 4; x++) { const on = (a: number, b: number) => a >= 0 && b >= 0 && a < 3 && b < 5 && d[b * 3 + a] === '1'; if (on(x, y)) put(r, x + 1, y + 1, '#ffffff', 1); else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y + 1) || on(x + 1, y - 1) || on(x - 1, y + 1)) put(r, x + 1, y + 1, '#120a24'); } });
  // normals: inflated silhouette + luminance relief
  const N = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { N[i * 4] = 128; N[i * 4 + 1] = 128; N[i * 4 + 2] = 255; N[i * 4 + 3] = 255; }
  for (const k in s) { const r = s[k]; if (/^(g[nstw]|hb|sf|n)\d$/.test(k)) continue; const w = r.w, h = r.h, d = new Float32Array((w + 2) * (h + 2)); const id = (x: number, y: number) => (y + 1) * (w + 2) + x + 1; const rad = Math.min(14, Math.max(4, Math.min(w, h) * .22)); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[id(x, y)] = px[((r.y + y) * W + r.x + x) * 4 + 3] > 50 ? 99 : 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = id(x, y); if (d[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w - 2] + 1, d[i - w - 3] + 1.4, d[i - w - 1] + 1.4); } for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = id(x, y); if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w + 2] + 1, d[i + w + 3] + 1.4, d[i + w + 1] + 1.4); }
    const e = new Float32Array(d.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = id(x, y); if (!d[i]) continue; const t = Math.min(1, d[i] / rad); const o = ((r.y + y) * W + r.x + x) * 4; e[i] = Math.sqrt(1 - (1 - t) * (1 - t)) * rad * .85 + (px[o] * .3 + px[o + 1] * .59 + px[o + 2] * .11) / 255 * 2.6; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = id(x, y); if (!d[i]) continue; const L = d[i - 1] ? e[i - 1] : e[i] - 1.4, Rr = d[i + 1] ? e[i + 1] : e[i] - 1.4, U = d[i - w - 2] ? e[i - w - 2] : e[i] - 1.4, D = d[i + w + 2] ? e[i + w + 2] : e[i] - 1.4; let nx = (L - Rr) * .5, ny = (U - D) * .5; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l; const o = ((r.y + y) * W + r.x + x) * 4; N[o] = nx * 127 + 128; N[o + 1] = ny * 127 + 128; N[o + 2] = 127 / l + 128; } }
  return { w: W, h: H, rgba: px, nrm: N, s };
}
