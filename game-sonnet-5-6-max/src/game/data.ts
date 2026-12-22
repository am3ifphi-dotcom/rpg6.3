// 世界観・物語・ゲームデータ
import type { RegionId } from "./world";

export interface Line {
  s: string;
  p: string | null;
  t: string;
}
const who: Record<string, [string, string | null]> = {
  A: ["アルト", "alto"],
  L: ["ルミ", "lumi"],
  E: ["長老オルガ", "elder"],
  S: ["鍛冶屋ガント", "smith"],
  M: ["薬師ミレイ", "mirei"],
  N: ["ノノ", "nono"],
  C: ["吟遊詩人セシル", "cecil"],
  B: ["老兵バルド", "baldo"],
  G: ["翠巨神ガイオン", "gaion"],
  I: ["焔竜王イグニス", "ignis"],
  F: ["氷晶龍グラキエス", "glacies"],
  X: ["星喰みノクス", "nox"],
  "*": ["", null],
};
/** "A:こんにちは" 形式を台詞に変換 */
export const lines = (...src: string[]): Line[] =>
  src.map((x) => {
    const k = x.slice(0, x.indexOf(":"));
    const [s, p] = who[k] ?? ["", null];
    return { s, p, t: x.slice(x.indexOf(":") + 1) };
  });

export const INTRO = lines(
  "L:……アルト！　アルトってば！　空を見て！",
  "A:……ルミ？　どうしたんだ、そんなに慌てて。",
  "L:神樹の向こう……空の亀裂がまた広がってる。『眼』が、こっちを見てるの。",
  "E:目覚めておったか、灯守りの末裔よ。千年の封印が、いま破れようとしておる。",
  "E:かつて星喰みを退けた三柱の守護獣は虚無に心を蝕まれ、神樹の光を分けた『星核』を抱えたまま荒れ狂っておる。",
  "E:西の翠緑の大森林に巨神ガイオン。東の焔の荒野に竜王イグニス。北の氷晶の聖域に霊龍グラキエス。",
  "E:三つの星核を取り戻し、神樹の扉を開くのじゃ。そして……星喰みを眠らせてくれ。",
  "A:……俺に、できるのか。",
  "E:お主の灯は、まだ消えておらぬ。それだけで十分じゃ。",
  "L:わたしもついてる！　神樹の光を分けてあげるね。――ほら、『星光弾』！",
  "*:星光弾を覚えた！（U / 1 キー）　敵を斬ると奥義ゲージが溜まる。",
);

export function elderLines(c: { forest: boolean; fire: boolean; ice: boolean }) {
  if (c.forest && c.fire && c.ice) return lines("E:三つの星核が揃った……！　神樹の扉へ向かうのじゃ。わしらの灯は、お主と共にある。");
  if (c.forest && c.fire) return lines("E:北の橋を塞ぐ氷壁は、焔の星核の熱で溶けるはず。氷晶の聖域へ急ぐのじゃ。");
  if (c.forest) return lines("E:翠の星核の力で、東の橋の瘴気の茨が祓えるじゃろう。焔の荒野で竜王を鎮めてくれ。");
  return lines("E:まずは西の翠緑の大森林へ向かうのじゃ。光る道を辿れば迷わぬ。", "E:東の橋は瘴気の茨、北の橋は氷壁に閉ざされておる。星核を得れば道は開こう。");
}

export const NONO = [
  "N:ねえねえ、世界樹の根っこってね、大陸ぜんぶを抱っこしてるんだって！",
  "N:夜になるとね、雲の下から鯨の声がするんだよ。ほんとだよ！",
  "N:アルト兄ちゃん、帰ってきたら森の巨人のお話、聞かせてね！",
  "N:空の割れ目の向こうに、さみしそうな目が見えたの……泣いてるみたいだった。",
];
export const CECIL = [
  "C:♪空の始まりに一本の樹があった。樹は星の光を吸い、大地を抱いて空へ昇った――それがこのアルカディアさ。",
  "C:♪三柱は樹に仕えし番人。森の巨神は背に千年の森を育み、焔の竜は翼で冬を払い、氷の龍は歌で夏を鎮めた。",
  "C:こんな古い詩もある。『星喰みはかつて、夜空でいちばん優しい星だった』……どういう意味だろうね。",
];
export const BALDO = [
  "B:剣は三度続けて振れ。三撃目は回転斬り――周りの敵をまとめて薙ぎ払うぞ。",
  "B:回避（K / X / Shift）の最中は無敵だ。赤い予兆が出たら、迷わず跳べ。",
  "B:敵を斬れば奥義の力が溜まる。満ちたら R で星を解き放て！",
  "B:各地の祠に触れれば力が戻り、そこから再出発できる。祠同士は星の道で行き来できるぞ。",
];

export const LORE: Record<string, { title: string; text: string }> = {
  village: { title: "灯守りの誓い", text: "我ら灯守りは、神樹の光が絶えぬよう夜ごと灯を掲げる。たとえ空が割れようとも、灯を分かち合う限り、夜は明ける。" },
  forest1: { title: "翠巨神の碑", text: "巨神ガイオンは背に森を育て、あまたの命の揺り籠となった。その胸の奥には翠の星核が眠る。" },
  forest2: { title: "黄金時代の記録", text: "浮遊都市には白き橋が架かり、飛空艇が雲海を渡った。神樹の葉が一枚落ちるたび、街は百年の光を得たという。" },
  fire1: { title: "剣の丘の碑", text: "初代灯守りを護りし巨人、ここに剣を突き立てて眠る。星喰みの爪を受けてなお、膝を折ることはなかった。" },
  fire2: { title: "竜王の寝床", text: "焔竜イグニスは誇り高き王。されど虚無の囁きは、その誇りを全てを焼き尽くす怒りへと変えた。" },
  ice: { title: "凍れる聖堂の祈り", text: "グラキエスの歌は吹雪を鎮める子守唄。いまその歌は、凍える叫びとなって聖域に響いている。" },
  tree: { title: "神樹の真実", text: "星喰みノクス。かつて夜を照らした星は、己の光を大地に分け与え、燃え尽きた。寒さに凍え、それでもなお、分けた灯を探し求めている。" },
};

export const BOSS_INFO: Record<string, { name: string; title: string; core: "forest" | "fire" | "ice" | null; coreName: string; color: string; hp: number; atk: number; exp: number; gold: number }> = {
  gaion: { name: "翠巨神 ガイオン", title: "千年の森を背負う者", core: "forest", coreName: "翠の星核", color: "#6aff9a", hp: 950, atk: 18, exp: 260, gold: 200 },
  ignis: { name: "焔竜王 イグニス", title: "紅蓮の天蓋", core: "fire", coreName: "焔の星核", color: "#ff8a3a", hp: 2200, atk: 30, exp: 650, gold: 350 },
  glacies: { name: "氷晶龍 グラキエス", title: "永久凍土の歌姫", core: "ice", coreName: "蒼の星核", color: "#6ad8ff", hp: 3400, atk: 38, exp: 1200, gold: 500 },
  nox: { name: "星喰み ノクス", title: "光を失くした星", core: null, coreName: "", color: "#e070ff", hp: 6500, atk: 44, exp: 3000, gold: 1000 },
};

export const BOSS_PRE: Record<string, Line[]> = {
  gaion: lines("G:グォォォ……タチ……サレ……　灯ハ……渡サヌ……", "L:虚無の瘴気で心を失くしてる！　戦って、正気に戻してあげて！"),
  ignis: lines("I:小虫が。我が玉座を踏むか……貴様の灯ごと、灰にしてくれる！", "L:すごい熱……！　でも、あの怒りは本当のイグニスじゃない！"),
  glacies: lines("F:寒い……寒いの……　誰も、わたしの歌を聴いてくれない……", "A:……俺が聴くよ。だから、もう凍らせないでくれ。", "F:ならば……氷の底まで、聴きに来て！"),
  nox: lines("X:サムイ……　サムイ……　ヒカリヲ…………ヨコセ……", "L:あれが星喰み……！　神樹の光が、どんどん吸われてる！", "A:三柱の想いは、ここにある。――行くぞ！"),
};

export const BOSS_POST: Record<string, Line[]> = {
  gaion: lines("G:……おお……霧が晴れてゆく。小さき灯守りよ、礼を言う。", "G:我が抱きし翠の星核を汝に託そう。森の癒しが、汝の傷を塞ぐであろう。", "*:翠の星核を手に入れた！　『翠風の癒し』（I）を覚えた。東の茨が枯れてゆく……"),
  ignis: lines("I:……見事だ。怒りの炎に呑まれていたのは、我の方であったか。", "I:焔の星核を持て。その熱は、北の凍てつく壁をも溶かすだろう。", "*:焔の星核を手に入れた！　『焔輪』（O）を覚えた。北の氷壁が溶けてゆく……"),
  glacies: lines("F:……ああ、春のように温かい灯。わたしの歌を、思い出しました。", "F:蒼の星核を。……どうか、あの寂しい星も、救ってあげて。", "*:蒼の星核を手に入れた！　『氷星雨』（L）を覚えた。神樹の扉が呼んでいる……"),
  nox: lines("X:…………ア…………", "A:……寒かったんだな。ずっと、ひとりで。", "L:アルト……？", "A:灯は、分けるためにあるんだ。――受け取ってくれ。", "X:……アタタ、カイ…………"),
};

export const NOX_PHASE2 = lines("X:ナゼ……ナゼ　オマエノ灯ハ……消エナイ……！！", "L:第二の姿……！？　アルト、気をつけて！");

export const REGIONS: Record<RegionId, { name: string; sub: string; music: string; ambient: number[]; grade: string }> = {
  village: { name: "灯の里ルーメン", sub: "VILLAGE OF LUMEN", music: "village", ambient: [168, 148, 188], grade: "rgba(255,140,90,0.14)" },
  tree: { name: "神樹の庭", sub: "GARDEN OF ELDIA", music: "tree", ambient: [196, 196, 196], grade: "rgba(255,220,120,0.14)" },
  forest: { name: "翠緑の大森林", sub: "THE EMERALD WILDS", music: "forest", ambient: [118, 152, 156], grade: "rgba(40,255,190,0.12)" },
  fire: { name: "焔の荒野", sub: "THE CRIMSON WASTES", music: "fire", ambient: [182, 134, 136], grade: "rgba(255,80,20,0.18)" },
  ice: { name: "氷晶の聖域", sub: "THE CRYSTAL SANCTUARY", music: "ice", ambient: [144, 164, 212], grade: "rgba(60,120,255,0.14)" },
  void: { name: "星喰みの座", sub: "THRONE OF THE DEVOURER", music: "final", ambient: [132, 100, 164], grade: "rgba(190,40,200,0.16)" },
};

export const SKILLS = {
  bolt: { name: "星光弾", key: "U", mp: 5, cd: 0.45, desc: "敵を追尾する星の光弾を放つ" },
  heal: { name: "翠風の癒し", key: "I", mp: 18, cd: 9, desc: "森の風でHPを45%回復する" },
  flame: { name: "焔輪", key: "O", mp: 15, cd: 4, desc: "周囲に灼熱の炎の輪を放つ" },
  frost: { name: "氷星雨", key: "L", mp: 22, cd: 7, desc: "氷の星を降らせ、敵を凍らせる" },
};
export type SkillId = keyof typeof SKILLS;

export const ENEMY: Record<string, { name: string; hp: number; atk: number; exp: number; gold: number; speed: number; r: number; flying?: boolean; aggro: number; colors: string[] }> = {
  slime: { name: "蒼スライム", hp: 22, atk: 7, exp: 8, gold: 6, speed: 30, r: 8, aggro: 80, colors: ["#6ad4ea", "#b4f4fa", "#2a80b0"] },
  mossSlime: { name: "苔スライム", hp: 36, atk: 11, exp: 13, gold: 9, speed: 32, r: 8, aggro: 90, colors: ["#5ab848", "#a8e870", "#206030"] },
  shroom: { name: "胞子茸", hp: 56, atk: 13, exp: 18, gold: 12, speed: 22, r: 9, aggro: 120, colors: ["#d8486c", "#f57e8c", "#ffe6d0"] },
  wolf: { name: "影狼", hp: 60, atk: 15, exp: 22, gold: 14, speed: 62, r: 10, aggro: 130, colors: ["#7a5ca8", "#584084", "#ff4060"] },
  bat: { name: "火喰い蝙蝠", hp: 64, atk: 19, exp: 28, gold: 16, speed: 60, r: 9, flying: true, aggro: 130, colors: ["#d8582c", "#ff8a30", "#7a2020"] },
  magma: { name: "灼岩ゴーレム", hp: 170, atk: 27, exp: 52, gold: 30, speed: 24, r: 13, aggro: 110, colors: ["#ff8a20", "#ffd860", "#46343c"] },
  fireWisp: { name: "怨火", hp: 76, atk: 23, exp: 34, gold: 20, speed: 34, r: 9, flying: true, aggro: 150, colors: ["#ff7a18", "#ffe070", "#e04410"] },
  frostWolf: { name: "氷牙狼", hp: 130, atk: 29, exp: 50, gold: 26, speed: 72, r: 10, aggro: 140, colors: ["#b4d0ec", "#30f0ff", "#ffffff"] },
  knight: { name: "凍れる騎士", hp: 240, atk: 35, exp: 80, gold: 44, speed: 34, r: 11, aggro: 120, colors: ["#7496cc", "#b8d8f8", "#9ae8ff"] },
  iceWisp: { name: "氷晶霊", hp: 110, atk: 27, exp: 46, gold: 24, speed: 36, r: 9, flying: true, aggro: 150, colors: ["#70c8ff", "#c0f0ff", "#2a62c0"] },
  voidling: { name: "虚無の眼", hp: 90, atk: 28, exp: 20, gold: 10, speed: 44, r: 10, flying: true, aggro: 400, colors: ["#8a3aa8", "#ff5ac0", "#3a1456"] },
};

export function questFor(intro: boolean, c: { forest: boolean; fire: boolean; ice: boolean }) {
  if (!intro) return { text: "長老オルガと話す", target: "elder" as const };
  if (!c.forest) return { text: "西の大森林で翠巨神を鎮める", target: "gaion" as const };
  if (!c.fire) return { text: "東の焔の荒野で焔竜王を鎮める", target: "ignis" as const };
  if (!c.ice) return { text: "北の聖域で氷晶龍を鎮める", target: "glacies" as const };
  return { text: "神樹の扉を開き、星喰みと対峙する", target: "tree" as const };
}

export const FIRST_VISIT: Partial<Record<RegionId, Line[]>> = {
  forest: lines("L:翠緑の大森林……葉っぱが光ってる。昔は、歌う森って呼ばれてたんだって。", "L:奥の古い闘技場に、ガイオンの気配がするよ。"),
  fire: lines("L:あつっ……！　ここは星喰みが最初に爪を立てた地。大地がまだ燃えてるんだ。", "A:あの巨大な骨や剣は……昔の戦いの跡か。"),
  ice: lines("L:氷晶の聖域……聖堂の向こうから、凍えた歌声が聞こえる。"),
};

/** 発見できる巨大遺構 (タイル座標) */
export const LANDMARKS = [
  { id: "lm_sword", x: 163, y: 96, r: 7, name: "原初の巨人の剣", text: "初代灯守りを護った巨人の剣。刃の文様は今も熱を帯びている。" },
  { id: "lm_ribs", x: 170, y: 109, r: 8, name: "星喰らいの古竜の骸", text: "千年前の戦いで墜ちた竜の肋骨。荒野の風が笛のように鳴る。" },
  { id: "lm_head", x: 130, y: 72, r: 7, name: "忘れられた王の首", text: "黄金時代の王を模した巨像。閉じた瞳は空の亀裂を向いている。" },
  { id: "lm_cathedral", x: 96, y: 17, r: 9, name: "凍てつく大聖堂", text: "グラキエスの歌を聴くために建てられた聖堂。" },
  { id: "lm_titan", x: 80, y: 21, r: 6, name: "氷漬けの巨神兵", text: "聖堂を守るまま凍りついた番人。今も剣を離さない。" },
  { id: "lm_windmill", x: 79, y: 114, r: 5, name: "里の大風車", text: "神樹の風を受けて回る、里で一番古い建物。" },
  { id: "lm_angel", x: 81, y: 75, r: 5, name: "灯を掲げる天使像", text: "神樹の扉を見守る一対の像。片方は杖の灯を失っている。" },
];
