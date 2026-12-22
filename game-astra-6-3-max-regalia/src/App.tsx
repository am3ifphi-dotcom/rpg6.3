import { useEffect, useReducer, useRef, useState } from 'react';
import { bindControls } from './game/controls';
import { Game } from './game/game';
import { loadArt } from './game/paint';
import { WorldRenderer } from './game/renderer';
import { Hud } from './ui/Hud';
import { Icon, Paints } from './ui/Ornaments';
import { Panels } from './ui/Panels';

export default function App() {
  const [game] = useState(() => new Game());
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const canvas = useRef<HTMLCanvasElement>(null);
  const stick = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let dead = false;
    let frame = 0;
    let observer: ResizeObserver | undefined;
    let unbind: (() => void) | undefined;
    const surface = canvas.current!;
    loadArt()
      .then((art) => {
        if (dead) return;
        const renderer = new WorldRenderer(surface, art);
        game.refresh = refresh;
        unbind = bindControls(surface, stick.current!, game, renderer);
        observer = new ResizeObserver(() => renderer.resize());
        observer.observe(surface);
        let last = performance.now();
        function loop(now: number) {
          const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
          last = now;
          if (!document.hidden) {
            game.tick(dt);
            renderer.draw(game, dt);
          }
          frame = requestAnimationFrame(loop);
        }
        loop(last);
        setStatus('ready');
      })
      .catch(() => {
        if (!dead) setStatus('failed');
      });
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      unbind?.();
      game.sound.dispose();
    };
  }, [game]);

  return (
    <main className="game relative isolate h-dvh w-screen overflow-hidden select-none" aria-label="星環のレガリア">
      <Paints />
      <canvas
        ref={canvas}
        className="world pixel absolute inset-0 size-full"
        aria-label="ゲーム画面。クリック、タップ、方向キー、WASDで移動。Eで話す・調べる。"
      />
      <div className="scene-shade absolute inset-0 pointer-events-none" />
      <div className="stick absolute pointer-events-none" ref={stick}>
        <i />
      </div>
      {status === 'ready' ? (
        <>
          <Hud game={game} />
          <Panels game={game} />
        </>
      ) : (
        <div className="loading absolute inset-0 flex flex-col gap-6 items-center justify-center">
          <Icon name="crystal" />
          {status === 'loading' ? (
            <h1>星環のレガリア</h1>
          ) : (
            <button onClick={() => location.reload()}>もう一度読み込む</button>
          )}
        </div>
      )}
    </main>
  );
}
