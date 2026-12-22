export type Progress = {
  zone: number
  x: number
  hp: number
  mp: number
  gold: number
  herbs: number
  dew: number
  blade: number
  pendant: boolean
  wins: number
  songs: number
  chests: number[]
  memories: number[]
  endings: number[]
}

export const startX = 150
export function newJourney(): Progress {
  return { zone: 0, x: startX, hp: 96, mp: 12, gold: 35, herbs: 2, dew: 1, blade: 0, pendant: false, wins: 0, songs: 0, chests: [], memories: [], endings: [] }
}

export const level = (p: Progress) => 1 + p.wins
export const maxHP = (p: Progress) => 96 + 20 * p.wins + (p.pendant ? 36 : 0)
export const maxMP = (p: Progress) => 12 + 2 * p.wins
export const power = (p: Progress) => 18 + 5 * p.wins + p.blade * 6 + p.memories.length * 2
export const weapons = ['旅人の剣', '風紋の剣', '星銀の剣']
export const songNames = ['風', '月', '星']
export const crystalNames = ['風の晶石', '月の晶石', '星の晶石']

export type Actor = { x: number } & (
  { kind: 'chest' | 'crystal' | 'merchant' | 'oracle' | 'stone' } |
  { kind: 'foe'; id: number }
)

type Region = {
  key: 'meadow' | 'forest' | 'relics' | 'citadel'
  name: string
  part: string
  floor: number
  edge: number
  tint: string
  actors: Actor[]
}

export const regions: Region[] = [
  {
    key: 'meadow', name: '風待ちの丘', part: '第一章', floor: 268, edge: 252, tint: '#ffde78',
    actors: [
      { x: 314, kind: 'chest' }, { x: 572, kind: 'merchant' }, { x: 814, kind: 'stone' },
      { x: 1070, kind: 'foe', id: 0 }, { x: 1350, kind: 'crystal' },
    ],
  },
  {
    key: 'forest', name: '月雫の森', part: '第二章', floor: 253, edge: 244, tint: '#83f9ff',
    actors: [
      { x: 345, kind: 'foe', id: 1 }, { x: 598, kind: 'stone' }, { x: 845, kind: 'chest' },
      { x: 1092, kind: 'oracle' }, { x: 1360, kind: 'foe', id: 2 }, { x: 1650, kind: 'crystal' },
    ],
  },
  {
    key: 'relics', name: '黄昏の巨像橋', part: '第三章', floor: 281, edge: 267, tint: '#ff9954',
    actors: [
      { x: 353, kind: 'foe', id: 3 }, { x: 615, kind: 'merchant' }, { x: 866, kind: 'chest' },
      { x: 1115, kind: 'stone' }, { x: 1390, kind: 'foe', id: 4 }, { x: 1670, kind: 'crystal' },
    ],
  },
  {
    key: 'citadel', name: '天空城アステル', part: '終章', floor: 288, edge: 273, tint: '#ffe99c',
    actors: [
      { x: 335, kind: 'oracle' }, { x: 616, kind: 'chest' }, { x: 991, kind: 'foe', id: 5 },
    ],
  },
]

export const enemies = [
  { key: 'drop', name: 'クラウンスライム', hp: 65, attack: 11, normal: '体当たり', special: '王冠落とし', gold: 45, size: 44, color: '#71eeff' },
  { key: 'wolf', name: '翠角の魔狼', hp: 125, attack: 19, normal: '牙突', special: '疾風の牙', gold: 60, size: 70, color: '#a4ff99' },
  { key: 'shade', name: '月影の亡霊', hp: 171, attack: 24, normal: '鬼火', special: '月蝕', gold: 85, size: 76, color: '#ac94ff' },
  { key: 'golem', name: '古代の石巨兵', hp: 261, attack: 28, normal: '岩砕き', special: '大地震', gold: 115, size: 98, color: '#ffbb65' },
  { key: 'knight', name: '黄昏の黒騎士', hp: 333, attack: 34, normal: '双連撃', special: '日輪斬', gold: 155, size: 88, color: '#ff8265' },
  { key: 'dragon', name: '静寂竜ノクス', hp: 750, attack: 41, normal: '蒼い炎', special: '終焉の咆哮', gold: 300, size: 122, color: '#75dcff' },
]

export function objectName(actor: Actor, p: Progress) {
  switch (actor.kind) {
    case 'foe': return '戦う'
    case 'chest': return '宝箱を開ける'
    case 'merchant': return '商人と話す'
    case 'stone': return '石碑を読む'
    case 'oracle': return '巫女と話す'
    case 'crystal': return p.songs > p.zone ? '次の島へ' : '晶石に触れる'
  }
}

export function objective(p: Progress) {
  if (p.zone === 3) return '静寂竜ノクスを倒す'
  if (p.songs > p.zone) return '晶石から次の島へ'
  return `東にある${crystalNames[p.zone]}を探す`
}

export const portraits = {
  kai: 'カイ', lira: 'リラ', oracle: '空の巫女 セナ', merchant: '行商人 オルド',
  dragon: '静寂竜ノクス', stone: '記憶の石碑', text: '蒼穹のアリア',
}
export type Line = [keyof typeof portraits, string]

export const opening: Line[] = [
  ['lira', 'カイ、聞こえる？　風車が回ってるのに、天空城の鐘が鳴らないの。'],
  ['kai', '……雲が、もう畑のすぐ下だ。まさか、島が沈んでる？'],
  ['lira', '空を支える歌が、三つに砕けたんだ。風と月と星の旋律を集めて、もう一度あの鐘を鳴らそう！'],
  ['kai', 'まずは、丘の東にある風の晶石だ。行こう、リラ。'],
]

export const memories: Line[] = [
  ['stone', 'むかし島々は、鳥のように空を渡った。帆を張る人も、風を読む人も、みな同じ歌を口ずさんでいた。'],
  ['stone', 'ある夜、人々は歌うことをやめた。ひとりの精霊が鐘の中で、代わりに歌い続けてくれたから。'],
  ['stone', '空よ、我らの声を記憶せよ。三つの記憶を重ねるとき、歌はひとりのものではなくなる。'],
]

export const resonance: Line[][] = [
  [
    ['lira', '風の旋律だ……！　懐かしいなあ。この音、ずっと昔に誰かと一緒に歌ってた気がする。'],
    ['kai', '風が雲を分けていく。月雫の森へ渡れそうだ。'],
  ],
  [
    ['lira', '月の旋律……思い出したよ。わたし、百年ものあいだ、あの鐘の中で歌ってたんだ。'],
    ['kai', 'だから、そんなに空に詳しいんだな。……でも、リラをあそこに戻すわけにはいかない。'],
  ],
  [
    ['kai', '星の旋律を手に入れた。三つの音が、空への道を照らしてる。'],
    ['lira', 'カイ、わたし、風車の丘で君と過ごした朝が好きだった。忘れないでね。'],
  ],
]

export const oracleTalk: Line[][] = [
  [
    ['oracle', '鐘を壊したのは、城を守る竜ノクス。けれど、あの竜が人を憎んだことなど一度もありません。'],
    ['oracle', '島々に眠る三つの石碑を調べてください。失われた記憶が、きっと道を開きます。'],
  ],
  [
    ['oracle', 'ここが最後の空です。竜が大きく息を吸ったら、防御して反撃の隙を作るのです。'],
    ['oracle', '石碑を探しに戻るなら、メニューの「空渡り」から。さあ、あなたに星の祝福を。'],
  ],
]

export const dragonTalk: Line[] = [
  ['dragon', '小さき旅人よ。その子を鐘に戻せば、また百年、ひとりで歌い続けることになる。'],
  ['lira', 'ノクス……わたしを、自由にするためだったの？'],
  ['kai', '空も、リラの明日も、諦めない。俺たちの声を聞いてくれ！'],
]

export const epilogues: Line[][] = [
  [
    ['lira', 'わたしは鐘になるよ。風が吹いたら、いつでも会えるから。'],
    ['text', '朝を告げる鐘の音が、沈みかけた島々を空へと引き上げた。'],
    ['kai', 'いつか必ず迎えに行く。それまで、毎朝ここで一緒に歌おう。'],
  ],
  [
    ['kai', 'リラ、聞いて。島に刻まれた、みんなの歌だ。君ひとりで背負うことなんてないんだよ。'],
    ['text', '歌声は海のように幾重にも重なった。雲を抜け、星を巡り、やがて空に新しい朝を連れてきた。'],
    ['lira', '……ねえカイ。今日も、丘の風車まで競争しよう！'],
  ],
]

export const prizes = [
  { text: '薬草を２つと、３０Ｇを手に入れた。', herbs: 2, dew: 0, gold: 30 },
  { text: '星の雫を２つと、４０Ｇを手に入れた。', herbs: 0, dew: 2, gold: 40 },
  { text: '薬草を２つ、星の雫を１つ手に入れた。', herbs: 2, dew: 1, gold: 0 },
  { text: '薬草を３つ、星の雫を２つ手に入れた。', herbs: 3, dew: 2, gold: 0 },
]