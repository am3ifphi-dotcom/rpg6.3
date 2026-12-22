// 入力と UI ストア
import { useSyncExternalStore } from "react";

export type Action = "up" | "down" | "left" | "right" | "attack" | "dash" | "s1" | "s2" | "s3" | "s4" | "ult" | "potion" | "interact" | "menu" | "map";

const KEYS: Record<string, Action> = {
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  KeyJ: "attack", KeyZ: "attack", KeyK: "dash", KeyX: "dash", ShiftLeft: "dash", ShiftRight: "dash",
  KeyU: "s1", Digit1: "s1", KeyI: "s2", Digit2: "s2", KeyO: "s3", Digit3: "s3", KeyL: "s4", KeyP: "s4", Digit4: "s4",
  KeyR: "ult", Digit5: "ult", KeyQ: "potion", KeyE: "interact", Enter: "interact", Space: "interact",
  Escape: "menu", Tab: "menu", KeyM: "map",
};

class Input {
  private codes = new Set<string>();
  private touch = new Set<Action>();
  private pad = new Set<Action>();
  private pressed = new Set<Action>();
  stick = { x: 0, y: 0 };
  /** クリックした画面座標(内部解像度) */
  aim: { x: number; y: number } | null = null;

  constructor() {
    window.addEventListener("keydown", (e) => {
      const a = KEYS[e.code];
      if (!a) return;
      if (e.target instanceof HTMLInputElement) return;
      e.preventDefault();
      if (!e.repeat) this.pressed.add(a);
      this.codes.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.codes.delete(e.code));
    window.addEventListener("blur", () => {
      this.codes.clear();
      this.touch.clear();
      this.stick = { x: 0, y: 0 };
    });
  }
  down(a: Action) {
    if (this.touch.has(a) || this.pad.has(a)) return true;
    for (const c of this.codes) if (KEYS[c] === a) return true;
    return false;
  }
  hit(a: Action) {
    return this.pressed.has(a);
  }
  consume(a: Action) {
    this.pressed.delete(a);
  }
  press(a: Action) {
    this.pressed.add(a);
    this.touch.add(a);
  }
  release(a: Action) {
    this.touch.delete(a);
  }
  vector() {
    let x = (this.down("right") ? 1 : 0) - (this.down("left") ? 1 : 0);
    let y = (this.down("down") ? 1 : 0) - (this.down("up") ? 1 : 0);
    if (!x && !y) {
      x = this.stick.x;
      y = this.stick.y;
      const gp = navigator.getGamepads?.()[0];
      if (!x && !y && gp) {
        x = Math.abs(gp.axes[0]) > 0.2 ? gp.axes[0] : 0;
        y = Math.abs(gp.axes[1]) > 0.2 ? gp.axes[1] : 0;
      }
    }
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    return { x, y };
  }
  poll() {
    const gp = navigator.getGamepads?.()[0];
    if (!gp) return;
    const map: [number, Action][] = [[0, "attack"], [0, "interact"], [1, "dash"], [2, "s1"], [3, "s2"], [4, "s3"], [5, "s4"], [7, "ult"], [6, "potion"], [9, "menu"], [8, "map"], [12, "up"], [13, "down"], [14, "left"], [15, "right"]];
    for (const [b, a] of map) {
      const on = gp.buttons[b]?.pressed;
      if (on && !this.pad.has(a)) {
        this.pad.add(a);
        this.pressed.add(a);
      } else if (!on) this.pad.delete(a);
    }
  }
  end() {
    this.pressed.clear();
    this.aim = null;
  }
}

export const input = new Input();

// ====================== UI ストア ======================
export interface HudState {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  exp: number;
  nextExp: number;
  level: number;
  gold: number;
  potions: number;
  atk: number;
  def: number;
  weapon: number;
  ult: number;
  cores: { forest: boolean; fire: boolean; ice: boolean };
  cd: { bolt: number; heal: number; flame: number; frost: number; dash: number };
  playTime: number;
}
export interface DialogueState {
  speaker: string;
  portrait: string | null;
  text: string;
  shown: number;
  choices: string[] | null;
  choiceIndex: number;
}
export type MenuTab = "status" | "skills" | "map" | "journal" | "travel" | "settings";

export interface UIState {
  screen: "title" | "prologue" | "play" | "ending";
  loading: boolean;
  hud: HudState;
  dialogue: DialogueState | null;
  boss: { name: string; title: string; hp: number; maxHp: number; phase: number } | null;
  bossIntro: { name: string; title: string; key: number } | null;
  letterbox: boolean;
  banner: { title: string; sub: string; key: number } | null;
  quest: string;
  region: string;
  prompt: string | null;
  toasts: { id: number; text: string; color: string }[];
  menu: MenuTab | null;
  gameOver: boolean;
  fade: boolean;
  bigText: { title: string; sub: string; color: string; key: number } | null;
  settings: { shake: boolean; tilt: boolean; bloom: boolean };
  lores: string[];
}

const initialHud: HudState = {
  hp: 100, maxHp: 100, mp: 40, maxMp: 40, exp: 0, nextExp: 30, level: 1, gold: 0, potions: 3, atk: 10, def: 0, weapon: 0, ult: 0,
  cores: { forest: false, fire: false, ice: false }, cd: { bolt: 0, heal: 0, flame: 0, frost: 0, dash: 0 }, playTime: 0,
};

function loadSettings() {
  try {
    const s = JSON.parse(localStorage.getItem("astra-settings") ?? "null");
    if (s) return s as UIState["settings"];
  } catch {
    /* ignore */
  }
  return { shake: true, tilt: true, bloom: true };
}

class Store {
  private listeners = new Set<() => void>();
  private state: UIState = {
    screen: "title", loading: false, hud: initialHud, dialogue: null, boss: null, bossIntro: null, letterbox: false, banner: null,
    quest: "", region: "", prompt: null, toasts: [], menu: null, gameOver: false, fade: false, bigText: null, settings: loadSettings(), lores: [],
  };
  get = () => this.state;
  set(patch: Partial<UIState>) {
    let changed = false;
    for (const k in patch) if (!Object.is(patch[k as keyof UIState], this.state[k as keyof UIState])) changed = true;
    if (!changed) return;
    this.state = { ...this.state, ...patch };
    if (patch.settings) localStorage.setItem("astra-settings", JSON.stringify(patch.settings));
    this.listeners.forEach((l) => l());
  }
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
}

export const ui = new Store();
export function useUI<K extends keyof UIState>(key: K): UIState[K] {
  return useSyncExternalStore(ui.subscribe, () => ui.get()[key]);
}
