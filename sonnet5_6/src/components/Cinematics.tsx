// タイトル・プロローグ・エンディング
import { useCallback, useEffect, useRef, useState } from "react";
import titleImg from "../assets/title.png";
import p1 from "../assets/prologue1.png";
import p2 from "../assets/prologue2.png";
import p3 from "../assets/prologue3.png";
import endingImg from "../assets/ending.png";
import { audio } from "../game/audio";
import { Game, hasSave } from "../game/game";
import { ui } from "../game/io";
import { hash2 } from "../game/core";
import { REGIONS } from "../game/data";

type FxMode = "title" | "gold" | "void" | "guard" | "petals";

/** 画像をキャンバスに描き、座標を合わせて演出を重ねる */
function Scene({ src, mode, zoomKey }: { src: string; mode: FxMode; zoomKey?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const img = new Image();
    img.src = src;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = (now - start) / 1000;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.floor(window.innerWidth * dpr), H = Math.floor(window.innerHeight * dpr);
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#07040f";
      ctx.fillRect(0, 0, W, H);
      if (!img.complete || !img.width) return;
      const zoom = mode === "title" ? 1.04 + Math.sin(t * 0.12) * 0.035 : 1.02 + Math.min(0.1, t * 0.008);
      const cover = Math.max(W / img.width, H / img.height) * zoom;
      const dw = img.width * cover, dh = img.height * cover;
      const focusX = W < H ? (mode === "title" ? 0.42 : 0.5) : 0.5;
      const ox = (W - dw) * focusX + Math.sin(t * 0.09) * 6 * dpr, oy = (H - dh) * (mode === "title" ? 0.25 : 0.4);
      ctx.drawImage(img, ox, oy, dw, dh);
      const u = cover; // 画像1pxの大きさ
      const at = (nx: number, ny: number) => [ox + nx * dw, oy + ny * dh] as const;
      const glow = (nx: number, ny: number, r: number, rgb: string, a: number) => {
        const [x, y] = at(nx, ny);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * u);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r * u, y - r * u, r * u * 2, r * u * 2);
      };
      const px = Math.max(1, Math.round(u));
      ctx.globalCompositeOperation = "lighter";
      if (mode === "title") {
        glow(0.835, 0.11, 70, "190,60,255", 0.18 + 0.16 * Math.sin(t * 2.1));
        glow(0.5, 0.2, 130, "255,220,120", 0.1 + 0.05 * Math.sin(t * 1.3));
        glow(0.222, 0.72, 26, "255,180,60", 0.3 + 0.08 * Math.sin(t * 9) + 0.06 * Math.sin(t * 23));
        for (let i = 0; i < 40; i++) {
          const h = hash2(i, 1, 200);
          const ph = (t * (0.12 + h * 0.18) + h) % 1;
          const [x, y] = at(0.3 + hash2(i, 2, 200) * 0.42, 0.22 + hash2(i, 3, 200) * 0.12 + ph * 0.18);
          ctx.fillStyle = `rgba(${i % 3 ? "255,240,160" : "150,255,240"},${Math.sin(ph * Math.PI) * 0.8})`;
          ctx.fillRect(x, y, px, px * (3 + h * 6));
        }
        // 滝のきらめき
        for (const [nx, y0, y1] of [[0.61, 0.6, 0.86], [0.4, 0.72, 0.84], [0.44, 0.56, 0.69], [0.7, 0.55, 0.66], [0.85, 0.55, 0.64]]) {
          for (let i = 0; i < 6; i++) {
            const ph = (t * 0.7 + i / 6 + nx) % 1;
            const [x, y] = at(nx + (hash2(i, 5, 201) - 0.5) * 0.008, y0 + (y1 - y0) * ph);
            ctx.fillStyle = `rgba(220,240,255,${0.6 * (1 - ph)})`;
            ctx.fillRect(x, y, px, px * 3);
          }
        }
        for (let i = 0; i < 26; i++) {
          const [x, y] = at(hash2(i, 6, 202), hash2(i, 7, 202) * 0.4);
          const tw = Math.sin(t * 2.5 + i * 2.7);
          if (tw > 0.75) {
            ctx.fillStyle = "rgba(255,255,255,0.9)";
            ctx.fillRect(x - px, y, px * 3, px);
            ctx.fillRect(x, y - px, px, px * 3);
          }
        }
      }
      if (mode === "gold") {
        glow(0.5, 0.15, 160, "255,230,140", 0.14 + 0.05 * Math.sin(t));
      }
      if (mode === "void") {
        glow(0.503, 0.26, 70, "255,40,90", 0.25 + 0.2 * Math.sin(t * 3));
        for (let i = 0; i < 12; i++) {
          const ph = (t * 0.45 + hash2(i, 1, 203)) % 1;
          const [x, y] = at(hash2(i, 2, 203) + 0.1 - ph * 0.1, hash2(i, 3, 203) * 0.3 + ph * 0.4);
          ctx.fillStyle = `rgba(255,140,80,${1 - ph})`;
          for (let k = 0; k < 6; k++) ctx.fillRect(x + k * px * 1.2, y - k * px * 2, px * 2, px * 2);
        }
      }
      if (mode === "guard") {
        glow(0.16, 0.34, 50, "90,255,120", 0.22 + 0.12 * Math.sin(t * 2));
        glow(0.5, 0.31, 60, "255,160,40", 0.22 + 0.12 * Math.sin(t * 2.3 + 1));
        glow(0.845, 0.37, 50, "90,190,255", 0.22 + 0.12 * Math.sin(t * 1.8 + 2));
      }
      // 漂う光の粒
      const n = mode === "petals" ? 90 : 60;
      for (let i = 0; i < n; i++) {
        const h = hash2(i, 9, 204);
        const sp = 0.02 + h * 0.05;
        let x = ((hash2(i, 10, 204) + t * sp * (mode === "petals" ? -1.6 : 0.3) + Math.sin(t + i) * 0.008) % 1) * W;
        if (x < 0) x += W;
        const dir = mode === "petals" ? 1 : -1;
        let y = ((hash2(i, 11, 204) + t * sp * dir) % 1) * H;
        if (y < 0) y += H;
        const s = Math.max(1, Math.round((h > 0.85 ? 3 : 1.6) * dpr));
        const col = mode === "void" ? "255,90,150" : mode === "petals" ? "255,170,210" : mode === "guard" ? "180,230,255" : "255,230,150";
        ctx.fillStyle = `rgba(${col},${0.35 + 0.45 * Math.abs(Math.sin(t * 2 + i))})`;
        if (mode === "petals") {
          ctx.globalCompositeOperation = "source-over";
          const f = Math.sin(t * 4 + i);
          ctx.fillRect(x, y, f > 0 ? s * 3 : s, f > 0 ? s : s * 3);
          ctx.globalCompositeOperation = "lighter";
        } else ctx.fillRect(x, y, s, s);
      }
      // 流れ星
      if (mode === "title" || mode === "guard") {
        const k = (t % 4.3) / 0.9;
        if (k < 1) {
          const seed = Math.floor(t / 4.3);
          const sx = hash2(seed, 1, 205) * W * 0.8 + W * 0.2, sy = hash2(seed, 2, 205) * H * 0.25;
          for (let i = 0; i < 26; i++) {
            ctx.fillStyle = `rgba(255,255,255,${(1 - i / 26) * (1 - k)})`;
            ctx.fillRect(sx - k * W * 0.2 + i * 5 * dpr, sy + k * H * 0.12 - i * 3 * dpr, 2 * dpr, 2 * dpr);
          }
        }
      }
      ctx.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [src, mode, zoomKey]);
  return <canvas ref={ref} className="pixelated absolute inset-0 h-full w-full" />;
}

// ====================== タイトル ======================
export function TitleScreen({ game }: { game: Game }) {
  const [phase, setPhase] = useState<"press" | "menu" | "help" | "confirm">("press");
  const [sel, setSel] = useState(0);
  const saved = hasSave();
  const items = saved ? ["つづきから", "はじめから", "操作方法"] : ["はじめから", "操作方法"];

  const startAudio = useCallback(() => {
    audio.init();
    audio.play("title");
  }, []);

  const choose = useCallback(
    (label: string) => {
      audio.sfx("confirm");
      if (label === "操作方法") setPhase("help");
      else if (label === "つづきから") {
        ui.set({ loading: true });
        setTimeout(() => {
          game.continueGame();
          ui.set({ loading: false });
        }, 60);
      } else if (label === "はじめから") {
        if (saved) {
          setPhase("confirm");
          setSel(1);
        } else ui.set({ screen: "prologue" });
      }
    },
    [game, saved]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === "press") {
        startAudio();
        setPhase("menu");
        audio.sfx("confirm");
        return;
      }
      if (phase === "help") {
        if (["Escape", "Enter", "Space", "KeyJ", "KeyZ"].includes(e.code)) setPhase("menu");
        return;
      }
      const n = phase === "confirm" ? 2 : items.length;
      if (["ArrowUp", "KeyW", "ArrowLeft"].includes(e.code)) {
        setSel((s) => (s + n - 1) % n);
        audio.sfx("select");
      }
      if (["ArrowDown", "KeyS", "ArrowRight"].includes(e.code)) {
        setSel((s) => (s + 1) % n);
        audio.sfx("select");
      }
      if (["Enter", "Space", "KeyJ", "KeyZ", "KeyE"].includes(e.code)) {
        e.preventDefault();
        if (phase === "confirm") {
          if (sel === 0) ui.set({ screen: "prologue" });
          else setPhase("menu");
        } else choose(items[sel]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, sel, items, choose, startAudio]);

  return (
    <div
      className="absolute inset-0 cursor-pointer"
      onClick={() => {
        if (phase === "press") {
          startAudio();
          setPhase("menu");
          audio.sfx("confirm");
        }
      }}
    >
      <Scene src={titleImg} mode="title" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#05020e] via-[#05020ecc] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center px-4 pb-[max(2vh,12px)] text-center">
        <p className="title-fade text-[clamp(11px,1.4vw,16px)] tracking-[0.6em] text-[#9fe8ff] drop-shadow-[0_0_8px_#2a7aff]">天空大陸アルカディア叙事詩</p>
        <h1 className="title-logo font-title text-[clamp(34px,7.4vw,96px)] leading-none font-black tracking-[0.08em]">ASTRA REQUIEM</h1>
        <div className="title-fade mt-1 flex items-center gap-3">
          <span className="h-px w-[12vw] bg-gradient-to-r from-transparent to-[#f4d27a]" />
          <h2 className="text-[clamp(16px,2.6vw,32px)] tracking-[0.45em] text-[#fff1c8] drop-shadow-[0_2px_0_#3a1a5a]">星喰みの世界樹</h2>
          <span className="h-px w-[12vw] bg-gradient-to-l from-transparent to-[#f4d27a]" />
        </div>
        <div className="mt-[2.5vh] flex min-h-[128px] flex-col items-center justify-center gap-1.5">
          {phase === "press" && <p className="blink text-[clamp(14px,1.8vw,20px)] tracking-[0.3em] text-white">クリック または キーを押して始める</p>}
          {phase === "menu" &&
            items.map((label, i) => (
              <button
                key={label}
                onMouseEnter={() => setSel(i)}
                onClick={(e) => {
                  e.stopPropagation();
                  choose(label);
                }}
                className={`menu-item relative w-64 cursor-pointer py-1.5 text-lg tracking-[0.3em] transition-all ${i === sel ? "scale-110 text-[#fff6c0] [text-shadow:0_0_12px_#ffc84a]" : "text-[#b8b0e0]"}`}
              >
                {i === sel && <span className="absolute left-3 text-[#ffd860]">◆</span>}
                {label}
                {i === sel && <span className="absolute right-3 text-[#ffd860]">◆</span>}
              </button>
            ))}
          {phase === "confirm" && (
            <div className="px-panel px-6 py-4" onClick={(e) => e.stopPropagation()}>
              <p className="mb-3 text-sm text-[#ffd0d0]">保存データがあります。最初から始めると上書きされます。</p>
              <div className="flex justify-center gap-4">
                {["始める", "戻る"].map((l, i) => (
                  <button key={l} onMouseEnter={() => setSel(i)} onClick={() => (i === 0 ? ui.set({ screen: "prologue" }) : setPhase("menu"))} className={`cursor-pointer border px-5 py-1 ${sel === i ? "border-[#ffd860] bg-[#ffd86022] text-[#fff6c0]" : "border-[#5a4a8a] text-[#b8b0e0]"}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {phase === "help" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4" onClick={() => setPhase("menu")}>
          <div className="px-panel max-h-full w-full max-w-xl overflow-auto p-5 text-sm text-[#e8e0ff]" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-3 text-center text-lg tracking-[0.4em] text-[#ffd860]">操作方法</h3>
            <ControlsTable />
            <p className="mt-3 text-xs leading-relaxed text-[#a8a0d0]">祠で回復と記録。宝箱や石碑を探索しよう。敵の頭上の「！」と地面の赤い予兆に注意！</p>
            <button onClick={() => setPhase("menu")} className="mt-4 w-full cursor-pointer border border-[#e8c46a] py-1.5 text-[#fff1c8] hover:bg-[#e8c46a22]">
              閉じる
            </button>
          </div>
        </div>
      )}
      <p className="pointer-events-none absolute top-2 right-3 text-[10px] text-white/50">♪ 音が出ます</p>
    </div>
  );
}

export function ControlsTable() {
  const rows: [string, string][] = [
    ["移動", "WASD / 矢印キー"],
    ["剣で攻撃（3段）", "J / Z / 左クリック"],
    ["回避ステップ（無敵）", "K / X / Shift"],
    ["スキル", "U I O L（または 1〜4）"],
    ["奥義・星辰解放", "R / 5"],
    ["薬草の雫", "Q"],
    ["話す・調べる・会話送り", "E / Enter / Space"],
    ["メニュー / 地図", "Esc・Tab / M"],
    ["ゲームパッド・タッチ", "対応"],
  ];
  return (
    <table className="w-full">
      <tbody>
        {rows.map(([a, b]) => (
          <tr key={a} className="border-b border-[#4a3a7a66]">
            <td className="py-1 pr-3 text-[#b8c8ff]">{a}</td>
            <td className="py-1 text-right text-[#fff1c8]">{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ====================== プロローグ ======================
const SLIDES: { src: string; mode: FxMode; text: string }[] = [
  { src: p1, mode: "gold", text: "遥か昔――天を支える神樹エルディアのもと、浮遊大陸アルカディアは黄金の時代を謳歌していた。\n神樹の放つ「星灯（ほしび）」が大地を浮かべ、人々に命を与えていた。" },
  { src: p2, mode: "void", text: "だがある夜、空が割れた。\n虚空より現れた「星喰み」ノクス。星々の光を喰らうその眼は、神樹さえも呑み込もうとした。" },
  { src: p3, mode: "guard", text: "三柱の守護獣は神樹の光を三つの「星核」に分かち、己の身に封じて星喰みを眠らせた。\nしかし千年の時を経て、守護獣たちは虚無に蝕まれ、狂いはじめる。" },
  { src: titleImg, mode: "title", text: "そして今、封印は崩れ、割れた空から再び「眼」が開く。\n最後の灯守りの末裔、アルトの旅が始まる――。" },
];

function useTypewriter(text: string, speed = 38) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const id = setInterval(() => setN((v) => Math.min(text.length, v + 1)), speed);
    return () => clearInterval(id);
  }, [text, speed]);
  return { shown: text.slice(0, n), done: n >= text.length, finish: () => setN(text.length) };
}

export function Prologue({ game }: { game: Game }) {
  const [i, setI] = useState(0);
  const [out, setOut] = useState(false);
  const slide = SLIDES[i];
  const tw = useTypewriter(slide.text, 45);

  useEffect(() => {
    audio.init();
    audio.play("title");
    const id = setTimeout(() => game.ensureAssets(), 900);
    return () => clearTimeout(id);
  }, [game]);

  const finish = useCallback(() => {
    setOut(true);
    ui.set({ loading: true });
    setTimeout(() => {
      game.newGame();
      ui.set({ loading: false });
    }, 120);
  }, [game]);

  const next = useCallback(() => {
    if (out) return;
    if (!tw.done) return tw.finish();
    audio.sfx("select");
    if (i < SLIDES.length - 1) setI(i + 1);
    else finish();
  }, [tw, i, finish, out]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") finish();
      else if (["Enter", "Space", "KeyJ", "KeyZ", "KeyE"].includes(e.code) && !e.repeat) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, finish]);

  return (
    <div className="absolute inset-0 cursor-pointer bg-[#07040f]" onClick={next}>
      <div key={i} className="scene-fade absolute inset-0">
        <Scene src={slide.src} mode={slide.mode} zoomKey={i} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[10vh] bg-black" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black via-black/80 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex justify-center px-5 pb-[6vh]">
        <p className="min-h-[5.5em] max-w-3xl text-center text-[clamp(14px,2vw,21px)] leading-[1.9] tracking-wider whitespace-pre-line text-[#f4efff] [text-shadow:0_2px_0_#000,0_0_12px_#2a1a6a]">
          {tw.shown}
          {tw.done && <span className="blink ml-1 text-[#ffd860]">▼</span>}
        </p>
      </div>
      <div className="absolute top-[2.5vh] left-4 flex gap-1.5">
        {SLIDES.map((_, k) => (
          <span key={k} className={`h-2 w-2 rotate-45 ${k <= i ? "bg-[#ffd860]" : "bg-[#3a2a5a]"}`} />
        ))}
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
        className="absolute top-[1.8vh] right-4 cursor-pointer border border-[#8a7ac0] px-3 py-0.5 text-sm text-[#d8d0ff] hover:bg-white/10"
      >
        スキップ ▶▶
      </button>
    </div>
  );
}

// ====================== エンディング ======================
const EPILOGUE = [
  "アルトの灯を受け取った星喰みは、静かに眼を閉じ――やがて、夜空でいちばん優しい星へと還っていった。",
  "割れた空は縫い合わされ、千年ぶりに神樹エルディアが花を咲かせる。",
  "灯は、分けるためにある。\nその言葉は、アルカディアの新しい伝説となった。",
];

export function Ending({ game }: { game: Game }) {
  const [i, setI] = useState(0);
  const credits = i >= EPILOGUE.length;
  const tw = useTypewriter(EPILOGUE[Math.min(i, EPILOGUE.length - 1)], 60);
  const next = () => {
    if (credits) return;
    if (!tw.done) return tw.finish();
    setI(i + 1);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["Enter", "Space", "KeyJ", "KeyZ", "KeyE"].includes(e.code) && !e.repeat) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const p = game.player;
  const mins = Math.floor(game.playTime / 60);
  return (
    <div className="absolute inset-0 cursor-pointer" onClick={next}>
      <div className="scene-fade-slow absolute inset-0">
        <Scene src={endingImg} mode="petals" />
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#1a0a2a] via-[#1a0a2aaa] to-transparent" />
      {!credits && (
        <div className="absolute inset-x-0 bottom-0 flex justify-center px-5 pb-[7vh]">
          <p className="min-h-[4em] max-w-3xl text-center text-[clamp(15px,2.1vw,22px)] leading-[1.9] whitespace-pre-line text-white [text-shadow:0_2px_0_#3a0a3a,0_0_12px_#ff8ac0]">{tw.shown}</p>
        </div>
      )}
      {credits && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#12081e88] p-4 text-center">
          <h2 className="title-logo font-title text-[clamp(30px,6vw,72px)] font-black">THE END</h2>
          <p className="mt-2 text-[clamp(14px,2vw,22px)] tracking-[0.4em] text-[#fff1c8]">ASTRA REQUIEM ― 星喰みの世界樹 ―</p>
          <div className="px-panel mt-6 grid grid-cols-3 gap-6 px-8 py-4 text-sm text-[#e8e0ff]">
            <div>
              <div className="text-[#a8a0d0]">到達レベル</div>
              <div className="text-2xl text-[#ffe080]">{p.level}</div>
            </div>
            <div>
              <div className="text-[#a8a0d0]">プレイ時間</div>
              <div className="text-2xl text-[#ffe080]">{mins}分</div>
            </div>
            <div>
              <div className="text-[#a8a0d0]">伝承</div>
              <div className="text-2xl text-[#ffe080]">{game.flags.lores.length}/7</div>
            </div>
          </div>
          <p className="mt-4 text-xs text-[#d8c8ff]">遊んでくれてありがとう！</p>
          <div className="mt-5 flex gap-4">
            <button
              onClick={(e) => {
                e.stopPropagation();
                audio.play(REGIONS.tree.music);
                ui.set({ screen: "play" });
              }}
              className="px-panel cursor-pointer px-5 py-2 text-[#fff1c8] hover:brightness-125"
            >
              冒険を続ける
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                audio.play("title");
                ui.set({ screen: "title" });
              }}
              className="px-panel cursor-pointer px-5 py-2 text-[#d8d0ff] hover:brightness-125"
            >
              タイトルへ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
