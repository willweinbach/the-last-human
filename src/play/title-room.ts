type Connection = {saveData?: boolean; effectiveType?: string}

export function titleMotion(reduced: boolean, connection?: Connection) {
  const rate = connection?.effectiveType
  return !reduced && !connection?.saveData && rate !== 'slow-2g' && rate !== '2g' && rate !== '3g'
}

/** The still and silent loop share the first Blender frame. Keep the
 * still underneath until playback succeeds, including on orientation changes. */
export class TitleRoom {
  private poster: HTMLElement
  private wide: string
  private tall: string
  private vertical: MediaQueryList
  private motion = matchMedia('(prefers-reduced-motion: reduce)')
  private connection = (navigator as Navigator & {connection?: Connection}).connection
  private video?: HTMLVideoElement
  private source?: string
  private blocked?: string
  private request = 0
  private startAt = 0

  constructor(poster: HTMLElement, wide: string, tall: string) {
    this.poster = poster
    this.wide = wide
    this.tall = tall
    this.vertical = matchMedia(poster.querySelector('source')!.media)
    // Animation frames are suspended in a background tab.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause()
    })
    window.addEventListener('pagehide', () => this.stop())
  }

  frame(now: number, paused: boolean, reduced: boolean) {
    const url = this.vertical.matches ? this.tall : this.wide
    if (this.source && this.source !== url) this.stop()
    if (!titleMotion(reduced || this.motion.matches, this.connection)) {
      if (this.source) this.stop()
      return
    }
    if (paused || document.hidden) {
      this.pause()
      return
    }
    if (url === this.blocked) return
    if (!this.video) {
      // Prioritize the static menu. An immediate Begin never requests a loop.
      if (!this.startAt) this.startAt = now + 420
      if (now < this.startAt || !this.poster.querySelector('img')!.complete) return
      this.source = url
      const v = Object.assign(document.createElement('video'), {
        muted: true, defaultMuted: true, loop: true,
        playsInline: true, disablePictureInPicture: true, preload: 'none'
      })
      v.onplaying = () => v.classList.add('running')
      v.onerror = () => this.fallback(v)
      v.src = url
      this.video = v
      this.poster.append(v)
    }
    const v = this.video
    if (!v.paused) return
    const id = ++this.request
    void v.play().catch(() => {
      if (id === this.request) this.fallback(v)
    })
  }

  private fallback(v: HTMLVideoElement) {
    if (this.video !== v) return
    this.blocked = this.source
    this.stop()
  }
  private pause() {
    if (this.video && !this.video.paused) {
      ++this.request
      this.video.pause()
    }
  }
  stop() {
    ++this.request
    this.startAt = 0
    this.source = undefined
    const v = this.video
    if (!v) return
    this.video = undefined
    v.onplaying = v.onerror = null
    v.pause()
    v.removeAttribute('src')
    v.load()
    v.remove()
  }
}
