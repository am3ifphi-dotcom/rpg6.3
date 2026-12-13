import type { Zone } from './world';
import type { Settings } from './story';

const tones = {
  select: [740, 988],
  close: [660, 440],
  talk: [554, 740],
  heal: [523, 659, 784, 1047],
  loot: [659, 988, 1319, 1568],
  warp: [330, 494, 659, 988, 1318],
  cast: [392, 587, 784, 1175],
  hurt: [147, 73],
  hit: [196, 98],
  fall: [220, 196, 165, 110],
  victory: [392, 523, 659, 784, 988, 1047, 1318, 1568],
  error: [196, 165],
  warn: [220, 233],
  roar: [146, 122, 98, 82, 73, 61],
};
type Sound = keyof typeof tones | 'slash' | 'dash' | 'step';
const chords = [
  [50, 57, 62, 66, 69, 76, 78, 81],
  [45, 57, 61, 64, 69, 71, 76, 81],
  [47, 54, 62, 66, 69, 74, 78, 81],
  [43, 55, 59, 62, 69, 74, 78, 79],
  [40, 52, 59, 64, 67, 71, 74, 76],
  [47, 54, 62, 66, 69, 74, 78, 81],
  [43, 55, 59, 62, 69, 71, 74, 79],
  [45, 52, 61, 64, 69, 71, 76, 81],
];
const melody = [
  6, 0, 5, 4, 3, 0, 2, 0, 4, 0, 3, 0, 2, 0, 0, 0, 3, 0, 4, 5, 6, 0, 7, 0, 6, 0, 4, 0, 0, 0, 3, 0, 5, 0, 3, 0, 4, 0, 5,
  6, 5, 4, 3, 0, 0, 0, 2, 0, 3, 0, 4, 5, 6, 0, 3, 0, 4, 0, 0, 0, 0, 0, 5, 0,
];

export class Soundtrack {
  private ctx?: AudioContext;
  private bus?: GainNode;
  private musicBus?: GainNode;
  private ambience?: GainNode;
  private location?: Zone;
  private next = 0;
  private beat = 0;
  private noise?: AudioBuffer;
  settings: Settings;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.bus = ctx.createGain();
      this.bus.gain.value = 0.46;
      this.bus.connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(this.bus);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.32, ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      this.ambience = ctx.createGain();
      this.ambience.gain.value = 0;
      wind.buffer = this.noise;
      wind.loop = true;
      wind.playbackRate.value = 0.11;
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      wind.connect(filter).connect(this.ambience).connect(this.bus);
      wind.start();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }

  visibility(hidden: boolean) {
    if (hidden) void this.ctx?.suspend().catch(() => {});
    else if (this.ctx) this.unlock();
  }

  private note(
    hz: number,
    t: number,
    duration: number,
    amplitude: number,
    music = false,
    attack = 0.008,
    type: OscillatorType = 'sine'
  ) {
    const ctx = this.ctx!;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = type;
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(amplitude, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    tone.connect(gain);
    gain.connect(music ? this.musicBus! : this.bus!);
    tone.start(t);
    tone.stop(t + duration + 0.01);
  }

  play(name: Sound) {
    const ctx = this.ctx;
    if (!ctx || !this.settings.sound) return;
    const t = ctx.currentTime;
    if (name === 'slash' || name === 'dash' || name === 'step') {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const step = name === 'step';
      source.buffer = this.noise!;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(step ? 520 : name === 'slash' ? 4600 : 1800, t);
      filter.frequency.exponentialRampToValueAtTime(190, t + (step ? 0.055 : 0.18));
      gain.gain.setValueAtTime(step ? 0.06 : 0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + (step ? 0.075 : 0.26));
      source.connect(filter).connect(gain).connect(this.bus!);
      source.start();
      return;
    }
    const bright = ['warp', 'loot', 'heal', 'victory', 'cast'].includes(name);
    const harsh = ['hurt', 'hit', 'warn', 'fall'].includes(name);
    tones[name].forEach((freq, i) => {
      if (name === 'roar') {
        this.note(freq, t + 0.11 * i, 1.15, 0.17, false, 0.07, 'triangle');
        this.note(freq * 1.5, t + 0.11 * i, 0.82, 0.084, false, 0.1, 'triangle');
        return;
      }
      const at = t + i * (name === 'victory' ? 0.14 : bright ? 0.085 : 0.052);
      this.note(freq, at, bright ? 0.8 : 0.24, harsh ? 0.16 : 0.085, false, 0.006, harsh ? 'triangle' : 'sine');
      if (bright) this.note(freq * 2, at, 0.42, 0.026);
    });
  }

  // Schedule the next few notes rather than relying on animation frame timing.
  update(zone: Zone) {
    if (!this.ctx || !this.musicBus) return;
    const t = this.ctx.currentTime;
    const place = this.settings.sound ? zone : undefined;
    if (place !== this.location && this.ambience) {
      this.location = place;
      const volume = { sanctum: 0.045, grove: 0.018, cavern: 0.03, sky: 0.05 };
      this.ambience.gain.setTargetAtTime(place ? volume[place] : 0, t, 0.45);
    }
    const level = this.settings.music ? 0.64 : 0;
    if (Math.abs(this.musicBus.gain.value - level) > 0.002) this.musicBus.gain.setTargetAtTime(level, t, 0.08);
    if (!this.settings.music) return;
    if (this.next < t) this.next = t + 0.02;
    const tense = zone === 'sky';
    const shift = tense ? -5 : zone === 'cavern' ? -2 : zone === 'grove' ? 3 : 0;
    while (this.next < t + 0.12) {
      const step = this.beat++ % 64;
      const chord = chords[Math.floor(step / 8)];
      const f = (index: number) => 440 * Math.pow(2, (chord[index] - 69 + shift) / 12);
      const at = this.next;
      if (step % 8 === 0) {
        this.note(f(0), at, 4.6, 0.095, true, 0.3, 'triangle');
        this.note(f(1), at, 3.8, 0.053, true, 0.55);
      }
      const string = f([1, 3, 4, 2, 5, 3, 4, 2][step % 8]);
      this.note(string, at, 1.75, 0.052, true, 0.012, 'triangle');
      if (melody[step]) {
        const bell = f(melody[step]);
        this.note(bell, at, 1.95, 0.088, true, 0.035);
        this.note(bell * 2.005, at, 0.87, 0.022, true, 0.017);
        this.note(bell, at + 0.28, 1.55, 0.024, true, 0.08);
      }
      this.next += tense ? 0.205 : 0.355;
    }
  }

  dispose() {
    void this.ctx?.close().catch(() => {});
  }
}
