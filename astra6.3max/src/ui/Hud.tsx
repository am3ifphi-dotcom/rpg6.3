import { skills, type Skill, cooldown } from '../game/battle';
import type { Game } from '../game/game';
import { quest } from '../game/story';
import { titles } from '../game/world';
import { Flourish, Frame, Icon, Minimap, Status } from './Ornaments';

type Action = Skill | 'bag' | 'gear';
const actions: Record<Action, { key: string; name: string; short: string; hue: string; detail: string }> = {
  blade: { key: 'J', name: '連撃', short: '攻撃', hue: '#267dc3', detail: '長押しで三連撃' },
  magic: { key: 'K', name: '星炎', short: '魔法', hue: '#923ae0', detail: '追尾する魔法弾　MP 16' },
  wing: { key: 'L', name: '風の翼', short: '回避', hue: '#0ba18f', detail: '素早く移動して攻撃を回避' },
  potion: { key: 'Q', name: 'ポーション', short: '回復', hue: '#bd3433', detail: 'HPを75回復する' },
  bag: { key: 'B', name: '持ち物', short: '道具', hue: '#a2622b', detail: '道具とステータスを確認' },
  gear: { key: 'Esc', name: 'メニュー', short: '設定', hue: '#847046', detail: '操作方法・設定' },
};

function ActionButton({ game, item }: { game: Game; item: Action }) {
  const a = actions[item];
  const skill = item !== 'bag' && item !== 'gear';
  const time = skill ? game.battle.timers[item] : 0;
  const unusable = (item === 'potion' && !game.p.potions) || (item === 'magic' && game.p.mp < 16);
  return (
    <button
      type="button"
      className={`action hud-object ${time > 0 ? 'cooling' : ''}`}
      aria-label={`${a.name} (${a.key})`}
      onPointerDown={(event) => {
        if (event.button !== 0 || !skill) return;
        if (item === 'blade') game.holdAttack = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        game.use(item);
      }}
      onClick={(event) => {
        if (skill) {
          if (!event.detail) game.use(item);
        } else game.open(item === 'bag' ? 'inventory' : 'settings');
      }}
    >
      <Frame hue={a.hue} className={unusable ? 'unusable' : ''}>
        <Icon name={item} className="action-art" />
        {time > 0 && skill && <span className="timer" style={{ height: `${(time / cooldown[item]) * 79}%` }} />}
        {item === 'potion' && <span className="quantity">{game.p.potions}</span>}
      </Frame>
      <kbd>
        <span className="key-label">{a.key}</span>
        <span className="touch-label">{a.short}</span>
      </kbd>
      <span className="tooltip">
        <b>{a.name}</b>
        {a.detail}
      </span>
    </button>
  );
}

function Actions({ game }: { game: Game }) {
  return (
    <nav className="actions absolute flex items-center" aria-label="アクション">
      {skills.map((s) => (
        <ActionButton key={s} game={game} item={s} />
      ))}
      <span className="hotbar-divider" aria-hidden="true" />
      <ActionButton game={game} item="bag" />
      <ActionButton game={game} item="gear" />
    </nav>
  );
}

const directions = [
  ['W', 'up', '上'],
  ['A', 'left', '左'],
  ['S', 'down', '下'],
  ['D', 'right', '右'],
];

function Controls({ game }: { game: Game }) {
  const near = game.nearby;
  if (!near && game.battle.enemies.length)
    return (
      <div className="key-guide absolute flex items-center justify-center">
        {skills.slice(0, 3).map((skill) => (
          <button key={skill} className="context-action hud-object flex items-center" onClick={() => game.use(skill)}>
            <kbd>{actions[skill].key}</kbd>
            <span>{actions[skill].short}</span>
          </button>
        ))}
      </div>
    );
  return (
    <div className={`key-guide absolute flex items-center justify-center ${near ? 'in-reach' : ''}`}>
      {!near && (
        <div className="move-keys flex items-center">
          <div className="flex key-group">
            {directions.map(([key, direction, label]) => (
              <button
                key={key}
                className="hud-object"
                aria-label={`${label}へ移動`}
                aria-pressed={game.keys.has(direction) || game.heldDirection === direction}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  game.steer(direction, true);
                }}
                onClick={(e) => {
                  if (!e.detail) {
                    game.steer(direction);
                    game.keys.delete(direction);
                  }
                }}
              >
                <kbd>{key}</kbd>
              </button>
            ))}
          </div>
          <span>移動</span>
        </div>
      )}
      <button type="button" className="context-action hud-object flex items-center" onClick={() => game.interact()}>
        <kbd>E</kbd>
        <span>{near?.label ?? '話す・調べる'}</span>
      </button>
    </div>
  );
}

export function Hud({ game }: { game: Game }) {
  const q = quest(game.p);
  const boss = game.battle.enemies.find((e) => e.kind === 'dragon');
  return (
    <div className={`hud absolute inset-0 ${game.panel ? 'hud-muted' : ''}`} inert={!!game.panel}>
      <Status game={game} />
      <header key={game.p.zone} className="location absolute flex flex-col items-center">
        <div className="location-title flex items-center">
          <Flourish />
          <h1>{titles[game.p.zone]}</h1>
          <Flourish />
        </div>
        <div className="title-rule">
          <span />
        </div>
        {boss && (
          <div className="boss-meter">
            <b>{game.battle.enraged ? '星蝕の影竜ヴァルガ' : '影竜ヴァルガ'}</b>
            <div>
              <span style={{ width: `${(boss.hp / boss.max) * 100}%` }} />
            </div>
          </div>
        )}
      </header>
      <Minimap game={game} />
      <button
        type="button"
        className="quest hud-object absolute text-left"
        onClick={() => game.open('journal')}
        aria-label={`冒険の記録 ${q.title} ${q.detail}`}
      >
        <div key={q.detail} className="quest-inner">
          <div className="flex items-center quest-title">
            <Icon name="scroll" />
            <b>{q.title}</b>
            <span />
          </div>
          <div className="flex items-center quest-task">
            <i />
            {q.detail}
          </div>
        </div>
      </button>
      <Controls game={game} />
      <Actions game={game} />
      {game.message && (
        <div key={game.message} className="notice absolute" role="status">
          {game.messageImage && <Icon name={game.messageImage} />}
          <span>{game.message}</span>
        </div>
      )}
    </div>
  );
}
