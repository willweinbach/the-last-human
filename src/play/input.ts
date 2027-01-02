import {clamp} from '../../shared/site.ts'
import {still, type Movement} from '../../shared/walk.ts'
import type {Preferences} from './preferences.ts'
import {$, text} from './view.ts'
import {actionFor, permitted, physical} from './keyboard.ts'
import {Pad, adjust} from './pad.ts'

type InputLoss = 'blur' | 'hidden' | 'pointerlock' | 'controller'
type Handlers = {
  go: (action: string) => void
  pick: (x: number, y: number, touch: boolean) => void
  free: () => boolean
  capture: (code: string) => boolean
  key: (key: string) => boolean
  turn: (dx: number, dy: number) => void
  talk: (on: boolean, cancelled?: boolean) => void
  hold: (action: string, elapsed: number, progress: number) => void
  lose: (reason: InputLoss, talking: boolean) => void
}
type Hold = {el: HTMLElement; action: string; start: number; duration: number; source: string}
const onInput = (e: Event) =>
  e.target instanceof HTMLElement && e.target.matches('input,select,textarea,[contenteditable]')
const actionElement = (e: Event) =>
  e.target instanceof Element ? e.target.closest<HTMLElement>('[data-go]') : null
const eventCode = (e: KeyboardEvent) => e.key === 'Fn' ? 'Fn' : e.code
const movement = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'KeyC',
  'ArrowUp',
  'ArrowLeft',
  'ArrowRight',
  'ArrowDown'
]
const selectables = 'button:enabled,input:enabled,select:enabled,summary,[tabindex="0"]'
// Chromium still measures controls inside a closed <details>, although
// they refuse focus. Only that disclosure's own summary stays reachable.
function reachable(el: HTMLElement) {
  if (!el.getClientRects().length) return false
  for (let node: Element = el, up = el.parentElement; up; node = up, up = up.parentElement) {
    if (up.localName === 'details' && !up.hasAttribute('open') &&
        (node.localName !== 'summary' || node !== up.querySelector(':scope>summary'))) return false
  }
  return true
}
export function focusFirst(parent: HTMLElement, selector = selectables) {
  const candidates = parent.querySelectorAll<HTMLElement>(selector)
  for (const el of candidates) {
    if (reachable(el)) {
      el.focus({preventScroll: true})
      return
    }
  }
}
export function focusCycle(parent: HTMLElement, back: boolean) {
  const nodes = [...parent.querySelectorAll<HTMLElement>(selectables)].filter(reachable)
  const i = nodes.indexOf(document.activeElement as HTMLElement)
  const next = i === -1 ? (back ? nodes.length - 1 : 0) : (i + nodes.length + (back ? -1 : 1)) % nodes.length
  nodes[next]?.focus()
}
export class Input {
  keys = new Set<string>()
  pressed = new Map<string, string>()
  pending = new Set<number>()
  drag?: {id: number; x: number; y: number; startX: number; startY: number}
  stick?: {id: number; dx: number; dy: number}
  holding?: Hold
  ptt?: string
  private talkButton?: HTMLElement
  opts: Preferences
  h: Handlers
  canvas = $<HTMLCanvasElement>('#view')
  pad = $('#pad')
  padController: Pad
  padMove: Movement = still
  frameTime = 0
  sprint = false
  private captured = false
  private relock?: number
  private hover?: {x: number; y: number}
  private touchSelection = false
  private talkKey?: string
  get occupied() {
    // Space may be the failed push-to-talk itself. Only locomotion,
    // steering or a live station hold keeps the fallback editor closed.
    return !!(this.holding || this.stick || this.padMove.forward || this.padMove.right ||
      movement.some(key => !key.startsWith('Shift') && key !== 'KeyC' && this.keys.has(key)))
  }
  get selectingByTouchOrPad() {
    return this.touchSelection || this.padController.mode
  }
  constructor(pref: Preferences, h: Handlers) {
    this.opts = pref
    this.h = h
    this.padController = new Pad({
      command: index => this.padButton(index),
      release: (index, cancelled) => this.release('pad' + index, cancelled),
      mode: active => {
        document.documentElement.toggleAttribute('data-pad', active)
        if (active) {
          this.unlock()
          if (document.body.dataset.stage === 'home' && $('#modal').hidden) focusFirst($('#home'))
        }
      },
      lost: () => this.lose('controller'),
      look: (x, y) => {
        if (h.free())
          h.turn(
            x * this.frameTime * 2.9 * pref.sensitivity,
            y * this.frameTime * (pref.invert ? 1 : -1) * 1.9 * pref.sensitivity
          )
        else if (y) this.scroll(y * this.frameTime * 1.8)
      }
    })
    window.addEventListener('keydown', e => {
      this.touchSelection = false
      this.padController.select(false)
      this.down(e)
    })
    window.addEventListener('keyup', e => this.keyUp(eventCode(e)))
    window.addEventListener('blur', () => this.lose('blur'))
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.lose('hidden')
    })
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement === this.canvas) {
        this.captured = true
        if (!h.free()) this.unlock()
      } else if (this.captured) {
        this.captured = false
        this.keys.clear()
        if (h.free() && !this.padController.mode) this.lose('pointerlock')
      }
    })
    document.addEventListener('pointerdown', e => {
      this.touchSelection = e.pointerType === 'touch'
      this.padController.select(false)
      this.press(e)
    })
    document.addEventListener('pointermove', e => this.move(e))
    document.addEventListener('pointerup', e => this.up(e))
    document.addEventListener('pointercancel', e => this.up(e, true))
    document.addEventListener('focusout', e => {
      if (this.holding?.el === e.target && !/^\d+$/.test(this.holding.source)) this.cancelHold()
    })
    document.addEventListener('lostpointercapture', e => this.up(e, true))
    document.addEventListener('contextmenu', e => {
      if (e.target === this.canvas || actionElement(e)?.dataset.hold || actionElement(e)?.dataset.go === 'ptt')
        e.preventDefault()
    })
    document.addEventListener('click', e => {
      const el = actionElement(e),
        go = el?.dataset.go
      if (!el || !go || el.matches(':disabled')) return
      if (el.dataset.hold || go === 'ptt') {
        e.preventDefault()
        return
      }
      h.go(go)
    })
  }
  poll(dt: number) {
    this.frameTime = dt
    this.padMove = this.padController.step(dt)
  }
  padButton(index: number) {
    const stage = document.body.dataset.stage
    if (stage === 'outro') {
      if (index === 0 || index === 1) this.h.go('report')
      return
    }
    if (stage === 'wait' && $('#modal').hidden) {
      const recovery = $('#recovery')
      if (recovery.hidden) return
      if (index === 0 && recovery.contains(document.activeElement)) (document.activeElement as HTMLElement).click()
      else if (index >= 12 && index <= 15) focusCycle(recovery, index === 12 || index === 14)
      return
    }
    if (stage === 'opening' || stage === 'epilogue') {
      if (index === 0 || index === 9) this.h.go('playback')
      if (index === 1) this.h.go('skip-film')
      if (index === 2) this.h.go('cc')
      return
    }
    if (this.h.free()) {
      if (index === 10 && this.opts.toggleRun) this.sprint = !this.sprint
      const actions: Record<number, string> = {
        0: 'use',
        1: 'pause',
        2: 'radio',
        3: 'map',
        4: 'previous',
        5: 'next',
        6: 'hint',
        8: 'map',
        9: 'pause',
        13: 'interrupt',
        14: 'previous',
        15: 'next'
      }
      if (index === 7) this.speak('pad7')
      else if (actions[index]) this.h.go(actions[index])
      return
    }
    const top = ['#modal', '#drawer', '#home', '#ending'].map(s => $(s)).find(el => !el.hidden)
    if (!top) return
    if (index === 1 || index === 9) {
      if (index === 9 && stage === 'play') this.h.key('KeyP')
      else this.h.key('Escape')
      return
    }
    if (top.id === 'drawer') {
      if (index === 8) {
        this.h.key('KeyM')
        return
      }
      if (index === 4 || index === 5) {
        this.h.go(index === 4 ? 'previous' : 'next')
        return
      }
      if (index === 7) {
        this.speak('pad7')
        return
      }
      if (index === 2) {
        this.h.go('quick')
        return
      }
      if (index === 3) {
        this.h.key('KeyM')
        return
      }
    }
    const target = document.activeElement
    if (index === 0) {
      if (!target || !top.contains(target) || target.matches(':disabled')) focusFirst(top)
      else if (target instanceof SVGElement && target.dataset.go) this.h.go(target.dataset.go)
      else if (target instanceof HTMLElement) {
        if (target.dataset.hold || target.dataset.go === 'ptt') this.begin(target, 'pad0')
        else target.click()
      }
      return
    }
    if (index >= 12 && index <= 15) {
      if (index >= 14 && target instanceof HTMLElement && top.contains(target) && adjust(target, index === 15)) return
      focusCycle(top, index === 12 || index === 14)
      document.activeElement?.scrollIntoView({block: 'nearest'})
    }
  }
  scroll(pages: number) {
    const top = ['#modal', '#drawer', '#ending'].map(s => $(s)).find(el => !el.hidden)
    if (!top) return false
    const focus = document.activeElement?.closest<HTMLElement>('.scroll')
    const area = focus && top.contains(focus) ? focus : $('.scroll', top)
    if (!area) return false
    area.scrollTop += pages * area.clientHeight
    return true
  }
  keyUp(physical: string) {
    if (physical === this.talkKey) this.talkKey = undefined
    const action = this.pressed.get(physical)
    this.pressed.delete(physical)
    if (action) {
      // Multiple keys can represent one action. Only release after the
      // last matching key, and never let an unbound key submit a held turn.
      if (Array.from(this.pressed.values()).includes(action)) return
      this.keys.delete(action)
      this.release(action)
    } else if (physical === 'Enter' || physical === 'Space') this.release(physical)
  }
  down(e: KeyboardEvent) {
    if (e.metaKey || e.altKey || e.ctrlKey || e.isComposing) return
    const pressed = eventCode(e)
    // A failed hold can open the editor while the same physical key is
    // still repeating. Never put that hold into a draft.
    if (e.repeat && pressed === this.talkKey) {
      e.preventDefault()
      return
    }
    if (!e.repeat && this.h.capture(pressed)) {
      e.preventDefault()
      return
    }
    const free = this.h.free()
    let code = pressed
    if (code === 'Tab') {
      const modal = ['#modal', '#drawer'].map(x => $(x)).find(el => !el.hidden)
      if (modal) {
        e.preventDefault()
        focusCycle(modal, e.shiftKey)
      }
      return
    }
    if (onInput(e) && code !== 'Escape') return
    const target = e.target
    if ((code === 'Enter' || code === 'Space') && target instanceof SVGElement &&
        target.getAttribute('role') === 'button' && target.dataset.go) {
      e.preventDefault()
      if (!e.repeat) this.h.go(target.dataset.go)
      return
    }
    if (!free && (code === 'PageUp' || code === 'PageDown') && this.scroll(code === 'PageUp' ? -0.85 : 0.85)) {
      e.preventDefault()
      return
    }
    const button = e.target instanceof HTMLElement && e.target.matches('button,summary')
    const talkDuringPlay = document.body.dataset.stage === 'play' && !document.body.dataset.menu && this.opts.keys.KeyV === 'Space'
    const activateButton = button && code === 'Space' && !talkDuringPlay
    if (button && !activateButton && target instanceof HTMLElement && target.closest('#drawer .radio') &&
        e.key && [...e.key].length === 1 && !(code === 'Space' && target.dataset.go === 'ptt')) {
      const input = document.querySelector<HTMLInputElement>('#message input')
      const channel = !e.shiftKey && (!code.startsWith('Digit') || e.key === code.slice(-1)) &&
        /^Digit[123]$/.test(actionFor(this.opts.keys, code) ?? '')
      if (input && !channel && !input.closest('[hidden],[inert]')) {
        // Tab, Enter and channel keys still navigate. A first printable
        // character on a Talk control belongs to the current robot.
        e.preventDefault()
        input.focus({preventScroll: true})
        const start = input.selectionStart ?? input.value.length
        const end = input.selectionEnd ?? start
        if (input.value.length - (end - start) + e.key.length <= input.maxLength) {
          input.setRangeText(e.key, start, end, 'end')
          input.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertText', data: e.key}))
        }
        return
      }
    }
    if (document.body.dataset.stage === 'play' && permitted(physical(code)) && !activateButton) {
      code = actionFor(this.opts.keys, code) ?? ''
      if (!code) return
      if (code === 'KeyV') this.talkKey = pressed
      this.pressed.set(pressed, code)
    }
    if (free && movement.includes(code)) {
      e.preventDefault()
      if (!e.repeat) {
        if (this.opts.toggleRun && code.startsWith('Shift')) this.sprint = !this.sprint
        this.keys.add(code)
      }
      return
    }
    if (e.repeat) {
      if (['Space', 'Enter', 'KeyV'].includes(code)) e.preventDefault()
      return
    }
    if (
      (code === 'Enter' || code === 'Space') &&
      e.target instanceof HTMLElement &&
      e.target.matches('button,summary')
    ) {
      if (e.target.dataset.hold || e.target.dataset.go === 'ptt') {
        e.preventDefault()
        this.begin(e.target, code)
      }
      return
    }
    if (this.h.key(code)) e.preventDefault()
  }
  begin(el: HTMLElement, source: string) {
    if (el.dataset.go === 'ptt') this.speak(source, el)
    else if (el.dataset.hold && el.dataset.go && !el.matches(':disabled')) {
      if (this.opts.confirmTap) {
        const prev = this.holding
        if (prev?.el === el) {
          const elapsed = (performance.now() - prev.start) / 1000
          if (el.classList.contains('ready') && elapsed >= prev.duration && elapsed < prev.duration + 10) {
            if (/^\d+$/.test(source)) this.pending.delete(Number(source))
            this.h.hold(prev.action, elapsed, 1)
          }
          this.cancelHold()
          return
        }
        this.cancelHold()
        source = 'latched'
        el.focus({preventScroll: true})
      }
      if (this.holding) return
      this.holding = {
        el,
        source,
        start: performance.now(),
        duration: Number(el.dataset.hold),
        action: el.dataset.go.split('/')[1]
      }
      el.classList.add('held')
    }
  }
  speak(source: string, button?: HTMLElement) {
    if (this.ptt !== undefined) return
    this.ptt = source
    this.talkButton = button
    this.h.talk(true)
  }
  // The browser may consume the release entirely. Retire only the
  // permission gesture, without sending a turn or disturbing movement.
  // Keep suppressing repeats until key-up or the next fresh press.
  forgetPermissionHold() {
    const source = this.ptt
    if (source === undefined) return
    for (const [key, action] of this.pressed) if (action === source) this.pressed.delete(key)
    if (/^\d+$/.test(source)) this.pending.delete(Number(source))
    this.ptt = undefined
    this.talkButton = undefined
  }
  // A permission sheet may swallow a release. The saved key or pointer
  // alone cannot establish that the player is still holding Talk.
  async confirmTalk(signal: AbortSignal) {
    const source = this.ptt
    const active = () => !signal.aborted && !document.hidden && document.hasFocus() && this.ptt === source
    if (!source || !active()) return false
    if (source === 'pad7' || source === 'pad0') {
      const index = this.padController.index
      const pad = index === undefined ? undefined : navigator.getGamepads?.()[index]
      return !!(pad?.connected && pad.buttons[Number(source.slice(3))]?.pressed)
    }
    const key = source === 'KeyV' ? this.talkKey : source
    const since = performance.now()
    return new Promise<boolean>(resolve => {
      const events = new AbortController()
      const finish = (confirmed: boolean) => {
        clearTimeout(timer)
        events.abort()
        resolve(confirmed && active())
      }
      const timer = setTimeout(() => finish(false), 450)
      const options = {signal: events.signal}
      signal.addEventListener('abort', () => finish(false), options)
      window.addEventListener('keydown', e => {
        if (e.isTrusted && e.repeat && e.timeStamp >= since && eventCode(e) === key) finish(true)
      }, options)
      window.addEventListener('pointermove', e => {
        if (e.isTrusted && e.timeStamp >= since && (e.buttons & 1) && String(e.pointerId) === source &&
          this.talkButton?.hasPointerCapture(e.pointerId)) finish(true)
      }, options)
    })
  }
  // Only a voluntary button or key release transmits a held turn.
  // A subsequent native lostpointercapture sees an already cleared source.
  release(source: string, cancelled = false) {
    if (this.ptt === source) {
      this.ptt = undefined
      this.talkButton = undefined
      this.h.talk(false, cancelled)
    }
    if (this.holding?.source === source) this.cancelHold()
  }
  cancelHold() {
    const current = this.holding
    if (!current) return
    this.holding = undefined
    current.el.classList.remove('held', 'ready')
    current.el.querySelector('.confirm-status')?.remove()
    current.el.style.removeProperty('--fill')
    this.h.hold(current.action, 0, 0)
  }
  press(e: PointerEvent) {
    if (e.button !== 0) return
    const el = actionElement(e)
    if (el?.closest('#drawer')) this.pending.add(e.pointerId)
    if (this.holding && this.holding.el !== el) this.cancelHold()
    if (el && (el.dataset.hold || el.dataset.go === 'ptt') && !el.matches(':disabled')) {
      e.preventDefault()
      el.setPointerCapture(e.pointerId)
      this.begin(el, String(e.pointerId))
      return
    }
    if (!this.h.free()) return
    if (e.target === this.pad) {
      this.pad.setPointerCapture(e.pointerId)
      this.stick = {id: e.pointerId, dx: 0, dy: 0}
      this.move(e)
      return
    }
    if (e.target !== this.canvas) return
    if (document.pointerLockElement) {
      this.h.go('use-focus')
      return
    }
    this.canvas.setPointerCapture(e.pointerId)
    this.drag = {id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY}
  }
  move(e: PointerEvent) {
    if (this.holding?.source === String(e.pointerId)) {
      const r = this.holding.el.getBoundingClientRect()
      if (e.clientX < r.left - 8 || e.clientX > r.right + 8 || e.clientY < r.top - 8 || e.clientY > r.bottom + 8)
        this.cancelHold()
    }
    const previous = this.hover
    const looking = this.h.free() && !this.opts.drag && !this.opts.touch && !document.pointerLockElement &&
      !this.drag && e.pointerType === 'mouse' && e.target === this.canvas && !e.buttons
    this.hover = looking ? {x: e.clientX, y: e.clientY} : undefined
    if (!this.h.free()) return
    if (this.stick?.id === e.pointerId) {
      const r = this.pad.getBoundingClientRect(),
        x = ((e.clientX - r.left) * 2) / r.width - 1,
        y = ((e.clientY - r.top) * 2) / r.height - 1
      const scale = Math.max(1, Math.hypot(x, y))
      this.stick.dx = x / scale
      this.stick.dy = y / scale
      $('i', this.pad).style.transform =
        `translate(${this.stick.dx * r.width * 0.34}px,${this.stick.dy * r.height * 0.34}px)`
      return
    }
    const k = this.opts.sensitivity * (e.pointerType === 'touch' ? 0.005 : 0.0021)
    const dy = this.opts.invert ? k : -k
    if (document.pointerLockElement === this.canvas) this.h.turn(e.movementX * k, e.movementY * dy)
    // The first hover after a film, lost capture or menu can be a
    // large pointer warp. Only measure travel across the actual picture.
    else if (looking && previous)
      this.h.turn((e.clientX - previous.x) * k, (e.clientY - previous.y) * dy)
    else if (this.drag?.id === e.pointerId) {
      this.h.turn((e.clientX - this.drag.x) * k, (e.clientY - this.drag.y) * dy)
      this.drag.x = e.clientX
      this.drag.y = e.clientY
    }
  }
  up(e: PointerEvent, cancel = false) {
    this.pending.delete(e.pointerId)
    // WebKit can silently release capture before the first movement. The
    // original talk button must still own the pointer to send its audio.
    const source = String(e.pointerId)
    if (!cancel && this.ptt === source && !this.talkButton?.hasPointerCapture(e.pointerId)) cancel = true
    this.release(source, cancel)
    if (this.stick?.id === e.pointerId) this.releaseStick()
    if (this.drag?.id === e.pointerId) {
      const d = this.drag
      this.drag = undefined
      if (cancel || !this.h.free() || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 5) return
      this.h.pick(e.clientX, e.clientY, e.pointerType === 'touch')
      if (this.h.free() && e.pointerType === 'mouse') this.lock()
    }
  }
  resumeLook() {
    // A browser can reject an immediate recapture on Escape. Allow the
    // panel release to settle and keep free look if capture is declined.
    clearTimeout(this.relock)
    this.relock = window.setTimeout(() => {
      this.relock = undefined
      if (document.hasFocus() && !document.hidden && !this.selectingByTouchOrPad) this.lock()
    }, 250)
  }
  lock() {
    // Closing a panel schedules mouse look. A Talk press can start before
    // that timer fires. Pointer lock would cancel the button's capture.
    if (this.talkButton || this.holding) return
    if (this.opts.drag || this.opts.touch || document.pointerLockElement || !this.h.free()) return
    try {
      this.canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      /* Mouse drag and keyboard look remain available. */
    }
  }
  unlock() {
    clearTimeout(this.relock)
    this.relock = undefined
    // Intentional releases (station, map, controller) leave play live.
    // A browser-initiated release is the player's Escape command.
    this.captured = false
    this.hover = undefined
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
  releaseStick() {
    this.stick = undefined
    $('i', this.pad).style.removeProperty('transform')
  }
  private lose(reason: InputLoss) {
    clearTimeout(this.relock)
    this.relock = undefined
    this.talkKey = undefined
    const talking = this.ptt !== undefined
    this.clear()
    this.h.lose(reason, talking)
  }
  clear() {
    this.keys.clear()
    this.pressed.clear()
    this.pending.clear()
    this.sprint = false
    this.hover = undefined
    this.drag = undefined
    this.releaseStick()
    this.cancelHold()
    if (this.ptt !== undefined) this.release(this.ptt, true)
  }
  step(dt: number): Movement {
    const held = this.holding
    if (held) {
      if (!held.el.isConnected) this.cancelHold()
      else {
        const elapsed = (performance.now() - held.start) / 1000,
          progress = clamp(elapsed / held.duration)
        held.el.style.setProperty('--fill', `${progress * 100}%`)
        if (held.source === 'latched') {
          let status = held.el.querySelector<HTMLElement>('.confirm-status')
          if (!status) {
            status = document.createElement('small')
            status.className = 'confirm-status'
            status.setAttribute('role', 'status')
            held.el.append(status)
          }
          text(status, progress >= 1 ? 'Ready · confirm' : 'Arming · cancel')
          if (progress < 1) this.h.hold(held.action, elapsed, progress)
          else if (!held.el.classList.contains('ready')) {
            held.el.classList.add('ready')
            this.h.hold(held.action, 0, 0)
          }
          if (elapsed >= held.duration + 10) this.cancelHold()
        } else if (progress >= 1 && /^\d+$/.test(held.source) && !held.el.hasPointerCapture(Number(held.source))) {
          // A silent capture loss must not finish a physical station hold.
          this.cancelHold()
        } else {
          // A completed hold has already committed. Let the drawer rebuild
          // before showing its result so releasing the pointer can't erase it.
          if (progress >= 1 && /^\d+$/.test(held.source)) this.pending.delete(Number(held.source))
          this.h.hold(held.action, elapsed, progress)
          if (progress >= 1) this.cancelHold()
        }
      }
    }
    if (!this.h.free()) return still
    const k = (code: string) => +this.keys.has(code),
      v = dt * 1.92 * this.opts.sensitivity
    const yaw = k('ArrowRight') - k('ArrowLeft')
    const pitch = k('ArrowUp') - k('ArrowDown')
    if (yaw || pitch) this.h.turn(yaw * v, pitch * v * 0.68 * (this.opts.invert ? -1 : 1))
    const dx = this.stick?.dx ?? this.padMove.right,
      dy = this.stick?.dy ?? -this.padMove.forward
    return {
      forward: k('KeyW') - k('KeyS') - dy,
      right: k('KeyD') - k('KeyA') + dx,
      run:
        (this.opts.toggleRun
          ? this.sprint
          : this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.padMove.run) ||
        (!!this.stick && Math.hypot(dx, dy) > 0.91),
      quiet: this.keys.has('KeyC') || this.padMove.quiet
    }
  }
}
