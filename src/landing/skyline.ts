// Each crop has a different skyline. Coordinates are fractions of the art,
// not of the screen, so the skyline, lights and water move as one plane.
type Point = readonly [number, number]
type Plate = {
  floor: number
  towers: [Point, Point]
  clouds: [Point, Point]
}
const wide: Plate = {
  floor: 0.875,
  towers: [
    [0.274, 0.631],
    [0.743, 0.631]
  ],
  clouds: [
    [0.347, 0.44],
    [0.672, 0.398]
  ]
}
const square: Plate = {
  floor: 0.887,
  towers: [
    [0.261, 0.729],
    [0.754, 0.73]
  ],
  clouds: [
    [0.368, 0.508],
    [0.641, 0.491]
  ]
}
const tall: Plate = {
  floor: 0.872,
  towers: [
    [0.361, 0.765],
    [0.689, 0.773]
  ],
  clouds: [
    [0.485, 0.556],
    [0.526, 0.575]
  ]
}
const random = (a: number, b: number) => a + Math.random() * (b - a)

// Repeatedly displace midpoints along the local normal. Each fork follows
// the same channel for its entire lifetime, including the return stroke.
function channel(a: Point, b: Point, steps: number) {
  let points = [a, b]
  for (let i = 0; i < steps; i++) {
    const next = [a]
    for (let j = 1; j < points.length; j++) {
      const [x, y] = points[j - 1]
      const end = points[j]
      const dx = end[0] - x,
        dy = end[1] - y
      const jitter = random(-0.22, 0.22),
        along = random(0.32, 0.68)
      next.push([x + dx * along - dy * jitter, y + dy * along + dx * jitter], end)
    }
    points = next
  }
  return points
}

function bolt(start: Point, target: Point) {
  const main = new Path2D(),
    forks = new Path2D()
  const points = channel(start, target, 7)
  const add = (path: Path2D, vertices: Point[]) => {
    path.moveTo(...vertices[0])
    for (const pt of vertices) path.lineTo(...pt)
  }
  add(main, points)
  const size = target[1] - start[1]
  for (let i = 0; i < 11; i++) {
    const p = points[Math.floor(random(14, 108))]
    const length = Math.min(size * random(0.06, 0.4), (target[1] - p[1]) * 0.75)
    const side = Math.random() < 0.5 ? -1 : 1
    const branch = channel(p, [p[0] + side * length * random(0.34, 1.1), p[1] + length], 5)
    add(forks, branch)
    const mid = branch[16]
    add(forks, channel(mid, [mid[0] - side * length * 0.16, mid[1] + length * 0.42], 3))
  }
  return { start, target, main, forks }
}

export function createSkyline(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const pen = canvas.getContext('2d')
  if (!pen) return { draw: () => 0, clear() {}, trigger(_time: number, _side: number) {} }
  let width = 0,
    height = 0,
    floor = 0
  let plate = wide
  let active: ReturnType<typeof bolt> | undefined
  let next = 2.65,
    last = -10,
    side = 1
  const ripples = Array.from({ length: 70 }, () => ({
    x: random(0.16, 0.84),
    z: Math.random(),
    age: Math.random(),
    life: random(0.44, 1.15)
  }))
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const dpr = Math.min(1.5, devicePixelRatio, 2048 / Math.max(1, width))
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    pen!.setTransform(dpr, 0, 0, dpr, 0, 0)
    const aspect = image.naturalWidth / image.naturalHeight
    plate = aspect < 0.8 ? tall : aspect < 1.25 ? square : wide
    floor = ((plate.floor - 0.34) * height) / 0.66
    active = undefined
  }
  new ResizeObserver(resize).observe(canvas)
  image.addEventListener('load', resize)
  resize()

  function trigger(time: number, which: number) {
    if (time - last < 3 || !image.naturalWidth || !height) return
    last = time
    next = time + random(10.1, 16.2)
    side = 1 - which
    const project = ([x, y]: Point): Point => [x * width, ((y - 0.34) * height) / 0.66]
    const cloud = project(plate.clouds[which])
    const start: Point = [cloud[0] + width * random(-0.018, 0.018), cloud[1]]
    active = bolt(start, project(plate.towers[which]))
  }

  function draw(time: number, delta: number) {
    const ctx = pen!
    if (time >= next) trigger(time, side)
    const top = active ? 0 : Math.floor(floor) - 2
    ctx.clearRect(0, top, width, height - top)
    let light = 0
    if (active) {
      const age = time - last
      const { start, target, main, forks } = active
      const length = target[1] - start[1]
      // A dim cloud build-up, one branching strike and a softer echo.
      const hit = Math.max(0, age - 0.24)
      const flash =
        Math.min(1, 45 * hit) * Math.exp(-hit * 5.8) + 0.3 * Math.exp(-(((age - 0.48) / 0.061) ** 2))
      light = Math.min(1, flash + 0.26 * Math.exp(-(((age - 0.23) / 0.14) ** 2)))
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      const glow = (p: Point, radius: number, power: number) => {
        const [x, y] = p
        const colour = ctx.createRadialGradient(x, y, 0, x, y, radius)
        colour.addColorStop(0, '#ffb8a5')
        colour.addColorStop(0.27, '#ff524985')
        colour.addColorStop(1, '#ff122500')
        ctx.globalAlpha = power
        ctx.fillStyle = colour
        ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
      }
      glow(start, length * 1.34, light * 0.53)
      glow(target, length * 0.68, flash * 0.51)
      if (flash > 0.015) {
        const core = ctx.createLinearGradient(...start, ...target)
        core.addColorStop(0, '#fff2df00')
        core.addColorStop(0.32, '#ffded4e0')
        core.addColorStop(1, '#fff9ed')
        ctx.lineCap = ctx.lineJoin = 'round'
        ctx.strokeStyle = core
        ctx.globalAlpha = flash * 0.37
        ctx.lineWidth = 0.72
        ctx.stroke(forks)
        for (const scale of [9, 3, 1]) {
          ctx.lineWidth = scale * Math.min(1.65, 0.64 + length / 480)
          ctx.globalAlpha = flash / scale ** 1.22
          ctx.stroke(main)
        }
        glow(target, 18, flash * 0.63)
      }
      ctx.restore()
      if (age > 1.35) active = undefined
    }
    // Small oblique impacts catch a little of the tower light on the wet
    // roof. The rings grow fast initially and lose energy as they expand.
    const count = Math.min(ripples.length, Math.round(width / 22))
    ctx.lineWidth = 0.8
    ctx.strokeStyle = '#ffd0c4'
    for (let i = 0; i < count; i++) {
      const r = ripples[i]
      r.age += delta / r.life
      if (r.age >= 1) {
        r.age = 0
        r.z = Math.random()
        r.x = random(0.16, 0.84)
      }
      const x = width * r.x
      const y = floor + (height - floor) * (0.03 + r.z * 0.66)
      const radius = (1 + Math.sqrt(r.age) * 17) * (0.55 + r.z)
      ctx.globalAlpha = (0.21 + light * 0.38) * (1 - r.age) ** 2
      ctx.beginPath()
      ctx.ellipse(x, y, radius, radius * (0.06 + 0.045 * r.z), 0, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    return light
  }
  return { draw, trigger, clear: () => pen.clearRect(0, 0, width, height) }
}
