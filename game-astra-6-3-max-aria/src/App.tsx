import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { loadArt, specks, titleArt } from './art'
import { Adventure, titleItems } from './game'
import { Icon, Wing } from './Icons'
import { drawWorld } from './scene'
import { Panel, PlayUI, Prompts } from './PlayUI'
import { useInput } from './controls'

function Stage({ game: g }: { game: Adventure }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d', { alpha: false })!
    let request = 0
    let last = performance.now()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const paint = (now: number) => {
      const dt = Math.min(.065, (now - last) / 1000)
      last = now
      g.tick(dt)
      const title = g.screen !== 'field'
      const aspect = canvas.clientWidth / Math.max(canvas.clientHeight, 1)
      const portrait = aspect < 1
      const w = title ? portrait ? Math.round(600 * aspect) : 704 : Math.max(336, Math.min(864, Math.round(336 * aspect)))
      const h = title ? portrait ? 600 : 396 : portrait ? Math.round(336 / Math.max(aspect, .3)) : 336
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        ctx.imageSmoothingEnabled = false
      }
      g.width = w
      g.height = h
      if (title) {
        const t = reduced.matches ? .12 : g.time
        titleArt(ctx, t)
        specks(ctx, t, w, h, '#ffdf7b', portrait ? 60 : 83)
      } else drawWorld(ctx, g)
      request = requestAnimationFrame(paint)
    }
    request = requestAnimationFrame(paint)
    const timer = window.setTimeout(loadArt, 250)
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(request)
    }
  }, [g])
  return <canvas
    ref={ref} className={`stage ${g.screen === 'field' ? 'play-stage' : 'opening-stage'}`} aria-hidden="true"
    onClick={e => {
      if (g.speech) return g.advance()
      const rect = e.currentTarget.getBoundingClientRect()
      g.point((e.clientX - rect.left) / rect.width)
    }}
  />
}

function Title({ game: g }: { game: Adventure }) {
  const complete = g.screen === 'ending'
  const entries = complete ? ['タイトルへ'] : titleItems
  const current = g.history[0]?.cursor ?? g.cursor
  return <div className="title-screen absolute inset-0 pointer-events-none" inert={!!g.panel}>
    <div className="title-shade absolute inset-0" />
    <div className={`title-group flex flex-col items-center ${complete ? 'ending' : ''}`}>
      <h1 className="wordmark relative w-full">
        <img src={`${import.meta.env.BASE_URL}art/aria.webp`} alt="蒼穹のアリア ARIA OF THE SKIES" width="1220" height="586" draggable="false" />
        <span className="jewel" />
      </h1>
      {complete && <div className="epilogue text-center">
        <p>{g.ending === 0 ? '鐘の音が届く場所' : 'ふたりの朝'}</p>
        <div>FIN</div>
      </div>}
      <nav className="title-nav flex flex-col items-stretch pointer-events-auto" aria-label="タイトルメニュー">
        {entries.map((entry, i) => <button
          key={entry}
          className={`title-entry flex items-center justify-center relative ${current === i ? 'chosen' : ''}`}
          disabled={i === 1 && !g.save}
          onPointerMove={() => g.select(i)} onFocus={() => g.select(i)}
          onClick={() => g.accept(i)}
        >
          <span className="select-glow" aria-hidden="true" />
          <Wing /><span className="entry-label relative">{entry}</span><Wing />
        </button>)}
      </nav>
    </div>
    <footer className="title-footer flex items-center justify-between">
      <Prompts />
      <span className="version" role="status">{g.notice || 'Ver. 1.0.0'}</span>
    </footer>
  </div>
}

export default function App() {
  const [g] = useState(() => new Adventure())
  useSyncExternalStore(g.subscribe, g.snapshot)
  const { full, toggleFull } = useInput(g)
  const sound = g.sound.playing
  const audioText = sound ? '音声をオフ' : '音声をオン'
  const fullText = full ? '全画面表示を解除' : '全画面表示'
  const play = g.screen === 'field'
  return <main className={`game isolate relative w-full overflow-hidden select-none ${play ? 'playing' : 'opening'} ${full ? 'fullscreen' : ''}`}>
    <Stage game={g} />
    {play ? <PlayUI game={g} /> : <Title game={g} />}
    {!g.speech && !g.battle && !g.paused && <div className="tools absolute flex">
      <button data-sound className="tool" title={`${audioText} (M)`} aria-label={audioText} onClick={() => g.toggleSound()}>
        <Icon name={sound ? 'sound' : 'mute'} />
      </button>
      <button className="tool fullscreen-btn" title={`${fullText} (F)`} aria-label={fullText} onClick={toggleFull}>
        <Icon name={full ? 'shrink' : 'expand'} />
      </button>
      {play && <button className="tool" title="メニュー (Esc)" aria-label="メニュー" onClick={() => g.pause()}><Icon name="menu" /></button>}
    </div>}
    {(g.paused || !!g.battle?.result) && <Panel game={g} />}
    {g.transition && <div className={`curtain ${g.transition.kind} absolute inset-0`} />}
  </main>
}