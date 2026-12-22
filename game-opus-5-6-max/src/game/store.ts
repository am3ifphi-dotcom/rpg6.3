import { useSyncExternalStore } from 'react';

export interface Dialog { name: string; por: number; text: string; n: number; done: boolean }
export interface UI {
  scene: 'load' | 'title' | 'intro' | 'game' | 'over' | 'end'; load: number; loadMsg: string; px: number; err: string;
  hp: number; mhp: number; mp: number; mmp: number; lv: number; exp: number; nexp: number; atk: number; flask: number; mflask: number; ult: number; ultName: string; hud: boolean;
  boss: null | { name: string; sub: string; hp: number }; area: null | { name: string; sub: string; k: number }; bossCard: null | { name: string; sub: string; k: number };
  dialog: null | Dialog; prompt: string; menu: boolean; tab: number; toast: null | { t: string; s: string; k: number }; bars: boolean; caption: string; save: boolean; sel: number;
  items: Record<string, number>; charms: string[]; areaId: string; mx: number; my: number; quest: string; touch: boolean; vol: number; mute: boolean; credits: boolean; lvup: number; combo: number; time: number; kills: number;
}
export const ui: UI = {
  scene: 'load', load: 0, loadMsg: '', px: 2, err: '', hp: 100, mhp: 100, mp: 50, mmp: 50, lv: 1, exp: 0, nexp: 40, atk: 10, flask: 3, mflask: 3, ult: 0, ultName: '', hud: false,
  boss: null, area: null, bossCard: null, dialog: null, prompt: '', menu: false, tab: 0, toast: null, bars: false, caption: '', save: false, sel: 0,
  items: {}, charms: [], areaId: 'palm', mx: 0, my: 0, quest: '', touch: false, vol: .7, mute: false, credits: false, lvup: 0, combo: 0, time: 0, kills: 0,
};
let ver = 0; const subs = new Set<() => void>();
export function set(p: Partial<UI>) { let ch = false; for (const k in p) { const kk = k as keyof UI; if (ui[kk] !== p[kk]) { (ui as unknown as Record<string, unknown>)[k] = p[kk]; ch = true; } } if (ch) { ver++; subs.forEach(f => f()); } }
export function useUI(): UI { useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb); }; }, () => ver); return ui; }
