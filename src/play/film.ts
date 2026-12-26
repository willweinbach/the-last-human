import {displayTime} from '../../shared/story/core.ts'
import {$, text, show} from './view.ts'
import type {Preferences} from './preferences.ts'

/** The DCI master carries black mattes above and below the 1844-line
 * picture. Account for both the encoded matte and the player's own bars. */
export function filmMargin(width: number, height: number, videoWidth: number, videoHeight: number) {
  if (!videoWidth || !videoHeight) return 0
  const scale = Math.min(width / videoWidth, height / videoHeight)
  const active = videoWidth === 4096 && videoHeight === 2160 ? 1844 : videoHeight
  return Math.max(0, (height - active * scale) / 2)
}

/** Retain the file's own cue timing. Render text in a separate safe area so
 * the video never has to compete with the browser's default caption controls. */
export class Film {
  media = $<HTMLVideoElement>('#opening video')
  root = $('#opening')
  subtitles = $('#translation')
  button = $('[data-go="playback"]')
  cc = $('[data-go="cc"]')
  progress = $<HTMLProgressElement>('#position')
  time = $('#reel')
  enabled = true
  private revealUntil = 0
  private preference = true
  private assisted = false
  private extra?: boolean
  private source = this.media.querySelector('source')
  run = 0
  private active = false
  private finish: (failed: boolean) => void
  constructor(done: (failed: boolean) => void) {
    // A failed source, the media element and play() can report the same failure.
    this.finish = failed => {
      if (!this.active) return
      this.active = false
      done(failed)
    }
    this.media.addEventListener('ended', () => this.finish(false))
    this.media.addEventListener('error', () => this.finish(true))
    this.source?.addEventListener('error', () => this.finish(true))
    for (const event of ['pointermove', 'pointerdown', 'focusin'])
      this.root.addEventListener(event, () => this.reveal())
    this.media.addEventListener('timeupdate', () => {
      if (!this.media.paused && performance.now() > this.revealUntil) this.root.classList.add('idle')
      const length = this.media.duration
      if (Number.isFinite(length) && length > 0) {
        text(this.time, displayTime(length - this.media.currentTime))
        this.progress.value = this.media.currentTime / length
      }
    })
    this.media.addEventListener('pause', () => this.transport())
    this.media.addEventListener('play', () => this.transport())
    this.media.addEventListener('loadedmetadata', () => this.position())
    addEventListener('resize', () => this.position())
    const track = this.media.textTracks[0]
    if (track) {
      track.addEventListener('cuechange', () => this.caption())
      // Fetch alongside the film, never send the built-in track to the
      // native compositor while our accessible custom captions are active.
      this.media.querySelector('track')?.addEventListener('error', () => {
        this.cc.setAttribute('title', 'English subtitles are unavailable.')
        this.cc.setAttribute('aria-disabled', 'true')
      })
    }
  }
  position() {
    const {videoWidth, videoHeight} = this.media
    if (!videoWidth || !videoHeight) return
    const margin = filmMargin(this.root.clientWidth, this.root.clientHeight, videoWidth, videoHeight)
    this.root.style.setProperty('--bar', margin + 'px')
    this.caption()
  }
  get printed() {
    return this.source?.dataset.openCaptions === `${this.media.videoWidth}x${this.media.videoHeight}`
  }
  reveal() {
    this.revealUntil = performance.now() + 3000
    this.root.classList.remove('idle')
  }
  toggleTrack() {
    this.reveal()
    if (this.cc.getAttribute('aria-disabled') === 'true') return
    this.extra = !this.enabled
    this.caption()
  }
  caption() {
    // The original card cut already prints every spoken line. Keep the
    // timed transcript for assistive technology, small views and explicit CC.
    const compact = this.root.clientWidth < 860 || this.root.clientHeight < 460
    const printed = this.printed
    this.enabled = this.extra ?? (this.preference && (!printed || compact || this.assisted))
    this.cc.setAttribute('aria-pressed', String(this.enabled))
    this.cc.setAttribute('aria-label', printed ? 'Additional English subtitles' : 'English subtitles')
    const cues = this.media.textTracks[0]?.activeCues
    const copy = cues
      ? Array.from(cues)
          .map(cue => {
            const v = cue as VTTCue
            return typeof v.getCueAsHTML === 'function' ? v.getCueAsHTML().textContent : v.text
          })
          .join('\n')
          .trim()
      : ''
    text(this.subtitles, copy)
    const readerOnly = !this.enabled && printed && this.preference
    this.subtitles.classList.toggle('reader-only', readerOnly)
    show(this.subtitles, (this.enabled || readerOnly) && !!copy && !this.root.hidden)
  }
  transport() {
    this.reveal()
    text(this.button, this.media.paused ? 'Play' : 'Pause')
    this.root.classList.toggle('paused', this.media.paused)
  }
  configure(pref: Preferences) {
    this.media.muted = pref.muted
    this.media.volume = pref.master
    this.preference = pref.captions
    this.assisted = pref.contrast || pref.captionSize > 1
    this.caption()
  }
  play() {
    const run = ++this.run
    void this.media.play().catch(error => {
      if (run !== this.run || this.root.hidden || !this.active) return
      if (error?.name === 'NotSupportedError') this.finish(true)
      else this.transport()
    })
  }
  start() {
    this.active = true
    if (this.source && !this.source.isConnected) this.media.prepend(this.source)
    this.extra = undefined
    if (this.media.textTracks[0]) this.media.textTracks[0].mode = 'hidden'
    this.media.currentTime = 0
    this.transport()
    this.position()
    this.play()
  }
  pause() {
    this.run++
    this.media.pause()
  }
  stop() {
    this.active = false
    // Pause retains the decoder and may keep buffering the film alongside
    // texture streaming. Chromium may ignore preload="none" after play().
    this.pause()
    this.source?.remove()
    this.media.load()
    this.root.style.removeProperty('--bar')
    this.progress.value = 0
    text(this.time, '')
    text(this.subtitles, '')
    show(this.subtitles, false)
  }
  toggle() {
    if (this.media.paused) this.play()
    else this.pause()
  }
}
