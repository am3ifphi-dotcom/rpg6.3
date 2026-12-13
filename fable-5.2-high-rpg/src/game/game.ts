// 星骸のレガリア — ゲーム本体
import { W, H, GY, Parts, glow, clamp, Pix, P, hex, ramp, bayer, alpha } from './pix';
import { text, tw, tiny, textMask, preloadFont } from './text';
import { input, bindKeys } from './input';
import { initAudio, playMusic, se, toggleMute } from './audio';
import { getChar, drawChar, drawScarf, getFoe, props } from './sprites';
import { getBoss } from './bosses';
import { getScene, drawScene, drawFront, buildTitle, Scene, TitleArt } from './scenery';
import { Member, makeMember, REGIONS, ITEMS, SKILLS, FOES, SERA_JOIN, PROLOGUE, EPILOGUE, FoeSpawn, NpcDef, needExp } from './data';
import { ui, Co, wait, win, menu, say, clock, bigText, bar } from './ui';
import { runBattle, drawBattle, tickBattle, endBattle } from './battle';

const UI_TEXT = 'はじめからつづきから星骸のレガリア←→↑↓：移動話す・調べるメニュー決定えらぶけってい戦いに勝利した経験値を得たレベルに上がった覚えた仲間になった宝箱を開けた個手に入れた星晶のあたたかな光が、傷と疲れを癒していく旅の記憶を刻みましたリオの灯は闇に呑まれたしかし呼び戻すとじるつよさどうぐ持っていない身を守っているたたかう星術ぼうぎょ角撃森羅の咆哮かみくだく冥府の息吹骨の雨終焉の光虚空の掌星喰みが真の姿を現す集めている立ちはだかるあらわれたたち会心×＋次まであなたを最後の灯守ありがとう完効果がなかった使った音';
const SAVE = 'seigai-regalia-v1';
interface FieldFoe { def: FoeSpawn; x: number; home: number; dir: number; alive: boolean }

export function startGame(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  let stopped = false, raf = 0;
  const unbind = bindKeys(initAudio);
  ui.length = 0; endBattle();

  const G = {
    mode: 'load', t: 0, co: null as Co | null, ready: false,
    party: [] as Member[], items: {} as Record<string, number>, flags: {} as Record<string, boolean>,
    ri: 0, scene: null as Scene | null, px: 200, face: 1, moving: false, walkT: 0, cam: 0, camT: null as number | null,
    fx: 170, fface: 1, fmove: false, guest: null as null | { x: number },
    parts: new Parts(), fade: 1, fadeT: 1, fadeV: 0.03, fadeC: '#000000',
    card: null as null | { a: string; b: string; c: string; t: number }, foes: [] as FieldFoe[],
    title: null as TitleArt | null, pan: 150, logoA: 0, tmenu: null as null | { items: string[]; sel: number }, logo: null as HTMLCanvasElement | null,
    wipe: 0, toast: '', toastT: 0, lines: [] as { s: string; a: number; y?: number; big?: boolean }[], dawn: 0,
  };

  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify({ ri: G.ri, px: G.px, party: G.party, items: G.items, flags: G.flags })); } catch { /* 保存不可の環境 */ } };
  const load = () => { try { const s = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (!s) return false; G.ri = s.ri; G.px = s.px; G.party = s.party; G.items = s.items; G.flags = s.flags; return true; } catch { return false; } };
  const hasSave = () => { try { return !!localStorage.getItem(SAVE); } catch { return false; } };
  const newGame = () => { G.party = [makeMember('rio', 1)]; G.items = { potion: 3, ether: 1, revive: 0 }; G.flags = {}; G.ri = 0; };
  function* fadeTo(v: number, n = 30): Co { G.fadeT = v; G.fadeV = 1 / n; yield* wait(n + 1); }

  let vig: HTMLCanvasElement | null = null;
  const vignette = () => {
    if (!vig) {
      const p = new Pix(W, H), c = alpha(hex('#05030f'), 140);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)); if (d > 0.8 && bayer(x, y) < (d - 0.8) * 1.5) p.d[y * W + x] = c; }
      vig = p.canvas();
    }
    ctx.drawImage(vig, 0, 0);
  };
  function makeLogo() {
    const m = textMask('星骸のレガリア', 2, 1), p = new Pix(m.w + 6, m.h + 8), g = P('#ffffff #fff6c8 #ffe080 #f8b048 #d07830');
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.d[y * m.w + x]) p.px(x + 3, y + 3, ramp(g, clamp((y - 5) / 32, 0, 1), x, y));
    p.outline(hex('#4a1c50')); p.outline(hex('#12081e'));
    return p.canvas();
  }

  // ================================================================ 起動・タイトル
  preloadFont(JSON.stringify([REGIONS, SKILLS, ITEMS, FOES, SERA_JOIN, PROLOGUE, EPILOGUE]) + UI_TEXT).then(() => { G.ready = true; });
  function* boot(): Co {
    while (!G.ready) yield;
    yield; yield;
    G.logo = makeLogo();
    G.title = buildTitle();
    const q = new URLSearchParams(location.search).get('shot');
    if (q) yield* debugJump(q); else yield* titleCo();
  }
  function* titleCo(): Co {
    G.mode = 'title'; G.pan = 150; G.logoA = 0; G.tmenu = null; G.fade = 1; G.fadeC = '#000000'; G.lines = [];
    playMusic('title');
    G.fadeT = 0; G.fadeV = 1 / 70;
    for (let i = 0; i < 540; i++) {
      const k = i / 540, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      G.pan = 150 * (1 - e); G.logoA = clamp((i - 350) / 110, 0, 1);
      if (i > 40 && input.hit('ok')) break;
      yield;
    }
    while (G.pan > 0.5 || G.logoA < 1) { G.pan *= 0.88; G.logoA = Math.min(1, G.logoA + 0.05); yield; }
    G.pan = 0;
    const items = hasSave() ? ['つづきから', 'はじめから'] : ['はじめから'];
    const m = (G.tmenu = { items, sel: 0 });
    yield;
    for (;;) {
      if (input.hit('down') || input.hit('up')) { m.sel = (m.sel + 1) % items.length; se('cur'); }
      if (input.hit('ok')) break;
      yield;
    }
    se('ok');
    const cont = items[m.sel] === 'つづきから';
    yield* wait(16);
    yield* fadeTo(1, 50);
    G.tmenu = null;
    if (cont && load()) yield* enterRegion(G.ri, G.px, true);
    else { newGame(); yield* introCo(); yield* enterRegion(0, 190, true); G.toast = '←→：移動　Z：話す・調べる　X：メニュー'; G.toastT = 480; }
  }
  function* showLines(list: string[], hold = 200): Co {
    for (const s of list) {
      const ln = { s, a: 0 };
      G.lines = [ln];
      for (let i = 0; i < 30; i++) { ln.a = i / 29; yield; }
      for (let i = 0; i < hold; i++) { if (i > 10 && input.hit('ok')) break; yield; }
      for (let i = 0; i < 20; i++) { ln.a = 1 - i / 19; yield; }
    }
    G.lines = [];
  }
  function* introCo(): Co {
    G.mode = 'intro'; G.pan = 0; G.lines = [];
    playMusic('title');
    yield* fadeTo(0, 60);
    yield* showLines(PROLOGUE);
    yield* fadeTo(1, 50);
  }
  function* ending(): Co {
    G.mode = 'ending'; G.pan = 0; G.dawn = 0; G.lines = []; G.card = null;
    playMusic('title');
    yield* fadeTo(0, 100);
    yield* wait(60);
    yield* showLines(EPILOGUE, 220);
    const a = { s: '星骸のレガリア', a: 0, y: 84, big: true }, b2 = { s: '── 完 ──', a: 0, y: 132 }, c = { s: 'ありがとう、最後の灯守。', a: 0, y: 156 };
    G.lines = [a, b2, c];
    for (let i = 0; i < 60; i++) { a.a = b2.a = c.a = i / 59; yield; }
    yield;
    while (!input.hit('ok')) yield;
    yield* fadeTo(1, 80);
    yield* titleCo();
  }
  function* debugJump(q: string): Co {
    const m = /^([a-z]+)(\d*)(?:x(\d+))?$/.exec(q) || ['', 'title', '', ''], n = parseInt(m[2] || '0'), x = parseInt(m[3] || '300'), lv = [1, 5, 8, 10][n] || 1;
    newGame();
    G.party = [makeMember('rio', lv)];
    if ((n > 0 || m[1] !== 'f') && m[1] !== 'j') { G.party.push(makeMember('sera', lv)); G.flags.sera = true; }
    if (m[1] === 'end') { yield* ending(); return; }
    if (m[1] !== 'f' && m[1] !== 'b' && m[1] !== 'boss' && m[1] !== 'j') { yield* titleCo(); return; }
    yield* enterRegion(n, x, m[1] === 'f' && x === 300);
    const R = REGIONS[n];
    if (m[1] === 'b') { yield* doBattle(R.foes[R.foes.length - 1].group, R.id); playMusic(R.music); yield* fadeTo(0, 30); }
    if (m[1] === 'boss' && R.boss) { yield* doBattle([R.boss.kind], R.boss.kind === 'zenos' ? 'void' : R.id); playMusic(R.music); yield* fadeTo(0, 30); }
  }

  // ================================================================ フィールド
  function* enterRegion(i: number, x: number, card: boolean): Co {
    G.ri = i;
    const R = REGIONS[i];
    G.fade = 1; G.fadeT = 1;
    yield; yield;
    G.scene = getScene(R.id);
    G.mode = 'field'; G.px = x; G.fx = x - 24; G.cam = clamp(x - W / 2, 0, G.scene.width - W); G.camT = null; G.parts.list.length = 0; G.moving = false; G.guest = null;
    G.foes = R.foes.map((d) => ({ def: d, x: d.x, home: d.x, dir: -1, alive: true }));
    playMusic(R.music);
    if (card) G.card = { a: R.chap, b: R.name, c: R.sub, t: 0 };
    yield* fadeTo(0, 40);
  }
  function* travel(to: number, fromLeft: boolean): Co {
    G.moving = false;
    yield* fadeTo(1, 36);
    const w = getSceneWidth(to);
    yield* enterRegion(to, fromLeft ? 50 : w - 50, fromLeft);
  }
  const getSceneWidth = (i: number) => [2600, 2400, 2400, 2200][i];
  function* doBattle(kinds: string[], sceneId: string): Co<boolean> {
    G.moving = false; se('enc'); G.fadeC = '#ffffff';
    for (let i = 0; i < 2; i++) { G.fade = G.fadeT = 0.75; yield* wait(4); G.fade = G.fadeT = 0; yield* wait(5); }
    G.fadeC = '#000000';
    for (let i = 0; i <= 30; i++) { G.wipe = i / 30; yield; }
    G.fade = G.fadeT = 1; G.wipe = 0;
    yield;
    if (sceneId === 'void') getScene('void');
    G.mode = 'battle'; G.card = null; G.toastT = 0;
    G.fadeT = 0; G.fadeV = 1 / 22;
    const won = yield* runBattle(G.party, G.items, kinds, sceneId, G.cam);
    yield* fadeTo(1, 34);
    endBattle(); G.mode = 'field';
    return won;
  }
  function* gameOver(): Co {
    G.mode = 'over'; G.lines = [{ s: 'リオの灯は、闇に呑まれた……', a: 0, y: 112 }, { s: 'しかし星晶の記憶が、あなたを呼び戻す。', a: 0, y: 140 }];
    yield* fadeTo(0, 20);
    for (let i = 0; i < 60; i++) { G.lines[0].a = i / 59; yield; }
    for (let i = 0; i < 60; i++) { G.lines[1].a = i / 59; yield; }
    for (let i = 0; i < 240; i++) { if (input.hit('ok')) break; yield; }
    yield* fadeTo(1, 40);
    G.lines = [];
    if (!load()) { for (const m of G.party) { m.hp = m.mhp; m.mp = m.mmp; } G.px = 60; }
    yield* enterRegion(G.ri, G.px, false);
  }
  function* encounter(f: FieldFoe): Co {
    const R = REGIONS[G.ri];
    const won = yield* doBattle(f.def.group, R.id);
    if (!won) { yield* gameOver(); return; }
    f.alive = false;
    playMusic(R.music);
    yield* fadeTo(0, 30);
  }
  function* bossEvent(): Co {
    const R = REGIONS[G.ri], bs = R.boss!;
    G.moving = false;
    if (bs.kind !== 'zenos') G.camT = clamp((G.px + bs.x + 80) / 2 - W / 2, 0, G.scene!.width - W);
    if (bs.kind !== 'zenos') se('roar');
    yield* wait(70);
    for (const [n, s] of bs.pre) yield* say(n, s);
    const won = yield* doBattle([bs.kind], bs.kind === 'zenos' ? 'void' : R.id);
    if (!won) { yield* gameOver(); return; }
    G.flags['boss' + G.ri] = true; G.camT = null;
    if (bs.kind === 'zenos') { try { localStorage.removeItem(SAVE); } catch { /* noop */ } yield* ending(); return; }
    playMusic(R.music);
    yield* fadeTo(0, 50);
    for (let i = 0; i < 40; i++) G.parts.add({ x: bs.x + 80 + (Math.random() - 0.5) * 160, y: GY - Math.random() * 120, vy: -0.4 - Math.random() * 0.6, c: i % 2 ? '#ffffff' : '#b8ffe0', life: 160, wob: 0.3, glow: 4 });
    for (const [n, s] of bs.post) yield* say(n, s);
    save();
  }
  function* seraJoin(): Co {
    G.moving = false; G.flags.sera = true;
    const g = (G.guest = { x: G.px + 270 });
    while (g.x > G.px + 46) { g.x -= 2; yield; }
    for (const [n, s] of SERA_JOIN) yield* say(n, s);
    G.party.push(makeMember('sera', Math.max(2, G.party[0].lv)));
    G.fx = g.x; G.guest = null;
    se('lvup');
    yield* say('', 'セラが仲間になった！');
  }
  function* talk(n: NpcDef): Co { G.face = n.x > G.px ? 1 : -1; for (const s of n.lines) yield* say(n.name, s); }
  function* crystal(cx: number): Co {
    se('crystal');
    for (const m of G.party) { m.hp = m.mhp; m.mp = m.mmp; }
    for (let i = 0; i < 40; i++) G.parts.add({ x: cx + (Math.random() - 0.5) * 50, y: GY - Math.random() * 50, vy: -0.5 - Math.random(), c: i % 2 ? '#ffffff' : '#8ff4ff', life: 70, wob: 0.3, glow: i % 3 ? 0 : 4 });
    save();
    yield* say('', '星晶のあたたかな光が、傷と疲れを癒していく……\n（旅の記憶を刻みました）');
  }
  function* chest(c: { x: number; item: string; n: number }): Co {
    G.flags[`c${G.ri}_${c.x}`] = true; se('chest');
    G.items[c.item] = (G.items[c.item] || 0) + c.n;
    G.parts.burst(c.x, GY - 14, 20, ['#fff6a0', '#ffffff', '#ffb050'], 2, 40, -0.02);
    yield* say('', `宝箱を開けた！\n${ITEMS[c.item].name} を ${c.n}個 手に入れた。`);
  }
  function* fieldMenu(): Co {
    se('ok'); G.moving = false;
    const panel = (c: CanvasRenderingContext2D) => {
      win(c, 24, 20, 432, 30 + G.party.length * 44);
      text(c, REGIONS[G.ri].chap + '　' + REGIONS[G.ri].name, 40, 28, '#ffe890');
      G.party.forEach((m, i) => {
        const y = 52 + i * 44;
        drawChar(c, getChar(m.key).idle[0], 56, y + 34, false);
        text(c, m.name, 78, y, '#ffffff'); text(c, 'Lv ' + m.lv, 78, y + 18, '#9fe8ff');
        tiny(c, 'HP', 150, y + 4, '#9fe8ff'); tiny(c, `${m.hp}/${m.mhp}`, 250, y + 4, '#ffffff', true); bar(c, 150, y + 12, 100, m.hp / m.mhp, '#50e090', '#b0ffd0');
        tiny(c, 'MP', 150, y + 22, '#c8a8ff'); tiny(c, `${m.mp}/${m.mmp}`, 250, y + 22, '#ffffff', true); bar(c, 150, y + 30, 100, m.mp / m.mmp, '#8a70ff', '#c8b8ff');
        tiny(c, 'EXP', 270, y + 4, '#ffe890'); bar(c, 270, y + 12, 60, m.exp / needExp(m.lv), '#e0a040', '#ffe8b0');
        text(c, m.skills.map((k) => SKILLS[k].name).slice(0, 2).join(' '), 344, y, '#c8d8ff');
        if (m.skills.length > 2) text(c, m.skills.map((k) => SKILLS[k].name).slice(2, 4).join(' '), 344, y + 18, '#c8d8ff');
      });
    };
    ui.push(panel);
    try {
      for (;;) {
        const keys = Object.keys(ITEMS);
        const idx = yield* menu([...keys.map((k) => ({ label: ITEMS[k].name, right: '×' + (G.items[k] || 0), off: !(G.items[k] > 0) })), { label: 'とじる' }], 24, 56 + G.party.length * 44, 190, { cancel: true });
        if (idx < 0 || idx === keys.length) break;
        const k = keys[idx];
        const ti = G.party.length > 1 ? yield* menu(G.party.map((m) => ({ label: m.name })), 218, 56 + G.party.length * 44, 100, { cancel: true }) : 0;
        if (ti < 0) continue;
        const m = G.party[ti];
        if (k === 'potion' && m.hp < m.mhp) { m.hp = Math.min(m.mhp, m.hp + 80); G.items[k]--; se('heal'); }
        else if (k === 'ether' && m.mp < m.mmp) { m.mp = Math.min(m.mmp, m.mp + 30); G.items[k]--; se('heal'); }
        else se('no');
      }
    } finally { const k = ui.indexOf(panel); if (k >= 0) ui.splice(k, 1); }
  }
  function nearest(): { x: number; run: () => Co } | null {
    const R = REGIONS[G.ri];
    for (const n of R.npcs) if (Math.abs(n.x - G.px) < 28) return { x: n.x, run: () => talk(n) };
    for (const cx of R.crystals) if (Math.abs(cx - G.px) < 22) return { x: cx, run: () => crystal(cx) };
    for (const c of R.chests) if (!G.flags[`c${G.ri}_${c.x}`] && Math.abs(c.x - G.px) < 20) return { x: c.x, run: () => chest(c) };
    return null;
  }
  function fieldUpdate() {
    const R = REGIONS[G.ri], sc = G.scene!;
    let dx = 0;
    if (input.down('left')) dx -= 1;
    if (input.down('right')) dx += 1;
    G.moving = dx !== 0;
    if (dx) { G.face = dx; G.px += dx * 1.75; G.walkT++; if (G.walkT % 18 === 0) se('step'); if (G.walkT % 8 === 0) G.parts.add({ x: G.px - dx * 5, y: GY - 1, vx: -dx * 0.35, vy: -0.3, c: ['#e8d8a8', '#60c0a0', '#fff0c0', '#c8d4ff'][G.ri], life: 16 }); }
    if (G.px < 14) { if (G.ri > 0) { G.co = travel(G.ri - 1, false); return; } G.px = 14; }
    if (G.px > sc.width - 14) { if (G.ri < REGIONS.length - 1) { G.co = travel(G.ri + 1, true); return; } G.px = sc.width - 14; }
    if (R.boss && !G.flags['boss' + G.ri] && G.px > R.boss.x - 120) { G.co = bossEvent(); return; }
    if (G.ri === 1 && !G.flags.sera && G.px > 190) { G.co = seraJoin(); return; }
    for (const f of G.foes) {
      if (!f.alive) continue;
      const d = G.px - f.x;
      if (Math.abs(d) < 110 && Math.abs(f.x - f.home) < 150) { f.dir = Math.sign(d) || 1; f.x += f.dir * 0.95; }
      else { f.x += f.dir * 0.35; if (Math.abs(f.x - f.home) > 46) f.dir = f.x > f.home ? -1 : 1; }
      if (Math.abs(d) < 15) { G.co = encounter(f); return; }
    }
    if (input.hit('ok')) { const it = nearest(); if (it) { G.moving = false; G.co = it.run(); return; } }
    if (input.hit('cancel')) G.co = fieldMenu();
  }

  // ================================================================ 更新
  function update() {
    G.t++; clock.t = G.t;
    if (input.hit('mute')) { const m = toggleMute(); G.toast = m ? '音：OFF' : '音：ON'; G.toastT = 90; }
    if (G.fade !== G.fadeT) G.fade = G.fade < G.fadeT ? Math.min(G.fadeT, G.fade + G.fadeV) : Math.max(G.fadeT, G.fade - G.fadeV);
    if (G.co) { const r = G.co.next(); if (r.done) G.co = null; }
    else if (G.mode === 'field') fieldUpdate();
    if (G.mode === 'field' && G.scene) {
      const sc = G.scene, tgt = G.camT ?? clamp(G.px - W / 2 + G.face * 36, 0, sc.width - W);
      G.cam += (tgt - G.cam) * 0.07;
      G.parts.update(); sc.ambient(G.parts, G.cam, G.t);
      if (G.t % 14 === 0) for (const [sx, sy] of sc.smokes) if (Math.abs(sx - G.cam - W / 2) < W) G.parts.add({ x: sx, y: sy, vx: 0.12, vy: -0.28, c: G.t % 28 ? '#d8c0c8' : '#a890a8', life: 130, wob: 0.25, s: 2 });
      if (G.party.length > 1 && !G.guest) {
        const want = G.px - G.face * 24, d = want - G.fx;
        if (Math.abs(d) > 2) { G.fx += Math.sign(d) * Math.min(1.75, Math.abs(d)); G.fmove = true; G.fface = Math.sign(d); } else { G.fmove = false; G.fface = G.face; }
      }
    }
    if (G.mode === 'intro') G.pan = Math.min(150, G.pan + 0.085);
    if (G.mode === 'ending') G.dawn = Math.min(1, G.dawn + 0.0009);
    if (G.mode === 'battle') tickBattle();
    if (G.card && ++G.card.t > 250) G.card = null;
    if (G.toastT > 0) G.toastT--;
  }

  // ================================================================ 描画
  const shadow = (x: number, w = 8) => { ctx.fillStyle = 'rgba(8,4,20,0.4)'; ctx.fillRect(x - w, GY + 1, w * 2, 2); ctx.fillRect(x - w + 2, GY + 3, w * 2 - 4, 1); };
  function drawField() {
    const sc = G.scene!, R = REGIONS[G.ri], t = G.t, cam = Math.round(G.cam), pr = props();
    drawScene(ctx, sc, cam, t);
    for (const cx of R.crystals) {
      const x = cx - cam;
      if (x < -40 || x > W + 40) continue;
      const bob = Math.round(Math.sin(t * 0.05 + cx) * 3);
      ctx.fillStyle = '#3c4a8a'; ctx.fillRect(x - 8, GY - 3, 16, 4); ctx.fillStyle = '#8a9ce0'; ctx.fillRect(x - 6, GY - 5, 12, 2);
      glow(ctx, x, GY - 26 + bob, 30, '#50d0ff', 0.55 + Math.sin(t * 0.08) * 0.2);
      ctx.drawImage(pr.crystal, x - 9, GY - 42 + bob);
      if (t % 20 === 0) G.parts.add({ x: cx + (Math.random() - 0.5) * 20, y: GY - 10 - Math.random() * 30, vy: -0.3, c: '#c8ffff', life: 50 });
    }
    for (const c of R.chests) { const x = c.x - cam; if (x > -30 && x < W + 30) ctx.drawImage(G.flags[`c${G.ri}_${c.x}`] ? pr.chestOpen : pr.chest, x - 11, GY - 17); }
    if (R.boss && R.boss.kind !== 'zenos' && !G.flags['boss' + G.ri]) {
      const bx = R.boss.x + 80 - cam;
      if (bx > -220 && bx < W + 220) { ctx.save(); ctx.translate(bx, 0); ctx.scale(-1, 1); getBoss(R.boss.kind).draw(ctx, 0, GY + 3, t, {}); ctx.restore(); }
    }
    for (const n of R.npcs) {
      const x = n.x - cam;
      if (x < -30 || x > W + 30) continue;
      shadow(x);
      if (n.look === 'spirit') glow(ctx, x, GY - 14, 22, '#80ffff', 0.5 + Math.sin(t * 0.07) * 0.15);
      drawChar(ctx, getChar(n.look).idle[(t >> 5) & 1], x, GY + 1 - (n.look === 'spirit' ? 3 + Math.round(Math.sin(t * 0.06) * 2) : 0), G.px < n.x);
    }
    for (const f of G.foes) {
      if (!f.alive) continue;
      const s = getFoe(f.def.kind), x = Math.round(f.x) - cam;
      if (x < -40 || x > W + 40) continue;
      const img = s.f[(t >> 4) % s.f.length], y = GY - s.h + 3 + (s.float ? Math.round(Math.sin(t * 0.06 + f.home) * 3) - s.float : -Math.round(Math.abs(Math.sin(t * 0.09 + f.home)) * 2));
      shadow(x, (s.w >> 1) - 5);
      if (f.dir < 0) { ctx.save(); ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(img, -(s.w >> 1), y); ctx.restore(); } else ctx.drawImage(img, x - (s.w >> 1), y);
      if (Math.abs(G.px - f.x) < 110) { ctx.fillStyle = '#ff5060'; ctx.fillRect(x - 1, y - 10, 2, 5); ctx.fillRect(x - 1, y - 4, 2, 2); }
    }
    if (G.guest) { const x = Math.round(G.guest.x) - cam; shadow(x); drawChar(ctx, getChar('sera').walk[(t >> 3) & 3], x, GY + 1, true); }
    if (G.party.length > 1 && !G.guest) { const cs = getChar('sera'), x = Math.round(G.fx) - cam; shadow(x); drawChar(ctx, G.fmove ? cs.walk[(t >> 3) & 3] : cs.idle[(t >> 5) & 1], x, GY + 1, G.fface < 0); }
    const cs = getChar('rio'), px = Math.round(G.px) - cam;
    shadow(px);
    glow(ctx, px + G.face * 5, GY - 12, 28, '#ffb050', 0.42 + Math.sin(t * 0.09) * 0.06);
    drawChar(ctx, G.moving ? cs.walk[(G.walkT >> 3) & 3] : cs.idle[(t >> 5) & 1], px, GY + 1, G.face < 0);
    drawScarf(ctx, px, GY + 1, G.face, t, G.moving ? 1 : 0.35);
    G.parts.draw(ctx, cam);
    drawFront(ctx, sc, cam);
    if (!G.co) { const it = nearest(); if (it) ctx.drawImage(pr.curD, it.x - cam - 5, GY - 56 + Math.round(Math.sin(t * 0.15) * 2)); }
  }
  function drawLines() {
    for (const ln of G.lines) {
      if (ln.a <= 0.02) continue;
      ctx.globalAlpha = Math.ceil(ln.a * 5) / 5;
      if (ln.big) bigText(ctx, ln.s, W / 2, ln.y ?? 120, '#ffe890', '#12081e');
      else text(ctx, ln.s, W / 2, ln.y ?? 127, '#ffffff', '#0a0818', 1, true);
      ctx.globalAlpha = 1;
    }
  }
  function drawTitleArt(showHero: boolean, sera = false) {
    const T = G.title!, t = G.t;
    T.draw(ctx, t, G.pan);
    if (!showHero) return;
    const hy = T.heroY + Math.round(G.pan * 1.25);
    glow(ctx, T.heroX + 5, hy - 12, 22, '#ffb050', 0.55 + Math.sin(t * 0.1) * 0.1);
    if (sera) drawChar(ctx, getChar('sera').idle[(t >> 6) & 1], T.heroX - 26, hy, false);
    drawChar(ctx, getChar('rio').idle[(t >> 6) & 1], T.heroX, hy, false);
    drawScarf(ctx, T.heroX, hy, 1, t, 0.9);
  }
  function drawTitle() {
    const t = G.t;
    drawTitleArt(true);
    if (G.logoA > 0 && G.logo) {
      ctx.globalAlpha = Math.ceil(G.logoA * 6) / 6;
      const lx = (W - G.logo.width) >> 1, ly = 24 - Math.round((1 - G.logoA) * 8);
      glow(ctx, W / 2, ly + 24, 100, '#3858c0', 0.55 * G.logoA);
      ctx.drawImage(G.logo, lx, ly);
      text(ctx, 'REGALIA OF THE FALLEN STAR', W / 2, ly + G.logo.height + 1, '#cfe0ff', '#0a0818', 1, true);
      ctx.globalAlpha = 1;
    }
    if (G.tmenu) {
      G.tmenu.items.forEach((s, i) => {
        const y = 196 + i * 20, sel = i === G.tmenu!.sel;
        text(ctx, s, 340, y, sel ? '#fff0a0' : '#c8c8e8', '#0a0818', 1, true);
        if (sel) ctx.drawImage(props().cur, 340 - (tw(s) >> 1) - 14 + Math.round(Math.sin(t * 0.2)), y + 3);
      });
      if ((t >> 5) & 1) text(ctx, 'Z / Enter：決定', 340, 244, '#8fa0d8', '#0a0818', 1, true);
    } else if (G.logoA >= 1 || (G.pan > 100 && (t >> 5) & 1)) { /* 静かに */ }
  }
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const t = G.t;
    if (G.mode === 'load') { ctx.fillStyle = '#05040c'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#8fa0d8'; for (let i = 0; i < 3; i++) if (((t >> 4) % 4) > i) ctx.fillRect(228 + i * 10, 133, 4, 4); }
    else if (G.mode === 'title') drawTitle();
    else if (G.mode === 'intro') { drawTitleArt(true); ctx.fillStyle = 'rgba(5,4,14,0.55)'; ctx.fillRect(0, 114, W, 42); ctx.fillStyle = 'rgba(5,4,14,0.3)'; ctx.fillRect(0, 110, W, 4); ctx.fillRect(0, 156, W, 4); drawLines(); }
    else if (G.mode === 'ending') {
      drawTitleArt(true, true);
      const oc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) { ctx.globalAlpha = Math.min(0.5, G.dawn * (0.04 + i * 0.032)); ctx.fillStyle = i < 5 ? '#6048a0' : i < 10 ? '#ff7048' : '#ffc070'; ctx.fillRect(0, 60 + i * 15, W, 15); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = oc;
      glow(ctx, 250, 214 - G.dawn * 26, 100, '#ffb060', G.dawn); glow(ctx, 250, 214 - G.dawn * 26, 40, '#fff4d0', G.dawn);
      drawLines();
    }
    else if (G.mode === 'field' && G.scene) drawField();
    else if (G.mode === 'battle') drawBattle(ctx);
    else if (G.mode === 'over') { ctx.fillStyle = '#05040c'; ctx.fillRect(0, 0, W, H); drawLines(); }
    if (G.mode !== 'battle' && G.mode !== 'load' && G.mode !== 'over') vignette();
    for (const d of ui) d(ctx);
    if (G.toastT > 0 && G.toast) { ctx.globalAlpha = G.toastT < 30 ? Math.ceil((G.toastT / 30) * 4) / 4 : 1; text(ctx, G.toast, W / 2, 8, '#ffffff', '#0a0818', 1, true); ctx.globalAlpha = 1; }
    if (G.fade > 0) { ctx.globalAlpha = Math.round(G.fade * 10) / 10; ctx.fillStyle = G.fadeC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (G.wipe > 0) {
      ctx.fillStyle = '#000000';
      for (let ty = 0; ty < 17; ty++) for (let tx = 0; tx < 30; tx++) {
        const dx = tx - 14.5, dy = (ty - 8) * 1.6, d = Math.min(1, Math.hypot(dx, dy) / 20), a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
        if (((a + d * 1.5) % 1) * 0.7 + d * 0.3 < G.wipe * 1.02) ctx.fillRect(tx * 16, ty * 16, 16, 16);
      }
    }
    if (G.card) {
      const c = G.card, a = clamp(Math.min(c.t / 40, (250 - c.t) / 40), 0, 1), e = clamp(c.t / 60, 0, 1), lw = Math.round(150 * (1 - (1 - e) * (1 - e)));
      ctx.globalAlpha = Math.ceil(a * 5) / 5;
      ctx.fillStyle = 'rgba(5,4,14,0.5)'; ctx.fillRect(0, 78, W, 92);
      ctx.fillStyle = '#f6e8b8'; ctx.fillRect(W / 2 - lw, 80, lw * 2, 1); ctx.fillRect(W / 2 - lw, 167, lw * 2, 1);
      ctx.fillStyle = '#a88c54'; ctx.fillRect(W / 2 - lw, 82, lw * 2, 1); ctx.fillRect(W / 2 - lw, 165, lw * 2, 1);
      text(ctx, c.a, W / 2, 88, '#ffe890', '#0a0818', 1, true);
      bigText(ctx, c.b, W / 2, 104, '#ffffff', '#12081e');
      text(ctx, c.c, W / 2, 145, '#c8d8ff', '#0a0818', 1, true);
      ctx.globalAlpha = 1;
    }
  }

  // ================================================================ ループ
  G.co = boot();
  let last = performance.now(), acc = 0;
  const frame = (now: number) => {
    if (stopped) return;
    acc += Math.min(100, now - last); last = now;
    let n = 0;
    while (acc >= 16.6 && n < 4) { update(); input.end(); acc -= 16.6667; n++; }
    if (n === 4) acc = 0;
    render();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  if (location.search.includes('shot=')) (window as any).__step = (k: number) => { for (let i = 0; i < k; i++) { update(); input.end(); } render(); };
  return () => { stopped = true; cancelAnimationFrame(raf); unbind(); ui.length = 0; endBattle(); playMusic(''); };
}
