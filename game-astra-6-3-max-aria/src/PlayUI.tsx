import type { CSSProperties } from 'react'
import { Compass, Icon } from './Icons'
import { speedLabels, type Adventure, type Choice } from './game'
import { level, maxHP, maxMP, objective, objectName, portraits, power, songNames, weapons, type Progress } from './world'

type Props = { game: Adventure }

export function Prompts({ field = false }: { field?: boolean }) {
  return <div className="prompts flex items-center">
    <span>
      <kbd className="key-direction">{field ? '←' : '↑'}</kbd>
      <kbd className="key-direction">{field ? '→' : '↓'}</kbd>
      {field ? '移動' : '選択'}
    </span>
    <span><kbd>{field ? 'Z' : 'Enter'}</kbd>{field ? '調べる' : '決定'}</span>
    <span><kbd>Esc</kbd>{field ? 'メニュー' : '戻る'}</span>
  </div>
}

function Gauge({ name, current, max }: { name: string; current: number; max: number }) {
  return <div className={`gauge flex items-center ${name}`}>
    <span>{name}</span><div className="gauge-track"><div style={{ width: `${current / max * 100}%` }} /></div>
    <span>{current}<span className="ceiling">/{max}</span></span>
  </div>
}

function Vitals({ p }: { p: Progress }) {
  return <section className="vitals flex items-center" aria-label="ステータス">
    <div className="portrait-mini"><img src={`${import.meta.env.BASE_URL}art/kai-face.png`} alt="" /></div>
    <div className="flex-1 relative">
      <h2>カイ <span>Lv.{level(p)}</span></h2>
      <Gauge name="HP" current={p.hp} max={maxHP(p)} />
      <Gauge name="MP" current={p.mp} max={maxMP(p)} />
    </div>
  </section>
}

function SpeechBox({ game: g }: Props) {
  const s = g.speech!
  const [who, text] = s.lines[s.page]
  const face = ['kai', 'lira', 'oracle', 'merchant'].includes(who)
  return <>
    <button className="skip-speech flex items-center" onClick={() => g.advance(true)}>
      スキップ <Icon name="skip" />
    </button>
    <button className={`speech frame ${face ? 'has-portrait' : ''}`} onClick={() => g.advance()} aria-label={`${portraits[who]}　${text}　次へ`}>
      {face && <img key={who} src={`${import.meta.env.BASE_URL}art/${who}-face.png`} alt="" className={`portrait-full ${who === 'lira' || who === 'oracle' ? 'flip' : ''}`} />}
      <span className="speech-inner block">
        <span className="speaker flex items-center"><Icon name="diamond" />{portraits[who]}</span>
        <span className="speech-text block">{text.slice(0, Math.floor(s.count))}</span>
      </span>
      {s.count >= text.length && <Icon name="down" className="advance" />}
    </button>
  </>
}

function Walking({ game: g }: Props) {
  const interaction = g.near
  const action = interaction ? objectName(interaction, g.p) : '進む'
  return <>
    <div className="player-info"><Vitals p={g.p} /></div>
    <button className="quest flex items-center" title="旅の記録を開く" onClick={() => g.pause()}>
      <Compass />{objective(g.p)}<Icon name="right" />
    </button>
    <div className="field-controls flex items-center justify-between">
      <Prompts field />
      <div className="direction-pad items-center">
        {([-1, 1]).map(dir => <button key={dir} className="walk-button" aria-label={dir < 0 ? '左へ' : '右へ'}
          onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); g.move(dir) }}
          onLostPointerCapture={() => g.move(0)} onContextMenu={e => e.preventDefault()}>
          <Icon name={dir < 0 ? 'left' : 'right'} />
        </button>)}
      </div>
      <button className={`action-button flex items-center justify-center ${interaction ? 'nearby' : ''}`} onClick={() => g.accept()}>
        <kbd>Z</kbd><Icon name="diamond" />{action}
      </button>
    </div>
    {g.notice && <div role="status" key={g.notice} className="notice">{g.notice}</div>}
  </>
}

function BattleUI({ game: g }: Props) {
  const b = g.battle!
  const list = g.choices
  return <>
    <div className="player-info"><Vitals p={b.hero} /></div>
    <div className="opponent">
      <h2>{b.foe.name}</h2>
      <Gauge name="HP" current={b.hp} max={b.foe.hp} />
      <div className={`intent ${b.heavy ? 'danger' : ''}`}>{b.heavy ? '大技予告' : '次の行動'}　{b.intent}</div>
    </div>
    <div className="turn">TURN <span>{String(b.turn).padStart(2, '0')}</span></div>
    {b.fx && <div className="technique-name" key={b.fx.action}>{b.fx.name}</div>}
    {!g.paused && !b.result && <div className={`commands ${b.fx ? 'acting' : ''}`} inert={!!b.fx}>
      <div className="choice-note">{!b.fx && list[g.cursor]?.detail}</div>
      <div className={`command-row flex ${g.inBattleMenu ? 'sub-commands' : ''}`}>
        {list.map((opt, i) => <button key={opt.label}
          className={`battle-choice flex items-center justify-center ${g.cursor === i ? 'chosen' : ''} ${opt.disabled ? 'unavailable' : ''}`}
          onPointerMove={() => g.select(i)} onFocus={() => g.select(i)} onClick={() => g.accept(i)} aria-disabled={opt.disabled}>
          {opt.icon && <Icon name={opt.icon} />}
          {opt.label}{opt.note && <small>{opt.note}</small>}
        </button>)}
      </div>
      {!g.inBattleMenu && <button className="retreat" onClick={() => g.back()}>退却</button>}
    </div>}
  </>
}

export function PlayUI({ game: g }: Props) {
  return <div className={`hud absolute inset-0 pointer-events-none ${g.battle ? 'combat' : ''} ${g.speech ? 'speaking' : ''}`} inert={g.paused || !!g.battle?.result}>
    {g.battle ? <BattleUI game={g} /> : <>
      <h2 className="location flex items-center justify-center" key={g.region.key}>{g.region.name}</h2>
      {g.speech ? <SpeechBox game={g} /> : <Walking game={g} />}
    </>}
  </div>
}

const panelTitles = {
  options: 'オプション', help: '操作方法', replace: '新しい冒険', pause: '旅の記録', travel: '空渡り',
  bag: '持ち物', return: 'タイトルへ戻る', shop: 'オルドの旅商店', retreat: '退却', choice: '最後の選択',
  abilities: '詩技', items: '道具', victory: '勝利', defeat: '力尽きた…',
}

function Journey({ game: g }: Props) {
  const p = g.p
  return <>
    <Vitals p={p} />
    <div className="journal-stats">
      <div><span>装備</span><span>{weapons[p.blade]}</span></div>
      {p.pendant && <div><span>装飾品</span><span>陽光の首飾り</span></div>}
      <div><span>攻撃力</span><span>{power(p)}</span></div>
      <div><span>所持金</span><span>{p.gold} G</span></div>
      <div><span>空の記憶</span><span>{p.memories.length} / 3</span></div>
      <div><span>旋律</span><span>{songNames.map((s, i) => <span className={i >= p.songs ? 'unheard' : ''} key={s}>{s}</span>)}</span></div>
    </div>
  </>
}

function PanelContent({ game: g }: Props) {
  const b = g.battle
  const p = g.p
  if (b?.result === 'victory') return <div className="victory-info">
    <p>{b.foe.name}を倒した！</p>
    {b.id < 5 && <>
      <strong>Lv.{level(p)}　→　Lv.{level(p) + 1}</strong>
      <p>最大ＨＰ＋２０　最大ＭＰ＋２</p><p>{b.foe.gold} G を獲得</p>
    </>}
  </div>
  if (b?.result === 'defeat') return <p>ＨＰとＭＰを全回復して再挑戦できます。</p>
  switch (g.panel) {
    case 'help': return <div className="help-text text-left">
      <p><span>移動・選択</span><span>方向キー / WASD</span></p>
      <p><span>決定・調べる</span><span>Z / Enter / Space</span></p>
      <p><span>メニュー・戻る</span><span>X / Esc</span></p>
      <p><span>音声・全画面</span><span>M / F</span></p>
      <div>地面をクリック／タップして移動。人物や宝箱を選ぶと、そばに寄って調べます。戦闘では敵の大技に合わせて防御すると反撃できます。</div>
      <div>旅の記録はこの端末に自動で保存されます。</div>
    </div>
    case 'replace': return <p>今の記録を上書きして、<br />新しい冒険を始めますか？</p>
    case 'return': return <p>{g.persisted ? '旅の記録は保存されています。' : 'この端末には保存できません。'}<br />タイトルに戻りますか？</p>
    case 'retreat': return <p>戦闘前の状態に戻りますか？</p>
    case 'shop': return <div className="shop-info flex justify-between items-center">
      <img src={`${import.meta.env.BASE_URL}art/merchant-face.png`} alt="" />
      <p>必要なものはあるかい？</p><span>{p.gold} G</span>
    </div>
    case 'travel': return <p>訪れた島の入口へ移動します。</p>
    case 'choice': return <p>天空城の鐘に、どの歌を届けますか？<br />空の記憶　{p.memories.length} / 3</p>
    case 'pause': return <Journey game={g} />
    case 'bag': return <Vitals p={p} />
  }
  return null
}

function SettingRow({ game: g, choice, i }: Props & { choice: Choice; i: number }) {
  const key = choice.setting!
  const v = g.settings[key]
  const volume = key === 'bgm' || key === 'effects'
  const label = key === 'speed' ? speedLabels[g.settings.speed] : v ? 'あり' : 'なし'
  return <div className={`menu-row setting-row flex items-center ${g.cursor === i ? 'chosen' : ''}`} onPointerMove={() => g.select(i)} onFocus={() => g.select(i)}>
    <button onClick={() => g.accept(i)}>{choice.label}</button>
    <div className="value flex items-center justify-between">
      <button onClick={() => g.setSetting(key, Number(v) - 1)} aria-label={`${choice.label}を下げる`}><Icon name="left" /></button>
      {volume ? <input type="range" min="0" max="10" step="1" aria-label={choice.label} value={Number(v)}
        style={{ '--amount': `${Number(v) * 10}%` } as CSSProperties} onChange={e => g.setSetting(key, e.target.valueAsNumber)} />
        : <button onClick={() => g.accept(i)}>{label}</button>}
      <button onClick={() => g.setSetting(key, Number(v) + 1)} aria-label={`${choice.label}を上げる`}><Icon name="right" /></button>
    </div>
  </div>
}

export function Panel({ game: g }: Props) {
  const which = g.panel ?? g.battle?.result
  if (!which) return null
  const locked = which === 'choice' || !!g.battle?.result
  const list = g.choices
  const current = list[g.cursor]
  return <div className={`overlay absolute inset-0 flex items-center justify-center ${g.battle?.result ? 'after-battle' : ''}`}
    onClick={e => { if (e.target === e.currentTarget && !locked) g.back() }}>
    <section key={which} role="dialog" aria-modal="true" aria-label={panelTitles[which]} className={`panel frame panel-${which}`}>
      {!locked && <button className="dismiss" onClick={() => g.back()} aria-label="閉じる"><Icon name="close" /></button>}
      <header className="menu-title flex items-center justify-center"><Compass /><h2>{panelTitles[which]}</h2></header>
      <div className="panel-body">
        <div className="panel-contents"><PanelContent game={g} /></div>
        <div className="menu-options">
          {list.map((opt, i) => opt.setting ? <SettingRow key={opt.label} game={g} choice={opt} i={i} /> : <button
            key={opt.label} onPointerMove={() => g.select(i)} onFocus={() => g.select(i)} onClick={() => g.accept(i)} aria-disabled={opt.disabled}
            className={`menu-row flex items-center ${g.cursor === i ? 'chosen' : ''} ${opt.disabled ? 'unavailable' : ''} ${opt.note ? 'descriptive' : ''}`}>
            <span>{opt.label}</span>{opt.note && <span>{opt.note}</span>}
          </button>)}
        </div>
      </div>
      {list.some(opt => opt.detail) && <div className="menu-detail">{current?.detail ?? ''}</div>}
      {which === 'pause' && <div className="menu-detail">{g.persisted ? '冒険の記録は自動保存されます' : 'この端末には保存できません'}</div>}
    </section>
  </div>
}