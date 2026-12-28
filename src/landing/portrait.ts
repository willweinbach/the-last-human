// Keep the real portraits in the DOM. A short-lived canvas carries the
// outgoing channel as the new portrait is uncovered, one scan line at a time.
// Everything is relative to the portrait's height, including the fragments.
const span = 1.4
const grid = 156
const random = (a: number, b: number) => a + Math.random() * (b - a)

function fragments(image: HTMLImageElement, x: number, width: number) {
  const sample = document.createElement('canvas')
  sample.width = Math.round(grid * span)
  sample.height = grid
  const ctx = sample.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  ctx.drawImage(image, x * grid, 0, width * grid, grid)
  let data: Uint8ClampedArray
  try {
    data = ctx.getImageData(0, 0, sample.width, grid).data
  } catch {
    // Canvas readback may be disabled by privacy controls. In that
    // case the CSS channel transition still shows the new portrait.
    return []
  }
  const points = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128 || Math.random() > 0.24) continue
    const px = i / 4
    const hot = data[i] + data[i + 1] + data[i + 2] > 265
    points.push({
      x: (px % sample.width) / grid,
      y: Math.floor(px / sample.width) / grid,
      vx: random(-0.17, 0.23),
      vy: random(-0.09, 0.055),
      vz: random(-0.45, 0.38),
      life: random(0.14, 0.46),
      size: random(0.001, hot ? 0.007 : 0.003),
      colour: hot ? '#fff2ea' : Math.random() < 0.84 ? '#ff2345' : '#9de8f4'
    })
  }
  return points
}

export function portraitScan(holder: HTMLElement) {
  const layer = document.createElement('canvas')
  let current: HTMLImageElement | undefined
  let frame = 0

  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    if (current) current.style.removeProperty('clip-path')
    current = undefined
    layer.remove()
    layer.width = layer.height = 0
  }

  function begin(from: HTMLImageElement, to: HTMLImageElement, direction: number) {
    const ctx = layer.getContext('2d')
    const box = holder.getBoundingClientRect()
    const bounds = from.getBoundingClientRect()
    holder.classList.add('fallback')
    if (!ctx || !from.naturalWidth || !box.height || !bounds.width) return
    const px = Math.min(960, Math.round(box.height * devicePixelRatio))
    const left = span / 2 + (bounds.left - box.left) / box.height
    const width = bounds.width / box.height
    const points = fragments(from, left, width)
    if (!points.length) return
    holder.classList.remove('fallback')
    layer.width = Math.round(px * span)
    layer.height = px
    ctx.scale(px, px)
    holder.append(layer)
    current = to
    const start = performance.now()
    function render(now: number) {
      const t = Math.max(0, (now - start) / 495)
      if (t >= 1.42) {
        stop()
        return
      }
      const pen = ctx!
      const y = Math.min(1, t)
      to.style.clipPath = y < 1 ? 'inset(0 0 ' + (100 - 100 * y) + '% 0)' : 'none'
      pen.clearRect(0, 0, span, 1)
      if (y < 1) {
        pen.save()
        pen.beginPath()
        pen.rect(0, y, span, 1 - y)
        pen.clip()
        pen.globalAlpha = 1 - Math.min(0.65, y * 1.1)
        pen.drawImage(from, left, 0, width, 1)
        // The phosphor trail and fine scan lines stay inside the silhouette.
        pen.globalCompositeOperation = 'source-atop'
        pen.globalAlpha = 1
        const glow = pen.createLinearGradient(0, y, 0, y + 0.12)
        glow.addColorStop(0, '#fff9f3')
        glow.addColorStop(0.05, '#ff143e')
        glow.addColorStop(0.24, '#ff153ea0')
        glow.addColorStop(1, '#ff002400')
        pen.fillStyle = glow
        pen.fillRect(0, y, span, 0.12)
        pen.fillStyle = '#0a060960'
        for (let j = y; j < 1; j += 3 / px) pen.fillRect(0, j, span, 1 / px)
        pen.restore()
      }
      // Project the lit fragments away from the glass. Larger, nearer
      // particles cover more distance before the radio afterglow fades.
      for (const p of points) {
        const age = (t - p.y) / p.life
        if (age < 0 || age > 1) continue
        const travel = age * (2 - age)
        const depth = 1 / (1 - p.vz * travel)
        const u = span / 2 + (p.x - span / 2 + direction * p.vx * travel) * depth
        const v = p.y + (p.vy * travel + 0.025 * age * age) * depth
        const size = p.size * depth
        pen.globalAlpha = (1 - age) ** 1.6
        pen.fillStyle = p.colour
        pen.fillRect(u, v, size * (1 + 4 * age), Math.max(1 / px, size * 0.7))
      }
      pen.globalAlpha = 1
      frame = requestAnimationFrame(render)
    }
    render(start)
  }
  return { begin, stop }
}
