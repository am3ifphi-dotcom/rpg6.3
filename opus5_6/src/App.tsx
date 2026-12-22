import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Game } from './game/game';
import { inp, type Act } from './game/input';
import { audio } from './game/audio';
import { set, ui as uiRaw, useUI, type UI } from './game/store';
import { AREAS, asset, ITEMS } from './game/world';
import { cn } from './utils/cn';

let game: Game | null = null;
const px = (n: number) => `calc(var(--px) * ${n})`;
const face = (i: number, s: number, x = 0, y = 0, z = 1): CSSProperties => ({ width: px(s), height: px(s), backgroundImage: `url(${asset('portraits')})`, backgroundSize: `${px(384 * z)} ${px(256 * z)}`, backgroundPosition: `${px(-((i % 3) * 128 + x) * z)} ${px(-(((i / 3) | 0) * 128 + y) * z)}`, imageRendering: 'pixelated' });

export default function App() {
  const cv = useRef<HTMLCanvasElement>(null); const u = useUI();
  useEffect(() => {
    if (game || !cv.current) return; document.getElementById('boot')?.remove();
    try { game = new Game(cv.current); (window as unknown as { game: Game; ui: UI }).game = game; (window as unknown as { ui: UI }).ui = uiRaw; inp.onAny = () => audio.init(); if (window.matchMedia('(pointer: coarse)').matches) set({ touch: true }); game.init().catch(e => { console.error(e); set({ err: String(e?.message || e) }); }); } catch (e) { console.error(e); set({ err: 'この作品には WebGL2 が必要です。別のブラウザでお試しください。' }); }
  }, []);
  return (
    <main className="fixed inset-0 overflow-hidden bg-black font-dot text-[#f3ead2] select-none" onContextMenu={e => e.preventDefault()}>
      <canvas ref={cv} className="absolute inset-0 h-full w-full touch-none outline-none" style={{ imageRendering: 'pixelated' }} aria-label="星葬記 ゲーム画面" />
      {u.err ? <Center><p className="t16 text-center">{u.err}</p></Center> : <>
        {u.scene === 'load' && <Loading u={u} />}
        {u.scene === 'title' && <Title u={u} />}
        {u.scene === 'intro' && <Intro u={u} />}
        {u.scene === 'game' && <>
          <div className={cn('pointer-events-none absolute inset-x-0 top-0 bg-black transition-all duration-700')} style={{ height: u.bars ? '9%' : 0 }} /><div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black transition-all duration-700" style={{ height: u.bars ? '9%' : 0 }} />
          {u.hud && <Hud u={u} />}{u.boss && !u.bars && <BossBar u={u} />}{u.area && <AreaCard key={u.area.k} u={u} />}{u.bossCard && <BossCard key={u.bossCard.k} u={u} />}{u.lvup > 0 && u.hud && <LvUp key={u.lvup} u={u} />}{u.toast && <Toast key={u.toast.k} u={u} />}
          {u.prompt && !u.dialog && !u.menu && !u.bars && <Prompt u={u} />}{u.dialog && <Dialogue u={u} />}{u.menu && <Menu u={u} />}{u.touch && !u.menu && <Touch u={u} />}
        </>}
        {u.scene === 'over' && <Over />}
        {u.scene === 'end' && <Ending u={u} />}
      </>}
    </main>
  );
}
const Center = ({ children }: { children: ReactNode }) => <div className="absolute inset-0 flex flex-col items-center justify-center p-8">{children}</div>;

function Loading({ u }: { u: UI }) {
  return <Center><div className="flex flex-col items-center" style={{ gap: px(10) }}><p className="t16 tracking-[.4em]">星葬記</p><div className="bg-[#1b1433]" style={{ width: px(150), height: px(3) }}><div className="h-full bg-[#f2c25a] transition-all duration-300" style={{ width: `${u.load * 100}%` }} /></div><p className="t8 text-[#a99bd0]">{u.loadMsg}</p></div></Center>;
}

function Title({ u }: { u: UI }) {
  const [on, setOn] = useState(false); const [sel, setSel] = useState(u.save ? 1 : 0); const [go, setGo] = useState(false); const items = ['はじめから', ...(u.save ? ['つづきから'] : [])];
  const start = (i: number) => { if (go) return; setGo(true); audio.init(); if (i === 1) void game?.cont(); else void game?.newGame(); };
  const st = useRef({ on, sel, start }); st.current = { on, sel, start };
  useEffect(() => { const k = (e: KeyboardEvent) => { const s = st.current; if (!s.on) { setOn(true); audio.init(); audio.play('ok'); return; } if (['ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) { setSel(v => (v + 1) % items.length); audio.play('move'); } if (['Enter', 'KeyZ', 'Space', 'KeyJ', 'KeyE'].includes(e.code)) s.start(s.sel); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [items.length]);
  return (
    <div className="absolute inset-0" onPointerDown={() => { if (!on) { setOn(true); audio.init(); setTimeout(() => audio.play('ok'), 60); } }}>
      <div className={cn('title-col absolute flex flex-col transition-opacity duration-700', go && 'opacity-0')}>
        <p className="t8 anim-in tracking-[.42em] text-[#d9c28c]" style={{ animationDelay: '1.4s' }}>THE LAST UNDERTAKER OF STARS</p>
        <p className="t16 anim-in tracking-[.3em] text-[#efe6ff]" style={{ animationDelay: '2s', marginTop: px(4) }}>― さいごの葬星士 ―</p>
        <div style={{ marginTop: px(22), minHeight: px(52) }}>
          {on ? <ul className="flex flex-col items-start" style={{ gap: px(7) }}>{items.map((t, i) => <li key={t}><button className={cn('t16 menu-btn', sel === i ? 'text-[#ffe7a8]' : 'text-[#a79cc9]')} onPointerEnter={() => setSel(i)} onPointerDown={e => { e.stopPropagation(); setSel(i); start(i); }}><span className={cn('inline-block', sel === i ? 'blink' : 'opacity-0')} style={{ width: px(18) }}>◆</span>{t}</button></li>)}</ul>
            : <p className="t16 blink-slow text-[#ffe7a8]">{u.touch ? '画面にふれてください' : 'なにかキーを押してください'}</p>}
        </div>
      </div>
      <p className="t8 absolute text-[#8f84b5]" style={{ right: px(10), bottom: px(7) }}>音が出ます ― ヘッドホン推奨</p>
    </div>
  );
}

function Intro({ u }: { u: UI }) {
  return <div className="absolute inset-0" onPointerDown={() => inp.press('atk', true)}>
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-gradient-to-t from-black/85 to-transparent" />
    {u.caption && <p key={u.caption} className="t16 anim-cap absolute inset-x-0 whitespace-pre-line text-center leading-[1.9] tracking-[.14em]" style={{ bottom: '11%', padding: `0 ${px(14)}` }}>{u.caption}</p>}
    <button className="t8 absolute text-[#a99bd0] hover:text-white" style={{ right: px(10), top: px(8) }} onPointerDown={e => { e.stopPropagation(); game?.skipIntro(); }}>スキップ ▶▶</button>
  </div>;
}

function Bar({ v, w, h, c, bg = '#1a1030' }: { v: number; w: number; h: number; c: string; bg?: string }) {
  return <div className="relative" style={{ width: px(w), height: px(h), background: bg, boxShadow: `0 0 0 var(--px) #0b0718` }}><div className="absolute inset-y-0 left-0 bg-[#fff3cf] transition-[width] duration-700 ease-out" style={{ width: `${v * 100}%` }} /><div className="absolute inset-y-0 left-0 transition-[width] duration-150" style={{ width: `${v * 100}%`, background: c }} /><div className="absolute inset-x-0 top-0 bg-white/25" style={{ height: 'var(--px)' }} /></div>;
}

function Hud({ u }: { u: UI }) {
  const full = u.ult >= 100 && u.ultName;
  return <>
    <div className="pointer-events-none absolute flex items-start" style={{ left: px(9), top: px(9), gap: px(8) }}>
      <div className="relative"><div className="frame" style={face(0, 40, 48, 36)} /><span className="t8 absolute bg-[#0b0718] text-[#ffe7a8]" style={{ right: px(-4), bottom: px(-5), padding: `0 ${px(2)}` }}>Lv{u.lv}</span></div>
      <div className="flex flex-col" style={{ gap: px(4), paddingTop: px(1) }}>
        <div className="flex items-center" style={{ gap: px(5) }}><Bar v={u.hp / u.mhp} w={118} h={7} c="linear-gradient(#ff7a6a,#c41f3f)" /><span className="t8 shadow-t">{Math.ceil(u.hp)}<i className="not-italic text-[#a99bd0]">/{u.mhp}</i></span></div>
        <Bar v={u.mp / u.mmp} w={92} h={4} c="linear-gradient(#8fd0ff,#2f5fd8)" />
        <Bar v={u.exp / u.nexp} w={92} h={1} c="#f2c25a" />
        <div className="t8 shadow-t flex items-center text-[#ffd980]" style={{ gap: px(2), marginTop: px(1) }}>{Array.from({ length: u.mflask }, (_, i) => <span key={i} className={i < u.flask ? '' : 'text-[#4b3f70]'}>◆</span>)}<span className="text-[#a99bd0]" style={{ marginLeft: px(3) }}>雫</span></div>
      </div>
    </div>
    {u.quest && <div className="t8 shadow-t pointer-events-none absolute text-right text-[#e9dcff]" style={{ right: px(10), top: px(10) }}><span className="text-[#f2c25a]">◈ </span>{u.quest}</div>}
    {!u.touch && <div className="pointer-events-none absolute flex items-end" style={{ right: px(10), bottom: px(9), gap: px(6) }}>
      {[['F', '雫', u.flask > 0], ['C', '送り火', u.mp >= 16 && !!game?.flags.elder], ...(u.ultName ? [['V', u.ultName, !!full]] : [])].map(([k, n, ok]) => <div key={k as string} className={cn('t8 frame-s relative flex flex-col items-center justify-center overflow-hidden', k === 'V' && full && 'ult-on')} style={{ minWidth: px(34), height: px(26), padding: `0 ${px(4)}` }}>{k === 'V' && <div className="absolute inset-x-0 bottom-0 bg-[#7a4bd8]/60" style={{ height: `${u.ult}%` }} />}<b className={cn('relative font-normal', ok ? 'text-[#ffe7a8]' : 'text-[#6a5d92]')}>{k as string}</b><span className={cn('relative whitespace-nowrap', ok ? '' : 'text-[#6a5d92]')}>{n as string}</span></div>)}
    </div>}
  </>;
}
function BossBar({ u }: { u: UI }) { const b = u.boss!; return <div className="pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ bottom: px(u.touch ? 14 : 12) }}><p className="t16 shadow-t tracking-[.35em] text-[#ffeec2]">{b.name}</p><div style={{ marginTop: px(4), width: 'min(56vw, calc(var(--px) * 330))' }}><div className="relative" style={{ height: px(6), background: '#1a0f28', boxShadow: '0 0 0 var(--px) #0b0718, 0 0 0 calc(var(--px)*2) #b98a3c' }}><div className="absolute inset-y-0 left-0 bg-[#fff3cf] transition-[width] duration-1000 ease-out" style={{ width: `${b.hp * 100}%` }} /><div className="absolute inset-y-0 left-0 bg-gradient-to-b from-[#e87bff] to-[#7a1fb8] transition-[width] duration-100" style={{ width: `${b.hp * 100}%` }} /></div></div></div>; }
function AreaCard({ u }: { u: UI }) { return <div className="anim-card pointer-events-none absolute inset-x-0 flex flex-col items-center" style={{ top: '21%' }}><div className="card-line" /><h2 className="shadow-t indent-[.5em] tracking-[.5em]" style={{ fontSize: px(32), lineHeight: 1.35 }}>{u.area!.name}</h2><p className="t8 tracking-[.22em] text-[#f2c25a]">{u.area!.sub}</p><div className="card-line" /></div>; }
function BossCard({ u }: { u: UI }) { const b = u.bossCard!; return <div className="anim-boss pointer-events-none absolute inset-x-0" style={{ top: '34%' }}><div className="boss-band" /><div className="relative flex flex-col items-center" style={{ padding: `${px(12)} 0` }}><h2 className="boss-name indent-[.4em] tracking-[.4em]" style={{ fontSize: px(b.k < 0 ? 32 : 40), lineHeight: 1.3 }}>{b.name}</h2><p className="t8 tracking-[.3em] text-[#e6b7ff]">{b.sub}</p></div></div>; }
function LvUp({ u }: { u: UI }) { return <div className="anim-toast pointer-events-none absolute inset-x-0 text-center" style={{ top: '30%' }}><p className="t16 shadow-t tracking-[.3em] text-[#ffe08a]">灯が強まった ― Lv {u.lv}</p></div>; }
function Toast({ u }: { u: UI }) { return <div className="anim-toast pointer-events-none absolute inset-x-0 flex justify-center" style={{ top: u.touch ? '22%' : '70%' }}><div className="frame text-center" style={{ padding: `${px(5)} ${px(14)} ${px(6)}` }}><p className="t16 text-[#ffe7a8]">{u.toast!.t}</p>{u.toast!.s && <p className="t8 text-[#cfc3ee]" style={{ marginTop: px(3) }}>{u.toast!.s}</p>}</div></div>; }
function Prompt({ u }: { u: UI }) { return <div className="pointer-events-none absolute inset-x-0 flex justify-center" style={{ bottom: '24%' }}><p className="t16 frame-s bob" style={{ padding: `${px(3)} ${px(10)}` }}>{!u.touch && <span className="text-[#ffd980]">Z </span>}{u.prompt}</p></div>; }

function Dialogue({ u }: { u: UI }) {
  const d = u.dialog!; const opts = game?.opts;
  return <div className="absolute inset-x-0 flex justify-center" style={{ bottom: px(12), padding: `0 ${px(8)}` }} onPointerDown={() => inp.press('act', true)}>
    <div className="anim-dlg relative" style={{ width: `min(100%, ${px(520)})` }}>
      {d.por >= 0 && <div className="por absolute" style={{ ...face(d.por, 128), left: px(6), bottom: `calc(100% - ${px(6)})` }} />}
      <div className="frame relative" style={{ padding: `${px(13)} ${px(16)} ${px(12)}`, minHeight: px(74) }}>
        <div className="frame-s t16 absolute text-[#ffd980]" style={{ left: px(d.por >= 0 ? 142 : 10), top: px(-15), padding: `${px(2)} ${px(9)}` }}>{d.name}</div>
        <p className="t16 whitespace-pre-line leading-[1.55]">{d.text.slice(0, d.n)}<span className="invisible">{d.text.slice(d.n)}</span></p>
        {opts && d.done && <ul style={{ marginTop: px(8) }}>{opts.map((o, i) => <li key={o}><button className={cn('t16 text-left', u.sel === i ? 'text-[#ffe7a8]' : 'text-[#9a8fc0]')} onPointerDown={e => { e.stopPropagation(); if (game) { game.sel = i; set({ sel: i }); inp.press('act', true); } }}><span className={u.sel === i ? '' : 'opacity-0'}>◆ </span>{o}</button></li>)}</ul>}
        {d.done && !opts && <span className="bob absolute text-[#ffd980]" style={{ right: px(9), bottom: px(5), fontSize: px(8) }}>▼</span>}
      </div>
    </div>
  </div>;
}

function Menu({ u }: { u: UI }) {
  const T = ['葬星士', '地図', '操作と音']; const A = AREAS[u.areaId]; const m = Math.floor(u.time / 60);
  return <div className="absolute inset-0 flex items-center justify-center bg-[#07041499]" style={{ padding: px(10) }}>
    <section className="frame anim-dlg flex max-h-full flex-col overflow-hidden" style={{ width: `min(100%, ${px(500)})`, height: `min(100%, ${px(292)})` }}>
      <nav className="flex border-b border-[#4d3c7a]" style={{ padding: `${px(8)} ${px(12)} ${px(5)}`, gap: px(16) }}>{T.map((t, i) => <button key={t} className={cn('t16', u.tab === i ? 'text-[#ffe7a8]' : 'text-[#7d70a8]')} onPointerDown={() => set({ tab: i })}>{u.tab === i ? '◆' : '◇'} {t}</button>)}<button className="t16 ml-auto text-[#7d70a8]" onPointerDown={() => set({ menu: false })}>✕</button></nav>
      <div className="min-h-0 flex-1 overflow-auto" style={{ padding: px(12) }}>
        {u.tab === 0 && <div className="flex flex-wrap" style={{ gap: px(16) }}>
          <div className="frame-s" style={face(0, 128)} />
          <div className="t16 flex-1" style={{ minWidth: px(180) }}><p className="text-[#ffe7a8]">ヨル <span className="t8 text-[#a99bd0]">最後の葬星士</span></p><dl className="grid grid-cols-2" style={{ marginTop: px(6), rowGap: px(4) }}>{[['位', `Lv ${u.lv}`], ['体', `${Math.ceil(u.hp)} / ${u.mhp}`], ['灯', `${Math.floor(u.mp)} / ${u.mmp}`], ['刃', u.atk.toFixed(0)], ['次の位まで', Math.ceil(u.nexp - u.exp)], ['星の欠片', u.items.shard || 0], ['祓った澱', u.kills], ['旅の時間', `${(m / 60) | 0}:${String(m % 60).padStart(2, '0')}`]].map(([a, b]) => <div key={a} className="flex justify-between" style={{ paddingRight: px(14) }}><dt className="text-[#a99bd0]">{a}</dt><dd>{b}</dd></div>)}</dl></div>
          <div className="w-full"><p className="t8 text-[#f2c25a]">葬具</p><ul className="t8 grid grid-cols-2" style={{ marginTop: px(3), gap: px(3) }}>{u.charms.length ? u.charms.map((c, i) => <li key={i}><span className="text-[#ffe7a8]">{ITEMS[c].n}</span><span className="text-[#8f84b5]"> {ITEMS[c].d}</span></li>) : <li className="text-[#7d70a8]">まだ何も持っていない。宝箱を探そう。</li>}</ul></div>
        </div>}
        {u.tab === 1 && <div className="flex h-full" style={{ gap: px(14) }}><div className="relative h-full" style={{ aspectRatio: `${A.W}/${A.H}` }}><img src={asset(u.areaId + '_alb')} alt={A.name} className="frame-s h-full w-full brightness-125" /><span className="blink absolute rounded-full bg-[#ffef9e]" style={{ width: px(6), height: px(6), left: `calc(${u.mx * 100}% - ${px(3)})`, top: `calc(${u.my * 100}% - ${px(3)})`, boxShadow: '0 0 calc(var(--px)*8) #ffc84a' }} />{A.shrines.map(s => <span key={s.id} className="absolute bg-[#7fb8ff]" style={{ width: px(4), height: px(4), left: `${s.x / A.W * 100}%`, top: `${s.y / A.H * 100}%` }} />)}</div><div className="t16 flex-1"><h3 className="tracking-[.3em] text-[#ffe7a8]">{A.name}</h3><p className="t8 text-[#a99bd0]" style={{ marginTop: px(4) }}>{A.line}</p><p className="t8" style={{ marginTop: px(14) }}><span className="text-[#f2c25a]">◈ </span>{u.quest}</p><p className="t8 text-[#7fb8ff]" style={{ marginTop: px(8) }}>■ 星灯(記録・回復)</p></div></div>}
        {u.tab === 2 && <div className="t16"><dl className="grid" style={{ gridTemplateColumns: 'auto 1fr', columnGap: px(16), rowGap: px(3) }}>{[['矢印 / WASD', '移動'], ['Z / 左クリック', '斬る(三連撃)・話す'], ['Z 長押し', '月輪斬り(溜め)'], ['X / 右クリック', '回避(無敵)'], ['C', '送り火'], ['V', '葬送術(ゲージ満タン)'], ['F', '星の雫(回復)']].map(([a, b]) => <div key={a} className="contents"><dt className="text-[#ffe7a8]">{a}</dt><dd className="text-[#cfc3ee]">{b}</dd></div>)}</dl><div className="flex items-center" style={{ marginTop: px(12), gap: px(8) }}><span>音量</span><button className="frame-s" style={{ padding: `0 ${px(6)}` }} onPointerDown={() => game?.vol(-.1)}>−</button><Bar v={u.vol} w={100} h={6} c="#f2c25a" /><button className="frame-s" style={{ padding: `0 ${px(6)}` }} onPointerDown={() => game?.vol(.1)}>+</button></div></div>}
      </div>
    </section>
  </div>;
}

function Touch({ u }: { u: UI }) {
  const [k, setK] = useState({ x: 0, y: 0 }); const o = useRef<{ x: number; y: number; id: number } | null>(null);
  const mv = (e: React.PointerEvent) => { if (!o.current || o.current.id !== e.pointerId) return; let x = (e.clientX - o.current.x) / 46, y = (e.clientY - o.current.y) / 46; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.stick = { x, y }; setK({ x, y }); }; const up = () => { o.current = null; inp.stick = { x: 0, y: 0 }; setK({ x: 0, y: 0 }); };
  if (u.dialog || u.bars) return null; const B = ({ a, t, s, r, b, on = true }: { a: Act; t: string; s: number; r: number; b: number; on?: boolean }) => <button className={cn('t16 absolute rounded-full border-2 border-[#d9a441]/70 bg-[#120a24]/60 active:bg-[#d9a441]/60', !on && 'opacity-40')} style={{ width: s, height: s, right: r, bottom: b, touchAction: 'none' }} onPointerDown={e => { e.stopPropagation(); audio.init(); inp.aim = null; inp.press(a); }} onPointerUp={() => inp.release(a)} onPointerCancel={() => inp.release(a)}>{t}</button>;
  return <><div className="absolute bottom-0 left-0 h-[62%] w-[46%]" style={{ touchAction: 'none' }} onPointerDown={e => { audio.init(); (e.target as HTMLElement).setPointerCapture(e.pointerId); o.current = { x: e.clientX, y: e.clientY, id: e.pointerId }; mv(e); }} onPointerMove={mv} onPointerUp={up} onPointerCancel={up}><div className="absolute rounded-full border-2 border-[#d9a441]/50 bg-[#120a24]/40" style={{ left: 26, bottom: 30, width: 112, height: 112 }}><div className="absolute rounded-full bg-[#ffe7a8]/70" style={{ width: 44, height: 44, left: 32 + k.x * 34, top: 32 + k.y * 34 }} /></div></div><B a="atk" t={u.prompt || '斬'} s={82} r={22} b={34} /><B a="dash" t="避" s={60} r={112} b={22} /><B a="skill" t="火" s={56} r={104} b={92} on={u.mp >= 16 && !!game?.flags.elder} /><B a="heal" t="雫" s={50} r={36} b={128} on={u.flask > 0} />{u.ultName && <B a="ult" t="葬" s={54} r={172} b={56} on={u.ult >= 100} />}<button className="t16 absolute" style={{ right: 14, top: 40, padding: 10 }} onPointerDown={() => inp.press('menu', true)}>☰</button></>;
}
function Over() { return <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#04020c]" onPointerDown={() => inp.press('atk', true)}><h2 className="anim-in tracking-[.5em] text-[#e4d9ff]" style={{ fontSize: px(32) }}>灯が、消えた</h2><p className="t16 anim-in text-[#8f84b5]" style={{ animationDelay: '1s', marginTop: px(14) }}>けれど星は、まだ堕ちきっていない。</p><p className="t16 blink-slow text-[#ffe7a8]" style={{ marginTop: px(30) }}>もう一度、立ち上がる</p></div>; }
function Ending({ u }: { u: UI }) { const m = Math.floor(u.time / 60); return <div className="absolute inset-0 overflow-hidden" onPointerDown={() => inp.press('atk', true)}><div className="credits t16 absolute text-center leading-[2.1]" style={{ left: '6%', width: '40%' }}><p className="tracking-[.5em] text-[#ffe7a8]" style={{ fontSize: px(32) }}>星葬記</p>{['', '最後の葬星士  ヨル', '灯の精  トモリ', '長老  シズ', '鐘守  スズ', '渡り鴉  クロウ', '星釣りの翁', 'ミケ', '', '眠りについた星', '荒星', 'ミナモ', '天津甕星', '', `祓った澱  ${u.kills}`, `旅の時間  ${(m / 60) | 0}時間${m % 60}分`, '', '空に、八千の灯が還る。', '', 'あそんでくれて、ありがとう'].map((t, i) => <p key={i} className="min-h-[1.6em]">{t}</p>)}</div></div>; }
