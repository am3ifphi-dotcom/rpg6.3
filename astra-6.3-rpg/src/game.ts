import { Soundtrack } from './audio'
import { clamp } from './art'
import { Duel, items, skills, techniques, unusable, useItem, type Technique } from './battle'
import type { SymbolName } from './Icons'
import {
  dragonTalk, enemies, epilogues, maxHP, maxMP, memories, newJourney, opening, oracleTalk,
  prizes, regions, resonance, startX, weapons, type Actor, type Line, type Progress,
} from './world'

type Panel = 'options' | 'help' | 'replace' | 'pause' | 'travel' | 'bag' | 'return' | 'shop' | 'abilities' | 'items' | 'retreat' | 'choice'
type Setting = 'bgm' | 'effects' | 'speed' | 'shake'
type Settings = { bgm: number; effects: number; speed: number; shake: boolean; muted: boolean }
export type Choice = {
  label: string
  run: () => void
  icon?: SymbolName
  note?: string
  detail?: string
  setting?: Setting
  disabled?: boolean
}
type Speech = {
  lines: Line[]
  page: number
  count: number
  after?: () => void
}

const saveKey = 'aria-of-the-skies:journey:1'
const prefsKey = 'aria-of-the-skies:options:1'
const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
const write = (key: string, entry: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(entry)); return true } catch { return false }
}

export const speedLabels = ['おそい', 'ふつう', 'はやい', '一瞬']
export const titleItems = ['はじめから', 'つづきから', 'オプション']

export class Adventure {
  readonly sound = new Soundtrack()
  settings: Settings = { bgm: 5, effects: 6, speed: 1, shake: true, muted: false, ...read(prefsKey, {}) }
  save = read<Progress | null>(saveKey, null)
  persisted = true
  p = newJourney()
  screen: 'title' | 'field' | 'ending' = 'title'
  panel: Panel | null = null
  cursor = this.save ? 1 : 0
  history: { panel: Panel | null; cursor: number }[] = []
  speech?: Speech
  battle?: Duel
  ending = -1
  notice = ''
  noticeTime = 0
  transition?: { time: number; kind: 'portal' | 'fight' | 'fade'; swap?: () => void }

  time = 0
  width = 600
  height = 336
  facing = 1
  moving = false
  target?: { at: number; actor?: Actor }
  private direction = 0
  private stepEnd = 0
  private stepDirection = 0
  private lastSave = 0
  private version = 0
  private listeners = new Set<() => void>()

  subscribe = (f: () => void) => {
    this.listeners.add(f)
    return () => { this.listeners.delete(f) }
  }
  snapshot = () => this.version
  notify() {
    this.version++
    this.listeners.forEach(f => f())
  }

  constructor() {
    if (this.save && (!regions[this.save.zone] || !Number.isFinite(this.save.x) || !Array.isArray(this.save.memories))) this.save = null
    this.cursor = this.save ? 1 : 0
    this.sound.volume(this.settings.bgm, this.settings.effects)
  }

  enableSound() {
    if (!this.settings.muted && !this.sound.playing) {
      this.sound.start()
      this.notify()
    }
  }
  toggleSound() {
    this.settings.muted = this.sound.playing
    if (this.settings.muted) this.sound.mute()
    else {
      this.sound.start()
      this.sound.cue('ok')
    }
    write(prefsKey, this.settings)
    this.notify()
  }
  setSetting(key: Setting, value: number) {
    const s = this.settings
    if (key === 'shake') s.shake = !s.shake
    else if (key === 'speed') s.speed = (value + speedLabels.length) % speedLabels.length
    else {
      s[key] = clamp(value, 0, 10)
      if (s[key] > 0 && s.muted) this.toggleSound()
      this.sound.volume(s.bgm, s.effects)
    }
    write(prefsKey, this.settings)
    this.sound.cue('move')
    this.notify()
  }

  store = () => {
    if (this.screen !== 'field') return
    this.save = this.p
    this.lastSave = this.time
    this.persisted = write(saveKey, this.p)
  }

  get region() { return regions[this.p.zone] }
  get endX() { const a = this.region.actors; return a[a.length - 1].x }
  get camera() {
    return Math.round(clamp(this.p.x - this.width * .38, startX - this.width * .3, this.endX - this.width * .71))
  }
  get canWalk() {
    return this.screen === 'field' && !this.panel && !this.speech && !this.battle && !this.transition
  }
  get actors() {
    return this.region.actors.filter(a => {
      if (a.kind === 'foe') return a.id >= this.p.wins && this.ending < 0 && this.panel !== 'choice'
      if (a.kind === 'chest') return !this.p.chests.includes(this.p.zone)
      return true
    })
  }
  get near() {
    return this.actors.find(a => Math.abs(this.p.x - a.x) < (a.kind === 'foe' ? 142 : 90))
  }
  get inBattleMenu() { return this.panel === 'abilities' || this.panel === 'items' }
  get paused() { return !!this.panel && !this.inBattleMenu }
  get locked() { return !!(this.transition || this.battle?.fx) }
  get isPrologue() { return this.speech?.lines === opening }

  private resetMenu() {
    this.panel = null
    this.history = []
    this.cursor = 0
  }
  open(panel: Panel) {
    this.stop()
    this.history.push({ panel: this.panel, cursor: this.cursor })
    this.panel = panel
    this.cursor = 0
    if (panel === 'travel') this.cursor = this.p.zone
    this.notify()
  }
  private pop() {
    const last = this.history.pop()
    this.panel = last?.panel ?? null
    this.cursor = last?.cursor ?? 0
    this.notify()
  }

  pause() {
    if (!this.canWalk) return
    this.sound.cue('ok')
    this.open('pause')
  }

  announce(text: string) {
    this.notice = text
    this.noticeTime = 2.5
    this.notify()
  }

  private changeScene(fn: () => void, kind: 'portal' | 'fight' | 'fade' = 'fade') {
    this.stop()
    this.notice = ''
    this.transition = { time: 0, kind, swap: () => {
      this.resetMenu()
      fn()
      this.notify()
    } }
    this.notify()
  }

  private start(load: boolean) {
    this.changeScene(() => {
      this.screen = 'field'
      this.p = load && this.save ? { ...this.save } : newJourney()
      this.facing = 1
      this.ending = -1
      this.sound.theme(this.region.key)
      if (!load) this.talk(opening)
      this.store()
    })
  }
  private title() {
    this.store()
    this.changeScene(() => {
      this.screen = 'title'
      this.battle = undefined
      this.speech = undefined
      this.cursor = this.save ? 1 : 0
      this.sound.theme('title')
    })
  }
  private travel(zone: number) {
    this.sound.cue('portal')
    this.resetMenu()
    this.changeScene(() => {
      this.p.zone = zone
      this.p.x = startX
      this.facing = 1
      this.store()
      this.sound.theme(this.region.key)
    }, 'portal')
  }
  private finish(ending: number) {
    this.ending = ending
    this.resetMenu()
    this.sound.theme('ending')
    this.talk(epilogues[ending], () => {
      if (!this.p.endings.includes(ending)) this.p.endings.push(ending)
      this.store()
      this.changeScene(() => { this.screen = 'ending' })
    })
  }

  private purchase(cost: number, action: () => void) {
    if (this.p.gold < cost) return
    this.p.gold -= cost
    this.sound.cue('coin')
    action()
    this.store()
  }
  private shop(): Choice[] {
    const p = this.p
    const next = Math.min(p.blade + 1, 2)
    const cost = next === 1 ? 50 : 170
    return [
      { label: '薬草', note: '15 G', detail: `ＨＰを７０回復　　所持数 ${p.herbs}`, disabled: p.gold < 15, run: () => this.purchase(15, () => p.herbs++) },
      { label: '星の雫', note: '25 G', detail: `ＭＰを１２回復　　所持数 ${p.dew}`, disabled: p.gold < 25, run: () => this.purchase(25, () => p.dew++) },
      { label: weapons[next], note: p.blade === 2 ? '装備中' : `${cost} G`, detail: '装備を更新し、攻撃力を６上げる', disabled: p.blade === 2 || p.gold < cost, run: () => this.purchase(cost, () => p.blade++) },
      { label: '陽光の首飾り', note: p.pendant ? '装備中' : '90 G', detail: '最大ＨＰを３６上げる', disabled: p.pendant || p.gold < 90, run: () => this.purchase(90, () => { p.pendant = true; p.hp += 36 }) },
      { label: '店を出る', run: () => this.pop() },
    ]
  }

  private techniqueChoice(key: Technique): Choice {
    const p = this.battle?.hero ?? this.p
    const spec = techniques[key]
    return {
      label: spec.name, detail: spec.hint,
      note: key === 'herbs' || key === 'dew' ? `× ${p[key]}` : `${spec.cost} MP`,
      disabled: unusable(p, key),
      run: () => {
        if (this.battle) this.perform(key)
        else if (key === 'herbs' || key === 'dew') {
          useItem(p, key)
          this.sound.cue('heal')
          this.store()
        }
      },
    }
  }

  get choices(): Choice[] {
    const back = { label: '戻る', run: () => this.pop() }
    const p = this.p
    const b = this.battle
    switch (this.panel) {
      case 'options': return [
        { label: 'ＢＧＭ音量', setting: 'bgm', run: () => this.setSetting('bgm', (this.settings.bgm + 1) % 11) },
        { label: '効果音音量', setting: 'effects', run: () => this.setSetting('effects', (this.settings.effects + 1) % 11) },
        { label: '文字速度', setting: 'speed', run: () => this.setSetting('speed', this.settings.speed + 1) },
        { label: '画面の揺れ', setting: 'shake', run: () => this.setSetting('shake', 0) },
        { label: '操作方法', run: () => this.open('help') }, back,
      ]
      case 'help': return [back]
      case 'replace': return [{ label: 'いいえ', run: back.run }, { label: 'はじめから', run: () => this.start(false) }]
      case 'return': return [{ label: 'いいえ', run: back.run }, { label: 'タイトルへ', run: () => this.title() }]
      case 'pause': return [
        { label: '冒険を続ける', run: back.run }, { label: '持ち物', run: () => this.open('bag') },
        { label: '空渡り', run: () => this.open('travel') }, { label: 'オプション', run: () => this.open('options') },
        { label: 'タイトルへ', run: () => this.open('return') },
      ]
      case 'travel': return [...regions.map((r, i) => ({
        label: r.name, disabled: i > p.songs, note: i === p.zone ? '現在地' : i > p.songs ? '未開放' : r.part,
        detail: i > p.songs ? '晶石に触れて空の道を開こう' : i === 3 ? '最後の鐘が眠る場所' : p.memories.includes(i) ? '石碑の記憶を取得済み' : 'まだ読んでいない石碑がある',
        run: () => this.travel(i),
      })), back]
      case 'shop': return this.shop()
      case 'bag': case 'items': return [...items.map(m => this.techniqueChoice(m)), back]
      case 'abilities': return [...skills.slice(0, p.songs + 1).map(m => this.techniqueChoice(m)), back]
      case 'retreat': return [{ label: '戦闘を続ける', run: back.run }, { label: '退却する', run: () => this.withdraw() }]
      case 'choice': return [
        { label: '鐘を鳴らす', detail: 'リラの歌で、再び島々を空へ', run: () => this.finish(0) },
        { label: '記憶の歌を奏でる', detail: p.memories.length < 3 ? '三つの石碑に眠る記憶が必要' : '島の人々の声を、空に届ける', disabled: p.memories.length < 3, run: () => this.finish(1) },
      ]
    }
    if (this.screen === 'title') return [
      { label: titleItems[0], run: () => this.save ? this.open('replace') : this.start(false) },
      { label: titleItems[1], disabled: !this.save, run: () => this.start(true) },
      { label: titleItems[2], run: () => this.open('options') },
    ]
    if (this.screen === 'ending') return [{ label: 'タイトルへ', run: () => this.title() }]
    if (b?.result === 'defeat') return [
      { label: '再挑戦', run: () => this.retry() }, { label: '退却する', run: () => this.withdraw() },
    ]
    if (b?.result === 'victory') return [{ label: '次へ', run: () => this.reward() }]
    if (b) return [
      { label: '攻撃', icon: 'sword', detail: techniques.attack.hint, run: () => this.perform('attack') },
      { label: '詩技', icon: 'skill', detail: 'ＭＰを消費して技や詩を使う', run: () => this.open('abilities') },
      { label: '防御', icon: 'guard', detail: techniques.guard.hint, run: () => this.perform('guard') },
      { label: '道具', icon: 'bag', detail: '薬草や星の雫を使う', run: () => this.open('items') },
    ]
    return []
  }

  select(index: number) {
    if (this.locked || index === this.cursor) return
    const option = this.choices[index]
    if (!option || (option.disabled && this.screen === 'title' && !this.panel)) return
    this.cursor = index
    this.sound.cue('move')
    this.notify()
  }
  navigate(delta: number, horizontal: boolean) {
    if (this.locked || this.speech) return
    const list = this.choices
    if (!list.length) return
    const key = list[this.cursor]?.setting
    if (horizontal && key) return this.setSetting(key, Number(this.settings[key]) + delta)
    let next = (this.cursor + delta + list.length) % list.length
    if (list[next]?.disabled && this.screen === 'title' && !this.panel) next = (next + delta + list.length) % list.length
    this.select(next)
  }

  accept(index = this.cursor) {
    if (this.locked) return
    if (this.speech) return this.advance()
    if (this.canWalk) {
      if (this.near) this.interact(this.near)
      else {
        const a = this.actors.find(a => a.x > this.p.x)
        if (a) this.walkTo(a.x, a)
      }
      return
    }
    const opt = this.choices[index]
    if (!opt) return
    this.cursor = index
    if (!opt.disabled) {
      if (!opt.setting && this.panel !== 'shop') this.sound.cue('ok')
      opt.run()
    } else this.sound.cue('deny')
    this.notify()
  }

  back() {
    if (this.locked || this.panel === 'choice') return
    if (this.speech) return this.advance(true)
    if (this.panel) {
      this.sound.cue('back')
      this.pop()
    } else if (this.battle) {
      if (this.battle.result === 'victory') this.reward()
      else if (this.battle.result === 'defeat') this.withdraw()
      else this.open('retreat')
    } else if (this.screen === 'ending') this.title()
    else this.pause()
  }

  private talk(lines: Line[], after?: () => void) {
    this.stop()
    this.speech = { lines, page: 0, count: 0, after }
    this.notify()
  }

  advance(skip = false) {
    const s = this.speech
    if (!s || this.transition) return
    const len = s.lines[s.page][1].length
    if (!skip && s.count < len) s.count = len
    else if (!skip && s.page + 1 < s.lines.length) {
      this.sound.cue('page')
      s.page++
      s.count = 0
    } else {
      this.speech = undefined
      s.after?.()
    }
    this.notify()
  }

  private interact(a: Actor) {
    this.stop()
    const p = this.p
    const z = p.zone
    this.facing = a.x < p.x ? -1 : 1
    switch (a.kind) {
      case 'merchant':
        this.sound.cue('ok')
        this.open('shop')
        break
      case 'oracle':
        this.talk(oracleTalk[z === 1 ? 0 : 1], () => {
          p.hp = maxHP(p)
          p.mp = maxMP(p)
          this.store()
          this.announce('星の祝福でＨＰとＭＰが全回復した')
          this.sound.cue('heal')
        })
        break
      case 'chest': {
        if (p.chests.includes(z)) return
        const loot = prizes[z]
        p.chests.push(z)
        p.herbs += loot.herbs
        p.dew += loot.dew
        p.gold += loot.gold
        this.sound.cue('loot')
        this.announce(loot.text)
        break
      }
      case 'stone': {
        const fresh = !p.memories.includes(z)
        if (fresh) p.memories.push(z)
        this.sound.cue('portal')
        this.talk([memories[z]], () => {
          if (fresh) this.announce(`空の記憶　${p.memories.length} / 3　　攻撃力＋２`)
        })
        break
      }
      case 'foe':
        if (a.id === 5) this.talk(dragonTalk, () => this.fight(a.id))
        else this.fight(a.id)
        break
      case 'crystal':
        if (p.songs > z) this.travel(z + 1)
        else {
          this.sound.cue('portal')
          this.talk([...resonance[z], ['text', `「${techniques[skills[z + 1]].name}」を覚えた。ＨＰとＭＰが全回復した。`]], () => {
            p.songs = z + 1
            p.hp = maxHP(p)
            p.mp = maxMP(p)
            this.store()
            this.travel(z + 1)
          })
        }
        break
    }
    this.store()
    this.notify()
  }

  private fight(id: number) {
    this.sound.cue('fight')
    this.changeScene(() => {
      this.battle = new Duel(this.p, id)
      this.sound.theme(id === 5 ? 'finale' : 'battle')
    }, 'fight')
  }
  private perform(key: Technique) {
    if (!this.battle) return
    this.resetMenu()
    this.battle.act(key)
    if (key === 'gale' || key === 'moon' || key === 'star') this.sound.cue('cast')
    if (key === 'life' || key === 'herbs' || key === 'dew') this.sound.cue('heal')
  }
  private withdraw() {
    this.changeScene(() => {
      this.battle = undefined
      this.p.x = Math.max(startX, this.p.x - 112)
      this.sound.theme(this.region.key)
      this.store()
    })
  }
  private retry() {
    if (!this.battle) return
    const { id } = this.battle
    this.battle = new Duel(this.p, id)
    this.battle.hero.hp = maxHP(this.p)
    this.battle.hero.mp = maxMP(this.p)
    this.cursor = 0
    this.notify()
  }
  private reward() {
    const b = this.battle
    if (!b || b.result !== 'victory') return
    if (b.id === 5) {
      // Keep the save at the final encounter so all memories and endings remain reachable.
      this.battle = undefined
      this.open('choice')
      return
    }
    this.p = b.hero
    this.p.gold += b.foe.gold
    this.p.wins++
    this.p.hp = Math.min(maxHP(this.p), this.p.hp + 56)
    this.p.mp = Math.min(maxMP(this.p), this.p.mp + 7)
    this.store()
    this.changeScene(() => {
      this.battle = undefined
      this.sound.theme(this.region.key)
    })
  }

  move(dir: number) {
    if (dir && !this.canWalk) return
    if (dir) {
      this.target = undefined
      if (this.direction !== dir) {
        this.stepEnd = this.time + .126
        this.stepDirection = dir
      }
    }
    this.direction = dir
  }
  stop() {
    this.move(0)
    this.stepEnd = 0
    this.target = undefined
    if (this.moving) this.store()
    this.moving = false
  }
  point(x: number) {
    if (!this.canWalk) return
    const at = this.camera + x * this.width
    const actor = this.actors.find(a => Math.abs(at - a.x) < (a.kind === 'foe' ? 75 : 46))
    this.walkTo(at, actor)
  }
  private walkTo(at: number, actor?: Actor) {
    this.direction = 0
    if (actor) {
      if (actor === this.near) return this.interact(actor)
      at = actor.x - Math.sign(actor.x - this.p.x) * (actor.kind === 'foe' ? 92 : 63)
    }
    this.target = { at: clamp(at, 98, this.endX - 56), actor }
  }
  private walk(dt: number) {
    const p = this.p
    const goal = this.target
    const dist = goal ? goal.at - p.x : Infinity
    const dir = goal ? Math.sign(dist) : this.direction || (this.time < this.stepEnd ? this.stepDirection : 0)
    const near = this.near
    const prev = p.x
    if (!dir && !goal) {
      if (this.moving) this.store()
      this.moving = false
      return
    }
    if (dir) this.facing = dir
    const distance = Math.min(dt * 160, Math.abs(dist))
    p.x = clamp(p.x + dir * distance, 98, this.endX - 56)
    const guard = this.actors.find(a => a.kind === 'foe')
    if (guard && guard.kind === 'foe' && dir > 0 && p.x >= guard.x - enemies[guard.id].size * .57 - 38) {
      p.x = guard.x - enemies[guard.id].size * .57 - 38
      this.interact(guard)
      return
    }
    this.moving = p.x !== prev
    if (goal && Math.abs(goal.at - p.x) < 1) {
      this.stop()
      if (goal.actor) this.interact(goal.actor)
    }
    if (this.near !== near) this.notify()
    if (this.moving && this.time - this.lastSave > 1) this.store()
  }

  tick(dt: number) {
    this.time += dt
    if (this.transition) {
      this.transition.time += dt
      const travel = this.transition.kind === 'portal'
      if (this.transition.time > (travel ? .91 : .24) && this.transition.swap) {
        const swap = this.transition.swap
        this.transition.swap = undefined
        swap()
      }
      if (this.transition.time > (travel ? 1.48 : .53)) {
        this.transition = undefined
        this.notify()
      }
      return
    }
    if (this.notice && (this.noticeTime -= dt) <= 0) {
      this.notice = ''
      this.notify()
    }
    if (this.speech) {
      const s = this.speech
      const len = s.lines[s.page][1].length
      const total = s.count
      s.count = Math.min(len, total + dt * [15, 29, 54, 99999][this.settings.speed])
      if (Math.floor(s.count) !== Math.floor(total)) this.notify()
    } else if (this.battle) {
      const event = this.battle.tick(dt)
      if (event) {
        const fx = this.battle.fx
        if (event === 'impact' && fx) {
          if (fx.guarded) this.sound.cue('block')
          else if (fx.hit) this.sound.cue(fx.action === 'enemy' ? 'hit' : 'slash')
        }
        if (event === 'victory' || event === 'defeat') this.sound.cue(event === 'victory' ? 'win' : 'lost')
        this.notify()
      }
    } else if (this.canWalk) this.walk(dt)
  }
}