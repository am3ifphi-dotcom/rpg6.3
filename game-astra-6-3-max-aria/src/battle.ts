import { enemies, maxHP, maxMP, power, type Progress } from './world'

export const techniques = {
  attack: { name: '攻撃', cost: 0, hint: '剣で攻撃し、ＭＰを２回復', color: '#fff1b1', length: .81 },
  guard: { name: '防御', cost: 0, hint: 'ダメージを軽減してＭＰを５回復。大技には反撃', color: '#76dcff', length: .61 },
  gale: { name: '蒼風斬', cost: 4, hint: '風をまとい、２倍の威力で斬り込む', color: '#6ffdeb', length: 1.04 },
  life: { name: '風の詩', cost: 5, hint: '癒やしの風でＨＰを６割回復', color: '#9cff9d', length: .95 },
  moon: { name: '月の詩', cost: 9, hint: '月光を放ち、敵に大ダメージ。ＨＰも少し回復', color: '#bdadff', length: 1.24 },
  star: { name: '星の詩', cost: 12, hint: '流星を呼び、４倍のダメージを与える', color: '#ffde74', length: 1.4 },
  herbs: { name: '薬草', cost: 0, hint: 'ＨＰを７０回復', color: '#8cffad', length: .88 },
  dew: { name: '星の雫', cost: 0, hint: 'ＭＰを１２回復', color: '#7dd9ff', length: .88 },
}
export type Technique = keyof typeof techniques
export const skills: Technique[] = ['gale', 'life', 'moon', 'star']
export const items = ['herbs', 'dew'] as const

export function unusable(p: Progress, technique: Technique) {
  if (techniques[technique].cost > p.mp) return true
  if (technique === 'herbs') return !p.herbs || p.hp === maxHP(p)
  if (technique === 'dew') return !p.dew || p.mp === maxMP(p)
  return technique === 'life' && p.hp === maxHP(p)
}

export function useItem(p: Progress, item: 'herbs' | 'dew') {
  if (item === 'herbs') p.hp = Math.min(maxHP(p), p.hp + 70)
  else p.mp = Math.min(maxMP(p), p.mp + 12)
  p[item]--
}

export type Effect = {
  action: Technique | 'enemy'
  name: string
  time: number
  length: number
  impact: number
  color: string
  guarded: boolean
  hit: number
  heal: number
  counter: number
}

// Duel has a private copy of the traveler's stats, committed only on victory.
export class Duel {
  readonly id: number
  readonly hero: Progress
  readonly foe: typeof enemies[number]
  hp: number
  turn = 1
  fx?: Effect
  result?: 'victory' | 'defeat'

  constructor(progress: Progress, id: number) {
    this.id = id
    this.foe = enemies[id]
    this.hp = this.foe.hp
    this.hero = { ...progress }
  }

  get heavy() { return this.turn % 3 === 0 }
  get intent() { return this.heavy ? this.foe.special : this.foe.normal }

  act(action: Technique) {
    const spec = techniques[action]
    const p = this.hero
    if (this.fx || this.result || unusable(p, action)) return
    const scale = { attack: 1, gale: 2.07, life: 0, star: 4.2, moon: 2.75, guard: 0, herbs: 0, dew: 0 }[action]
    let heal = 0
    if (action === 'life') heal = Math.ceil(maxHP(p) * .6)
    if (action === 'moon') heal = Math.ceil(maxHP(p) * .22)
    if (action === 'herbs') heal = 70
    if (action === 'dew') heal = Math.min(12, maxMP(p) - p.mp)
    else heal = Math.min(maxHP(p) - p.hp, heal)
    p.mp -= spec.cost
    this.fx = {
      action, name: spec.name, time: 0, length: spec.length, impact: spec.length * .41,
      color: spec.color, guarded: action === 'guard', heal, counter: 0,
      hit: Math.ceil((power(p) + this.turn % 3) * scale),
    }
  }

  private respond(guarded: boolean) {
    const length = this.heavy ? 1.21 : .9
    this.fx = {
      action: 'enemy', name: this.intent, time: 0, length, impact: length * .41,
      color: this.foe.color, guarded, heal: 0,
      hit: Math.round(this.foe.attack * (this.heavy ? 2.3 : 1) * (guarded ? .16 : 1)),
      counter: this.heavy && guarded ? Math.round(power(this.hero) * 1.8) : 0,
    }
  }

  private apply(fx: Effect) {
    const p = this.hero
    if (fx.action === 'enemy') {
      p.hp = Math.max(0, p.hp - fx.hit)
      this.hp = Math.max(0, this.hp - fx.counter)
    } else {
      this.hp = Math.max(0, this.hp - fx.hit)
      if (fx.action === 'herbs' || fx.action === 'dew') useItem(p, fx.action)
      else p.hp += fx.heal
      if (fx.action === 'attack') p.mp = Math.min(maxMP(p), p.mp + 2)
      if (fx.guarded) p.mp = Math.min(maxMP(p), p.mp + 5)
    }
  }

  tick(dt: number) {
    const fx = this.fx
    if (!fx) return
    const before = fx.time
    fx.time += dt
    if (before < fx.impact && fx.time >= fx.impact) {
      this.apply(fx)
      return 'impact'
    }
    if (fx.time < fx.length) return
    this.fx = undefined
    if (!this.hero.hp || !this.hp) {
      this.result = !this.hero.hp ? 'defeat' : 'victory'
      return this.result
    }
    if (fx.action !== 'enemy') {
      this.respond(fx.guarded)
      return 'enemy'
    }
    this.turn++
    return 'ready'
  }
}