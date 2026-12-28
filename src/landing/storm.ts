import { createSkyline } from './skyline'

// The drops travel in three dimensions. Project their short trails onto
// the glass, with faster, longer streaks in the foreground. Keep all
// motion local to the hero and leave a complete image without canvas.
export function createStorm(canvas: HTMLCanvasElement, horizon: HTMLCanvasElement, image: HTMLImageElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return { run() {}, wind() {}, strike(_side: number) {} }
  const skyline = createSkyline(horizon, image)
  let frame = 0
  let width = 0,
    height = 0,
    time = 0,
    last = 0
  let gust = 0,
    target = 0
  let cursorX = -500,
    cursorY = -500,
    pressure = 0
  const random = (a: number, b: number) => a + Math.random() * (b - a)
  const drops = Array.from({ length: 1600 }, () => ({
    x: random(-0.8, 0.8),
    y: random(-0.6, 0.6),
    z: random(0.45, 2.4),
    drift: 0
  }))
  const layers = Array.from({ length: 9 }, (_, i) => ({
    depth: 0.51 + i * 0.22,
    lines: new Path2D()
  }))
  const sparks = Array.from({ length: 86 }, () => ({
    x: Math.random(),
    y: Math.random(),
    depth: random(0.4, 1.45),
    age: Math.random(),
    duration: random(3.5, 8.5),
    offset: random(0, 16)
  }))
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const dpr = Math.min(1.5, devicePixelRatio, 2304 / width)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function render(now: number) {
    frame = requestAnimationFrame(render)
    const delta = Math.min((now - last) / 1000, 0.06)
    if (delta < 1 / 65) return
    last = now
    time += delta
    const pen = ctx!
    pen.clearRect(0, 0, width, height)
    const flash = skyline.draw(time, delta)
    gust += (target - gust) * (1 - Math.exp(-4 * delta))
    const speed = Math.max(565, height * 0.85)
    const wind = -0.24 + 0.045 * Math.sin(time) + 0.024 * Math.cos(time * 4) + gust * 0.058
    const radius = Math.min(156, 0.135 * width)
    const decay = Math.exp(-7 * delta)
    pressure *= Math.exp(-3.8 * delta)
    const count = Math.min(drops.length, 180 + width * height * 0.00075)
    pen.strokeStyle = '#fff3f2'
    for (const layer of layers) layer.lines = new Path2D()
    for (let i = 0; i < count; i++) {
      const d = drops[i]
      const step = (delta * speed) / d.z
      // A moving pointer parts the nearest rain. Let each drop carry
      // that momentum beyond the cursor before rejoining the downpour.
      d.drift *= decay
      if (pressure > 0.01 && d.z < 1.65) {
        const dx = ((d.x + 0.5) * width - cursorX) / radius
        const dy = ((d.y + 0.5) * height - cursorY) / radius
        const inside = 1 - dx * dx - dy * dy
        if (inside > 0) d.drift += pressure * inside * dx * delta * 25
      }
      const slope = wind + d.drift
      d.x += (slope * step) / width
      d.y += step / height
      if (d.y > 0.57) {
        d.y = -0.58
        d.x = random(-0.45, 0.85)
        d.z = random(0.45, 2.4)
        d.drift = 0
      }
      const x = (d.x + 0.5) * width,
        y = (d.y + 0.5) * height
      if (x < 0 || x > width || y < 0 || y > height) continue
      const length = 12 / d.z
      const path = layers[Math.floor((d.z - 0.45) / 0.22)].lines
      path.moveTo(x, y)
      path.lineTo(x + slope * length, y + length)
    }
    // One stroke per depth band keeps the bright foreground rain distinct
    // without sending one draw command per drop to the GPU.
    for (const layer of layers) {
      pen.globalAlpha = (0.115 + flash * 0.095) / layer.depth
      pen.lineWidth = Math.min(1.35, 0.77 / layer.depth)
      pen.stroke(layer.lines)
    }
    // Warm flecks from the skyline travel against the rain.
    pen.globalCompositeOperation = 'lighter'
    const flecks = Math.min(sparks.length, 16 + width / 23)
    for (let i = 0; i < flecks; i++) {
      const s = sparks[i]
      s.age += delta / s.duration
      if (s.age >= 1) {
        s.x = Math.random()
        s.y = 0.65 + Math.random() * 0.33
        s.age = 0
      }
      const wobble = Math.sin(s.offset + time * 1.7)
      const x = width * s.x + s.age * wind * 240 + wobble * 12
      const y = height * s.y - s.age * 350 * s.depth
      const power = Math.sin(s.age * Math.PI) * (0.57 + 0.27 * Math.sin(time * 3 + s.offset))
      const r = s.depth * 1.15
      pen.globalAlpha = power * 0.14
      pen.fillStyle = '#ff042b'
      pen.beginPath()
      pen.arc(x, y, r * 3.3, 0, Math.PI * 2)
      pen.fill()
      pen.globalAlpha = power
      pen.fillStyle = '#ff6144'
      pen.fillRect(x, y, r, 2 * r)
    }
    pen.globalAlpha = 1
    pen.globalCompositeOperation = 'source-over'
  }
  return {
    strike(side: number) {
      if (frame) skyline.trigger(time, side)
    },
    wind(x: number, y?: number) {
      target = x
      if (y === undefined) {
        cursorX = cursorY = -500
        pressure = 0
        return
      }
      const px = (x + 1) * 0.5 * width,
        py = (y + 1) * 0.5 * height
      if (cursorX >= 0) pressure = Math.min(1, pressure + Math.hypot(px - cursorX, py - cursorY) / 135)
      cursorX = px
      cursorY = py
    },
    run(active: boolean) {
      if (active && !frame) {
        last = performance.now()
        frame = requestAnimationFrame(render)
      } else if (!active && frame) {
        cancelAnimationFrame(frame)
        frame = 0
        ctx.clearRect(0, 0, width, height)
        skyline.clear()
      }
    }
  }
}
