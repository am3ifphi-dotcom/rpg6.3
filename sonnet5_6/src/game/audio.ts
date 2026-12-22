// WebAudio による生成BGM & 効果音
const NOTE: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const midi = (s: string) => {
  const m = /^([A-G]#?)(\d)$/.exec(s);
  return m ? NOTE[m[1]] + (Number(m[2]) + 1) * 12 : 0;
};
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const CH: Record<string, number[]> = {
  Am: [57, 60, 64], F: [53, 57, 60], C: [48, 52, 55], G: [55, 59, 62], Dm: [50, 53, 57], Bb: [58, 62, 65], Gm: [55, 58, 62],
  Em: [52, 55, 59], D: [50, 54, 57], Bm: [59, 62, 66], "F#m": [54, 57, 61], A: [57, 61, 64], E: [52, 56, 59], "C#": [49, 53, 56],
  Cm: [48, 51, 55], Ab: [56, 60, 63], Fm: [53, 56, 60], Eb: [51, 55, 58], B: [59, 63, 66],
};

interface Track {
  bpm: number;
  chords: string[];
  melody: string[];
  lead: "flute" | "square" | "bell" | "saw";
  arp: "harp" | "bell" | "fast" | "none";
  bass: "long" | "pulse" | "drive";
  drums: 0 | 1 | 2;
  choir?: boolean;
}

const TRACKS: Record<string, Track> = {
  title: {
    bpm: 70, lead: "bell", arp: "harp", bass: "long", drums: 0, choir: true,
    chords: ["Am", "F", "C", "G", "Am", "F", "Dm", "E"],
    melody: ["E5 . . . A5 . . .", "C6 . B5 . A5 . . .", "G5 . . . E5 . G5 .", "D5 . . . . . . .", "E5 . . . A5 . B5 .", "C6 . . . D6 . C6 .", "D6 . . . F6 . E6 .", "G#5 . . . B5 . . ."],
  },
  village: {
    bpm: 90, lead: "flute", arp: "harp", bass: "pulse", drums: 0,
    chords: ["C", "G", "Am", "Em", "F", "C", "F", "G"],
    melody: ["E5 . G5 . C6 . B5 A5", "G5 . . . D5 . G5 .", "A5 . C6 . E6 . D6 C6", "B5 . . . G5 . . .", "A5 . F5 . C6 . A5 .", "G5 . E5 . C5 . E5 G5", "F5 . A5 . C6 . A5 F5", "G5 . . . - . . ."],
  },
  forest: {
    bpm: 76, lead: "bell", arp: "harp", bass: "long", drums: 0, choir: true,
    chords: ["Dm", "Bb", "F", "C", "Dm", "Gm", "Bb", "A"],
    melody: ["D5 . . F5 . . A5 .", "F5 . . . D5 . . .", "A5 . . C6 . . A5 .", "G5 . . . . . E5 .", "F5 . . A5 . . D6 .", "A#5 . . . G5 . . .", "F5 . D5 . A#4 . D5 .", "C#5 . . . E5 . . ."],
  },
  fire: {
    bpm: 112, lead: "square", arp: "none", bass: "drive", drums: 1,
    chords: ["Em", "C", "D", "Bm", "Em", "C", "Am", "B"],
    melody: ["E5 . B5 . E6 . D6 .", "C6 . . . G5 . C6 .", "D6 . A5 . F#5 . A5 .", "B5 . . . F#5 . . .", "E6 . D6 . B5 . G5 .", "E6 . . . C6 . G5 .", "A5 . C6 . E6 . A6 .", "F#6 . . . D#6 . . ."],
  },
  ice: {
    bpm: 64, lead: "bell", arp: "bell", bass: "long", drums: 0, choir: true,
    chords: ["F#m", "D", "A", "E", "F#m", "D", "Bm", "C#"],
    melody: ["C#6 . . . . . A5 .", "F#5 . . . A5 . . .", "E6 . . . C#6 . . .", "B5 . . . . . . .", "A5 . . . C#6 . F#6 .", "E6 . . . D6 . . .", "D6 . . . B5 . F#5 .", "G#5 . . . . . . ."],
  },
  tree: {
    bpm: 82, lead: "flute", arp: "harp", bass: "long", drums: 0, choir: true,
    chords: ["G", "D", "Em", "C", "G", "D", "C", "D"],
    melody: ["D5 . G5 . B5 . D6 .", "C#6 . . . A5 . . .", "B5 . . . G5 . E5 .", "E5 . G5 . C6 . . .", "D6 . B5 . G5 . B5 .", "A5 . . . F#5 . A5 .", "G5 . . . E6 . D6 .", "D6 . . . . . . ."],
  },
  boss: {
    bpm: 150, lead: "saw", arp: "fast", bass: "drive", drums: 2,
    chords: ["Am", "Am", "F", "G", "Am", "Am", "Dm", "E"],
    melody: ["A5 . E5 A5 . E5 C6 B5", "A5 . E5 A5 . B5 C6 D6", "F6 . . E6 . . C6 .", "D6 . . B5 . . G5 .", "A5 . C6 . E6 . A6 .", "G6 . E6 . C6 . A5 .", "F6 . . . D6 . A5 .", "G#5 . B5 . D6 . E6 ."],
  },
  final: {
    bpm: 158, lead: "saw", arp: "fast", bass: "drive", drums: 2, choir: true,
    chords: ["Cm", "Ab", "Eb", "Bb", "Fm", "Ab", "G", "G"],
    melody: ["G5 . C6 . D#6 . D6 C6", "D#6 . . . C6 . . .", "G6 . . . D#6 . A#5 .", "F6 . . . D6 . . .", "F6 . G#5 . C6 . F6 .", "D#6 . C6 . G#5 . C6 .", "D6 . . . B5 . . .", "D6 . D#6 . F6 . G6 ."],
  },
  ending: {
    bpm: 74, lead: "flute", arp: "harp", bass: "long", drums: 0, choir: true,
    chords: ["C", "G", "Am", "Em", "F", "C", "Dm", "G"],
    melody: ["E5 . . . G5 . C6 .", "B5 . . . D6 . . .", "C6 . . . A5 . E5 .", "G5 . . . . . . .", "A5 . . . C6 . F6 .", "E6 . . . C6 . G5 .", "F5 . A5 . D6 . C6 .", "B5 . . . . . - ."],
  },
};

type OscOpts = { attack?: number; release?: number; detune?: number; lp?: number; wet?: number; glide?: number; vib?: number };

class AudioEngine {
  private ctx: AudioContext | null = null;
  private music!: GainNode;
  private sfxBus!: GainNode;
  private trackBus!: GainNode;
  private reverbIn!: GainNode;
  private noiseBuf!: AudioBuffer;
  private current: string | null = null;
  private wanted: string | null = null;
  private timer = 0;
  private step = 0;
  private next = 0;
  musicVol = 0.7;
  sfxVol = 0.8;

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem("astra-volume") ?? "null");
      if (s) {
        this.musicVol = s.m;
        this.sfxVol = s.s;
      }
    } catch {
      /* ignore */
    }
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.connect(comp);
    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(comp);
    this.trackBus = ctx.createGain();
    this.trackBus.connect(this.music);
    const conv = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.6);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    conv.buffer = ir;
    this.reverbIn = ctx.createGain();
    this.reverbIn.gain.value = 0.5;
    this.reverbIn.connect(conv);
    conv.connect(this.music);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.setVolume(this.musicVol, this.sfxVol);
    if (ctx.state === "suspended") void ctx.resume();
    this.timer = window.setInterval(() => this.schedule(), 30);
    if (this.wanted) {
      const w = this.wanted;
      this.wanted = null;
      this.play(w);
    }
  }

  setVolume(m: number, s: number) {
    this.musicVol = m;
    this.sfxVol = s;
    if (this.ctx) {
      this.music.gain.value = m * 0.55;
      this.sfxBus.gain.value = s * 0.6;
    }
    localStorage.setItem("astra-volume", JSON.stringify({ m, s }));
  }

  destroy() {
    window.clearInterval(this.timer);
  }

  play(name: string | null) {
    if (!this.ctx) {
      this.wanted = name;
      return;
    }
    if (name === this.current) return;
    const ctx = this.ctx;
    const old = this.trackBus;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
    window.setTimeout(() => old.disconnect(), 2500);
    this.trackBus = ctx.createGain();
    this.trackBus.gain.setValueAtTime(0, ctx.currentTime);
    this.trackBus.gain.setTargetAtTime(1, ctx.currentTime + 0.2, 0.5);
    this.trackBus.connect(this.music);
    this.current = name;
    this.step = 0;
    this.next = ctx.currentTime + 0.15;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.current || ctx.state !== "running") return;
    const tr = TRACKS[this.current];
    if (!tr) return;
    const sixteenth = 60 / tr.bpm / 4;
    if (this.next < ctx.currentTime - 0.5) this.next = ctx.currentTime + 0.05;
    while (this.next < ctx.currentTime + 0.18) {
      this.playStep(tr, this.step, this.next, sixteenth);
      this.next += sixteenth;
      this.step = (this.step + 1) % (tr.chords.length * 16);
    }
  }

  private playStep(tr: Track, step: number, t: number, s16: number) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chord = CH[tr.chords[bar]];
    const bus = this.trackBus;
    if (s === 0) {
      for (const n of chord) {
        this.osc("sawtooth", hz(n), t, s16 * 16, 0.035, { attack: 0.5, release: 0.7, detune: -7, lp: 900, wet: 0.6 }, bus);
        this.osc("sawtooth", hz(n), t, s16 * 16, 0.035, { attack: 0.5, release: 0.7, detune: 8, lp: 900, wet: 0.6 }, bus);
      }
      if (tr.choir) this.osc("triangle", hz(chord[0] + 24), t, s16 * 16, 0.03, { attack: 1, release: 1, vib: 5, wet: 1 }, bus);
    }
    const root = chord[0] - 12;
    if (tr.bass === "long" && s === 0) this.osc("triangle", hz(root), t, s16 * 14, 0.16, { attack: 0.02, release: 0.3 }, bus);
    if (tr.bass === "pulse" && (s === 0 || s === 8 || s === 11)) this.osc("triangle", hz(s === 11 ? root + 7 : root), t, s16 * 3, 0.17, { attack: 0.01, release: 0.1 }, bus);
    if (tr.bass === "drive" && s % 2 === 0) {
      const n = s % 8 === 6 ? root + 12 : root;
      this.osc("sawtooth", hz(n), t, s16 * 1.6, 0.08, { attack: 0.005, release: 0.04, lp: 600 }, bus);
      this.osc("triangle", hz(n), t, s16 * 1.6, 0.11, { attack: 0.005, release: 0.04 }, bus);
    }
    const arpNotes = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[0] + 24, chord[1] + 24, chord[2] + 12, chord[0] + 24, chord[1] + 12];
    if (tr.arp === "harp" && s % 2 === 0) this.pluck(hz(arpNotes[(s / 2) % 8]), t, 0.055, bus);
    if (tr.arp === "bell" && s % 4 === 0) this.bell(hz(arpNotes[(s / 4 + bar) % 8] + 12), t, 0.025, bus);
    if (tr.arp === "fast") this.osc("square", hz(arpNotes[s % 8]), t, s16 * 0.8, 0.018, { attack: 0.003, release: 0.02, lp: 2500, wet: 0.2 }, bus);
    const mel = tr.melody[bar].split(" ");
    if (s % 2 === 0) {
      const tok = mel[s / 2];
      if (tok && tok !== "." && tok !== "-") {
        let len = 1;
        for (let k = s / 2 + 1; k < 8 && mel[k] === "."; k++) len++;
        const f = hz(midi(tok));
        const dur = len * s16 * 2;
        if (tr.lead === "flute") {
          this.osc("triangle", f, t, dur, 0.12, { attack: 0.06, release: 0.15, vib: 5.5, wet: 0.55 }, bus);
          this.osc("sine", f * 2, t, dur, 0.018, { attack: 0.08, release: 0.15, wet: 0.5 }, bus);
        } else if (tr.lead === "square") {
          this.osc("square", f, t, dur * 0.9, 0.045, { attack: 0.02, release: 0.08, lp: 2400, vib: 6, wet: 0.35 }, bus);
        } else if (tr.lead === "saw") {
          this.osc("sawtooth", f, t, dur * 0.95, 0.05, { attack: 0.01, release: 0.08, lp: 3200, detune: 6, wet: 0.3 }, bus);
          this.osc("square", f / 2, t, dur * 0.95, 0.025, { attack: 0.01, release: 0.08, lp: 1800 }, bus);
        } else {
          this.bell(f, t, 0.085, bus);
        }
      }
    }
    if (tr.drums) {
      if (s === 0 || s === 8 || (tr.drums === 2 && (s === 10 || s === 4))) this.kick(t, tr.drums === 2 ? 0.45 : 0.3, bus);
      if (s === 4 || s === 12) this.noise(t, 0.16, tr.drums === 2 ? 0.16 : 0.08, "bandpass", 1800, 0.8, bus);
      if (tr.drums === 2 ? s % 2 === 0 : s % 4 === 2) this.noise(t, 0.04, 0.05, "highpass", 7000, 1, bus);
      if (tr.drums === 2 && bar % 4 === 3 && s > 11) this.noise(t, 0.09, 0.09, "bandpass", 900 + (s - 12) * 200, 1.5, bus);
    }
  }

  private osc(type: OscillatorType, f: number, t: number, dur: number, vol: number, o: OscOpts, dest: AudioNode) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (o.glide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.glide), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const a = o.attack ?? 0.01;
    const r = o.release ?? 0.1;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(a, dur));
    g.gain.setTargetAtTime(vol * 0.7, t + a, dur * 0.5);
    g.gain.setTargetAtTime(0, t + dur, r / 3);
    let node: AudioNode = osc;
    if (o.lp) {
      const fl = ctx.createBiquadFilter();
      fl.type = "lowpass";
      fl.frequency.value = o.lp;
      osc.connect(fl);
      node = fl;
    }
    if (o.vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = o.vib;
      lg.gain.value = f * 0.006;
      l.connect(lg);
      lg.connect(osc.frequency);
      l.start(t + 0.1);
      l.stop(t + dur + r + 0.1);
    }
    node.connect(g);
    g.connect(dest);
    if (o.wet) {
      const w = ctx.createGain();
      w.gain.value = o.wet;
      g.connect(w);
      w.connect(this.reverbIn);
    }
    osc.start(t);
    osc.stop(t + dur + r + 0.1);
  }

  private pluck(f: number, t: number, vol: number, dest: AudioNode) {
    this.osc("triangle", f, t, 0.08, vol, { attack: 0.004, release: 0.7, wet: 0.5 }, dest);
    this.osc("sine", f * 2.001, t, 0.04, vol * 0.4, { attack: 0.004, release: 0.3, wet: 0.5 }, dest);
  }
  private bell(f: number, t: number, vol: number, dest: AudioNode) {
    this.osc("sine", f, t, 0.05, vol, { attack: 0.003, release: 1.8, wet: 0.9 }, dest);
    this.osc("sine", f * 2.76, t, 0.03, vol * 0.3, { attack: 0.003, release: 0.7, wet: 0.9 }, dest);
  }
  private kick(t: number, vol: number, dest: AudioNode) {
    this.osc("sine", 140, t, 0.12, vol, { attack: 0.002, release: 0.08, glide: 40 }, dest);
  }
  private noise(t: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q: number, dest: AudioNode, sweep?: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(freq, t);
    if (sweep) fl.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    fl.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(fl);
    fl.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  sfx(name: string) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime + 0.005;
    const d = this.sfxBus;
    const o = (type: OscillatorType, f: number, at: number, dur: number, vol: number, extra: OscOpts = {}) => this.osc(type, f, t + at, dur, vol, extra, d);
    const n = (at: number, dur: number, vol: number, type: BiquadFilterType, freq: number, sweep?: number, q = 1) => this.noise(t + at, dur, vol, type, freq, q, d, sweep);
    switch (name) {
      case "slash": n(0, 0.13, 0.3, "bandpass", 2600, 800, 1.4); break;
      case "slash3": n(0, 0.24, 0.4, "bandpass", 3600, 500, 1.2); o("triangle", 500, 0, 0.12, 0.1, { glide: 160 }); break;
      case "hit": n(0, 0.09, 0.45, "lowpass", 1600); o("square", 190, 0, 0.07, 0.16, { glide: 60 }); break;
      case "crit": n(0, 0.14, 0.55, "lowpass", 2600); o("square", 260, 0, 0.1, 0.2, { glide: 50 }); o("sine", 1400, 0, 0.1, 0.1, { release: 0.2 }); break;
      case "hurt": o("sawtooth", 300, 0, 0.18, 0.22, { glide: 80, lp: 1200 }); n(0, 0.12, 0.3, "lowpass", 900); break;
      case "dash": n(0, 0.2, 0.22, "bandpass", 600, 3200, 2); break;
      case "bolt": o("square", 520, 0, 0.18, 0.08, { glide: 1800, lp: 3000, wet: 0.4 }); o("sine", 1040, 0.02, 0.2, 0.1, { glide: 2200, wet: 0.6 }); break;
      case "explode": n(0, 0.6, 0.6, "lowpass", 1400, 80); o("sine", 110, 0, 0.4, 0.4, { glide: 30 }); break;
      case "boom": n(0, 1.2, 0.7, "lowpass", 900, 40); o("sine", 80, 0, 0.9, 0.55, { glide: 24 }); break;
      case "heal": [72, 76, 79, 84, 88].forEach((m, i) => this.bell(hz(m), t + i * 0.07, 0.12, d)); break;
      case "flame": n(0, 0.7, 0.45, "bandpass", 300, 2400, 0.7); o("sawtooth", 90, 0, 0.5, 0.18, { glide: 220, lp: 800 }); break;
      case "frost": for (let i = 0; i < 10; i++) this.bell(hz(84 + ((i * 5) % 17)), t + i * 0.045, 0.06, d); n(0, 0.8, 0.14, "highpass", 5000); break;
      case "ult": o("sawtooth", 80, 0, 1.0, 0.25, { glide: 900, lp: 2400, wet: 0.6 }); o("square", 160, 0, 1.0, 0.08, { glide: 1800, lp: 3000 }); n(0.9, 1.4, 0.7, "lowpass", 3000, 60); [60, 67, 72, 76, 84].forEach((m) => o("sawtooth", hz(m), 0.95, 0.9, 0.06, { lp: 2500, wet: 1, release: 0.8 })); break;
      case "levelup": [72, 76, 79, 84, 79, 84, 88].forEach((m, i) => o("square", hz(m), i * 0.075, 0.09, 0.07, { lp: 3000, wet: 0.4 })); break;
      case "pickup": o("square", 880, 0, 0.05, 0.08, { lp: 3000 }); o("square", 1320, 0.06, 0.09, 0.08, { lp: 3000, wet: 0.3 }); break;
      case "chest": [60, 64, 67, 72, 76].forEach((m, i) => o("triangle", hz(m), i * 0.09, 0.14, 0.16, { wet: 0.5 })); break;
      case "blip": o("square", 620 + Math.random() * 80, 0, 0.025, 0.035, { lp: 2200, release: 0.02 }); break;
      case "select": o("square", 740, 0, 0.04, 0.06, { lp: 3000 }); break;
      case "confirm": o("square", 660, 0, 0.06, 0.07, { lp: 3000 }); o("square", 990, 0.06, 0.1, 0.07, { lp: 3000, wet: 0.3 }); break;
      case "cancel": o("square", 440, 0, 0.08, 0.06, { glide: 220, lp: 2000 }); break;
      case "roar": o("sawtooth", 70, 0, 1.2, 0.3, { glide: 45, lp: 700, vib: 14, attack: 0.1, release: 0.4, wet: 0.8 }); o("sawtooth", 104, 0, 1.1, 0.18, { glide: 60, lp: 900, vib: 11, attack: 0.15, wet: 0.8 }); n(0, 1.3, 0.3, "bandpass", 420, 180, 0.8); break;
      case "core": [64, 71, 76, 80, 83, 88, 92, 95].forEach((m, i) => this.bell(hz(m), t + i * 0.11, 0.13, d)); o("triangle", hz(52), 0, 1.6, 0.14, { attack: 0.3, wet: 1 }); break;
      case "gate": n(0, 1.6, 0.4, "lowpass", 260, 90); o("sine", 55, 0, 1.4, 0.3, { vib: 9 }); [76, 83, 88].forEach((m, i) => this.bell(hz(m), t + 0.6 + i * 0.2, 0.1, d)); break;
      case "shrine": [67, 74, 79, 86].forEach((m, i) => this.bell(hz(m), t + i * 0.12, 0.12, d)); break;
      case "slam": n(0, 0.45, 0.6, "lowpass", 700, 60); o("sine", 90, 0, 0.3, 0.5, { glide: 30 }); break;
      case "shoot": o("triangle", 700, 0, 0.12, 0.08, { glide: 300, wet: 0.3 }); break;
      case "charge": o("sine", 200, 0, 0.7, 0.14, { glide: 1200, wet: 0.5, attack: 0.3 }); break;
      case "beam": o("sawtooth", 220, 0, 1.2, 0.18, { lp: 1800, vib: 30, wet: 0.5 }); n(0, 1.2, 0.2, "bandpass", 2000, 900, 3); break;
      case "whale":
        o("sine", 130, 0, 1.6, 0.22, { glide: 220, vib: 4, attack: 0.5, release: 0.8, wet: 1 });
        o("sine", 330, 0.5, 1.8, 0.09, { glide: 180, vib: 6, attack: 0.4, release: 1, wet: 1 });
        o("triangle", 98, 1.9, 1.6, 0.16, { glide: 72, vib: 3, attack: 0.3, release: 1, wet: 1 });
        break;
      case "warn": o("square", 1100, 0, 0.06, 0.05, { lp: 2500 }); o("square", 1100, 0.12, 0.06, 0.05, { lp: 2500 }); break;
    }
  }
}

export const audio = new AudioEngine();
