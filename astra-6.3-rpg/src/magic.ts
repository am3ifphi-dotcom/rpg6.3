import { clamp, glow, noise, sparkle, type Context } from './art'
import type { Effect } from './battle'

const { sin, cos, PI, round } = Math

function rune(c: Context, x: number, y: number, r: number, t: number, col: string) {
  c.save()
  c.strokeStyle = col
  c.translate(x, y)
  c.rotate(t * 2)
  for (const scale of [1, .94, .58]) {
    c.beginPath()
    c.arc(0, 0, r * scale, 0, 2 * PI)
    c.stroke()
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(PI / 4)
    c.beginPath()
    c.moveTo(0, -r)
    c.lineTo(-r * .33, -r * .33)
    c.lineTo(r * .33, -r * .33)
    c.closePath()
    c.stroke()
    sparkle(c, 0, -r, 3, col)
  }
  c.restore()
}

export function portal(c: Context, x: number, y: number, strength: number, t: number) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = strength
  c.save()
  c.translate(x, y)
  c.scale(1, .28)
  rune(c, 0, 0, 82 * Math.sqrt(strength), 1.8 * t, '#86e8ff')
  c.restore()
  for (let i = 0; i < 72; i++) {
    const angle = i * 1.5 + t * 4
    const height = ((t * 1.3 + noise(i)) % 1) ** 2
    const cx = round(x + sin(angle) * (21 + 55 * noise(i)))
    const cy = round(y + cos(angle) * 12 - height * 240)
    const color = i % 3 ? '#68cfff' : '#ffe394'
    c.globalAlpha = strength * (1 - height)
    sparkle(c, cx, cy, i % 3 ? 1 : 4, color)
    c.fillStyle = color
    c.globalAlpha *= .39
    c.fillRect(cx, cy, 1, 7 + height * 70)
  }
  c.globalAlpha = strength * .44
  glow(c, x, y - 56, 128, '#70e8ff')
  c.restore()
}

function number(c: Context, x: number, y: number, text: string, color: string, t: number, small = false) {
  c.save()
  c.globalAlpha = clamp(4 - t * 6.6)
  const size = (small ? 12 : 21) + round(5 * Math.max(0, 1 - t * 6))
  c.font = `${size}px Pixel, monospace`
  c.textAlign = 'center'
  c.lineWidth = 3
  c.strokeStyle = '#090e26'
  c.fillStyle = color
  const y1 = round(y - sin(clamp(t * 2.6) * PI) * 12 - t * 10)
  c.strokeText(text, round(x), y1)
  c.fillText(text, round(x), y1)
  c.restore()
}

function blade(c: Context, x: number, y: number, radius: number, a: number, color: string, amount: number) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.globalAlpha *= clamp(amount)
  c.fillStyle = color
  c.beginPath()
  c.moveTo(-radius, 0)
  c.quadraticCurveTo(0, -radius * .42, radius, 0)
  c.quadraticCurveTo(0, -radius * .12, -radius, 0)
  c.fill()
  c.fillStyle = '#ffffff'
  c.beginPath()
  c.moveTo(-radius, 0)
  c.quadraticCurveTo(0, -radius * .34, radius, 0)
  c.quadraticCurveTo(0, -radius * .2, -radius, 0)
  c.fill()
  c.restore()
}

export function battleEffects(c: Context, fx: Effect, left: number, right: number, ground: number, size: number, targetSize: number, heavy: boolean) {
  const { time, action, guarded, color } = fx
  const enemy = action === 'enemy'
  const cast = !enemy && action !== 'attack' && action !== 'guard'
  const f = time / fx.length
  const u = time - fx.impact
  const source = enemy ? right : left
  const target = enemy || !fx.hit ? left : right
  const height = enemy || !fx.hit ? size : targetSize
  const y = ground - height * .55
  const sy = ground - (enemy ? targetSize : size) * .63
  const strength = sin(f * PI)
  const contact = clamp(1 - Math.abs(u) / .24)
  const col = guarded ? '#86ebff' : color
  c.save()
  if (cast || (enemy && heavy)) {
    c.fillStyle = `rgba(2,7,38,${strength * .42})`
    c.fillRect(-4, -4, c.canvas.width + 8, c.canvas.height + 8)
  }
  c.globalCompositeOperation = 'lighter'
  if (cast || guarded || (enemy && heavy)) {
    const radius = guarded ? 40 : 55
    const center = guarded ? left : source
    glow(c, center, sy, radius * 1.3, col, .34 * strength)
    c.save()
    c.globalAlpha = strength * .76
    rune(c, center, guarded ? ground - size * .5 : sy, (radius - 7) * (.55 + strength * .56), time, col)
    c.restore()
  }
  if ((enemy || cast) && fx.hit && u < .12) {
    for (let j = 0; j < 16; j++) {
      const v = clamp((time - j * .007) / fx.impact)
      const x = source + (target - source) * v
      const y2 = sy + (y - sy) * v - sin(v * PI) * (26 + 14 * cos(time * 5))
      sparkle(c, x, y2, 5 - j * .16, color, 1 - j / 19)
      if (!j) glow(c, x, y2, 24, col)
    }
  }
  if (action === 'star') {
    for (let j = 0; j < 15; j++) {
      const q = clamp((f - .02 - noise(j) * .47) * 2.75)
      if (q === 0 || q === 1) continue
      const x = target + (1 - q) * y * .46 + 130 * noise(j + 1) - 65
      const dy = -30 + q * (y + 70)
      const size = 3 + noise(j + 6) * 5
      blade(c, x + size * 2, dy - size * 4, size * 5, -1.12, color, .74)
      sparkle(c, x, dy, size, '#fffacd')
    }
  }
  if (action === 'moon') {
    c.save()
    c.translate(target, y)
    c.rotate(-f * PI * 1.7)
    c.globalAlpha = strength * .92
    const r = 80 - 16 * strength
    c.fillStyle = color
    c.beginPath()
    c.arc(0, 0, r, -.83 * PI, .83 * PI)
    c.bezierCurveTo(r * 1.25, r * .92, r * 1.25, -r * .92, cos(.83 * PI) * r, -sin(.83 * PI) * r)
    c.fill()
    for (let i = 0; i < 9; i++) {
      const a = i * .67
      sparkle(c, r * sin(a), r * cos(a), 3, '#cddaff')
    }
    c.restore()
  }
  if (contact && fx.hit) {
    glow(c, target, y, 50 + 24 * contact, col, .7 * contact)
    if (!guarded) blade(c, target, y + 10 + u * 46, 87, enemy ? .79 : -.67, col, contact)
    if (action === 'gale' || heavy && enemy) blade(c, target, y + 14, 97, .68, col, contact)
    if (fx.counter && u > 0) blade(c, right, sy, 90, -.76, '#ffe88e', strength)
  }
  if (u > 0) {
    const l = clamp(u * 1.9)
    const radius = (1 - (1 - l) ** 3) * (heavy && enemy ? 105 : 77)
    c.globalAlpha = 1 - l
    c.strokeStyle = col
    c.beginPath(); c.arc(target, y, radius * .72, 0, PI * 2); c.stroke()
    for (let i = 0; i < 42; i++) {
      const a = noise(i) * PI * 2
      const r = radius * (.35 + noise(150 + i))
      sparkle(c, target + sin(a) * r, y + cos(a) * r + u * u * 90, i % 5 === 0 ? 4 : 1, col, 1 - l * .8)
    }
  }
  c.restore()
  if (u <= 0) return
  if (fx.hit) number(c, target, ground - height * .84, String(fx.hit), enemy ? guarded ? '#c7edff' : '#ffaa8e' : '#fffddc', u)
  if (fx.heal) number(c, left, ground - size, `+${fx.heal}`, action === 'dew' ? '#aeefff' : '#a3ffb6', u)
  if (fx.counter) number(c, right, ground - targetSize * .81, `反撃 ${fx.counter}`, '#ffe197', u, true)
}