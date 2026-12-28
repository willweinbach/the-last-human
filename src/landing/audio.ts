import june from './art/june.mp3'
import ada from './art/ada.mp3'
import atlas from './art/atlas.mp3'
import eve from './art/stay.mp3'
import levels from './art/levels.json'

const clips = { june, ada, atlas, eve }
export type Voice = keyof typeof clips
const score = document.querySelector<HTMLAudioElement>('#score')!
const tune = document.querySelector<HTMLAudioElement>('#tune')!
const call = document.querySelector<HTMLButtonElement>('#call')!
const voice = document.querySelector<HTMLButtonElement>('.voice')!
const background = document.querySelector<HTMLButtonElement>('#sound')!
const wave = call.querySelector<HTMLElement>('.wave')!
const duration = call.querySelector('time')!
const captions = Array.from(document.querySelectorAll<HTMLElement>('#transcript span'))
const aperture = document.querySelector<SVGPathElement>('.halo .frequency path')!
const headphones = voice.querySelector<SVGPathElement>('.frequency path')!
const channel = document.querySelector<SVGPathElement>('.readout .levels path')!
const flare = document.querySelector<HTMLElement>('.halo')!
const portrait = document.querySelector<HTMLElement>('.portrait')!
const notice = document.querySelector<HTMLElement>('.notice')!
const transmission = new Audio()
let current: Voice | undefined
let enabled = false
let interrupted = false
let messageTimer: number
let progressFrame = 0
let volumeFrame = 0
let lastSample = -1

function warn() {
  notice.textContent = 'This recording couldn’t play. Try again.'
  clearTimeout(messageTimer)
  messageTimer = window.setTimeout(() => (notice.textContent = ''), 3100)
}

function mix() {
  cancelAnimationFrame(volumeFrame)
  if (!enabled || interrupted || document.hidden) {
    score.pause()
    tune.pause()
    return
  }
  const target = current ? 0.25 : 0.73
  if (score.paused) {
    score.volume = target
    void score.play().catch((error) => {
      if (error.name === 'AbortError') return
      setBackground(false)
      warn()
    })
  } else if (score.volume !== target) {
    // Make room for each voice quickly, then bring the score back gently.
    const from = score.volume
    const begin = performance.now()
    const length = current ? 110 : 480
    function fade(now: number) {
      const fraction = Math.max(0, Math.min((now - begin) / length, 1))
      score.volume = from + (target - from) * fraction
      if (fraction < 1) volumeFrame = requestAnimationFrame(fade)
    }
    volumeFrame = requestAnimationFrame(fade)
  }
}

function setBackground(on: boolean) {
  enabled = on
  background.setAttribute('aria-pressed', String(enabled))
  background.querySelector('.sound-label span')!.textContent = on ? 'on' : 'off'
  mix()
}

export function radioClick() {
  if (!enabled || interrupted) return
  tune.volume = 0.38
  tune.currentTime = 0
  void tune.play().catch(() => {})
}

// Score and recording transport are independent. A click on Call 041 never
// opts the visitor into music. Opening a film always silences both.
export function interruptSound(on: boolean) {
  interrupted = on
  if (on) silenceVoice()
  mix()
}

function showPlaying(active: boolean) {
  const button = current === 'june' ? call : voice
  const symbol = active ? '#stop' : button === call ? '#triangle' : '#headphones'
  button.setAttribute('aria-pressed', String(active))
  button.querySelector('use')!.setAttribute('href', symbol)
}

// Mirror the last few syllables across each quadrant of the receiver.
// The small earpiece has fewer ticks and a wider rim than the story ring.
function radial(count: number, radius: number, gain: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * Math.PI * 2) / count
    const x = Math.cos(angle),
      y = Math.sin(angle)
    return {
      start: 'M' + (radius * x).toFixed(1) + ' ' + (radius * y).toFixed(1),
      delay: Math.round(14 * Math.abs(Math.sin(2 * angle))),
      x: gain * x,
      y: gain * y
    }
  })
}
const ring = radial(192, 190, 0.155)
const dial = radial(48, 158, 0.46)
function drawLevels(id: Voice, frame: number) {
  const data = levels[id]
  const level = (delay: number) => data[frame - delay] ?? 0
  const juneCall = id === 'june'
  const bars = (juneCall ? ring : dial).map(({ start, delay, x, y }) => {
    const v = level(delay) + 7
    return start + 'l' + (v * x).toFixed(1) + ' ' + (v * y).toFixed(1)
  })
  const receiver = juneCall ? aperture : headphones
  receiver.setAttribute('d', bars.join(''))
  const light = juneCall ? flare : portrait
  light.style.setProperty('--level', String((level(0) + level(1) + level(2)) / 300))
  if (!juneCall) {
    let line = ''
    for (let i = 0; i < 34; i++) {
      const h = 1 + Math.round(level(33 - i) * 0.13)
      line += 'M' + (2 + i * 3) + ' ' + (15 - h) + 'v' + h * 2
    }
    channel.setAttribute('d', line)
  }
}

function drawProgress() {
  if (!current) return
  const { duration: len, currentTime: time } = transmission
  const frame = Math.floor(time * levels.rate)
  if (frame !== lastSample && Number.isFinite(len) && len > 0) {
    lastSample = frame
    if (current === 'june') {
      const line = captions.findLast((part) => time >= Number(part.dataset.at))
      for (const part of captions) part.classList.toggle('now', part === line)
      wave.style.setProperty('--progress', (100 * time) / len + '%')
      const remaining = '00:0' + Math.max(0, Math.round(len - time))
      if (duration.textContent !== remaining) duration.textContent = remaining
    }
    if (document.documentElement.dataset.motion === 'on') drawLevels(current, frame)
  }
  progressFrame = requestAnimationFrame(drawProgress)
}

export function silenceVoice() {
  if (!current) return
  transmission.pause()
  showPlaying(false)
  cancelAnimationFrame(progressFrame)
  for (const path of [aperture, headphones, channel]) path.removeAttribute('d')
  for (const light of [flare, portrait]) light.style.removeProperty('--level')
  for (const part of captions) part.classList.remove('now')
  lastSample = -1
  current = undefined
  wave.style.removeProperty('--progress')
  duration.textContent = '00:05'
  mix()
}

export function listen(id: Voice) {
  const same = current === id
  silenceVoice()
  if (same) return
  current = id
  showPlaying(true)
  mix()
  transmission.src = clips[id]
  void transmission.play().catch((error) => {
    if (error.name !== 'AbortError' && current === id) {
      silenceVoice()
      warn()
    }
  })
  drawProgress()
}

background.addEventListener('click', () => setBackground(!enabled))
call.addEventListener('click', () => listen('june'))
transmission.addEventListener('ended', silenceVoice)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) silenceVoice()
  mix()
})
window.addEventListener('pagehide', () => {
  score.pause()
  tune.pause()
  transmission.pause()
})
window.addEventListener('pageshow', mix)
