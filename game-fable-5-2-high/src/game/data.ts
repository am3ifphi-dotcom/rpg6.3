// 物語と数値のすべて
export interface Member { key: string; name: string; lv: number; exp: number; hp: number; mhp: number; mp: number; mmp: number; atk: number; def: number; mag: number; spd: number; skills: string[] }
const BASE: Record<string, number[]> = { rio: [62, 12, 12, 6, 5, 9], sera: [46, 24, 5, 4, 13, 8] }; // hp mp atk def mag spd
const GROW: Record<string, number[]> = { rio: [12, 3, 3, 2, 1, 1], sera: [9, 5, 1, 1, 3, 1] };
const LEARN: Record<string, [number, string][]> = { rio: [[1, 'hoshi'], [4, 'ryusei'], [7, 'otoshi']], sera: [[1, 'lux'], [1, 'flare'], [5, 'astra'], [7, 'luxall']] };
const NAMES: Record<string, string> = { rio: 'リオ', sera: 'セラ' };
export const needExp = (lv: number) => 14 + lv * lv * 5;
export function makeMember(key: string, lv: number): Member {
  const b = BASE[key], g = GROW[key], n = lv - 1;
  return { key, name: NAMES[key], lv, exp: 0, hp: b[0] + g[0] * n, mhp: b[0] + g[0] * n, mp: b[1] + g[1] * n, mmp: b[1] + g[1] * n, atk: b[2] + g[2] * n, def: b[3] + g[3] * n, mag: b[4] + g[4] * n, spd: b[5] + g[5] * n, skills: LEARN[key].filter((l) => l[0] <= lv).map((l) => l[1]) };
}
export function levelUp(m: Member): string[] | null {
  if (m.exp < needExp(m.lv)) return null;
  m.exp -= needExp(m.lv); m.lv++;
  const g = GROW[m.key];
  m.mhp += g[0]; m.hp += g[0]; m.mmp += g[1]; m.mp += g[1]; m.atk += g[2]; m.def += g[3]; m.mag += g[4]; m.spd += g[5];
  const out = [`${m.name}は レベル${m.lv} に上がった！`];
  for (const [lv, sk] of LEARN[m.key]) if (lv === m.lv) { m.skills.push(sk); out.push(`《${SKILLS[sk].name}》を覚えた！`); }
  return out;
}

export interface Skill { name: string; mp: number; desc: string; target: 'foe' | 'foes' | 'ally' | 'allies'; pow: number; fx: string }
export const SKILLS: Record<string, Skill> = {
  hoshi: { name: '星斬り', mp: 4, desc: '星の光をまとう渾身の一太刀', target: 'foe', pow: 1.9, fx: 'cross' },
  ryusei: { name: '流星剣', mp: 8, desc: '流星のごとく敵全体を斬り裂く', target: 'foes', pow: 1.25, fx: 'multi' },
  otoshi: { name: '星墜とし', mp: 20, desc: '天より星を墜とす灯守の奥義', target: 'foes', pow: 3.4, fx: 'meteor' },
  lux: { name: 'ルクス', mp: 5, desc: '癒しの光で味方ひとりを回復する', target: 'ally', pow: 2.4, fx: 'heal' },
  flare: { name: 'フレア', mp: 6, desc: '星火の柱で敵ひとりを焼きはらう', target: 'foe', pow: 1.7, fx: 'flare' },
  astra: { name: 'アストラ', mp: 12, desc: '星の雨を敵全体に降らせる', target: 'foes', pow: 1.35, fx: 'astra' },
  luxall: { name: 'ルクスオール', mp: 14, desc: '癒しの光で味方全員を回復する', target: 'allies', pow: 1.8, fx: 'heal' },
};
export const ITEMS: Record<string, { name: string; desc: string }> = {
  potion: { name: '癒しの雫', desc: 'ひとりのHPを80回復する' },
  ether: { name: '星の雫', desc: 'ひとりのMPを30回復する' },
  revive: { name: '灯の羽', desc: '倒れた仲間を呼び戻す' },
};

export interface FoeDef { name: string; hp: number; atk: number; def: number; spd: number; exp: number; boss?: boolean }
export const FOES: Record<string, FoeDef> = {
  slime: { name: 'ホシクズ', hp: 22, atk: 9, def: 2, spd: 5, exp: 7 },
  wolf: { name: 'ヤミオオカミ', hp: 36, atk: 12, def: 3, spd: 10, exp: 11 },
  wisp: { name: 'コダマ火', hp: 42, atk: 16, def: 4, spd: 9, exp: 17 },
  mush: { name: 'ドクガサ', hp: 60, atk: 17, def: 7, spd: 4, exp: 20 },
  skel: { name: '骸兵', hp: 84, atk: 26, def: 10, spd: 8, exp: 36 },
  worm: { name: '砂蟲', hp: 115, atk: 30, def: 8, spd: 6, exp: 44 },
  eye: { name: '星喰いの眼', hp: 135, atk: 36, def: 12, spd: 12, exp: 62 },
  shard: { name: '堕星晶', hp: 155, atk: 38, def: 18, spd: 7, exp: 70 },
  eldra: { name: '森の主エルドラ', hp: 520, atk: 25, def: 8, spd: 8, exp: 150, boss: true },
  valganos: { name: '骸竜ヴァルガノス', hp: 920, atk: 34, def: 12, spd: 9, exp: 400, boss: true },
  zenos: { name: '星喰みアル=ゼノス', hp: 1500, atk: 38, def: 15, spd: 11, exp: 0, boss: true },
};

export interface NpcDef { x: number; look: string; name: string; lines: string[] }
export interface FoeSpawn { x: number; kind: string; group: string[] }
export interface RegionDef {
  id: string; chap: string; name: string; sub: string; music: string;
  npcs: NpcDef[]; foes: FoeSpawn[]; chests: { x: number; item: string; n: number }[]; crystals: number[];
  boss?: { x: number; kind: string; pre: string[][]; post: string[][] };
}
export const REGIONS: RegionDef[] = [
  {
    id: 'plains', chap: '序章', name: '風渡りの原', sub: '灯火の村ルミナ', music: 'field',
    npcs: [
      { x: 336, look: 'elder', name: '長老オルド', lines: [
        'リオよ、とうとうこの日が来た。巨神の心臓に灯る《星火》が、あと三つの夜で消えてしまう。',
        '星火が絶えれば空は墜ち、世界は永遠の夜に沈むじゃろう。',
        'お前の《灯》を、星樹の頂まで届けるのじゃ。東の森を抜け、骸の砂海を越えてゆけ。',
        '道中の《星晶》に触れれば傷は癒え、旅の記憶も刻まれる。……頼んだぞ、最後の灯守よ。'] },
      { x: 500, look: 'woman', name: 'ミナ', lines: ['空に架かる白い橋が見える？ あれは巨神さまの肋骨なんだって。', 'わたしたち、あの大きな骸の上で暮らしているのよ。不思議よね。'] },
      { x: 664, look: 'child', name: 'トト', lines: ['ぼく知ってるよ！ 夜になると《星鯨》が空を泳ぐんだ！', 'リオ兄ちゃん、星樹のてっぺんまで行くんでしょ？ お土産は星のかけらがいいな！'] },
      { x: 896, look: 'guard', name: '門番ガレス', lines: ['村の外には《ホシクズ》や《ヤミオオカミ》がうろついている。うごめく影に触れると戦いになるぞ。', '【たたかう】と【星術】を使い分けろ。Xキーでメニューを開けば、道具も使える。気をつけてな。'] },
      { x: 2450, look: 'traveler', name: '旅人', lines: ['この先は《忘却の森》だ。森の主が正気を失い、旅人を拒んでいるらしい……。', '光るキノコの灯りを頼りに進むといい。星晶で休むのを忘れるなよ。'] },
    ],
    foes: [{ x: 1180, kind: 'slime', group: ['slime'] }, { x: 1430, kind: 'slime', group: ['slime', 'slime'] }, { x: 1790, kind: 'wolf', group: ['wolf'] }, { x: 2090, kind: 'wolf', group: ['wolf', 'slime'] }, { x: 2250, kind: 'slime', group: ['slime', 'slime', 'slime'] }],
    chests: [{ x: 1630, item: 'potion', n: 2 }], crystals: [430, 2380],
  },
  {
    id: 'forest', chap: '第一章', name: '忘却の森', sub: '光る胞子の夜', music: 'forest',
    npcs: [],
    foes: [{ x: 600, kind: 'wisp', group: ['wisp'] }, { x: 900, kind: 'mush', group: ['mush', 'wisp'] }, { x: 1260, kind: 'wisp', group: ['wisp', 'wisp'] }, { x: 1560, kind: 'mush', group: ['mush', 'mush'] }, { x: 1750, kind: 'wisp', group: ['wisp', 'mush', 'wisp'] }],
    chests: [{ x: 1050, item: 'ether', n: 2 }, { x: 1400, item: 'potion', n: 2 }], crystals: [330, 1920],
    boss: { x: 2190, kind: 'eldra',
      pre: [['？？？', '……グルルル……ダレ、ダ……星火ヲ、奪ウ者カ……'], ['セラ', '森の主エルドラ……！ 星火が弱って、心を闇に呑まれているわ！'], ['セラ', 'リオ、あの子を鎮めましょう。わたしの星術も使って！']],
      post: [['エルドラ', '……アリガトウ……小サキ灯守ヨ……'], ['', '森の主は静かに目を閉じ、光の粒となって森へ還っていった。'], ['セラ', '……行きましょう。この先は《骸の砂海》。巨神の骨が眠る場所よ。']] },
  },
  {
    id: 'desert', chap: '第二章', name: '骸の砂海', sub: '巨神の骨が眠る地', music: 'desert',
    npcs: [{ x: 270, look: 'nomad', name: '骨拾いの老人', lines: ['この砂はな、ぜんぶ巨神さまの骨が砕けたもんじゃ。', '遠くに刺さっとる剣が見えるか。神々の戦で巨神を地に縫いとめた《天釘の剣》よ。', 'この先には骸の番人がおる。星晶で身を整えてから挑むがええ。'] }],
    foes: [{ x: 570, kind: 'skel', group: ['skel'] }, { x: 870, kind: 'worm', group: ['worm'] }, { x: 1210, kind: 'skel', group: ['skel', 'skel'] }, { x: 1520, kind: 'worm', group: ['worm', 'skel'] }, { x: 1740, kind: 'skel', group: ['skel', 'worm', 'skel'] }],
    chests: [{ x: 1010, item: 'potion', n: 3 }, { x: 1620, item: 'revive', n: 1 }], crystals: [140, 1900],
    boss: { x: 2190, kind: 'valganos',
      pre: [['？？？', '……我ハ、骸ノ番人……ヴァルガノス……'], ['ヴァルガノス', '星火ハ渡サヌ……巨神ト共ニ、静カニ朽チヨ……！'], ['セラ', '骨が……竜の形に！ リオ、来るわ！']],
      post: [['ヴァルガノス', '……見事ダ……ソノ灯ヲ、絶ヤスナ……'], ['', '骸竜は砂へと崩れ落ち、空へ続く光の道がひらけた。'], ['セラ', '見て、星樹が……！ あの頂に、巨神の心臓があるのね。']] },
  },
  {
    id: 'summit', chap: '終章', name: '星樹の頂', sub: '空と大地のあいだ', music: 'summit',
    npcs: [{ x: 260, look: 'spirit', name: '星の子', lines: ['ようこそ、灯守。ここは空と大地のあいだ。', '巨神は死んでなどいないの。ただ、長い夢を見ているだけ。', 'でも《星喰み》が、その心臓を喰らい尽くそうとしている。……どうか、夢の続きを守って。'] }],
    foes: [{ x: 600, kind: 'eye', group: ['eye'] }, { x: 880, kind: 'shard', group: ['shard', 'eye'] }, { x: 1230, kind: 'shard', group: ['shard', 'shard'] }, { x: 1500, kind: 'eye', group: ['eye', 'shard', 'eye'] }],
    chests: [{ x: 1000, item: 'ether', n: 2 }, { x: 1680, item: 'potion', n: 3 }], crystals: [160, 1800],
    boss: { x: 2050, kind: 'zenos',
      pre: [['？？？', '……来タカ、小サキ灯ヨ。'], ['アル=ゼノス', '我ハ《星喰み》アル=ゼノス。空ヲ墜トシ、全テヲ夜ニ還ス者。'], ['アル=ゼノス', '千年待ッタ。巨神ノ心臓ハ、今宵、我ガ糧トナル。'], ['リオ', '……させない。この灯は、みんなの明日だ！']],
      post: [] },
  },
];
export const SERA_JOIN: string[][] = [
  ['？？？', '待って。その胸の《灯》……あなたが灯守ね？'],
  ['セラ', 'わたしはセラ。星詠みの一族の、最後のひとり。'],
  ['セラ', 'この森の主エルドラは、星火が弱って正気を失っているの。鎮めるには、わたしの星術が要るはずよ。'],
  ['セラ', '星樹の頂まで、いっしょに行かせて。……星の導きのままに。'],
];
export const PROLOGUE = [
  '遠い昔、空には《星の巨神》がいた。',
  '巨神は千の夜を照らし、やがて力尽きて大地に墜ちた。',
  '人々はその骸の上に村を築き、骨を柱に、涙を湖にして暮らした。',
  'だが今、巨神の心臓に灯る《星火》が消えようとしている。',
  '星火が絶えれば空は墜ち、世界は永遠の夜に沈む。',
  '──これは、最後の灯守の物語。',
];
export const EPILOGUE = [
  'リオは《灯》を高く掲げた。',
  '消えかけた星火が、ふたたび脈を打つ。',
  '巨神の骸に、千年ぶりの朝が来る。',
  '星鯨は歌い、星樹は芽吹き、人々は空を見上げた。',
  '──空は、もう墜ちない。',
];
