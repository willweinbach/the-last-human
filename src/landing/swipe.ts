// A horizontal gesture must not keep a reader from scrolling, pinching
// or opening a clip with a normal click. Only capture a committed drag.
export function swipe(container: HTMLElement, track: HTMLElement, step: (direction: number) => void) {
  let start: PointerEvent | undefined
  let dragging = false
  let suppressClick = false

  function clear() {
    if (dragging) {
      track.style.removeProperty('--pull')
      track.classList.remove('dragging')
    }
    start = undefined
    dragging = false
  }
  container.addEventListener('pointerdown', (event) => {
    clear()
    suppressClick = false
    if (!event.isPrimary || event.button !== 0) return
    const target = event.target as Element
    if (event.pointerType === 'mouse' && !track.contains(target) && !target.closest('.profile')) return
    start = event
  })
  container.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.pointerId) return
    const dx = event.clientX - start.clientX
    const dy = event.clientY - start.clientY
    if (!dragging) {
      if (Math.hypot(dx, dy) < 8) return
      if (Math.abs(dx) < 1.45 * Math.abs(dy)) return clear()
      container.setPointerCapture(event.pointerId)
      dragging = suppressClick = true
      track.classList.add('dragging')
    }
    // Dampen long pulls so the track never runs out of side previews.
    const limit = Math.min(230, innerWidth * 0.3)
    track.style.setProperty('--pull', limit * Math.tanh(dx / limit) + 'px')
  })
  container.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.pointerId) return
    const dx = event.clientX - start.clientX
    const elapsed = event.timeStamp - start.timeStamp
    const threshold = elapsed < 230 ? 28 : Math.min(66, innerWidth * 0.12)
    const advance = dragging && Math.abs(dx) >= threshold
    clear()
    if (advance) step(dx > 0 ? -1 : 1)
  })
  container.addEventListener('pointercancel', clear)
  container.addEventListener('lostpointercapture', (event) => {
    if (event.target === container) clear()
  })
  container.addEventListener('pointerleave', () => {
    if (!dragging) clear()
  })
  container.addEventListener(
    'click',
    (event) => {
      if (!suppressClick || event.detail === 0) return
      event.preventDefault()
      event.stopPropagation()
      suppressClick = false
    },
    true
  )
}
