import { useEffect, useRef, useState } from "react";
import { startGame } from "./game/game";
import { input } from "./game/input";
import { initAudio } from "./game/audio";

const GW = 480, GH = 270;

function Pad({ act, label, className }: { act: string; label: string; className: string }) {
  const down = (e: React.PointerEvent) => { e.preventDefault(); initAudio(); input.press(act); };
  const up = (e: React.PointerEvent) => { e.preventDefault(); input.release(act); };
  return (
    <button
      aria-label={act}
      onPointerDown={down} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      className={`absolute flex items-center justify-center rounded-full border-2 border-[#f6e8b8]/60 bg-[#11133c]/55 text-[#f6e8b8] font-bold active:bg-[#f6e8b8]/40 active:scale-95 touch-none select-none ${className}`}
      style={{ fontFamily: "DotGothic16, monospace" }}
    >
      {label}
    </button>
  );
}

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(2);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    return startGame(ref.current);
  }, []);

  useEffect(() => {
    const fit = () => {
      const s = Math.min(window.innerWidth / GW, window.innerHeight / GH);
      const dpr = window.devicePixelRatio || 1;
      const si = Math.floor(s * dpr) / dpr;
      setScale(si >= 1 && si / s > 0.82 ? si : s);
    };
    fit();
    setTouch(window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-[#020108] select-none touch-none">
      <canvas
        ref={ref}
        width={GW}
        height={GH}
        onPointerDown={() => { initAudio(); if (touch) return; input.press("ok"); }}
        onPointerUp={() => input.release("ok")}
        style={{ width: GW * scale, height: GH * scale, imageRendering: "pixelated", boxShadow: "0 0 80px rgba(60,70,200,0.25)" }}
      />
      {touch && (
        <>
          <Pad act="left" label="◀" className="left-4 bottom-10 h-14 w-14 text-xl" />
          <Pad act="right" label="▶" className="left-36 bottom-10 h-14 w-14 text-xl" />
          <Pad act="up" label="▲" className="left-20 bottom-24 h-14 w-14 text-xl" />
          <Pad act="down" label="▼" className="left-20 -bottom-1 h-14 w-14 text-xl" />
          <Pad act="ok" label="Z" className="right-4 bottom-16 h-16 w-16 text-2xl" />
          <Pad act="cancel" label="X" className="right-24 bottom-6 h-14 w-14 text-xl" />
        </>
      )}
    </div>
  );
}
