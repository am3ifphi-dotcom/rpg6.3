export const WIDTH = 960;
export const HEIGHT = 540;
export const regions = ['sanctum', 'grove', 'cavern', 'sky'] as const;
export type Zone = (typeof regions)[number];
export type Point = { x: number; y: number };
export type ObjectId =
  'lilia' | 'altar' | 'chest' | 'sign' | 'rune' | 'spring' | 'west' | 'east' | 'south' | 'return';
export type Landmark = Point & {
  id: ObjectId;
  label: string;
  w: number;
  h: number;
  range: number;
  to?: Zone;
};

export const titles: Record<Zone, string> = {
  sanctum: '星詠みの聖域',
  grove: '陽だまりの古森',
  cavern: '月影の水晶洞',
  sky: '天空の遺跡',
};

export const areas: Record<Zone, Landmark[]> = {
  sanctum: [
    { id: 'lilia', x: 365, y: 384, w: 54, h: 85, range: 64, label: 'リリアと話す' },
    { id: 'altar', x: 480, y: 178, w: 61, h: 116, range: 70, label: '水晶を調べる' },
    { id: 'chest', x: 728, y: 334, w: 46, h: 45, range: 60, label: '宝箱を開ける' },
    { id: 'sign', x: 191, y: 334, w: 46, h: 50, range: 58, label: '道しるべを読む' },
    { id: 'west', x: 16, y: 346, w: 64, h: 37, range: 75, label: '陽だまりの古森へ', to: 'grove' },
    { id: 'east', x: 944, y: 346, w: 64, h: 37, range: 75, label: '月影の水晶洞へ', to: 'cavern' },
    { id: 'south', x: 480, y: 526, w: 98, h: 44, range: 65, label: '天空の遺跡へ', to: 'sky' },
  ],
  grove: [
    { id: 'chest', x: 168, y: 274, w: 46, h: 45, range: 60, label: '宝箱を開ける' },
    { id: 'rune', x: 480, y: 171, w: 80, h: 105, range: 62, label: '古樹の碑を読む' },
    { id: 'return', x: 944, y: 307, w: 60, h: 50, range: 75, label: '聖域へ戻る', to: 'sanctum' },
  ],
  cavern: [
    { id: 'chest', x: 674, y: 249, w: 46, h: 45, range: 60, label: '宝箱を開ける' },
    { id: 'spring', x: 473, y: 244, w: 103, h: 77, range: 60, label: '泉を調べる' },
    { id: 'return', x: 16, y: 356, w: 60, h: 53, range: 75, label: '聖域へ戻る', to: 'sanctum' },
  ],
  sky: [{ id: 'return', x: 480, y: 526, w: 145, h: 45, range: 67, label: '聖域へ戻る', to: 'sanctum' }],
};

export const entrances: Record<Zone, Point> = {
  sanctum: { x: 480, y: 399 },
  grove: { x: 850, y: 308 },
  cavern: { x: 106, y: 352 },
  sky: { x: 480, y: 429 },
};

export const spawns: Record<Zone, Point[]> = {
  sanctum: [],
  grove: [
    { x: 590, y: 363 },
    { x: 380, y: 412 },
    { x: 480, y: 253 },
    { x: 249, y: 345 },
  ],
  cavern: [
    { x: 312, y: 308 },
    { x: 475, y: 428 },
    { x: 590, y: 307 },
    { x: 697, y: 396 },
  ],
  sky: [{ x: 480, y: 285 }],
};

// Foot-level contours of the four painted maps, including the narrow stairways.
const outlines: Record<Zone, number[][]> = {
  sanctum: [
    [3, 336],
    [70, 317],
    [108, 293],
    [166, 270],
    [224, 283],
    [235, 313],
    [264, 324],
    [280, 334],
    [311, 339],
    [333, 342],
    [368, 321],
    [406, 319],
    [439, 320],
    [439, 246],
    [385, 232],
    [350, 212],
    [333, 183],
    [339, 155],
    [384, 133],
    [412, 117],
    [552, 117],
    [579, 135],
    [622, 159],
    [627, 186],
    [609, 214],
    [574, 233],
    [521, 246],
    [521, 320],
    [556, 319],
    [586, 340],
    [643, 339],
    [711, 309],
    [728, 282],
    [786, 269],
    [856, 294],
    [903, 311],
    [957, 331],
    [957, 369],
    [887, 383],
    [838, 395],
    [800, 410],
    [754, 438],
    [692, 439],
    [642, 459],
    [577, 477],
    [527, 500],
    [521, 538],
    [431, 538],
    [426, 510],
    [373, 474],
    [341, 467],
    [294, 446],
    [252, 448],
    [173, 416],
    [112, 404],
    [63, 383],
    [3, 372],
  ],
  grove: [
    [42, 315],
    [130, 271],
    [187, 248],
    [241, 282],
    [328, 283],
    [390, 273],
    [431, 244],
    [431, 179],
    [528, 179],
    [528, 241],
    [552, 268],
    [635, 284],
    [720, 286],
    [788, 244],
    [871, 247],
    [957, 274],
    [957, 339],
    [859, 370],
    [765, 415],
    [725, 452],
    [618, 475],
    [527, 490],
    [428, 490],
    [340, 462],
    [208, 422],
    [127, 421],
    [60, 360],
  ],
  cavern: [
    [3, 321],
    [179, 321],
    [220, 284],
    [193, 253],
    [304, 250],
    [408, 241],
    [470, 266],
    [545, 253],
    [627, 234],
    [696, 231],
    [713, 291],
    [769, 309],
    [763, 338],
    [742, 362],
    [774, 402],
    [683, 440],
    [559, 481],
    [514, 512],
    [433, 510],
    [344, 464],
    [238, 428],
    [194, 400],
    [145, 393],
    [3, 391],
  ],
  sky: [
    [66, 317],
    [142, 272],
    [266, 236],
    [398, 218],
    [555, 218],
    [701, 236],
    [805, 259],
    [887, 309],
    [865, 370],
    [772, 411],
    [673, 432],
    [558, 436],
    [549, 538],
    [410, 538],
    [403, 436],
    [300, 430],
    [195, 416],
    [91, 363],
  ],
};

const ground = new Map<Zone, Uint8Array>();

// A scanline fill gives movement and click navigation the same collision data.
function makeGround(zone: Zone) {
  const mask = new Uint8Array(WIDTH * HEIGHT);
  const border = outlines[zone];
  for (let y = 0; y < HEIGHT; y++) {
    const xs: number[] = [];
    for (let n = 0; n < border.length; n++) {
      const [x1, y1] = border[n];
      const [x2, y2] = border[(n + 1) % border.length];
      if (y1 > y !== y2 > y) xs.push(Math.round(x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length; i += 2) mask.fill(1, y * WIDTH + xs[i], y * WIDTH + xs[i + 1]);
  }
  function block(x: number, y: number, rx: number, ry: number) {
    for (let j = -ry; j <= ry; j++) {
      for (let i = -rx; i <= rx; i++) {
        if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1) mask[(y + j) * WIDTH + x + i] = 0;
      }
    }
  }
  for (const obj of areas[zone]) {
    if (obj.id === 'chest') block(obj.x, obj.y - 7, 25, 15);
    if (obj.id === 'lilia') block(obj.x, obj.y - 2, 22, 13);
    if (obj.id === 'sign') block(obj.x, obj.y - 4, 14, 10);
    if (obj.id === 'altar') block(obj.x, obj.y - 6, 40, 27);
  }
  if (zone === 'sanctum') {
    block(349, 470, 20, 15);
    block(639, 463, 23, 18);
  }
  ground.set(zone, mask);
  return mask;
}

export function walkable(zone: Zone, x: number, y: number) {
  return (
    x >= 0 &&
    x < WIDTH &&
    y >= 0 &&
    y < HEIGHT &&
    (ground.get(zone) ?? makeGround(zone))[Math.floor(y) * WIDTH + Math.floor(x)] === 1
  );
}

export function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clearLine(zone: Zone, a: Point, b: Point) {
  const steps = Math.ceil(distance(a, b) * 1.5);
  for (let i = 1; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps;
    const y = a.y + ((b.y - a.y) * i) / steps;
    // Leave a one-pixel margin around corners when simplifying a grid path.
    if (!walkable(zone, x, y)) return false;
    if (
      i > 4 &&
      i < steps - 4 &&
      (!walkable(zone, x - 0.7, y) ||
        !walkable(zone, x + 0.7, y) ||
        !walkable(zone, x, y - 0.7) ||
        !walkable(zone, x, y + 0.7))
    )
      return false;
  }
  return true;
}

// Find the closest reachable point to a tap, then remove unnecessary turns.
export function route(zone: Zone, from: Point, end: Point) {
  if (clearLine(zone, from, end)) return [end];
  const step = 6;
  const stride = WIDTH / step;
  const count = (stride * HEIGHT) / step;
  const previous = new Int16Array(count).fill(-1);
  const queue = new Int16Array(count);
  const at = (index: number) => ({ x: (index % stride) * step + 3, y: Math.floor(index / stride) * step + 3 });
  const start = Math.floor(from.y / step) * stride + Math.floor(from.x / step);
  let closest = start;
  let min = Infinity;
  queue[0] = previous[start] = start;
  let size = 1;
  for (let i = 0; i < size; i++) {
    const current = queue[i];
    const p = at(current);
    const dist = distance(p, end);
    if (dist < min) {
      min = dist;
      closest = current;
      if (dist < 3) break;
    }
    for (let y = -1; y <= 1; y++) {
      for (let x = -1; x <= 1; x++) {
        const index = current + x + y * stride;
        if (previous[index] !== -1 || !walkable(zone, p.x + x * step, p.y + y * step)) continue;
        previous[index] = current;
        queue[size++] = index;
      }
    }
  }
  const back: Point[] = [];
  for (let cur = closest; cur !== start; cur = previous[cur]) back.push(at(cur));
  const path: Point[] = [];
  let pos = from;
  for (let n = back.length - 1; n >= 0;) {
    let next = 0;
    while (next < n && !clearLine(zone, pos, back[next])) next++;
    pos = back[next];
    path.push(pos);
    n = next - 1;
  }
  return path;
}
