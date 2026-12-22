// ゲーム中の HUD と演出オーバーレイ
import { useEffect, useMemo, useRef } from "react";
import type { Game } from "../game/game";
import { useUI, ui, input, Action } from "../game/io";
import { SKILLS } from "../game/data";
import { audio } from "../game/audio";

export const isTouch = () => typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window);

function Bar({ value, max, from, to, h = 10, label }: { value: number; max: number; from: string; to: string; h?: number; label?: string }) {
  const k = Math.max(0, Math.min(1, value / max));
  return (
    <div className="relative w-full border border-[#1a0c2e] bg-[#140a24] shadow-[inset_0_2px_3px_#000]" style={{ height: h }}>
      <div className="absolute inset-y-0 left-0 transition-[width] duration-200" style={{ width: `${k * 100}%`, background: `linear-gradient(180deg, ${from}, ${to})` }} />
      <div className="absolute top-0 left-0 h-[35%] bg-white/30 transition-[width] duration-200" style={{ width: `${k * 100}%` }} />
      {label && <span className="absolute inset-0 flex items-center justify-end pr-1 text-[10px] leading-none text-white [text-shadow:1px_1px_0_#000]">{label}</span>}
    </div>
  );
}

function Portrait({ game }: { game: Game }) {
  const url = useMemo(() => game.art.portraits.alto.toDataURL(), [game]);
  return <img src={url} alt="アルト" className="pixelated h-12 w-12 border-2 border-[#e8c46a] sm:h-16 sm:w-16" />;
}

function StatusPanel({ game }: { game: Game }) {
  const h = useUI("hud");
  const gems: [boolean, string][] = [
    [h.cores.forest, "#5aff90"],
    [h.cores.fire, "#ff8a40"],
    [h.cores.ice, "#60d8ff"],
  ];
  return (
    <div className="pointer-events-none absolute top-2 left-2 flex flex-col gap-1">
      <div className="px-panel flex gap-2 p-1.5">
        <Portrait game={game} />
        <div className="w-32 sm:w-44">
          <div className="mb-0.5 flex items-baseline justify-between text-xs text-[#fff1c8]">
            <span>アルト</span>
            <span className="text-[#ffd860]">Lv.{h.level}</span>
          </div>
          <Bar value={h.hp} max={h.maxHp} from="#ff8a8a" to="#c81e4a" h={12} label={`${h.hp}/${h.maxHp}`} />
          <div className="h-0.5" />
          <Bar value={h.mp} max={h.maxMp} from="#8ad0ff" to="#2a5ad8" h={10} label={`${h.mp}/${h.maxMp}`} />
          <div className="h-0.5" />
          <Bar value={h.exp} max={h.nextExp} from="#fff0a0" to="#d09a20" h={4} />
        </div>
      </div>
      <div className="flex items-center gap-3 pl-2">
        <div className="flex gap-2">
          {gems.map(([on, c], i) => (
            <span key={i} className={`h-3 w-3 rotate-45 border ${on ? "gem-on border-white" : "border-[#6a5a9a] bg-[#1a1030]"}`} style={on ? { background: c, boxShadow: `0 0 10px ${c}` } : undefined} />
          ))}
        </div>
        <span className="text-xs text-[#ffe890] [text-shadow:1px_1px_0_#000]">✦ {h.gold}</span>
      </div>
    </div>
  );
}

function Minimap({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const region = useUI("region");
  useEffect(() => {
    let blink = 0;
    const draw = () => {
      const c = ref.current;
      if (!c || !game.world) return;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      const p = game.player;
      const W = c.width, H = c.height;
      const ox = Math.round(p.x / 16 - W / 2), oy = Math.round(p.y / 16 - H / 2);
      ctx.fillStyle = game.world.id === "void" ? "#12041e" : "#0e1234";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(game.minimap, -ox, -oy);
      blink++;
      const dot = (x: number, y: number, col: string, s = 3) => {
        ctx.fillStyle = "#10061c";
        ctx.fillRect(x - ox - (s + 1) / 2, y - oy - (s + 1) / 2, s + 2, s + 2);
        ctx.fillStyle = col;
        ctx.fillRect(x - ox - (s - 1) / 2, y - oy - (s - 1) / 2, s, s);
      };
      if (game.world.id === "over") {
        for (const s of game.world.shrines) dot(Math.floor(s.x / 16), Math.floor(s.y / 16), game.flags.shrines.includes(s.id) ? "#6af0ff" : "#5a6a9a", 2);
        for (const a of game.world.arenas) {
          const key = a.boss === "gaion" ? "forest" : a.boss === "ignis" ? "fire" : "ice";
          if (!game.flags.cores[key]) dot(a.x, a.y, "#ff4a60", 3);
        }
        const t = game.questTarget();
        if (t && blink % 8 < 5) {
          const tx = Math.max(ox + 3, Math.min(ox + W - 4, Math.floor(t.x / 16)));
          const ty = Math.max(oy + 3, Math.min(oy + H - 4, Math.floor(t.y / 16)));
          dot(tx, ty, "#ffe040", 3);
        }
      } else if (game.boss) dot(Math.floor(game.boss.x / 16), Math.floor(game.boss.y / 16), "#ff4ad0", 4);
      dot(Math.floor(p.x / 16), Math.floor(p.y / 16), blink % 6 < 4 ? "#ffffff" : "#ff8a80", 3);
    };
    draw();
    const id = setInterval(draw, 120);
    return () => clearInterval(id);
  }, [game]);
  return (
    <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
      <button
        className="px-panel cursor-pointer p-1"
        onClick={() => {
          audio.sfx("select");
          ui.set({ menu: "map" });
        }}
        aria-label="地図を開く"
      >
        <canvas ref={ref} width={64} height={46} className="pixelated block h-[69px] w-[96px] sm:h-[115px] sm:w-[160px]" />
      </button>
      <span className="text-[11px] text-[#e8e0ff] [text-shadow:1px_1px_0_#000,0_0_6px_#000]">{region}</span>
      <button
        onClick={() => {
          audio.sfx("select");
          ui.set({ menu: "status" });
        }}
        className="px-panel cursor-pointer px-2.5 py-0.5 text-xs text-[#fff1c8]"
      >
        ≡ メニュー
      </button>
    </div>
  );
}

function Quest() {
  const quest = useUI("quest");
  const boss = useUI("boss");
  const box = useUI("letterbox");
  if (boss || box || !quest) return null;
  return (
    <div className="pointer-events-none absolute top-[92px] left-2 max-w-[60vw] sm:top-3 sm:left-1/2 sm:max-w-[38vw] sm:-translate-x-1/2">
      <div key={quest} className="quest-in border-y border-[#e8c46a88] bg-gradient-to-r from-transparent via-[#12082acc] to-transparent px-6 py-1 text-center text-[11px] text-[#fff1c8] sm:text-sm">
        <span className="mr-1 text-[#ffd860]">◆</span>
        {quest}
      </div>
    </div>
  );
}

function tap(a: Action) {
  input.press(a);
  setTimeout(() => input.release(a), 60);
}

export function SkillBar({ game }: { game: Game }) {
  const h = useUI("hud");
  const box = useUI("letterbox");
  const dlg = useUI("dialogue");
  const icons = game.art.icons;
  if (box || dlg || isTouch()) return null;
  const c = h.cores;
  const slots = [
    { a: "attack" as Action, icon: icons.attack, key: "J", name: "斬撃", cd: 0, locked: false },
    { a: "dash" as Action, icon: icons.dash, key: "K", name: "回避", cd: h.cd.dash, locked: false },
    { a: "s1" as Action, icon: icons.bolt, key: "U", name: SKILLS.bolt.name, cd: h.cd.bolt, locked: !game.flags.intro, mp: SKILLS.bolt.mp },
    { a: "s2" as Action, icon: icons.heal, key: "I", name: SKILLS.heal.name, cd: h.cd.heal, locked: !c.forest, mp: SKILLS.heal.mp },
    { a: "s3" as Action, icon: icons.flame, key: "O", name: SKILLS.flame.name, cd: h.cd.flame, locked: !c.fire, mp: SKILLS.flame.mp },
    { a: "s4" as Action, icon: icons.frost, key: "L", name: SKILLS.frost.name, cd: h.cd.frost, locked: !c.ice, mp: SKILLS.frost.mp },
  ];
  return (
    <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-end gap-1.5">
      {slots.map((s) => (
        <button
          key={s.key}
          title={s.locked ? "未習得" : s.name}
          onClick={() => tap(s.a)}
          className={`skill-slot relative h-12 w-12 cursor-pointer overflow-hidden ${!s.locked && s.mp && h.mp < s.mp ? "opacity-50" : ""}`}
        >
          {s.locked ? <span className="text-lg text-[#6a5a9a]">？</span> : <img src={s.icon} alt={s.name} className="pixelated h-9 w-9" />}
          {s.cd > 0 && <span className="absolute inset-x-0 bottom-0 bg-black/70" style={{ height: `${s.cd * 100}%` }} />}
          <span className="absolute top-0 left-0.5 text-[10px] text-[#ffe890] [text-shadow:1px_1px_0_#000]">{s.key}</span>
        </button>
      ))}
      <button onClick={() => tap("ult")} title="星辰解放" className={`skill-slot relative h-14 w-14 cursor-pointer overflow-hidden ${h.ult >= 1 ? "ult-ready" : ""}`}>
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#7a2ad0] to-[#ffc850] opacity-60" style={{ height: `${h.ult * 100}%` }} />
        <img src={icons.ult} alt="奥義" className="pixelated relative h-10 w-10" />
        <span className="absolute top-0 left-0.5 text-[10px] text-[#ffe890] [text-shadow:1px_1px_0_#000]">R</span>
        {h.ult >= 1 && <span className="absolute bottom-0 text-[9px] text-white [text-shadow:0_0_4px_#000]">奥義</span>}
      </button>
      <button onClick={() => tap("potion")} title="薬草の雫" className="skill-slot relative h-12 w-12 cursor-pointer">
        <img src={icons.potion} alt="薬" className="pixelated h-9 w-9" />
        <span className="absolute top-0 left-0.5 text-[10px] text-[#ffe890] [text-shadow:1px_1px_0_#000]">Q</span>
        <span className="absolute right-0.5 bottom-0 text-xs text-white [text-shadow:1px_1px_0_#000]">×{h.potions}</span>
      </button>
    </div>
  );
}

function BossBar() {
  const boss = useUI("boss");
  if (!boss) return null;
  const k = boss.hp / boss.maxHp;
  return (
    <div className="boss-in pointer-events-none absolute top-[96px] left-1/2 w-[min(560px,92vw)] -translate-x-1/2 text-center sm:top-3 sm:w-[min(520px,46vw)]">
      <div className="text-[11px] tracking-[0.3em] text-[#e0d0ff] [text-shadow:1px_1px_0_#000]">{boss.title}</div>
      <div className="text-base text-white [text-shadow:0_0_8px_#ff3a6a,2px_2px_0_#000] sm:text-lg">
        {boss.name}
        {boss.phase === 2 && <span className="ml-2 text-xs text-[#ff8a60]">― 解放形態 ―</span>}
      </div>
      <div className="relative mt-0.5 h-3 border-2 border-[#e8c46a] bg-[#1a0614] shadow-[0_0_12px_#000]">
        <div className="absolute inset-y-0 left-0 bg-gradient-to-b from-[#ffd0e0] to-[#c01860] transition-[width] duration-150" style={{ width: `${k * 100}%` }} />
        <div className="absolute inset-y-0 left-1/2 w-0.5 bg-[#ffe890]/70" />
      </div>
    </div>
  );
}

function Cinematic() {
  const box = useUI("letterbox");
  const intro = useUI("bossIntro");
  return (
    <>
      <div className={`pointer-events-none absolute inset-x-0 top-0 bg-black transition-[height] duration-700 ${box ? "h-[9vh]" : "h-0"}`} />
      <div className={`pointer-events-none absolute inset-x-0 bottom-0 bg-black transition-[height] duration-700 ${box ? "h-[9vh]" : "h-0"}`} />
      {intro && (
        <div key={intro.key} className="pointer-events-none absolute inset-x-0 bottom-[16vh] flex flex-col items-center">
          <div className="intro-line h-px w-full bg-gradient-to-r from-transparent via-[#ffd860] to-transparent" />
          <div className="intro-bg w-full bg-gradient-to-r from-transparent via-black/75 to-transparent py-3 text-center">
            <div className="intro-sub text-sm tracking-[0.8em] text-[#ffd0a0]">{intro.title}</div>
            <div className="intro-name text-[clamp(28px,5.5vw,60px)] tracking-[0.15em] text-white [text-shadow:0_0_24px_#ff2a6a,3px_3px_0_#2a0418]">{intro.name}</div>
          </div>
          <div className="intro-line h-px w-full bg-gradient-to-r from-transparent via-[#ffd860] to-transparent" />
        </div>
      )}
    </>
  );
}

function Banner() {
  const banner = useUI("banner");
  if (!banner) return null;
  return (
    <div key={banner.key} className="banner pointer-events-none absolute inset-x-0 top-[24vh] flex flex-col items-center text-center">
      <div className="font-title text-xs tracking-[0.6em] text-[#ffe8b0] [text-shadow:0_0_8px_#000,1px_1px_0_#000]">{banner.sub}</div>
      <div className="my-1.5 h-px w-[min(520px,80vw)] bg-gradient-to-r from-transparent via-[#ffe8a0] to-transparent" />
      <div className="text-[clamp(24px,4.4vw,48px)] tracking-[0.25em] text-white [text-shadow:0_0_20px_#2a1a8a,0_3px_0_#1a0a3a,0_0_4px_#000]">{banner.title}</div>
      <div className="mt-1.5 h-px w-[min(520px,80vw)] bg-gradient-to-r from-transparent via-[#ffe8a0] to-transparent" />
    </div>
  );
}

function BigText() {
  const t = useUI("bigText");
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => ui.set({ bigText: null }), 3000);
    return () => clearTimeout(id);
  }, [t]);
  if (!t) return null;
  return (
    <div key={t.key} className="bigtext pointer-events-none absolute inset-x-0 top-[18vh] flex flex-col items-center text-center">
      <div className="rays absolute top-1/2 left-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `repeating-conic-gradient(${t.color}55 0 6deg, transparent 6deg 18deg)` }} />
      <div className="relative text-[clamp(30px,6vw,68px)] tracking-[0.18em]" style={{ color: "#fff", textShadow: `0 0 18px ${t.color}, 0 0 4px ${t.color}, 3px 3px 0 #1a0a2a` }}>
        {t.title}
      </div>
      <div className="relative mt-1 bg-black/60 px-6 py-1 text-sm sm:text-base" style={{ color: t.color }}>
        {t.sub}
      </div>
    </div>
  );
}

function Toasts() {
  const toasts = useUI("toasts");
  return (
    <div className="pointer-events-none absolute top-[128px] left-2 flex flex-col gap-1 sm:top-[112px]">
      {toasts.map((t) => (
        <div key={t.id} className="toast border-l-4 bg-[#12082add] px-3 py-1 text-xs sm:text-sm" style={{ borderColor: t.color, color: t.color }}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

function Prompt() {
  const prompt = useUI("prompt");
  const dlg = useUI("dialogue");
  if (!prompt || dlg || isTouch()) return null;
  return (
    <div className="pointer-events-none absolute bottom-[76px] left-1/2 -translate-x-1/2">
      <div className="px-panel flex items-center gap-2 px-3 py-1 text-sm text-white">
        <kbd className="border border-[#ffd860] px-1.5 text-[#ffd860]">E</kbd>
        {prompt}
      </div>
    </div>
  );
}

export function Hud({ game }: { game: Game }) {
  const cinematic = useUI("letterbox");
  return (
    <>
      <div className={`transition-opacity duration-500 ${cinematic ? "pointer-events-none opacity-0" : "opacity-100"}`}>
        <StatusPanel game={game} />
        <Minimap game={game} />
      </div>
      <Quest />
      <BossBar />
      <Toasts />
      <Banner />
      <BigText />
      <Prompt />
      <SkillBar game={game} />
      <Cinematic />
    </>
  );
}
