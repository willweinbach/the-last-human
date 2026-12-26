import {clamp} from '../../shared/site.ts'
import {still, type Movement} from '../../shared/walk.ts'

const dead = 0.17
export const stick = (x: number, y: number, power = 1): [number, number] => {
  const length = Math.hypot(x, y)
  if (!Number.isFinite(length) || length < dead) return [0, 0]
  const scale = clamp((length - dead) / (1 - dead)) ** power / length
  return [x * scale, y * scale]
}

export type PadHooks = {
  command: (button: number) => void
  release: (button: number, cancelled?: boolean) => void
  look: (x: number, y: number) => void
  mode: (pad: boolean) => void
  lost: () => void
}

/** Stable mappings for the standard browser gamepad layout. Wait for neutral
 * after focus or connection so a held trigger can't start radio capture. */
export class Pad {
  ready = false
  mode = false
  held = new Set<number>()
  index?: number
  hooks: PadHooks
  delay = 0
  constructor(hooks: PadHooks) {
    this.hooks = hooks
    addEventListener('gamepadconnected', e => {
      if (this.index === undefined && e.gamepad.mapping === 'standard') {
        this.index = e.gamepad.index
        this.ready = false
      }
    })
    addEventListener('gamepaddisconnected', e => {
      if (e.gamepad.index !== this.index) return
      this.index = undefined
      this.reset()
      if (this.mode) {
        this.hooks.lost()
        this.select(false)
      }
    })
  }
  select(active: boolean) {
    if (this.mode === active) return
    this.mode = active
    this.hooks.mode(active)
  }
  reset() {
    for (const b of this.held) this.hooks.release(b, true)
    this.held.clear()
    this.delay = 0
    this.ready = false
  }
  step(dt: number): Movement {
    if (this.index === undefined) return still
    if (document.hidden || !document.hasFocus()) {
      if (this.ready) this.reset()
      return still
    }
    const pad = navigator.getGamepads?.()?.[this.index]
    if (!pad?.connected) {
      if (this.ready) this.reset()
      return still
    }
    const [x, y] = stick(pad.axes[0], pad.axes[1])
    const [dx, dy] = stick(pad.axes[2], pad.axes[3], 1.65)
    const pressed = pad.buttons.map(b => !!b.pressed || b.value > 0.55)
    if (!this.ready) {
      this.ready = !pressed.some(Boolean) && !(x || y || dx || dy)
      return still
    }
    if (x || y || dx || dy) {
      this.select(true)
      this.hooks.look(dx, dy)
    }
    this.delay = Math.max(0, this.delay - dt)
    pressed.forEach((down, index) => {
      if (!down && this.held.delete(index)) this.hooks.release(index)
      else if (down) {
        const direction = index >= 12 && index <= 15
        const repeat = this.held.has(index)
        if (repeat && (!direction || this.delay > 0)) return
        this.held.add(index)
        if (direction) this.delay = repeat ? 0.115 : 0.38
        this.select(true)
        this.hooks.command(index)
      }
    })
    return {right: x, forward: -y, run: pressed[10], quiet: pressed[11]}
  }
}

export function adjust(target: HTMLElement, right: boolean) {
  if (target instanceof HTMLInputElement && target.type === 'range') {
    if (right) target.stepUp()
    else target.stepDown()
  } else if (target instanceof HTMLSelectElement) {
    target.selectedIndex = clamp(target.selectedIndex + (right ? 1 : -1), 0, target.length - 1)
  } else if (target instanceof HTMLElement && target.matches('.scroll[tabindex="0"]')) {
    target.scrollBy({top: (right ? 1 : -1) * target.clientHeight * 0.66})
    return true
  } else return false
  target.dispatchEvent(new Event('input', {bubbles: true}))
  return true
}
