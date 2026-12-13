import { clamp, falls, flock, glow, image, leaves, noise, sparkle, specks, type Context } from './art'
import type { Adventure } from './game'
import { enemies, startX, type Actor } from './world'
import { battleEffects, portal } from './magic'

const tau = Math.PI * 2
const { sin, cos, round } = Math

function windmill(c: Context, t: number) {
  c.save()
  c.translate(157, 69)
  c.rotate(-.65 + t * .31)
  const sail = image('vane')
  if (sail.naturalWidth) {
    for (let i = 0; i < 4; i++) {
      c.drawImage(sail, -5, -45, 11, 45)
      c.rotate(Math.PI / 2)
    }
  }
  c.fillStyle = '#442421'
  c.fillRect(-4, -4, 8, 8)
  c.fillStyle = '#ffc379'
  c.fillRect(-2, -2, 3, 3)
  c.restore()
}

function scenery(c: Context, g: Adventure) {
  const t = g.time
  switch (g.p.zone) {
    case 0:
      windmill(c, t)
      falls(c, t, [[47, 198, 15, 51], [168, 178, 10, 49], [222, 164, 19, 69], [312, 191, 14, 59], [359, 191, 9, 59]])
      flock(c, t, 778 - t * 14 % 866, 57 + sin(t / 3) * 12, '#fff6ce')
      sparkle(c, 437, 85, 3, '#fff9bc', clamp(sin(t * 2) * 7 - 6))
      break
    case 1:
      falls(c, t, [[373, 155, 22, 42], [322, 214, 47, 14]])
      glow(c, 300, 80, 52 + sin(t) * 6, '#83f5ff', .15)
      for (let i = 0; i < 19; i++) {
        const x = noise(i) * 762
        glow(c, x, 208 + cos(i) * 17, 8 + sin(t + i) * 5, '#57edff', .22)
      }
      break
    case 2:
      glow(c, 412, 190, 108 + sin(t) * 13, '#ffbf4f', .19)
      flock(c, t, 730 - t * 13 % 780, 141 + sin(t / 5) * 20, '#431c34')
      break
    case 3:
      for (let i = 0; i < 10; i++) {
        const a = t * .17 + i * tau / 10
        const r = i % 2 ? 72 : 105
        sparkle(c, 412 + r * sin(a), 153 + r * cos(a), 3, '#fff3b2', .6 + sin(i + t * 2.2) * .38)
      }
      glow(c, 412, 153, 46 + sin(t) * 12, '#fff6a2', .38)
  }
}

// The distant panorama moves slowly, while the mirrored ground strip follows the feet 1:1.
function landscape(c: Context, g: Adventure, floor: number) {
  const { edge, key, floor: sourceY } = g.region
  const zone = image(key)
  const w = g.width
  const h = g.height
  const cam = g.camera
  const offset = Math.max(0, (h - 336) * .09)
  const horizon = round(floor - (sourceY - edge) * (1 + offset / 95))
  const width = round(Math.max(w + 178, Math.min(1150, 784 * horizon / edge)))
  const progress = clamp((cam - startX + w * .3) / (g.endX - startX - w * .41))
  const left = round((w - width) * (g.p.zone === 3 && g.battle ? .53 : progress))
  c.fillStyle = '#041022'
  c.fillRect(-9, -9, w + 18, h + 18)
  if (!zone.naturalWidth) return
  c.save()
  c.translate(left, 0)
  c.scale(width / 784, horizon / edge)
  c.drawImage(zone, 0, 0, 784, edge, 0, 0, 784, edge)
  scenery(c, g)
  c.restore()
  const mist = c.createLinearGradient(0, horizon * .49, 0, horizon)
  const hue = ['#abcaf7', '#35407b', '#522346', '#1f336b'][g.p.zone]
  mist.addColorStop(0, `${hue}00`)
  mist.addColorStop(.78, `${hue}60`)
  mist.addColorStop(1, `${hue}34`)
  c.fillStyle = mist
  c.fillRect(0, 0, w, horizon)
  const first = Math.floor(cam / 784)
  const lower = sourceY + 18
  const pathHeight = Math.min(h - floor - 18, (336 - lower) * 2.1)
  for (let i = first; i <= first + 2; i++) {
    c.save()
    c.translate(i * 784 - cam, 0)
    if (i % 2) { c.translate(784, 0); c.scale(-1, 1) }
    c.drawImage(zone, 0, edge, 784, lower - edge, 0, horizon, 784, floor + 18 - horizon)
    c.drawImage(zone, 0, lower, 784, 336 - lower, 0, floor + 18, 784, pathHeight)
    c.restore()
  }
  if (floor + pathHeight + 18 < h) {
    const dusk = c.createLinearGradient(0, floor + 18, 0, floor + pathHeight + 16)
    dusk.addColorStop(0, '#04102200')
    dusk.addColorStop(.5, '#04102275')
    dusk.addColorStop(1, '#041022')
    c.fillStyle = dusk
    c.fillRect(0, floor + 18, w, h - floor - 18)
  }
  if (g.battle) {
    c.fillStyle = '#090f2f39'
    c.fillRect(0, 0, w, h)
    if (g.battle.id === 5 && g.battle.hp < g.battle.foe.hp * .5) {
      glow(c, w * .72, floor - 100, 220, '#9e226a', .46 + .12 * sin(g.time * 4))
      specks(c, g.time * 3, w, h, '#ff85cc', 85)
    }
  }
}

function shadow(c: Context, x: number, y: number, r: number) {
  c.fillStyle = '#05091b88'
  c.beginPath()
  c.ellipse(round(x), round(y), r, Math.max(2, r * .17), 0, 0, tau)
  c.fill()
}

type Pose = { flip?: boolean; anchor?: number; tilt?: number; flash?: number; breathe?: boolean }

const scaled = new Map<string, HTMLCanvasElement>()

// Downsample a sprite once per display size. Keep a dark keyline around tiny figures.
function raster(name: string, im: HTMLImageElement, height: number) {
  const key = `${name}-${height}`
  const existing = scaled.get(key)
  if (existing) return existing
  const canvas = document.createElement('canvas')
  const w = canvas.width = Math.round(im.width * height / im.height) + 2
  canvas.height = height + 2
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(im, 1, 1, w - 2, height)
  const buffer = ctx.getImageData(0, 0, w, height + 2)
  const px = buffer.data
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 72) {
      if (px[i + 7] > 226 || px[i + 4 * w + 3] > 226 || px[i - 1] > 226 || px[i - 4 * w + 3] > 226) {
        px[i] = 6; px[i + 1] = 12; px[i + 2] = 32; px[i + 3] = 180
      }
    } else {
      const edge = Math.min(1, px[i + 3] / 196)
      for (let k = 0; k < 3; k++) px[i + k] = (px[i + k] * 1.12 - 11) * edge
      px[i + 3] = 255
    }
  }
  ctx.putImageData(buffer, 0, 0)
  scaled.set(key, canvas)
  return canvas
}

// Offset columns of the wings and cloaks, leaving the planted feet fixed.
function sprite(c: Context, name: string, x: number, y: number, height: number, t: number, pose: Pose = {}) {
  const src = image(name)
  if (!src.naturalWidth) return
  const im = raster(name, src, round(height))
  const iw = im.width
  const ih = im.height
  const h = ih + (pose.breathe ? round(.95 * sin(t * 3)) : 0)
  const w = iw
  c.save()
  c.translate(round(x), round(y))
  if (pose.flip) c.scale(-1, 1)
  if (pose.tilt) c.rotate(pose.tilt)
  if (pose.flash && pose.flash > 0) c.filter = `brightness(${1 + pose.flash * 4})`
  const anchor = round(w * (pose.anchor ?? .5))
  c.translate(-anchor, -h)
  let wave: ((u: number) => number) | undefined
  let part = 1
  if (name === 'stand' || name === 'ready' || name === 'win' || name.startsWith('run')) {
    wave = u => Math.max(0, .46 - u) * 5.5 * sin(t * 6.4 + u * 10)
  } else if (name === 'lira') {
    // The fairy's wings and ponytail sit on the right of her sprite. Warping that edge
    // lets them flutter while her face and the rest of her body are drawn untouched.
    wave = u => Math.max(0, u - .61) * h * .32 * sin(t * 13 - u * 4)
  } else if (name === 'drop') {
    // The crowned slime has wings at both outer edges, so keep its face still too.
    wave = u => Math.max(0, Math.abs(.5 - u) - .31) * h * .3 * sin(t * 13)
  } else if (name === 'dragon') {
    part = .53
    wave = u => Math.max(0, u - .53) * h * .13 * sin(t * 3.5 - u * 5)
  } else if (name === 'wolf' || name === 'knight' || name === 'shade') {
    wave = u => Math.max(0, u - .67) * h * .17 * sin(t * 5.3 - u * 10)
  }
  if (!wave || pose.flash) c.drawImage(im, 0, 0, w, h)
  else {
    const sh = round(ih * part)
    const dh = round(h * part)
    if (part < 1) c.drawImage(im, 0, sh, iw, ih - sh, 0, dh, w, h - dh)
    let offset = round(wave(0))
    let from = 0
    for (let i = 1; i <= w; i++) {
      const next = round(wave(i / w))
      if (i === w || next !== offset) {
        c.drawImage(im, from * iw / w, 0, (i - from) * iw / w, sh, from, offset, i - from, dh - offset)
        offset = next
        from = i
      }
    }
  }
  c.restore()
}

function crystal(c: Context, x: number, y: number, t: number) {
  const im = image('crystal')
  if (!im.naturalWidth) return
  const dy = round(4 * sin(t * 2.7))
  const base = 65
  c.drawImage(im, 0, base, im.width, im.height - base, x - 28, y - 34, 56, 34)
  glow(c, x, y - 46, 54 + 5 * sin(t * 2.7), '#61e9ff', .46)
  c.drawImage(im, 0, 0, im.width, base, x - 28, y - 89 + dy, 56, 53)
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 1; i <= 14; i++) {
    const a = t * 1.6 + i * 15
    const v = (noise(i) + t * .3) % 1
    sparkle(c, x + 20 * cos(a), y - 12 - v * 88, 2, '#9cfcff', sin(v * Math.PI))
  }
  c.restore()
}

function marker(c: Context, x: number, y: number, a: Actor, near: boolean, t: number) {
  const foe = a.kind === 'foe'
  const talk = a.kind === 'merchant' || a.kind === 'oracle'
  c.save()
  c.translate(round(x), round(y + sin(t * 3) * 2))
  const color = foe ? '#ff9169' : near ? '#fffbb5' : '#ffdf7e'
  if (near) glow(c, 0, 0, 17, color, .53)
  if (foe || talk || near) {
    const size = talk ? 9 : 7
    c.fillStyle = color
    c.fillRect(-size, -7, size * 2, 13)
    c.fillRect(-size - 1, -6, size * 2 + 2, 11)
    c.fillRect(-3, 6, 6, 2)
    c.fillRect(-1, 8, 2, 2)
    c.fillStyle = '#061633'
    c.fillRect(-size + 1, -6, size * 2 - 2, 11)
    c.fillRect(-size, -5, size * 2, 9)
    c.fillStyle = color
    if (talk) {
      for (let i = -1; i < 2; i++) c.fillRect(i * 4 - 1, -1, 2, 2)
    } else {
      c.fillRect(-1, -5, 2, 5)
      c.fillRect(-1, 2, 2, 2)
    }
  } else {
    c.fillStyle = '#253558'
    c.rotate(Math.PI / 4)
    c.fillRect(-4, -4, 8, 8)
    c.strokeStyle = color
    c.strokeRect(-4, -4, 8, 8)
    c.fillStyle = color
    c.fillRect(-2, -2, 4, 4)
  }
  c.restore()
}

function monster(c: Context, id: number, x: number, y: number, height: number, t: number, flash = 0, lean = 0) {
  const name = enemies[id].key
  const floats = name === 'drop' || name === 'shade'
  shadow(c, x, y, height * .43)
  const bob = floats ? 11 + 6 * sin(t * 3.68) : 0
  glow(c, x, y - height * .47 - bob, height * .75, '#030d32', .64)
  sprite(c, name, x, y - bob, height, t, { flash, breathe: true, tilt: lean })
  if (id >= 2) {
    const [ox, oy] = [[-.14, .72], [-.12, .6], [-.1, .77], [-.43, .62]][id - 2]
    glow(c, x + ox * height, y - oy * height - bob, height * (.11 + .04 * sin(t * 3)), id === 3 ? '#56edff' : enemies[id].color, .4)
  }
}

function drawActor(c: Context, g: Adventure, a: Actor, x: number, y: number) {
  const t = g.time
  let h = 0
  if (a.kind === 'foe') {
    h = enemies[a.id].size
    monster(c, a.id, x, y, h, t)
    if (a.id === 0 || a.id === 2) h += 14
  } else if (a.kind === 'crystal') {
    h = 94
    shadow(c, x, y, 30)
    crystal(c, x, y, t)
  } else {
    h = { merchant: 62, oracle: 68, stone: 56, chest: 35 }[a.kind]
    const person = a.kind === 'merchant' || a.kind === 'oracle'
    shadow(c, x, y, person ? 22 : 25)
    sprite(c, a.kind, x, y, h, t, { flip: person && a.x < g.p.x, breathe: person })
    if (a.kind === 'chest') sparkle(c, x - 5, y - 19, 4, '#fff7a4', clamp(sin(t * 2.3) * 2 - 1))
    if (a.kind === 'stone') {
      if (g.p.memories.includes(g.p.zone)) return
      sparkle(c, x - 2, y - 42, 5, '#ffeb82', .75 + .25 * cos(t * 4))
    }
  }
  if (!g.speech && !g.transition) marker(c, x, y - h - 17, a, a === g.near, t)
}

function runner(c: Context, x: number, y: number, h: number, t: number, left: boolean) {
  const f = Math.floor(t * 16) % 8
  sprite(c, `run${f}`, x, y, h, t, { flip: left, anchor: .56 })
  c.save()
  for (let j = 0; j < 12; j++) {
    const p = (t * 2.4 + j / 12) % 1
    const size = 1 + round(noise(j) * 3)
    c.globalAlpha = (1 - p) * .72
    c.fillStyle = '#ffe7b2'
    c.fillRect(round(x + (left ? 1 : -1) * (p * 49 + 3)), round(y - p * (3 + noise(j) * 9)), size, 2)
  }
  c.restore()
}

function field(c: Context, g: Adventure, floor: number) {
  const t = g.time
  const x = round(g.p.x - g.camera)
  const h = 73
  if (!g.isPrologue) {
    for (const a of g.actors) {
      const xx = a.x - g.camera
      if (xx > -100 && xx < g.width + 100) drawActor(c, g, a, xx, floor)
    }
  }
  if (g.target) {
    const at = g.target.at - g.camera
    sparkle(c, at, floor, 4, '#ffda72')
    c.strokeStyle = '#fff1a5'
    c.beginPath(); c.ellipse(at, floor, 11, 3, 0, 0, tau); c.stroke()
  }
  const mirror = g.facing < 0
  shadow(c, x, floor, 18)
  glow(c, x, floor - 35, h * .75, '#041737', .54)
  if (g.transition?.kind === 'portal') {
    const a = g.transition.time
    const strength = clamp(Math.min(a * 1.5, (1.48 - a) * 2.4))
    c.fillStyle = `rgba(4,16,51,${strength * .42})`
    c.fillRect(0, 0, g.width, g.height)
    sprite(c, 'win', x, floor - 38 * strength ** 2.5, h * 1.29, t, { anchor: .64, flip: mirror })
    portal(c, x, floor, strength, a)
  } else if (g.moving) runner(c, x, floor, h, t, mirror)
  else sprite(c, 'stand', x, floor, h, t, { anchor: .68, flip: mirror, breathe: true })
  const distance = g.isPrologue || g.ending > -1 ? 120 : g.moving ? -57 : -46
  const fairyX = round(x + distance * g.facing + 4 * sin(t * 2))
  const fairyY = round(floor - (distance > 0 ? 26 : 54) + 5 * sin(t * 3.1))
  if (g.ending !== 0) {
    glow(c, fairyX, fairyY - 21, 35 + cos(t * 2) * 4, '#132357', .86)
    glow(c, fairyX, fairyY - 20, 26, '#75ffe8', .28)
    sprite(c, 'lira', fairyX, fairyY, distance > 0 ? 50 : 35, t, { flip: fairyX < x })
    for (let i = 1; i < 7; i++) {
      const p = (t * .88 + i * .17) % 1
      sparkle(c, fairyX + (noise(i) - .5) * 22 - (g.moving ? 52 * p * g.facing : 0), fairyY + p * 14, 1.5, '#b7fff9', 1 - p)
    }
  }
}

function fight(c: Context, g: Adventure, y: number) {
  const b = g.battle!
  const t = g.time
  const w = g.width
  const fx = b.fx
  const progress = fx ? fx.time / fx.length : 0
  const u = fx ? (fx.time - fx.impact) : -1
  const isHit = u > 0 && u < .27
  const reaction = isHit ? sin(u / .27 * Math.PI) : 0
  const flash = u > 0 && u < .14 ? 1 - u / .14 : 0
  const hostile = fx?.action === 'enemy'
  const physical = fx?.action === 'attack' || fx?.action === 'gale'
  const close = hostile && ![2, 5].includes(b.id) && !b.heavy
  const rush = Math.min(1, progress / .33, (1 - progress) / .36)
  const ease = 1 - (1 - rush) ** 2
  const heroHeight = Math.min(88, w * .2)
  const enemyHeight = Math.min(b.foe.size * 1.46, w * .4, y - 65)
  const heroAt = round(w * .235)
  const foeAt = round(w * .723)
  const gap = foeAt - heroAt
  const hurt = !!fx && ((!hostile && !!fx.hit) || !!fx.counter)
  const from = heroAt + (physical ? (gap - enemyHeight * .27 - heroHeight * .84) * ease : 0) - (hostile ? reaction * 10 : 0)
  const to = foeAt - (close ? ease * (gap - enemyHeight * .49 - heroHeight * .32) : 0) + (hurt ? reaction * 11 : 0)
  if (b.heavy) {
    glow(c, to, y - enemyHeight * .5, enemyHeight * .8, '#ff483a', .21 + .12 * sin(t * 6))
    for (let i = 0; i < 28; i++) {
      const r = (t + noise(i)) % 1
      sparkle(c, to + (noise(i + 1) - .5) * enemyHeight, y - r * enemyHeight, 1.6, '#ff9748', sin(r * Math.PI))
    }
  }
  c.save()
  if (!b.hp) c.globalAlpha = clamp(1 - u * 2.3 - (b.result ? 10 : 0))
  monster(c, b.id, to, y, enemyHeight, t, hurt ? flash : 0, hostile ? -ease * .105 : reaction * .09)
  c.restore()
  shadow(c, from, y, 23)
  if (physical && (progress < .26 || progress > .75)) runner(c, from, y, heroHeight, t * 1.45, false)
  else {
    const pose = b.result === 'victory' || (fx && !hostile && !physical && !fx.guarded) ? 'win' : physical ? 'cut' : 'ready'
    const tall = pose === 'win' ? 1.29 : pose === 'cut' ? .88 : .94
    const lean = b.hero.hp === 0 ? -1.45 : hostile && !fx?.guarded ? -.25 * reaction : fx?.guarded ? -.08 : 0
    sprite(c, pose, from, y - (physical ? 6 : 0), heroHeight * tall, t, {
      anchor: pose === 'cut' ? .42 : .62, tilt: lean, breathe: !fx, flash: hostile && !fx?.guarded ? flash : 0,
    })
  }
  const fxX = heroAt - 34 + 4 * sin(t * 2)
  const fxY = y - heroHeight - 2 + 6 * sin(4 * t)
  glow(c, fxX, fxY - 15, 25, '#70fff1', .39)
  sprite(c, 'lira', fxX, fxY, 38, t, { flip: true })
  if (fx) battleEffects(c, fx, from, to, y, heroHeight, enemyHeight, b.heavy)
}

export function drawWorld(c: Context, g: Adventure) {
  const { width: w, height: h, time: t, region } = g
  const floor = round(h * ((g.battle ? .70 : .75) - clamp((h - 336) / 280) * .118))
  c.save()
  const fx = g.battle?.fx
  if (g.settings.shake && fx && fx.hit && fx.time >= fx.impact && fx.time - fx.impact < .2) {
    const scale = 1.016
    c.translate(-w * .008 + round(noise(t) * 6 - 3), -h * .008 + round(noise(t + 5) * 4 - 2))
    c.scale(scale, scale)
  }
  landscape(c, g, floor)
  if (g.p.zone === 0) leaves(c, t, w, h, ['#f9b5ba', '#ee939d', '#ffe9de'])
  if (g.p.zone === 1) leaves(c, t, w, h, ['#7251da', '#b678ff', '#efc6ff'])
  specks(c, t, w, h, region.tint, g.p.zone === 2 ? 110 : 65, g.p.zone === 3)
  if (g.battle) fight(c, g, floor)
  else field(c, g, floor)
  // Reflect the figures in the marble on the last island.
  if (g.p.zone === 3) {
    c.globalAlpha = .23
    c.translate(0, 2 * floor)
    c.scale(1, -1)
    c.drawImage(c.canvas, 0, floor - 52, w, 52, 0, floor - 16, w, 16)
  }
  c.restore()
}