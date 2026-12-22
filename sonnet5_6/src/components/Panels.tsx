// 会話・メニュー・ゲームオーバー・タッチ操作
import { useEffect, useMemo, useRef, useState } from "react";
import type { Game } from "../game/game";
import { useUI, ui, input, Action, MenuTab } from "../game/io";
import { audio } from "../game/audio";
import { SKILLS, LORE, SkillId } from "../game/data";
import { ControlsTable } from "./Cinematics";
import { isTouch } from "./Hud";

// ====================== 会話 ======================
export function Dialogue({ game }: { game: Game }) {
  const d = useUI("dialogue");
  const portrait = d?.portrait ?? null;
  const url = useMemo(() => (portrait && game.art.portraits[portrait] ? game.art.portraits[portrait].toDataURL() : null), [portrait, game]);
  if (!d) return null;
  const done = d.shown >= d.text.length;
  return (
    <div className="absolute inset-x-0 bottom-[max(10px,2vh)] flex justify-center px-2" onClick={() => game.advance()}>
      <div className="dialog-in px-panel relative flex w-full max-w-3xl cursor-pointer gap-3 p-3 sm:gap-4 sm:p-4">
        {url && (
          <div className="shrink-0 self-start border-2 border-[#e8c46a] bg-[#0c0618] p-0.5">
            <img src={url} alt={d.speaker} className="pixelated h-16 w-16 sm:h-24 sm:w-24" />
          </div>
        )}
        <div className="min-h-[5em] flex-1">
          {d.speaker && <div className="name-tag mb-1 inline-block px-3 py-0.5 text-xs tracking-widest text-[#fff6c8] sm:text-sm">{d.speaker}</div>}
          <p className={`text-sm leading-7 whitespace-pre-line sm:text-[17px] ${d.speaker ? "text-[#f2eeff]" : "text-center text-[#ffe8a0]"}`}>
            {d.text.slice(0, d.shown)}
          </p>
          {d.choices && (
            <div className="mt-2 flex flex-col gap-1">
              {d.choices.map((c, i) => (
                <button
                  key={c}
                  onClick={(e) => {
                    e.stopPropagation();
                    game.choose(i);
                  }}
                  className={`cursor-pointer px-3 py-1 text-left text-sm ${i === d.choiceIndex ? "bg-gradient-to-r from-[#e8c46a44] to-transparent text-[#fff6c0]" : "text-[#b8b0e0]"}`}
                >
                  {i === d.choiceIndex ? "▶ " : "　 "}
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
        {done && !d.choices && <span className="blink absolute right-3 bottom-1 text-[#ffd860]">▼</span>}
      </div>
    </div>
  );
}

// ====================== メニュー ======================
const TABS: [MenuTab, string][] = [
  ["status", "ステータス"],
  ["skills", "技"],
  ["map", "地図"],
  ["journal", "伝承"],
  ["settings", "設定"],
];

function MapView({ game }: { game: Game }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    let n = 0;
    const draw = () => {
      n++;
      const m = game.minimap;
      c.width = m.width * 3;
      c.height = m.height * 3;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#0c0e2a";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(m, 0, 0, c.width, c.height);
      const mark = (x: number, y: number, col: string, r: number) => {
        ctx.fillStyle = "#0c0418";
        ctx.fillRect(x * 3 - r - 2, y * 3 - r - 2, r * 2 + 4, r * 2 + 4);
        ctx.fillStyle = col;
        ctx.fillRect(x * 3 - r, y * 3 - r, r * 2, r * 2);
      };
      const label = (x: number, y: number, t: string, col = "#fff") => {
        ctx.font = "16px 'DotGothic16', monospace";
        ctx.textAlign = "center";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#0c0418";
        ctx.strokeText(t, x * 3, y * 3);
        ctx.fillStyle = col;
        ctx.fillText(t, x * 3, y * 3);
      };
      if (game.world.id === "over") {
        label(96, 140, "灯の里", "#ffd0a0");
        label(40, 52, "翠緑の大森林", "#90ffb0");
        label(152, 52, "焔の荒野", "#ffa070");
        label(96, 44, "氷晶の聖域", "#a0e0ff");
        label(96, 62, "神樹", "#fff0a0");
        for (const s of game.world.shrines) mark(s.x / 16, s.y / 16, game.flags.shrines.includes(s.id) ? "#6af0ff" : "#4a5a8a", 4);
        for (const a of game.world.arenas) {
          const key = a.boss === "gaion" ? "forest" : a.boss === "ignis" ? "fire" : "ice";
          mark(a.x, a.y, game.flags.cores[key] ? "#ffe890" : "#ff3a60", 6);
        }
        for (const ch of game.world.chests) if (game.flags.chests.includes(ch.id)) mark(ch.x / 16, ch.y / 16, "#8a6a40", 2);
        const t = game.questTarget();
        if (t && n % 2) {
          ctx.strokeStyle = "#ffe040";
          ctx.lineWidth = 3;
          ctx.strokeRect((t.x / 16) * 3 - 14, (t.y / 16) * 3 - 14, 28, 28);
        }
      }
      mark(game.player.x / 16, game.player.y / 16, n % 2 ? "#ffffff" : "#ff5a5a", 4);
    };
    draw();
    const id = setInterval(draw, 400);
    return () => clearInterval(id);
  }, [game]);
  return (
    <div className="flex flex-col items-center gap-2">
      <canvas ref={ref} className="pixelated max-h-[60vh] w-full max-w-[640px] border-2 border-[#5a4a8a] object-contain" />
      <div className="flex flex-wrap justify-center gap-x-4 text-xs text-[#c8c0f0]">
        <span><b className="text-white">■</b> 現在地</span>
        <span><b className="text-[#6af0ff]">■</b> 星の祠</span>
        <span><b className="text-[#ff3a60]">■</b> 守護獣</span>
        <span><b className="text-[#ffe040]">□</b> 次の目的地</span>
      </div>
    </div>
  );
}

function MenuBody({ game, tab }: { game: Game; tab: MenuTab }) {
  const h = useUI("hud");
  const settings = useUI("settings");
  const [vol, setVol] = useState({ m: audio.musicVol, s: audio.sfxVol });
  const [lore, setLore] = useState<string | null>(null);
  const icons = game.art.icons;
  if (tab === "status") {
    const rows: [string, string][] = [
      ["レベル", String(h.level)],
      ["HP", `${h.hp} / ${h.maxHp}`],
      ["MP", `${h.mp} / ${h.maxMp}`],
      ["攻撃力", String(h.atk)],
      ["防御力", String(h.def)],
      ["剣の強化", `+${h.weapon}`],
      ["次のレベルまで", String(h.nextExp - h.exp)],
      ["星屑", String(h.gold)],
      ["薬草の雫", String(h.potions)],
      ["プレイ時間", `${Math.floor(h.playTime / 60)}分${h.playTime % 60}秒`],
    ];
    return (
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex flex-col items-center gap-2">
          <img src={game.art.portraits.alto.toDataURL()} alt="アルト" className="pixelated h-32 w-32 border-2 border-[#e8c46a]" />
          <div className="text-[#fff1c8]">灯守り アルト</div>
          <div className="flex gap-2 text-xs">
            {(
              [
                ["翠", h.cores.forest, "#5aff90"],
                ["焔", h.cores.fire, "#ff8a40"],
                ["蒼", h.cores.ice, "#60d8ff"],
              ] as const
            ).map(([n, on, c]) => (
              <span key={n} className="border px-2 py-0.5" style={{ borderColor: on ? c : "#4a3a6a", color: on ? c : "#5a4a7a" }}>
                {n}の星核
              </span>
            ))}
          </div>
        </div>
        <table className="flex-1 text-sm">
          <tbody>
            {rows.map(([a, b]) => (
              <tr key={a} className="border-b border-[#4a3a7a66]">
                <td className="py-1 text-[#a8b8ff]">{a}</td>
                <td className="py-1 text-right text-[#fff6d8]">{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (tab === "skills") {
    const list: [SkillId | "ult", string, boolean, string, string, string][] = [
      ["bolt", icons.bolt, true, SKILLS.bolt.name, `U ・ MP${SKILLS.bolt.mp}`, SKILLS.bolt.desc + "。レベル4・8で弾が増える"],
      ["heal", icons.heal, h.cores.forest, SKILLS.heal.name, `I ・ MP${SKILLS.heal.mp}`, SKILLS.heal.desc],
      ["flame", icons.flame, h.cores.fire, SKILLS.flame.name, `O ・ MP${SKILLS.flame.mp}`, SKILLS.flame.desc],
      ["frost", icons.frost, h.cores.ice, SKILLS.frost.name, `L ・ MP${SKILLS.frost.mp}`, SKILLS.frost.desc],
      ["ult", icons.ult, true, "星辰解放", "R ・ 奥義ゲージ", "溜めた星の力で画面全体の敵を討つ。敵の弾も消し去る"],
    ];
    return (
      <div className="flex flex-col gap-2">
        {list.map(([id, ic, ok, name, cost, desc]) => (
          <div key={id} className={`flex items-center gap-3 border border-[#4a3a7a] bg-[#1a1036] p-2 ${ok ? "" : "opacity-50"}`}>
            <img src={ic} alt="" className={`pixelated h-10 w-10 ${ok ? "" : "grayscale"}`} />
            <div className="flex-1">
              <div className="flex justify-between text-sm">
                <span className="text-[#fff1c8]">{ok ? name : "？？？"}</span>
                <span className="text-xs text-[#a8c8ff]">{cost}</span>
              </div>
              <div className="text-xs text-[#b8b0e0]">{ok ? desc : "守護獣を鎮めると習得できる"}</div>
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (tab === "map") return <MapView game={game} />;
  if (tab === "journal") {
    const found = Object.keys(LORE);
    return (
      <div className="flex flex-col gap-3 text-sm">
        <div className="border border-[#e8c46a55] bg-[#1a1036] p-3 text-xs leading-6 text-[#d8d0ff]">
          浮遊大陸アルカディアは、神樹エルディアの放つ「星灯」に支えられて空に浮かぶ。千年前、星喰みノクスが現れ、三柱の守護獣が神樹の光を三つの星核に分けて封印した――。
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {found.map((id) => {
            const has = game.flags.lores.includes(id);
            return (
              <button key={id} disabled={!has} onClick={() => setLore(lore === id ? null : id)} className={`cursor-pointer border border-[#4a3a7a] p-2 text-left ${has ? "text-[#9ff6ff] hover:bg-white/5" : "cursor-default text-[#5a4a7a]"} ${lore === id ? "bg-[#7ff6ff11]" : ""}`}>
                {has ? `◆ ${LORE[id].title}` : "◇ 未発見の石碑"}
              </button>
            );
          })}
        </div>
        {lore && <p className="border-l-2 border-[#7ff6ff] pl-3 leading-7 text-[#e8f8ff]">{LORE[lore].text}</p>}
      </div>
    );
  }
  if (tab === "travel") {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-xs text-[#a8c8ff]">灯した祠へ、星の道を渡って移動します。</p>
        {game.over.shrines.map((s) => {
          const on = game.flags.shrines.includes(s.id);
          return (
            <button key={s.id} disabled={!on} onClick={() => game.travel(s.id)} className={`border px-4 py-2 text-left ${on ? "cursor-pointer border-[#6af0ff88] text-[#e0fcff] hover:bg-[#6af0ff22]" : "border-[#3a2a5a] text-[#5a4a7a]"}`}>
              {on ? `✦ ${s.name}` : "？？？（未点灯）"}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 text-sm text-[#e8e0ff]">
      {(
        [
          ["BGM", "m"],
          ["効果音", "s"],
        ] as const
      ).map(([label, k]) => (
        <label key={k} className="flex items-center gap-3">
          <span className="w-16">{label}</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={vol[k]}
            onChange={(e) => {
              const v = { ...vol, [k]: Number(e.target.value) };
              setVol(v);
              audio.setVolume(v.m, v.s);
            }}
            className="flex-1 accent-[#e8c46a]"
          />
        </label>
      ))}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["shake", "画面の揺れ"],
            ["bloom", "光のにじみ"],
            ["tilt", "奥行きぼかし"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} onClick={() => ui.set({ settings: { ...settings, [k]: !settings[k] } })} className={`cursor-pointer border px-3 py-1 ${settings[k] ? "border-[#e8c46a] bg-[#e8c46a22] text-[#fff1c8]" : "border-[#4a3a7a] text-[#7a6aaa]"}`}>
            {label}：{settings[k] ? "ON" : "OFF"}
          </button>
        ))}
      </div>
      <ControlsTable />
      <button
        onClick={() => {
          game.save();
          audio.play("title");
          ui.set({ menu: null, screen: "title" });
        }}
        className="cursor-pointer border border-[#ff8a9a] py-2 text-[#ffd0d8] hover:bg-[#ff8a9a22]"
      >
        記録してタイトルに戻る
      </button>
    </div>
  );
}

export function Menu({ game }: { game: Game }) {
  const tab = useUI("menu");
  useEffect(() => {
    if (!tab) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "Tab") return;
      const i = TABS.findIndex(([t]) => t === tab);
      if (i < 0) return;
      if (e.code === "ArrowRight" || e.code === "KeyD") {
        ui.set({ menu: TABS[(i + 1) % TABS.length][0] });
        audio.sfx("select");
      }
      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        ui.set({ menu: TABS[(i + TABS.length - 1) % TABS.length][0] });
        audio.sfx("select");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab]);
  if (!tab) return null;
  const close = () => {
    audio.sfx("cancel");
    ui.set({ menu: null });
  };
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#06021299] p-2 backdrop-blur-[2px]" onClick={close}>
      <div className="dialog-in px-panel flex max-h-[96vh] w-full max-w-2xl flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-1 border-b border-[#e8c46a55] p-2">
          {tab === "travel" ? (
            <span className="px-2 text-[#8af0ff]">星の道</span>
          ) : (
            TABS.map(([t, label]) => (
              <button key={t} onClick={() => { ui.set({ menu: t }); audio.sfx("select"); }} className={`cursor-pointer px-2 py-1 text-xs sm:px-3 sm:text-sm ${tab === t ? "bg-[#e8c46a] text-[#1a0c2e]" : "text-[#d8d0ff] hover:bg-white/10"}`}>
                {label}
              </button>
            ))
          )}
          <button onClick={close} className="ml-auto cursor-pointer px-2 text-[#ffd860]" aria-label="閉じる">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-3 sm:p-4">
          <MenuBody game={game} tab={tab} />
        </div>
      </div>
    </div>
  );
}

// ====================== ゲームオーバー ======================
export function GameOver({ game }: { game: Game }) {
  const over = useUI("gameOver");
  useEffect(() => {
    if (!over) return;
    let ready = false;
    const id = setTimeout(() => (ready = true), 600);
    const onKey = (e: KeyboardEvent) => {
      if (ready && ["Enter", "Space", "KeyJ", "KeyE", "KeyZ"].includes(e.code)) game.respawn();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [over, game]);
  if (!over) return null;
  return (
    <div className="gameover absolute inset-0 z-30 flex flex-col items-center justify-center">
      <div className="text-[clamp(32px,7vw,70px)] tracking-[0.3em] text-[#ffd0d8] [text-shadow:0_0_24px_#ff1a4a,3px_3px_0_#2a0010]">灯は消えた…</div>
      <p className="mt-3 text-sm text-[#d8b0c0]">それでも、祠の灯があなたを呼んでいる。</p>
      <div className="mt-8 flex gap-4">
        <button onClick={() => game.respawn()} className="px-panel cursor-pointer px-6 py-2 text-[#fff1c8] hover:brightness-125">
          祠で目覚める
        </button>
        <button
          onClick={() => {
            game.respawn();
            audio.play("title");
            ui.set({ screen: "title" });
          }}
          className="px-panel cursor-pointer px-6 py-2 text-[#c8b8e8] hover:brightness-125"
        >
          タイトルへ
        </button>
      </div>
    </div>
  );
}

// ====================== タッチ操作 ======================
export function TouchControls({ game }: { game: Game }) {
  const [touch] = useState(isTouch);
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pid = useRef<number | null>(null);
  const prompt = useUI("prompt");
  const dlg = useUI("dialogue");
  const hud = useUI("hud");
  const menu = useUI("menu");
  if (!touch || menu) return null;
  const move = (e: React.PointerEvent) => {
    if (pid.current !== e.pointerId) return;
    const r = base.current!.getBoundingClientRect();
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    setKnob({ x, y });
    input.stick = m < 0.18 ? { x: 0, y: 0 } : { x, y };
  };
  const end = (e: React.PointerEvent) => {
    if (pid.current !== e.pointerId) return;
    pid.current = null;
    setKnob({ x: 0, y: 0 });
    input.stick = { x: 0, y: 0 };
  };
  const btn = (a: Action, label: React.ReactNode, cls: string, key?: string) => (
    <button
      key={key ?? a}
      onPointerDown={(e) => {
        e.preventDefault();
        input.press(a);
      }}
      onPointerUp={() => input.release(a)}
      onPointerCancel={() => input.release(a)}
      onPointerLeave={() => input.release(a)}
      className={`touch-btn absolute flex items-center justify-center rounded-full text-white select-none ${cls}`}
    >
      {label}
    </button>
  );
  if (dlg) return null;
  const c = hud.cores;
  const icons = game.art.icons;
  const img = (s: string) => <img src={s} alt="" className="pixelated pointer-events-none h-8 w-8" />;
  return (
    <>
      <div
        ref={base}
        className="absolute bottom-6 left-5 h-32 w-32 touch-none rounded-full border-2 border-white/30 bg-white/5"
        onPointerDown={(e) => {
          pid.current = e.pointerId;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="pointer-events-none absolute top-1/2 left-1/2 h-12 w-12 rounded-full border-2 border-[#ffe890] bg-[#ffe89044]" style={{ transform: `translate(calc(-50% + ${knob.x * 44}px), calc(-50% + ${knob.y * 44}px))` }} />
      </div>
      <div className="absolute right-3 bottom-4 h-52 w-52">
        {btn("attack", img(icons.attack), "right-0 bottom-0 h-20 w-20 bg-[#c83a5a99]")}
        {btn("dash", img(icons.dash), "right-[88px] bottom-0 h-14 w-14 bg-[#2a6ab099]")}
        {btn("s1", img(icons.bolt), "right-[86px] bottom-[62px] h-12 w-12 bg-[#3a2a6a99]")}
        {c.forest && btn("s2", img(icons.heal), "right-[48px] bottom-[96px] h-12 w-12 bg-[#1a6a3a99]")}
        {c.fire && btn("s3", img(icons.flame), "right-0 bottom-[96px] h-12 w-12 bg-[#8a3a1a99]")}
        {c.ice && btn("s4", img(icons.frost), "right-0 bottom-[150px] h-12 w-12 bg-[#1a4a8a99]")}
        {btn("ult", img(icons.ult), `right-[140px] bottom-[34px] h-12 w-12 ${hud.ult >= 1 ? "ult-ready bg-[#8a4ad0cc]" : "bg-[#2a1a4a88] opacity-60"}`)}
        {btn("potion", <span className="flex flex-col items-center text-[10px]">{img(icons.potion)}×{hud.potions}</span>, "right-[140px] bottom-[92px] h-12 w-12 bg-[#3a1a2a99]")}
      </div>
      {prompt && btn("interact", <span className="text-sm">{prompt}</span>, "left-1/2 bottom-[190px] -translate-x-1/2 h-11 px-5 bg-[#e8c46acc] !text-[#1a0c2e] whitespace-nowrap", "talk")}
    </>
  );
}
