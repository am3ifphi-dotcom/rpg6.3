import { set, ui } from './store';
export type Act = 'atk' | 'dash' | 'skill' | 'ult' | 'heal' | 'act' | 'menu' | 'up' | 'down' | 'left' | 'right';
const MAP: Record<string, Act> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', KeyZ: 'atk', KeyJ: 'atk', Space: 'atk', KeyX: 'dash', KeyK: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'skill', KeyL: 'skill', KeyV: 'ult', KeyI: 'ult', KeyF: 'heal', KeyQ: 'heal', KeyH: 'heal', KeyE: 'act', Enter: 'act', Escape: 'menu', KeyM: 'menu', Tab: 'menu' };
class Input {
  held = new Set<Act>(); hit = new Set<Act>(); stick = { x: 0, y: 0 }; aim: { x: number; y: number } | null = null; any = 0; onAny: (() => void) | null = null; private gp: boolean[] = [];
  attach(cv: HTMLElement) {
    window.addEventListener('keydown', e => { const a = MAP[e.code]; if (a) { if (e.code !== 'KeyM' || true) e.preventDefault(); if (!e.repeat) this.press(a); this.aim = null; } this.any++; this.onAny?.(); });
    window.addEventListener('keyup', e => { const a = MAP[e.code]; if (a) this.held.delete(a); }); window.addEventListener('blur', () => this.held.clear());
    cv.addEventListener('pointerdown', e => { this.any++; this.onAny?.(); if (e.pointerType === 'touch') { set({ touch: true }); if (ui.dialog) this.press('act', true); return; } const r = cv.getBoundingClientRect(); this.aim = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; this.press(e.button === 2 ? 'dash' : 'atk'); });
    window.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') { this.held.delete('atk'); this.held.delete('dash'); } }); cv.addEventListener('pointermove', e => { if (this.aim && e.pointerType !== 'touch') { const r = cv.getBoundingClientRect(); this.aim = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; } }); cv.addEventListener('contextmenu', e => e.preventDefault());
  }
  press(a: Act, tap = false) { this.held.add(a); this.hit.add(a); if (tap) setTimeout(() => this.held.delete(a), 60); }
  release(a: Act) { this.held.delete(a); }
  poll() { const g = navigator.getGamepads?.()[0]; if (!g) return; const B: [number, Act][] = [[0, 'atk'], [1, 'dash'], [2, 'atk'], [3, 'skill'], [4, 'heal'], [5, 'ult'], [9, 'menu'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']]; for (const [i, a] of B) { const p = !!g.buttons[i]?.pressed; if (p && !this.gp[i]) { this.press(a); this.any++; this.onAny?.(); this.aim = null; } if (!p && this.gp[i]) this.held.delete(a); this.gp[i] = p; } const x = g.axes[0] || 0, y = g.axes[1] || 0; if (Math.hypot(x, y) > .25) this.stick = { x, y }; else if (this.gpS) this.stick = { x: 0, y: 0 }; this.gpS = Math.hypot(x, y) > .25; }
  private gpS = false;
  dir(): { x: number; y: number } { let x = (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0), y = (this.held.has('down') ? 1 : 0) - (this.held.has('up') ? 1 : 0); if (!x && !y) { x = this.stick.x; y = this.stick.y; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y }; }
  took(a: Act) { if (this.hit.has(a)) { this.hit.delete(a); return true; } return false; }
}
export const inp = new Input();
