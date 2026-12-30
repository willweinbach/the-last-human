// The voice service can be offline. Wait for local sound and the chosen
// recording, but never leave a captioned shift behind a stalled decoder.
export async function openingAudio(tasks: (Promise<unknown> | undefined)[], limit = 2400) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      Promise.allSettled(tasks),
      new Promise<void>(resolve => { timer = setTimeout(resolve, limit) })
    ])
  } finally {
    clearTimeout(timer)
  }
}

type Picture = {w: number, h: number, lost: boolean, resize(): void, presented(): Promise<void>}

// A rotation can invalidate a submitted frame while the GPU is finishing
// it. Never uncover a cleared canvas or let an old device start a new shift.
export async function firstPicture(camera: Picture, current: () => boolean, draw: () => void,
  options: {nextFrame?: () => Promise<void>, warm?: boolean} = {}) {
  let warm = options.warm
  const nextFrame = options.nextFrame ?? (() => new Promise<void>(resolve => requestAnimationFrame(() => resolve())))
  const valid = () => current() && !camera.lost
  while (valid()) {
    const previousW = camera.w, previousH = camera.h
    camera.resize()
    if (!valid()) break
    const {w, h} = camera
    if (!warm || w !== previousW || h !== previousH) draw()
    warm = false
    if (!valid()) break
    await camera.presented()
    if (!valid()) break
    await nextFrame()
    if (!valid()) break
    camera.resize()
    if (valid() && camera.w === w && camera.h === h) return true
  }
  return false
}
