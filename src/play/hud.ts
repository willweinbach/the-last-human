import {CaptionFlow} from './captions.ts'
import {aimTilt, inReach, nearDiscovery} from './aim.ts'
import {Minimap, minimapMarkup} from './minimap.ts'
import {people, agentName, stations, type StationID} from '../../shared/site.ts'
import {displayTime, remaining} from '../../shared/story/core.ts'
import {isFile, LIMIT, type Story, type Beat} from '../../shared/story/protocol.ts'
import {propName, type Readable} from '../../shared/room-notes.ts'
import {discoveryFor} from '../../shared/story/discovery.ts'
import {titleCase} from '../../shared/title-case.ts'
import type {Navigation} from './navigation.ts'
import {voiceReady, type RadioState} from '../../shared/radio/wire.ts'
import {labels} from './keyboard.ts'
import type {Preferences} from './preferences.ts'
import type {Walking} from '../../shared/walk.ts'
import {$, key, show, text, channel} from './view.ts'
import {reprisalPanel, updateReprisals} from './reprisals.ts'

const icon = (path: string) =>
  `<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${path}"/></svg>`
const pause = icon('M6 3v14m8-14v14')
const radio = icon('M3 7h14v10H3ZM5 7l8-5M6 11h4m-4 3h4m3-1.5h2')

export class Instruments {
  root = $('#hud')
  time: HTMLElement
  reprisals: HTMLElement
  focus: HTMLElement
  talk: HTMLButtonElement
  channelStatus: HTMLElement
  minimap: Minimap
  speech = $('#speech')
  flow = new CaptionFlow(this.speech)
  notice = $('#notice')
  alert = $('#alert')
  until = 0
  // Reading time advances only during an active shift. The deadline can
  // run twice as fast or jump after a reprisal, but the reader never has to.
  private readingTime = 0
  lastNotice = ''
  lastCaption = ''
  private progressive = ''
  pointer = 0
  focusID?: StationID
  focusedItem?: Readable
  voiceNotice = ''
  constructor() {
    this.root.innerHTML = `
    <div class="north">
      <div class="timer"><time>${displayTime(LIMIT)}</time></div>
      <div class="hud-controls">
        <button class="touch-radio" data-go="radio" aria-label="Radio">${radio}</button>
        <button data-go="pause" aria-label="Pause" data-shortcut="P">${pause}</button>
      </div>
    </div>
    ${reprisalPanel}
    <div id="prompt" hidden></div>
    <span id="dot" aria-hidden="true"></span>
    <button id="hud-talk" type="button" data-go="ptt" data-shortcut="V">${key('V')} <span>Talk to Ada</span></button>
    <span class="sr" id="channel-status" role="status" aria-atomic="true"></span>
    <div id="pad-manual" class="code">A Use &nbsp; X Radio &nbsp; Y Map &nbsp; LT Lead &nbsp; <span>RT Hold to talk</span></div>
    <div id="pad" aria-label="Movement stick"><i></i></div>
    ${minimapMarkup}`
    this.time = $('.timer time')
    this.reprisals = $('.reprisals', this.root)
    this.focus = $('#prompt')
    this.talk = $('#hud-talk', this.root)
    this.channelStatus = $('#channel-status', this.root)
    this.minimap = new Minimap($('#minimap', this.root))
  }
  reset() {
    this.flow = new CaptionFlow(this.speech)
    text(this.time, displayTime(LIMIT))
    this.time.style.removeProperty('--clock-remaining')
    text(this.notice, '')
    text(this.alert, '')
    text($('strong', this.speech), '')
    text($('span', this.speech), '')
    this.pointer = 0
    this.focusID = undefined
    this.focusedItem = undefined
    this.lastNotice = ''
    this.lastCaption = ''
    this.progressive = ''
    this.voiceNotice = ''
    this.until = 0
    this.readingTime = 0
    show(this.notice, false)
    show(this.reprisals, false)
    show(this.speech, false)
    show(this.focus, false)
  }
  hide() {
    show(this.root, false)
    show(this.speech, false)
    show(this.notice, false)
  }
  advance(seconds: number) {
    if (seconds > 0 && Number.isFinite(seconds)) this.readingTime += seconds
  }
  toast(_s: Story, words: string, duration = 4) {
    text(this.notice, words)
    this.until = this.readingTime + duration
    show(this.notice)
  }
  dismiss(words?: string) {
    if (!words || this.notice.textContent !== words) return
    this.until = 0
    show(this.notice, false)
    text(this.notice, '')
  }
  event(s: Story, b: Beat) {
    if (b.signal === 'danger' && s.safety) return
    const from = b.from ? agentName(b.from) + ' · ' : ''
    if (b.signal === 'clue-pin' && isFile(b.target)) {
      this.toast(s, from + discoveryFor(b.target).name + ' marked on your map.', 5)
      return
    }
    if (b.signal === 'reprisal-warning' || b.signal === 'reprisal-start') {
      // A broken promise can trigger a warning at a station, too. Only
      // show the temporary message where there is no persistent timer.
      const panel = document.body.dataset.panel
      if (panel === 'station' || panel === 'map' || panel === 'inspect') this.toast(s, from + b.text)
      return
    }
    switch (b.type) {
      case 'pledge':
        this.toast(s, from + (b.signal && b.signal !== 'released' ? `${titleCase(b.signal)} · ${b.text}` : b.text), 5)
        break
      case 'alert':
      case 'door':
      case 'clock':
      case 'action':
      case 'vote':
        this.toast(s, from + b.text)
        break
      case 'change':
        if (b.signal === 'digit') this.toast(s, b.text)
        else if (b.signal === 'power' || b.signal === 'reprisal-end') this.toast(s, from + b.text)
        break
      case 'stance':
        if (b.signal?.startsWith('argument-')) this.toast(s, b.text, 3)
        break
    }
  }
  events(s: Story) {
    while (this.pointer < s.log.length) {
      const b = s.log[this.pointer++]
      const next = s.log[this.pointer]
      // A withdrawal can unlock a shortcut in the same tick. The door
      // would otherwise replace the vote before a single frame is drawn.
      if (b.type === 'vote' && next?.type === 'door' && next.signal === 'open' && next.from === b.from && next.at === b.at) {
        this.pointer++
        this.event(s, {...b, text: b.text + ' ' + next.text})
      } else this.event(s, b)
    }
  }
  channel(s: Story, r: RadioState, p: Preferences) {
    const voice = voiceReady(r)
    const shortcut = voice ? 'V' : 'T'
    const id = s.active ?? 'ada'
    const name = agentName(id)
    const action = 'Talk to ' + name
    const label = action + (voice ? ' · Hold to speak' : ' · Type a reply')
    if (this.talk.dataset.agent !== id) {
      this.talk.dataset.agent = id
      this.talk.style.setProperty('--accent', people[id].color)
      text(this.channelStatus, name + ' on channel ' + people[id].channel)
    }
    if (this.talk.getAttribute('aria-label') !== label) {
      this.talk.dataset.go = voice ? 'ptt' : 'type'
      this.talk.dataset.shortcut = shortcut
      this.talk.setAttribute('aria-label', label)
      $('kbd', this.talk).dataset.key = shortcut
      text($('#pad-manual span', this.root), voice ? 'RT Hold to talk' : 'RT Reply')
      labels(this.root, p.keys)
    }
    const status = r.phase === 'connecting' ? 'Opening Mic' : r.listening ? 'Listening' : r.speaking ? 'Receiving' : r.busy ? 'Waiting' : ''
    text($('span', this.talk), status ? name + ' · ' + status : action)
  }
  captions(s: Story, r: RadioState, sound: string, p: Preferences, inTalk: boolean, source?: string, position?: number, announcement = '') {
    if (!r.notice && this.voiceNotice) this.dismiss(this.voiceNotice)
    if (r.notice && r.notice !== this.voiceNotice) this.toast(s, r.notice, 6)
    this.voiceNotice = r.notice
    this.channel(s, r, p)
    if (r.listening) this.talk.style.setProperty('--mic-level', r.level.toFixed(3))
    else this.talk.style.removeProperty('--mic-level')
    const words = r.output || sound || announcement
    const panel = document.body.dataset.panel
    const recordingName = announcement ? 'Alert' : source === 'call' ? 'June’s call' : source === 'echo' ? 'Earlier Eve' : 'Radio'
    const name = r.output && r.from
      ? (r.from === s.active ? '' : channel(r.from) + ' ') + agentName(r.from)
      : recordingName
    if (words !== this.lastCaption && !r.listening) {
      this.lastCaption = words
      text(this.alert, words ? name + ' · ' + words : '')
    }
    const showText = p.captions || p.muted || !p.audible || p.voice * p.master === 0
    const written = inTalk && r.from && r.from === s.active && (r.streaming || s.people[r.from].history.at(-1)?.body === r.output)
    const captions = r.output ? !written && (showText || !r.online || !!r.notice) : showText
    const line = captions && !r.listening ? words : ''
    const monitoring = !line && !!panel && !inTalk && (r.listening || (panel === 'map' && r.busy && !r.output))
    text($('strong', this.speech), monitoring ? phase(r) : name)
    // Hold the last spoken page during the fade after playback. Returning
    // to the first page would repeat the line when the stream closes.
    if (r.streaming) this.progressive = r.output
    else if (this.progressive !== r.output) this.progressive = ''
    text($('span', this.speech), this.flow.current(name, line, this.readingTime, !!this.progressive, p.captionSize, r.output ? undefined : position))
    this.speech.style.setProperty('--accent', r.output && r.from ? people[r.from].color : '#d8dfef')
    show(this.speech, !!line || monitoring)
  }
  nearItem(s: Story, w: Walking, touch: boolean) {
    return nearDiscovery(s, w, touch, this.focusedItem)
  }
  reachable(s: Story, w: Walking, touch: boolean) {
    return inReach(s, w, touch, this.focusID)
  }
  update(s: Story, w: Walking, route: Navigation, p: Preferences) {
    const seconds = Math.ceil(remaining(s))
    const clock = displayTime(seconds)
    if (this.time.textContent !== clock) {
      text(this.time, clock)
      this.time.style.setProperty('--clock-remaining', String(seconds / LIMIT))
    }
    const panel = document.body.dataset.panel
    if (!panel) updateReprisals(this.reprisals, s)
    else if (panel === 'radio' || panel === 'quick') {
      const warnings = $('#drawer .reprisals')
      if (warnings) updateReprisals(warnings, s)
    }
    show(this.notice, this.until > this.readingTime)
    // The instrument cluster, reticle and map are hidden while reading.
    // Keep the countdown and notices live, and refresh targeting on exit.
    if (panel) return
    const blocker = w.gateInSight()
    const item = this.nearItem(s, w, p.touch)
    const id = item ? undefined : this.reachable(s, w, p.touch)
    const blocked = blocker && s.gates[blocker]
    this.focusID = id
    this.focusedItem = item
    const tilt = !item && !id && !blocked && aimTilt(s, w, p.touch, route.target)
    show(this.focus, !!(id || blocked || item || tilt))
    if (item) {
      if (this.focus.dataset.id !== 'item-' + item) {
        this.focus.dataset.id = 'item-' + item
        this.focus.innerHTML = `<button data-go="use">${key('E', p.keys)} View ${propName(item).toLowerCase()}</button>`
      }
    } else if (id) {
      if (this.focus.dataset.id !== id) {
        this.focus.dataset.id = id
        this.focus.innerHTML = `<button data-go="use">${key('E', p.keys)} ${titleCase(stations[id].label)}</button>`
      }
    } else if (blocked) {
      this.focus.dataset.id = 'lock'
      text(this.focus, `Locked · Ask ${agentName(blocked)} to open it`)
    } else if (tilt) {
      const id = 'look-' + tilt + (p.invert ? '-inverted' : '')
      if (this.focus.dataset.id !== id) {
        this.focus.dataset.id = id
        const command = (tilt === 'down') !== p.invert ? 'ArrowDown' : 'ArrowUp'
        this.focus.innerHTML = (p.touch ? '' : key(command, p.keys) + ' ') + 'Look ' + tilt
      }
    }
    this.minimap.update(s, w, route)
    show($('#pad-manual'), s.t < 18 && !id && !item)
  }
}
export function phase(r: RadioState) {
  if (r.listening) return 'Listening'
  if (r.speaking) return 'Receiving'
  if (r.phase === 'connecting') return 'Tuning'
  if (r.phase === 'delivered' && r.output) return 'Replying'
  if (r.busy) return 'Waiting for Reply'
  return r.online ? 'Live' : 'Local'
}
