// キャラクター・敵・ポートレートのドット絵
import { Pix, fromStrings, flipCanvas, hex, ramp, TAU, mulberry32, makeCanvas, ctxOf } from "../core";

// ====================== 主人公 ======================
const HERO_PAL: Record<string, number> = {
  O: hex("#1a1028"), h: hex("#4a2a1e"), H: hex("#7b4630"), J: hex("#b8733f"),
  s: hex("#f8cda8"), S: hex("#cc8c6e"), E: hex("#2a1830"),
  t: hex("#4f6494"), T: hex("#353f66"), l: hex("#7d97c6"),
  g: hex("#f6c552"), G: hex("#a8762a"), B: hex("#6a3f24"),
  p: hex("#4a3b56"), P: hex("#31253c"), b: hex("#80502f"), d: hex("#4c2a1c"),
  r: hex("#9e2036"), R: hex("#e84a40"), m: hex("#dce6f2"), M: hex("#8792aa"),
};

const FRONT_TOP = [
  "................",
  ".....OOOOOO.....",
  "...OOHHHHHHOO...",
  "..OHJJHHHHHHHO..",
  ".OHJJHHHHHHHHhO.",
  ".OHHHHHHHHHHHhO.",
  ".OHHhsHHHhsHHhO.",
  ".OhhsssHhsssshO.",
  ".OhsEssssssEshO.",
  ".OhsEssssssEshO.",
  "..OSssssssssSO..",
  "...OOSssssSOO...",
  "....OrRRRRrO....",
  "...OgrRRrRRgO...",
  "..OtOllgGttOtO..",
  "..OsOtlttttOsO..",
  "...OOBBggBBOO...",
];
const BACK_TOP = [
  "................",
  ".....OOOOOO.....",
  "...OOHHHHHHOO...",
  "..OHHHHHHHJJHO..",
  ".OHHHHHHHHHJJhO.",
  ".OHHHHHHHHHHHhO.",
  ".OHHHHHHHHHHhhO.",
  ".OhHHHHHHHHHhhO.",
  ".OhhHHHHHHHhhhO.",
  ".OhhhHHHHHhhhhO.",
  "..OhhhhhhhhhhO..",
  "...OOhhhhhhOO...",
  "....OrRRRRgO....",
  "...OgtttttGgO...",
  "..OtOttttMmOtO..",
  "..OsOtttMmtOsO..",
  "...OOBBMmBBOO...",
];
const SIDE_TOP = [
  "................",
  ".....OOOOOO.....",
  "...OOHHHHHHOO...",
  "..OHHHHHHHJJHO..",
  "..OHHHHHHHHJJO..",
  ".OHHHHHHHHHHHO..",
  ".OHHHHHHHhsHsO..",
  ".OhHHHHhsssssO..",
  "..OhHHhssssEsO..",
  "..OhhOSsssEsO...",
  "...OO.OSssssO...",
  "......OOOOOO....",
  ".....OrRRRrO....",
  ".....OtgttttO...",
  ".....OttTTtlO...",
  ".....OtTssTtO...",
  ".....OBBggBBO...",
];
const LEGS_STAND = ["....OppppppO....", "....OppPPppO....", "....ObbOObbO....", "....ObbOObbO....", ".....OO..OO....."];
const LEGS_A = ["....OppppppO....", "....OppPOddO....", "....ObbO.OO.....", "....ObbO........", ".....OO........."];
const LEGS_B = ["....OppppppO....", "....OddOPppO....", ".....OO.ObbO....", "........ObbO....", ".........OO....."];
const SIDE_STAND = ["......OppppO....", "......OppPpO....", "......ObbbbO....", "......ObbbbbO...", ".......OOOOO...."];
const SIDE_A = ["......OppppO....", ".....OppOOppO...", "....OppO..OppO..", "....ObbO..ObbbO.", ".....OO....OOO.."];
const SIDE_B = ["......OppppO....", "......OPppPO....", "......OdbbbO....", ".....OddObbbO...", "......OO.OOO...."];

export interface HeroArt {
  /** [dir][frame] dir: 0下 1左 2右 3上 */
  frames: HTMLCanvasElement[][];
  lying: HTMLCanvasElement;
  face: HTMLCanvasElement;
}

export function makeHero(): HeroArt {
  const build = (top: string[], legs: string[], lift: boolean) => {
    const p = new Pix(16, 23);
    const up = fromStrings(top, HERO_PAL);
    const lg = fromStrings(legs, HERO_PAL);
    p.blit(lg, 0, 17);
    p.blit(up, 0, lift ? 0 : 1);
    return p;
  };
  const dir = (top: string[], st: string[], a: string[], b: string[]) =>
    [build(top, st, false), build(top, a, true), build(top, st, false), build(top, b, true)].map((p) => p.canvas());
  const down = dir(FRONT_TOP, LEGS_STAND, LEGS_A, LEGS_B);
  const upF = dir(BACK_TOP, LEGS_STAND, LEGS_A, LEGS_B);
  const right = dir(SIDE_TOP, SIDE_STAND, SIDE_A, SIDE_B);
  const left = right.map(flipCanvas);
  const lying = build(FRONT_TOP, LEGS_STAND, false).rotated(Math.PI / 2).canvas();
  const face = fromStrings(FRONT_TOP.slice(0, 14), HERO_PAL).canvas();
  return { frames: [down, left, right, upF], lying, face };
}

// ====================== NPC ======================
function npc(rows: string[], pal: Record<string, string>) {
  const full: Record<string, number> = { O: hex("#1a1028"), s: hex("#f3c39e"), S: hex("#c58466"), E: hex("#24142c") };
  for (const k in pal) full[k] = hex(pal[k]);
  return fromStrings(rows, full).canvas();
}

export function makeNPCs(): Record<string, HTMLCanvasElement> {
  return {
    elder: npc(
      [
        "................",
        "......OOOO......",
        "....OOwwwwOO....",
        "...OwwwwwwwwO...",
        "..OwwsssssswwOo.",
        "..OwsssssssswOoo",
        "..OsKKssssKKsOo.",
        "..OssEssssEssOk.",
        "..OSssssssssSOk.",
        "...OwwwSSwwwO.k.",
        "..OuwwwwwwwwuOk.",
        ".OuUwwwwwwwwUukk",
        ".OuUuwwwwwwuUssk",
        ".OuUuuwwwwuuUuOk",
        ".OuUuuuwwuuuUuOk",
        "..OuUuuuuuuUuOk.",
        "..OUuuuggguuUOk.",
        "..OUuuuuuuuuUOk.",
        "..OUUuuuuuuUUOk.",
        "..OgggggggggggO.",
        "...OOOOOOOOOO...",
      ],
      { w: "#e9e4f2", K: "#ffffff", u: "#6446a0", U: "#432d70", g: "#f2c14e", k: "#8a5a32", o: "#7ff6ff" }
    ),
    smith: npc(
      [
        "................",
        ".....OOOOOO.....",
        "...OOssssssOO...",
        "..OssssssssssO..",
        "..OsSssssssSsO..",
        ".OOsssssssssssO.",
        ".OssEEssssEEssO.",
        ".OsssEssssEsssO.",
        ".OSsskkkkkksSO..",
        "..OkkkkkkkkkkO..",
        ".OOkkkkkkkkkkOO.",
        "OssOkkkkkkkkOssO",
        "OssOaaakkaaaOssO",
        "OssOaaaaaaaaOssO",
        ".OOOaaAAAAaaOOO.",
        "...OaaaaaaaaO...",
        "...OaaaggaaaO...",
        "...OppppppppO...",
        "...OppOOOOppO...",
        "...ObbO..ObbO...",
        "...ObbO..ObbO...",
        "....OO....OO....",
      ],
      { k: "#4a362c", a: "#96623c", A: "#644128", g: "#c8ccd6", p: "#3c3244", b: "#5a3522" }
    ),
    mirei: npc(
      [
        "................",
        ".....OOOOOO.....",
        "...OOnnnnnnOO...",
        "..OnnnnnnnnnnO..",
        ".OnnNNNNNNNNnnO.",
        ".OnNffffffffNnO.",
        ".OnNfssssssfNnO.",
        ".OnNsEssssEsNnO.",
        ".OnNsEssssEsNnO.",
        ".OnnOSssssSOnnO.",
        "..OnnOOrrOOnnO..",
        "..OnnNqqqqNnnO..",
        ".OsOnqqqqqqnOsO.",
        ".OsOnnqggqnnOsO.",
        "..OOnnnnnnnnOO..",
        "...OnnnnnnnnO...",
        "...OnNnnnnNnO...",
        "..OnnNnnnnNnnO..",
        "..OnNNnnnnNNnO..",
        "..OggggggggggO..",
        "...OObbOObbOO...",
        "....OOOOOOOO....",
      ],
      { n: "#46976a", N: "#2b6444", f: "#f4d272", r: "#e05a5a", q: "#f4f0e6", g: "#f2c14e", b: "#5a3522" }
    ),
    nono: npc(
      [
        "................",
        ".....OOOOOO.....",
        "...OOiiiiiiOO...",
        "..OiiIiiiiIiiO..",
        "..OiiiiiiiiiiO..",
        ".OiisssiisssiiO.",
        ".OisEssssssEsiO.",
        ".OisEssssssEsiO.",
        "..OsrsssssrsO...",
        "...OOssssssOO...",
        "....OyyyyyyO....",
        "..OsOyyYYyyOsO..",
        "..OOOyyyyyyOOO..",
        "....OyyyyyyO....",
        "....OppOOppO....",
        "....ObbOObbO....",
        ".....OO..OO.....",
      ],
      { i: "#ec8a3a", I: "#ffc070", y: "#e8c844", Y: "#b09020", r: "#ff8a7a", p: "#4a6a9a", b: "#6a3f24" }
    ),
    cecil: npc(
      [
        "................",
        "..........OO....",
        ".....OOOOOFFO...",
        "...OOvvvvvFvOO..",
        "..OvvvvvvvvvvvO.",
        ".OOOOOOOOOOOOOOO",
        "..OHsssssssHHO..",
        "..OHsEssssEsHO..",
        "..OhsssssssshO..",
        "...OOSssssSOOo..",
        "....OccccccOko..",
        "..OsOcCccCcOkO..",
        "..OsOcccccckkkO.",
        "...OOcggggckLkO.",
        "....OccccccOkkO.",
        "....OcCccCcOOO..",
        "....OppppppO....",
        "....OppOOppO....",
        "....ObbOObbO....",
        "....ObbOObbO....",
        ".....OO..OO.....",
      ],
      { v: "#2f7696", F: "#ff5a6a", H: "#d8a050", h: "#a8742e", c: "#8a4478", C: "#5e2c54", g: "#f2c14e", k: "#c0803c", L: "#3a2010", o: "#c0803c", p: "#3a3048", b: "#5a3522" }
    ),
    baldo: npc(
      [
        "................",
        ".....OOOOOO.....",
        "...OOmmmmmmOO...",
        "..OmmmMMMMmmmO..",
        "..OmmmmmmmmmmO..",
        ".OOMMMMMMMMMMOO.",
        "..OsssssssssssO.",
        "..OsEEssssEEsO..",
        "..OsssssssssSO..",
        "..OwwwwwwwwwwO..",
        "...OOwwwwwwOO...",
        "..OmMMMMMMMMmO..",
        ".OmOmmmggmmmOmO.",
        ".OsOmmmmmmmmOsO.",
        ".OOOMMMMMMMMOOO.",
        "....OBBggBBO....",
        "....OppppppO....",
        "....OppOOppO....",
        "....ObbOObbO....",
        "....ObbOObbO....",
        ".....OO..OO.....",
      ],
      { m: "#c4cede", M: "#77829c", w: "#d8d4e0", g: "#f2c14e", B: "#5a3522", p: "#3c3850", b: "#4a3424" }
    ),
  };
}

// ====================== 敵 ======================
export interface Anim {
  r: HTMLCanvasElement[];
  l: HTMLCanvasElement[];
}
const anim = (frames: Pix[]): Anim => {
  const r = frames.map((f) => f.canvas());
  return { r, l: r.map(flipCanvas) };
};

function slime(rm: number[], dark: number, leaf: boolean) {
  return anim(
    [0, 1, 0, -1].map((sq) => {
      const p = new Pix(22, 20);
      const rx = 8 + sq * 1.3;
      const ry = 6.5 - sq;
      const cy = 18 - ry;
      p.ball(11, cy, rx, ry, rm);
      p.set(11 - rx * 0.5, cy - ry * 0.45, hex("#ffffff"));
      p.set(11 - rx * 0.5 + 1, cy - ry * 0.45, hex("#ffffff"));
      p.set(11 - rx * 0.5, cy - ry * 0.45 + 1, hex("#ffffff"));
      const ey = Math.round(cy + 0.5);
      p.rect(8, ey - 1, 2, 3, dark);
      p.rect(13, ey - 1, 2, 3, dark);
      p.set(8, ey - 1, hex("#ffffff"));
      p.set(13, ey - 1, hex("#ffffff"));
      if (leaf) {
        p.line(11, cy - ry, 11, cy - ry - 3, hex("#2f5a24"));
        p.ellipse(13.5, cy - ry - 3, 3, 1.7, hex("#9ade54"));
        p.set(9, cy - ry, hex("#9ade54"));
      }
      p.outline(dark);
      return p;
    })
  );
}

function shroom() {
  const cap = ramp("#4c1440", "#781c50", "#a82a5c", "#d8486c", "#f57e8c");
  const stem = ramp("#8a7060", "#b89a84", "#e0c8a8", "#f8ead0");
  const dark = hex("#2a0c24");
  return anim(
    [0, 1, 2, 3].map((f) => {
      const p = new Pix(26, 26);
      const bob = f % 2;
      p.ellipse(9 + (f === 1 ? -1 : 0), 23.5, 3, 1.8, hex("#6a4a3a"));
      p.ellipse(17 + (f === 3 ? 1 : 0), 23.5, 3, 1.8, hex("#6a4a3a"));
      p.ball(13, 18 + bob, 6.5, 6, stem);
      p.ball(13, 11 + bob, 12, 9, cap, 0.7, 13 + bob);
      p.rect(3, 13 + bob, 20, 1, cap[0]);
      p.ellipse(8, 7 + bob, 2.4, 1.8, hex("#ffe6d0"));
      p.ellipse(17, 5.5 + bob, 1.8, 1.6, hex("#ffe6d0"));
      p.ellipse(20, 11 + bob, 1.6, 1.2, hex("#ffe6d0"));
      p.ellipse(12, 11 + bob, 1.1, 1, hex("#ffe6d0"));
      p.rect(10, 16 + bob, 2, 3, dark);
      p.rect(15, 16 + bob, 2, 3, dark);
      p.set(10, 16 + bob, hex("#ff5a7a"));
      p.set(15, 16 + bob, hex("#ff5a7a"));
      p.outline(dark);
      return p;
    })
  );
}

function wolf(rm: number[], eye: number, ice: boolean) {
  const dark = hex(ice ? "#1c2c50" : "#150c22");
  const back = rm.map((_, i) => rm[Math.max(0, i - 1)]);
  return anim(
    [0, 1, 2, 3].map((f) => {
      const p = new Pix(40, 28);
      const leg = [[-3, 3], [0, 0], [3, -3], [0, 0]][f];
      const bob = f % 2 === 1 ? -1 : 0;
      p.curve(10, 14 + bob, 3, 13 + bob, 3, 6 + bob + (f % 2) * 2, 3.5, 1.2, rm);
      p.taper(13, 17 + bob, 11 + leg[1], 25, 2.6, 1.4, back);
      p.taper(16, 17 + bob, 15 - leg[1], 25, 2.6, 1.4, rm);
      p.taper(24, 17 + bob, 23 + leg[0], 25, 2.6, 1.4, back);
      p.taper(27, 17 + bob, 28 - leg[0], 25, 2.6, 1.4, rm);
      p.ball(19, 15 + bob, 11.5, 6.5, rm);
      p.ball(27, 12 + bob, 6, 6, rm);
      p.ball(31, 10 + bob, 5.5, 5, rm);
      p.poly([[33, 9 + bob], [39, 11.5 + bob], [39, 13 + bob], [33, 14 + bob]], rm[2]);
      p.poly([[27, 7 + bob], [28, 1 + bob], [32, 6 + bob]], rm[rm.length - 1]);
      p.poly([[31, 6 + bob], [35, 2 + bob], [35, 8 + bob]], rm[1]);
      p.set(33, 9 + bob, eye);
      p.set(34, 9 + bob, eye);
      p.set(38, 11 + bob, dark);
      p.line(34, 13 + bob, 38, 13 + bob, dark);
      p.set(35, 14 + bob, hex("#ffffff"));
      if (ice) {
        const c1 = hex("#bff4ff");
        const c2 = hex("#5ac8f0");
        p.poly([[15, 10 + bob], [13, 4 + bob], [18, 9 + bob]], c1);
        p.poly([[19, 9 + bob], [20, 3 + bob], [23, 10 + bob]], c2);
        p.poly([[23, 8 + bob], [22, 4 + bob], [26, 8 + bob]], c1);
      }
      p.outline(dark);
      return p;
    })
  );
}

function bat() {
  const body = ramp("#2a0c14", "#4c141c", "#7a2020", "#a83224", "#d8582c");
  const wing = hex("#6a1a28");
  const edge = hex("#ff8a30");
  const dark = hex("#1c060c");
  return anim(
    [0, 1, 2, 3].map((f) => {
      const wy = [-7, -1, 5, -1][f];
      const p = new Pix(38, 26);
      for (const s of [-1, 1]) {
        const X = (x: number) => 19 + s * x;
        p.poly(
          [
            [X(3), 11], [X(10), 8 + wy * 0.6], [X(18), 11 + wy], [X(14), 13 + wy * 0.8],
            [X(12), 12 + wy * 0.5], [X(10), 17 + wy * 0.3], [X(7), 15], [X(3), 16],
          ],
          wing
        );
        p.line(X(3), 11, X(10), 8 + wy * 0.6, edge);
        p.line(X(10), 8 + wy * 0.6, X(18), 11 + wy, edge);
      }
      p.ball(19, 13, 5.5, 6, body);
      p.poly([[15, 9], [15, 3], [18, 8]], body[3]);
      p.poly([[20, 8], [23, 3], [23, 9]], body[2]);
      p.rect(16, 11, 2, 2, hex("#ffe040"));
      p.rect(20, 11, 2, 2, hex("#ffe040"));
      p.set(17, 16, hex("#ffffff"));
      p.set(20, 16, hex("#ffffff"));
      p.outline(dark);
      return p;
    })
  );
}

function magmaGolem() {
  const rock = ramp("#1c1420", "#2e222e", "#46343c", "#624a4a", "#80625a");
  const lava = hex("#ff8a20");
  const lava2 = hex("#ffd860");
  const dark = hex("#0e0810");
  return anim(
    [0, 1, 2, 3].map((f) => {
      const p = new Pix(40, 40);
      const sw = [0, 1, 0, -1][f];
      const bob = f % 2;
      p.ball(14, 35 - Math.max(0, sw) * 2, 5, 4.5, rock);
      p.ball(26, 35 - Math.max(0, -sw) * 2, 5, 4.5, rock);
      p.ball(20, 22 + bob, 12, 11, rock);
      p.ball(6, 21 + bob + sw * 2, 5.5, 5.5, rock);
      p.ball(34, 21 + bob - sw * 2, 5.5, 5.5, rock);
      p.ball(5.5, 30 + bob + sw * 2, 5, 5, rock);
      p.ball(34.5, 30 + bob - sw * 2, 5, 5, rock);
      p.ball(20, 9 + bob, 7, 6.5, rock);
      p.line(20, 14 + bob, 15, 21 + bob, lava);
      p.line(15, 21 + bob, 18, 27 + bob, lava);
      p.line(20, 14 + bob, 26, 23 + bob, lava);
      p.line(24, 20 + bob, 21, 30 + bob, lava);
      p.ellipse(20, 20 + bob, 2.4, 2.4, lava);
      p.set(20, 20 + bob, lava2);
      p.set(19, 19 + bob, lava2);
      p.line(4, 29 + bob + sw * 2, 7, 33 + bob + sw * 2, lava);
      p.line(36, 27 + bob - sw * 2, 33, 31 + bob - sw * 2, lava);
      p.rect(16, 8 + bob, 2, 2, lava2);
      p.rect(22, 8 + bob, 2, 2, lava2);
      p.outline(dark);
      return p;
    })
  );
}

function wisp(rm: number[], outer: number, core: number, dark: number) {
  return anim(
    [0, 1, 2, 3].map((f) => {
      const p = new Pix(22, 28);
      const sw = [0, 1.5, 0, -1.5][f];
      p.poly([[3, 18], [5, 9 + (f % 2) * 2], [8, 13], [11 + sw, 1], [13, 11], [17, 7 - (f % 2) * 2], [19, 18]], outer);
      p.ball(11, 19, 8, 7.5, rm);
      p.ellipse(11, 20, 4.5, 4.5, core);
      p.rect(8, 18, 2, 3, dark);
      p.rect(13, 18, 2, 3, dark);
      p.set(10 + (f % 2), 24, dark);
      p.set(11 + (f % 2), 24, dark);
      p.outline(dark);
      return p;
    })
  );
}

function knight() {
  const armor = ramp("#1e2a4a", "#324676", "#4a68a4", "#7496cc", "#b8d8f8");
  const cape = hex("#2a3c70");
  const dark = hex("#0c1024");
  return anim(
    [0, 1, 2, 3].map((f) => {
      const p = new Pix(34, 38);
      const sw = [0, 1, 0, -1][f];
      p.poly([[10, 13], [24, 13], [28, 33 + sw], [6, 33 - sw]], cape);
      p.rect(11, 27 - Math.max(0, sw) * 2, 5, 9, armor[1]);
      p.rect(18, 27 - Math.max(0, -sw) * 2, 5, 9, armor[1]);
      p.rect(11, 34 - Math.max(0, sw) * 2, 6, 3, armor[2]);
      p.rect(18, 34 - Math.max(0, -sw) * 2, 6, 3, armor[2]);
      p.ball(17, 21, 8, 8.5, armor);
      p.ball(8, 16, 5, 4.5, armor);
      p.ball(26, 16, 5, 4.5, armor);
      p.ball(17, 9, 6.5, 7, armor);
      p.rect(12, 9, 10, 2, dark);
      p.set(14, 9, hex("#8ffcff"));
      p.set(19, 9, hex("#8ffcff"));
      p.poly([[15, 3], [17, -1], [22, 4]], hex("#9ae8ff"));
      p.rect(14, 26, 7, 2, hex("#f2c14e"));
      p.rect(29, 3, 3, 19, hex("#d8f4ff"));
      p.rect(29, 3, 1, 19, hex("#88c8e8"));
      p.set(30, 2, hex("#ffffff"));
      p.rect(26, 22, 8, 2, hex("#f2c14e"));
      p.rect(29, 24, 3, 4, hex("#5a3a24"));
      p.poly([[2, 17], [11, 17], [11, 26], [6.5, 31], [2, 26]], hex("#3a5a96"));
      p.line(6.5, 19, 6.5, 28, hex("#bfe8ff"));
      p.line(3, 22, 10, 22, hex("#bfe8ff"));
      p.outline(dark);
      return p;
    })
  );
}

function voidling() {
  const v = ramp("#0e0618", "#200c34", "#3a1456", "#5a2078", "#8a3aa8");
  const dark = hex("#06020c");
  return anim(
    [0, 1, 2, 3].map((f) => {
      const p = new Pix(28, 28);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + f * 0.26;
        p.curve(14, 14, 14 + Math.cos(a + 0.5) * 9, 14 + Math.sin(a + 0.5) * 9, 14 + Math.cos(a) * 13, 14 + Math.sin(a) * 13, 2.4, 0.6, v[2]);
      }
      p.ball(14, 14, 7.5, 7.5, v);
      p.ellipse(14, 14, 4.5, 3.2, hex("#ff5ac0"));
      p.ellipse(14, 14, 3, 2.2, hex("#ffd0f0"));
      p.rect(13, 12, 2, 5, dark);
      p.outline(dark);
      return p;
    })
  );
}

export function makeEnemies(): Record<string, Anim> {
  return {
    slime: slime(ramp("#1d5a86", "#2a80b0", "#3aaad2", "#6ad4ea", "#b4f4fa"), hex("#0c2846"), false),
    mossSlime: slime(ramp("#14401e", "#206030", "#34883c", "#5ab848", "#a8e870"), hex("#08240e"), true),
    shroom: shroom(),
    wolf: wolf(ramp("#1a1030", "#2c1e48", "#402c64", "#584084", "#7a5ca8"), hex("#ff4060"), false),
    bat: bat(),
    magma: magmaGolem(),
    fireWisp: wisp(ramp("#a81c08", "#e04410", "#ff7a18", "#ffb030", "#ffe070"), hex("#e0340c", 230), hex("#fff6c0"), hex("#4a0c04")),
    frostWolf: wolf(ramp("#3a5480", "#5a7cac", "#86a8d0", "#b4d0ec", "#e8f6ff"), hex("#30f0ff"), true),
    knight: knight(),
    iceWisp: wisp(ramp("#1a3a90", "#2a62c0", "#3a90e0", "#70c8ff", "#c0f0ff"), hex("#2a5ac8", 230), hex("#f0ffff"), hex("#08184a")),
    voidling: voidling(),
  };
}

// ====================== ポートレート ======================
interface Face {
  bg: [string, string];
  skin?: string[];
  hair: string[];
  style: "spiky" | "long" | "bald" | "hood" | "hat" | "helmet" | "child";
  eye: string;
  cloth: string[];
  beard?: string[];
  brow?: string;
  accent?: string;
}

function facePortrait(f: Face) {
  const bg = new Pix(48, 48);
  const c1 = hex(f.bg[0]);
  const c2 = hex(f.bg[1]);
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) bg.set(x, y, (y + ((x * 7 + y * 3) % 5) * 2) % 48 > 26 ? c2 : c1);
  const rng = mulberry32(f.hair[0].charCodeAt(1) * 99);
  for (let i = 0; i < 14; i++) bg.set(rng() * 48, rng() * 30, hex("#ffffff", 120));
  const p = new Pix(48, 48);
  const skin = (f.skin ?? ["#9a5a48", "#c98a6a", "#eab390", "#fbd3ae"]).map((c) => hex(c));
  const hair = f.hair.map((c) => hex(c));
  const cloth = f.cloth.map((c) => hex(c));
  const O = hex("#1a1028");
  if (f.style === "long" || f.style === "child") p.ball(24, 27, 17, 19, hair);
  if (f.style === "hood") p.ball(24, 23, 18, 21, cloth);
  p.ball(24, 50, 19, 12, cloth);
  p.rect(21, 34, 7, 6, skin[1]);
  p.ball(24, 24, 11.5, 13, skin);
  p.ball(12.5, 26, 2.5, 3.5, skin);
  p.ball(35.5, 26, 2.5, 3.5, skin);
  const eye = hex(f.eye);
  for (const ex of [17, 27]) {
    p.rect(ex, 24, 4, 5, hex("#ffffff"));
    p.rect(ex + 1, 24, 3, 5, eye);
    p.rect(ex + 1, 26, 2, 3, O);
    p.set(ex + 1, 24, hex("#ffffff"));
    p.set(ex + 2, 25, hex("#ffffff"));
    p.rect(ex - 1, 23, 6, 1, O);
    p.rect(ex, 21, 4, 1, f.brow ? hex(f.brow) : hair[1]);
  }
  p.set(23, 30, skin[0]);
  p.set(24, 30, skin[1]);
  p.rect(21, 33, 6, 1, hex("#8a3a3a"));
  p.set(15, 30, hex("#f08a80"));
  p.set(16, 30, hex("#f08a80"));
  p.set(32, 30, hex("#f08a80"));
  p.set(33, 30, hex("#f08a80"));
  if (f.beard) {
    const b = f.beard.map((c) => hex(c));
    p.ball(24, 39, 11, 9, b);
    p.ball(19, 32, 5, 2.5, b);
    p.ball(29, 32, 5, 2.5, b);
    p.rect(22, 33, 4, 1, hex("#5a2a2a"));
  }
  const spikes = (list: number[][]) => list.forEach((pts, i) => p.poly([[pts[0], pts[1]], [pts[2], pts[3]], [pts[4], pts[5]]], hair[i % 2 ? 1 : 2]));
  if (f.style === "spiky") {
    p.ball(24, 15, 14, 9, hair, 0.8, 19);
    spikes([[10, 16, 6, 28, 16, 17], [38, 16, 42, 29, 32, 17], [12, 12, 5, 9, 20, 8], [20, 8, 22, 0, 30, 8], [30, 9, 40, 4, 37, 16], [14, 14, 17, 25, 22, 13], [21, 12, 25, 22, 28, 12], [28, 13, 33, 22, 35, 12]]);
    p.ball(19, 10, 6, 3, [hair[2], hair[3] ?? hair[2], hair[3] ?? hair[2]]);
  } else if (f.style === "long" || f.style === "child") {
    p.ball(24, 15, 13, 8, hair, 0.8, 18);
    spikes([[12, 13, 13, 30, 19, 14], [36, 13, 35, 30, 29, 14], [17, 12, 21, 21, 26, 12], [24, 12, 29, 20, 31, 12]]);
  } else if (f.style === "hood") {
    p.ball(24, 14, 13, 7, cloth, 0.8, 16);
    spikes([[14, 16, 18, 22, 24, 15], [22, 15, 29, 22, 33, 15]]);
    p.curve(8, 30, 6, 0, 24, 2, 4, 4, cloth);
    p.curve(24, 2, 42, 0, 40, 30, 4, 4, cloth);
  } else if (f.style === "hat") {
    p.ball(24, 15, 13, 6, hair, 0.8, 17);
    p.ellipse(24, 14, 20, 4, cloth[0]);
    p.ellipse(24, 13, 19, 3, cloth[2]);
    p.ball(24, 8, 12, 8, cloth, 0.8, 12);
    p.curve(30, 8, 40, 0, 45, 4, 2.5, 0.8, hex(f.accent ?? "#ff5a6a"));
  } else if (f.style === "helmet") {
    p.ball(24, 14, 15, 11, cloth, 0.8, 19);
    p.rect(9, 18, 30, 3, cloth[1]);
    p.rect(23, 3, 3, 16, hex("#f2c14e"));
    p.rect(10, 20, 3, 14, cloth[1]);
    p.rect(35, 20, 3, 14, cloth[1]);
  } else if (f.style === "bald") {
    p.ball(19, 15, 3, 2, [skin[3], skin[3]]);
  }
  if (f.accent && f.style === "spiky") {
    p.ball(24, 40, 12, 5, [hex("#8a1830"), hex("#b8283a"), hex("#e84a40"), hex("#ff7a60")]);
    p.taper(31, 41, 36, 47, 3, 3.5, [hex("#8a1830"), hex("#b8283a"), hex("#e84a40")]);
  }
  p.outline(O);
  bg.blit(p, 0, 0);
  return bg.canvas();
}

function lumiPortrait() {
  const c = makeCanvas(48, 48);
  const x = ctxOf(c);
  const g = x.createRadialGradient(24, 24, 2, 24, 24, 30);
  g.addColorStop(0, "#fff6c8");
  g.addColorStop(0.35, "#6a6ad0");
  g.addColorStop(1, "#181440");
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  const p = new Pix(48, 48);
  const wing = ramp("#8ad8ff", "#c8f0ff", "#f4fdff");
  p.ball(10, 18, 9, 11, wing);
  p.ball(38, 18, 9, 11, wing);
  p.ball(13, 31, 6, 7, wing);
  p.ball(35, 31, 6, 7, wing);
  p.ball(24, 22, 10, 11, ramp("#c98a6a", "#eab390", "#fbd9b8", "#ffe8d0"));
  p.ball(24, 15, 12, 8, ramp("#c89020", "#f2c14e", "#ffe27a", "#fff4b8"), 0.8, 17);
  p.curve(24, 8, 26, 0, 32, 2, 2, 1, hex("#ffe27a"));
  p.ball(24, 40, 9, 9, ramp("#3a8a8a", "#4ab8a8", "#7ae0c8", "#c8fff0"));
  for (const ex of [19, 27]) {
    p.rect(ex, 21, 3, 4, hex("#2a6ab0"));
    p.set(ex, 21, hex("#ffffff"));
    p.rect(ex, 20, 3, 1, hex("#3a2050"));
  }
  p.rect(22, 28, 4, 1, hex("#a04050"));
  p.set(23, 29, hex("#a04050"));
  p.set(24, 29, hex("#a04050"));
  p.outline(hex("#20184a"));
  x.drawImage(p.canvas(), 0, 0);
  x.fillStyle = "#ffffff";
  for (const [a, b] of [[5, 6], [42, 8], [40, 40], [7, 42], [24, 3]]) {
    x.fillRect(a, b - 1, 1, 3);
    x.fillRect(a - 1, b, 3, 1);
  }
  return c;
}

export function makePortraits(): Record<string, HTMLCanvasElement> {
  return {
    alto: facePortrait({ bg: ["#2a2a5a", "#3a3a7a"], hair: ["#3a1e16", "#5a3222", "#86502f", "#c27c44"], style: "spiky", eye: "#3a7ac8", cloth: ["#2a3250", "#3c4a74", "#5a70a4"], accent: "#e84a40" }),
    lumi: lumiPortrait(),
    elder: facePortrait({ bg: ["#3a2a50", "#4a3468"], hair: ["#9a96b0", "#c8c4da", "#eae6f4"], style: "hood", eye: "#4a5a8a", cloth: ["#2e2050", "#48327a", "#6a4aa4"], beard: ["#aaa6c0", "#d8d4ea", "#f8f6ff"], brow: "#f4f2ff" }),
    smith: facePortrait({ bg: ["#4a2a1a", "#5a3420"], skin: ["#7a4030", "#a8684a", "#cc8a64", "#e4a47c"], hair: ["#2a1c18", "#3a2a22", "#4a362c"], style: "bald", eye: "#4a3020", cloth: ["#4a2e1a", "#6a4228", "#96623c"], beard: ["#1e1410", "#3a2a22", "#584034"] }),
    mirei: facePortrait({ bg: ["#1a4a3a", "#226048"], hair: ["#b07a30", "#d8a848", "#f4d272", "#fff0b0"], style: "hood", eye: "#2a8a5a", cloth: ["#1e4a34", "#2e6e4a", "#48a070"] }),
    nono: facePortrait({ bg: ["#4a3a1a", "#6a5020"], hair: ["#a04a18", "#d06a24", "#f08a3a", "#ffc070"], style: "child", eye: "#4a8a3a", cloth: ["#8a6a10", "#c0a030", "#ecd050"] }),
    cecil: facePortrait({ bg: ["#3a1a3a", "#502450"], hair: ["#8a5a20", "#b8863a", "#d8a850"], style: "hat", eye: "#7a3a8a", cloth: ["#1a4458", "#266078", "#3a86a4"], accent: "#ff5a6a" }),
    baldo: facePortrait({ bg: ["#2a2e40", "#383e58"], skin: ["#8a5040", "#b07460", "#d49a7c", "#eab596"], hair: ["#8a8698", "#b8b4c6", "#dad6e4"], style: "helmet", eye: "#3a4a6a", cloth: ["#4a5270", "#6e7894", "#a8b4cc"], beard: ["#8a8698", "#c0bcd0", "#e8e4f2"] }),
  };
}

// ====================== スキルアイコン ======================
export function makeIcons(): Record<string, string> {
  const O = hex("#140a20");
  const icon = (draw: (p: Pix) => void) => {
    const p = new Pix(18, 18);
    draw(p);
    p.outline(O);
    return p.canvas().toDataURL();
  };
  const star = (p: Pix, cx: number, cy: number, r: number, c: number) => {
    p.poly([[cx, cy - r], [cx + r * 0.3, cy - r * 0.3], [cx + r, cy], [cx + r * 0.3, cy + r * 0.3], [cx, cy + r], [cx - r * 0.3, cy + r * 0.3], [cx - r, cy], [cx - r * 0.3, cy - r * 0.3]], c);
  };
  return {
    attack: icon((p) => {
      p.line(4, 13, 14, 3, hex("#dce6f2"), 2.4);
      p.line(6, 10, 14, 2, hex("#ffffff"));
      p.line(3, 10, 8, 15, hex("#f6c552"), 2);
      p.line(4, 13, 2, 15, hex("#80502f"), 2);
    }),
    dash: icon((p) => {
      p.poly([[7, 3], [15, 9], [7, 15], [9, 9]], hex("#8af0ff"));
      p.rect(2, 6, 5, 2, hex("#d8fcff"));
      p.rect(1, 10, 6, 2, hex("#5ac0ff"));
    }),
    bolt: icon((p) => {
      star(p, 9, 9, 8, hex("#ffd860"));
      star(p, 9, 9, 4.5, hex("#fffbe0"));
    }),
    heal: icon((p) => {
      p.ball(9, 9, 7, 7, ramp("#1a6a3a", "#2a9a4a", "#4ace5a", "#a8f480"));
      p.rect(8, 4, 3, 11, hex("#f4fff0"));
      p.rect(4, 8, 11, 3, hex("#f4fff0"));
    }),
    flame: icon((p) => {
      p.poly([[9, 1], [14, 8], [15, 13], [11, 17], [6, 17], [3, 12], [5, 7], [7, 10]], hex("#ff6a1a"));
      p.poly([[9, 7], [12, 12], [11, 16], [7, 16], [6, 12]], hex("#ffd040"));
      p.ellipse(9, 14, 2, 2.4, hex("#fff6c0"));
    }),
    frost: icon((p) => {
      const c = hex("#aef0ff");
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI + Math.PI / 2;
        p.line(9 - Math.cos(a) * 7, 9 - Math.sin(a) * 7, 9 + Math.cos(a) * 7, 9 + Math.sin(a) * 7, c, 1.6);
      }
      p.ellipse(9, 9, 2.5, 2.5, hex("#ffffff"));
    }),
    ult: icon((p) => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        p.line(9, 9, 9 + Math.cos(a) * 8, 9 + Math.sin(a) * 8, hex(k % 2 ? "#c890ff" : "#ffe890"), 1.6);
      }
      p.ball(9, 9, 4, 4, ramp("#c890ff", "#ffe890", "#ffffff"));
    }),
    potion: icon((p) => {
      p.rect(7, 2, 4, 4, hex("#c8a070"));
      p.rect(6, 5, 6, 2, hex("#dce6f2"));
      p.ball(9, 11.5, 6, 5.5, ramp("#7a1028", "#c0243a", "#f04a50", "#ff9a8a"));
      p.set(7, 10, hex("#ffffff"));
    }),
  };
}
