import { entrances, regions, spawns, walkable, type ObjectId, type Point, type Zone } from './world';

export type Progress = Point & {
  zone: Zone;
  xp: number;
  hp: number;
  mp: number;
  gold: number;
  potions: number;
  ethers: number;
  power: number;
  chests: Zone[];
  defeated: Record<Zone, number[]>;
  started: boolean;
  awakened: boolean;
  finished: boolean;
};

export type Settings = { music: boolean; sound: boolean; shake: boolean };
export type Panel =
  'journal' | 'map' | 'inventory' | 'settings' | 'shop' | 'restart' | 'talk' | 'lost' | 'victory' | null;
export type Item = 'potion' | 'ether' | 'blade';
export const costs: Record<Item, number> = { potion: 15, ether: 20, blade: 65 };

export const SAVE_KEY = 'starwake.journey.1';
export const OPTIONS_KEY = 'starwake.preferences';

export function newJourney(): Progress {
  return {
    ...entrances.sanctum,
    zone: 'sanctum',
    xp: 0,
    hp: 120,
    mp: 60,
    gold: 30,
    potions: 3,
    ethers: 2,
    power: 0,
    chests: [],
    defeated: { sanctum: [], grove: [], cavern: [], sky: [] },
    started: false,
    awakened: false,
    finished: false,
  };
}

export function loadJourney(): Progress {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Progress | null;
    if (
      data &&
      regions.includes(data.zone) &&
      data.hp > 0 &&
      walkable(data.zone, data.x, data.y) &&
      Array.isArray(data.chests) &&
      regions.every((key) => Array.isArray(data.defeated[key]))
    )
      return data;
  } catch {
    /* Storage can be disabled in an embedded browser. */
  }
  return newJourney();
}

export function loadSettings(): Settings {
  const defaults = {
    music: true,
    sound: true,
    shake: typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(OPTIONS_KEY) ?? '{}') };
  } catch {
    return defaults;
  }
}

export const thresholds = [0, 75, 170, 300, 470];

export function stats(p: Progress) {
  const level = thresholds.filter((v) => v <= p.xp).length;
  return {
    level,
    hp: 120 + (level - 1) * 20,
    mp: 60 + (level - 1) * 8 + (p.chests.includes('cavern') ? 16 : 0),
    attack: 23 + (level - 1) * 4 + p.power * 3 + (p.chests.includes('grove') ? 5 : 0),
  };
}

export function cleared(p: Progress, zone: Zone) {
  return zone !== 'sanctum' && p.defeated[zone].length === spawns[zone].length;
}

export function shards(p: Progress) {
  return Number(cleared(p, 'grove')) + Number(cleared(p, 'cavern'));
}

export function canTravel(p: Progress, zone: Zone) {
  return zone === 'sanctum' || (zone === 'sky' ? p.awakened : p.started);
}

export type Quest = { title: string; detail: string; hint: string; target: ObjectId | 'enemy' | 'map' };

export function quest(p: Progress): Quest {
  const { zone: z } = p;
  if (!p.started)
    return {
      title: '聖域の導き',
      detail: '巫女リリアに話しかける',
      target: 'lilia',
      hint: '水晶の前でエルフの巫女が待っている。近づいて話を聞いてみよう。',
    };
  if (p.finished)
    return {
      title: '星を継ぐ者',
      detail: p.chests.length === 3 ? '各地を自由に探索する' : `宝箱を探す　${p.chests.length} / 3`,
      target: z !== 'sky' && !p.chests.includes(z) ? 'chest' : 'map',
      hint: '空に星が戻り、聖域は静けさを取り戻した。各地に残る宝箱を開けて旅の思い出を集めよう。',
    };
  if (cleared(p, 'sky'))
    return {
      title: '星の帰還',
      detail: z === 'sanctum' ? 'リリアに報告する' : '聖域へ帰還する',
      target: z === 'sanctum' ? 'lilia' : 'return',
      hint: '星を喰らう竜を打ち破った。聖域で待つリリアに旅の結末を伝えよう。',
    };
  if (p.awakened)
    return {
      title: '星喰いの竜',
      detail: z === 'sky' ? '影竜ヴァルガを倒す' : z === 'sanctum' ? '南の道から天空の遺跡へ' : '聖域へ戻る',
      target: z === 'sky' ? 'enemy' : z === 'sanctum' ? 'south' : 'return',
      hint: '天空へ続く道が開かれた。赤い予兆を避け、星炎の魔法と剣で影竜に立ち向かおう。',
    };
  if (z !== 'sanctum') {
    if (cleared(p, z))
      return {
        title: '失われた星晶',
        detail: '星晶を持って聖域へ戻る',
        target: 'return',
        hint: 'この地を覆う影は晴れた。地図からでも星詠みの聖域に戻ることができる。',
      };
    return {
      title: z === 'grove' ? '陽の星晶' : '月の星晶',
      detail: `魔物を倒す　${p.defeated[z].length} / ${spawns[z].length}`,
      target: 'enemy',
      hint: '魔物をすべて倒して星晶を取り戻そう。魔物を選択すると自動で近づいて剣で攻撃する。',
    };
  }
  if (shards(p) === 2)
    return {
      title: '星の扉',
      detail: '祭壇に二つの星晶を捧げる',
      target: 'altar',
      hint: '二つの星晶が揃った。石段を上り、青く輝く水晶に触れよう。',
    };
  return {
    title: '失われた星晶',
    detail: `${cleared(p, 'grove') ? '東の水晶洞へ' : cleared(p, 'cavern') ? '西の古森へ' : '西の古森と東の水晶洞へ'}　${shards(p)} / 2`,
    target: cleared(p, 'grove') ? 'east' : 'west',
    hint: '西の古森と東の水晶洞にいる魔物をすべて倒し、陽と月の星晶を取り戻そう。地図を使って移動することもできる。',
  };
}

export const scripts = {
  welcome: [
    ['星詠みの巫女 リリア', '待っていました、レオン。あの水晶は、夜空の星をこの地につなぎとめる「星の心臓」。'],
    [
      '星詠みの巫女 リリア',
      '昨夜、影竜が空を裂き、心臓から二つの星晶がこぼれ落ちました。このままでは最後の星まで消えてしまいます。',
    ],
    ['レオン', '西の古森と、東の水晶洞か。魔物たちから星晶を取り戻して、ここへ持ち帰るよ。'],
  ],
  altar: [['星の心臓', '澄んだ水の音が響く。水晶のやわらかな光に包まれ、体力と魔力が全回復した。']],
  gate: [
    ['星の心臓', '陽と月の星晶が、青い水晶の中でひとつになる。雲海の彼方から、竜の咆哮が聞こえた。'],
    ['星詠みの巫女 リリア', '南に星の道が現れました。天空の遺跡で影竜が待っています。どうか、無事に戻ってきて。'],
  ],
  ending: [
    ['星詠みの巫女 リリア', 'おかえりなさい、レオン。見てください。竜が呑み込んだ星たちが、空へ帰っていきます。'],
    ['レオン', '一つだけ、手のひらに残ったんだ。こんなに小さくて、こんなにあたたかいんだな。'],
    ['星詠みの巫女 リリア', 'それはあなたの道を照らす星。次の旅にも、きっと連れていってくださいね。'],
  ],
  rune: [
    ['古樹の碑', '「陽の光にまどろむ森よ、夜が訪れても種火を絶やすな」　刻まれた文字から、かすかな熱を感じる。'],
  ],
  spring: [['月の泉', '月の光を蓄えた泉が、旅人の魔力を満たした。']],
};

export type Script = keyof typeof scripts;
