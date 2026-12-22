export type Context = CanvasRenderingContext2D
const cache: Record<string, HTMLImageElement> = {}
const assetBase = import.meta.env.BASE_URL

export function image(key: string) {
  if (!cache[key]) {
    const img = new Image()
    img.src = `${assetBase}art/${key}.${['sky', 'cape', 'aria', 'meadow', 'relics', 'forest', 'citadel'].includes(key) ? 'webp' : 'png'}`
    cache[key] = img
  }
  return cache[key]
}

for (const name of ['sky', 'cape', 'aria', 'float']) image(name)

export function loadArt() {
  for (const name of ['meadow', 'vane', 'stand', 'lira', 'kai-face', 'lira-face', 'chest', 'merchant', 'stone', 'crystal', 'drop', 'cut', 'win', 'ready', 'merchant-face', 'oracle-face', 'forest', 'relics', 'citadel', 'dragon', 'wolf', 'shade', 'knight', 'golem', 'oracle']) image(name)
  for (let i = 0; i < 8; i++) image(`run${i}`)
}

export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
export const noise = (n: number) => Math.abs(Math.sin(36.947 * n + 18.05) * 43758.54) % 1

export function glow(c: Context, x: number, y: number, size: number, color: string, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, size)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  c.save()
  c.globalAlpha *= alpha
  c.fillStyle = g
  c.fillRect(x - size, y - size, size * 2, size * 2)
  c.restore()
}

export function sparkle(c: Context, x: number, y: number, size: number, color: string, amount = 1) {
  if (amount < .1) return
  const s = Math.round(size * amount)
  x = Math.round(x)
  y = Math.round(y)
  glow(c, x, y, 3 + s * 2, color, .42 * amount)
  c.save()
  c.globalAlpha *= amount
  c.fillStyle = color
  c.fillRect(x, y - s, 1, s * 2 + 1)
  c.fillRect(x - s, y, s * 2 + 1, 1)
  if (s >= 3) c.fillRect(x - 1, y - 1, 3, 3)
  c.fillStyle = '#fff'
  c.fillRect(x, y, 1, 1)
  c.restore()
}

export function specks(c: Context, t: number, w: number, h: number, color: string, count: number, down = false) {
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < count; i++) {
    const seed = noise(i)
    const v = (noise(i + 211) + t * (.026 + .054 * seed)) % 1
    const x = Math.round((noise(i + 300) * w + Math.sin(t * .69 + 5 * i) * 9 + t * (4 + 10 * seed) + w) % w)
    const y = Math.round((down ? v : 1 - v) * h)
    const a = (.6 + .39 * Math.sin(t * (2 + seed) + i)) * (1 - Math.pow(v * 2 - 1, 6))
    c.globalAlpha = a
    if (i % 7 === 0) sparkle(c, x, y, 2, color, a)
    else {
      const p = seed > .81 ? 2 : 1
      if (seed > .36) glow(c, x, y, 2 + seed * 3, color, .35)
      c.fillStyle = color
      c.fillRect(x, y, p, p)
    }
  }
  c.restore()
}

export function falls(c: Context, t: number, streams: number[][]) {
  c.save()
  for (const [x, y, w, h] of streams) {
    for (let i = 0; i < w * 1.8; i++) {
      const f = (noise(i + 23) + t * (.52 + noise(i) * .92)) % 1
      const length = 1 + Math.floor(noise(i + 52) * 5 + f * 5)
      c.globalAlpha = (.26 + .48 * noise(i + 43)) * Math.sin(Math.PI * f)
      c.fillStyle = i % 5 ? '#ecfbff' : '#79ccfc'
      c.fillRect(Math.floor(x + w * noise(i + 12)), Math.round(y + f * (h - length)), 1, length)
    }
    for (let i = 0; i < 5; i++) {
      const u = (t * .39 + i / 5) % 1
      c.globalAlpha = .34 * Math.sin(Math.PI * u)
      glow(c, x + (i * 2 / 5 - .3) * w, y + h - 12 * u, 4 + 9 * u, '#ffffff')
    }
  }
  c.restore()
}

export function flock(c: Context, t: number, x: number, y: number, color: string, scale = 1) {
  c.save()
  const opacity = c.globalAlpha
  c.fillStyle = color
  for (let i = 0; i < 7; i++) {
    const r = noise(i)
    const cx = x + i * 9 + Math.sin(t * .65 + i) * 3
    const cy = y - (.45 - r) * i * 5 + Math.cos(t * 1.4 - i) * 3
    const flap = Math.sin(t * (6 + r) + i) * .9 - .3
    const size = (i % 3 === 0 ? 4 : 3) * scale
    c.globalAlpha = opacity * (.55 + .24 * r)
    for (let p = -size; p <= size; p++) {
      c.fillRect(Math.round(cx + p), Math.round(cy + Math.abs(p) * .5 * flap - Math.sin(Math.PI * Math.abs(p) / size)), 1, p === 0 ? 2 : 1)
    }
  }
  c.restore()
}

export function leaves(c: Context, t: number, w: number, h: number, colors: string[]) {
  c.save()
  for (let i = 1; i <= 15; i++) {
    const seed = noise(i + 2)
    const cycle = t * (.05 + seed * .058) + i * .7
    const p = cycle % 1
    const x = ((noise(101 * i + Math.floor(cycle)) + p * .67) % 1) * (w + 44) - 22 + Math.sin(12 * p + i) * 21
    const y = -20 + (h + 40) * p + Math.sin(21 * p + i) * 11
    c.save()
    c.translate(Math.round(x), Math.round(y))
    c.rotate(Math.round(Math.sin(t * 2 + i) * 3) * Math.PI / 8)
    const scale = seed > .7 ? 1 : .66
    c.scale(scale, Math.cos(t * 3 + i) > 0 ? scale : -.6 * scale)
    c.globalAlpha = .78
    c.fillStyle = colors[i % 2]
    c.fillRect(-3, 0, 5, 2)
    c.fillRect(0, -1, 3, 1)
    c.fillStyle = colors[2]
    c.fillRect(-2, 0, 3, 1)
    c.fillRect(1, -1, 3, 1)
    c.restore()
  }
  c.restore()
}

function lightRays(c: Context, t: number) {
  c.save()
  c.globalCompositeOperation = 'screen'
  const ray = c.createLinearGradient(625, 0, 460, 286)
  ray.addColorStop(0, '#fffbdc')
  ray.addColorStop(1, '#fffbdc00')
  c.fillStyle = ray
  for (const [x, width, i] of [[660, 9, 1], [636, 46, 2], [621, 5, 3], [603, 14, 4], [590, 3, 5]]) {
    const skew = Math.sin(t * .24 + i) * 9
    c.globalAlpha = .085 + .05 * Math.sin(t * .63 + i)
    c.beginPath()
    c.moveTo(x + skew, 0)
    c.lineTo(x + width + skew, 0)
    c.lineTo(x - 155 + width * 1.7 + skew * 2, 288)
    c.lineTo(x - 240 + skew * 2 + 17 * (5 - i), 288)
    c.fill()
  }
  c.restore()
}

export function titleArt(c: Context, t: number) {
  const { width, height } = c.canvas
  const portrait = height > width
  const sky = image('sky')
  const cape = image('cape')
  if (!sky.naturalWidth) return
  c.save()
  if (portrait) {
    const x = Math.max(width - 704, Math.round(width * .56) - 547)
    const y = Math.round(height * .211)
    c.fillStyle = '#03132f'
    c.fillRect(0, 0, width, height)
    for (let i = 0; i < 24; i++) {
      sparkle(c, noise(i) * width, y * noise(i + 37), i % 5 === 0 ? 2 : 1, '#b3f0ff', .57 + .3 * Math.sin(i + t * 2))
    }
    c.translate(x, y)
    c.save()
    c.scale(1, -1)
    c.drawImage(sky, 0, 0, 704, 32, 0, 0, 704, 54)
    const wash = c.createLinearGradient(0, 0, 0, 54)
    wash.addColorStop(0, '#03132f00')
    wash.addColorStop(1, '#03132f')
    c.fillStyle = wash
    c.fillRect(0, 0, 704, 55)
    c.restore()
    c.drawImage(sky, 0, 330, 704, 66, 0, 391, 704, height - 391)
  }
  c.drawImage(sky, 0, 0)
  const isles = image('float')
  if (isles.naturalWidth) {
    for (const [i, x, y] of [[0, 273, 163], [1, 355, 141], [2, 653, 116], [3, 650, 173]]) {
      const offset = Math.round(Math.sin(t * (.81 + i * .07) + i * 2) * (4 - .5 * i))
      c.drawImage(isles, i * 52, 0, 50, 50, x, y + offset, 50, 50)
    }
  }
  falls(c, t, [[416, 213, 3, 52], [423, 209, 4, 60], [452, 198, 9, 93], [470, 205, 10, 87], [481, 209, 4, 69], [574, 198, 9, 54], [584, 199, 4, 40]])
  const flight = ((t * 15 + 80) % 457)
  if (flight < 260) {
    c.globalAlpha = Math.min(1, flight / 15, (260 - flight) / 25)
    flock(c, t, 477 - flight, 78 + Math.sin(t * .4) * 10, '#153760')
    c.globalAlpha = 1
  } else {
    c.globalAlpha = Math.min(1, (flight - 260) / 15, (457 - flight) / 27)
    flock(c, t, 630 - (flight - 260), 147 + Math.sin(t * .3) * 19, '#fff5e2', .7)
    c.globalAlpha = 1
  }
  if (cape.naturalWidth) {
    const i = Math.floor(t * 14) % 36
    c.drawImage(cape, (i % 6) * 94, Math.floor(i / 6) * 92, 94, 92, 555, 222, 94, 92)
  }
  if (!portrait) {
    c.save()
    c.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 25; i++) {
      const x = 145 * noise(i + 72) + Math.sin(t * .65 + i) * 11
      const y = (noise(i) * 396 - t * (3 + noise(i + 17) * 6)) % 396
      const amount = .61 + Math.sin(t * 1.7 + i) * .39
      sparkle(c, x, y < 0 ? y + 396 : y, i % 3 ? 1 : 2, '#ffd652', amount)
    }
    c.restore()
  }
  lightRays(c, t)
  for (const [x, y, i] of [[539, 38, 0], [475, 134, 1], [563, 97, 2], [619, 155, 3], [521, 92, 4], [412, 168, 5], [641, 285, 6]]) {
    sparkle(c, x, y, 3, '#fff7c1', clamp(Math.cos(t * 1.56 + i * 2.5) * 9 - 8))
  }
  const flash = (t * .16 + .02) % 1
  if (flash < .14) sparkle(c, 528 - flash * 218, 274 + flash * 218, 3, '#d8ffff', Math.sin(Math.PI * flash / .14))
  leaves(c, t, 704, 396, ['#6d9838', '#4b8b47', '#b8cf4a'])
  c.restore()
}