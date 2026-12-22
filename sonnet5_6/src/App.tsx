import { useEffect, useRef, useState } from "react";
import { Game } from "./game/game";
import { useUI, ui } from "./game/io";
import { TitleScreen, Prologue, Ending } from "./components/Cinematics";
import { Hud } from "./components/Hud";
import { Dialogue, Menu, GameOver, TouchControls } from "./components/Panels";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const screen = useUI("screen");
  const loading = useUI("loading");
  const fade = useUI("fade");

  useEffect(() => {
    const g = new Game(canvasRef.current!);
    setGame(g);
    if (import.meta.env.DEV || location.search.includes("debug")) Object.assign(window, { __game: g, __ui: ui });
    return () => g.destroy();
  }, []);

  return (
    <div className="font-pixel fixed inset-0 overflow-hidden bg-[#07040f] text-white select-none">
      <canvas ref={canvasRef} className="pixelated absolute top-0 left-0 block" />
      {screen === "play" && game && game.art && (
        <>
          <Hud game={game} />
          <TouchControls game={game} />
          <Dialogue game={game} />
          <Menu game={game} />
          <GameOver game={game} />
        </>
      )}
      {screen === "title" && game && <TitleScreen game={game} />}
      {screen === "prologue" && game && <Prologue game={game} />}
      {screen === "ending" && game && <Ending game={game} />}
      <div className={`pointer-events-none absolute inset-0 z-40 bg-black transition-opacity duration-700 ${fade ? "opacity-100" : "opacity-0"}`} />
      {loading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#07040f]">
          <div className="loading-gem h-6 w-6 rotate-45 bg-[#ffd860]" />
          <p className="mt-6 text-sm tracking-[0.5em] text-[#d8d0ff]">世界を紡いでいます…</p>
        </div>
      )}
    </div>
  );
}
