import { Soundtrack } from './audio';
import { Battle, type Enemy, type Skill } from './battle';
import {
  canTravel,
  cleared,
  costs,
  loadJourney,
  loadSettings,
  newJourney,
  OPTIONS_KEY,
  quest,
  SAVE_KEY,
  scripts,
  shards,
  stats,
  type Item,
  type Panel,
  type Script,
  type Settings,
} from './story';
import {
  areas,
  distance,
  entrances,
  route,
  walkable,
  type Landmark,
  type ObjectId,
  type Point,
  type Zone,
} from './world';

type EffectType =
  'ghost' | 'point' | 'slash' | 'nova' | 'impact' | 'circle' | 'mote' | 'number' | 'dust' | 'rise' | 'offering';
export type Effect = Point & {
  kind: EffectType;
  age: number;
  duration: number;
  color: string;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  variant: number;
  text: string;
};

export class Game {
  p = loadJourney();
  settings = loadSettings();
  sound = new Soundtrack(this.settings);
  battle = new Battle(this);
  refresh = () => {};
  time = 0;
  ambient = 0;
  moving = false;
  pace = 0;
  facing = { x: 0, y: 1 };
  path: Point[] = [];
  destination?: Landmark;
  keys = new Set<string>();
  holdAttack = false;
  heldDirection = '';
  joystick: Point = { x: 0, y: 0 };
  panel: Panel = null;
  script: Script = 'welcome';
  line = 0;
  message = '';
  messageImage = '';
  fade = 0;
  shake = 0;
  effects: Effect[] = [];
  canSave = true;
  private lastSave = 0;
  private savedData = '';
  private lastStep = 0;
  private toastTime = 0;
  private nextUpdate = 0;
  private autoExitDelay = 0;

  constructor() {
    this.battle.reset();
  }

  save() {
    this.lastSave = this.time;
    if (this.p.hp <= 0) return;
    try {
      const data = JSON.stringify(this.p);
      if (data === this.savedData) return;
      localStorage.setItem(SAVE_KEY, data);
      this.savedData = data;
    } catch {
      this.canSave = false;
    }
  }

  toggle(setting: keyof Settings) {
    this.settings[setting] = !this.settings[setting];
    try {
      localStorage.setItem(OPTIONS_KEY, JSON.stringify(this.settings));
    } catch {
      this.canSave = false;
    }
    this.sound.play('select');
    this.refresh();
  }

  effect(kind: EffectType, pos: Point, props: Partial<Effect> = {}) {
    this.effects.push({
      kind,
      x: pos.x,
      y: pos.y,
      age: 0,
      duration: 0.5,
      vx: 0,
      vy: 0,
      color: '#fff4ac',
      size: 1,
      angle: 0,
      variant: 0,
      text: '',
      ...props,
    });
  }

  burst(pos: Point, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random());
      this.effect('mote', pos, {
        color,
        size: 1 + Math.random() * 2,
        duration: 0.25 + Math.random() * 0.4,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 45,
      });
    }
  }

  number(pos: Point, text: string, color: string, big = false) {
    const previous = this.effects.find((f) => f.kind === 'number' && f.age < 0.45 && distance(f, pos) < 23);
    const drift = previous ? (previous.vx > 0 ? -28 : 28) : Math.random() * 18 - 9;
    this.effect('number', pos, { color, text, duration: 0.77, size: big ? 17 : 13, vx: drift });
  }

  toast(message: string, icon = '', duration = 2.5) {
    this.message = message;
    this.messageImage = icon;
    this.toastTime = duration;
    this.refresh();
  }

  clearInput() {
    this.keys.clear();
    this.holdAttack = false;
    this.heldDirection = '';
    this.joystick = { x: 0, y: 0 };
  }

  open(panel: Panel) {
    this.clearInput();
    if (panel) {
      this.stopWalking();
      this.battle.target = undefined;
      this.moving = false;
      this.message = '';
    }
    this.panel = panel;
    if (panel !== 'lost' && panel !== 'victory') this.sound.play(panel ? 'select' : 'close');
    if (panel) this.save();
    this.refresh();
  }

  close() {
    if (this.panel === 'lost') this.revive();
    else if (this.panel === 'restart') this.open('settings');
    else this.open(null);
  }

  restart() {
    this.p = newJourney();
    this.arrive('sanctum');
  }

  private revive() {
    this.p.hp = stats(this.p).hp;
    this.p.mp = stats(this.p).mp;
    this.p.potions = Math.max(2, this.p.potions);
    this.arrive('sanctum');
    this.toast('星の光に導かれ、聖域で目を覚ました');
  }

  private talk(script: Script) {
    this.script = script;
    this.line = 0;
    this.open('talk');
  }

  nextLine() {
    if (this.panel !== 'talk') return;
    if (this.line + 1 < scripts[this.script].length) {
      this.line++;
      this.sound.play('talk');
      this.refresh();
      return;
    }
    this.open(null);
    const p = this.p;
    switch (this.script) {
      case 'welcome':
        p.started = true;
        this.sound.play('loot');
        this.toast('新たな任務「失われた星晶」', 'scroll');
        break;
      case 'ending':
        p.finished = true;
        this.open('victory');
        this.sound.play('victory');
        break;
      case 'gate':
        p.awakened = true;
        this.effect('offering', { x: 480, y: 170 }, { duration: 2.54 });
        this.burst({ x: 480, y: 132 }, '#a0fcff', 80, 188);
        this.restore();
        break;
      case 'spring':
      case 'altar':
        this.restore();
        break;
    }
    this.save();
    this.refresh();
  }

  private restore() {
    this.p.mp = stats(this.p).mp;
    if (this.script !== 'spring') this.p.hp = stats(this.p).hp;
    this.effect('circle', this.p, { color: '#80ffff', size: 58, duration: 0.95 });
    this.burst(this.p, '#b9fffe', 28, 69);
    this.sound.play('heal');
  }

  consume(item: 'potion' | 'ether') {
    const p = this.p;
    const red = item === 'potion';
    const stock = red ? 'potions' : 'ethers';
    const value = red ? 'hp' : 'mp';
    const cap = stats(p)[value];
    if (p[stock] < 1 || p[value] >= cap) {
      this.sound.play('error');
      this.toast(p[stock] < 1 ? 'アイテムがない' : `${red ? 'HP' : 'MP'}は満タンです`, item, 1.5);
      return false;
    }
    const amount = Math.min(red ? 75 : 45, Math.ceil(cap - p[value]));
    p[stock]--;
    p[value] = Math.min(p[value] + amount, cap);
    this.sound.play('heal');
    const color = red ? '#82ff97' : '#72e5ff';
    this.number({ x: p.x, y: p.y - 45 }, `+${amount}`, color, true);
    this.effect('circle', p, { color, size: 38, duration: 0.64 });
    this.burst(p, color, 20, 52);
    this.save();
    this.refresh();
    return true;
  }

  buy(item: Item) {
    const p = this.p;
    if (p.gold < costs[item] || (item === 'blade' && p.power >= 3)) return;
    p.gold -= costs[item];
    if (item === 'blade') p.power++;
    if (item === 'potion') p.potions++;
    if (item === 'ether') p.ethers++;
    this.sound.play('loot');
    this.save();
    this.refresh();
  }

  private unlockChest(obj: Landmark) {
    const p = this.p;
    if (p.chests.includes(p.zone)) {
      this.toast('宝箱は空っぽだ');
      return;
    }
    p.chests.push(p.zone);
    const home = p.zone === 'sanctum';
    const forest = p.zone === 'grove';
    const item = home ? 'potion' : forest ? 'blade' : 'ether';
    p.gold += home ? 30 : 50;
    if (home) p.potions += 2;
    if (p.zone === 'cavern') p.mp += 16;
    this.sound.play('loot');
    this.effect('rise', obj, { text: item, duration: 1.35 });
    this.burst({ x: obj.x, y: obj.y - 25 }, '#ffdd66', 26, 95);
    const reward = home
      ? 'ポーション × 2　+30 G'
      : forest
        ? '古樹の加護　攻撃力 +5　+50 G'
        : '月の加護　最大MP +16　+50 G';
    this.toast(reward, item, 3);
    this.save();
  }

  reward(e: Enemy) {
    const p = this.p;
    const level = stats(p).level;
    p.defeated[p.zone].push(e.id);
    const boss = e.kind === 'dragon';
    const exp = boss ? 185 : e.kind === 'slime' ? 32 : 41;
    p.xp += exp;
    p.gold += boss ? 250 : 14;
    if (stats(p).level !== level) {
      p.hp = stats(p).hp;
      p.mp = stats(p).mp;
      this.effect('circle', p, { color: '#ffeb79', size: 75, duration: 1.25 });
      this.burst(p, '#fff698', 32, 94);
      this.sound.play('loot');
      this.toast(`レベルアップ！　Lv. ${stats(p).level}`, 'blade');
    }
    this.number({ x: e.x, y: e.y + 4 }, `+${exp} EXP`, '#ffea87');
    if (cleared(p, p.zone)) {
      this.sound.play('victory');
      if (boss) {
        this.toast('影竜を倒した！　聖域へ帰ろう', 'wing', 4);
        this.shake = 6;
      } else {
        const isSun = p.zone === 'grove';
        this.effect('rise', p, { text: isSun ? 'sun' : 'moon', duration: 2.1 });
        this.toast(`${isSun ? '陽' : '月'}の星晶を手に入れた！`, isSun ? 'sun' : 'moon', 3.6);
      }
    }
    this.save();
    this.refresh();
  }

  private arrive(zone: Zone, arrival?: Point) {
    this.open(null);
    this.stopWalking();
    this.clearInput();
    this.message = '';
    this.moving = false;
    this.effects.length = 0;
    this.shake = 0;
    const point = arrival ?? entrances[zone];
    Object.assign(this.p, point, { zone });
    this.face(zone === 'grove' ? -1 : zone === 'cavern' ? 1 : 0, zone === 'sky' ? -1 : 1);
    this.battle.reset();
    this.sound.play('warp');
    this.fade = 0.5;
    this.autoExitDelay = 0.75;
    this.effect('circle', this.p, { size: 38, color: '#a1efff', duration: 0.78 });
    this.save();
    this.refresh();
  }

  travel(zone: Zone, throughDoor = false) {
    const p = this.p;
    if (!canTravel(p, zone)) {
      this.sound.play('error');
      this.toast(!p.started ? 'まずはリリアの話を聞こう' : '二つの星晶を祭壇に捧げよう', 'scroll');
      if (p.x < 20 || p.x > 940 || p.y > 520) {
        this.clearInput();
        if (p.y > 520) p.y = 474;
        else p.x = p.x < 20 ? 44 : 916;
      }
      this.autoExitDelay = 2;
      return;
    }
    const landing = p.zone === 'grove' ? { x: 114, y: 348 } : p.zone === 'cavern' ? { x: 846, y: 348 } : undefined;
    this.arrive(zone, throughDoor && zone === 'sanctum' ? landing : undefined);
  }

  get nearby() {
    const objects = areas[this.p.zone].filter((o) => this.available(o) && distance(o, this.p) < o.range);
    return objects.sort((a, b) => distance(this.p, a) - distance(this.p, b))[0] as Landmark | undefined;
  }

  private available(item: Landmark) {
    return !(item.id === 'chest' && this.p.chests.includes(this.p.zone));
  }

  interact(item = this.nearby) {
    if (this.panel || this.fade > 0.2) return;
    const p = this.p;
    if (!item) {
      const close = areas[p.zone].find((o) => this.available(o) && distance(o, p) < 126);
      if (close) this.approach(close.id);
      else this.toast('話す・調べるには、もう少し近づこう', '', 1.45);
      return;
    }
    this.stopWalking();
    this.battle.target = undefined;
    this.face(item.x - p.x, item.y - p.y);
    if (item.to) return this.travel(item.to, true);
    switch (item.id) {
      case 'lilia':
        if (!p.started) this.talk('welcome');
        else if (cleared(p, 'sky') && !p.finished) this.talk('ending');
        else this.open('shop');
        break;
      case 'chest':
        this.unlockChest(item);
        break;
      case 'sign':
        this.open('map');
        break;
      case 'altar':
        this.talk(!p.awakened && shards(p) === 2 ? 'gate' : 'altar');
        break;
      case 'rune':
        this.talk('rune');
        break;
      case 'spring':
        this.talk('spring');
        break;
    }
  }

  guide() {
    const q = quest(this.p);
    this.open(null);
    if (q.target === 'enemy') this.battle.target = this.battle.nearest();
    else if (q.target === 'map') this.open('map');
    else this.approach(q.target);
  }

  approach(id: ObjectId) {
    const obj = areas[this.p.zone].find((o) => o.id === id);
    if (!obj) return;
    this.battle.target = undefined;
    if (distance(obj, this.p) < obj.range) this.interact(obj);
    else {
      this.destination = obj;
      this.path = route(this.p.zone, this.p, obj);
    }
  }

  hitTest(point: Point) {
    const enemy = this.battle.enemies.find((e) => {
      const big = e.kind === 'dragon';
      return Math.abs(point.x - e.x) < (big ? 114 : 25) && point.y < e.y + 7 && point.y > e.y - (big ? 170 : 58);
    });
    if (enemy) return enemy;
    return areas[this.p.zone].find(
      (o) => Math.abs(point.x - o.x) <= o.w / 2 && point.y >= o.y - o.h && point.y <= o.y + (o.to ? 22 : 6)
    );
  }

  tap(point: Point) {
    if (this.panel || this.fade > 0.2) return;
    const hit = this.hitTest(point);
    this.stopWalking();
    this.battle.target = undefined;
    if (hit && 'kind' in hit) {
      this.battle.target = hit;
      this.sound.play('select');
    } else if (hit) this.approach(hit.id);
    else {
      this.path = route(this.p.zone, this.p, point);
      this.effect('point', this.path[this.path.length - 1] ?? point, { duration: 0.58, size: 15 });
    }
  }

  use(skill: Skill) {
    if (this.panel || this.fade > 0.2) return;
    this.battle.use(skill);
    this.refresh();
  }

  direction(): Point {
    const pressed = (dir: string) => Number(this.keys.has(dir) || this.heldDirection === dir);
    const x = this.joystick.x + pressed('right') - pressed('left');
    const y = this.joystick.y + pressed('down') - pressed('up');
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len };
  }

  steer(direction: string, onscreen = false) {
    if (this.panel) return;
    if (onscreen) this.heldDirection = direction;
    else this.keys.add(direction);
    this.stopWalking();
    this.battle.target = undefined;
    // Give even a tap shorter than one animation frame a visible response.
    const dir = this.direction();
    this.moveBy(dir.x * 4, dir.y * 4);
    this.refresh();
  }

  face(x: number, y: number) {
    const mag = Math.hypot(x, y);
    if (mag > 0.01) this.facing = { x: x / mag, y: y / mag };
  }

  stopWalking() {
    this.path = [];
    this.destination = undefined;
  }

  moveBy(dx: number, dy: number) {
    const p = this.p;
    const oldX = p.x;
    const oldY = p.y;
    const steps = Math.ceil(Math.hypot(dx, dy) / 2);
    this.face(dx, dy);
    for (let i = 0; i < steps; i++) {
      const x = p.x + dx / steps;
      const y = p.y + dy / steps;
      if (walkable(p.zone, x, y)) {
        p.x = x;
        p.y = y;
      } else if (walkable(p.zone, x, p.y)) p.x = x;
      else if (walkable(p.zone, p.x, y)) p.y = y;
    }
    const moved = Math.hypot(p.x - oldX, p.y - oldY);
    this.moving = moved > 0.01;
    this.pace += moved;
    if (this.pace - this.lastStep > 32) {
      this.effect('dust', p, { duration: 0.28, size: 4 });
      this.lastStep = this.pace;
      if (this.battle.dash <= 0) this.sound.play('step');
    }
  }

  private walk(dt: number) {
    const p = this.p;
    const dir = this.direction();
    const speed = 154 * dt;
    if (dir.x || dir.y) {
      this.stopWalking();
      this.battle.target = undefined;
      this.moveBy(dir.x * speed, dir.y * speed);
    } else if (this.battle.target) {
      const e = this.battle.target;
      const dist = distance(p, e);
      if (dist > e.radius + 49) {
        this.moveBy(((e.x - p.x) / dist) * speed, ((e.y - p.y) / dist) * speed);
        if (!this.moving && speed) {
          this.path = route(p.zone, p, e);
          this.battle.target = undefined;
        }
      }
    } else if (this.destination && distance(this.destination, p) < this.destination.range * 0.82) {
      this.interact(this.destination);
    } else if (this.path.length) {
      const goal = this.path[0];
      const dist = distance(goal, p);
      const t = Math.min(1, speed / (dist || 1));
      this.moveBy((goal.x - p.x) * t, (goal.y - p.y) * t);
      if (dist <= speed && walkable(p.zone, goal.x, goal.y)) {
        p.x = goal.x;
        p.y = goal.y;
        this.path.shift();
      } else if (!this.moving && speed) {
        this.path.shift();
      }
    }
    if (this.panel || this.autoExitDelay > 0) return;
    const exit = areas[p.zone].find((o) => o.to && distance(p, o) < 50 && (p.x < 19 || p.x > 941 || p.y > 520));
    if (exit) this.interact(exit);
  }

  tick(dt: number) {
    this.ambient += dt;
    this.sound.update(this.p.zone);
    if (this.panel) return;
    this.time += dt;
    this.autoExitDelay -= dt;
    this.fade = Math.max(0, this.fade - dt);
    this.toastTime -= dt;
    if (this.message && this.toastTime <= 0) this.message = '';
    this.shake = Math.max(0, this.shake - dt * 13);
    for (const f of this.effects) {
      f.age += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.kind === 'mote') f.vy += dt * 142;
      if (f.kind === 'offering' && f.age > 1.7 && f.age - dt <= 1.7) {
        this.sound.play('warp');
        this.shake = 2.8;
        this.toast('天空の遺跡への道が開いた', 'wing');
      }
    }
    this.effects = this.effects.filter((f) => f.age < f.duration);
    const wasMoving = this.moving;
    this.moving = false;
    if (this.fade < 0.2) {
      if (this.battle.dash <= 0) this.walk(dt);
      if (!this.panel) this.battle.tick(dt);
      const max = stats(this.p).mp;
      if (this.p.mp < max) this.p.mp = Math.min(max, this.p.mp + dt * 1.6);
    }
    if (this.time - this.lastSave > 2) this.save();
    this.nextUpdate -= dt;
    if (
      (this.nextUpdate <= 0 &&
        (this.moving ||
          this.battle.enemies.length ||
          this.nextUpdate <= -0.15 ||
          Object.values(this.battle.timers).some((v) => v > 0))) ||
      (wasMoving && !this.moving)
    ) {
      this.nextUpdate = 0.05;
      this.refresh();
    }
  }
}
