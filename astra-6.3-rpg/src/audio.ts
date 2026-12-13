export type Score = 'title' | 'meadow' | 'forest' | 'relics' | 'citadel' | 'battle' | 'finale' | 'ending'
export type Cue = 'move' | 'ok' | 'back' | 'deny' | 'coin' | 'page' | 'loot' | 'fight' | 'slash' | 'hit' | 'block' | 'cast' | 'heal' | 'win' | 'lost' | 'portal'

const themes: Record<Score, { root: number; beat: number; chords: number[]; song: number[] }> = {
  title:   { root: 62, beat: .34, chords: [0, 4, 5, 2, 3, 0, 3, 4], song: [9, 11, 14, 13, 12, 11, 9, 8, 7, 9, 11, 14, 16, 15, 14, 11] },
  meadow:  { root: 65, beat: .28, chords: [0, 3, 0, 4, 5, 3, 1, 4], song: [7, 9, 11, 8, 9, 14, 13, 11, 12, 14, 16, 14, 10, 12, 11, 8] },
  forest:  { root: 62, beat: .4, chords: [1, 5, 3, 4, 1, 5, 3, 2], song: [8, 12, 14, 16, 17, 14, 13, 11, 12, 15, 16, 12, 14, 10, 11, 9] },
  relics:  { root: 60, beat: .285, chords: [5, 4, 3, 2, 5, 1, 3, 4], song: [12, 9, 11, 8, 10, 7, 9, 11, 14, 16, 15, 12, 10, 12, 13, 15] },
  citadel: { root: 64, beat: .42, chords: [3, 5, 3, 4, 3, 0, 1, 4], song: [14, 12, 9, 7, 10, 14, 15, 18, 17, 14, 16, 14, 12, 10, 11, 8] },
  battle:  { root: 60, beat: .157, chords: [5, 3, 4, 2, 5, 1, 3, 4], song: [12, 12, 14, 12, 11, 13, 16, 15, 14, 16, 15, 12, 10, 14, 13, 8] },
  finale:  { root: 59, beat: .149, chords: [5, 1, 2, 3, 5, 3, 4, 2], song: [9, 12, 15, 12, 11, 13, 17, 14, 16, 14, 17, 15, 13, 15, 16, 9] },
  ending:  { root: 65, beat: .36, chords: [0, 3, 5, 4, 3, 4, 0, 0], song: [9, 11, 14, 12, 16, 14, 13, 11, 10, 12, 15, 13, 14, 11, 9, 7] },
}

const sounds: Record<Cue, number[]> = {
  move: [81], ok: [74, 81, 86], back: [76, 69], deny: [52, 51], coin: [86, 93], page: [79],
  fight: [45, 57, 60, 61], loot: [72, 76, 79, 84, 88], slash: [89, 68, 49], hit: [46, 35, 28],
  block: [74, 57, 69], cast: [59, 62, 66, 69, 74, 78, 81, 86], heal: [72, 79, 76, 83, 79, 86],
  win: [62, 66, 69, 74, 69, 74, 78, 81, 86], lost: [61, 60, 57, 52, 45], portal: [62, 69, 73, 74, 78, 81, 85, 86, 90],
}

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

// A look-ahead sequencer keeps the score in time independently of the render rate.
export class Soundtrack {
  private ctx?: AudioContext
  private music?: GainNode
  private effects?: GainNode
  private echo?: DelayNode
  private position = 0
  private next = 0
  private tune: Score = 'title'
  private timer?: number
  private enabled = false
  private bgm = 5
  private se = 6

  get playing() { return this.enabled && !!this.ctx }

  start() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = this.ctx = new AudioContext()
      const bus = c.createGain()
      bus.gain.value = .66
      bus.connect(c.destination)
      this.music = c.createGain()
      this.effects = c.createGain()
      this.music.connect(bus)
      this.effects.connect(bus)
      this.echo = c.createDelay()
      this.echo.delayTime.value = .31
      const feedback = c.createGain()
      feedback.gain.value = .22
      this.echo.connect(feedback).connect(this.echo)
      feedback.connect(bus)
      this.music.connect(this.echo)
      this.timer = window.setInterval(() => this.sequence(), 85)
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    this.enabled = true
    this.volume(this.bgm, this.se)
    this.sequence()
  }

  mute() {
    this.enabled = false
    this.volume(this.bgm, this.se)
  }

  suspend(hidden: boolean) {
    if (!this.ctx) return
    if (hidden) void this.ctx.suspend().catch(() => {})
    else if (this.enabled) void this.ctx.resume().catch(() => {})
  }

  close() {
    window.clearInterval(this.timer)
    void this.ctx?.close()
    this.ctx = undefined
    this.next = 0
  }

  volume(bgm: number, se: number) {
    this.bgm = bgm
    this.se = se
    if (!this.ctx) return
    this.music?.gain.setTargetAtTime(this.enabled ? this.bgm / 10 : 0, this.ctx.currentTime, .04)
    this.effects?.gain.setTargetAtTime(this.enabled ? this.se / 10 : 0, this.ctx.currentTime, .015)
  }

  theme(tune: Score) {
    if (tune === this.tune) return
    this.next = (this.ctx?.currentTime ?? 0) + .32
    this.position = 0
    this.tune = tune
  }

  private tone(bus: GainNode, start: number, pitch: number, length: number, level: number, type: OscillatorType, attack = .007, slide = 0) {
    const ctx = this.ctx!
    const wave = ctx.createOscillator()
    const env = ctx.createGain()
    wave.type = type
    wave.frequency.setValueAtTime(pitch, start)
    if (slide) wave.frequency.exponentialRampToValueAtTime(slide, start + length * .72)
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(level, start + attack)
    env.gain.exponentialRampToValueAtTime(.0001, start + length)
    wave.connect(env).connect(bus)
    wave.start(start)
    wave.stop(start + length + .02)
  }

  cue(name: Cue) {
    if (!this.ctx || !this.effects || !this.se || !this.enabled) return
    const time = this.ctx.currentTime
    const heavy = name === 'hit' || name === 'slash' || name === 'block'
    const airy = name === 'page' || name === 'move'
    const pace = heavy ? .024 : name === 'lost' ? .19 : sounds[name].length > 4 ? .093 : .054
    const len = airy ? .108 : heavy ? .2 : pace * 7
    sounds[name].forEach((key, i) => {
      const k = hz(key)
      this.tone(this.effects!, time + pace * i, k, len, airy ? .073 : .15, heavy ? 'sawtooth' : 'triangle', .004, heavy ? k * .3 : 0)
      if (!heavy && !airy) this.tone(this.effects!, time + pace * i, k * 2.01, len * .8, .043, 'sine')
    })
  }

  private sequence() {
    const ctx = this.ctx
    const bus = this.music
    if (!ctx || !bus || !this.enabled || !this.bgm || ctx.state === 'suspended') return
    const { root, beat, chords, song } = themes[this.tune]
    const battle = this.tune === 'battle' || this.tune === 'finale'
    const note = (d: number) => hz(root + Math.floor(d / 7) * 12 + [0, 2, 4, 5, 7, 9, 11][(d % 7 + 7) % 7])
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + .015
    while (this.next < ctx.currentTime + .23) {
      const t = this.next
      const i = this.position % 8
      const chord = chords[Math.floor(this.position / 8) % 8]
      const melody = song[Math.floor(this.position / 4) % 16]
      if (i === 0 || (battle && i === 4)) {
        this.tone(bus, t, note(chord - 14), beat * 9, .165, 'triangle', .04)
        for (const d of [0, 2, 4]) this.tone(bus, t, note(chord + d - 7) * 1.002, beat * 12, .068, 'sine', beat * 1.4)
      }
      const arp = chord + [-7, -3, 0, 2, 4, 2, 0, -3][i]
      this.tone(bus, t, note(arp), beat * 4.3, battle ? .13 : .106, 'triangle')
      this.tone(bus, t, note(arp) * 2.001, beat * 2, .028, 'sine')
      if (i % 4 === 0 || (i === 7 && this.position % 16 === 7)) {
        const pitch = note(i === 7 ? melody - 1 : melody)
        this.tone(bus, t, pitch, beat * (i === 7 ? 1.6 : 6), .109, 'sine', .062)
        this.tone(bus, t, pitch * 1.003, beat * 4, .044, 'triangle', .084)
      }
      if (battle && i % 2 === 0) this.tone(bus, t, i % 4 ? 300 : 125, .22, .19, 'triangle', .005, 41)
      this.next += beat
      this.position++
    }
  }
}