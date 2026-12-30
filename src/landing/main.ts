import { createStage, type Machine, type Stage } from './stage'
import { createSound } from './audio'

const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const root = document.documentElement
const canvas = el<HTMLCanvasElement>('#stage')
const title = el('#title')
const play = el<HTMLAnchorElement>('#play')
const fly = el<HTMLButtonElement>('#fly')
const sound = el<HTMLButtonElement>('#sound')
const motion = el<HTMLButtonElement>('#motion')
const machines = el('#machines')
const buttons = Array.from(machines.querySelectorAll<HTMLButtonElement>('button'))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const audio = createSound(el('#caption'))
const analytics = import('../analytics.ts').then(m => m.enableAnalytics()).catch(() => undefined)

const votes: Record<Machine, boolean> = { eve: false, atlas: false, ada: false }
const pointer = { x: 0, y: 0, active: false }
let animate = !reduced.matches
let stage: Stage | undefined
let loading: AbortController | undefined
let frame = 0,
  last = 0,
  progress = 0
let rushing = 0
let leaving = 0
let trip = 0

const travel = () => Math.max(1, root.scrollHeight - innerHeight)

function draw(now: number) {
  frame = requestAnimationFrame(draw)
  // One picture per 60 Hz refresh is plenty, including on faster screens.
  if (now - last < 1000 / 60 - 2) return
  const delta = Math.min(0.06, (now - last) / 1000)
  last = now
  const target = Math.min(1, Math.max(0, scrollY / travel()))
  progress += (target - progress) * (1 - Math.exp(-delta * 6))
  if (Math.abs(target - progress) < 0.0002) progress = target
  const rush = rushing ? Math.min(1, (now - rushing) / 380) : 0
  stage!.draw(delta, { progress, rush, pointer, votes })

  const passing = Math.min(1, progress / 0.17 + rush)
  title.style.opacity = String(1 - passing)
  title.style.transform = passing ? 'scale(' + (1 + passing * passing * 1.6).toFixed(4) + ')' : ''
  title.style.visibility = passing === 1 ? 'hidden' : ''
  const arrived = progress > 0.87 && !rush
  if (machines.hidden === arrived) machines.hidden = !arrived
  if (!arrived) audioLeft()
  fly.classList.toggle('back', progress > 0.6)
  if (arrived) {
    for (const button of buttons) {
      const spot = stage!.spots[button.dataset.machine as Machine]
      const size = Math.max(64, spot.size)
      button.style.setProperty('--x', spot.x.toFixed(1) + 'px')
      button.style.setProperty('--y', spot.y.toFixed(1) + 'px')
      button.style.setProperty('--w', (size * 0.62).toFixed(1) + 'px')
      button.style.setProperty('--h', size.toFixed(1) + 'px')
    }
  }
}
let present = false
function audioLeft() {
  if (present) audio.hush()
  present = false
}

function run() {
  const active = !!stage && animate && !document.hidden
  if (active && !frame) {
    last = performance.now()
    frame = requestAnimationFrame(draw)
  } else if (!active && frame) {
    cancelAnimationFrame(frame)
    frame = 0
  }
}

// Return to the painting. It is a finished page, not an error.
function rest() {
  loading?.abort()
  loading = undefined
  stopTrip()
  stage?.dispose()
  stage = undefined
  run()
  root.classList.remove('live')
  machines.hidden = fly.hidden = true
  title.removeAttribute('style')
  audio.hush()
  progress = 0
}

async function start() {
  if (stage || loading || !animate) return
  const request = (loading = new AbortController())
  try {
    // A disposed context can't be reused, so each start gets a clean canvas.
    const next = await createStage(freshCanvas(), request.signal, () => {
      if (loading === request) setMotion(false)
    })
    if (request.signal.aborted) return next?.dispose()
    stage = next
  } catch (error) {
    if (!request.signal.aborted) console.warn('Showing the still landing artwork.', error)
  }
  if (loading !== request) return
  if (!stage) {
    // Nothing on this page moves without the scene except the title.
    setMotion(false)
    motion.hidden = true
    return
  }
  root.classList.add('live')
  fly.hidden = false
  run()
}

let surface = canvas
let used = false
function freshCanvas() {
  if (used) {
    const next = surface.cloneNode() as HTMLCanvasElement
    surface.replaceWith(next)
    surface = next
  }
  used = true
  surface.addEventListener('webglcontextlost', (event) => {
    if (event.target !== surface || !stage) return
    event.preventDefault()
    setMotion(false)
  })
  return surface
}

function setMotion(on: boolean) {
  animate = on
  motion.setAttribute('aria-pressed', String(on))
  root.classList.toggle('moving', on)
  if (on) void start()
  else rest()
}

// Play is an ordinary link. The rush is an extra on top of a plain click
// and always hands over on a timer, even if no more frames are drawn.
play.addEventListener('click', (event) => {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (!leaving) void analytics.then(send => send?.('Landing play'))
  if (!stage || !animate || document.hidden) return
  event.preventDefault()
  if (leaving) return
  stopTrip()
  rushing = performance.now()
  leaving = window.setTimeout(() => location.assign(play.href), 400)
})
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  clearTimeout(leaving)
  leaving = rushing = 0
  audio.rest(false)
  run()
})
window.addEventListener('pagehide', () => audio.rest(true))
document.addEventListener('visibilitychange', () => {
  audio.rest(document.hidden)
  run()
})
document.addEventListener('keydown', (event) => {
  const bare = document.activeElement === document.body || !document.activeElement
  if (event.key === 'Enter' && bare && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) play.click()
})

function stopTrip() {
  cancelAnimationFrame(trip)
  trip = 0
}
fly.addEventListener('click', () => {
  stopTrip()
  const from = scrollY
  const to = progress > 0.6 ? 0 : travel()
  const begin = performance.now()
  const length = to ? 6200 : 2600
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - begin) / length))
    scrollTo(0, from + (to - from) * (t * t * (3 - 2 * t)))
    trip = t < 1 ? requestAnimationFrame(step) : 0
  }
  trip = requestAnimationFrame(step)
})
// Any input of the visitor's own takes the camera back.
for (const type of ['wheel', 'touchstart', 'keydown'] as const)
  window.addEventListener(type, (event) => {
    if (type !== 'keydown' || (event as KeyboardEvent).key !== 'Tab') stopTrip()
  }, { passive: true })

function aim(event: PointerEvent) {
  pointer.x = (event.clientX / innerWidth) * 2 - 1
  pointer.y = 1 - (event.clientY / surface.clientHeight) * 2
  pointer.active = true
}
window.addEventListener('pointermove', aim, { passive: true })
window.addEventListener('pointerdown', aim, { passive: true })
for (const type of ['pointerup', 'pointercancel'] as const)
  window.addEventListener(type, (event) => {
    if (event.pointerType !== 'mouse') pointer.active = false
  })
root.addEventListener('pointerleave', () => (pointer.active = false))

document.addEventListener('click', (event) => {
  if (!stage || !animate || (event.target as Element).closest('a,button')) return
  // The sky is drawn half a screen either side of the center.
  if (progress < 0.4) stage.strike(((event.clientX / innerWidth) * 2 - 1) * 0.4)
})

for (const button of buttons)
  button.addEventListener('click', () => {
    const name = button.dataset.machine as Machine
    votes[name] = !votes[name]
    present = true
    button.setAttribute('aria-pressed', String(votes[name]))
    stage?.shock(name)
    audio.say(name)
    // Two changed votes save the city.
    root.classList.toggle('won', Object.values(votes).filter(Boolean).length > 1)
  })

sound.addEventListener('click', async () => {
  const on = sound.getAttribute('aria-pressed') !== 'true'
  sound.setAttribute('aria-pressed', String(on))
  if (!(await audio.set(on))) sound.setAttribute('aria-pressed', 'false')
})
motion.addEventListener('click', () => setMotion(!animate))
reduced.addEventListener('change', () => setMotion(!reduced.matches))

sound.hidden = motion.hidden = false
// Always open on the roof. Restored scroll would skip the entrance.
history.scrollRestoration = 'manual'
setMotion(animate)
