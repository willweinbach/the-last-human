import roof from './art/roof.webp'
import faceLeft from './art/face-left.webp'
import faceRight from './art/face-right.webp'
import person from './art/person.webp'
import operator from './art/operator.webp'
import ring from './art/ring.webp'
import eve from './art/head-eve.webp'
import atlas from './art/head-atlas.webp'
import ada from './art/head-ada.webp'
import { rooftop, type Art, type Values } from './gpu.ts'

// The rooftop is the key art taken apart and stood up at real distances.
// From the starting position, every layer lines up with the painting again.
// Distances are meters. Art positions are pixels in the 1672 × 941 plate.
const art = { width: 1672, height: 941, x: 836, horizon: 790, focal: 1100 }
const operatorAt = 9
const facesAt = 5.5
const ringAt = 20
const headsAt = 34
const sources = { roof, faceLeft, faceRight, person, operator, ring, eve, atlas, ada }
type Layer = keyof typeof sources
export type Machine = 'eve' | 'atlas' | 'ada'
export const machines: Machine[] = ['eve', 'atlas', 'ada']
export type Spot = { x: number; y: number; size: number }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export async function createStage(canvas: HTMLCanvasElement, signal: AbortSignal, unavailable: () => void) {
  const ready = await rooftop(canvas, signal, unavailable)
  if (!ready) return
  const gpu = ready
  const images: Partial<Record<Layer, Art>> = {}
  async function load(name: Layer) {
    const response = await fetch(sources[name], { signal })
    if (!response.ok) throw Error('Missing landing layer: ' + name)
    const bitmap = await createImageBitmap(await response.blob(), { premultiplyAlpha: 'premultiply' })
    try {
      if (!signal.aborted) images[name] = gpu.layer(bitmap)
    } finally {
      bitmap.close()
    }
  }
  await Promise.all((['roof', 'faceLeft', 'faceRight', 'person'] as const).map(load))
  if (signal.aborted) return
  // The first view is ready. Bring in the rest behind it, one at a time, so
  // image uploads never pile into a single frame.
  const later = (async () => {
    for (const name of ['operator', 'ring', 'eve', 'atlas', 'ada'] as const) await load(name)
  })()
  later.catch((error) => {
    if (signal.aborted) return
    console.warn('Part of the landing scene is unavailable.', error)
    unavailable()
  })

  let width = 0,
    height = 0,
    ratio = Math.min(1.75, devicePixelRatio)
  let time = 0,
    slow = 0,
    frames = 0
  let strikeAt = -10,
    strikeX = 0,
    strikeSeed = 1,
    nextStrike = 2.4
  let swapped = false
  const light = { x: 0, y: 0, power: 0 }
  const look = { x: 0, y: 0 }
  const votes = { eve: 0, atlas: 0, ada: 0 }
  const shocks = { eve: -10, atlas: -10, ada: -10 }
  const spots: Record<Machine, Spot> = {
    eve: { x: 0, y: 0, size: 0 },
    atlas: { x: 0, y: 0, size: 0 },
    ada: { x: 0, y: 0, size: 0 }
  }

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const scale = Math.min(ratio, gpu.limit / Math.max(1, width, height))
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
  }

  function strike(x: number) {
    // Each strike pulses twice. The gap keeps red flashes under three a second.
    if (time - strikeAt < 1.6) return
    strikeAt = time
    strikeX = x
    strikeSeed = Math.random() * 90 + 1
    nextStrike = time + 7 + Math.random() * 7
  }

  function draw(delta: number, view: {
    progress: number
    rush: number
    pointer: { x: number; y: number; active: boolean }
    votes: Record<Machine, boolean>
  }) {
    if (!width || !height || signal.aborted) return
    time += delta
    // Step the resolution down only after a sustained shortfall. It never
    // hunts back up, so the picture doesn't pulse between two sizes.
    if (delta > 0.0225) slow++
    if (++frames >= 90) {
      if (slow > 50 && ratio > 0.8) {
        ratio = Math.max(0.8, ratio * 0.8)
        resize()
      }
      slow = frames = 0
    }
    const { progress, rush, pointer } = view
    const ease = 1 - Math.exp(-delta * 4.5)
    look.x += ((pointer.active ? pointer.x : 0.35 * Math.sin(time * 0.31)) - look.x) * ease
    look.y += ((pointer.active ? pointer.y : 0.25 * Math.sin(time * 0.23)) - look.y) * ease
    light.x += (pointer.x - light.x) * ease * 1.8
    light.y += (pointer.y - light.y) * ease * 1.8
    light.power += ((pointer.active ? 1 : 0) - light.power) * ease

    // How many screen pixels one art pixel covers. Matches the still image.
    const cover = Math.max(width / art.width, height / art.height)
    const zoom = art.focal * cover * (1 + rush * rush * 1.7)
    const aspect = width / height
    const narrow = smooth(1.45, 0.62, aspect)
    const travel = clamp(progress / 0.46)
    const onRoof = progress < 0.46
    const gap = operatorAt * Math.pow(1 - travel, 1.3) + 0.07
    const deep = clamp((progress - 0.46) / 0.54)
    const camera = onRoof
      ? [look.x * 0.09 * (1 - travel), mix(0, 1.34, smooth(0.12, 0.85, travel)) + look.y * 0.04 * (1 - travel), operatorAt - gap]
      : [look.x * 0.5 * smooth(0.1, 0.6, deep), look.y * 0.26, 10 + 18 * smooth(0, 1, deep)]
    const horizonStart = 0.8 * (height - art.height * cover) + art.horizon * cover
    const horizon = onRoof ? mix(horizonStart, height * 0.5, smooth(0.1, 0.8, travel)) : height * 0.5
    const lens = [(2 * zoom) / width, (2 * zoom) / height, 1 - (2 * horizon) / height]
    const black = onRoof ? smooth(0.1, 0.42, gap) : smooth(0, 0.07, deep)
    const fade = black * (1 - smooth(0.35, 1, rush))
    if (!onRoof) swapped = true
    else if (gap < 2.4 !== swapped) {
      // Lightning hides the change from the distant figure to the close one.
      swapped = gap < 2.4
      strike(0.12)
    }
    if (onRoof && time > nextStrike) strike((Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.2))
    const age = time - strikeAt
    const flash = age < 0 ? 0 : Math.min(1, age * 40) * Math.exp(-age * 6) + 0.45 * Math.exp(-(((age - 0.24) / 0.05) ** 2))
    const shared = { camera, lens, time, fade, flash }

    const frame = gpu.frame()
    if (!frame) return
    const roof = images.roof!
    const sprite = (name: Layer, z: number, box: number[], extra: Values = {}) => {
      const image = images[name]
      if (z - camera[2] < 0.04 || !image) return
      frame.paint('cutout', image, {
        ...shared, box, z, alpha: 1, turn: 0, eye: [0, 0, 0], vote: 0, shock: 0, machine: 0, gain: 1, flip: 0, soft: [0, 0], tint: [1, 1, 1],
        torch: [light.x, light.y, 0], aspect, ...extra
      })
    }

    if (onRoof) {
      const far = (60 / art.focal) * 1.006
      frame.paint('sky', roof, {
        ...shared, z: 60, bolt: [strikeX, strikeSeed, age],
        box: [-art.x * far, (art.horizon - art.height) * far, (art.width - art.x) * far, art.horizon * far]
      })
      frame.paint('ground', roof, { ...shared, z: 0, box: [-60, 0.8, 60, 34], focal: art.focal })

      const person = operatorAt / art.focal
      const close = smooth(2.6, 2.2, gap)
      if (close < 1 || !images.operator)
        sprite('person', operatorAt, [(784 - art.x) * person, (art.horizon - 836) * person, (888 - art.x) * person, (art.horizon - 596) * person])
      if (close > 0)
        sprite('operator', operatorAt - 0.001, [-0.335, 0.4, 0.335, 1.482], { alpha: close, gain: 0.72, tint: [1, 0.66, 0.66], soft: [0, 0.2] })

      // On a narrow screen bring both faces into frame, as in the portrait art.
      const half = width / 2 / cover
      const size = mix(1.045, 0.53, narrow) // A little overscan covers the parallax.
      const nose = mix(1, (half * 0.27) / 390, narrow)
      const lift = mix(0, 28, narrow)
      const face = facesAt / art.focal
      for (const [name, left, tip, tipX, eyeAt] of [
        ['faceLeft', 0, 447, -389, [331, 222]],
        ['faceRight', 1236, 1249, 413, [1378, 218]]
      ] as const) {
        const image = images[name]!
        const at = (px: number) => (tipX * nose + (px - tip) * size) * face
        const up = (py: number) => (art.horizon - lift - (py - 650) * size - 650) * face
        const bob = Math.sin(time * 0.55 + left) * 0.012
        sprite(name, facesAt, [at(left), up(650) + bob, at(left + image.width), up(0) + bob], {
          alpha: smooth(0.15, 1, facesAt - camera[2]),
          eye: [(eyeAt[0] - left) / image.width, eyeAt[1] / image.height, 1 + 0.35 * Math.sin(time * 1.9 + left)],
          turn: look.x * 0.4,
          soft: [0.34 * narrow, 0],
          torch: [light.x, light.y, light.power * 0.7]
        })
      }
      frame.paint('speck', roof, { ...shared, kind: 0, aspect, torch: [light.x, light.y, light.power], pixel: 1 / height }, Math.round(mix(850, 480, narrow)))
    } else {
      // The three wait in depth behind the ring. Lay them out for the end of
      // the move, then project the same positions back through the opening.
      const place: Record<Machine, number[]> = {
        eve: [mix(-0.285, -0.235, narrow), mix(0.02, -0.02, narrow), mix(0.66, 0.33, narrow), 0],
        atlas: [mix(0.012, 0.05, narrow), mix(0.13, 0.25, narrow), mix(0.47, 0.32, narrow), 2.6],
        ada: [mix(0.285, 0.225, narrow), mix(0.02, -0.055, narrow), mix(0.66, 0.35, narrow), 0.3]
      }
      const base = art.focal * cover
      const wide = (width / base) * 14, high = (height / base) * 14
      frame.paint('haze', roof, { ...shared, z: 40, box: [-wide, -high, wide, high] })
      for (const name of ['atlas', 'eve', 'ada'] as const) {
        const image = images[name]
        const [sx, sy, tall, back] = place[name]
        const z = headsAt + back
        const scale = (z - 28) / base
        const h = tall * height * scale
        const w = image ? (h * image.width) / image.height : h
        // Faces sit off-center in their pictures, balanced by loose fragments.
        const x = sx * width * scale
        const y = sy * height * scale + Math.sin(time * 0.7 + back + sx * 9) * 0.035
        const shift = name === 'eve' ? -0.2 : name === 'atlas' ? 0.17 : 0.04
        votes[name] += ((view.votes[name] ? 1 : 0) - votes[name]) * (1 - Math.exp(-delta * 5))
        const beat = time - shocks[name]
        const cx = x + shift * w
        sprite(name, z, [cx - w / 2, y - h / 2, cx + w / 2, y + h / 2], {
          flip: name === 'eve' ? 1 : 0,
          machine: 1,
          turn: look.x - sx,
          soft: [0, 0.22],
          vote: votes[name],
          shock: beat < 0.55 ? 1 - beat / 0.55 : 0,
          gain: mix(0.8, 1.12, smooth(20, 7, z - camera[2])),
          torch: [light.x, light.y, light.power]
        })
        const reach = zoom / (z - camera[2])
        spots[name].x = width / 2 + (x - camera[0]) * reach
        spots[name].y = height / 2 - (y - camera[1]) * reach
        spots[name].size = h * reach
      }
      if (ringAt - camera[2] > 0.05 && images.ring) {
        // Fit the opening to the shorter side, then let its edges fall to black.
        const radius = 0.4 * Math.min(height, width * 1.12)
        const unit = (radius / 360) * (10 / base)
        frame.paint('portal', images.ring, {
          ...shared, z: ringAt, hole: [836, 418, 360],
          box: [-836 * unit, (418 - 941) * unit, 836 * unit, 418 * unit]
        })
      }
      frame.paint('speck', roof, { ...shared, kind: 1, aspect, torch: [light.x, light.y, light.power], pixel: 1 / height }, Math.round(mix(240, 130, narrow)))
    }
    frame.finish()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    draw(...args: Parameters<typeof draw>) {
      try { draw(...args) }
      catch (error) {
        if (import.meta.env.DEV) console.warn(error)
        queueMicrotask(unavailable)
      }
    },
    strike,
    spots,
    shock: (name: Machine) => { shocks[name] = time },
    dispose() {
      observer.disconnect()
      gpu.dispose()
    }
  }
}
export type Stage = NonNullable<Awaited<ReturnType<typeof createStage>>>
