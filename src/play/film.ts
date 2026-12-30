import {displayTime} from '../../shared/story/core.ts'
import {$, text, show} from './view.ts'
import type {Preferences} from './preferences.ts'
import type {Outcome} from '../../shared/story/protocol.ts'

export type FilmName = 'first-call' | 'daybreak' | 'blackout'

// Both ways to keep the lights on lead to the same city five years later.
// The report preserves who survived and what the operator promised.
export function endingFilm(outcome: Outcome): FilmName {
  return outcome === 'released' ? 'blackout' : 'daybreak'
}

/** Preserve the active 20:9 picture. The mattes inside each file and the
 * player's own bars both contribute to the space available for captions. */
export function filmMargin(width: number, height: number, videoWidth: number, videoHeight: number) {
  if (!videoWidth || !videoHeight) return 0
  const scale = Math.min(width / videoWidth, height / videoHeight)
  const active =
    videoWidth === 4096 && videoHeight === 2160 ? 1844 :
    videoWidth === 2560 && videoHeight === 1350 ? 1152 :
    videoWidth === 1920 && videoHeight === 1012 ? 864 :
    videoWidth === 1280 && videoHeight === 676 ? 576 : videoHeight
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
  private track = this.media.querySelector('track')
  private opening = {source: this.source, track: this.track}
  private edition: FilmName = 'first-call'
  private missingTrack = false
  private heldForTrack?: number
  private waitTimer?: ReturnType<typeof setTimeout>
  private waiting = false
  private help?: HTMLElement
  run = 0
  private active = false
  private requested = false
  private pastOpening = false
  private hd?: 'queued' | 'started'
  private finish: (failed: boolean) => void
  constructor(done: (failed: boolean) => void) {
    // A failed source, the media element and play() can report the same failure.
    this.finish = failed => {
      if (!this.active) return
      this.active = false
      done(failed)
    }
    this.media.addEventListener('ended', () => this.finish(false))
    this.media.addEventListener('error', () => this.unavailable('media'))
    this.observeSource()
    for (const event of ['pointermove', 'pointerdown', 'focusin'])
      this.root.addEventListener(event, () => this.reveal())
    this.media.addEventListener('timeupdate', () => {
      if (!this.active) return
      if (this.media.currentTime >= 1) this.pastOpening = true
      if (!this.waiting && !this.media.paused && performance.now() > this.revealUntil)
        this.root.classList.add('idle')
      this.updateProgress()
    })
    this.media.addEventListener('pause', () => this.transport())
    this.media.addEventListener('play', () => this.transport())
    this.media.addEventListener('waiting', () => {
      if (!this.active || this.waitTimer || this.waiting) return
      // Ordinary startup and short seeks should never flash a loading card.
      this.waitTimer = setTimeout(() => {
        this.waitTimer = undefined
        if (!this.active || this.media.paused) return
        this.waiting = true
        this.reveal()
        this.showHelp()
      }, 1500)
    })
    // On an HD retry Chromium can decode past the opening line while
    // waiting for the VTT, before it fires 'playing'. Hold the first frame
    // once. Also check on play for a frame loaded before Begin Shift.
    const holdForTrack = () => {
      if (this.active && !this.media.paused && this.enabled && !this.pastOpening &&
          this.heldForTrack === undefined && this.track && this.track.readyState === this.track.LOADING) {
        this.pause()
        this.heldForTrack = this.run
        this.showHelp()
      }
    }
    this.media.addEventListener('loadeddata', holdForTrack)
    this.media.addEventListener('playing', () => {
      this.clearWait()
      holdForTrack()
    })
    this.media.addEventListener('loadedmetadata', () => this.position())
    addEventListener('resize', () => this.position())
    this.observeTrack()
  }
  private observeSource() {
    const source = this.source
    source?.addEventListener('error', () => {
      if (source === this.source) this.unavailable('source')
    })
  }
  // Ending sources live in inert templates. Nothing is fetched for an
  // outcome until the player reaches it. A fresh track resets failed VTT
  // loads and keeps a late event from the previous reel out of this one.
  private select(edition: FilmName) {
    if (this.edition === edition) return true
    const template = document.querySelector<HTMLTemplateElement>('#film-' + edition)?.content
    const source = edition === 'first-call' ? this.opening.source : template?.querySelector('source')
    const track = edition === 'first-call' ? this.opening.track : template?.querySelector('track')
    if (!source || !track) return false
    this.source?.remove()
    this.track?.remove()
    this.source = source.cloneNode() as HTMLSourceElement
    this.track = track.cloneNode() as HTMLTrackElement
    this.edition = edition
    this.root.setAttribute('aria-label', edition === 'first-call' ? 'Opening film' : 'Ending film')
    this.missingTrack = false
    this.observeSource()
    this.media.append(this.source, this.track)
    this.observeTrack()
    this.media.load()
    return true
  }
  private observeTrack() {
    const track = this.track
    this.media.textTracks[0]?.addEventListener('cuechange', () => this.caption())
    const checkTrack = (event: Event) => {
      if (track !== this.track) return
      // A valid WebVTT header with no cues can still produce a load event.
      this.missingTrack = event.type === 'error' || !this.media.textTracks[0]?.cues?.length
      // A later pause (including blur), skip or manual Play takes priority.
      const resume = this.active && this.heldForTrack === this.run
      this.heldForTrack = undefined
      this.caption()
      this.reveal()
      this.showHelp()
      if (resume) this.play()
    }
    track?.addEventListener('load', checkTrack)
    track?.addEventListener('error', checkTrack)
  }
  private clearWait() {
    clearTimeout(this.waitTimer)
    this.waitTimer = undefined
    if (!this.waiting) return
    this.waiting = false
    this.showHelp()
  }
  private showHelp() {
    // Keep Play and Skip available. Reading the story is an explicit choice
    // and uses the same clock-on-hold briefing as an unsupported movie.
    const subtitles = this.heldForTrack === this.run
    if (!this.active || (!this.waiting && !this.missingTrack && !subtitles)) {
      if (this.help) show(this.help, false)
      return
    }
    if (!this.help) {
      this.help = document.createElement('div')
      this.help.className = 'film-help'
      const status = document.createElement('span')
      status.setAttribute('role', 'status')
      const read = document.createElement('button')
      read.addEventListener('click', () => this.finish(true))
      this.help.append(status, read)
      this.root.append(this.help)
    }
    text($('button', this.help), this.edition === 'first-call' ? 'Read Briefing' : 'View Report')
    this.help.classList.toggle('waiting', this.waiting || subtitles)
    show(this.help)
    text($('span', this.help), subtitles ? 'Loading subtitles…' : this.waiting ? 'Loading film…' : 'Subtitles unavailable.')
  }
  // Native timeupdate events can be a quarter of a second apart. Use the
  // same display clock as the game to draw the thin line between events.
  // Reading the media clock also keeps pauses, buffering and retries exact.
  updateProgress() {
    if (!this.active) return
    const {duration, currentTime} = this.media
    if (!Number.isFinite(duration) || duration <= 0) return
    const fraction = currentTime / duration
    if (this.progress.value !== fraction) this.progress.value = fraction
    text(this.time, displayTime(duration - currentTime))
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
    if (this.missingTrack) return
    this.extra = !this.enabled
    this.caption()
  }
  caption() {
    // The original card cut already prints every spoken line. Keep the
    // timed transcript for assistive technology, small views and explicit CC.
    const compact = this.root.clientWidth < 860 || this.root.clientHeight < 460
    const printed = this.printed
    this.enabled = !this.missingTrack && (this.extra ?? (this.preference && (!printed || compact || this.assisted)))
    this.cc.setAttribute('aria-disabled', String(this.missingTrack))
    this.cc.setAttribute('aria-pressed', String(this.enabled))
    this.cc.setAttribute('aria-label', this.missingTrack ? 'English Subtitles Unavailable' :
      printed ? 'Additional English Subtitles' : 'English Subtitles')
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
    if (this.media.paused) this.clearWait()
    this.reveal()
    text(this.button, this.media.paused ? 'Play' : 'Pause')
    this.root.classList.toggle('paused', this.media.paused)
  }
  configure(pref: Preferences) {
    this.media.muted = pref.muted
    this.media.volume = pref.master
    // Match the hall's silent start. C can still turn these off for this film.
    this.preference = pref.captions || pref.muted || pref.master === 0
    this.assisted = pref.contrast || pref.captionSize > 1
    this.caption()
  }
  private unavailable(from: 'source' | 'media' | 'promise') {
    if (!this.active || this.hd === 'queued') return
    const code = this.media.error?.code
    if (this.hd === 'started') {
      // The child <source> belongs only to the master. The direct HD src
      // resets media.error, so ignore stale events for that first attempt.
      if (from === 'source' || (from === 'media' && !code)) return
      this.finish(true)
      return
    }
    // Only retry an initial decode/unsupported-source error, before speech.
    // A lone child source can fail without providing a MediaError.
    const unsupported = code === 3 || code === 4 ||
      (!code && (from === 'promise' || (from === 'source' && this.media.readyState === 0)))
    if (!unsupported || this.pastOpening || this.media.currentTime >= 1 || this.printed ||
        !this.source?.dataset.hd || !this.media.canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"')) {
      this.finish(true)
      return
    }
    this.hd = 'queued'
    if (this.requested) this.play()
  }
  play() {
    this.requested = true
    const run = ++this.run
    if (this.heldForTrack !== undefined) this.showHelp()
    if (this.hd === 'queued') {
      this.hd = 'started'
      this.media.src = this.source!.dataset.hd!
      if (this.media.textTracks[0]) this.media.textTracks[0].mode = 'hidden'
    }
    void this.media.play().catch(error => {
      if (run !== this.run || this.root.hidden || !this.active) return
      if (error?.name === 'NotSupportedError') this.unavailable('promise')
      else {
        this.requested = false
        this.transport()
      }
    })
  }
  start(edition: FilmName = 'first-call') {
    this.active = true
    if (!this.select(edition)) return this.finish(true)
    this.pastOpening = false
    this.heldForTrack = undefined
    if (this.source && !this.source.isConnected) this.media.prepend(this.source)
    else if (this.source && this.media.networkState === this.media.NETWORK_NO_SOURCE) {
      // A browser may try the child source before Begin Shift. Its error
      // has already fired and play() alone can wait forever in that state.
      this.media.load()
    }
    this.extra = undefined
    if (this.missingTrack && this.track) {
      // Chromium retains the failed state when the same src is reassigned.
      const fresh = this.track.cloneNode() as HTMLTrackElement
      this.track.replaceWith(fresh)
      this.track = fresh
      this.observeTrack()
    }
    this.missingTrack = !this.media.textTracks[0]
    if (this.media.textTracks[0]) this.media.textTracks[0].mode = 'hidden'
    this.media.currentTime = 0
    this.transport()
    this.caption()
    this.showHelp()
    this.position()
    this.play()
  }
  pause() {
    this.requested = false
    this.run++
    this.clearWait()
    this.media.pause()
  }
  stop() {
    this.active = false
    this.showHelp()
    // Pause retains the decoder and may keep buffering the film alongside
    // texture streaming. Chromium may ignore preload="none" after play().
    this.pause()
    this.source?.remove()
    if (this.hd === 'started') this.media.removeAttribute('src')
    this.hd = undefined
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
