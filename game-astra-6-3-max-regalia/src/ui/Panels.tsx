import type { ReactNode } from 'react';
import type { Game } from '../game/game';
import {
  canTravel,
  cleared,
  costs,
  quest,
  scripts,
  shards,
  stats,
  thresholds,
  type Item,
  type Settings,
} from '../game/story';
import { artUrl } from '../game/paint';
import { regions, titles } from '../game/world';
import { Flourish, Frame, Icon } from './Ornaments';

type Props = { game: Game };

function Coins({ game }: Props) {
  return (
    <div className="coins flex items-center">
      <Icon name="gold" />
      {game.p.gold} G
    </div>
  );
}

function Talk({ game }: Props) {
  const script = scripts[game.script];
  const [name, words] = script[game.line];
  const portrait = name === 'レオン' ? 'leon-face' : name.includes('リリア') ? 'lilia-face' : undefined;
  return (
    <div className="dialog-scene absolute inset-0" role="dialog" aria-label={name} aria-modal="true">
      <button type="button" className="absolute inset-0 cursor-pointer text-left" onClick={() => game.nextLine()}>
        <div className="speech metal-panel">
          <div className="dialog-art">
            {portrait ? (
              <Icon name={portrait} />
            ) : (
              <Icon name={game.script === 'rune' ? 'sun' : 'crystal'} className="dialog-gem" />
            )}
          </div>
          <div className="dialog-text" key={`${name}-${game.line}`}>
            <div className="flex items-center">
              <b>{name}</b>
              <i />
            </div>
            <p>{words}</p>
          </div>
          <span className="next-line">
            {game.line + 1 < script.length ? '次へ' : '閉じる'}
            <i />
          </span>
        </div>
      </button>
    </div>
  );
}

function Journal({ game }: Props) {
  const p = game.p;
  const q = quest(p);
  const steps = [
    { name: '聖域の導き', done: p.started },
    { name: '二つの星晶を取り戻す', done: shards(p) === 2 },
    { name: '天空の遺跡への道を開く', done: p.awakened },
    { name: '星喰いの竜', done: cleared(p, 'sky') },
    { name: '星の帰還', done: p.finished },
  ];
  const stage = steps.findIndex((s) => !s.done);
  return (
    <div className="journal-body">
      <div className="panel-lead flex items-center">
        <Icon name="scroll" />
        <div>
          <h3>{q.title}</h3>
          <p>{q.detail}</p>
        </div>
      </div>
      <p className="info-copy">{q.hint}</p>
      <ol className="story-steps">
        {steps.map((step, i) => (
          <li key={step.name} className={step.done ? 'complete' : i === stage ? 'current' : ''}>
            <i />
            {step.done || i === stage ? step.name : '？？？'}
            <span>{step.done ? '達成' : i === stage ? '進行中' : ''}</span>
          </li>
        ))}
      </ol>
      {p.finished && (
        <button className="secondary wide" onClick={() => game.open('victory')}>
          星空をもう一度見る
        </button>
      )}
      <button className="primary wide" onClick={() => game.guide()}>
        {q.target === 'map' ? '地図を開く' : q.target === 'enemy' ? '近くの魔物を攻撃' : '目標地点へ向かう'}
      </button>
    </div>
  );
}

function Inventory({ game }: Props) {
  const p = game.p;
  const cap = stats(p);
  const prev = thresholds[cap.level - 1];
  const next = thresholds[cap.level];
  return (
    <div className="inventory-body">
      <div className="profile flex items-center">
        <Icon name="leon-face" className="profile-face" />
        <div className="grow min-w-0">
          <div className="flex items-center justify-between">
            <h3>
              レオン <small>Lv. {cap.level}</small>
            </h3>
            <Coins game={game} />
          </div>
          <div className="profile-stat flex items-center gap-3 flex-wrap">
            <span>
              HP {p.hp}/{cap.hp}
            </span>
            <span>
              MP {Math.ceil(p.mp)}/{cap.mp}
            </span>
            <span>攻撃力 {cap.attack}</span>
          </div>
          <div className="xp flex items-center">
            <span>EXP</span>
            <i>
              <span style={{ width: `${next ? ((p.xp - prev) / (next - prev)) * 100 : 100}%` }} />
            </i>
            {next ? `${p.xp - prev} / ${next - prev}` : 'MAX'}
          </div>
        </div>
      </div>
      <div className="inventory-items">
        {(['potion', 'ether'] as const).map((item) => {
          const red = item === 'potion';
          const count = red ? p.potions : p.ethers;
          const full = red ? p.hp >= cap.hp : p.mp >= cap.mp;
          return (
            <div key={item} className="item-row flex items-center">
              <Frame hue={red ? '#b7313b' : '#1d97e8'}>
                <Icon name={item} />
              </Frame>
              <div className="grow">
                <b>
                  {red ? 'ポーション' : 'エーテル'} × {count}
                </b>
                <small>{red ? 'HPを75回復' : 'MPを45回復'}</small>
              </div>
              <button className="secondary" disabled={!count || full} onClick={() => game.consume(item)}>
                {!count ? '残りなし' : full ? '満タン' : '使う'}
              </button>
            </div>
          );
        })}
      </div>
      <div className="crystals flex items-center">
        {(['grove', 'cavern'] as const).map((z) => (
          <div key={z} className={cleared(p, z) ? 'found' : ''}>
            <Icon name={z === 'grove' ? 'sun' : 'moon'} />
            <span>
              {z === 'grove' ? '陽の星晶' : '月の星晶'}
              <small>{cleared(p, z) ? (p.awakened ? '奉納済み' : '入手済み') : '未入手'}</small>
            </span>
          </div>
        ))}
      </div>
      <div className="flex panel-footer-actions gap-3">
        <button className="secondary grow" onClick={() => game.open('journal')}>
          冒険の記録
        </button>
        <button className="primary grow" onClick={() => game.close()}>
          旅に戻る
        </button>
      </div>
    </div>
  );
}

function Shop({ game }: Props) {
  const p = game.p;
  const list: { name: string; id: Item; info: string }[] = [
    { name: 'ポーション', id: 'potion', info: `HPを75回復　所持数 ${p.potions}` },
    { name: 'エーテル', id: 'ether', info: `MPを45回復　所持数 ${p.ethers}` },
    { name: '星剣の強化', id: 'blade', info: `攻撃力 +3　強化 ${p.power} / 3` },
  ];
  return (
    <div className="shop-body">
      <div className="profile flex items-center">
        <Icon name="lilia-face" className="profile-face" />
        <div className="grow">
          <h3>リリア</h3>
          <p>旅の支度はできましたか？</p>
          <Coins game={game} />
        </div>
      </div>
      {list.map((o) => {
        const maxed = o.id === 'blade' && p.power >= 3;
        return (
          <div key={o.name} className="item-row flex items-center">
            <Frame hue="#3f7da9">
              <Icon name={o.id} />
            </Frame>
            <div className="grow">
              <b>{o.name}</b>
              <small>{o.info}</small>
            </div>
            <button className="secondary" disabled={maxed || p.gold < costs[o.id]} onClick={() => game.buy(o.id)}>
              {maxed ? '最大' : `${costs[o.id]} G`}
            </button>
          </div>
        );
      })}
      <button className="primary wide" onClick={() => game.close()}>
        旅に戻る
      </button>
    </div>
  );
}

function MapPanel({ game }: Props) {
  const p = game.p;
  return (
    <div className="map-body">
      <div className="map-choices">
        {regions.map((z, i) => {
          const current = z === p.zone;
          const locked = !canTravel(p, z);
          const direction = ['中央', '西', '東', '南'][i];
          return (
            <button
              type="button"
              key={z}
              disabled={locked || current}
              className={`area-choice ${current ? 'current' : ''}`}
              onClick={() => game.travel(z)}
            >
              <img className="pixel" src={artUrl(z, 'webp')} alt="" />
              <div className="area-label flex items-center">
                <span>{direction}</span>
                <b>{titles[z]}</b>
              </div>
              <div className="area-status">
                {current
                  ? '現在地'
                  : locked
                    ? p.started
                      ? '祭壇の封印を解く'
                      : 'リリアと話す'
                    : cleared(p, z)
                      ? '浄化済み'
                      : '移動する'}
              </div>
              {z !== 'sky' && p.chests.includes(z) && <Icon name="opened" />}
            </button>
          );
        })}
      </div>
      <p className="info-copy text-center">行き先を選ぶと、その地へ転移します。</p>
      <button className="secondary wide" onClick={() => game.open('journal')}>
        冒険の記録を確認
      </button>
    </div>
  );
}

function Preferences({ game }: Props) {
  const options: [keyof Settings, string][] = [
    ['music', '音楽'],
    ['sound', '効果音'],
    ['shake', '画面の揺れ'],
  ];
  const keys = [
    ['WASD / 矢印', '移動'],
    ['E', '話す・調べる'],
    ['J', '連撃（長押し）'],
    ['K', '星炎の魔法'],
    ['L / Space', '回避'],
    ['Q', 'HP回復'],
    ['B', '持ち物'],
    ['M', '地図'],
  ];
  return (
    <div className="settings-body">
      <div className="settings-options flex justify-between">
        {options.map(([id, name]) => (
          <button
            type="button"
            key={id}
            role="switch"
            aria-checked={game.settings[id]}
            onClick={() => game.toggle(id)}
          >
            <span>{name}</span>
            <i>
              <span />
            </i>
          </button>
        ))}
      </div>
      <h3>操作方法</h3>
      <div className="bindings grid grid-cols-2">
        {keys.map(([shortcut, action]) => (
          <div key={shortcut}>
            <kbd>{shortcut}</kbd>
            {action}
          </div>
        ))}
      </div>
      <p className="info-copy">
        行き先をタップ、またはドラッグで移動。人や宝箱を選ぶと近づいて調べます。魔物を選ぶと自動で攻撃します。
      </p>
      <button className="primary wide" onClick={() => game.close()}>
        旅に戻る
      </button>
      <div className="save-note flex items-center justify-between">
        <span>{game.canSave ? '進行状況は自動で保存されます' : 'この環境では保存できません'}</span>
        <button onClick={() => game.open('restart')}>最初から遊ぶ</button>
      </div>
    </div>
  );
}

const headings = {
  journal: '冒険の記録',
  inventory: '持ち物',
  settings: 'メニュー',
  shop: '聖域のよろず屋',
  map: '星渡りの地図',
  restart: '新たな旅',
  lost: '星の下で',
  victory: '星を継ぐ者',
};

function PanelWindow({ game, children }: Props & { children: ReactNode }) {
  const key = game.panel;
  if (!key || key === 'talk') return null;
  return (
    <div
      className="overlay absolute inset-0 flex items-center justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget && key !== 'lost') game.close();
      }}
    >
      <section
        key={key}
        className={`panel metal-panel ${key}-panel`}
        role="dialog"
        aria-modal="true"
        aria-label={headings[key]}
      >
        {key !== 'lost' && (
          <button type="button" className="close-button" onClick={() => game.close()} aria-label="閉じる">
            <span />
          </button>
        )}
        <div className="panel-scroll">
          <h2 className="panel-heading flex items-center justify-center">
            <Flourish />
            {headings[key]}
            <Flourish />
          </h2>
          {children}
        </div>
      </section>
    </div>
  );
}

export function Panels({ game }: Props) {
  const panel = game.panel;
  if (!panel) return null;
  if (panel === 'talk') return <Talk game={game} />;
  if (panel === 'victory')
    return (
      <section
        role="dialog"
        aria-modal="true"
        aria-label="星を継ぐ者"
        className="epilogue absolute inset-0 flex flex-col items-center"
      >
        <h2 className="flex items-center">
          <Flourish />
          星を継ぐ者
          <Flourish />
        </h2>
        <h3>星環のレガリア</h3>
        <div className="title-rule">
          <span />
        </div>
        <p>星は再び空を巡り、あなたの旅路を照らす。</p>
        <button className="primary" onClick={() => game.close()}>
          探索を続ける
        </button>
      </section>
    );
  return (
    <PanelWindow game={game}>
      {panel === 'inventory' && <Inventory game={game} />}
      {panel === 'map' && <MapPanel game={game} />}
      {panel === 'journal' && <Journal game={game} />}
      {panel === 'settings' && <Preferences game={game} />}
      {panel === 'shop' && <Shop game={game} />}
      {panel === 'restart' && (
        <div className="text-center">
          <p>
            今の冒険の記録を消して、
            <br />
            最初から旅を始めますか？
          </p>
          <div className="panel-footer-actions flex gap-3">
            <button className="secondary grow" onClick={() => game.close()}>
              戻る
            </button>
            <button className="primary grow" onClick={() => game.restart()}>
              記録を消して始める
            </button>
          </div>
        </div>
      )}
      {panel === 'lost' && (
        <div className="text-center">
          <Icon name="wing" className="end-art" />
          <p>
            力尽きてしまった。
            <br />
            星の力を借りて、もう一度立ち上がろう。
          </p>
          <button className="primary wide" onClick={() => game.close()}>
            聖域で目覚める
          </button>
        </div>
      )}
    </PanelWindow>
  );
}
