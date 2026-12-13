export type Act = 'left' | 'right' | 'up' | 'down' | 'ok' | 'cancel';
const MAP: Record<string, Act | 'mute'> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  KeyZ: 'ok', Enter: 'ok', Space: 'ok', KeyX: 'cancel', Escape: 'cancel', Backspace: 'cancel', KeyM: 'mute',
};
const held: Record<string, boolean> = {};
const edge: Record<string, boolean> = {};
let anyHit = false;
export const input = {
  down: (a: Act) => !!held[a],
  hit: (a: Act | 'mute') => !!edge[a],
  any: () => anyHit,
  press(a: string) { if (!held[a]) edge[a] = true; held[a] = true; anyHit = true; },
  release(a: string) { held[a] = false; },
  end() { for (const k in edge) edge[k] = false; anyHit = false; },
  clear() { for (const k in held) held[k] = false; },
};
export function bindKeys(onFirst: () => void) {
  const kd = (e: KeyboardEvent) => {
    const a = MAP[e.code];
    onFirst();
    if (a) { e.preventDefault(); if (!e.repeat) input.press(a); }
  };
  const ku = (e: KeyboardEvent) => { const a = MAP[e.code]; if (a) input.release(a); };
  const blur = () => input.clear();
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  window.addEventListener('blur', blur);
  return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); };
}
