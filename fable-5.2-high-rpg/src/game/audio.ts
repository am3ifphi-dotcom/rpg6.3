// WebAudio チップチューン: 矩形波リード + 三角波ベース + アルペジオ + ノイズドラム + エコー
let ac: AudioContext | null = null;
let master: GainNode, bus: GainNode, sfx: GainNode, noiseBuf: AudioBuffer;
let muted = false;

interface Song { bpm: number; chords: string[]; lead: string; drum?: number; arp?: number; wave?: OscillatorType; tr?: number; bassLong?: boolean }
const SONGS: Record<string, Song> = {
  title: { bpm: 74, chords: 'Am F C G Am F G E'.split(' '), wave: 'square', bassLong: true, arp: 1,
    lead: 'e5:6 a5:2 g5:4 e5:4 f5:6 e5:2 c5:8 e5:6 g5:2 c6:4 b5:4 d6:8 b5:4 g5:4 e5:6 a5:2 c6:4 b5:4 a5:6 g5:2 f5:8 g5:4 a5:4 b5:4 d6:4 e6:12 _:4' },
  field: { bpm: 108, chords: 'C G Am F C G F G'.split(' '), wave: 'square', arp: 1, drum: 1,
    lead: 'e5:4 g5:4 c6:6 b5:2 d6:4 b5:4 g5:8 a5:4 c6:4 e6:6 d6:2 c6:4 a5:4 f5:8 e5:4 g5:4 c6:6 d6:2 e6:4 d6:4 b5:8 a5:4 c6:4 f6:4 e6:4 d6:12 _:4' },
  forest: { bpm: 84, chords: 'Dm A# F C Dm A# A A'.split(' '), wave: 'triangle', arp: 2, bassLong: true,
    lead: 'a5:8 f5:4 d5:4 d5:4 f5:4 a#5:8 a5:8 c6:4 a5:4 g5:12 e5:4 a5:8 f5:4 d5:4 d5:4 f5:4 d6:8 c#6:8 e6:4 c#6:4 a5:12 _:4' },
  desert: { bpm: 98, chords: 'E F E F Am G F E'.split(' '), wave: 'square', arp: 1, drum: 1,
    lead: 'e5:4 f5:2 g#5:2 a5:4 g#5:4 f5:6 e5:2 c5:8 e5:4 g#5:2 b5:2 c6:4 b5:4 a5:6 g#5:2 f5:8 a5:4 c6:4 e6:6 d6:2 d6:4 b5:4 g5:8 c6:4 a5:4 f5:4 a5:4 g#5:12 _:4' },
  summit: { bpm: 68, chords: 'Am Em F C Dm Am E E'.split(' '), wave: 'triangle', arp: 2, bassLong: true,
    lead: 'e6:8 c6:4 a5:4 b5:8 g5:8 a5:4 c6:4 f6:8 e6:12 g5:4 f6:8 d6:4 a5:4 c6:8 a5:8 b5:4 e6:4 g#6:8 e6:12 _:4' },
  battle: { bpm: 152, chords: 'Am F G Am Am F G E'.split(' '), wave: 'square', arp: 1, drum: 2,
    lead: 'a5:2 a5:2 c6:2 e6:2 a5:2 c6:2 e6:4 f6:4 e6:2 c6:2 a5:4 c6:4 g5:2 b5:2 d6:2 g6:2 f6:2 d6:2 b5:4 a5:8 e6:4 c6:4 a5:2 a5:2 c6:2 e6:2 a6:4 g6:2 e6:2 f6:4 a6:4 g6:2 f6:2 e6:4 d6:2 e6:2 f6:2 g6:2 a6:2 b6:2 g6:4 g#6:8 e6:4 b5:4' },
  boss: { bpm: 166, chords: 'Dm A# C Dm Gm A# A A'.split(' '), wave: 'sawtooth', arp: 1, drum: 2,
    lead: 'd5:2 d5:2 f5:2 a5:2 d6:4 a5:4 a#5:6 a5:2 f5:4 d5:4 c5:2 e5:2 g5:2 c6:2 e6:4 d6:4 d6:8 a5:4 f5:4 g5:2 a#5:2 d6:2 g6:2 f6:4 d6:4 f6:4 d6:4 a#5:4 d6:4 e6:2 c#6:2 a5:2 c#6:2 e6:2 g6:2 e6:4 a6:8 e6:4 c#6:4' },
  final: { bpm: 176, tr: 2, chords: 'Dm A# C Dm Gm A# A A'.split(' '), wave: 'sawtooth', arp: 1, drum: 2,
    lead: 'd5:2 d5:2 f5:2 a5:2 d6:4 a5:4 a#5:6 a5:2 f5:4 d5:4 c5:2 e5:2 g5:2 c6:2 e6:4 d6:4 d6:8 a5:4 f5:4 g5:2 a#5:2 d6:2 g6:2 f6:4 d6:4 f6:4 d6:4 a#5:4 d6:4 e6:2 c#6:2 a5:2 c#6:2 e6:2 g6:2 e6:4 a6:8 e6:4 c#6:4' },
};
const NOTE: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function midi(n: string) {
  const m = /^([a-g])(#?)(\d)$/.exec(n);
  if (!m) return -1;
  return 12 * (parseInt(m[3]) + 1) + NOTE[m[1]] + (m[2] ? 1 : 0);
}
const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
function chord(c: string): number[] {
  const m = /^([A-G])(#?)(m?)$/.exec(c)!;
  const root = 48 + NOTE[m[1].toLowerCase()] + (m[2] ? 1 : 0);
  return [root, root + (m[3] ? 3 : 4), root + 7];
}
interface Parsed { s: Song; len: number; lead: Array<[number, number] | undefined>; ch: number[][] }
const parsed = new Map<string, Parsed>();
function parse(name: string): Parsed {
  let p = parsed.get(name);
  if (p) return p;
  const s = SONGS[name], lead: Array<[number, number] | undefined> = [];
  let pos = 0;
  for (const tok of s.lead.split(' ')) {
    const [n, l] = tok.split(':'), len = parseInt(l);
    if (n !== '_') lead[pos] = [midi(n), len];
    pos += len;
  }
  p = { s, len: s.chords.length * 16, lead, ch: s.chords.map(chord) };
  parsed.set(name, p);
  return p;
}

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.55;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp); comp.connect(ac.destination);
    bus = ac.createGain(); bus.gain.value = 0.5; bus.connect(master);
    const delay = ac.createDelay(1); delay.delayTime.value = 0.29;
    const fb = ac.createGain(); fb.gain.value = 0.32;
    const wet = ac.createGain(); wet.gain.value = 0.3;
    bus.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(master);
    sfx = ac.createGain(); sfx.gain.value = 0.7; sfx.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(tick, 40);
    if (wantSong) { const w = wantSong; wantSong = ''; playMusic(w); }
  } catch { ac = null; }
}
export function toggleMute() { muted = !muted; if (ac) master.gain.setTargetAtTime(muted ? 0 : 0.55, ac.currentTime, 0.05); return muted; }

function tone(type: OscillatorType, f: number, t: number, dur: number, vol: number, dest: AudioNode, slide?: number) {
  if (!ac || f <= 0) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + 0.03);
}
function noise(t: number, dur: number, vol: number, dest: AudioNode, lp = 6000, lpEnd?: number, hp = 0) {
  if (!ac) return;
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = hp ? 'highpass' : 'lowpass'; f.frequency.setValueAtTime(hp || lp, t);
  if (lpEnd) f.frequency.exponentialRampToValueAtTime(lpEnd, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(t, Math.random()); s.stop(t + dur + 0.03);
}

// ---- シーケンサ ----
let cur: Parsed | null = null, curName = '', wantSong = '', step = 0, nextT = 0, songGain: GainNode | null = null;
export function playMusic(name: string) {
  if (!ac) { wantSong = name; return; }
  if (name === curName) return;
  if (songGain) { const g = songGain; g.gain.setTargetAtTime(0, ac.currentTime, 0.15); setTimeout(() => g.disconnect(), 1200); }
  curName = name;
  if (!name) { cur = null; songGain = null; return; }
  cur = parse(name); step = 0; nextT = ac.currentTime + 0.25;
  songGain = ac.createGain(); songGain.gain.value = 1; songGain.connect(bus);
}
function tick() {
  if (!ac || !cur || !songGain) return;
  if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.18) {
    sched(cur, step, nextT, songGain);
    nextT += 60 / cur.s.bpm / 4;
    step = (step + 1) % cur.len;
  }
}
function sched(p: Parsed, st: number, t: number, out: AudioNode) {
  const s = p.s, sd = 60 / s.bpm / 4, tr = s.tr || 0, ch = p.ch[(st >> 4) % p.ch.length], b = st & 15;
  const ld = p.lead[st];
  if (ld) {
    tone(s.wave || 'square', freq(ld[0] + tr), t, sd * ld[1] * 0.95, s.wave === 'triangle' ? 0.2 : 0.085, out);
    tone('triangle', freq(ld[0] + tr - 12), t, sd * ld[1] * 0.9, 0.06, out);
  }
  if (s.bassLong) { if (b === 0) tone('triangle', freq(ch[0] - 12 + tr), t, sd * 15, 0.2, out); if (b === 8) tone('triangle', freq(ch[2] - 12 + tr), t, sd * 7, 0.1, out); }
  else if (b % 4 === 0 || b === 6 || b === 14) tone('triangle', freq(ch[0] - 12 + tr + (b === 14 ? 7 : 0)), t, sd * 1.8, 0.2, out);
  if (s.arp === 1 && b % 2 === 0) tone('square', freq(ch[[0, 1, 2, 1][(b >> 1) & 3]] + 12 + tr + (b >= 8 ? 12 : 0)), t, sd * 1.6, 0.028, out);
  if (s.arp === 2) tone('sine', freq(ch[[0, 2, 1, 2][b & 3]] + 12 + tr + ((b >> 2) & 1 ? 12 : 0)), t, sd * 3, 0.05, out);
  if (s.drum) {
    if (b === 0 || b === 8 || (s.drum === 2 && b === 10)) tone('sine', 130, t, 0.12, 0.4, out, 40);
    if (b === 4 || b === 12) noise(t, 0.1, s.drum === 2 ? 0.16 : 0.08, out, 5000);
    if (s.drum === 2 && b % 2 === 0) noise(t, 0.03, 0.04, out, 0, undefined, 7000);
  }
}

// ---- 効果音 ----
export function se(name: string) {
  if (!ac) return;
  const t = ac.currentTime + 0.005;
  switch (name) {
    case 'cur': tone('square', 880, t, 0.05, 0.08, sfx); break;
    case 'ok': tone('square', 660, t, 0.06, 0.1, sfx); tone('square', 990, t + 0.06, 0.1, 0.1, sfx); break;
    case 'no': tone('square', 330, t, 0.1, 0.1, sfx, 200); break;
    case 'txt': tone('square', 520 + Math.random() * 60, t, 0.025, 0.035, sfx); break;
    case 'step': noise(t, 0.04, 0.03, sfx, 900); break;
    case 'slash': noise(t, 0.14, 0.3, sfx, 9000, 800); tone('sawtooth', 900, t, 0.1, 0.06, sfx, 200); break;
    case 'hit': noise(t, 0.16, 0.4, sfx, 2500, 200); tone('square', 160, t, 0.14, 0.2, sfx, 50); break;
    case 'crit': noise(t, 0.25, 0.5, sfx, 6000, 150); tone('square', 220, t, 0.2, 0.25, sfx, 40); tone('square', 1320, t, 0.12, 0.08, sfx); break;
    case 'magic': for (let i = 0; i < 6; i++) tone('triangle', 500 * Math.pow(1.19, i), t + i * 0.045, 0.14, 0.14, sfx); break;
    case 'fire': noise(t, 0.6, 0.35, sfx, 400, 5000); tone('sawtooth', 90, t, 0.5, 0.18, sfx, 300); break;
    case 'heal': [72, 76, 79, 84, 88].forEach((m, i) => tone('sine', freq(m), t + i * 0.07, 0.25, 0.16, sfx)); break;
    case 'boom': noise(t, 1.1, 0.7, sfx, 3000, 60); tone('sine', 110, t, 0.9, 0.5, sfx, 25); break;
    case 'charge': tone('sawtooth', 110, t, 0.9, 0.12, sfx, 1400); tone('square', 220, t, 0.9, 0.05, sfx, 2800); break;
    case 'roar': tone('sawtooth', 140, t, 0.8, 0.25, sfx, 55); noise(t, 0.8, 0.3, sfx, 700, 200); break;
    case 'star': for (let i = 0; i < 8; i++) tone('square', 1800 - i * 150, t + i * 0.03, 0.08, 0.06, sfx); break;
    case 'die': noise(t, 0.5, 0.3, sfx, 4000, 100); tone('square', 400, t, 0.45, 0.1, sfx, 40); break;
    case 'enc': for (let i = 0; i < 4; i++) { tone('square', 300 + i * 120, t + i * 0.09, 0.09, 0.12, sfx, 600 + i * 150); } noise(t + 0.36, 0.3, 0.2, sfx, 8000, 400); break;
    case 'chest': [67, 72, 76].forEach((m, i) => tone('square', freq(m), t + i * 0.08, 0.14, 0.1, sfx)); break;
    case 'lvup': [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => tone('square', freq(m), t + i * 0.06, 0.16, 0.1, sfx)); break;
    case 'win': {
      const seq: [number, number, number][] = [[72, 0, .12], [72, .14, .12], [72, .28, .12], [72, .42, .3], [68, .78, .3], [70, 1.14, .3], [72, 1.5, .2], [70, 1.74, .1], [72, 1.88, .9]];
      for (const [m, d, l] of seq) { tone('square', freq(m), t + d, l, 0.11, sfx); tone('triangle', freq(m - 12), t + d, l, 0.16, sfx); tone('square', freq(m - 5), t + d, l, 0.05, sfx); }
      break;
    }
    case 'crystal': [84, 91, 96, 103].forEach((m, i) => tone('sine', freq(m), t + i * 0.09, 0.5, 0.12, sfx)); break;
  }
}
