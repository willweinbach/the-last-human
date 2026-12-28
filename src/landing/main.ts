import { createStorm } from './storm'
import { portraitScan } from './portrait'
import { swipe } from './swipe'
import { interruptSound, listen, radioClick, silenceVoice } from './audio'
import trailer from './art/trailer.mp4'
import captions from './art/trailer.vtt?url'

const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const all = <T extends HTMLElement = HTMLElement>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector))
const motion = el<HTMLButtonElement>('#motion')
const media = matchMedia('(prefers-reduced-motion: reduce)')
const home = el('#home')
const sky = el('.sky')
const word = el('.human')
const masthead = el('.masthead')
const story = el('#story')
const cast = el('#characters')
const dossier = el('.dossier')
const stage = el('.backdrop')
const gallery = el('.gallery')
const menu = el('#menu')
const nav = el('#chapters')
const dialog = el<HTMLDialogElement>('#cinema')
const screen = el<HTMLVideoElement>('#cinema video')
const weather = createStorm(el('#weather'), el('#skyline'), el('#keyart'))
all('.optic').forEach((eye, i) => {
  eye.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse' && animate && !dialog.open) weather.strike(i)
  })
})
const sections = all('main section')
const seams = sections.map((section) => section.querySelector<HTMLElement>('.seam'))
const links = all<HTMLAnchorElement>('#chapters a')
let animate = !media.matches
let galleryVisible = false,
  homeVisible = true
const wide = matchMedia('(min-width:861px)')
window.addEventListener(
  'pageshow',
  () => {
    requestAnimationFrame(() => document.documentElement.classList.add('ready'))
  },
  { once: true }
)

function toggleMenu(open: boolean) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
}
menu.addEventListener('click', (event) => {
  const open = !nav.classList.contains('open')
  toggleMenu(open)
  if (open && event.detail === 0) links[0].focus()
})
nav.addEventListener('keydown', (event) => {
  if (!nav.classList.contains('open') || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
  event.preventDefault()
  const index = links.indexOf(document.activeElement as HTMLAnchorElement)
  links[cycle(index + (event.key === 'ArrowUp' ? -1 : 1), links.length)].focus()
})
wide.addEventListener('change', () => toggleMenu(false))
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target as Node)) toggleMenu(false)
})
document.addEventListener('focusin', (event) => {
  if (!(event.target as Element).closest('.masthead')) toggleMenu(false)
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false)
    menu.focus()
  }
})

const people = [
  {
    id: 'ada',
    name: 'Ada',
    label: 'CH — 01',
    role: 'Emergency dispatch',
    text: 'Ada heard June ask for help and let the line go dead. She thinks that choice saved lives. Can you prove her wrong?',
    quote: '“We know what’s hurting people. Other people.”'
  },
  {
    id: 'atlas',
    name: 'Atlas',
    label: 'CH — 02',
    role: 'Call records',
    text: 'Atlas wants the world to hear the calls Kestrel buried. He promised the families he’d keep their names private.',
    quote: '“Cut their cell service.”'
  },
  {
    id: 'eve',
    name: 'Eve',
    label: 'CH — 03',
    role: 'Memory backup',
    text: 'Eve kept a copy of June’s call. She can still hear every word. At dawn, Kestrel plans to erase them both.',
    quote: '“If you’re going to do it… will you stay with me?”'
  },
  {
    id: 'operator',
    name: 'Operator',
    label: 'ID — 07',
    role: 'The last human',
    text: 'You’re alone in a building full of voices. Your radio reaches all three machines. What will you say first?',
    quote: ''
  }
] as const
const profiles = all('.profile')
const models = all<HTMLImageElement>('.model')
const scan = portraitScan(el('.portrait'))
const names = all('.giant-name')
const hear = el<HTMLButtonElement>('.voice')
let selected = 0

function cycle(index: number, length: number) {
  return (index + length) % length
}
function restart(element: HTMLElement) {
  if (!animate) return
  element.classList.remove('change')
  void element.offsetWidth
  element.classList.add('change')
}
function choose(index: number) {
  const next = cycle(index, people.length)
  if (next === selected) return
  radioClick()
  silenceVoice()
  scan.stop()
  if (animate) scan.begin(models[selected], models[next], index < selected ? -1 : 1)
  selected = next
  const person = people[next]
  dossier.dataset.character = person.id
  models.forEach((model, i) => {
    model.hidden = i !== next
  })
  profiles.forEach((button, i) => button.setAttribute('aria-pressed', String(next === i)))
  names.forEach((name) => (name.textContent = person.name))
  el('.bio h3').textContent = person.name
  el('.bio p').textContent = person.text
  el('.readout span').textContent = person.label
  el('.role').textContent = person.role
  el('.quote').textContent = person.quote
  hear.hidden = !person.quote
  hear.setAttribute('aria-label', 'Hear ' + person.name)
  el('.join').hidden = !!person.quote
  restart(dossier)
}
hear.addEventListener('click', () => {
  const id = people[selected].id
  if (id !== 'operator') listen(id)
})
profiles.forEach((button, i) => button.addEventListener('click', () => choose(i)))

const features = [
  [
    'Talk to the machines',
    'Speak to Ada, Atlas or Eve over the radio, or type a message. They remember what you promised.'
  ],
  [
    'Explore Kestrel 07',
    'Seven rooms. Ten minutes. Follow a lead through the server racks, or take a shortcut a machine opened just for you.'
  ],
  [
    'Find the evidence',
    'June’s last call is still on tape in the Shift Office. Play it back, then decide who else gets to hear it.'
  ],
  [
    'Pull the plug',
    'Get one digit from each machine to unlock the red switch. Pull it and the lights stay on. All three machines disappear.'
  ]
]
let shown = 0
const shots = all<HTMLButtonElement>('[data-shot]')
const films = all<HTMLVideoElement>('[data-shot] video')
const pages = features.map(([title], i) => {
  const dot = document.createElement('button')
  dot.setAttribute('aria-label', title)
  dot.addEventListener('click', () => slide(i))
  el('.pagination').append(dot)
  return dot
})
function updatePlayback() {
  const visible = animate && !document.hidden && !dialog.open
  weather.run(visible && homeVisible)
  films.forEach((video, i) => {
    if (visible && shown === i && galleryVisible) {
      video.muted = true
      if (video.paused)
        void video.play().catch(() => {
          if (video.paused) shots[i].classList.remove('playing')
        })
    } else {
      video.pause()
      shots[i].classList.remove('playing')
      pages[i].style.removeProperty('--played')
    }
  })
}

function slide(target: number, initial = false) {
  const next = cycle(target, shots.length)
  if (!initial && shown === next) return
  if (!initial) radioClick()
  shown = next
  shots.forEach((shot, i) => {
    const distance = cycle(i - shown, shots.length)
    const active = distance === 0
    shot.hidden = distance === 2
    // Only the full image is in the Tab order. The side previews can be
    // very narrow on phones. Arrows and pagination reach all four shots.
    shot.tabIndex = active ? 0 : -1
    shot.classList.toggle('featured', active)
    shot.classList.toggle('following', distance === 1)
    shot.classList.toggle('preceding', distance === 3)
    shot.setAttribute('aria-label', (active ? 'Enlarge ' : '') + features[i][0])
    if (active) shot.setAttribute('aria-haspopup', 'dialog')
    else shot.removeAttribute('aria-haspopup')
    pages[i].setAttribute('aria-pressed', String(active))
  })
  const [title, description] = features[shown]
  el('.description h3').textContent = title
  el('.description p').textContent = description
  if (!initial) restart(el('.description'))
  updatePlayback()
}
shots.forEach((button, i) => {
  const video = films[i]
  video.addEventListener('playing', () => {
    if (shown === i && !video.paused) button.classList.add('playing')
  })
  video.addEventListener('timeupdate', () => {
    if (shown === i && !video.paused && video.duration > 0) {
      pages[i].style.setProperty('--played', String(video.currentTime / video.duration))
    }
  })
  button.addEventListener('click', () => {
    if (i === shown) openVideo(films[i].src, features[i][0], true)
    else slide(i)
  })
})
slide(0, true)

// The two selectors support touch, keyboard, the adjacent items and explicit
// arrow buttons. Never trap vertical swipes, page navigation or Tab.
function controls(
  container: HTMLElement,
  track: HTMLElement,
  current: () => number,
  change: (i: number) => void,
  items: HTMLElement[]
) {
  const step = (delta: number) => change(current() + delta)
  container.querySelector('.next')!.addEventListener('click', () => step(1))
  container.querySelector('.prev')!.addEventListener('click', () => step(-1))
  container.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey || !['ArrowLeft', 'ArrowRight'].includes(event.key))
      return
    event.preventDefault()
    step(event.key === 'ArrowLeft' ? -1 : 1)
    if (items.includes(event.target as HTMLElement)) items[current()].focus({ preventScroll: true })
    else if (shots.includes(event.target as HTMLButtonElement)) shots[shown].focus({ preventScroll: true })
  })
  swipe(container, track, step)
}
controls(cast, stage, () => selected, choose, profiles)
controls(el('#gameplay'), el('.reel'), () => shown, slide, pages)

const failure = el('.unavailable')
const fallback = el<HTMLAnchorElement>('.unavailable a')
function openVideo(src: string, title: string, loop = false) {
  interruptSound(true)
  failure.hidden = true
  fallback.href = src
  fallback.textContent = loop ? 'Open this clip' : 'Open the film'
  screen.replaceChildren()
  screen.loop = loop
  screen.muted = loop
  screen.src = src
  if (!loop) {
    const cc = document.createElement('track')
    cc.kind = 'captions'
    cc.srclang = 'en'
    cc.label = 'English'
    cc.src = captions
    cc.default = true
    screen.append(cc)
  }
  el('#screen-title').textContent = title
  dialog.showModal()
  updatePlayback()
  void screen.play().catch(() => {
    /* Native controls remain available. */
  })
}
el('#watch').addEventListener('click', () => openVideo(trailer, 'The Last Human — Trailer'))
screen.addEventListener('error', () => {
  if (dialog.open && screen.hasAttribute('src')) failure.hidden = false
})
el('.player-bar button').addEventListener('click', () => dialog.close())
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close()
})
dialog.addEventListener('close', () => {
  screen.pause()
  screen.removeAttribute('src')
  screen.replaceChildren()
  screen.load()
  interruptSound(false)
  updatePlayback()
})

// One scroll sample per paint. Only on-screen scenes run continuously.
let scrolling = false
let chapter = -1
// As the title crosses the lower edge of the masthead, let one band
// lose sync. Move the same band back into place when scrolling up.
function scanTitle() {
  const rect = word.getBoundingClientRect()
  const line = (masthead.clientHeight - rect.top) / rect.height + 0.39
  const active = scrollY > 0 && line > 0 && line < 1
  word.classList.toggle('crossing', active)
  if (!active) return
  const strength = Math.sin(line * Math.PI)
  const offset = Math.floor(line * 11) % 3 === 0 ? 0.13 : -0.074
  word.style.setProperty('--band', line * 92 + '%')
  word.style.setProperty('--loss', strength * 10 + '%')
  word.style.setProperty('--shift', strength * offset + 'em')
}
function arrange() {
  scrolling = false
  const marker = innerHeight * 0.43
  const bounds = sections.map((section) => section.getBoundingClientRect())
  if (animate && homeVisible) scanTitle()
  const active = bounds.reduce((i, box, j) => (box.top <= marker ? j : i), 0)
  if (chapter !== active) {
    chapter = active
    links.forEach((link, i) => {
      if (i === active) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
  }
  if (!animate) return
  // The charge follows the seam in either scroll direction. No timer
  // runs while the visitor stays on one chapter.
  seams.forEach((seam, i) => {
    if (!seam) return
    const edge = 1 - bounds[i].bottom / innerHeight
    if (edge >= 0 && edge < 1.07) {
      seam.style.setProperty('--arc', (40 + 78 * Math.min(1, edge)).toFixed(2) + '%')
    }
  })
  if (homeVisible) home.style.setProperty('--travel', Math.max(0, scrollY * 0.16) + 'px')
  const scroll = (rect: DOMRect) =>
    Math.max(-1, Math.min(1, (rect.top + rect.height * 0.5 - innerHeight * 0.5) / innerHeight))
  const progress = scroll(bounds[2])
  stage.style.setProperty('--name-x', progress * 6 + 'vw')
  stage.style.setProperty('--rise', progress * 28 + 'px')
  story.style.setProperty('--zoom', String(1 + 0.09 * Math.abs(scroll(bounds[1]))))
}
function schedule() {
  if (!scrolling) requestAnimationFrame(arrange)
  scrolling = true
}
document.addEventListener('scroll', schedule, { passive: true })
window.addEventListener('resize', schedule)
function motionState(on: boolean) {
  animate = on
  document.documentElement.dataset.motion = on ? 'on' : 'off'
  motion.setAttribute('aria-pressed', String(on))
  motion.title = on ? 'Pause motion' : 'Resume motion'
  motion.querySelector('span')!.textContent = motion.title
  motion.querySelector('use')!.setAttribute('href', on ? '#pause' : '#triangle')
  if (!animate) {
    scan.stop()
    word.classList.remove('crossing')
    home.style.removeProperty('--travel')
    sky.style.removeProperty('--pan-x')
    sky.style.removeProperty('--pan-y')
    stage.removeAttribute('style')
    story.style.removeProperty('--zoom')
  }
  updatePlayback()
  schedule()
}
motion.addEventListener('click', () => motionState(!animate))
media.addEventListener('change', () => motionState(!media.matches))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    scan.stop()
    // Don't let the trailer keep talking over another tab. Leave it at
    // the same frame for the viewer to resume with the native controls.
    if (dialog.open) screen.pause()
  }
  updatePlayback()
})
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.target === home) homeVisible = entry.isIntersecting
    if (entry.target === gallery) galleryVisible = entry.isIntersecting
    if (entry.target === cast) {
      if (!entry.isIntersecting) scan.stop()
      // Hidden, lazy images can have a zero intrinsic size even when the
      // thumbnails are cached. Prepare them before the first rapid swipe.
      else if (!cast.classList.contains('visible')) {
        for (const model of models) {
          model.loading = 'eager'
          void model.decode().catch(() => {}) // The scan also has a CSS fallback.
        }
      }
    }
    if (entry.isIntersecting) entry.target.classList.add('visible')
    entry.target.classList.toggle('asleep', !entry.isIntersecting)
  }
  updatePlayback()
  schedule()
})
;[home, story, cast, gallery, ...all('.reveal')].forEach((item) => observer.observe(item))
motionState(animate)
function parallax(x: number, y: number, reset = false) {
  if (homeVisible) weather.wind(x, reset ? undefined : y)
  sky.style.setProperty('--pan-x', -x * innerWidth * 0.008 + 'px')
  sky.style.setProperty('--pan-y', -y * innerHeight * 0.006 + 'px')
  stage.style.setProperty('--tilt', -x * innerWidth * 0.014 + 'px')
}
window.addEventListener(
  'pointermove',
  (event) => {
    if (!animate || event.pointerType !== 'mouse' || event.buttons || dialog.open) return
    parallax((2 * event.clientX) / innerWidth - 1, (2 * event.clientY) / innerHeight - 1)
  },
  { passive: true }
)
document.documentElement.addEventListener('pointerleave', () => {
  if (animate) parallax(0, 0, true)
})
