import {choices, commands, glyph, labels, rebind, standard, type Command} from './keyboard.ts'
import {Film} from './film.ts'
import {Camera} from '../scene/camera.ts'
import {firstFrame} from '../scene/first-frame.ts'
import {Rig} from '../scene/set.ts'
import {agents, agentName, people, isAgent, stations, type Agent, type StationID} from '../../shared/site.ts'
import {Walking} from '../../shared/walk.ts'
import {newIncident, moveRoom, displayTime, remaining, stanceName} from '../../shared/story/core.ts'
import {shiftResult, type ShiftRecord} from './comparison.ts'
import {buttons, inspect, execute} from '../../shared/story/consoles.ts'
import {isFile, type FileID, type Story, type Act} from '../../shared/story/protocol.ts'
import {Radio, Sound, configure} from './services.ts'
import {Navigation, atlas, preview} from './navigation.ts'
import {preferences, save, caseSeed, randomSeed, anotherCase, configureGraphics, useFourK} from './preferences.ts'
import {$, text, show, controls, settings, paused, confirm, bindings, radioConsent} from './view.ts'
import {
  report,
  receiver,
  history,
  station,
  quick,
  replyFor,
  pendingFilter,
  lastWords,
  transferClock,
  type RadioTab
} from './screens.ts'
import {pick, ray, screenX} from './aim.ts'
import {Input, focusFirst} from './input.ts'
import {responses} from './responses.ts'
import {Instruments, phase, channelCue} from './hud.ts'

type Stage = 'home' | 'opening' | 'wait' | 'play' | 'outro' | 'ending'
type Menu = 'briefing' | 'help' | 'pause' | 'settings' | 'quit' | 'live' | 'bindings'
type Panel = 'station' | 'map' | 'radio' | 'quick'
const query = new URLSearchParams(location.search)
const talkHint = 'Hold Talk to speak. Release when you’re done.'

export class Client {
  pref = preferences()
  private pendingStart?: boolean
  private choseAudio = false
  seed = caseSeed(query.get('seed')) ?? randomSeed()
  status: Stage = 'home'
  menu?: Menu
  binding?: Command
  panel?: Panel
  station?: StationID
  private previewed?: StationID
  radioTab: RadioTab = 'talk'
  hud = new Instruments()
  controls: Input
  home = $('#home')
  opening = $('#opening')
  film = new Film(failed => this.skipFilm(failed))
  private needsBriefing = false
  load = $('#wait')
  stage = $('#stage')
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
  torch = false
  endTime = 0
  epilogue?: ReturnType<typeof lastWords>
  loading = false
  recovering = false
  generation = 0
  linked = false
  private checkingVoice = true
  draft: Partial<Record<Agent, string>> = {}
  origin?: HTMLElement
  error = ''
  constructor() {
    configureGraphics(this.pref, query)
    this.controls = new Input(this.pref, {
      free: () => this.free,
      go: act => this.go(act),
      pick: (x, y, touch) => {
        if (!this.free) return
        const {left, top, width, height} = this.canvas.getBoundingClientRect()
        const pose = this.w.pose(this.pref.reduced ? 0 : 1)
        const direction = ray(pose, this.lens, width, height, x - left, y - top)
        const id = pick(this.w, this.s, direction, touch, pose)
        if (id) this.use(true, id)
      },
      capture: code => this.bindKey(code),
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
      lose: () => {
        if (this.status === 'play' && !this.menu) this.overlay('pause')
        if (this.status === 'opening') this.film.pause()
      }
    })
    window.addEventListener('resize', () => {
      if (this.camera && this.w && this.status === 'play') {
        this.camera.resize()
        if (this.panel === 'station') this.dockStation()
        if (this.menu) this.draw(0)
      }
    })
    this.watchGraphics()
    document.addEventListener('fullscreenchange', () => this.fullscreenControl())
    this.modal.addEventListener('input', e => this.preference(e))
    // Scrolling the directory beneath a stationary mouse can fire pointerover.
    // Only real motion or a press should override a keyboard or pad preview.
    for (const event of ['focusin', 'pointermove', 'pointerdown'])
      this.drawer.addEventListener(event, e => {
        if (this.panel !== 'map' || !(e.target instanceof Element)) return
        const action = e.target.closest<HTMLElement>('[data-go]')?.dataset.go
        const id = action?.startsWith('route/') ? (action.slice(6) as StationID) : undefined
        if (event !== 'pointermove' || id !== this.previewed) this.preview(id)
      })
    this.drawer.addEventListener('pointerleave', () => this.preview())
    this.drawer.addEventListener('submit', e => {
      e.preventDefault()
      const field = $<HTMLInputElement>('#message input')
      const line = field.value.trim()
      if (line && this.send(line, this.restoreDraft)) {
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
    void this.capability()
    requestAnimationFrame(t => this.tick(t))
  }
  watchGraphics() {
    const canvas = this.canvas
    canvas.addEventListener(
      'webglcontextlost',
      e => {
        e.preventDefault()
        if (canvas !== this.canvas) return
        // The old graphics context can take seconds to come back, or never
        // recover. Keep incident, walking, navigation and radio state in memory.
        ++this.generation
        // Also cancel in-flight texture requests and close decoded bitmaps.
        // Those resources outlive a discarded WebGL context.
        this.camera?.dispose()
        this.camera = undefined
        this.loading = false
        const replacement = canvas.cloneNode(false) as HTMLCanvasElement
        canvas.replaceWith(replacement)
        this.canvas = this.controls.canvas = replacement
        this.watchGraphics()
        if (this.status === 'outro') {
          this.finish()
          return
        }
        if (this.status === 'ending' || this.status === 'home') return
        if (this.status === 'play') {
          this.recovering = true
          this.controls.clear()
          this.radio?.pause(true)
          this.sound?.pause(true)
        }
        this.failed(
          this.recovering
            ? 'Graphics interrupted. Your shift is paused.'
            : 'Graphics interrupted. Start in compact mode.'
        )
      },
      {once: true}
    )
  }
  fullscreenControl() {
    const button = $('[data-go="fullscreen"]', this.modal)
    if (!button) return
    show(button, !!document.fullscreenEnabled)
    show($('.display-note', this.modal), false)
    text(button, document.fullscreenElement ? 'Exit full screen' : 'Enter full screen')
  }
  async fullscreen() {
    if (!document.fullscreenEnabled) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      const note = $('.display-note', this.modal)
      if (note) {
        text(note, 'Full screen is unavailable in this window.')
        show(note)
      }
    }
  }
  updateVoiceChoice() {
    if(this.menu!=='live')return
    const option=$<HTMLButtonElement>('[data-go="online"]',this.modal)
    option.disabled=this.checkingVoice
    text($('span',option), this.checkingVoice?'Connecting…':this.linked?'Live voice':'Retry voice')
    if(!this.checkingVoice && !this.linked)text($('.consent-note',this.modal),'Voice unavailable. Check the connection to the game server.')
    else text($('.consent-note',this.modal),radioConsent)
  }
  async capability() {
    this.checkingVoice=true
    this.updateVoiceChoice()
    this.linked = await Radio.available().catch(() => false)
    this.checkingVoice=false
    this.updateVoiceChoice()
    this.hud.server = this.linked
    show($('#voice-toggle'), this.linked)
    if (this.menu === 'settings') this.onlineSettings()
  }
  onlineSettings() {
    const input = $<HTMLInputElement>('input[name="online"]', this.modal)
    if (!input) return
    input.disabled = !this.linked && !this.pref.online
    text(
      $('em', input.closest('label')!),
      input.disabled ? 'Live service is unavailable. All cases support local text.' : radioConsent
    )
  }
  get free() {
    return this.status === 'play' && !this.menu && !this.panel
  }
  enter(stage: Stage) {
    this.status = stage
    document.body.dataset.stage = stage
    const playing = stage === 'play'
    show(this.home, stage === 'home')
    show(this.opening, stage === 'opening')
    show(this.load, stage === 'wait')
    show(this.canvas, playing || stage === 'outro')
    show(this.ending, stage === 'ending')
    if (playing) show(this.hud.root)
    else this.hud.hide()
    if (!playing) {
      this.controls.clear()
      this.controls.unlock()
      this.overlay(undefined)
      this.open(undefined)
    }
  }
  start(film: boolean, needsBriefing = false) {
    if (this.loading) return
    this.needsBriefing = needsBriefing
    this.dispose()
    this.ending.replaceChildren()
    this.epilogue = undefined
    if (this.previousShift?.seed !== this.seed) this.previousShift = undefined
    this.incident = newIncident(this.seed)
    this.time = this.endTime = 0
    this.torch = false
    this.draft = {}
    this.lastChange = ''
    this.error = ''
    this.hud.reset()
    this.radio = new Radio(this.s, {
      online: this.pref.online,
      audible: this.pref.audible,
      onState: state => {
        if (state.listening) this.hud.dismiss(talkHint)
      },
      onChange: () => {
        this.lastChange = ''
      }
    })
    this.sound = new Sound(this.s, this.pref)
    this.applyPreferences()
    void this.sound.enable()
    void this.radio.enable()
    this.enter(film ? 'opening' : 'wait')
    if (film) this.film.start()
    void this.prepare()
  }
  async prepare() {
    const generation = ++this.generation
    this.loading = true
    this.error = ''
    show($('#recovery'), false)
    const progress = (v: number, message: string) => {
      if (generation !== this.generation) return
      text(this.stage, `${message} · ${Math.round(v * 100)}%`)
      $<HTMLProgressElement>('#load').value = v
    }
    progress(0, 'Opening Kestrel')
    try {
      const fourK = useFourK(this.pref)
      if (this.camera?.q !== this.pref.quality || !!this.camera.options?.fourK !== fourK) {
        this.camera?.dispose()
        this.camera = undefined
      }
      if (!this.camera) {
        const camera = await Camera.ready(this.canvas, this.pref.quality, progress, {
          fourK, direct: this.status === 'wait' && !this.recovering
        })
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
        this.nav = new Navigation(this.w)
      }
      await Promise.all([
        document.fonts.load('500 18px "IBM Plex Mono"'),
        document.fonts.load('600 21px "Chakra Petch"')
      ])
      if (generation !== this.generation) return
      this.camera.resize()
      this.draw(0.016)
      await firstFrame(this.camera.gl, () => generation === this.generation)
      if (generation !== this.generation) return
      progress(1, 'Ready')
      this.loading = false
      if (this.recovering) {
        this.recovering = false
        this.enter('play')
        this.overlay('pause')
        this.draw(0)
      } else if (this.status === 'wait') this.begin()
    } catch (err) {
      if (generation !== this.generation) return
      this.loading = false
      this.failed(err instanceof Error ? err.message : 'Unable to load the facility.')
    }
  }
  failed(message: string) {
    this.error = message
    text(this.stage, message)
    show($('#recovery'))
    text($('[data-go="retry"]', this.load), this.recovering ? 'Resume in compact mode' : 'Retry in compact mode')
    text($('[data-go="home"]', this.load), this.recovering ? 'End shift' : 'Main menu')
    if (this.status === 'opening') return
    if (!this.recovering) this.dispose()
    this.enter('wait')
    focusFirst(this.load)
  }
  skipFilm(failed = false) {
    if (this.status !== 'opening') return
    this.needsBriefing = failed
    this.enter('wait')
    this.film.stop()
    if (this.error) this.failed(this.error)
    else if (!this.loading) this.begin()
  }
  begin() {
    // Keep both the ten-minute clock and Ada's first call behind an explicit
    // start if the player requested the film but couldn't watch it.
    if (this.needsBriefing) {
      this.overlay('briefing')
      return
    }
    this.enter('play')
    this.canvas.focus({preventScroll: true})
    this.camera!.resize()
    this.radio!.tune('ada')
    this.previous = performance.now()
    this.hud.toast(this.s, 'Convince two systems to withdraw.', 7)
    if (document.hidden) this.overlay('pause')
  }
  dispose() {
    this.recovering = false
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
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) return
    const k = el.name
    if (k === 'seed') {
      const n = caseSeed(el.value)
      el.setCustomValidity(n === undefined ? 'Enter a number from 0 to 4294967295.' : '')
      if (n !== undefined) this.seed = n
      return
    }
    if (!(k in this.pref)) return
    const value =
      el instanceof HTMLSelectElement ? el.value : el.type === 'checkbox' ? el.checked : el.valueAsNumber
    Object.assign(this.pref, {[k]: value})
    if (k === 'online') this.radio?.setOnline(this.pref.online)
    if (k === 'quality') {
      const toggle = $<HTMLInputElement>('input[name="fourK"]', this.modal)
      toggle.disabled = this.pref.quality !== 'high' || this.status === 'play'
      toggle.checked = useFourK(this.pref)
    }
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
    document.body.toggleAttribute('data-live',p.online)
    const live = $('#voice-toggle')
    live.setAttribute('aria-pressed', String(p.online))
    text($('span', live), p.online ? 'Voice on' : 'Live voice')
    this.film.configure(p)
    labels(this.hud.root, p.keys)
    configure(this.sound, this.radio, p)
  }
  overlay(next?: Menu) {
    const previous = this.menu,
      playing = this.status === 'play'
    if (previous === next) return
    if (!previous) this.origin = document.activeElement as HTMLElement
    this.binding = undefined
    this.menu = next
    this.controls.clear()
    this.controls.unlock()
    this.home.inert = !!next
    this.drawer.inert = !!next
    this.hud.root.inert = !!next || !!this.panel
    show(this.modal, !!next)
    document.body.toggleAttribute('data-menu', !!next)
    if (next) {
      if (playing && !previous) {
        this.camera?.portraits.suspend()
        this.radio?.pause(true)
        this.sound?.pause(true)
      }
      this.modal.innerHTML =
        next === 'pause'
          ? paused(this.s)
          : next === 'help' || next === 'briefing'
            ? controls(this.pref.touch, this.pref.keys, next === 'briefing' ? 'briefing' : playing ? this.s : undefined)
            : next === 'bindings'
              ? bindings(this.pref.keys)
              : next === 'settings'
                ? settings(this.pref, this.seed, playing)
                : confirm(next)
      focusFirst(this.modal, '.scroll button,.scroll input,.scroll select')
      if (next === 'help') focusFirst(this.modal, '.close')
      if (next === 'briefing') focusFirst(this.modal, '[data-go="begin-shift"]')
      if (next === 'live') {
        this.updateVoiceChoice()
        focusFirst(this.modal, '[data-go="online"]:enabled')
      }
      if (next === 'settings') {
        this.onlineSettings()
        this.fullscreenControl()
        if (previous === 'bindings') $('[data-go="bindings"]', this.modal).focus()
        else focusFirst(this.modal, 'input:enabled')
      }
    } else {
      this.modal.innerHTML = ''
      if (playing) {
        this.radio?.pause(false)
        this.sound?.pause(false)
        void this.sound?.enable()
        void this.radio?.enable()
        this.previous = performance.now()
        this.lastChange = ''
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
      if (this.menu === 'settings') {
        const seed = $<HTMLInputElement>('input[name="seed"]', this.modal)
        if (seed && !seed.reportValidity()) return
      }
      if (this.menu==='live') this.pendingStart=undefined
      const resume = this.menu === 'pause' || this.menu === 'live' || this.status !== 'play'
      this.overlay(resume ? undefined : 'pause')
    } else if (this.panel === 'quick') this.open('radio')
    else if (this.panel) this.open(undefined)
    else if (this.status === 'play') this.overlay('pause')
  }
  open(panel?: Panel, focus = false) {
    if (panel && this.status !== 'play') return
    this.controls.clear()
    this.controls.unlock()
    if (this.status === 'play' && this.station === 'recorder' && panel !== 'station') {
      const reminder = pendingFilter(this.s)
      if (reminder) this.hud.toast(this.s, reminder, 6)
    }
    this.panel = panel
    this.previewed = undefined
    if (panel !== 'station') this.station = undefined
    this.hud.root.inert = !!panel || !!this.menu
    document.body.dataset.panel = panel ?? ''
    if (panel !== 'station') document.body.removeAttribute('data-station-left')
    show(this.drawer, !!panel)
    if (!panel) {
      this.drawer.innerHTML = ''
      this.markup = ''
      if (this.free) this.canvas.focus({preventScroll: true})
      return
    }
    this.nav.update(this.s, this.pref.autoRoute, true)
    this.drawer.innerHTML = this.markup = this.panelMarkup()
    if (panel === 'station') this.dockStation()
    labels(this.drawer, this.pref.keys)
    this.lastChange = this.change()
    if (panel === 'station' || panel === 'map') this.sound?.ui('open')
    this.syncDraft()
    if (focus) focusFirst(this.drawer, 'input')
    else focusFirst(this.drawer)
  }
  // Only choose a side on approach or resize. A reply, a changed vote or
  // breathing motion must never move the button under the player's hand.
  dockStation() {
    const sheet = this.drawer.querySelector<HTMLElement>('.terminal')
    if (!sheet || !this.station) return
    const {width, height} = this.canvas.getBoundingClientRect()
    const pose = this.w.pose(this.pref.reduced ? 0 : 1)
    const x = screenX(pose, this.lens, width, height, stations[this.station].p)
    // Keep a margin around the control for its moving parts and lamps.
    const rightEdge = width - sheet.offsetWidth - Math.min(32, width * 0.02)
    const left = x !== undefined && x > Math.max(width * 0.52, rightEdge - width * 0.1)
    document.body.toggleAttribute('data-station-left', left)
  }
  preview(id?: StationID) {
    if (this.panel !== 'map' || !this.nav) return
    this.previewed = id
    const route = preview(this.s, this.nav, id)
    text($('#route-label'), route.label)
    text($('#route-hint'), route.hint)
    $('#line').setAttribute('points', route.route)
    for (const marker of this.drawer.querySelectorAll<HTMLElement>('.marker')) {
      marker.classList.toggle('highlighted', marker.dataset.id === route.target)
    }
  }
  panelMarkup() {
    if (this.panel === 'station' && this.station) return station(this.s, this.station)
    if (this.panel === 'map') return atlas(this.s, this.nav)
    if (this.panel === 'quick') return quick(this.s)
    return receiver(this.s, this.radioTab, this.pref.online, this.linked)
  }
  syncDraft() {
    if (this.panel !== 'radio' || this.radioTab !== 'talk') return
    const transcript = $('.transcript', this.drawer)
    transcript.scrollTop = transcript.scrollHeight
    $<HTMLInputElement>('#message input').value = this.draft[this.s.active ?? 'ada'] ?? ''
  }
  change() {
    const s = this.s,
      m = s.people[s.active ?? 'ada']
    return [
      s.log.length,
      ...agents.map(id => s.people[id].stance + Number(s.people[id].petition)),
      m.history.length,
      s.active,
      s.inventory.length,
      s.audit,
      s.sequence.join(''),
      s.trial.join(''),
      s.transfer?.until,
      s.feed,
      this.pref.online
    ].join(':')
  }
  refresh() {
    if (!this.panel) return
    const tag = this.change()
    if (
      tag !== this.lastChange &&
      !this.controls.holding &&
      !this.controls.pending.size &&
      this.controls.ptt === undefined
    ) {
      this.lastChange = tag
      if (this.panel === 'radio' && this.radioTab === 'talk') {
        const transcript = $('.transcript', this.drawer)
        const pinned = transcript.scrollHeight - transcript.clientHeight - transcript.scrollTop < 50
        transcript.innerHTML = history(this.s)
        if (pinned) transcript.scrollTop = transcript.scrollHeight
      } else {
        const markup = this.panelMarkup()
        if (this.markup !== markup) this.rebuild(markup)
      }
    }
    if (this.panel === 'station') {
      const stop = $('[data-go="stop-recording"]', this.drawer)
      if (stop) show(stop, this.sound?.recording === this.station)
      if (this.station === 'power') {
        const clock = $('.feed-request time', this.drawer)
        if (clock) text(clock, transferClock(this.s))
      }
    }
    if (this.panel === 'radio') {
      const state = this.radio!.state
      text($('.phase', this.drawer), phase(state))
      const meter = $('.meter', this.drawer)
      meter.classList.toggle('talk', state.listening)
      meter.style.setProperty('--signal-level', String(Math.min(1, state.level * 1.3)))
      const a = this.s.active ?? 'ada'
      text($('.tuning small', this.drawer), stanceName(this.s.people[a].stance))
      text(
        $('.file-count', this.drawer),
        String(this.s.inventory.length + agents.filter(id => this.s.people[id].message).length)
      )
      const call = $('[data-go="ptt"]', this.drawer)
      if (call) text(call, state.listening ? 'Release to finish' : 'Hold to talk')
      const cue = $('.cue-notice', this.drawer)
      if (cue) {
        const words = channelCue(this.s, state)
        text(cue, words)
        show(cue, !!words)
      }
    }
    const clock = $('.panel-time', this.drawer)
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
    if (this.panel === 'radio' || this.panel === 'quick') this.open('radio')
  }
  radioOpen(type = false, tab: RadioTab = 'talk') {
    if (!this.s.active) this.tune('ada')
    this.radioTab = tab
    this.open('radio', type)
  }
  talk(on: boolean, cancelled = false) {
    if (!on) {
      void this.radio?.talk(false, cancelled)
      return
    }
    if (this.status !== 'play' || this.menu) return
    if (!this.linked && !this.pref.online) {
      this.hud.toast(this.s, 'Live radio unavailable. Type or choose a quick reply.')
      this.radioOpen(true)
      return
    }
    if (!this.pref.online) {
      this.overlay('live')
      return
    }
    if (!this.s.active) this.tune('ada')
    void this.radio?.talk(true)
  }
  // Forced pauses can interrupt a live typed turn before it reaches the
  // story. Preserve it privately, without retrying or replacing newer edits.
  private restoreDraft = (id: Agent, words: string) => {
    if (!this.incident || this.s.ending || this.draft[id] !== undefined) return
    const input = this.s.active === id ? this.drawer.querySelector<HTMLInputElement>('#message input') : null
    if (input?.value) return
    this.draft[id] = words
    if (input) input.value = words
    this.hud.toast(this.s, `Unsent message saved in ${agentName(id)}’s channel.`)
  }
  send(line: string, restore?: (id: Agent, words: string) => void) {
    const ok = this.radio?.send(line, restore)
    if (!ok) this.hud.toast(this.s, 'Radio busy. Interrupt or wait for the reply.')
    return ok
  }
  get lens() {
    return this.pref.fov + (innerWidth < innerHeight ? 12 : 0)
  }
  use(quiet = false, hit?: StationID) {
    if (!this.free) return
    const id = hit ?? this.hud.reachable(this.s, this.w, this.pref.touch)
    if (!id) {
      if (!quiet) this.hud.toast(this.s, 'Move closer and face a station. Open the floor plan to find one.')
      return
    }
    this.station = id
    if (id === 'recorder') this.hud.dismiss(pendingFilter(this.s))
    if (id === 'echo') this.radio?.interrupt()
    const response = inspect(this.s, id)
    this.sound?.action(id, response)
    this.nav.reached(this.s, id)
    this.open('station')
    if (response.changed && isFile(id) && this.s.inventory.includes(id)) this.feedback(response)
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
    if (id === 'call' && action === 'play') this.radio?.interrupt()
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
    if (action === 'lift' && result.success && this.pref.confirmTap)
      this.feedback({...result, message: 'Cover open. The switch needs two presses.'})
    else if (!c.group || !result.success) this.feedback(result)
  }
  relay(item: Agent | FileID) {
    if (this.radio?.relay(item)) this.radioOpen()
    else this.hud.toast(this.s, 'Wait for the current reply, then send again.')
  }
  hint() {
    const task = this.nav.hint(this.s)
    this.open(undefined)
    this.hud.toast(this.s, task.detail, 7)
  }
  key(code: string) {
    if (this.status === 'opening') {
      if (['Escape', 'Enter'].includes(code)) this.skipFilm()
      else if (code === 'Space') this.go('playback')
      else if (code === 'KeyC') this.go('cc')
      else return false
      return true
    }
    if (this.status === 'outro' && ['Escape', 'Space', 'Enter'].includes(code)) {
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
      this.go('start')
      return true
    }
    if (this.status !== 'play') return false
    if(this.free && !this.pref.online && /^Digit[456]$/.test(code) && !this.hud.responses.root.hidden){
      const button=this.hud.responses.root.querySelectorAll('button')[Number(code[5])-4]
      if(button && getComputedStyle(button).display!=='none')button.click()
      return true
    }
    if (code === 'KeyV') {
      this.controls.speak(code)
      return true
    }
    if (code === 'KeyP') {
      this.overlay('pause')
      return true
    }
    if (code === 'KeyE' && this.panel === 'station') {
      this.open(undefined)
      return true
    }
    if ((code === 'KeyM' && this.panel === 'map') || (code === 'KeyR' && this.panel === 'radio')) {
      this.open(undefined)
      return true
    }
    const command = (
      {
        KeyE: 'use',
        KeyF: 'lamp',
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
    const [op, v] = action.split('/')
    switch (op) {
      case 'start':
      case 'skip-intro':
        if(!this.pref.online && !this.choseAudio && (this.linked || this.checkingVoice)) {
          this.pendingStart=op==='start'
          this.overlay('live')
          break
        }
        this.start(op === 'start')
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
        this.begin()
        break
      case 'retry':
        if (this.loading) break
        this.pref.quality = 'compact'
        if (this.recovering) void this.prepare()
        else this.start(false, this.needsBriefing)
        break
      case 'live':
        if (!this.linked) {
          this.hud.toast(this.s, 'Live radio unavailable. Type or choose a quick reply.')
          void this.capability()
          break
        }
        this.overlay('live')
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
      case 'random': {
        this.seed = anotherCase(this.seed)
        const field = $<HTMLInputElement>('input[name="seed"]')
        field.value = String(this.seed)
        field.setCustomValidity('')
        break
      }
      case 'voice-toggle':
        if (this.pref.online) {
          this.pref.online = false
          this.applyPreferences()
        } else this.overlay('live')
        break
      case 'online':
      case 'local':
        if(op==='online' && !this.linked){void this.capability();break}
        this.pref.online = op === 'online'
        if(this.pref.online){
          this.pref.audible=true
          this.pref.muted=false
          if(!this.pref.voice)this.pref.voice=1
          if(!this.pref.master)this.pref.master=.85
        }
        this.radio?.setOnline(this.pref.online)
        this.applyPreferences()
        this.overlay(undefined)
        this.choseAudio=true
        if (this.status === 'home') {
          const requested=this.pendingStart
          this.pendingStart=undefined
          if(requested!==undefined)this.start(requested)
          break
        }
        if (this.panel === 'radio') this.radioOpen(op === 'local')
        else if (op === 'local') this.radioOpen(true)
        else this.hud.toast(this.s, talkHint)
        break
      case 'resume':
        this.overlay(undefined)
        break
      case 'back':
        this.back()
        break
      case 'home':
        this.dispose()
        this.enter('home')
        focusFirst(this.home)
        break
      case 'report':
        this.finish()
        break
      case 'new':
        this.seed = anotherCase(this.seed)
        this.start(false)
        break
      case 'replay':
        this.start(false)
        break
      case 'close':
        this.open(undefined)
        break
      case 'radio':
      case 'type':
        this.radioOpen(op === 'type')
        break
      case 'quick':
        this.open('quick')
        break
      case 'answer': {
        if (!this.free || this.pref.online || !this.s.active || this.radio?.state.listening) break
        const active=responses(this.s).some(row=>row.action===action)
        const line = active && replyFor(this.s,v)
        if(line && this.send(line))this.canvas.focus({preventScroll:true})
        break
      }
      case 'say': {
        if (this.panel !== 'quick' || this.menu) break
        // A pointer can still be down on a line that has just expired.
        const said = replyFor(this.s, v)
        if (said && this.send(said)) this.radioOpen()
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
      case 'echo-play':
        if (this.station === 'echo' && !this.s.ending) {
          this.radio?.interrupt()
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
      case 'route':
        this.nav.mark(this.s, v as StationID)
        this.open(undefined)
        break
      case 'clear':
        this.nav.mark(this.s, undefined)
        this.open(undefined)
        break
      case 'hint':
        this.hint()
        break
      case 'lamp':
        this.torch = !this.torch
        this.sound?.ui('lamp')
        break
      case 'use':
      case 'use-focus':
        this.use(op === 'use-focus')
        break
      case 'act':
        this.act(v)
        break
    }
  }
  finish() {
    if (this.status !== 'outro') return
    this.radio?.interrupt()
    show($('#view-report'), false)
    const current = shiftResult(this.s)
    this.ending.innerHTML = report(this.s, this.previousShift, current)
    this.previousShift = current.record
    this.enter('ending')
    this.ending.scrollTop = 0
    focusFirst(this.ending, 'button')
  }
  tick(now: number) {
    requestAnimationFrame(t => this.tick(t))
    const delta = Math.max(0, (now - this.previous) / 1000)
    this.previous = now
    const dt = Math.min(0.15, delta)
    const active = !this.menu && this.status === 'play'
    const startYaw = this.w?.yaw
    this.controls.poll(dt)
    if (this.menu || !this.camera || !this.radio || !this.sound || (!active && this.status === 'play')) return
    if (this.status === 'opening') {
      const video = this.film.media
      if (!this.loading && !this.error && !document.hidden && !video.paused && !video.seeking &&
          video.readyState === video.HAVE_ENOUGH_DATA) this.camera.pages.warm(now)
      return
    }
    if (this.status === 'play') {
      this.radio.advanceClock(delta)
      const move = this.controls.step(dt)
      this.w.step(dt, move, this.s.gates, startYaw)
      moveRoom(this.s, this.w.room)
      this.radio.update()
      this.hud.events(this.s)
      this.nav.update(this.s, this.pref.autoRoute)
      this.sound.update(this.w, this.radio.state)
      if (this.s.ending) {
        this.epilogue = lastWords(this.s)
        this.enter('outro')
        show($('#view-report'))
      } else {
        this.refresh()
        this.hud.update(this.s, this.w, this.nav, this.radio.state, this.torch, this.pref)
        this.hud.captions(
          this.s,
          this.radio.state,
          this.sound.caption,
          this.pref,
          this.panel === 'radio' && this.radioTab === 'talk',
          this.sound.recording,
          this.sound.captionPosition
        )
      }
    } else if (this.status === 'outro') {
      this.endTime += delta
      this.radio.update()
      this.sound.update(this.w, this.radio.state)
      const final = this.epilogue
      if (final && this.endTime > 0.65) {
        const caption = this.hud.speech
        const name = agentName(final.id)
        const page = this.hud.flow.current(name, final.body, this.s.t + this.endTime, false, this.pref.captionSize)
        caption.style.setProperty('--accent', people[final.id].color)
        text($('strong', caption), name)
        text($('span', caption), page)
        text(this.hud.alert, name + ' · ' + final.body)
        show(caption)
      }
      const duration = final ? Math.max(4.1, Math.min(11, 1.85 + final.body.length * 0.048)) : 3.6
      const {busy, speaking} = this.radio.state
      const waitForReply = final && this.endTime < 15 && (busy || speaking)
      if (this.endTime > duration && !waitForReply) {
        this.finish()
        return
      }
    } else if (this.status === 'ending') {
      this.sound.update(this.w, this.radio.state)
      return
    } else return
    this.time += dt
    this.draw(dt)
  }
  draw(dt: number) {
    const r = this.radio!.state,
      low = this.pref.reduced
    const hold = this.controls.holding
    this.camera!.draw({
      walking: this.w,
      frame: this.w.pose(low ? 0 : 1),
      story: this.s,
      time: this.time,
      dt,
      torch: this.torch,
      fov: this.lens,
      focus: this.hud.focusID,
      station: this.station,
      path: this.nav.path,
      guide: this.nav.lights,
      endTime: this.endTime,
      tapeTime: this.sound?.tapeTime,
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
    })
  }
}
