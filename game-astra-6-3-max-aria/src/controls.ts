import { useEffect, useState } from 'react'
import type { Adventure } from './game'

const directions: Record<string, number> = { arrowleft: -1, arrowright: 1, a: -1, d: 1, arrowup: -1, arrowdown: 1, w: -1, s: 1 }
const keys = ['m', 'f', 'enter', ' ', 'z', 'e', 'escape', 'backspace', 'x', ...Object.keys(directions)]

export function useInput(g: Adventure) {
  const [full, setFull] = useState(false)
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { g.announce('この画面では全画面表示を使用できません') }
  }
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement)
    const held = new Set<string>()
    const move = (key: string) => g.move(['arrowright', 'arrowleft', 'a', 'd'].includes(key) ? directions[key] : -directions[key])
    let tabbing = false
    const pointer = (e: PointerEvent) => {
      tabbing = false
      if (!(e.target as Element)?.closest('[data-sound]')) g.enableSound()
    }
    const keyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'tab') { tabbing = true; return }
      if ((key === 'enter' || key === ' ') && tabbing && e.target instanceof HTMLButtonElement) return
      if (e.target instanceof HTMLInputElement && tabbing && key !== 'escape') return
      if (!keys.includes(key)) return
      e.preventDefault()
      tabbing = false
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      if (key === 'm') { if (!e.repeat) g.toggleSound(); return }
      g.enableSound()
      if (key === 'f') { if (!e.repeat) void toggleFull(); return }
      if (g.locked) return
      if (directions[key]) {
        if (g.canWalk) {
          held.add(key)
          move(key)
        } else if (!e.repeat) g.navigate(directions[key], ['arrowright', 'arrowleft', 'a', 'd'].includes(key))
      } else if (!e.repeat) {
        if (['escape', 'backspace', 'x'].includes(key)) g.back()
        else g.accept()
      }
    }
    const keyUp = (e: KeyboardEvent) => {
      if (!held.delete(e.key.toLowerCase())) return
      if (!held.size) g.move(0)
      else move([...held][held.size - 1])
    }
    const blur = () => { held.clear(); g.stop(); g.store() }
    const visibility = () => {
      if (document.hidden) blur()
      g.sound.suspend(document.hidden)
    }
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    window.addEventListener('pointerdown', pointer, true)
    window.addEventListener('blur', blur)
    window.addEventListener('pagehide', blur)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('pointerdown', pointer, true)
      window.removeEventListener('blur', blur)
      window.removeEventListener('pagehide', blur)
      g.sound.close()
    }
  }, [g])
  return { full, toggleFull }
}