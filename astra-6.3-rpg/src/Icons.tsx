// Pixel glyphs share a 24-unit grid to stay sharp at small sizes.
const glyphs = {
  mute: 'M1 9h5V7h2V5h2V3h2v18h-2v-2H8v-2H6v-2H1z M14 7h2v2h-2z M16 9h2v2h-2z M18 11h2v2h-2z M20 13h2v2h-2z M22 15h2v2h-2z M14 15h2v2h-2z M16 13h2v2h-2z M20 9h2v2h-2z M22 7h2v2h-2z',
  sound: 'M1 9h5V7h2V5h2V3h2v18h-2v-2H8v-2H6v-2H1z M14 8h2v2h2v4h-2v2h-2v-2h2v-4h-2z M17 4h2v2h2v2h2v8h-2v2h-2v2h-2v-2h2v-2h2V8h-2V6h-2z',
  expand: 'M2 2h8v2H4v6H2z M14 2h8v8h-2V4h-6z M2 14h2v6h6v2H2z M20 14h2v8h-8v-2h6z',
  shrink: 'M8 2h2v8H2V8h6z M14 2h2v6h6v2h-8z M2 14h8v8H8v-6H2z M14 14h8v2h-6v6h-2z',
  menu: 'M2 4h20v2H2z M2 11h20v2H2z M2 18h20v2H2z',
  close: 'M4 4h3v3H4z M7 7h3v3H7z M10 10h4v4h-4z M14 14h3v3h-3z M17 17h3v3h-3z M4 17h3v3H4z M7 14h3v3H7z M14 7h3v3h-3z M17 4h3v3h-3z',
  left: 'M7 10h2V8h2V6h2V4h3v16h-3v-2h-2v-2H9v-2H7z',
  right: 'M17 10h-2V8h-2V6h-2V4H8v16h3v-2h2v-2h2v-2h2z',
  down: 'M4 8h16v3h-2v2h-2v2h-2v2h-4v-2H8v-2H6v-2H4z',
  skip: 'M2 5h2v2h3v2h2v2h2v2H9v2H7v2H4v2H2z M12 5h2v2h3v2h2v2h2v2h-2v2h-2v2h-3v2h-2z',
  diamond: 'M11 1h2v4h2v3h2v2h3v4h-3v2h-2v3h-2v4h-2v-4H9v-3H7v-2H4v-4h3V8h2V5h2z',
  sword: 'M17 2h5v5h-2v2h-2v2h-2v2h-2v2h-3v2h2v3h-3v-2H8v-2H6v-2H4v-3h3v2h2v-3h2V8h2V6h2V4h2z M5 16h3v3H6v2H4v1H2v-3h1v-1h2z',
  skill: 'M12 0h2v4h2v4h4v2h4v2h-4v2h-4v4h-2v4h-2v-4h-2v-4H6v-2H2v-2h4V8h4V4h2z M2 16h2v2h2v2H4v2H2v-2H0v-2h2z M21 1h2v3h-2z',
  guard: 'M9 2h6v2h4v1h3v8h-2v3h-2v2h-2v2h-2v2h-4v-2H8v-2H6v-2H4v-3H2V5h3V4h4z M12 5v14h2v-2h2v-2h2v-3h1V7h-4V5z',
  bag: 'M8 2h8v3h-1v2h1v2h2v2h2v3h2v5h-2v2H4v-2H2v-5h2v-3h2V9h2V7h1V5H8z M10 5v3h4V5z M11 11v3H8v2h3v3h2v-3h3v-2h-3v-3z',
  check: 'M1 12h3v2h2v2h2v2h2v-3h2v-3h2V9h2V6h2V3h4v3h-2v3h-2v3h-2v3h-2v3h-2v3H7v-2H5v-2H3v-2H1z',
}
export type SymbolName = keyof typeof glyphs

export function Icon({ name, className = '' }: { name: SymbolName; className?: string }) {
  return <svg className={`icon ${className}`} viewBox="0 0 24 24" shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={glyphs[name]} /></svg>
}

export function Compass({ className = '' }: { className?: string }) {
  return <svg className={`compass ${className}`} viewBox="0 0 48 48" aria-hidden="true">
    <g fill="#be8a3e" stroke="#fce3a1" strokeWidth="1.2">
      <circle cx="24" cy="24" r="15.5" fill="none" />
      <path d="M24 0l3.4 16 9-4.4-4.4 9L48 24l-16 3.4 4.4 9-9-4.4L24 48l-3.4-16-9 4.4 4.4-9L0 24l16-3.4-4.4-9 9 4.4z" />
      <path fill="#40c4f4" d="m24 10 8 14-8 14-8-14z" />
      <path fill="#d7fcff" stroke="none" d="m24 12 1 12h-8z" />
    </g>
  </svg>
}

export function Wing() {
  return <svg className="wing" viewBox="0 0 50 30" aria-hidden="true">
    <g stroke="#fff0ab" strokeWidth=".7" fill="#e6b352">
      <path d="M49 15 37 12l-5-9-5 9C19 12 13 9 2 3c4 7 9 10 15 12-1 1-5 0-8 0 3 3 9 4 14 3l-6 4c4 0 7 0 11-3l4 8 5-9z" />
      <path fill="#fff3b1" d="M2 3c10 5 15 7 25 9l1 2C16 13 9 11 2 3z" />
      <path fill="#724526" d="m32 5 6 10-6 10-6-10z" />
      <path fill="#84efff" d="m32 10 3 5-3 5-3-5z" />
    </g>
  </svg>
}