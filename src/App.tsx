import { useEffect, useState } from 'react'
import sonnetCover from '../game-sonnet-5-6-max/src/assets/title.png'
import opusCover from '../game-opus-5-6-max/src/assets/title.webp'

type GameId = 'fable' | 'astra' | 'astra-max' | 'sonnet' | 'opus'

type Game = {
  id: GameId
  number: string
  model: string
  title: string
  englishTitle: string
  description: string
  genre: string
  world: string
  path: string
  cover?: string
}

const games: Game[] = [
  {
    id: 'fable',
    number: '01',
    model: 'FABLE 5.2 HIGH',
    title: '星骸のレガリア',
    englishTitle: 'REGALIA OF THE FALLEN STAR',
    description: '墜ちた巨神の骸を渡り、最後の灯守として星火を運ぶ物語。',
    genre: '王道ドット絵RPG',
    world: '星の残骸と、最後の灯火',
    path: '/games/fable/',
  },
  {
    id: 'astra',
    number: '02',
    model: 'ASTRA 6.3 MAX',
    title: '蒼穹のアリア',
    englishTitle: 'ARIA OF THE SKIES',
    description: '雲海に浮かぶ島々をめぐり、空の果てに眠る謎を追う冒険。',
    genre: '探索型ファンタジーRPG',
    world: '空に浮かぶ島々と、古い約束',
    path: '/games/astra/',
    cover: '/games/astra/art/sky.webp',
  },
  {
    id: 'astra-max',
    number: '03',
    model: 'ASTRA 6.3 MAX',
    title: '星環のレガリア',
    englishTitle: 'REGALIA OF THE STAR RING',
    description: '星詠みの聖域から旅立ち、魔物に奪われた星晶を取り戻す冒険。',
    genre: 'ドット絵アクションRPG',
    world: '星詠みの聖域と、四つの大地',
    path: '/games/astra-max/',
    cover: '/games/astra-max/art/sky.webp',
  },
  {
    id: 'sonnet',
    number: '04',
    model: 'SONNET 5.6 MAX',
    title: '星喰みの世界樹',
    englishTitle: 'ASTRA REQUIEM',
    description: '神樹の封印が解け、星喰みノクスが目覚める。三つの星核を取り戻す冒険。',
    genre: 'ドット絵見下ろし型RPG',
    world: '神樹エルディアと、星喰みノクス',
    path: '/games/sonnet/',
    cover: sonnetCover,
  },
  {
    id: 'opus',
    number: '05',
    model: 'OPUS 5.6 MAX',
    title: '星葬記 ― さいごの葬星士',
    englishTitle: 'SEISOUKI — THE LAST UNDERTAKER OF STARS',
    description: '堕ちた神の掌から旅立ち、星を葬り、悪夢となる澱を祓う冒険。',
    genre: 'ドット絵アクションRPG',
    world: '堕ちた神の掌と、最後の星',
    path: '/games/opus/',
    cover: opusCover,
  },
]

function readGameFromUrl(): GameId | null {
  const value = new URLSearchParams(window.location.search).get('game')
  return games.some((game) => game.id === value) ? (value as GameId) : null
}

function StarMark() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 2.8 23.4 16.6 37.2 20l-13.8 3.4L20 37.2l-3.4-13.8L2.8 20l13.8-3.4L20 2.8Z" stroke="currentColor" strokeWidth="1.25" />
      <circle cx="20" cy="20" r="4.1" fill="currentColor" />
      <circle cx="20" cy="20" r="10.1" stroke="currentColor" strokeOpacity=".34" />
    </svg>
  )
}

function ArrowIcon({ back = false }: { back?: boolean }) {
  return back ? (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M19 12H5m0 0 6.5-6.5M5 12l6.5 6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M7.8 7H17v9.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
  )
}

function ModelCard({ game, onChoose }: { game: Game; onChoose: (id: GameId) => void }) {
  return (
    <button
      className={`model-card model-card--${game.id}`}
      type="button"
      onClick={() => onChoose(game.id)}
      aria-label={`${game.model}、${game.title}を選んで遊ぶ`}
    >
      <span className="card-visual" aria-hidden="true">
        {game.cover ? (
          <>
            <img className="cover-image" src={game.cover} alt="" />
            <span className="cover-vignette" />
            <span className="cover-orbit cover-orbit--one" />
            <span className="cover-orbit cover-orbit--two" />
            <span className="cover-spark cover-spark--one" />
            <span className="cover-spark cover-spark--two" />
          </>
        ) : (
          <>
            <span className="fable-sky" />
            <span className="fable-star fable-star--one" />
            <span className="fable-star fable-star--two" />
            <span className="fable-star fable-star--three" />
            <span className="fable-moon" />
            <span className="fable-ridge fable-ridge--back" />
            <span className="fable-ridge fable-ridge--front" />
            <span className="fable-spire" />
            <span className="fable-glow" />
          </>
        )}
        <span className="art-caption">{game.world}</span>
        <span className="card-number">{game.number} <i /> {String(games.length).padStart(2, '0')}</span>
      </span>

      <span className="card-content">
        <span className="card-model-row">
          <span className="model-chip">{game.model}</span>
          <span className="card-genre">{game.genre}</span>
        </span>
        <span className="card-title">{game.title}</span>
        <span className="card-english">{game.englishTitle}</span>
        <span className="card-description">{game.description}</span>
        <span className="card-action">
          <span>この物語を始める</span>
          <span className="action-arrow"><ArrowIcon /></span>
        </span>
      </span>
    </button>
  )
}

export default function App() {
  const [selectedGame, setSelectedGame] = useState<GameId | null>(readGameFromUrl)

  useEffect(() => {
    const syncWithHistory = () => setSelectedGame(readGameFromUrl())
    window.addEventListener('popstate', syncWithHistory)
    return () => window.removeEventListener('popstate', syncWithHistory)
  }, [])

  const chooseGame = (id: GameId) => {
    const url = new URL(window.location.href)
    url.searchParams.set('game', id)
    window.history.pushState({ game: id }, '', url)
    setSelectedGame(id)
  }

  const returnToSelector = () => {
    const url = new URL(window.location.href)
    url.searchParams.delete('game')
    window.history.replaceState({}, '', url)
    setSelectedGame(null)
  }

  const selected = games.find((game) => game.id === selectedGame)

  return (
    <div className={`site-shell${selected ? ' site-shell--playing' : ''}`}>
      <div className="ambient ambient--left" aria-hidden="true" />
      <div className="ambient ambient--right" aria-hidden="true" />

      {selected ? (
        <main className="game-view">
          <header className="game-toolbar">
            <button className="back-button" type="button" onClick={returnToSelector}>
              <ArrowIcon back />
              <span>作品を選び直す</span>
            </button>
            <div className="playing-title">
              <span className="playing-model">{selected.model}</span>
              <span className="playing-separator" aria-hidden="true">/</span>
              <span>{selected.title}</span>
            </div>
            <div className="playing-status"><span /> PLAYING</div>
          </header>
          <div className="game-frame-wrap">
            <iframe
              key={selected.id}
              className="game-frame"
              src={selected.path}
              title={`${selected.model} — ${selected.title}`}
              allow="autoplay; fullscreen"
              allowFullScreen
            />
          </div>
        </main>
      ) : (
        <>
          <header className="site-header">
            <a className="brand" href="/" onClick={(event) => event.preventDefault()} aria-label="Starfall Tales ホーム">
              <span className="brand-mark"><StarMark /></span>
              <span className="brand-name">STARFALL <b>TALES</b></span>
            </a>
            <div className="header-note"><span className="status-dot" /> {games.length}つの冒険を収録</div>
          </header>

          <main className="selector">
            <section className="intro" aria-labelledby="page-title">
              <div className="eyebrow"><span /> YOUR NEXT ADVENTURE <span /></div>
              <h1 id="page-title">星を選び、<em>旅</em>を始めよう。</h1>
              <p>遊びたい物語を選択してください。選んだ作品がこのまま起動します。</p>
            </section>

            <section className="game-selection" aria-label="遊ぶゲームを選ぶ">
              <div className="selection-label">
                <span>SELECT YOUR TALE</span>
                <span>{games.length}つの物語 <i /></span>
              </div>
              <div className="model-grid">
                {games.map((game) => <ModelCard key={game.id} game={game} onChoose={chooseGame} />)}
              </div>
            </section>

            <footer className="site-footer">
              <span>ひとつ選んで、冒険へ。</span>
              <span className="footer-rule" />
              <span>STARFALL TALES <b>·</b> RPG COLLECTION</span>
            </footer>
          </main>
        </>
      )}
    </div>
  )
}
