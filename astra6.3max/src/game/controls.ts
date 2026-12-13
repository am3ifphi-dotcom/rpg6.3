import type { Game } from './game';
import type { WorldRenderer } from './renderer';
import type { Point } from './world';

const bindings: Record<string, string> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyJ: 'blade',
  KeyZ: 'blade',
  Digit1: 'blade',
  KeyK: 'magic',
  KeyX: 'magic',
  Digit2: 'magic',
  KeyL: 'wing',
  ShiftLeft: 'wing',
  ShiftRight: 'wing',
  Space: 'wing',
  KeyC: 'wing',
  Digit3: 'wing',
  KeyQ: 'potion',
  Digit4: 'potion',
  KeyB: 'inventory',
  KeyI: 'inventory',
  KeyM: 'map',
  KeyE: 'interact',
  Enter: 'interact',
  Escape: 'settings',
  KeyH: 'journal',
};

export function bindControls(canvas: HTMLCanvasElement, stick: HTMLElement, g: Game, renderer: WorldRenderer) {
  let gesture: (Point & { id: number; drag: boolean }) | undefined;
  let tabbed = false;
  const events = new AbortController();
  const opt = { signal: events.signal };
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return;
      if (e.key === 'Tab') tabbed = true;
      if (tabbed && (e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLButtonElement) return;
      const key = bindings[e.code];
      if (!key) return;
      e.preventDefault();
      if (e.repeat) return;
      g.sound.unlock();
      if (g.panel) {
        if (key === 'settings' || key === g.panel) g.close();
        else if (key === 'interact' || e.code === 'Space') {
          if (g.panel === 'talk') g.nextLine();
          else if (g.panel === 'journal') g.guide();
          else if (g.panel !== 'restart') g.close();
        }
        return;
      }
      switch (key) {
        case 'interact':
          g.interact();
          break;
        case 'settings':
        case 'inventory':
        case 'map':
        case 'journal':
          g.open(key);
          break;
        case 'blade':
          g.keys.add(key);
          g.use('blade');
          break;
        case 'magic':
        case 'wing':
        case 'potion':
          g.use(key);
          break;
        default:
          g.steer(key);
      }
    },
    opt
  );
  window.addEventListener(
    'keyup',
    (e) => {
      g.keys.delete(bindings[e.code]);
    },
    opt
  );
  window.addEventListener(
    'pointerdown',
    () => {
      tabbed = false;
      g.sound.unlock();
    },
    { ...opt, capture: true }
  );
  // A nearby interaction may replace the key guide before the pointer lifts.
  const release = () => {
    g.holdAttack = false;
    g.heldDirection = '';
  };
  window.addEventListener('pointerup', release, opt);
  window.addEventListener('pointercancel', release, opt);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (gesture || e.button !== 0 || g.panel) return;
      canvas.setPointerCapture(e.pointerId);
      gesture = { x: e.clientX, y: e.clientY, id: e.pointerId, drag: false };
    },
    opt
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!gesture) {
        if (e.pointerType === 'mouse')
          canvas.style.cursor = g.hitTest(renderer.toWorld({ x: e.clientX, y: e.clientY })) ? 'pointer' : 'default';
        return;
      }
      if (e.pointerId !== gesture.id || g.panel) return;
      const dx = e.clientX - gesture.x;
      const dy = e.clientY - gesture.y;
      const len = Math.hypot(dx, dy);
      if (len > 9) gesture.drag = true;
      if (gesture.drag) {
        const scale = Math.min(1, 31 / (len || 1));
        stick.style.cssText = `display:block;left:${gesture.x}px;top:${gesture.y}px;--dx:${dx * scale}px;--dy:${dy * scale}px;`;
        g.joystick = len > 6 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
      }
    },
    opt
  );
  const cancelGesture = () => {
    gesture = undefined;
    g.joystick = { x: 0, y: 0 };
    stick.style.display = 'none';
  };
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (gesture?.id !== e.pointerId) return;
      if (!gesture.drag) g.tap(renderer.toWorld(gesture));
      cancelGesture();
    },
    opt
  );
  canvas.addEventListener('pointercancel', cancelGesture, opt);
  canvas.addEventListener('lostpointercapture', cancelGesture, opt);
  const leave = () => {
    cancelGesture();
    g.clearInput();
    g.save();
  };
  window.addEventListener('blur', leave, opt);
  window.addEventListener('pagehide', leave, opt);
  document.addEventListener(
    'visibilitychange',
    () => {
      g.sound.visibility(document.hidden);
      if (document.hidden) leave();
    },
    opt
  );
  return () => events.abort();
}
