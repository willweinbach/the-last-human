import {choices, commands, glyph, labels, rebind, standard, type Command} from './keyboard.ts'
import {hospitalGreeting} from '../../shared/story/conversation.ts'
import {afterFirstCall} from '../radio/calls.ts'
import {Film, endingFilm} from './film.ts'
import {firstPicture, openingAudio} from './entry.ts'
import {fetchPhone} from '../scene/phone-pack.ts'
import {GameAnalytics, type Entry} from './game-analytics.ts'
import {markEntry, pendingEntry, restorePosition, saveShift, storeShift, tabShift, type Resume} from './checkpoint.ts'
import {carriedKey} from './transition.ts'
import {TitleRoom} from './title-room.ts'
import shift from './shift.mp4?url'
import portrait from './shift-portrait.mp4?url'
import type {Camera} from '../scene/render.ts'
import {readyForRehearsal} from '../scene/first-frame.ts'
import {agents, agentName, rooms, people, isAgent, stations, type Agent, type StationID} from '../../shared/site.ts'
import {Walking} from '../../shared/walk.ts'
import {newIncident, moveRoom, displayTime, remaining, stanceName} from '../../shared/story/core.ts'
import {shiftResult, type ShiftRecord} from './comparison.ts'
import {buttons, inspect, execute} from '../../shared/story/consoles.ts'
import {pickup} from '../../shared/story/discovery.ts'
import {isNote, type Readable} from '../../shared/room-notes.ts'
import {clearClue, clearMark} from '../../shared/story/markers.ts'
import {leverageFor} from '../../shared/story/evidence.ts'
import {hasAllDigits} from '../../shared/story/shutdown.ts'
import {isFile, type FileID, type Story, type Act} from '../../shared/story/protocol.ts'
import {titleCase} from '../../shared/title-case.ts'
import {Radio, Sound, configure} from './services.ts'
import {Navigation, atlas, floorPlan} from './navigation.ts'
import {clueTarget, destination, type Destination} from './map-targets.ts'
import {preferences, save, caseSeed, randomSeed, anotherCase, configureGraphics, useFourK} from './preferences.ts'
import {pictureSize, PictureTiming, selectPicture} from './picture.ts'
import {highPixels, pixelRatio} from '../scene/raster.ts'
import {
  $, text, show, controls, settings, updateSlider, paused, confirmLeave, bindings, sectionNavigation, pauseNavigation
} from './view.ts'
import {
  report,
  receiver,
  voiceAction,
  history,
  station,
  quick,
  replyFor,
  pendingFilter,
  lastWords,
  transferClock,
  type RadioTab
} from './screens.ts'
import {aimTilt, nearbyStation, pick, pickDiscovery, pickRadio, ray} from './aim.ts'
import {viewObject, inspection} from './inspection.ts'
import {CloseUp} from './close-up.ts'
import {codeSlots, keypadAction} from './keypad.ts'
import {Input, focusFirst} from './input.ts'
import {FnKey} from './fn-key.ts'
import {blocked} from '../../shared/story/reprisal.ts'
import {Instruments, phase} from './hud.ts'
import {emergencyLight} from '../audio/emergency.ts'
import {voiceReady} from '../../shared/radio/wire.ts'

type Stage = 'home' | 'opening' | 'wait' | 'play' | 'outro' | 'epilogue' | 'ending'
type Menu = 'briefing' | 'help' | 'pause' | 'settings' | 'quit' | 'bindings'
type Panel = 'view' | 'station' | 'map' | 'radio' | 'quick' | 'inspect'
const query = new URLSearchParams(location.search)
declare const __PHONE_SCENE__: string
// Keep the optional SDK out of the game's required module graph. A filter
// can block the entire chunk without holding up the title or the first shift.
const analytics = import('../analytics.ts').then(m => m.enableAnalytics()).catch(() => undefined)
let sceneModule: Promise<typeof import('../scene/render.ts')> | undefined
const loadScene = () => (sceneModule ??= import('../scene/render.ts').catch(err => {
  sceneModule = undefined
  throw err
}))

// A drawer survives many frames. Replace the references whenever the
// drawer or the live transcript is rebuilt, including channel changes.
function receiverNodes(drawer: HTMLElement) {
  const meter = $('.meter', drawer)
  return {
    line: $('[data-live-text]', drawer),
    reply: $('[data-live-reply]', drawer),
    transcript: $('.transcript', drawer),
    objective: $('.radio-objective b', drawer),
    detail: $('.radio-objective p', drawer),
    phase: $('.phase', drawer),
    meter,
    stance: $('.tuning small', drawer),
    files: $('.file-count', drawer),
    call: $('[data-go="ptt"]', drawer),
    replies: $('.compose [data-go="quick"]', drawer),
    cue: $('.cue-notice', drawer),
    clock: $('.panel-time', drawer),
    level: '',
    listening: meter.classList.contains('talk')
  }
}

export class Client {
  pref = preferences()
  private readonly metrics = new GameAnalytics((...args) => {
    void analytics.then(send => send?.(...args))
  })
  private timing = new PictureTiming()
  private graphicsOverride = false
  seed = caseSeed(query.get('seed')) ?? randomSeed()
  status: Stage = 'home'
  menu?: Menu
  binding?: Command
  panel?: Panel
  station?: StationID
  private item?: {id: FileID; detail: boolean; fromRadio: boolean}
  private closeUp?: CloseUp
  private followTranscript = true
  private radioNodes?: ReturnType<typeof receiverNodes>
  private previewed?: Destination
  radioTab: RadioTab = 'talk'
  hud = new Instruments()
  controls: Input
  private fnKey = new FnKey((pressed, cancelled) => {
    if (pressed && this.status === 'play' && !this.menu && document.hasFocus()) this.controls.speak('globe')
    else if (!pressed) this.controls.release('globe', cancelled)
  })
  home = $('#home')
  private titleRoom = new TitleRoom($('#poster'), shift, portrait)
  opening = $('#opening')
  private firstLine = hospitalGreeting
  private soundReady?: Promise<void>
  private greeting?: Promise<void>
  private transfer?: {controller: AbortController, archive?: Promise<Blob>}
  // Only the player's natural end event completes the story. Skip, media
  // errors, new shifts without an opening and recovery keep the full lead.
  film = new Film(failed => this.skipFilm(failed, !failed))
  private needsBriefing = false
  private shiftsPlayed = 0
  private pressedAt?: number
  private arrivedAt = 0
  load = $('#wait')
  stage = $('#stage')
  private progress = $<HTMLProgressElement>('#entry-progress')
  canvas = $<HTMLCanvasElement>('#view')
  drawer = $('#drawer')
  modal = $('#modal')
  ending = $('#ending')
  camera?: Camera
  private incident?: Story
  private previousShift?: ShiftRecord
  get s() {
    return this.incident!
  }
  w!: Walking
  nav!: Navigation
  radio?: InstanceType<typeof Radio>
  sound?: InstanceType<typeof Sound>
  previous = 0
  time = 0
  lastChange = ''
  markup = ''
  endTime = 0
  epilogue?: ReturnType<typeof lastWords>
  loading = false
  recovering = false
  generation = 0
  private lastFilmDraw = -Infinity
  private interrupted?: ReturnType<typeof pendingEntry>
  private graphicsRetries = 0
  draft: Partial<Record<Agent, string>> = {}
  origin?: HTMLElement
  error = ''
  constructor() {
    this.graphicsOverride = configureGraphics(this.pref, query)
    this.film.media.addEventListener('playing', () => this.metrics.playing())
    this.controls = new Input(this.pref, {
      free: () => this.free,
      go: act => this.go(act),
      pick: (x, y, touch) => {
        if (!this.free) return
        const {left, top, width, height} = this.canvas.getBoundingClientRect()
        const pose = this.w.pose(this.pref.reduced ? 0 : 1)
        const direction = ray(pose, this.lens, width, height, x - left, y - top)
        const item = pickDiscovery(this.w, this.s, direction, touch, pose)
        if (item) return this.viewItem(item)
        const deck = pickRadio(this.w, touch, direction, pose)
        if (deck) return this.deskChannel(deck.channel)
        const id = pick(this.w, this.s, direction, touch, pose)
        if (id) this.use(true, id)
      },
      capture: code => carriedKey(this.status, performance.now() - this.arrivedAt, code,
        document.activeElement?.id === 'view-report') || this.bindKey(code) || this.keypadKey(code),
      key: code => this.key(code),
      turn: (dx, dy) => {
        if (this.free) this.w.look(dx, dy)
      },
      talk: (on, cancelled) => this.talk(on, cancelled),
      hold: (action, t, progress) => {
        if (!progress) {
          this.sound?.hold()
          return
        }
        this.sound?.hold(this.station, action, progress)
        if (progress >= 1) this.act(action, t)
      },
      lose: (reason, talking) => {
        // The microphone prompt can take focus and release pointer lock.
        // Input still drops the unfinished hold if the key-up might be lost.
        if (!document.hidden && (reason === 'blur' || reason === 'pointerlock') &&
            (talking || this.radio?.waitingForMicrophone)) return
        if (this.status === 'play' && !this.menu) this.overlay('pause')
        if (this.status === 'opening' || this.status === 'epilogue') this.film.pause()
      }
    })
    window.addEventListener('blur', () => this.fnKey.watch(false))
    window.addEventListener('pagehide', () => this.checkpoint())
    const recoverAudio = () => {
      if (this.status === 'play' && !this.menu) {
        this.sound?.recoverOutput()
        this.radio?.recoverOutput()
      }
    }
    window.addEventListener('pointerdown', recoverAudio)
    window.addEventListener('keydown', e => { if (!e.repeat) recoverAudio() })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.fnKey.watch(false)
        this.checkpoint()
      }
      if (this.status === 'outro' || this.status === 'ending') {
        this.sound?.pause(document.hidden)
        this.radio?.holdLine(document.hidden)
        this.previous = performance.now()
      }
    })
    const resize = () => {
      this.timing.reset()
      if (this.camera && this.w && this.status === 'play') {
        this.camera.resize()
        if (this.followTranscript && this.panel === 'radio' && this.radioTab === 'talk') {
          const transcript = $('.transcript', this.drawer)
          transcript.scrollTop = transcript.scrollHeight
        }
        if (this.menu) this.draw(0)
      }
      if (this.menu === 'settings') this.displaySize()
    }
    window.addEventListener('resize', resize)
    // macOS can change the drawable scale without a CSS resize.
    const watchDensity = () => {
      matchMedia('(resolution: ' + devicePixelRatio + 'dppx)').addEventListener('change', () => {
        watchDensity()
        resize()
      }, {once: true})
    }
    watchDensity()
    this.watchGraphics()
    document.addEventListener('fullscreenchange', () => {
      this.fullscreenControl()
      resize()
    })
    this.modal.addEventListener('input', e => this.preference(e))
    // Scrolling the directory beneath a stationary mouse can fire pointerover.
    // Only real motion or a press should override a keyboard or pad preview.
    for (const event of ['focusin', 'pointermove', 'pointerdown'])
      this.drawer.addEventListener(event, e => {
        if (this.panel !== 'map' || !(e.target instanceof Element)) return
        const action = e.target.closest<HTMLElement>('[data-go]')?.dataset.go
        const id = action?.startsWith('route/') ? destination(this.s, action.slice(6)) : undefined
        if (event !== 'pointermove' || id !== this.previewed) this.preview(id)
      })
    this.drawer.addEventListener('pointerleave', () => this.preview())
    // Opening the recipient list never transfers a file.
    this.drawer.addEventListener('toggle', event => {
      const target = event.target
      if (target instanceof HTMLDetailsElement && target.open && target.matches('.station-tools>details') &&
          document.activeElement === target.querySelector(':scope>summary')) {
        focusFirst(target, '.clue-options summary, .clue-options button:enabled')
      }
    }, true)
    this.drawer.addEventListener('click', e => {
      if (e.target === this.drawer) this.drawer.querySelector('.station-tools>details[open]')?.removeAttribute('open')
    })
    this.drawer.addEventListener('submit', e => {
      e.preventDefault()
      const field = $<HTMLInputElement>('#message input')
      const line = field.value.trim()
      if (line && this.send(line)) {
        field.value = ''
        if (this.s.active) delete this.draft[this.s.active]
        field.focus()
      }
    })
    this.drawer.addEventListener('input', e => {
      if (this.s.active && e.target instanceof HTMLInputElement) this.draft[this.s.active] = e.target.value
    })
    this.modal.addEventListener('focusout', e => {
      if (this.binding && e.target instanceof HTMLElement && e.target.dataset.go?.startsWith('bind/'))
        this.cancelBinding()
    })
    this.applyPreferences()
    this.enter('home')
    // A tab can be evicted after the film but before the first checkpoint.
    // Never auto-play sound or start the clock on a reloaded document.
    this.interrupted = !this.saved ? pendingEntry(caseSeed(query.get('seed'))) : undefined
    if (this.interrupted) {
      this.enter('wait')
      text(this.stage, 'Shift interrupted.')
      text($('[data-go="retry"]', this.load), 'Resume Shift')
      show($('#recovery'))
      focusFirst(this.load)
    }
    setTimeout(() => { void loadScene().catch(() => {}) }, 200)
    requestAnimationFrame(t => this.tick(t))
  }
  private resetGraphics() {
    this.camera?.dispose()
    this.camera = undefined
    const replacement = this.canvas.cloneNode(false) as HTMLCanvasElement
    delete replacement.dataset.renderer
    this.canvas.replaceWith(replacement)
    this.canvas = this.controls.canvas = replacement
    this.watchGraphics()
  }
  private watchGraphics() {
    const canvas = this.canvas
    canvas.addEventListener('graphicslost', () => {
      if (canvas !== this.canvas) return
      ++this.generation
      this.loading = false
      this.resetGraphics()
      if (this.status === 'outro') return this.finish()
      if (this.status === 'home' || this.status === 'ending' || this.status === 'epilogue') return
      if (this.status === 'play') {
        this.checkpoint()
        this.recovering = true
        this.controls.clear()
        this.radio?.pause(true)
        this.sound?.pause(true)
        this.enter('wait')
      }
      // Keep the incident, position, navigation and radio. A driver reset
      // gets one new device on the bounded scene, without replaying the film.
      if (++this.graphicsRetries <= 2) {
        selectPicture(this.pref, 'light')
        void this.prepare()
      } else {
        this.failed(this.recovering ? 'Graphics interrupted. Your shift is paused.' : 'Graphics interrupted.')
      }
    }, {once:true})
  }
  fullscreenControl() {
    const button = $('[data-go="fullscreen"]', this.modal)
    if (!button) return
    show(button, !!document.fullscreenEnabled)
    text(button, document.fullscreenElement ? 'Exit Full Screen' : 'Enter Full Screen')
  }
  async fullscreen() {
    if (!document.fullscreenEnabled) return
    const button = $('[data-go="fullscreen"]', this.modal)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      if (button?.isConnected) text(button, 'Full Screen Unavailable')
    }
  }
  get free() {
    return this.status === 'play' && !this.menu && !this.panel && !this.radio?.settling
  }
  enter(stage: Stage) {
    if (this.status === 'home' && stage !== 'home') this.titleRoom.stop()
    this.status = stage
    if (stage === 'home') this.mainMenu()
    if (stage === 'outro' || stage === 'ending') this.discard()
    this.arrivedAt = performance.now()
    document.body.dataset.stage = stage
    const playing = stage === 'play'
    show(this.home, stage === 'home')
    const watching = stage === 'opening' || stage === 'epilogue'
    show(this.opening, watching)
    show(this.load, stage === 'wait')
    if (stage !== 'wait') this.lastFilmDraw = -Infinity
    // The opening and wait layers are opaque. Keep a presented hall
    // underneath them through the cut, out of focus and keyboard order.
    this.canvas.inert = stage === 'wait' || watching
    show(this.canvas, playing || stage === 'outro' || Number.isFinite(this.lastFilmDraw))
    show(this.ending, stage === 'ending')
    if (playing) show(this.hud.root)
    else this.hud.hide()
    if (!playing) {
      this.closeUp = undefined
      this.controls.clear()
      this.controls.unlock()
      this.overlay(undefined)
      this.open(undefined)
    }
  }
  private saved?: Resume
  private restoring?: Resume
  private savedAt = -Infinity
  private warn = (event: BeforeUnloadEvent) => {
    if (this.status === 'play' && !this.s.ending) {
      event.preventDefault()
      event.returnValue = true
    }
  }
  private checkpoint() {
    if (this.status !== 'play' || !this.w || !this.radio?.arrival || this.radio.settling) return
    markEntry()
    this.savedAt = this.s.t
    // A pagehide can arrive between a radio reply and the next frame.
    this.nav.update(this.s, this.pref.autoRoute)
    const stored = storeShift(saveShift(this.s, this.w, this.radio.arrival.checkpoint(), this.nav.checkpoint(this.s)))
    // A private browser may deny sessionStorage or run out of room.
    // Only subscribe to beforeunload while there isn't a working save.
    if (!stored) window.addEventListener('beforeunload', this.warn)
    else window.removeEventListener('beforeunload', this.warn)
  }
  private discard() {
    markEntry()
    storeShift('')
    window.removeEventListener('beforeunload', this.warn)
    this.saved = this.restoring = undefined
  }
  private mainMenu() {
    this.saved = tabShift(caseSeed(query.get('seed')))
    const shift = this.saved?.story
    const button = $('.begin', this.home)
    text(button, shift ? 'Resume Shift' : 'Begin Shift')
    show($('.fresh', this.home), !!shift)
    const info = $('.saved-case', this.home)
    if (shift) text(info, rooms[shift.room].name + '  ·  ' + displayTime(remaining(shift)))
    show(info, !!shift)
  }
  private launch() {
    if (this.saved) this.start('resume', false, this.saved)
    else this.start('begin')
  }
  start(entry: Entry | 'retry', needsBriefing = false, resume?: Resume, watched = false) {
    if (this.loading) return
    const film = entry === 'begin'
    if (entry !== 'retry') this.metrics.request(entry)
    this.needsBriefing = needsBriefing
    this.graphicsRetries = 0
    this.dispose()
    this.savedAt = -Infinity
    if (resume) this.seed = resume.story.seed
    else this.discard()
    this.restoring = resume
    this.ending.replaceChildren()
    this.epilogue = undefined
    if (this.previousShift?.seed !== this.seed) this.previousShift = undefined
    this.incident = resume?.story ?? newIncident(this.seed)
    this.timing = new PictureTiming()
    this.lastFilmDraw = -Infinity
    this.time = this.s.t
    this.endTime = 0
    this.draft = {}
    this.lastChange = ''
    this.error = ''
    this.hud.reset()
    if (resume) this.hud.pointer = this.s.log.length
    this.radio = new Radio(this.s, {
      online: true,
      opening: {first: this.shiftsPlayed === 0, air: () => this.sound!.air, resume: resume?.opening},
      audible: this.pref.audible,
      onPermission: () => {
        this.pressedAt = undefined
        this.controls.forgetPermissionHold()
      },
      confirmHold: signal => this.controls.confirmTalk(signal),
      onPlayerTurn: (id, input) => this.metrics.contact(id, input),
      onTextInput: id => {
        if (this.status === 'play' && !this.menu && !this.s.ending && this.s.active === id)
          this.voiceFallback()
      },
      onChange: () => {
        this.lastChange = ''
      }
    })
    this.sound = new Sound(this.s, this.pref)
    this.applyPreferences()
    this.loading = true
    this.soundReady = this.sound.enable()
    // Network availability is independent of the first recorded line.
    void this.radio.enable()
    this.enter(film ? 'opening' : 'wait')
    if (!resume) markEntry(this.seed, film || needsBriefing ? 'briefing' : watched ? 'watched' : 'skipped')
    this.firstLine = film || watched ? afterFirstCall : hospitalGreeting
    if (!resume) this.greeting = this.radio.prepareGreeting('ada', this.firstLine, film ? hospitalGreeting : undefined)
    if (film) {
      this.metrics.openFilm('first-call', false)
      this.film.start()
    }
    void this.prepare()
  }
  private get sizing() {
    return this.timing.sizing(this.pref, this.graphicsOverride)
  }
  private get nativeTextures() {
    const ratio = pixelRatio(this.pref.quality, devicePixelRatio)
    // Load high-detail instrument textures even if the player starts in a
    // small window. The frame buffer itself always follows the visible area.
    const pixels = Math.max(innerWidth * innerHeight, screen.width * screen.height) * ratio * ratio
    return useFourK(this.pref) || (this.sizing !== 'fixed' && pixels > highPixels)
  }
  private get cameraMatches() {
    return this.camera?.q === this.pref.quality && this.camera.options.fourK === this.nativeTextures
  }
  private displaySize() {
    const limit = this.camera?.limit ?? 8192
    const size = this.camera && this.cameraMatches && this.camera.options.sizing === this.sizing
      ? [this.canvas.width, this.canvas.height]
      : pictureSize(this.pref, this.sizing, innerWidth, innerHeight, devicePixelRatio, limit)
    const mode = this.camera && this.cameraMatches ? (this.camera.renderer === 'webgpu' ? 'WebGPU' : 'Software') : ''
    text($('#picture-size', this.modal), size.join(' × ') + (mode ? ' · ' + mode : ''))
  }
  async prepare(resume = false) {
    const generation = ++this.generation
    // A driver failure can synchronously start a replacement camera while
    // this one is still opening. Both can read the same immutable archive.
    const transfer = this.transfer ??= {controller: new AbortController(), archive: undefined}
    const archive = () => transfer.archive ??= fetchPhone(__PHONE_SCENE__, transfer.controller.signal)
    this.lastFilmDraw = -Infinity
    this.load.classList.remove('handover')
    this.loading = true
    this.error = ''
    show($('#recovery'), false)
    const progress = (v: number, message: string) => {
      if (generation !== this.generation) return
      this.progress.value = v
      text(this.stage, `${titleCase(message)} · ${Math.round(v * 100)}%`)
    }
    progress(0, 'Opening Kestrel')
    try {
      const fonts = Promise.allSettled([
        document.fonts.load('400 18px "Messina Sans Mono"'),
        document.fonts.load('600 21px "Messina Sans"')
      ])
      const compact = this.pref.touch || this.pref.quality === 'compact' || this.graphicsRetries > 1
      // The transfer may fail before the renderer has even imported.
      if (compact && !this.cameraMatches) void archive().catch(() => {})
      const {Camera, Rig} = await loadScene()
      if (generation !== this.generation) return
      const fourK = this.nativeTextures
      if (this.camera && !this.cameraMatches) this.resetGraphics()
      if (!this.camera) {
        const camera = await Camera.ready(this.canvas, this.pref.quality, progress, {
          phoneURL: __PHONE_SCENE__, touch: this.pref.touch, software: this.graphicsRetries > 1,
          fourK, sizing: this.sizing, direct: this.status === 'wait' && !this.recovering,
          duringFilm: () => generation === this.generation && this.status === 'opening' && !this.recovering
        }, archive)
        if (generation !== this.generation) {
          camera.dispose()
          return
        }
        this.camera = camera
      } else if (this.camera.rig instanceof Rig) {
        // GPU buffers and lens are reusable. Actor clocks, positions and
        // audio tracking matrices belong to a single shift.
        this.camera.rig = new Rig(this.camera.level)
      }
      this.sound?.scene(this.camera.level.actors, this.camera.rig.transforms)
      if (!this.recovering) {
        this.w = new Walking(this.camera.level.solids)
        if (this.restoring) restorePosition(this.w, this.restoring)
        this.nav = new Navigation(this.w)
        if (this.restoring) {
          this.nav.restore(this.s, this.restoring)
          this.nav.update(this.s, this.pref.autoRoute, true)
        }
      }
      await fonts
      if (generation !== this.generation) return
      this.camera.options.sizing = this.sizing
      progress(.97, 'Entering the facility')
      if (this.recovering || this.status === 'opening') {
        const camera = this.camera
        show(this.canvas)
        const current = () => generation === this.generation && this.camera === camera
        if (!await firstPicture(camera, current, () => this.draw(0.016)) || !current()) return
        if (this.status === 'opening') this.lastFilmDraw = performance.now()
      }
      this.loading = false
      if (this.recovering) {
        progress(1, 'Ready')
        this.recovering = false
        this.enter('play')
        if (resume && !document.hidden && document.hasFocus()) {
          this.resumeShift()
          this.canvas.focus({preventScroll: true})
        } else this.overlay('pause')
        this.draw(0)
      } else if (this.status === 'wait') void this.begin()
    } catch (err) {
      if (generation !== this.generation) return
      this.loading = false
      this.failed(err instanceof Error ? err.message : 'Unable to load the facility.')
    } finally {
      if (generation === this.generation && this.transfer === transfer) this.endTransfer()
    }
  }
  private endTransfer() {
    this.transfer?.controller.abort()
    this.transfer = undefined
  }
  failed(message: string) {
    this.endTransfer()
    if (!this.error) this.metrics.loadFailed(this.recovering)
    this.load.classList.remove('handover')
    this.error = message
    text(this.stage, message)
    show($('#recovery'))
    text($('[data-go="retry"]', this.load), this.recovering ? 'Resume in Compact Mode' : 'Retry in Compact Mode')
    text($('[data-go="home"]', this.load), this.recovering ? 'End Shift' : 'Main Menu')
    if (this.status === 'opening') return
    if (!this.recovering) this.dispose()
    this.enter('wait')
    focusFirst(this.load)
  }
  skipFilm(failed = false, completed = false) {
    if (this.status !== 'opening' && this.status !== 'epilogue') return
    this.metrics.closeFilm(failed ? 'failed' : completed ? 'completed' : 'skipped', this.film.media.currentTime)
    if (this.status === 'epilogue') {
      this.film.stop()
      this.sound?.pause(document.hidden)
      this.showReport(failed)
      return
    }
    if (!completed) {
      this.firstLine = hospitalGreeting
      this.greeting = this.radio?.prepareGreeting('ada', this.firstLine)
    }
    this.needsBriefing = failed
    markEntry(this.seed, failed ? 'briefing' : completed ? 'watched' : 'skipped')
    this.enter('wait')
    this.film.stop()
    if (this.error) this.failed(this.error)
    else if (!this.loading) void this.begin()
  }
  async begin() {
    const {camera, generation} = this
    if (!camera || this.status !== 'wait' || this.loading || this.error) return
    // Keep both the ten-minute clock and the emergency announcement behind an explicit
    // start if the player requested the film but couldn't watch it.
    if (this.needsBriefing) {
      this.overlay('briefing')
      return
    }
    const current = () => this.status === 'wait' && this.generation === generation && this.camera === camera
    this.loading = true
    if (Number.isFinite(this.lastFilmDraw)) this.load.classList.add('handover')
    try {
      if (!this.pref.muted && this.pref.master) await openingAudio([this.soundReady, this.greeting])
      if (!current()) return
      this.progress.value = .99
      show(this.canvas)
      // A completed rehearsal at the current size is already the opening
      // shot. Wait for any pending presentation without queuing a copy.
      const warm = Number.isFinite(this.lastFilmDraw)
      if (!await firstPicture(camera, current, () => this.draw(0), {warm})) return
    } catch (err) {
      if (current()) this.failed(err instanceof Error ? err.message : 'Unable to draw the facility.')
      return
    } finally {
      if (this.generation === generation) {
        this.loading = false
        this.load.classList.remove('handover')
      }
    }
    if (!current() || camera.lost) return
    this.progress.value = 1
    text(this.stage, 'Ready · 100%')
    this.enter('play')
    this.metrics.ready(
      agents.some(id => this.s.people[id].turns > 0),
      this.s.log.some(b => b.type === 'vote'),
      this.s.log.some(b => b.type === 'evidence' && b.signal === 'picked')
    )
    this.canvas.focus({preventScroll: true})
    this.shiftsPlayed++
    if (!this.restoring) this.radio!.tune('ada', true, this.firstLine)
    this.hud.channel(this.s, this.radio!.state, this.pref)
    if (!this.restoring) this.sound?.openingAlarm(true)
    this.restoring = this.saved = undefined
    this.checkpoint()
    this.previous = performance.now()
    if (document.hidden) this.overlay('pause')
  }
  dispose() {
    this.recovering = false
    this.endTransfer()
    this.greeting = this.soundReady = undefined
    this.controls.clear()
    this.radio?.dispose()
    this.sound?.dispose()
    this.radio = undefined
    this.sound = undefined
    this.incident = undefined
    this.epilogue = undefined
    this.draft = {}
    this.markup = ''
    this.lastChange = ''
    this.ending.replaceChildren()
    this.hud.reset()
    this.film.pause()
  }
  preference(e: Event) {
    const el = e.target
    if (el instanceof HTMLSelectElement && el.name === 'picture') {
      if (selectPicture(this.pref, el.value)) {
        this.graphicsOverride = false
        this.timing = new PictureTiming()
        this.displaySize()
        save(this.pref)
      }
      return
    }
    if (!(el instanceof HTMLInputElement)) return
    const k = el.name
    if (!(k in this.pref)) return
    const value = el.type === 'checkbox' ? el.checked : el.valueAsNumber
    Object.assign(this.pref, {[k]: value})
    if (el.type === 'range') updateSlider(el)
    this.applyPreferences()
    save(this.pref)
  }
  applyPreferences() {
    const p = this.pref
    const root = document.documentElement
    root.toggleAttribute('data-reduced', p.reduced)
    root.toggleAttribute('data-contrast', p.contrast)
    root.toggleAttribute('data-touch', p.touch)
    root.toggleAttribute('data-confirm-tap', p.confirmTap)
    root.style.setProperty('--subtitle-size', String(p.captionSize))
    this.film.configure(p)
    labels(this.hud.root, p.keys)
    configure(this.sound, this.radio, p)
  }
  private resumeShift() {
    this.radio?.pause(false)
    this.sound?.pause(false)
    void this.sound?.enable()
    void this.radio?.enable()
    this.previous = performance.now()
    this.lastChange = ''
  }
  overlay(next?: Menu) {
    const previous = this.menu,
      playing = this.status === 'play'
    if (previous === next) return
    const fromNavigation = !!document.activeElement?.closest('.pause-nav')
    if (!previous) this.origin = document.activeElement as HTMLElement
    this.binding = undefined
    this.menu = next
    this.controls.clear()
    this.controls.unlock()
    this.home.inert = !!next
    this.drawer.inert = !!next
    this.hud.root.inert = !!next || !!this.panel
    show(this.modal, !!next)
    if (next) document.body.dataset.menu = next
    else delete document.body.dataset.menu
    if (next) {
      if (playing && !previous) {
        this.timing.reset()
        this.camera?.portraits.suspend()
        this.radio?.pause(true)
        this.sound?.pause(true)
      }
      if (next === 'pause') this.nav.update(this.s, this.pref.autoRoute, true)
      const view =
        next === 'pause'
          ? paused(floorPlan(this.s, this.nav, 'pause'))
          : next === 'help' || next === 'briefing'
            ? controls(this.pref.touch, this.pref.keys, next === 'briefing' ? 'briefing' : playing ? this.s : undefined)
            : next === 'bindings'
              ? bindings(this.pref.keys)
              : next === 'settings'
                ? settings(this.pref)
                : confirmLeave()
      const navigation = playing && next !== 'briefing' ? pauseNavigation(next) : ''
      this.modal.innerHTML = navigation + view
      const sheet = $('.sheet', this.modal)
      this.modal.setAttribute('aria-labelledby', sheet.getAttribute('aria-labelledby')!)
      for (const attribute of ['role', 'aria-modal', 'aria-labelledby']) sheet.removeAttribute(attribute)
      focusFirst(this.modal, next === 'pause' ? '.pause-close' : '.scroll button,.scroll input,.scroll select')
      if (next === 'help') focusFirst(this.modal, '.close')
      if (next === 'briefing') focusFirst(this.modal, '[data-go="begin-shift"]')
      if (next === 'settings') {
        this.fullscreenControl()
        this.displaySize()
        if (previous === 'bindings') $('[data-go="bindings"]', this.modal).focus()
        else focusFirst(this.modal, 'input:enabled')
      }
      if (fromNavigation) focusFirst(this.modal, '.pause-nav [aria-current="page"]')
    } else {
      this.modal.innerHTML = ''
      this.modal.removeAttribute('aria-labelledby')
      if (playing) {
        // Rebuild the render targets and texture cache while play stays
        // suspended. Reuse the incident, walking position, radio and route.
        if (this.camera && !this.cameraMatches) {
          this.origin = undefined
          this.recovering = true
          this.enter('wait')
          void this.prepare(true)
          return
        }
        if (this.camera && this.camera.options.sizing !== this.sizing) {
          this.camera.options.sizing = this.sizing
          this.camera.resize()
        }
        this.resumeShift()
      }
      if (this.origin?.isConnected && !this.origin.closest('[hidden]')) this.origin.focus({preventScroll: true})
      else if (this.free) this.canvas.focus()
      this.origin = undefined
    }
  }
  cancelBinding() {
    this.binding = undefined
    const note = $('.binding-note', this.modal)
    if (note) text(note, 'Choose an action and press a key. Duplicate keys swap places.')
    this.modal.querySelector('.assigning')?.classList.remove('assigning')
  }
  renderKeys() {
    for (const id of choices) {
      const target = $(`[data-go="bind/${id}"] kbd`, this.modal)
      if (target) text(target, glyph(this.pref.keys[id]))
    }
    labels(this.hud.root, this.pref.keys)
    labels(this.drawer, this.pref.keys)
    save(this.pref)
  }
  bindKey(code: string) {
    if (!this.binding) return false
    if (code === 'Escape' || code === 'Tab') {
      this.cancelBinding()
      return code !== 'Tab'
    }
    const note = $('.binding-note', this.modal)
    const id = this.binding
    if (!rebind(this.pref.keys, id, code)) {
      text(note, 'Use a letter, number, arrow, space or shift. Escape cancels.')
      return true
    }
    this.cancelBinding()
    this.renderKeys()
    text(note, commands[id] + ' now uses ' + glyph(this.pref.keys[id]) + '.')
    return true
  }
  private keypadKey(code: string) {
    if (this.status !== 'play' || this.menu || this.panel !== 'station' || this.station !== 'kill' ||
      this.s.unlocked || !hasAllDigits(this.s)) return false
    const action = keypadAction(code)
    if (!action) return false
    if (code === 'Enter' && document.activeElement?.matches('button:focus-visible')) return false
    this.act(action)
    return true
  }
  back() {
    if (this.menu) {
      if (this.menu === 'briefing') {
        this.go('home')
        return
      }
      if (this.menu === 'bindings') {
        this.overlay('settings')
        return
      }
      const resume = this.menu === 'pause' || this.status !== 'play'
      this.overlay(resume ? undefined : 'pause')
    } else if (this.panel === 'quick') this.open('radio')
    else if (this.panel === 'inspect' && this.item?.fromRadio) this.radioOpen(false, 'files')
    else if (this.panel) this.open(undefined)
    else if (this.status === 'play') this.overlay('pause')
  }
  open(panel?: Panel, focus = false) {
    if (panel && this.status !== 'play') return
    const returning = !!this.panel && !panel
    const fromNavigation = !!document.activeElement?.closest('.drawer-nav')
    this.controls.clear()
    this.controls.unlock()
    if (this.panel === 'station' && this.station === 'call' && panel !== 'station') this.sound?.leaveDeck()
    if (this.status === 'play' && this.station === 'recorder' && panel !== 'station') {
      const reminder = pendingFilter(this.s)
      if (reminder) this.hud.toast(this.s, reminder, 6)
    }
    this.panel = panel
    this.radioNodes = undefined
    this.previewed = undefined
    if (panel !== 'station') this.station = undefined
    if (panel !== 'inspect') this.item = undefined
    this.hud.root.inert = !!panel || !!this.menu
    document.body.dataset.panel = panel ?? ''
    show(this.drawer, !!panel)
    if (!panel) {
      this.drawer.innerHTML = ''
      this.markup = ''
      if (this.free) {
        this.canvas.focus({preventScroll: true})
        if (returning) this.controls.resumeLook()
      }
      return
    }
    this.nav.update(this.s, this.pref.autoRoute, true)
    this.drawer.innerHTML = this.markup = this.panelMarkup()
    labels(this.drawer, this.pref.keys)
    this.lastChange = this.change()
    if (panel === 'station' || panel === 'map') this.sound?.ui('open')
    this.syncDraft()
    if (focus) focusFirst(this.drawer, 'input')
    else if (panel === 'inspect') focusFirst(this.drawer, '.inspection-tools button')
    else if (panel === 'quick') focusFirst(this.drawer, '[data-go^="say/"]:enabled')
    else if (panel === 'radio') {
      if (this.radioTab === 'talk')
        focusFirst(this.drawer, this.controls.selectingByTouchOrPad ? '[data-go="quick"]' : '#message input')
      else focusFirst(this.drawer, '.radio-tabs [aria-pressed="true"]')
    }
    else if (panel === 'station') {
      focusFirst(this.drawer, '.station-tools>button:first-child:enabled, .station-tools>details>summary, [data-go^="act/"]:enabled, [data-go="echo-play"]:enabled')
      if (!this.drawer.contains(document.activeElement)) focusFirst(this.drawer)
    }
    else if (fromNavigation) focusFirst(this.drawer, '.drawer-nav [aria-current="page"]')
    else focusFirst(this.drawer)
  }
  preview(id?: Destination) {
    if (this.panel !== 'map' || !this.nav) return
    this.previewed = id
    this.updateMapPreview(this.drawer, id)
  }
  private updateMapPreview(root: HTMLElement, id?: Destination) {
    const path = id ? this.nav.route(id, this.s) : this.nav.path
    $('[data-map-path]', root).setAttribute('points', path.join(' '))
    if (root === this.modal)
      for (const marker of root.querySelectorAll<SVGElement>('.marker')) {
        marker.dataset.active = String(marker.dataset.id === this.nav.target)
        marker.setAttribute('aria-pressed', String(marker.dataset.id === this.nav.pin))
      }
  }
  private markRoute(id?: Destination) {
    const paused = this.menu === 'pause'
    const pin = paused && this.nav.pin === id ? undefined : id
    this.nav.mark(this.s, pin)
    if (!paused) {
      this.open(undefined)
      return
    }
    this.nav.update(this.s, this.pref.autoRoute, true)
    this.updateMapPreview(this.modal)
  }
  panelMarkup() {
    if (this.panel === 'view') return this.closeUp?.prop ? viewObject(this.s, this.closeUp.prop) : ''
    if (this.panel === 'inspect') {
      const item = this.item!
      return inspection(this.s, item.id, item.detail, item.fromRadio)
    }
    const navigation = sectionNavigation(
      this.panel ?? 'radio', !!(this.station || this.hud.reachable(this.s, this.w, this.pref.touch))
    )
    if (this.panel === 'station' && this.station) return station(this.s, this.station, navigation)
    if (this.panel === 'map') return atlas(this.s, this.nav, navigation)
    if (this.panel === 'quick') return quick(this.s, navigation)
    return receiver(this.s, this.radioTab, navigation, this.radio?.state)
  }
  syncDraft() {
    if (this.panel !== 'radio' || this.radioTab !== 'talk') return
    const transcript = $('.transcript', this.drawer)
    this.followTranscript = true
    transcript.scrollTop = transcript.scrollHeight
    transcript.addEventListener('scroll', () => {
      this.followTranscript = transcript.scrollHeight - transcript.clientHeight - transcript.scrollTop < 50
    })
    $<HTMLInputElement>('#message input').value = this.draft[this.s.active ?? 'ada'] ?? ''
  }
  change() {
    const s = this.s,
      m = s.people[s.active ?? 'ada'],
      stream = this.panel === 'radio' && this.radio?.state.streaming ? this.radio.state : undefined
    return [
      s.log.length,
      stream?.from, stream?.streamingAt, stream?.streamingIndex,
      ...agents.map(id => s.people[id].stance + Number(s.people[id].petition) + (s.people[id].digit ?? '-')),
      s.safety, s.codeEntry, s.codeError, s.unlocked,
      m.history.length,
      s.active,
      s.inventory.length,
      s.audit,
      s.sequence.join(''),
      s.trial.join(''),
      s.transfer?.until,
      s.feed
    ].join(':')
  }
  refresh() {
    if (!this.panel || this.panel === 'view' && this.closeUp?.prop !== 'call') return
    const tag = this.change()
    const inTalk = this.panel === 'radio' && this.radioTab === 'talk'
    let follow = false
    if (
      tag !== this.lastChange &&
      (inTalk || (!this.controls.holding && !this.controls.pending.size && this.controls.ptt === undefined))
    ) {
      this.lastChange = tag
      if (inTalk) {
        $('.transcript', this.drawer).innerHTML = history(this.s, this.radio?.state)
        follow = true
        $('.shutdown-slots', this.drawer).outerHTML = codeSlots(this.s)
        this.radioNodes = undefined
      } else {
        const markup = this.panelMarkup()
        if (this.markup !== markup) this.rebuild(markup)
      }
    }
    if (this.panel === 'inspect' || this.panel === 'view' && this.closeUp?.prop === 'call') {
      const play = $('[data-go^="play-file/"]', this.drawer)
      if (play) {
        const playing = this.sound?.recording === (this.panel === 'view' ? 'call' : this.item?.id)
        if (play.getAttribute('aria-pressed') !== String(playing)) {
          play.setAttribute('aria-pressed', String(playing))
          const label = play.querySelector<HTMLElement>('.tape-label') ?? play
          text(label, playing ? 'Stop Playback' : this.panel === 'view' || this.item?.id === 'call' ? '▶ Hear June' : '▶ Hear Eve')
        }
      }
    }
    if (this.panel === 'station') {
      const stop = $('[data-go="stop-recording"]', this.drawer)
      if (stop) {
        const recording = this.sound?.recording === this.station
        const play = $('[data-go="act/play"], [data-go="echo-play"]', this.drawer)
        const switchFocus = document.activeElement === (recording ? play : stop)
        show(stop, recording)
        const waiting = $('.line-wait', this.drawer)
        if (waiting) show(waiting, !!this.sound?.waitingForCall)
        if (play) {
          show(play, !recording)
          if (switchFocus) (recording ? stop : play).focus({preventScroll: true})
        }
      }
      if (this.station === 'power') {
        const clock = $('.feed-request time', this.drawer)
        if (clock) text(clock, transferClock(this.s))
      }
    }
    if (this.panel === 'radio') {
      const ui = this.radioNodes ??= receiverNodes(this.drawer)
      const state = this.radio!.state
      if (state.streaming) {
        // Only the active line changes on an audio packet. Keep the input,
        // earlier messages, selection and scroll position intact.
        const line = ui.line
        if (line && line.textContent !== state.output) {
          text(line, state.output)
          show(ui.reply, !!state.output)
          follow = inTalk
        }
      }
      if (follow && this.followTranscript) {
        // Status and reprisal rows can resize the transcript later in this frame.
        const transcript = ui.transcript
        queueMicrotask(() => {
          if (transcript.isConnected) transcript.scrollTop = transcript.scrollHeight
        })
      }
      const objective = this.nav.objective
      if (objective) {
        text(ui.objective, objective.label)
        text(ui.detail, objective.detail)
      }
      text(ui.phase, phase(state))
      const meter = ui.meter
      if (ui.listening !== state.listening) {
        ui.listening = state.listening
        meter.classList.toggle('talk', state.listening)
      }
      const level = String(Math.min(1, state.level * 1.3))
      if (ui.level !== level) {
        ui.level = level
        meter.style.setProperty('--signal-level', level)
      }
      const a = this.s.active ?? 'ada'
      text(ui.stance, titleCase(stanceName(this.s.people[a].stance)))
      text(
        ui.files,
        String(this.s.inventory.length + agents.filter(id => this.s.people[id].message).length)
      )
      const call = ui.call
      if (call) {
        const action = voiceAction(state)
        const local = !action
        if (call.hidden !== local) {
          const replies = ui.replies
          if (local && document.activeElement === call) replies.focus({preventScroll: true})
          show(call, !local)
          replies.classList.toggle('primary', local)
        }
        text(call, action)
      }
      const cue = ui.cue
      if (cue) {
        text(cue, state.notice)
        show(cue, !!state.notice)
      }
    }
    const clock = this.radioNodes ? this.radioNodes.clock : $('.panel-time', this.drawer)
    if (clock) text(clock, displayTime(remaining(this.s)))
  }
  rebuild(markup: string) {
    const scroll = $('.scroll', this.drawer).scrollTop
    const directory = $('.destinations', this.drawer)?.scrollTop
    const previewed = this.previewed
    const details = [...this.drawer.querySelectorAll<HTMLDetailsElement>('details[open]')].map(
      el => el.dataset.read
    )
    const focus = document.activeElement as HTMLElement | null
    const action = focus?.dataset.go
    const reading = focus?.closest('details')?.dataset.read
    const useFocus = focus && this.drawer.contains(focus)
    this.radioNodes = undefined
    this.drawer.innerHTML = this.markup = markup
    labels(this.drawer, this.pref.keys)
    for (const el of this.drawer.querySelectorAll<HTMLDetailsElement>('details'))
      el.open = details.includes(el.dataset.read)
    if (action) focusFirst(this.drawer, `[data-go="${action}"]:enabled`)
    else if (reading) focusFirst(this.drawer, `[data-read="${reading}"] summary`)
    if (useFocus && !this.drawer.contains(document.activeElement)) focusFirst(this.drawer)
    $('.scroll', this.drawer).scrollTop = scroll
    if (directory !== undefined) {
      $('.destinations', this.drawer).scrollTop = directory
      this.preview(previewed)
    }
    if (useFocus && (this.panel === 'quick' || this.panel === 'map'))
      document.activeElement?.scrollIntoView({block: 'nearest'})
  }
  tune(id: Agent) {
    this.radio?.tune(id)
    if (this.radio) this.hud.channel(this.s, this.radio.state, this.pref)
    if (this.panel === 'radio' || this.panel === 'quick') {
      const compose = this.radioTab === 'talk' && !this.controls.selectingByTouchOrPad
      this.open('radio', compose)
      if (!compose) focusFirst(this.drawer, `[data-go="ch/${id}"]`)
    }
  }
  radioOpen(type = false, tab: RadioTab = 'talk') {
    if (!this.s.active) this.tune('ada')
    this.radioTab = tab
    this.open('radio', type)
  }
  private answerCaller() {
    const caller = this.free && this.radio?.arrival?.answer
    if (caller) this.radio?.tune(caller, false)
  }
  private voiceFallback() {
    if (this.controls.occupied) this.radio?.deferEditor(glyph(this.pref.keys.KeyT))
    else this.radioOpen(true)
  }
  talk(on: boolean, cancelled = false) {
    if (!on) {
      const since = this.pressedAt
      this.pressedAt = undefined
      const tap = since !== undefined && performance.now() - since < 350
      const asking = this.radio?.waitingForMicrophone
      void this.radio?.talk(false, cancelled || tap)
      if (asking) return
      if (!cancelled && since !== undefined && this.free) {
        if (tap) this.open('quick')
        else if (this.radio && !voiceReady(this.radio.state)) this.voiceFallback()
      }
      return
    }
    if (this.status !== 'play' || this.menu) return
    this.answerCaller()
    if (!this.s.active) this.radio?.tune('ada', false)
    this.pressedAt = this.free ? performance.now() : undefined
    const state = this.radio?.state
    if (state && !voiceReady(state) && this.panel !== 'radio' &&
      (state.inputUnavailable || !state.retryVoice)) {
      if (state.inputUnavailable || !this.free) this.voiceFallback()
      return
    }
    if (this.sound?.recording) this.sound.stopRecording()
    void this.radio?.talk(true)
  }
  send(line: string) {
    const ok = this.radio?.send(line, (id, words) => {
      if (!this.draft[id]) this.draft[id] = words
    })
    if (ok) {
      // An explicit answer takes the line. A refused send must not
      // interrupt June, nor should a chosen interruption count as heard.
      if (this.sound?.recording) this.sound.stopRecording()
      this.sound?.interruptAlarm()
    }
    if (!ok) this.hud.toast(this.s, 'The radio is busy. Stop the voice or wait for the reply.')
    else if (this.panel === 'radio' && this.radioTab === 'talk') {
      const transcript = $('.transcript', this.drawer)
      this.followTranscript = true
      transcript.scrollTop = transcript.scrollHeight
    }
    return ok
  }
  get lens() {
    return this.pref.fov + (innerWidth < innerHeight ? 12 : 0)
  }
  use(quiet = false, hit?: StationID) {
    if (!this.free) return
    const item = !hit && this.hud.nearItem(this.s, this.w, this.pref.touch)
    if (item) return this.viewItem(item)
    const deck = !hit && pickRadio(this.w, this.pref.touch)
    if (deck) return this.deskChannel(deck.channel)
    const id = hit ?? this.hud.reachable(this.s, this.w, this.pref.touch)
    if (!id) {
      const gate = this.w.gateInSight()
      const owner = gate && this.s.gates[gate]
      if (owner) return this.deskChannel(owner)
      if (!quiet && !aimTilt(this.s, this.w, this.pref.touch, this.nav.target) && !gate) {
        const near = nearbyStation(this.s, this.w)
        this.hud.reachHint(this.s, near ? 'Face the ' + stations[near].label.toLowerCase() + '.' :
          'Move closer and face an item or a station.')
      }
      return
    }
    this.inspectStation(id)
  }
  private deskChannel(channel?: Agent) {
    if (channel && channel !== this.s.active) this.tune(channel)
    this.radioOpen()
  }
  private viewItem(id: Readable) {
    if (!this.free) return
    if (isNote(id)) {
      const read = this.s.notesRead ??= []
      if (!read.includes(id)) read.push(id)
    } else {
      if (!pickup(this.s, id).success) return
      this.nav.reached(this.s, id)
    }
    this.sound?.ui('open')
    this.closeUp = CloseUp.pickup(this.w, id)
    this.open('view')
  }
  private inspectStation(id: StationID) {
    this.station = id
    if (isFile(id)) this.closeUp = CloseUp.station(this.w, id)
    if (id === 'recorder') this.hud.dismiss(pendingFilter(this.s))
    if (id === 'echo') this.radio?.cancelPending()
    const response = inspect(this.s, id)
    this.sound?.action(id, response)
    this.nav.reached(this.s, id)
    this.open('station')
    if (id === 'call') this.act('play')
  }
  feedback(response: Act) {
    const el = $('.response', this.drawer)
    if (el) {
      text(el, response.message)
      show(el)
      el.classList.toggle('failure', !response.success)
    } else this.hud.toast(this.s, response.message)
  }
  act(action: string, held = 0) {
    if (this.radio?.settling) return
    const id = this.station
    if (this.menu || this.panel !== 'station' || !id || this.s.ending) return
    if (!held) this.controls.cancelHold()
    const c = buttons(this.s, id).find(b => b.id === action)
    if (!c || c.disabled) return
    const a = action.split('-')[1]
    if (action.startsWith('radio-') && isAgent(a)) {
      this.tune(a)
      this.radioOpen()
      return
    }
    if (action.startsWith('send-') && isAgent(a) && isFile(id)) {
      this.radio?.tune(a, false)
      this.relay(id)
      return
    }
    if (id === 'call' && action === 'play') this.radio?.cancelPending()
    const old = $('.response', this.drawer)
    if (old) show(old, false)
    const result = execute(this.s, id, action, held)
    if (result.success && id === 'kill') this.hud.until = 0
    this.sound?.action(id, result, action)
    if (held > 0) this.controls.cancelHold()
    if (this.s.ending) return
    if (result.close) this.open(undefined)
    else {
      this.lastChange = ''
      this.refresh()
    }
    if (id === 'kill' && (result.success || result.changed)) {
      // Clearing or rejecting an entry disables the focused button. Keep
      // keyboard and controller retries on the keypad.
      const next = this.s.unlocked ? (this.s.safety ? '[data-go="act/pull"]' : '[data-go="act/lift"]')
        : action === 'lift' || !this.s.codeEntry ? '.shutdown-keys button:enabled, .shutdown-calls button:enabled'
        : this.s.codeEntry?.length === 3 ? '[data-go="act/enter"]' : ''
      if (next) {
        focusFirst(this.drawer, next)
        document.activeElement?.scrollIntoView({block: 'nearest'})
      }
    }
    // The keypad already reports the next step and any incorrect entry.
    // Keep the controls fixed as digits are pressed.
    if (id === 'kill' && action === 'lift' && result.success && !this.s.testimony) return
    if (id === 'call' && action === 'play' && result.success) return
    if (!c.group || (c.group !== 'Keypad' && !result.success)) this.feedback(result)
  }
  relay(item: Agent | FileID) {
    if (blocked(this.s, 'atlas')) {
      this.hud.toast(this.s, 'Atlas blocked file transfers. Call him on channel 2.')
      return
    }
    if (!this.radio?.relay(item)) this.hud.toast(this.s, 'Wait for the reply. Then send it again.')
    else if (this.sound?.recording) this.sound.stopRecording()
  }
  hint() {
    const task = this.nav.hint(this.s)
    this.open(undefined)
    this.hud.toast(this.s, task.detail, 7)
  }
  key(code: string) {
    if (this.radio?.settling && !this.menu && code !== 'KeyP') return true
    if (this.status === 'opening' || this.status === 'epilogue') {
      if (['Escape', 'Enter'].includes(code)) this.skipFilm()
      else if (code === 'Space') this.go('playback')
      else if (code === 'KeyC') this.go('cc')
      else return false
      return true
    }
    if (this.status === 'outro' && code === 'Escape') {
      this.finish()
      return true
    }
    if (code === 'Escape') {
      this.back()
      return true
    }
    if (this.menu) {
      if (code === 'KeyP' && this.menu === 'pause') this.overlay(undefined)
      return code === 'KeyP'
    }
    if (this.status === 'home' && code === 'Enter') {
      if (document.activeElement instanceof HTMLButtonElement) return false
      this.launch()
      return true
    }
    if (this.status !== 'play') return false
    if (code === 'KeyV') {
      this.controls.speak(code)
      return true
    }
    if (code === 'KeyP') {
      this.overlay('pause')
      return true
    }
    if (code === 'KeyE' && this.panel === 'view' && this.closeUp?.prop === 'call') {
      this.go('play-file/call')
      return true
    }
    if (code === 'KeyE' && (this.panel === 'view' || this.panel === 'station' || this.panel === 'inspect')) {
      this.back()
      return true
    }
    if ((code === 'KeyM' && this.panel === 'map') || (code === 'KeyR' && this.panel === 'radio')) {
      this.open(undefined)
      return true
    }
    const command = (
      {
        KeyE: 'use',
        KeyR: 'radio',
        KeyM: 'map',
        KeyH: 'hint',
        KeyT: 'type',
        Enter: 'type',
        KeyX: 'interrupt',
        KeyQ: 'quick',
        Digit1: 'ch/ada',
        Digit2: 'ch/atlas',
        Digit3: 'ch/eve'
      } as Record<string, string>
    )[code]
    if (command) {
      this.go(command)
      return true
    }
    return false
  }
  go(action: string) {
    if (this.radio?.settling && !this.menu) return
    const [op, v, option] = action.split('/')
    switch (op) {
      case 'start':
        this.launch()
        break
      case 'fresh':
        this.start('begin')
        break
      case 'playback':
        this.film.toggle()
        break
      case 'cc':
        this.film.toggleTrack()
        break
      case 'skip-film':
        this.skipFilm()
        break
      case 'begin-shift':
        if (this.menu !== 'briefing' || this.status !== 'wait') break
        this.needsBriefing = false
        this.overlay(undefined)
        void this.begin()
        break
      case 'retry':
        if (this.loading) break
        selectPicture(this.pref, 'light')
        if (this.interrupted) {
          const {seed, intro} = this.interrupted
          this.interrupted = undefined
          this.seed = seed
          this.start('resume', intro === 'briefing', undefined, intro === 'watched')
        } else if (this.recovering) void this.prepare()
        else this.start('retry', this.needsBriefing, this.restoring, this.firstLine === afterFirstCall)
        break
      case 'bind': {
        const id = v as Command
        if (this.menu !== 'bindings' || !choices.includes(id)) break
        this.cancelBinding()
        const button = $(`[data-go="bind/${id}"]`, this.modal)
        button.focus()
        button.classList.add('assigning')
        this.binding = id
        text($('.binding-note', this.modal), 'Press a key for ' + commands[id] + '. Escape cancels.')
        break
      }
      case 'reset-keys':
        this.cancelBinding()
        this.pref.keys = standard()
        this.renderKeys()
        break
      case 'help':
      case 'settings':
      case 'pause':
      case 'quit':
      case 'bindings':
        this.overlay(op)
        break
      case 'fullscreen':
        void this.fullscreen()
        break
      case 'resume':
        this.overlay(undefined)
        break
      case 'back':
        this.back()
        break
      case 'home':
        this.interrupted = undefined
        markEntry()
        if (this.status === 'play' || this.recovering) {
          this.metrics.quit(this.s.t)
          this.discard()
        }
        this.dispose()
        this.enter('home')
        focusFirst(this.home)
        break
      case 'watch-ending':
        if (this.status === 'ending') this.showEndingFilm()
        break
      case 'report':
        this.finish()
        break
      case 'new':
        this.seed = anotherCase(this.seed)
        // A seeded link filters tab checkpoints on reload. Keep that link
        // in step with an explicit New Case, without adding a history entry.
        if (caseSeed(query.get('seed')) !== undefined) {
          query.set('seed', String(this.seed))
          window.history.replaceState(window.history.state, '', '?' + query + location.hash)
        }
        this.start('new_case')
        break
      case 'replay':
        this.start('replay')
        break
      case 'close':
        this.open(undefined)
        break
      case 'radio':
      case 'type':
        this.answerCaller()
        this.radioOpen(op === 'type')
        break
      case 'respond':
        if (this.menu || this.status !== 'play' || !isAgent(v) || !this.s.people[v].reprisal) break
        if (this.s.active !== v) this.radio?.tune(v, false)
        this.open('quick')
        break
      case 'quick':
        this.answerCaller()
        this.open('quick')
        break
      case 'say': {
        if (this.panel !== 'quick' || this.menu) break
        // A pointer can still be down on a line that has just expired.
        const said = replyFor(this.s, v)
        if (said && this.send(said)) this.open(undefined)
        break
      }
      case 'ch':
        if (isAgent(v)) this.tune(v)
        break
      case 'previous':
      case 'next':
        this.tune(agents[(agents.indexOf(this.s.active ?? 'ada') + (op === 'next' ? 1 : 2)) % 3])
        break
      case 'tab':
        this.radioOpen(false, v as RadioTab)
        break
      case 'relay':
        if (isFile(v) || isAgent(v)) this.relay(v)
        break
      case 'inspect':
        if (!this.menu && this.status === 'play' && isFile(v) && this.s.inventory.includes(v)) {
          this.item = {id: v, detail: option === 'detail', fromRadio: this.panel === 'radio' || !!this.item?.fromRadio}
          this.open('inspect')
        }
        break
      case 'play-file':
        if (!this.menu && (this.panel === 'inspect' && this.item?.id === v ||
            this.panel === 'view' && this.closeUp?.prop === 'call' && v === 'call') && (v === 'call' || v === 'echo')) {
          if (this.sound?.recording === v) this.sound.stopRecording()
          else {
            this.radio?.cancelPending()
            this.sound?.action(v, {success: true, message: '', cue: 'recorder'}, 'play')
          }
        }
        break
      case 'confront':
        if (!this.menu && this.panel === 'inspect' && this.item?.id === v && isFile(v) && this.s.inventory.includes(v)) {
          const clue = leverageFor(v)
          this.sound?.stopRecording()
          this.radio?.tune(clue.agent, false)
          this.send(clue.line)
        }
        break
      case 'echo-play':
        if (this.station === 'echo' && !this.s.ending) {
          this.radio?.cancelPending()
          this.sound?.action('echo', inspect(this.s, 'echo'), 'play')
        }
        break
      case 'stop-recording':
        this.sound?.stopRecording()
        break
      case 'interrupt':
        this.radio?.interrupt()
        this.sound?.stopRecording()
        break
      case 'map':
        this.open('map')
        break
      case 'station': {
        if (this.menu || !this.panel || this.panel === 'station' || this.status !== 'play' || this.s.ending) break
        const id = this.hud.reachable(this.s, this.w, this.pref.touch)
        if (id) this.inspectStation(id)
        break
      }
      case 'route': {
        const id = destination(this.s, v)
        if (id) this.markRoute(id)
        break
      }
      case 'unpin':
        if (this.panel === 'map' && isAgent(v) && option) {
          const m = this.s.people[v]
          if (m.mark === option) clearMark(this.s, v)
          else if (m.cluePin && clueTarget(m.cluePin) === option) clearClue(this.s, v)
          else break
          this.nav.update(this.s, this.pref.autoRoute, true)
          this.refresh()
        }
        break
      case 'clear':
        this.markRoute()
        break
      case 'hint':
        this.hint()
        break
      case 'use':
      case 'use-focus':
        this.use(op === 'use-focus')
        break
      case 'face':
        if (this.menu || this.panel !== 'station' || !isFile(this.station) || v !== 'use') break
        if (this.station === 'call' || this.station === 'echo') {
          if (this.sound?.recording === this.station) this.sound.stopRecording()
          else if (this.station === 'call') this.act('play')
          else this.go('echo-play')
          break
        }
        this.go('read-station')
        break
      case 'read-station': {
        if (this.menu || this.panel !== 'station') break
        const tools = this.drawer.querySelector<HTMLDetailsElement>('.station-tools>details')
        const record = tools?.querySelector<HTMLDetailsElement>('.clue-reading')
        if (tools && record) {
          tools.open = record.open = !(tools.open && record.open)
          if (tools.open) {
            focusFirst(record, 'summary')
            record.scrollIntoView({block: 'nearest'})
          } else focusFirst(this.drawer, '[data-go="read-station"]')
        }
        break
      }
      case 'act':
        this.act(v)
        break
    }
  }
  private returningToReport = false
  private showEndingFilm() {
    if (!this.s.ending) return
    this.returningToReport = this.status === 'ending'
    this.sound?.pause(true)
    this.enter('epilogue')
    const film = endingFilm(this.s.ending)
    this.metrics.openFilm(film, this.returningToReport)
    this.film.start(film)
  }
  private showReport(failed = false) {
    this.enter('ending')
    const error = $('[data-film-notice]', this.ending)
    show(error, failed)
    if (failed) text(error, 'The ending film couldn’t play. You can try again here.')
    focusFirst(this.ending, this.returningToReport ? '[data-go="watch-ending"]' : '.report-title h2')
    this.returningToReport = false
  }
  finish(watch = false) {
    if (this.status !== 'outro') return
    // Commit the result once. Playing or replaying a film must never
    // advance the comparison or rebuild the player's decision record.
    this.radio?.interrupt()
    show($('#view-report'), false)
    const current = shiftResult(this.s)
    this.ending.innerHTML = report(this.s, this.previousShift, current)
    this.previousShift = current.record
    this.ending.scrollTop = 0
    if (watch) this.showEndingFilm()
    else {
      if (this.s.ending) this.metrics.bypass(endingFilm(this.s.ending))
      this.showReport()
    }
  }
  tick(now: number) {
    requestAnimationFrame(t => this.tick(t))
    const delta = Math.max(0, (now - this.previous) / 1000)
    this.previous = now
    const dt = Math.min(0.15, delta)
    const active = !this.menu && this.status === 'play'
    this.fnKey.watch(active && this.pref.keys.KeyV === 'Fn' && document.hasFocus() && !document.hidden)
    const startYaw = this.w?.yaw
    this.controls.poll(dt)
    if (this.status === 'home') {
      this.titleRoom.frame(now, !!this.menu, this.pref.reduced)
      return
    }
    if (this.status === 'opening' || this.status === 'epilogue') this.film.updateProgress()
    if (this.menu || !this.camera || !this.radio || !this.sound || (!active && this.status === 'play')) return
    if (this.status === 'opening') {
      const video = this.film.media
      if (!this.loading && !this.error && !document.hidden && !video.paused && !video.seeking &&
          video.readyState === video.HAVE_ENOUGH_DATA) {
        const camera = this.camera
        if ((camera.renderer !== 'webgpu' || !camera.saturated) &&
            readyForRehearsal(video.duration - video.currentTime, now, this.lastFilmDraw)) {
          this.lastFilmDraw = now
          show(this.canvas)
          camera.resize()
          if (this.camera === camera && !camera.lost) this.draw(0)
        } else this.camera.pages.warm(now)
      }
      return
    }
    if (this.status === 'play') {
      this.hud.advance(delta)
      this.radio.advanceClock(delta)
      if (this.radio.settling) this.controls.clear()
      const move = this.controls.step(dt)
      const arrival = this.radio.arrival
      this.w.officeOnHold = arrival?.phone === 'office'
      if (!this.radio.settling) {
        this.w.step(dt, move, this.s.gates, startYaw)
        moveRoom(this.s, this.w.room)
      }
      this.radio.update()
      // The HUD cursor skips restored history. Even if a later promise
      // changes a vote back, the first vote change was always a no.
      for (let i = this.hud.pointer; i < this.s.log.length; i++) {
        const b = this.s.log[i]
        if (b.type === 'vote' && b.from) this.metrics.vote(b.from)
        if (b.type === 'evidence' && b.signal === 'picked') this.metrics.discovery()
      }
      this.hud.events(this.s)
      this.nav.update(this.s, this.pref.autoRoute)
      this.sound.update(this.w, this.radio.state)
      this.hud.audioStatus(this.s, this.sound.interrupted)
      if (this.s.t - this.savedAt >= 3) this.checkpoint()
      if (this.sizing === 'native' && this.camera.renderer === 'webgpu') {
        // Judge the picture players actually see, including a busy radio
        // and walks between rooms. A menu or lost focus interrupts the run.
        const watching = this.free && !this.loading && !this.s.ending && !document.hidden && document.hasFocus()
        if (this.timing.sample(delta, watching, !this.camera.saturated)) {
          this.camera.options.sizing = 'reduced'
          this.camera.resize()
          if (!this.camera) return
        }
      }
      this.sound.ring(arrival?.phone, arrival?.ring ?? 0)
      if (this.s.ending) {
        this.metrics.end(this.s.ending, this.s.t)
        this.epilogue = lastWords(this.s)
        this.enter('outro')
        show($('#view-report'))
      } else {
        this.refresh()
        this.hud.update(this.s, this.w, this.nav, this.pref)
        this.hud.captions(
          this.s,
          this.radio.state,
          this.sound.caption,
          this.pref,
          this.panel === 'radio' && this.radioTab === 'talk',
          this.sound.recording,
          this.sound.captionPosition,
          this.sound.announcement,
          this.free ? arrival?.answer : undefined,
          arrival?.phone && arrival.quiet && !this.radio.state.busy ? arrival.phone : undefined
        )
      }
    } else if (this.status === 'outro') {
      if (document.hidden) return
      this.endTime += dt
      this.radio.update()
      this.sound.update(this.w, this.radio.state)
      const final = this.epilogue
      const state = this.radio.state
      const streaming = !!state.streaming && state.from === final?.id
      if (final && (this.endTime > 0.65 || streaming)) {
        const caption = this.hud.speech
        const name = agentName(final.id)
        const line = streaming ? state.output : final.body
        const page = this.hud.flow.current(name, line, this.s.t + this.endTime, streaming, this.pref.captionSize)
        caption.style.setProperty('--accent', people[final.id].color)
        text($('strong', caption), name)
        text($('span', caption), page)
        text(this.hud.alert, line ? name + ' · ' + line : '')
        show(caption, !!line && (!streaming || state.written || this.pref.captions || this.pref.muted || !this.pref.audible || !this.pref.voice || !this.pref.master))
      }
      const duration = final ? Math.max(4.1, Math.min(11, 1.85 + final.body.length * 0.048)) :
        this.s.ending === 'released' ? 6.5 : 3.6
      const {busy, speaking} = this.radio.state
      // A stalled voice connection may not strand the report. Preserve
      // the full spoken decision when sound really is playing.
      const waitForReply = final && (this.radio.playing || this.endTime < 14 && (busy || speaking || streaming))
      if (this.endTime > duration && !waitForReply) {
        this.finish(true)
        return
      }
    } else if (this.status === 'ending') {
      if (!document.hidden) this.sound.update(this.w, this.radio.state)
      return
    } else return
    this.time += dt
    this.draw(dt, this.status === 'play')
  }
  draw(dt: number, interactive = false) {
    const r = this.radio!.state,
      low = this.pref.reduced
    const hold = this.controls.holding
    const pose = this.w.pose(low ? 0 : 1)
    const camera = this.camera!
    const inspecting = this.panel === 'view' || (this.panel === 'station' && isFile(this.station))
    const closeUp = this.closeUp?.frame(pose, this.lens, camera.w / camera.h, dt, inspecting, low)
    if (!closeUp && !inspecting) this.closeUp = undefined
    camera.draw({
      walking: this.w,
      frame: closeUp?.pose ?? pose,
      story: this.s,
      time: this.time,
      dt,
      emergency: this.status === 'play' ? emergencyLight(this.s.t, low) : 0,
      fov: closeUp?.fov ?? this.lens,
      focus: this.hud.focusID,
      station: this.station,
      inspectedFile: this.closeUp?.prop,
      path: this.nav.path,
      guide: this.nav.lights,
      endTime: this.endTime,
      tapeTime: this.sound?.tapeTime,
      phoneHold: this.radio?.arrival?.phone === 'office' ? (low ? .84 : this.radio.arrival.ring) : 0,
      phone: this.radio?.arrival?.phone,
      caller: this.radio?.arrival?.answer,
      writing:
        hold?.action === 'write' || hold?.action === 'copy'
          ? Math.min(1, Math.max(0, (performance.now() - hold.start) / 1000 / hold.duration))
          : 0,
      hold:
        hold?.action === 'pull'
          ? Math.min(hold.source === 'latched' ? 0.8 : 1, (performance.now() - hold.start) / 1000 / hold.duration)
          : 0,
      dialogue: r.output || r.speaking ? r.from : undefined,
      transmitting: r.listening,
      strength: r.level,
      lowMotion: low
    }, interactive)
  }
}
