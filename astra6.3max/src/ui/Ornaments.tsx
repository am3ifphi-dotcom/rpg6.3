import type { CSSProperties } from 'react';
import type { Game } from '../game/game';
import { cleared, quest, stats } from '../game/story';
import { artUrl } from '../game/paint';
import { areas, clamp } from '../game/world';

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return <img className={`pixel ${className}`} src={artUrl(name)} alt="" draggable={false} />;
}

export function Paints() {
  return (
    <svg className="pointer-events-none absolute size-0" aria-hidden="true">
      <defs>
        <linearGradient id="brass" x2="0.2" y2="1">
          <stop stopColor="#fff1ac" />
          <stop offset=".24" stopColor="#d99d4e" />
          <stop offset=".47" stopColor="#ffe8a0" />
          <stop offset=".72" stopColor="#ad702f" />
          <stop offset="1" stopColor="#efc26d" />
        </linearGradient>
        <linearGradient id="gilt" x1="0" x2=".75" y2=".85">
          <stop stopColor="#945428" />
          <stop offset=".24" stopColor="#f4c975" />
          <stop offset=".43" stopColor="#fff5bd" />
          <stop offset=".63" stopColor="#be8032" />
          <stop offset=".8" stopColor="#f2bd5c" />
          <stop offset="1" stopColor="#865022" />
        </linearGradient>
        <linearGradient id="enamel" x2="0" y2="1">
          <stop stopColor="#253758" />
          <stop offset=".22" stopColor="#152442" />
          <stop offset=".59" stopColor="#111a32" />
          <stop offset="1" stopColor="#080d1e" />
        </linearGradient>
        <linearGradient id="health" x2="0" y2="1">
          <stop stopColor="#ff9880" />
          <stop offset=".15" stopColor="#fa604a" />
          <stop offset=".44" stopColor="#eb4041" />
          <stop offset=".48" stopColor="#d62e36" />
          <stop offset=".84" stopColor="#bb1e36" />
          <stop offset="1" stopColor="#7a132f" />
        </linearGradient>
        <linearGradient id="mana" x2="0" y2="1">
          <stop stopColor="#95edff" />
          <stop offset=".15" stopColor="#50b4ff" />
          <stop offset=".44" stopColor="#3185f6" />
          <stop offset=".48" stopColor="#2263db" />
          <stop offset=".8" stopColor="#1a52b5" />
          <stop offset="1" stopColor="#23388c" />
        </linearGradient>
        <radialGradient id="inset">
          <stop offset=".68" stopColor="#030920" stopOpacity="0" />
          <stop offset="1" stopColor="#02081a" stopOpacity=".7" />
        </radialGradient>
        <linearGradient id="jewel" x2=".45" y2="1">
          <stop stopColor="#e5fffe" />
          <stop offset=".38" stopColor="#6ffaff" />
          <stop offset=".68" stopColor="#008ccf" />
          <stop offset="1" stopColor="#1844a8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Gauge({ value, max, mp }: { value: number; max: number; mp?: boolean }) {
  const fill = mp ? 'mana' : 'health';
  return (
    <g transform={`translate(98 ${mp ? 66 : 40})`}>
      <path d="M0 0H213L219 6V16L213 22H0Z" fill="#060a19" stroke="#010614" strokeWidth="4" />
      <path d="M0 0H213L219 6V16L213 22H0Z" fill="#211d35" stroke="url(#brass)" strokeWidth="1.6" />
      <clipPath id={`${fill}-clip`}>
        <path d="M0 2H212L217 7V15L212 20H0Z" />
      </clipPath>
      <g clipPath={`url(#${fill}-clip)`}>
        <rect className="meter" y="2" height="18" fill={`url(#${fill})`} width={217 * clamp(value / max, 0, 1)} />
        <path d="M0 8H217V10H0Z" fill="#ffffff" opacity=".09" />
        {[54, 108, 162].map((x) => (
          <path key={x} d={`M${x} 2v3m0 12v3`} stroke="#090b26" strokeWidth="1.25" opacity=".46" />
        ))}
      </g>
      <g className="gauge-text" fill="#fffce8" stroke="#161025" strokeWidth="2.2">
        <text x="12" y="16.5" fontSize="15">
          {mp ? 'MP' : 'HP'}
        </text>
        <text x="204" y="16.5" fontSize="16" textAnchor="end">
          {Math.ceil(value)} / {max}
        </text>
      </g>
    </g>
  );
}

export function Status({ game }: { game: Game }) {
  const p = game.p;
  const max = stats(p);
  return (
    <button
      type="button"
      className="status hud-object"
      onClick={() => game.open('inventory')}
      aria-label={`レオン レベル${max.level} HP ${p.hp}/${max.hp} MP ${Math.ceil(p.mp)}/${max.mp} ステータスを開く`}
    >
      <svg viewBox="0 0 338 109" aria-hidden="true">
        <path d="M49 7H311L319 15H325V21L331 27V77L313 95H49Z" fill="#080c1a" stroke="#070b17" strokeWidth="6" />
        <path
          d="M49 7H311L319 15H325V21L331 27V77L313 95H49Z"
          fill="url(#enamel)"
          stroke="url(#brass)"
          strokeWidth="2.8"
        />
        <path d="M68 11H308L327 30V75L311 91H68" fill="none" stroke="#ae7a43" strokeWidth="1" />
        <path d="M286 6H313L333 26V45L327 28L310 12Z" fill="url(#gilt)" stroke="#5b3726" />
        <path d="M308 7L328 27L324 23L333 21L320 9L319 18Z" fill="url(#brass)" />
        <path d="M311 95L331 75L324 76L311 89L293 95Z" fill="url(#brass)" />
        <text x="108" y="33.5" fontSize="20" letterSpacing="2" className="status-name" fill="#fff6d8">
          レオン
        </text>
        <path d="M188 25H258M220 23l3 2-3 2-3-2Z" fill="#967340" stroke="#997847" strokeWidth=".85" />
        <text
          x="309"
          y="32.5"
          fontSize="17.5"
          letterSpacing=".5"
          textAnchor="end"
          fill="#ffda7b"
          className="gauge-text"
        >
          Lv. {max.level}
        </text>
        <Gauge value={p.hp} max={max.hp} />
        <Gauge value={p.mp} max={max.mp} mp />
        <g transform="translate(53 52)">
          <circle r="50" stroke="#080a15" strokeWidth="3" fill="url(#gilt)" />
          <circle r="47.5" stroke="#66401f" strokeWidth="1.7" fill="#13233b" />
          <circle r="45.5" stroke="url(#brass)" strokeWidth="2.5" fill="#091227" />
          <clipPath id="portrait">
            <circle r="42" />
          </clipPath>
          <image
            className="pixel"
            clipPath="url(#portrait)"
            href={artUrl('leon-face')}
            x="-49"
            y="-48"
            width="96"
            height="96"
          />
          <circle r="42" fill="none" stroke="#ffe19a" strokeWidth="1.3" />
          {[-1, 1].map((s) => (
            <g key={s} transform={`scale(${s} 1)`}>
              <path d="M45 -19L53 0L45 18L47 3L43 0L47-4Z" fill="url(#brass)" stroke="#684122" />
              <path d="M4 43L22 42L35 34L31 42L16 48L8 48L22 50L10 54Z" fill="url(#brass)" stroke="#5d361c" />
              <path d="M-6 -47L0 -51L6 -47L0 -43Z" fill="url(#gilt)" />
            </g>
          ))}
          <path d="M0 36L12 45L0 56L-12 45Z" stroke="#442717" strokeWidth="1.6" fill="url(#brass)" />
          <path d="M0 39L7 46L0 52L-7 46Z" stroke="#55341f" strokeWidth="1" fill="url(#jewel)" />
          <path d="M0 40L-4 46H0Z" fill="#d3ffff" />
        </g>
      </svg>
    </button>
  );
}

const tickMarks = Array.from({ length: 48 }, (_, i) => (
  <path
    key={i}
    d={`M86 15V${i % 3 ? 17 : 18.6}`}
    transform={`rotate(${i * 7.5} 86 86)`}
    stroke={i % 3 ? '#a18652' : '#ffda84'}
    strokeWidth={i % 3 ? 0.85 : 1.25}
  />
));

const atMap = (x: number, y: number) => `translate(${86 + (x - 480) * 0.126} ${86 + (y - 330) * 0.16})`;

export function Minimap({ game }: { game: Game }) {
  const { p, facing, battle } = game;
  const target = quest(p).target;
  const angle = 90 + (Math.atan2(facing.y, facing.x) * 180) / Math.PI;
  return (
    <button
      type="button"
      aria-label="地図を開く (M)"
      className="mini-map hud-object"
      onClick={() => game.open('map')}
    >
      <svg viewBox="0 0 172 172" aria-hidden="true">
        <circle cx="86" cy="86" r="76" fill="#0b1324" stroke="#090b16" strokeWidth="6" />
        <circle cx="86" cy="86" r="75.6" fill="none" stroke="url(#gilt)" strokeWidth="3.5" />
        <circle cx="86" cy="86" r="72.5" fill="none" stroke="#ddad57" />
        {tickMarks}
        <clipPath id="miniclip">
          <circle cx="86" cy="86" r="66.5" />
        </clipPath>
        <image
          className="pixel"
          x="19"
          y="19"
          width="134"
          height="134"
          href={artUrl(`${p.zone}-map`)}
          clipPath="url(#miniclip)"
        />
        <circle cx="86" cy="86" r="66.5" fill="url(#inset)" stroke="url(#brass)" strokeWidth="1.7" />
        {areas[p.zone].map((o) => (
          <g key={o.id} transform={atMap(o.x, o.y)}>
            {o.id === 'altar' && target !== 'altar' && (
              <path d="M0 -7L4 -3V3L0 7L-4 3V-3Z" fill="url(#jewel)" stroke="#e5feff" strokeWidth="1.5" />
            )}
            {o.id === 'chest' && !p.chests.includes(p.zone) && (
              <image className="pixel" x="-6" y="-5" width="12" height="11" href={artUrl('chest')} />
            )}
            {o.id === 'lilia' && o.id !== target && <circle r="3.7" stroke="#003e37" fill="#87ffb6" />}
            {(o.id === target || (o.id === 'east' && target === 'west' && !cleared(p, 'cavern'))) && (
              <g className="map-quest">
                <path d="M0 -8L7 0L0 8L-7 0Z" stroke="#522616" strokeWidth="1.75" fill="#ffce23" />
                <path d="M0 -3.7V1.2M0 2.4V4" stroke="#582e13" strokeWidth="2" />
              </g>
            )}
          </g>
        ))}
        {battle.enemies.map((e) => (
          <circle
            key={e.id}
            transform={atMap(e.x, e.y)}
            r={e.kind === 'dragon' ? 6 : 3.5}
            fill="#ff4b4b"
            stroke="#721526"
            strokeWidth="1.5"
          />
        ))}
        <g transform={atMap(p.x, p.y)}>
          <circle className="map-pulse" r="8" fill="none" stroke="#a8fbff" strokeWidth="1.5" />
          <path
            d="M0 -9L7 7L0 4L-7 7Z"
            transform={`rotate(${angle})`}
            fill="#18c8ff"
            stroke="#fffef2"
            strokeWidth="2"
            strokeLinejoin="round"
            className="player-arrow"
          />
        </g>
        {[0, 90, 180, 270].map((rotation) => (
          <g key={rotation} transform={`rotate(${rotation} 86 86)`}>
            <path d="M67 11L77 12L86 3L95 12L105 11L95 15L86 20L77 15Z" fill="url(#brass)" stroke="#5c3b22" />
            {rotation !== 0 && <path d="M86 3L91 11L86 23L81 11Z" fill="url(#brass)" stroke="#60371d" />}
            {rotation !== 0 && <path d="M86 9L88.5 12L86 17L83.5 12Z" fill="#172539" />}
          </g>
        ))}
        <path d="M86 0L99 11L86 24L73 11Z" stroke="url(#brass)" strokeWidth="1.6" fill="#111627" />
        <text x="86" y="16.5" textAnchor="middle" fontFamily="serif" fontSize="13" fontWeight="bold" fill="#ffe49e">
          N
        </text>
      </svg>
      <kbd className="map-key">M</kbd>
    </button>
  );
}

export function Flourish() {
  return (
    <svg className="flourish" viewBox="0 0 85 22" aria-hidden="true">
      <path d="M0 11L59 10L66 11L59 12Z" fill="url(#brass)" />
      <path d="M27 11H51L61 6H70L76 11L70 16H61L51 11" fill="none" stroke="url(#gilt)" strokeWidth="1" />
      <path d="M52 11L60 8L68 11L60 14Z" fill="url(#brass)" />
      <path d="M76 2L78 8L85 11L78 14L76 20L73 14L67 11L73 8Z" fill="url(#brass)" />
      <path d="M76 7L79 11L76 15L73 11Z" fill="#fff8bd" />
    </svg>
  );
}

export function Frame({
  children,
  hue,
  className = '',
}: {
  children: React.ReactNode;
  hue: string;
  className?: string;
}) {
  return (
    <span className={`icon-frame ${className}`} style={{ '--hue': hue } as CSSProperties}>
      <svg viewBox="0 0 64 64" aria-hidden="true" className="absolute inset-0 size-full">
        <path fill="#0a0d1c" stroke="#070915" strokeWidth="2.5" d="M9 2H55L62 9V55L55 62H9L2 55V9Z" />
        <path
          fill="url(#enamel)"
          stroke="url(#brass)"
          strokeWidth="2.2"
          d="M10 3.5H54L60.5 10V54L54 60.5H10L3.5 54V10Z"
        />
        <path fill="none" stroke="#ab8855" strokeWidth=".9" d="M11 7H53L57 11V53L53 57H11L7 53V11Z" />
        {[0, 90, 180, 270].map((rot) => (
          <g key={rot} transform={`rotate(${rot} 32 32)`}>
            <path fill="url(#brass)" d="M2 16V7H5V4H8V2H18L10 5L5 10Z" />
            <path fill="#feec9b" d="M7 5L9 7L7 9L5 7Z" />
          </g>
        ))}
      </svg>
      <span className="icon-light" />
      {children}
    </span>
  );
}
