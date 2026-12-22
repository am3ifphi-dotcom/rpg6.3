// ゲーム本体
import { TILE, TAU, clamp, dist, rand, lerp, easeInOut, makeCanvas, ctxOf, pick } from "./core";
import { generateOverworld, generateVoid, World, RegionId, Prop, Shrine } from "./world";
import { Terrain, SkyBackdrop, renderMinimap } from "./terrain";
import { Particles, Lighting, PostFX, Weather } from "./fx";
import { makeHero, makeNPCs, makeEnemies, makePortraits, makeIcons, HeroArt, Anim } from "./art/characters";
import { makeProps, makeWorldTree, PropSet, WorldTree } from "./art/props";
import { makeGolem, makeDragon, makeSerpent, makeNox, GolemArt, DragonArt, SerpentArt, NoxArt } from "./art/bosses";
import { Player, Enemy, Projectile, Hazard, FloatText, Pickup, Target, updateProjectiles, updateHazards, updatePickups, enemyTargetOf } from "./combat";
import { Boss, createBoss } from "./bosses";
import { input, ui, HudState } from "./io";
import { audio } from "./audio";
import { Line, lines, INTRO, elderLines, NONO, CECIL, BALDO, LORE, BOSS_INFO, BOSS_PRE, BOSS_POST, NOX_PHASE2, REGIONS, SKILLS, SkillId, questFor, FIRST_VISIT, LANDMARKS } from "./data";
import { render } from "./render";

export interface Art {
  hero: HeroArt;
  npcs: Record<string, HTMLCanvasElement>;
  enemies: Record<string, Anim>;
  portraits: Record<string, HTMLCanvasElement>;
  icons: Record<string, string>;
  props: PropSet;
  tree: WorldTree;
  golem: GolemArt;
  dragon: DragonArt;
  serpent: SerpentArt;
  nox: NoxArt;
}

type Step =
  | { k: "say"; lines: Line[]; started?: boolean }
  | { k: "wait"; t: number }
  | { k: "pan"; x: number; y: number; dur: number; sx?: number; sy?: number; t?: number }
  | { k: "call"; fn: () => void };

export interface Flags {
  intro: boolean;
  cores: { forest: boolean; fire: boolean; ice: boolean };
  chests: string[];
  shrines: string[];
  lores: string[];
  visited: string[];
  cleared: boolean;
}

interface Dialogue {
  lines: Line[];
  i: number;
  shown: number;
  choices?: string[];
  choice: number;
  onChoose?: (i: number) => void;
  onDone?: () => void;
}

export interface Interactable {
  label: string;
  x: number;
  y: number;
  act: () => void;
}

const SAVE_KEY = "astra-requiem-save-v1";
export const hasSave = () => !!localStorage.getItem(SAVE_KEY);

const freshFlags = (): Flags => ({ intro: false, cores: { forest: false, fire: false, ice: false }, chests: [], shrines: ["village"], lores: [], visited: [], cleared: false });

export let activeGame: Game | null = null;

export class Game {
  ctx: CanvasRenderingContext2D;
  vw = 480;
  vh = 270;
  art!: Art;
  over!: World;
  voidW!: World;
  world!: World;
  private terrains = new Map<string, Terrain>();
  private minimaps = new Map<string, HTMLCanvasElement>();
  terrain!: Terrain;
  sky = new SkyBackdrop();
  lighting = new Lighting();
  postfx = new PostFX();
  weather = new Weather();
  particles = new Particles();
  player = new Player();
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  hazards: Hazard[] = [];
  texts: FloatText[] = [];
  pickups: Pickup[] = [];
  boss: Boss | null = null;
  cam = { x: 0, y: 0 };
  camFocus: { x: number; y: number } | null = null;
  time = 0;
  playTime = 0;
  hitstop = 0;
  slow = 0;
  shakeAmt = 0;
  flash = { color: "#ffffff", a: 0 };
  region: RegionId = "village";
  private regionTimer = 0;
  private pendingRegion: RegionId = "village";
  ambient = [...REGIONS.village.ambient];
  flags: Flags = freshFlags();
  respawnAt = "village";
  script: Step[] = [];
  dialogue: Dialogue | null = null;
  fairy = { x: 0, y: 0 };
  ultT = 0;
  private ultHit = false;
  gateOpen = 0;
  /** 頭上を渡る天鯨 */
  whale: { x: number; y: number; vx: number; t: number; dur: number; scale: number } | null = null;
  private whaleTimer = 45;
  interact: Interactable | null = null;
  private deathT = -1;
  private toastId = 1;
  private toastTimers: { id: number; t: number }[] = [];
  private hudKey = "";
  private buckets = new Map<number, Prop[]>();
  private targetCache: Target[] | null = null;
  private raf = 0;
  private last = 0;
  private ready = false;
  private talkIdx: Record<string, number> = {};
  private bannerKey = 1;
  private destroyed = false;
  private zoom: 0 | 1 | 2 = 0;
  private seenBoss = new Set<string>();

  constructor(public canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.resize();
    window.addEventListener("resize", this.resize);
    canvas.addEventListener("pointerdown", this.onPointer);
    activeGame = this;
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    this.canvas.removeEventListener("pointerdown", this.onPointer);
    if (activeGame === this) activeGame = null;
  }

  private resize = () => {
    const dpr = window.devicePixelRatio || 1;
    const dw = Math.max(320, Math.floor(window.innerWidth * dpr));
    const dh = Math.max(240, Math.floor(window.innerHeight * dpr));
    let scale = Math.max(1, Math.floor(Math.min(dw, dh) / 250 + 0.35));
    // ボス戦や絶景はカメラを引いて映す(整数倍を維持)
    if (this.zoom === 1 && scale >= 3) {
      scale -= 1;
      while (dw / scale < 370 && scale > 2) scale--;
    } else if (this.zoom === 2) {
      scale = scale >= 5 ? scale - 3 : Math.max(1, scale - 2);
      while ((dw * dh) / (scale * scale) > 1_600_000) scale++;
    }
    this.vw = Math.ceil(dw / scale);
    this.vh = Math.ceil(dh / scale);
    this.canvas.width = this.vw;
    this.canvas.height = this.vh;
    this.canvas.style.width = `${(this.vw * scale) / dpr}px`;
    this.canvas.style.height = `${(this.vh * scale) / dpr}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.lighting.resize(this.vw, this.vh);
    this.postfx.resize(this.vw, this.vh);
  };

  /** 0:通常 1:ボス戦 2:超ワイド(絶景) */
  setZoom(z: 0 | 1 | 2) {
    if (this.zoom === z) return;
    const cx = this.cam.x + this.vw / 2, cy = this.cam.y + this.vh / 2;
    this.zoom = z;
    this.resize();
    this.cam.x = cx - this.vw / 2;
    this.cam.y = cy - this.vh / 2;
    if (this.world) this.clampCamera();
  }

  private onPointer = (e: PointerEvent) => {
    if (ui.get().screen !== "play" || ui.get().menu) return;
    if (this.dialogue) {
      this.advance();
      return;
    }
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const r = this.canvas.getBoundingClientRect();
    input.aim = { x: ((e.clientX - r.left) / r.width) * this.vw, y: ((e.clientY - r.top) / r.height) * this.vh };
    input.press("attack");
    input.release("attack");
  };

  private loop = (now: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    input.poll();
    if (ui.get().screen === "play" && this.ready) {
      this.update(dt);
      render(this);
    }
    input.end();
  };

  // ====================== 初期化 ======================
  ensureAssets() {
    if (this.art) return;
    this.art = {
      hero: makeHero(),
      npcs: makeNPCs(),
      enemies: makeEnemies(),
      portraits: makePortraits(),
      icons: makeIcons(),
      props: makeProps(),
      tree: makeWorldTree(),
      golem: makeGolem(),
      dragon: makeDragon(),
      serpent: makeSerpent(),
      nox: makeNox(),
    };
    const face = (src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, bg: string) => {
      const c = makeCanvas(48, 48);
      const x = ctxOf(c);
      const g = x.createRadialGradient(24, 24, 4, 24, 24, 34);
      g.addColorStop(0, bg);
      g.addColorStop(1, "#0c0618");
      x.fillStyle = g;
      x.fillRect(0, 0, 48, 48);
      x.drawImage(src, sx, sy, sw, sh, 0, 0, 48, 48);
      return c;
    };
    this.art.portraits.gaion = face(this.art.golem.head.c, 4, 0, 48, 48, "#1e5a30");
    this.art.portraits.ignis = face(this.art.dragon.head[1].c, 12, 8, 52, 52, "#7a1a10");
    this.art.portraits.glacies = face(this.art.serpent.head[0], (this.art.serpent.head[0].width - 56) / 2 + 6, (this.art.serpent.head[0].height - 56) / 2, 56, 56, "#1a3a7a");
    this.art.portraits.nox = face(this.art.nox.eye.c, 22, 6, 58, 58, "#4a0a5a");
    this.over = generateOverworld();
    this.voidW = generateVoid();
    for (const w of [this.over, this.voidW]) {
      this.terrains.set(w.id, new Terrain(w));
      this.minimaps.set(w.id, renderMinimap(w));
    }
  }

  private setWorld(id: "over" | "void") {
    this.world = id === "over" ? this.over : this.voidW;
    this.terrain = this.terrains.get(id)!;
    this.world.rebuildSolids(this.flags.cores);
    this.buckets.clear();
    for (const p of this.world.props) {
      const k = Math.floor(p.y / 128) * 1000 + Math.floor(p.x / 128);
      let a = this.buckets.get(k);
      if (!a) this.buckets.set(k, (a = []));
      a.push(p);
    }
    this.enemies = this.world.spawns.map((s) => new Enemy(s.type, s.x, s.y));
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.texts = [];
    this.particles.list = [];
    this.whale = null;
  }

  propsIn(x0: number, y0: number, x1: number, y1: number, out: Prop[] = []) {
    for (let gy = Math.floor(y0 / 128); gy <= Math.floor(y1 / 128); gy++)
      for (let gx = Math.floor(x0 / 128); gx <= Math.floor(x1 / 128); gx++) {
        const a = this.buckets.get(gy * 1000 + gx);
        if (a) for (const p of a) if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) out.push(p);
      }
    return out;
  }

  get minimap() {
    return this.minimaps.get(this.world.id)!;
  }

  get treePos() {
    const t = this.over.props.find((p) => p.t === "worldtree")!;
    return { x: t.x, y: t.y };
  }

  get busy() {
    return this.script.length > 0 || !!this.dialogue || ui.get().gameOver || this.deathT >= 0;
  }

  private resetUI() {
    ui.set({ dialogue: null, boss: null, bossIntro: null, letterbox: false, banner: null, menu: null, gameOver: false, fade: false, bigText: null, toasts: [], prompt: null });
    this.toastTimers = [];
  }

  private resetState() {
    this.script = [];
    this.dialogue = null;
    this.boss = null;
    this.camFocus = null;
    this.hitstop = this.slow = this.shakeAmt = 0;
    this.ultT = 0;
    this.gateOpen = 0;
    this.whale = null;
    this.deathT = -1;
    this.flash.a = 0;
    this.setZoom(0);
  }

  newGame() {
    this.ensureAssets();
    this.resetState();
    this.resetUI();
    this.flags = freshFlags();
    this.respawnAt = "village";
    this.playTime = 0;
    this.seenBoss.clear();
    this.player = new Player();
    this.setWorld("over");
    this.player.place(96 * TILE + 8, 119 * TILE + 8);
    this.player.facing = 3;
    this.player.dy = -1;
    this.fairy = { x: this.player.x - 16, y: this.player.y - 30 };
    this.region = this.pendingRegion = "village";
    this.ambient = [...REGIONS.village.ambient];
    const tree = this.treePos;
    this.setZoom(2);
    this.camFocus = { x: tree.x, y: tree.y - 320 };
    this.snapCamera();
    this.ready = true;
    ui.set({ screen: "play", letterbox: true, lores: [] });
    audio.play("tree");
    this.run(
      { k: "wait", t: 0.8 },
      {
        k: "call",
        fn: () => {
          this.showBanner("天空大陸アルカディア", "SKY CONTINENT — ARCADIA");
          this.whale = { x: tree.x - this.vw * 0.5 - 420, y: tree.y - 540, vx: 120, t: 0, dur: 9, scale: 2 };
          audio.sfx("whale");
        },
      },
      { k: "pan", x: tree.x, y: tree.y - 190, dur: 4.2 },
      { k: "wait", t: 0.4 },
      { k: "call", fn: () => ui.set({ fade: true }) },
      { k: "wait", t: 0.7 },
      {
        k: "call",
        fn: () => {
          this.setZoom(0);
          this.whale = null;
          this.camFocus = { x: tree.x, y: tree.y + 40 };
          this.snapCamera();
          ui.set({ fade: false });
        },
      },
      { k: "pan", x: this.player.x, y: this.player.y - 20, dur: 3.0 },
      { k: "call", fn: () => audio.play("village") },
      { k: "say", lines: INTRO },
      {
        k: "call",
        fn: () => {
          this.flags.intro = true;
          this.camFocus = null;
          ui.set({ letterbox: false });
          this.showBanner(REGIONS.village.name, REGIONS.village.sub);
          this.toast("移動: WASD / 矢印　攻撃: J　回避: K　話す: E", "#ffe8a0");
          this.save();
        },
      }
    );
  }

  continueGame() {
    this.ensureAssets();
    this.resetState();
    this.resetUI();
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return this.newGame();
    const s = JSON.parse(raw);
    this.flags = { ...freshFlags(), ...s.flags };
    this.respawnAt = s.respawn ?? "village";
    this.playTime = s.playTime ?? 0;
    this.player = new Player();
    Object.assign(this.player, { level: s.level, exp: s.exp, gold: s.gold, potions: s.potions, weapon: s.weapon, bonusHp: s.bonusHp, bonusMp: s.bonusMp, ult: s.ult ?? 0 });
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.setWorld("over");
    this.placeAtShrine(this.respawnAt);
    ui.set({ screen: "play", lores: this.flags.lores });
    this.ready = true;
    this.showBanner(REGIONS[this.region].name, REGIONS[this.region].sub);
    audio.play(REGIONS[this.region].music);
    if (!this.flags.intro) this.run({ k: "say", lines: INTRO }, { k: "call", fn: () => (this.flags.intro = true) });
  }

  private shrine(id: string): Shrine {
    return this.over.shrines.find((s) => s.id === id) ?? this.over.shrines[0];
  }

  private placeAtShrine(id: string) {
    const s = this.shrine(id);
    this.player.place(s.x, s.y + 16);
    this.player.facing = 0;
    this.fairy = { x: s.x - 16, y: s.y - 20 };
    this.region = this.pendingRegion = this.world.regionAt(this.player.x, this.player.y);
    this.ambient = [...REGIONS[this.region].ambient];
    this.snapCamera();
  }

  save() {
    const p = this.player;
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ level: p.level, exp: p.exp, gold: p.gold, potions: p.potions, weapon: p.weapon, bonusHp: p.bonusHp, bonusMp: p.bonusMp, ult: p.ult, flags: this.flags, respawn: this.respawnAt, playTime: this.playTime })
    );
  }

  // ====================== 更新 ======================
  private update(dt: number) {
    const st = ui.get();
    if (!st.gameOver && !this.dialogue && !this.script.length) {
      if (input.hit("menu")) {
        ui.set({ menu: st.menu ? null : "status" });
        audio.sfx(st.menu ? "cancel" : "select");
        input.consume("menu");
      } else if (input.hit("map")) {
        ui.set({ menu: st.menu === "map" ? null : "map" });
        audio.sfx("select");
      }
    }
    if (ui.get().menu) return;
    this.playTime += dt;
    let sim = dt;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      sim = 0;
    }
    if (this.slow > 0) {
      this.slow -= dt;
      sim *= 0.3;
    }
    this.time += sim || dt * 0.1;
    this.targetCache = null;
    this.updateDialogue(dt);
    this.updateScript(dt);
    if (this.ultT > 0) {
      this.updateUltimate(dt);
      if (this.ultT < 0.95) sim = 0;
    }

    if (sim > 0) {
      this.player.update(sim, this);
      const cx = this.cam.x + this.vw / 2, cy = this.cam.y + this.vh / 2;
      for (const e of this.enemies) if (Math.abs(e.x - cx) < this.vw && Math.abs(e.y - cy) < this.vh) e.update(sim, this);
      this.boss?.update(sim, this);
      updateProjectiles(sim, this);
      updateHazards(sim, this);
      updatePickups(sim, this);
      this.respawnEnemies(sim);
    }
    this.lockArena();
    this.particles.update(dt);
    this.texts = this.texts.filter((t) => (t.t += dt) < 0.9);
    this.shakeAmt *= Math.exp(-dt * 9);
    if (this.shakeAmt < 0.3) this.shakeAmt = 0;
    this.flash.a = Math.max(0, this.flash.a - dt * 1.4);
    if (this.gateOpen > 0) this.gateOpen = Math.min(1, this.gateOpen + dt * 0.5);

    if (this.deathT >= 0) {
      this.deathT += dt;
      if (this.deathT > 1.6 && !ui.get().gameOver) ui.set({ gameOver: true, boss: null });
    }
    this.updateCamera(dt);
    this.updateRegion(dt);
    this.updateFairy(dt);
    const a = REGIONS[this.region].ambient;
    this.ambient = this.ambient.map((v, i) => v + (a[i] - v) * Math.min(1, dt * 1.6));
    this.weather.spawn(dt, this.particles, this.region, this.cam.x, this.cam.y, this.vw, this.vh);
    this.spawnAmbient(dt);
    this.updateInteraction();
    this.checkBossTrigger();
    this.terrain.warm(this.cam.x, this.cam.y, this.vw, this.vh);
    this.updateToasts(dt);
    this.updateWhale(dt);
    this.checkLandmarks();
    this.emit();
  }

  private checkLandmarks() {
    if (this.world.id !== "over" || this.busy || this.boss || !this.flags.intro) return;
    const p = this.player;
    for (const l of LANDMARKS) {
      if (this.flags.visited.includes(l.id) || dist(p.x, p.y, l.x * TILE + 8, l.y * TILE + 8) > l.r * TILE) continue;
      this.flags.visited.push(l.id);
      ui.set({ bigText: { title: l.name, sub: `✦ 発見 ― ${l.text}`, color: "#ffe0a0", key: this.bannerKey++ } });
      audio.sfx("shrine");
      this.player.gainExp(20, this);
      break;
    }
  }

  private updateWhale(dt: number) {
    const w = this.whale;
    if (w) {
      w.t += dt;
      w.x += w.vx * dt;
      if (w.t > w.dur) this.whale = null;
      return;
    }
    const r = this.region;
    if (this.boss || this.script.length || !(r === "village" || r === "tree" || r === "forest")) return;
    this.whaleTimer -= dt;
    if (this.whaleTimer > 0) return;
    this.whaleTimer = rand(80, 130);
    this.whale = { x: this.cam.x - 580, y: this.cam.y + this.vh * 0.04, vx: (this.vw + 640) / 16, t: 0, dur: 17, scale: 2 };
    audio.sfx("whale");
    this.toast("天鯨が空を渡ってゆく……", "#a8d8ff");
  }

  private respawnEnemies(dt: number) {
    for (const e of this.enemies) {
      if (!e.dead || e.summoned) continue;
      e.deadT += dt;
      if (e.deadT > 40 && dist(e.hx, e.hy, this.player.x, this.player.y) > 400) e.revive();
    }
  }

  private spawnAmbient(dt: number) {
    if (this.world.id !== "over") return;
    const props = this.propsIn(this.cam.x - 60, this.cam.y - 20, this.cam.x + this.vw + 60, this.cam.y + this.vh + 120);
    for (const p of props) {
      if (p.t === "house" && Math.random() < dt * 2.4) this.particles.add({ x: p.x + 23 + rand(-2, 2), y: p.y - 86, vx: rand(4, 10), vy: rand(-18, -10), kind: "smoke", color: "#c8c0e0", size: 4, life: 2.6 });
      if (p.t === "brazier" && Math.random() < dt * 8) this.particles.add({ x: p.x + rand(-4, 4), y: p.y - 24, vx: rand(-6, 6), vy: rand(-30, -14), kind: "ember", color: p.light?.color ?? "#ff8a20", life: rand(0.5, 1.2) });
      if ((p.t === "crystalL" || p.t === "crystalH") && Math.random() < dt * 1.6) this.particles.add({ x: p.x + rand(-18, 18), y: p.y - rand(4, p.t === "crystalH" ? 100 : 50), vy: -6, kind: "star", color: p.light?.color ?? "#80e0ff", size: 2, life: 0.8 });
      if (p.t === "mushroom" && Math.random() < dt * 1.2) this.particles.add({ x: p.x + rand(-20, 20), y: p.y - rand(20, 44), vy: -7, vx: rand(-4, 4), kind: "firefly", color: p.light?.color ?? "#80ffe0", life: 2.5 });
    }
    // 滝のしぶき
    for (const f of this.world.waterfalls) {
      const x = f.x * TILE + 8, y = f.y * TILE + 70;
      if (Math.abs(x - this.cam.x - this.vw / 2) < this.vw && Math.abs(y - this.cam.y - this.vh / 2) < this.vh && Math.random() < dt * 2)
        this.particles.add({ x: x + rand(-8, 8), y: y + rand(-4, 6), vx: rand(-14, 14), vy: rand(-16, -4), g: 30, color: f.lava ? "#ffb040" : "#e8f8ff", life: rand(0.5, 1) });
    }
  }

  private updateFairy(dt: number) {
    const p = this.player;
    const tx = p.x - p.dx * 15 + Math.sin(this.time * 1.7) * 6;
    const ty = p.y - 26 - p.dy * 6 + Math.sin(this.time * 3.1) * 3;
    const k = Math.min(1, dt * 3.6);
    this.fairy.x += (tx - this.fairy.x) * k;
    this.fairy.y += (ty - this.fairy.y) * k;
    if (Math.random() < dt * 9) this.particles.add({ x: this.fairy.x + rand(-2, 2), y: this.fairy.y + rand(-2, 2), vy: rand(4, 14), color: Math.random() < 0.5 ? "#fff6b0" : "#b0f0ff", life: rand(0.3, 0.7) });
  }

  private updateCamera(dt: number) {
    const p = this.player;
    let tx = p.x, ty = p.y - 12;
    if (this.camFocus) {
      tx = this.camFocus.x;
      ty = this.camFocus.y;
    } else if (this.boss && this.boss.active && !this.boss.dead) {
      const f = this.boss.focus();
      const fr = this.boss.frame();
      tx = clamp(lerp(p.x, f.x, 0.45), p.x - this.vw * 0.36, p.x + this.vw * 0.36);
      const mid = (Math.min(p.y - 36, fr.top) + Math.max(p.y + 30, fr.bottom)) / 2 - 12;
      ty = clamp(mid, p.y - this.vh * 0.38, p.y + this.vh * 0.34);
    } else if (p.moving) {
      tx += p.dx * 18;
      ty += p.dy * 14;
    }
    const cx = tx - this.vw / 2, cy = ty - this.vh / 2;
    const k = this.camFocus ? 1 : Math.min(1, dt * 5.5);
    this.cam.x += (cx - this.cam.x) * k;
    this.cam.y += (cy - this.cam.y) * k;
    this.clampCamera();
  }
  private clampCamera() {
    const W = this.world.w * TILE, H = this.world.h * TILE;
    this.cam.x = W > this.vw ? clamp(this.cam.x, 0, W - this.vw) : (W - this.vw) / 2;
    this.cam.y = H > this.vh ? clamp(this.cam.y, 0, H - this.vh) : (H - this.vh) / 2;
  }
  private snapCamera() {
    const f = this.camFocus ?? { x: this.player.x, y: this.player.y - 12 };
    this.cam.x = f.x - this.vw / 2;
    this.cam.y = f.y - this.vh / 2;
    this.clampCamera();
  }

  private showBanner(title: string, sub: string) {
    ui.set({ banner: { title, sub, key: this.bannerKey++ } });
  }

  private updateRegion(dt: number) {
    if (this.world.id !== "over") {
      this.region = "void";
      return;
    }
    const r = this.world.regionAt(this.player.x, this.player.y);
    if (r !== this.pendingRegion) {
      this.pendingRegion = r;
      this.regionTimer = 0;
    }
    this.regionTimer += dt;
    if (r !== this.region && this.regionTimer > 0.5 && !this.script.length) {
      this.region = r;
      this.showBanner(REGIONS[r].name, REGIONS[r].sub);
      if (!this.boss) audio.play(REGIONS[r].music);
      const first = FIRST_VISIT[r];
      if (first && this.flags.intro && !this.boss && !this.flags.visited.includes(r)) {
        this.flags.visited.push(r);
        this.run({ k: "wait", t: 0.9 }, { k: "say", lines: first });
      }
      if (r === "tree" && this.flags.intro && !this.flags.visited.includes("tree")) {
        this.flags.visited.push("tree");
        const t = this.treePos;
        this.run(
          { k: "call", fn: () => ui.set({ letterbox: true, fade: true }) },
          { k: "wait", t: 0.6 },
          {
            k: "call",
            fn: () => {
              this.setZoom(2);
              this.camFocus = { x: t.x, y: t.y - 180 };
              this.snapCamera();
              ui.set({ fade: false });
            },
          },
          { k: "pan", x: t.x, y: t.y - 270, dur: 2.0 },
          { k: "say", lines: lines("L:見て、アルト……神樹エルディア。この大陸を空に支えている柱だよ。", "L:葉の光が弱くなってる……急がないと。") },
          { k: "call", fn: () => ui.set({ fade: true }) },
          { k: "wait", t: 0.6 },
          {
            k: "call",
            fn: () => {
              this.setZoom(0);
              this.camFocus = null;
              this.snapCamera();
              ui.set({ letterbox: false, fade: false });
            },
          }
        );
      }
    }
  }

  // ====================== 会話 / イベント ======================
  run(...steps: Step[]) {
    this.script.push(...steps);
  }

  private updateScript(dt: number) {
    const s = this.script[0];
    if (!s) return;
    switch (s.k) {
      case "say":
        if (!s.started) {
          s.started = true;
          this.say(s.lines, { onDone: () => this.script.shift() });
        }
        break;
      case "wait":
        s.t -= dt;
        if (s.t <= 0) this.script.shift();
        break;
      case "pan": {
        if (s.t === undefined) {
          s.t = 0;
          s.sx = this.cam.x + this.vw / 2;
          s.sy = this.cam.y + this.vh / 2;
        }
        s.t += dt;
        const k = easeInOut(s.t / s.dur);
        this.camFocus = { x: lerp(s.sx!, s.x, k), y: lerp(s.sy!, s.y, k) };
        if (s.t >= s.dur) this.script.shift();
        break;
      }
      case "call":
        this.script.shift();
        s.fn();
        break;
    }
  }

  say(ls: Line[], opts: { choices?: string[]; onChoose?: (i: number) => void; onDone?: () => void } = {}) {
    this.dialogue = { lines: ls, i: 0, shown: 0, choice: 0, ...opts };
    this.emitDialogue();
  }

  private updateDialogue(dt: number) {
    const d = this.dialogue;
    if (!d) return;
    const len = d.lines[d.i].t.length;
    if (d.shown < len) {
      const before = Math.floor(d.shown / 3);
      d.shown = Math.min(len, d.shown + dt * 44);
      if (Math.floor(d.shown / 3) !== before) audio.sfx("blip");
    }
    const choosing = d.choices && d.i === d.lines.length - 1 && d.shown >= len;
    const ok = input.hit("interact") || input.hit("attack");
    if (choosing) {
      const n = d.choices!.length;
      if (input.hit("up")) {
        d.choice = (d.choice + n - 1) % n;
        audio.sfx("select");
      }
      if (input.hit("down")) {
        d.choice = (d.choice + 1) % n;
        audio.sfx("select");
      }
      if (input.hit("menu")) this.choose(n - 1);
      else if (ok) this.choose(d.choice);
    } else if (ok) this.advance();
    input.consume("interact");
    input.consume("attack");
    input.consume("menu");
    this.emitDialogue();
  }

  advance() {
    const d = this.dialogue;
    if (!d) return;
    const len = d.lines[d.i].t.length;
    if (d.shown < len) d.shown = len;
    else if (d.i < d.lines.length - 1) {
      d.i++;
      d.shown = 0;
    } else if (!d.choices) {
      this.dialogue = null;
      d.onDone?.();
    }
    this.emitDialogue();
  }

  choose(i: number) {
    const d = this.dialogue;
    if (!d) return;
    this.dialogue = null;
    audio.sfx("confirm");
    d.onChoose?.(i);
    d.onDone?.();
    this.emitDialogue();
  }

  private emitDialogue() {
    const d = this.dialogue;
    const cur = ui.get().dialogue;
    if (!d) {
      if (cur) ui.set({ dialogue: null });
      return;
    }
    const l = d.lines[d.i];
    const shown = Math.floor(d.shown);
    const choices = d.choices && d.i === d.lines.length - 1 && d.shown >= l.t.length ? d.choices : null;
    if (cur && cur.text === l.t && cur.shown === shown && cur.choices === choices && cur.choiceIndex === d.choice && cur.speaker === l.s) return;
    ui.set({ dialogue: { speaker: l.s, portrait: l.p, text: l.t, shown, choices, choiceIndex: d.choice } });
  }

  // ====================== インタラクション ======================
  private updateInteraction() {
    let found: Interactable | null = null;
    const p = this.player;
    if (!this.busy && this.world.id === "over" && p.state !== "dead") {
      let best = 999;
      const consider = (x: number, y: number, r: number, label: string, act: () => void) => {
        const d = dist(p.x, p.y, x, y);
        if (d < r && d < best) {
          best = d;
          found = { label, x, y, act };
        }
      };
      for (const n of this.world.npcs) consider(n.x, n.y, 26, "話す", () => this.talk(n.id));
      for (const c of this.world.chests) if (!this.flags.chests.includes(c.id)) consider(c.x, c.y, 22, "宝箱を開ける", () => this.openChest(c.id));
      for (const s of this.world.shrines) consider(s.x, s.y + 6, 32, "祠に祈る", () => this.pray(s.id));
      for (const l of this.world.lores) consider(l.x, l.y, 22, "石碑を読む", () => this.readLore(l.id));
      const t = this.treePos;
      consider(t.x, t.y + 6, 34, "神樹の扉を調べる", () => this.treeDoor());
      consider(99 * TILE + 8, 93 * TILE + 14, 20, "道標を読む", () => this.say(lines("*:【道標】　西 … 翠緑の大森林　/　東 … 焔の荒野　/　北 … 氷晶の聖域")));
      for (const pr of this.propsIn(p.x - 30, p.y - 30, p.x + 30, p.y + 30)) {
        if (pr.gate && !this.flags.cores[pr.gate])
          consider(pr.x, pr.y - 4, 28, "調べる", () =>
            this.say(pr.gate === "forest" ? lines("*:禍々しい瘴気の茨が橋を塞いでいる。森の力があれば祓えそうだ。", "L:翠の星核が必要だね。西の大森林へ行こう！") : lines("*:巨大な氷壁が橋を塞いでいる。凄まじい熱があれば溶かせそうだ。", "L:焔の星核の熱なら、きっと！"))
          );
      }
    }
    this.interact = found;
    if (this.interact && input.hit("interact")) {
      input.consume("interact");
      (this.interact as Interactable).act();
    }
  }

  private talk(id: string) {
    audio.sfx("select");
    const p = this.player;
    const next = (key: string, n: number) => {
      const i = this.talkIdx[key] ?? 0;
      this.talkIdx[key] = i + 1;
      return i % n;
    };
    if (id === "elder") this.say(elderLines(this.flags.cores));
    else if (id === "nono") this.say(lines(pick(NONO)));
    else if (id === "cecil") this.say(lines(CECIL[next("cecil", CECIL.length)]));
    else if (id === "baldo") this.say(lines(BALDO[next("baldo", BALDO.length)]));
    else if (id === "smith") {
      if (p.weapon >= 5) {
        this.say(lines("S:これ以上は神様の仕事だ。立派な星の剣になったぜ！"));
        return;
      }
      const cost = 120 + p.weapon * 180;
      this.say(lines(`S:よう灯守り！　星屑を持ってきな。お前の剣を鍛え直してやる。（現在 +${p.weapon}）`), {
        choices: [`剣を鍛える（星屑 ${cost}）`, "やめる"],
        onChoose: (i) => {
          if (i !== 0) return;
          if (p.gold < cost) {
            this.say(lines("S:星屑が足りねえな。魔物を倒して集めてきな。"));
            return;
          }
          p.gold -= cost;
          p.weapon++;
          audio.sfx("levelup");
          this.shake(5);
          this.particles.burst(p.x, p.y - 10, ["#ffe060", "#ffffff", "#ff8a30"], 60, 160, { size: 2 });
          this.say(lines("S:カン！　カン！　カァン！　……どうだ、星の輝きが宿ったろう！", `*:剣が +${p.weapon} に強化された！（攻撃力 ${p.atk}）`));
          this.save();
        },
      });
    } else if (id === "mirei") {
      this.say(lines("M:いらっしゃい、アルトくん。旅には備えが大切よ。"), {
        choices: ["薬草の雫を1本（星屑 40）", "3本まとめて（星屑 100）", "やめる"],
        onChoose: (i) => {
          if (i === 2) return;
          const cost = i === 0 ? 40 : 100;
          const n = i === 0 ? 1 : 3;
          if (p.gold < cost) {
            this.say(lines("M:ごめんね、星屑が足りないみたい。"));
            return;
          }
          p.gold -= cost;
          p.potions += n;
          audio.sfx("chest");
          this.say(lines(`M:はい、どうぞ。無理はしないでね。（薬草の雫 ×${p.potions}）`));
          this.save();
        },
      });
    }
  }

  private openChest(id: string) {
    const c = this.world.chests.find((x) => x.id === id)!;
    this.flags.chests.push(id);
    const p = this.player;
    audio.sfx("chest");
    this.particles.burst(c.x, c.y - 10, ["#fff6b0", "#ffd040", "#ffffff"], 40, 110, { g: 60 });
    this.particles.add({ x: c.x, y: c.y - 8, kind: "ring", color: "#ffe060", size: 30, life: 0.5 });
    if (c.item === "potion") {
      p.potions += c.amount;
      this.toast(`薬草の雫 ×${c.amount} を手に入れた`, "#ff9aa8");
    } else if (c.item === "gold") {
      this.drop(c.x, c.y + 8, c.amount, false);
      this.toast(`星屑 ${c.amount} を手に入れた`, "#ffe060");
    } else if (c.item === "life") {
      p.bonusHp += 20;
      p.hp += 20;
      ui.set({ bigText: { title: "生命の果実", sub: "最大HP +20", color: "#ff8a9a", key: this.bannerKey++ } });
    } else {
      p.bonusMp += 10;
      p.mp += 10;
      ui.set({ bigText: { title: "星の雫", sub: "最大MP +10", color: "#8ac8ff", key: this.bannerKey++ } });
    }
    this.save();
  }

  private pray(id: string) {
    const p = this.player;
    const s = this.shrine(id);
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    this.respawnAt = id;
    audio.sfx("shrine");
    this.particles.add({ x: s.x, y: s.y - 10, kind: "ring", color: "#8af0ff", size: 60, life: 0.8 });
    for (let i = 0; i < 40; i++) this.particles.add({ x: s.x + rand(-30, 30), y: s.y + rand(-10, 10), vy: rand(-60, -20), color: i % 2 ? "#bff8ff" : "#ffffff", kind: "star", size: 2, life: rand(0.5, 1.3) });
    if (!this.flags.shrines.includes(id)) {
      this.flags.shrines.push(id);
      ui.set({ bigText: { title: s.name, sub: "星の祠に灯がともった", color: "#8af0ff", key: this.bannerKey++ } });
    } else this.toast("力が満ちた。記録しました。", "#8af0ff");
    this.save();
    if (this.flags.shrines.length >= 2)
      this.say(lines(`*:${s.name}が静かに輝いている。`), {
        choices: ["星の道で移動する", "とどまる"],
        onChoose: (i) => {
          if (i === 0) ui.set({ menu: "travel" });
        },
      });
  }

  travel(id: string) {
    ui.set({ menu: null, fade: true });
    audio.sfx("core");
    this.run(
      { k: "wait", t: 0.6 },
      {
        k: "call",
        fn: () => {
          this.respawnAt = id;
          this.placeAtShrine(id);
          this.particles.burst(this.player.x, this.player.y - 10, ["#bff8ff", "#ffffff", "#8af0ff"], 50, 140);
          ui.set({ fade: false });
          this.showBanner(REGIONS[this.region].name, REGIONS[this.region].sub);
          audio.play(REGIONS[this.region].music);
          this.save();
        },
      }
    );
  }

  private readLore(id: string) {
    const l = LORE[id];
    if (!this.flags.lores.includes(id)) {
      this.flags.lores.push(id);
      ui.set({ lores: [...this.flags.lores] });
      this.toast("伝承を記録した（メニュー → 伝承）", "#7ff6ff");
      this.player.gainExp(15, this);
    }
    audio.sfx("shrine");
    this.say(lines(`*:【${l.title}】`, `*:${l.text}`));
  }

  private treeDoor() {
    const c = this.flags.cores;
    if (!(c.forest && c.fire && c.ice)) {
      this.say(lines("*:神樹の扉は固く閉ざされている。三つの星核の光が必要だ。"));
      return;
    }
    this.say(lines("*:三つの星核が共鳴している……扉を開きますか？"), {
      choices: ["扉を開き、星喰みに挑む", "まだ準備する"],
      onChoose: (i) => {
        if (i === 0) this.enterVoid();
      },
    });
  }

  private enterVoid() {
    this.run(
      { k: "say", lines: lines("*:三つの星核が光を放ち、神樹の扉がゆっくりと開いていく……", "L:この奥に星喰みがいる。……行こう、アルト！") },
      {
        k: "call",
        fn: () => {
          audio.sfx("gate");
          this.gateOpen = 0.01;
          this.shake(6);
          ui.set({ letterbox: true });
        },
      },
      { k: "wait", t: 2.4 },
      { k: "call", fn: () => ui.set({ fade: true }) },
      { k: "wait", t: 0.9 },
      {
        k: "call",
        fn: () => {
          this.gateOpen = 0;
          this.setWorld("void");
          this.player.place(20 * TILE + 8, 29 * TILE);
          this.player.facing = 3;
          this.player.dy = -1;
          this.player.hp = this.player.maxHp;
          this.player.mp = this.player.maxMp;
          this.fairy = { x: this.player.x - 16, y: this.player.y - 30 };
          this.region = "void";
          this.ambient = [...REGIONS.void.ambient];
          this.camFocus = null;
          this.snapCamera();
          audio.play(null);
          ui.set({ fade: false, letterbox: false });
          this.showBanner(REGIONS.void.name, REGIONS.void.sub);
        },
      },
      { k: "wait", t: 1.6 },
      { k: "call", fn: () => this.startBoss("nox", 20 * TILE + 8, 20 * TILE, 12 * TILE) }
    );
  }

  // ====================== ボス ======================
  private checkBossTrigger() {
    if (this.boss || this.world.id !== "over" || this.busy) return;
    for (const a of this.world.arenas) {
      const info = BOSS_INFO[a.boss];
      if (info.core && this.flags.cores[info.core]) continue;
      const cx = a.x * TILE + 8, cy = a.y * TILE + 8;
      if (dist(this.player.x, this.player.y, cx, cy) < a.r * TILE - 18) this.startBoss(a.boss, cx, cy, a.r * TILE);
    }
  }

  private startBoss(id: string, cx: number, cy: number, R: number) {
    const b = createBoss(id, cx, cy, R);
    this.boss = b;
    this.projectiles = [];
    this.hazards = [];
    for (const e of this.enemies) if (dist(e.x, e.y, cx, cy) < R + 60) e.dead = true;
    audio.play(null);
    const info = BOSS_INFO[id];
    const f = b.focus();
    const retry = this.seenBoss.has(id);
    this.seenBoss.add(id);
    this.run(
      { k: "call", fn: () => ui.set({ letterbox: true }) },
      { k: "pan", x: f.x, y: f.y, dur: 1.3 },
      {
        k: "call",
        fn: () => {
          this.setZoom(1);
          this.camFocus = { x: f.x, y: f.y };
          this.snapCamera();
          this.flashScreen("#ffffff", 0.5);
          ui.set({ bossIntro: { name: info.name, title: info.title, key: this.bannerKey++ } });
          audio.sfx("roar");
          this.shake(9);
          this.particles.add({ x: f.x, y: f.y, kind: "ring", color: info.color, size: 140, life: 0.9 });
        },
      },
      { k: "wait", t: retry ? 1.6 : 2.6 },
      { k: "call", fn: () => ui.set({ bossIntro: null }) },
      ...(retry ? [] : [{ k: "say" as const, lines: BOSS_PRE[id] }]),
      {
        k: "call",
        fn: () => {
          b.active = true;
          this.camFocus = null;
          ui.set({ letterbox: false });
          audio.play(id === "nox" ? "final" : "boss");
        },
      }
    );
  }

  private lockArena() {
    const b = this.boss;
    if (!b || b.dead || this.player.state === "dead") return;
    const p = this.player;
    const limit = b.R - 6;
    if (b.id === "nox") return;
    const d = dist(p.x, p.y, b.cx, b.cy);
    if (d > limit) {
      p.x = b.cx + ((p.x - b.cx) / d) * limit;
      p.y = b.cy + ((p.y - b.cy) / d) * limit;
    }
  }

  onNoxPhase2() {
    ui.set({ letterbox: true });
    this.run({ k: "wait", t: 0.6 }, { k: "say", lines: NOX_PHASE2 }, { k: "call", fn: () => ui.set({ letterbox: false }) });
  }

  onBossDefeated() {
    const b = this.boss!;
    // 相打ちの場合は主人公を踏みとどまらせる
    if (this.player.state === "dead" || this.deathT >= 0) {
      this.player.state = "idle";
      this.player.hp = 1;
      this.deathT = -1;
      ui.set({ gameOver: false });
    }
    const info = BOSS_INFO[b.id];
    this.slow = 1.4;
    this.shake(14);
    this.flashScreen("#ffffff", 0.7);
    audio.play(null);
    audio.sfx("boom");
    this.hazards = [];
    this.projectiles = [];
    for (const e of this.enemies) if (e.summoned) e.dead = true;
    this.enemies = this.enemies.filter((e) => !e.summoned);
    const f = b.focus();
    const post = BOSS_POST[b.id];
    this.run(
      { k: "call", fn: () => ui.set({ letterbox: true, boss: null }) },
      { k: "pan", x: f.x, y: f.y, dur: 0.8 },
      { k: "wait", t: 2.4 }
    );
    if (b.id === "nox") {
      this.run(
        { k: "say", lines: post },
        { k: "call", fn: () => { audio.sfx("core"); this.flashScreen("#fff6d0", 1.4); ui.set({ fade: true }); } },
        { k: "wait", t: 1.8 },
        {
          k: "call",
          fn: () => {
            this.flags.cleared = true;
            this.boss = null;
            this.setZoom(0);
            this.player.gainExp(info.exp, this);
            this.respawnAt = "tree";
            this.setWorld("over");
            this.placeAtShrine("tree");
            this.save();
            audio.play("ending");
            ui.set({ screen: "ending", fade: false, letterbox: false, boss: null, bigText: null, toasts: [] });
          },
        }
      );
      return;
    }
    this.run(
      { k: "say", lines: post.slice(0, -1) },
      { k: "call", fn: () => this.grantCore(b.id) },
      { k: "wait", t: 2.6 },
      { k: "say", lines: post.slice(-1) },
      {
        k: "call",
        fn: () => {
          this.boss = null;
          this.camFocus = null;
          this.setZoom(0);
          ui.set({ letterbox: false });
          audio.play(REGIONS[this.region].music);
          this.save();
        },
      }
    );
  }

  private grantCore(id: string) {
    const info = BOSS_INFO[id];
    const core = info.core!;
    this.flags.cores[core] = true;
    const p = this.player;
    p.gold += info.gold;
    p.gainExp(info.exp, this);
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    const skill: Record<string, SkillId> = { forest: "heal", fire: "flame", ice: "frost" };
    const sk = SKILLS[skill[core]];
    ui.set({ bigText: { title: info.coreName, sub: `スキル『${sk.name}』（${sk.key}）を習得！`, color: info.color, key: this.bannerKey++ } });
    audio.sfx("core");
    this.flashScreen(info.color, 0.45);
    for (let i = 0; i < 80; i++) {
      const a = (i / 80) * TAU * 3;
      const r = 30 + i;
      this.particles.add({ x: p.x + Math.cos(a) * r, y: p.y - 12 + Math.sin(a) * r * 0.6, vx: -Math.cos(a) * r * 0.9, vy: -Math.sin(a) * r * 0.55, color: i % 3 ? info.color : "#ffffff", kind: "star", size: 2, life: 1.1 });
    }
    this.world.rebuildSolids(this.flags.cores);
    for (const pr of this.world.props) {
      if (pr.gate !== core) continue;
      this.particles.burst(pr.x, pr.y - 16, core === "forest" ? ["#d060ff", "#6a2a70", "#ffffff"] : ["#e0f8ff", "#80d0ff", "#ffffff"], 40, 90, { size: 2, g: 80, life: 1.2 });
    }
    this.save();
  }

  // ====================== 戦闘ヘルパー ======================
  targets(): Target[] {
    if (this.targetCache) return this.targetCache.filter((t) => !("dead" in t.owner) || !t.owner.dead);
    const list: Target[] = [];
    const p = this.player;
    for (const e of this.enemies) if (!e.dead && Math.abs(e.x - p.x) < 340 && Math.abs(e.y - p.y) < 260) list.push(enemyTargetOf(e));
    if (this.boss && this.boss.active && !this.boss.dead) list.push(...this.boss.targets());
    this.targetCache = list;
    return list;
  }

  damageTarget(tg: Target, dmg: number, crit: boolean, _x: number, _y: number) {
    void _x;
    void _y;
    tg.owner.damage(dmg, this, crit);
  }

  shoot(b: Projectile) {
    if (this.projectiles.length < 400) this.projectiles.push(b);
  }

  text(x: number, y: number, t: string, color: string, big = false) {
    this.texts.push({ x, y, text: t, color, t: 0, big });
  }

  shake(n: number) {
    if (ui.get().settings.shake) this.shakeAmt = Math.max(this.shakeAmt, n);
  }

  flashScreen(color: string, a: number) {
    this.flash = { color, a };
  }

  drop(x: number, y: number, gold: number, potion: boolean) {
    const n = clamp(Math.ceil(gold / 12), 1, 8);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      this.pickups.push({ x, y, vx: Math.cos(a) * rand(30, 70), vy: Math.sin(a) * rand(20, 50), z: 2, vz: rand(60, 110), t: 0, kind: "gold", value: Math.floor(gold / n) + (i < gold % n ? 1 : 0) });
    }
    if (potion) this.pickups.push({ x, y, vx: rand(-30, 30), vy: rand(-20, 20), z: 2, vz: 100, t: 0, kind: "potion", value: 1 });
  }

  toast(t: string, color = "#ffffff") {
    const id = this.toastId++;
    const list = [...ui.get().toasts.slice(-3), { id, text: t, color }];
    ui.set({ toasts: list });
    this.toastTimers.push({ id, t: 3.4 });
  }

  private updateToasts(dt: number) {
    if (!this.toastTimers.length) return;
    for (const t of this.toastTimers) t.t -= dt;
    const gone = new Set(this.toastTimers.filter((t) => t.t <= 0).map((t) => t.id));
    if (gone.size) {
      this.toastTimers = this.toastTimers.filter((t) => t.t > 0);
      ui.set({ toasts: ui.get().toasts.filter((t) => !gone.has(t.id)) });
    }
  }

  levelUp() {
    const p = this.player;
    audio.sfx("levelup");
    ui.set({ bigText: { title: "LEVEL UP!", sub: `Lv.${p.level}　HP・MP・攻撃力が上昇した`, color: "#ffe060", key: this.bannerKey++ } });
    for (let i = 0; i < 50; i++) this.particles.add({ x: p.x + rand(-14, 14), y: p.y + rand(-4, 4), vy: rand(-130, -40), color: i % 3 ? "#ffe060" : "#ffffff", kind: i % 4 ? "px" : "star", size: i % 4 ? 1 : 2, life: rand(0.5, 1.2), drag: 1.5 });
    this.particles.add({ x: p.x, y: p.y - 6, kind: "ring", color: "#ffe060", size: 50, life: 0.6 });
  }

  skillUnlocked(id: SkillId) {
    const c = this.flags.cores;
    return id === "bolt" ? this.flags.intro : id === "heal" ? c.forest : id === "flame" ? c.fire : c.ice;
  }

  startUltimate() {
    this.ultT = 0.001;
    this.ultHit = false;
  }

  private updateUltimate(dt: number) {
    this.ultT += dt;
    const p = this.player;
    if (this.ultT < 0.9) {
      for (let i = 0; i < 4; i++) {
        const a = rand(0, TAU), r = rand(60, 200);
        this.particles.add({ x: p.x + Math.cos(a) * r, y: p.y - 10 + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r * 2, vy: -Math.sin(a) * r * 1.4, color: pick(["#ffe890", "#c890ff", "#80f0ff", "#ffffff"]), kind: "spark", life: 0.5, size: 2 });
      }
    } else if (!this.ultHit) {
      this.ultHit = true;
      this.flashScreen("#fff6e0", 1);
      this.shake(16);
      this.hitstop = 0.12;
      const onScreen = this.targets().filter((t) => Math.abs(t.x - p.x) < this.vw * 0.7 && Math.abs(t.y - p.y) < this.vh * 0.8);
      const done = new Set<object>();
      for (const t of onScreen) {
        if (done.has(t.owner)) continue;
        done.add(t.owner);
        t.owner.damage(p.atk * 9 * rand(0.95, 1.05), this, true);
        this.particles.burst(t.x, t.y, ["#ffffff", "#ffe890", "#c890ff"], 30, 160, { size: 2 });
      }
      this.projectiles = this.projectiles.filter((b) => b.from === "player");
      this.hazards = this.hazards.filter((h) => h.owner === "player");
      for (let i = 0; i < 160; i++) {
        const a = rand(0, TAU), s = rand(40, 340);
        this.particles.add({ x: p.x, y: p.y - 10, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, color: pick(["#ffe890", "#c890ff", "#80f0ff", "#ffffff"]), kind: i % 5 ? "spark" : "star", size: 2, life: rand(0.4, 1.1), drag: 2 });
      }
    }
    if (this.ultT > 2) this.ultT = 0;
  }

  onPlayerDeath() {
    this.deathT = 0;
    this.slow = 1;
    audio.play(null);
    audio.sfx("boom");
    this.flashScreen("#ff0020", 0.5);
  }

  respawn() {
    const void_ = this.world.id === "void";
    this.resetState();
    this.resetUI();
    if (void_) this.setWorld("over");
    else {
      this.projectiles = [];
      this.hazards = [];
      this.enemies = this.enemies.filter((e) => !e.summoned);
      for (const e of this.enemies) e.revive();
    }
    const p = this.player;
    p.state = "idle";
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.potions = Math.max(p.potions, 2);
    this.placeAtShrine(this.respawnAt);
    this.showBanner(REGIONS[this.region].name, REGIONS[this.region].sub);
    audio.play(REGIONS[this.region].music);
    this.save();
  }

  questTarget(): { x: number; y: number } | null {
    if (this.world.id !== "over") return null;
    const q = questFor(this.flags.intro, this.flags.cores);
    if (q.target === "elder") return this.over.npcs.find((n) => n.id === "elder")!;
    if (q.target === "tree") return this.flags.cleared ? null : this.treePos;
    const a = this.over.arenas.find((x) => x.boss === q.target)!;
    // 門がある場合は手前を案内
    if (q.target === "ignis" && !this.flags.cores.forest) return this.treePos;
    return { x: a.x * TILE + 8, y: a.y * TILE + 8 };
  }

  private emit() {
    const p = this.player;
    const hud: HudState = {
      hp: Math.ceil(p.hp), maxHp: p.maxHp, mp: Math.floor(p.mp), maxMp: p.maxMp, exp: p.exp, nextExp: p.nextExp, level: p.level,
      gold: p.gold, potions: p.potions, atk: p.atk, def: p.def, weapon: p.weapon, ult: Math.floor(p.ult * 50) / 50,
      cores: { ...this.flags.cores },
      cd: {
        bolt: Math.ceil((p.cds.bolt / SKILLS.bolt.cd) * 20) / 20,
        heal: Math.ceil((p.cds.heal / SKILLS.heal.cd) * 40) / 40,
        flame: Math.ceil((p.cds.flame / SKILLS.flame.cd) * 30) / 30,
        frost: Math.ceil((p.cds.frost / SKILLS.frost.cd) * 30) / 30,
        dash: Math.ceil((p.dashCd / 0.55) * 8) / 8,
      },
      playTime: Math.floor(this.playTime),
    };
    const key = JSON.stringify(hud);
    if (key !== this.hudKey) {
      this.hudKey = key;
      ui.set({ hud });
    }
    const b = this.boss;
    const cur = ui.get().boss;
    if (b && b.active && !b.dead && this.deathT < 0) {
      const info = BOSS_INFO[b.id];
      if (!cur || cur.hp !== b.hp || cur.phase !== b.phase) ui.set({ boss: { name: info.name, title: info.title, hp: b.hp, maxHp: b.maxHp, phase: b.phase } });
    } else if (cur) ui.set({ boss: null });
    const prompt = this.interact ? (this.interact as Interactable).label : null;
    const quest = this.flags.cleared ? "世界は救われた。自由に旅を続けよう" : questFor(this.flags.intro, this.flags.cores).text;
    ui.set({ prompt, quest, region: REGIONS[this.region].name });
  }
}
