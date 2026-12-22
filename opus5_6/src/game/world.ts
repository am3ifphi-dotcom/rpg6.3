import type { Env, V3 } from './renderer';
const U = import.meta.glob('../assets/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const asset = (n: string) => U[`../assets/${n}.webp`];

export interface Prop { s: string; x: number; y: number; sc?: number; flip?: boolean; warp?: number; nc?: boolean; dz?: number; tag?: string; tint?: V3; em?: number }
export interface Light { x: number; y: number; z: number; r: number; c: V3; k: number; f?: number }
export interface Foe { t: 'blob' | 'skel' | 'lamp' | 'jelly' | 'guard'; x: number; y: number; e?: boolean }
export interface Npc { id: string; s: string; x: number; y: number; name: string; por: number; flip?: boolean }
export interface Chest { id: string; x: number; y: number; item: string }
export interface AreaDef { id: string; name: string; sub: string; line: string; music: string; W: number; H: number; spawn: [number, number]; env: Env; props: Prop[]; lights: Light[]; foes: Foe[]; npcs: Npc[]; chests: Chest[]; shrines: { x: number; y: number; id: string }[]; exits: { x: number; y: number; w: number; h: number; to: string; at: [number, number]; need?: string; msg?: string }[]; flora: { kind: string[]; n: number; dens: number; seed: number; tint?: V3 }[]; lily: { n: number; th: number; at?: [number, number, number][] }; mul: number; arena?: { x: number; y: number; r: number; boss: string } }

export const WARM: V3 = [1.25, .72, .32], BLUE: V3 = [.32, .62, 1.35], VIO: V3 = [.8, .38, 1.35], GOLD: V3 = [1.3, .95, .45], RED: V3 = [1.3, .3, .28];
const toro = (x: number, y: number): Prop => ({ s: 'toro', x, y });

export const AREAS: Record<string, AreaDef> = {
  cliff: {
    id: 'cliff', name: '', sub: '', line: '', music: 'title', W: 960, H: 420, spawn: [480, 214], mul: 1,
    env: { amb: [.3, .31, .56], key: [.86, .62, .36], L: [.42, -.5, .757], fill: [.08, .08, .16], fogC: [.42, .36, .62], fog: .12, rays: 0, cloud: .35, voidT: [1, 1, 1], void: 2, water: false, waterT: [1, 1, 1], mirror: 0, skyS: .5, sat: 1.06, wind: 1.3, bloom: .95, th: .62, lift: [0, 0, .012], gain: [1.04, 1.02, 1.05], vig: .55 },
    props: [{ s: 'grave0', x: 560, y: 226 }, { s: 'grave2', x: 598, y: 240 }, { s: 'whitetree', x: 196, y: 246, warp: 1.4 }, { s: 'grave1', x: 398, y: 246 }], lights: [], foes: [], npcs: [], chests: [], shrines: [], exits: [],
    flora: [{ kind: ['gn'], n: 5200, dens: .3, seed: 3 }], lily: { n: 2600, th: .38 },
  },
  palm: {
    id: 'palm', name: '掌の里', sub: 'TANAGOKORO — VILLAGE IN THE PALM', line: '堕ちた神の掌に、人は灯をともした', music: 'palm', W: 1408, H: 1216, spawn: [352, 640], mul: 1,
    env: { amb: [.36, .39, .66], key: [.44, .5, .8], L: [-.558, -.359, .748], fill: [.07, .07, .13], fogC: [.3, .37, .68], fog: .3, rays: .08, cloud: .5, voidT: [1, 1.03, 1.18], void: 0, water: false, waterT: [1, 1, 1], mirror: 0, skyS: .5, sat: 1.08, wind: 1, bloom: 1, th: .6, lift: [0, .004, .02], gain: [1.08, 1.05, 1.08], vig: .5 },
    props: [
      { s: 'torii', x: 704, y: 452 }, { s: 'house', x: 985, y: 678 }, { s: 'house', x: 1040, y: 905, sc: 1, flip: true }, { s: 'belfry', x: 540, y: 982 }, { s: 'stall', x: 905, y: 868 }, { s: 'altar', x: 704, y: 732 },
      { s: 'redtree', x: 250, y: 772, warp: 1.5 }, { s: 'redtree', x: 1130, y: 760, warp: 1.5, flip: true }, { s: 'redtree', x: 820, y: 1000, warp: 1.5 }, { s: 'whitetree', x: 585, y: 600, warp: 1.2 }, { s: 'whitetree', x: 860, y: 560, warp: 1.2, flip: true },
      { s: 'jizo', x: 640, y: 548 }, { s: 'jizo', x: 768, y: 548 }, toro(655, 632), toro(753, 632), toro(652, 505), toro(756, 505), toro(588, 800), toro(822, 782), toro(866, 700), toro(470, 770), toro(660, 900),
      ...[[290, 590], [334, 590], [378, 590], [422, 590], [290, 636], [420, 640], [464, 640], [300, 690], [345, 694], [455, 690]].map(([x, y], i) => ({ s: 'grave' + (i * 7 % 3), x, y })), { s: 'grave0', x: 352, y: 612, tag: 'master' },
      ...[[268, 474, 96], [330, 476, 98], [270, 470, 178], [440, 452, 118], [500, 454, 120], [474, 448, 210], [908, 454, 122], [968, 452, 124], [930, 446, 214], [1078, 476, 100], [1140, 474, 104], [1110, 470, 182], [1232, 838, 76], [1262, 830, 128]].map(([x, y, dz]) => ({ s: 'hang', x, y, dz, nc: true })),
    ],
    lights: [{ x: 985, y: 700, z: 26, r: 130, c: WARM, k: .95 }, { x: 1040, y: 926, z: 26, r: 130, c: WARM, k: .95 }, { x: 905, y: 885, z: 40, r: 110, c: WARM, k: 1 }, { x: 540, y: 1000, z: 60, r: 120, c: GOLD, k: .55 }, { x: 440, y: 500, z: 130, r: 210, c: [.3, .4, 1], k: .3 }, { x: 968, y: 500, z: 130, r: 210, c: [.3, .4, 1], k: .3 }],
    foes: [], npcs: [{ id: 'elder', s: 'elder', x: 940, y: 716, name: '長老 シズ', por: 2 }, { id: 'suzu', s: 'suzu', x: 606, y: 1000, name: '鐘守 スズ', por: 3 }, { id: 'crow', s: 'crow', x: 966, y: 884, name: '渡り鴉 クロウ', por: 4, flip: true }, { id: 'boy', s: 'boy', x: 800, y: 760, name: '星拾いの子', por: -1 }, { id: 'cat', s: 'cat', x: 636, y: 776, name: 'ミケ', por: -1 }],
    chests: [{ id: 'p1', x: 1010, y: 520, item: 'flask' }, { id: 'p2', x: 330, y: 930, item: 'hp' }], shrines: [{ x: 704, y: 732, id: 'palm' }],
    exits: [{ x: 640, y: 0, w: 130, h: 80, to: 'ribs', at: [768, 2196], need: 'elder', msg: 'トモリ「待って、ヨル。長老さまに会っていこう。東の家の前にいるはずだよ」' }],
    flora: [{ kind: ['gn'], n: 9000, dens: .2, seed: 5 }, { kind: ['gw'], n: 900, dens: .5, seed: 9 }], lily: { n: 5200, th: .62, at: [[380, 640, 120], [250, 780, 90], [820, 1010, 80], [1120, 780, 90]] },
  },
  ribs: {
    id: 'ribs', name: '肋ヶ原', sub: 'ABARA — PLAIN OF THE DRAGON’S RIBS', line: '千年を哭く、龍星の骸', music: 'ribs', W: 1536, H: 2304, spawn: [768, 2196], mul: 1,
    env: { amb: [.4, .31, .5], key: [1.02, .62, .33], L: [-.785, -.318, .53], fill: [.12, .06, .09], fogC: [.95, .5, .4], fog: .24, rays: .2, cloud: .5, voidT: [1, .8, .8], void: 0, water: false, waterT: [1, 1, 1], mirror: 0, skyS: .5, sat: 1.05, wind: 1.6, bloom: 1, th: .66, lift: [.015, .0, .02], gain: [1.06, 1.01, 1.0], vig: .5 },
    props: [
      { s: 'skull', x: 768, y: 398, tag: 'skull' }, { s: 'hand', x: 330, y: 1500 }, { s: 'face', x: 1240, y: 1850 }, { s: 'altar', x: 880, y: 2196 }, { s: 'altar', x: 858, y: 1010 }, { s: 'whitetree', x: 602, y: 2200, warp: 1.6 }, { s: 'redtree', x: 960, y: 2310, warp: 2 }, { s: 'redtree', x: 470, y: 1650, warp: 2 }, { s: 'redtree', x: 1090, y: 1990, warp: 2, flip: true },
      toro(716, 2110), toro(640, 1990), toro(850, 1880), toro(690, 1690), toro(890, 1430), toro(716, 1210), toro(822, 890), toro(716, 890), toro(560, 1590), toro(1050, 1980),
      { s: 'grave0', x: 700, y: 2250 }, { s: 'grave1', x: 672, y: 2262 }, { s: 'grave2', x: 905, y: 1800 }, { s: 'grave0', x: 936, y: 1812 }, { s: 'grave1', x: 640, y: 1500 }, { s: 'grave0', x: 612, y: 1510 }, { s: 'grave2', x: 880, y: 1240 }, { s: 'grave0', x: 655, y: 1090 }, { s: 'jizo', x: 1140, y: 1908 }, { s: 'jizo', x: 450, y: 1520 },
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = Math.PI * (.12 + i * .22); return { s: 'grave' + (i % 3), x: 768 + Math.cos(a) * 262, y: 660 + Math.sin(a) * 250 }; }),
    ],
    lights: [{ x: 330, y: 1530, z: 60, r: 150, c: WARM, k: .8 }, { x: 1240, y: 1880, z: 60, r: 170, c: GOLD, k: .7 }],
    foes: [{ t: 'blob', x: 700, y: 2030 }, { t: 'blob', x: 742, y: 2000 }, { t: 'skel', x: 806, y: 1840 }, { t: 'blob', x: 770, y: 1800 }, { t: 'lamp', x: 1010, y: 1950 }, { t: 'skel', x: 1180, y: 1940 }, { t: 'blob', x: 1250, y: 1960 }, { t: 'blob', x: 730, y: 1660 }, { t: 'lamp', x: 800, y: 1620 }, { t: 'skel', x: 700, y: 1590 }, { t: 'skel', x: 420, y: 1560 }, { t: 'lamp', x: 330, y: 1590 }, { t: 'blob', x: 520, y: 1570 }, { t: 'skel', x: 840, y: 1400 }, { t: 'skel', x: 790, y: 1360 }, { t: 'lamp', x: 860, y: 1330 }, { t: 'blob', x: 760, y: 1190 }, { t: 'blob', x: 800, y: 1160 }, { t: 'skel', x: 750, y: 1120, e: true }],
    npcs: [], chests: [{ id: 'r1', x: 280, y: 1560, item: 'atk' }, { id: 'r2', x: 1300, y: 1900, item: 'crit' }], shrines: [{ x: 880, y: 2196, id: 'ribs0' }, { x: 858, y: 1010, id: 'ribs1' }],
    exits: [{ x: 700, y: 396, w: 136, h: 40, to: 'sea', at: [768, 1690], need: 'boss1', msg: '' }, { x: 640, y: 2350, w: 260, h: 60, to: 'palm', at: [704, 130] }],
    flora: [{ kind: ['gs'], n: 15000, dens: .2, seed: 5 }, { kind: ['gt'], n: 9000, dens: .46, seed: 19 }], lily: { n: 7000, th: .64 }, arena: { x: 768, y: 660, r: 228, boss: 'dragon' },
  },
  sea: {
    id: 'sea', name: '鏡ノ海', sub: 'KAGAMI — THE SEA THAT REMEMBERS THE SKY', line: '足もとに、失われた夜空', music: 'sea', W: 1536, H: 1792, spawn: [768, 1690], mul: 1.6,
    env: { amb: [.36, .41, .74], key: [.38, .46, .76], L: [-.515, -.433, .773], fill: [.07, .09, .16], fogC: [.24, .4, .74], fog: .18, rays: .06, cloud: .25, voidT: [1.1, 1.1, 1.3], void: 1, water: true, waterT: [1.12, 1.1, 1.32], mirror: 0, skyS: .55, sat: 1.12, wind: .7, bloom: 1, th: .58, lift: [0, .008, .025], gain: [1.05, 1.06, 1.1], vig: .5 },
    props: [
      ...[1560, 1370, 1060, 890].map(y => ({ s: 'torii', x: 768, y })), { s: 'torii', x: 768, y: 214, sc: 1.35, tag: 'gate' }, { s: 'altar', x: 870, y: 1660 }, { s: 'altar', x: 868, y: 930 },
      { s: 'whitetree', x: 380, y: 1340, warp: 1.2 }, { s: 'whitetree', x: 690, y: 1640, warp: 1.2, flip: true }, { s: 'redtree', x: 1210, y: 1130, warp: 1.4 }, { s: 'redtree', x: 320, y: 840, warp: 1.4 }, { s: 'whitetree', x: 1230, y: 700, warp: 1.2 }, { s: 'stall', x: 1105, y: 1160 }, { s: 'face', x: 1330, y: 1500, tint: [.8, .9, 1.15] }, { s: 'hand', x: 190, y: 1090, tint: [.82, .9, 1.1] },
      ...[[694, 1500], [842, 1500], [694, 1290], [842, 1290], [694, 1130], [842, 1130], [694, 1000], [842, 1000]].map(([x, y]) => toro(x, y)), { s: 'jizo', x: 830, y: 1740 }, { s: 'grave0', x: 420, y: 1400 }, { s: 'grave1', x: 450, y: 1410 }, { s: 'grave2', x: 280, y: 880 }, { s: 'grave0', x: 370, y: 890 }, { s: 'grave0', x: 1270, y: 740 }],
    lights: [{ x: 1105, y: 1176, z: 40, r: 110, c: WARM, k: 1 }, { x: 768, y: 230, z: 70, r: 200, c: BLUE, k: .6 }], foes: [{ t: 'jelly', x: 560, y: 1500 }, { t: 'jelly', x: 960, y: 1390 }, { t: 'blob', x: 600, y: 1330 }, { t: 'blob', x: 560, y: 1290 }, { t: 'lamp', x: 420, y: 1290 }, { t: 'skel', x: 470, y: 1360 }, { t: 'jelly', x: 930, y: 1180 }, { t: 'jelly', x: 640, y: 1130 }, { t: 'skel', x: 1230, y: 1210, e: true }, { t: 'lamp', x: 1010, y: 1010 }, { t: 'jelly', x: 470, y: 960 }, { t: 'skel', x: 300, y: 900 }, { t: 'lamp', x: 360, y: 830 }, { t: 'jelly', x: 1130, y: 860 }, { t: 'jelly', x: 640, y: 950 }],
    npcs: [{ id: 'fisher', s: 'fisher', x: 1080, y: 1196, name: '星釣りの翁', por: -1 }], chests: [{ id: 's1', x: 340, y: 1420, item: 'mp' }, { id: 's2', x: 270, y: 830, item: 'flask' }, { id: 's3', x: 1200, y: 760, item: 'atk' }], shrines: [{ x: 870, y: 1660, id: 'sea0' }, { x: 868, y: 930, id: 'sea1' }],
    exits: [{ x: 700, y: 196, w: 136, h: 34, to: 'temple', at: [512, 1960], need: 'boss2', msg: '' }], flora: [{ kind: ['gn', 'gw'], n: 5200, dens: .3, seed: 5 }], lily: { n: 1600, th: .55 }, arena: { x: 768, y: 560, r: 262, boss: 'whale' },
  },
  temple: {
    id: 'temple', name: '天墜大伽藍', sub: 'TENTSUI — THE FALLEN HEAVEN', line: '最後の星が、ここへ堕ちる', music: 'temple', W: 1024, H: 2048, spawn: [512, 1960], mul: 2.2,
    env: { amb: [.38, .35, .58], key: [.78, .6, .4], L: [-.461, -.401, .792], fill: [.09, .07, .12], fogC: [.52, .4, .72], fog: .14, rays: .22, cloud: .2, voidT: [1.25, 1.15, 1.4], void: 1, water: false, waterT: [1, 1, 1], mirror: .34, skyS: .5, sat: 1.08, wind: 1, bloom: 1, th: .6, lift: [.008, .0, .02], gain: [1.08, 1.04, 1.06], vig: .52 },
    props: [
      ...[0, 1, 2].flatMap(k => [-1, 1].map(s => ({ s: 'guardian', x: 512 + s * 160, y: 1860 - k * 280 + 18, dz: 20, nc: true, flip: s > 0, tag: k === 1 ? 'wake' + s : undefined }))),
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].flatMap(k => [-1, 1].map(s => ({ s: 'toro', x: 512 + s * 78, y: 1960 - k * 112 }))), { s: 'altar', x: 402, y: 1190 }, { s: 'altar', x: 622, y: 1990 }],
    lights: [{ x: 512, y: 640, z: 60, r: 330, c: GOLD, k: .35 }], foes: [{ t: 'skel', x: 480, y: 1760, e: true }, { t: 'skel', x: 545, y: 1740, e: true }, { t: 'lamp', x: 450, y: 1620 }, { t: 'lamp', x: 580, y: 1610 }, { t: 'skel', x: 512, y: 1380, e: true }, { t: 'lamp', x: 440, y: 1350 }, { t: 'skel', x: 590, y: 1290, e: true }],
    npcs: [], chests: [{ id: 't1', x: 640, y: 1660, item: 'hp' }, { id: 't2', x: 380, y: 1370, item: 'atk' }], shrines: [{ x: 402, y: 1190, id: 'temple1' }, { x: 622, y: 1990, id: 'temple0' }], exits: [], flora: [], lily: { n: 0, th: 1 }, arena: { x: 512, y: 640, r: 280, boss: 'god' },
  },
};

export const ITEMS: Record<string, { n: string; d: string }> = {
  flask: { n: '星の雫の器', d: '星の雫を持てる数が 1 増えた' }, hp: { n: '骨守りの護符', d: '最大HPが 25 増えた' }, atk: { n: '宵送りの砥石', d: '攻撃力が 4 増えた' }, mp: { n: '月虹の指輪', d: '最大MPが 20 増え、回復が速くなった' }, crit: { n: '弔いの銀鈴', d: '会心率が 15% 上がった' },
};

type L = [string, number, string];
export const TALK: Record<string, (f: Record<string, boolean>) => L[]> = {
  elder: f => f.boss2 ? [['長老 シズ', 2, '残るはひとつ……いや。おまえの灯も入れれば、ふたつかね。'], ['長老 シズ', 2, '行っておいで、ヨル。この掌は、ちゃんとおまえを待っとるよ。']] : f.boss1 ? [['長老 シズ', 2, '龍星は眠ったかい。……ああ、鐘の音がやわらかい。'], ['長老 シズ', 2, '次は鏡ノ海じゃ。あそこの鯨は、泣きながら泳いでおる。止めてやっとくれ。']] : f.elder ? [['長老 シズ', 2, '北の鳥居をくぐり、神の指のあいだを抜けてお行き。その先が肋ヶ原じゃ。']] : [['長老 シズ', 2, '目を覚ましたかい、ヨル。……聞こえるじゃろう。北で、骸が哭いておる。'], ['長老 シズ', 2, '八千あった星も、空に残るはただひとつ。あの甕星まで堕ちれば、この世はほんとうの闇じゃ。'], ['長老 シズ', 2, '葬られぬ星は悪夢を見る。悪夢は澱となって、やがてこの里も呑み込む。'], ['長老 シズ', 2, '持ってお行き。先代の遺した葬具――【送り火】じゃ。迷った魂を、灯で送っておやり。']],
  suzu: f => f.boss1 ? [['鐘守 スズ', 3, '聞こえた? さっきの鐘! 星がひとつ眠るたび、この鐘、ちょっとだけ軽くなるの。'], ['鐘守 スズ', 3, 'ぜんぶ終わったら、ヨルも一緒に撞こうね。約束!']] : [['鐘守 スズ', 3, 'おはよ、ヨル! ……って、朝なんてもう百年も来てないけどね。'], ['鐘守 スズ', 3, 'きみが星を葬ったら、あたしがこの鐘を撞く。帰る場所はここだよ、って届くように!']],
  boy: f => f.boss1 ? [['星拾いの子', -1, 'ねえ見て! 堕ちたところに、光る花が咲いたんだって。星って、死んだら花になるの?']] : [['星拾いの子', -1, 'ねえ。星って、死ぬとき痛いのかな。'], ['ヨル', 0, '……痛くないように、するのが仕事だ。'], ['星拾いの子', -1, 'そっか。じゃあ、だいじょうぶだね。']],
  cat: () => [['ミケ', -1, 'にゃあ。(首の鈴が、ちりん、と鳴った)']],
  fisher: f => f.boss2 ? [['星釣りの翁', -1, '静かになったのう。……ありがとうよ。あれは、昔わしが放した星なんじゃ。']] : [['星釣りの翁', -1, '驚いたか。ここの水は、空を忘れられんのじゃ。堕ちた星が最後に見た夜を、ずっと映しとる。'], ['星釣りの翁', -1, '昔、ここで星を一匹釣ってな。……泣いておったから、放してやった。'], ['星釣りの翁', -1, '沖の鳥居の先に、でかいのがおる。背びれが光ったら、足もとに気をつけい。']],
};
export const INTRO: { pic: 'title' | 'intro' | ''; from: [number, number, number]; to: [number, number, number]; t: number; text: string }[] = [
  { pic: 'title', from: [1.9, 40, 60], to: [1.7, 130, 40], t: 6.5, text: 'かつて空には、八千の神が灯っていた。' },
  { pic: 'intro', from: [1.55, 250, 60], to: [1.1, 330, 170], t: 7.5, text: '神は死ぬと星になり\n星は死ぬと、地に堕ちる。' },
  { pic: 'intro', from: [2.1, 120, 290], to: [2.1, 330, 290], t: 7.5, text: '葬られぬ星は夢を見る。悪夢は澱となり、世界を喰らう。\nだから人は、星を葬る者を立てた。――葬星士。' },
  { pic: 'title', from: [1.2, 330, 170], to: [2.3, 372, 70], t: 7, text: '八千の灯は、いまや、ただひとつ。' },
  { pic: '', from: [1, 0, 0], to: [1, 0, 0], t: 4.2, text: 'これは、最後の葬星士の物語。' },
];
