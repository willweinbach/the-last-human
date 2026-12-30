import {CaptionFlow} from './captions.ts'
import {aimTilt, inReach, nearDiscovery, pickRadio} from './aim.ts'
import {Minimap, minimapMarkup} from './minimap.ts'
import {agents, people, agentName, stations, type Agent, type StationID} from '../../shared/site.ts'
import {displayTime, remaining} from '../../shared/story/core.ts'
import {isFile, LIMIT, type Story, type Beat} from '../../shared/story/protocol.ts'
import {propName, type Readable} from '../../shared/room-notes.ts'
import {discoveryFor} from '../../shared/story/discovery.ts'
import {titleCase} from '../../shared/title-case.ts'
import type {Navigation} from './navigation.ts'
import {voiceReady, pendingInput, type RadioState} from '../../shared/radio/wire.ts'
import {label, labels} from './keyboard.ts'
import type {Preferences} from './preferences.ts'
import type {Walking} from '../../shared/walk.ts'
import {$, key, show, text, channel, tint} from './view.ts'
import {reprisalPanel, updateReprisals} from './reprisals.ts'

const icon = (path: string) =>
  `<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${path}"/></svg>`
const pause = icon('M6 3v14m8-14v14')
const radio = icon('M3 7h14v10H3ZM5 7l8-5M6 11h4m-4 3h4m3-1.5h2')

export function channelButtons() {
  return agents.map(id => {
    const shortcut = String(people[id].channel)
    return `<button type="button" data-go="ch/${id}" data-shortcut="${shortcut}" ${tint(id)} aria-label="Switch to ${agentName(id)}" aria-pressed="false">${key(shortcut)} ${agentName(id)}</button>`
  }).join('')
}

export class Instruments {
  root = $('#hud')
  time: HTMLElement
  reprisals: HTMLElement
  focus: HTMLElement
  talk: HTMLButtonElement
  channelStatus: HTMLElement
  minimap: Minimap
  speech = $('#speech')
  private captionParts?: {actor: HTMLElement; input: HTMLElement; words: HTMLElement}
  private get parts() {
    return this.captionParts ??= {
      actor: $('strong', this.speech),
      input: $('small', this.speech),
      words: $('span', this.speech)
    }
  }
  private talkText: HTMLElement
  private channelKeys: HTMLButtonElement[]
  private speechColor = ''
  private micLevel = ''
  private drawerWarnings?: HTMLElement
  flow = new CaptionFlow(this.speech)
  notice = $('#notice')
  alert = $('#alert')
  until = 0
  // Reading time advances only during an active shift. The deadline can
  // run twice as fast or jump after a reprisal, but the reader never has to.
  private readingTime = 0
  private waitingNotice = false
  private audioInterrupted = false
  private routeWarning = ''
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
    <div id="hud-radio">
      <div id="hud-channels" role="group" aria-label="Robot channels">${channelButtons()}</div>
      <button id="hud-talk" type="button" data-go="ptt" data-shortcut="V">${key('V')} <span>Talk to Ada</span></button>
    </div>
    <span class="sr" id="channel-status" role="status" aria-atomic="true"></span>
    <div id="pad-manual" class="code">A Use &nbsp; X Radio &nbsp; Y Map &nbsp; LT Lead &nbsp; <span>RT Hold to talk</span></div>
    <div id="pad" aria-label="Movement stick"><i></i></div>
    ${minimapMarkup}`
    this.time = $('.timer time')
    this.reprisals = $('.reprisals', this.root)
    this.focus = $('#prompt')
    this.talk = $('#hud-talk', this.root)
    this.channelKeys = agents.map(id => $(`[data-go="ch/${id}"]`, this.root))
    this.talkText = $('span', this.talk)
    this.channelStatus = $('#channel-status', this.root)
    this.minimap = new Minimap($('#minimap', this.root))
  }
  reset() {
    this.flow = new CaptionFlow(this.speech)
    text(this.time, displayTime(LIMIT))
    this.time.style.removeProperty('--clock-remaining')
    text(this.notice, '')
    text(this.alert, '')
    text(this.parts.actor, '')
    text(this.parts.words, '')
    this.pointer = 0
    this.focusID = undefined
    this.focusedItem = undefined
    this.routeWarning = ''
    this.lastCaption = ''
    this.progressive = ''
    this.voiceNotice = ''
    this.until = 0
    this.readingTime = 0
    this.waitingNotice = false
    this.audioInterrupted = false
    show(this.notice, false)
    show(this.reprisals, false)
    show(this.speech, false)
    show(this.focus, false)
  }
  hide() {
    this.lastCaption = ''
    text(this.alert, '')
    show(this.root, false)
    text(this.parts.input, '')
    show(this.parts.input, false)
    show(this.speech, false)
    show(this.notice, false)
  }
  advance(seconds: number) {
    if (!(seconds > 0 && Number.isFinite(seconds))) return
    if (this.waitingNotice && this.until > this.readingTime) this.until += seconds
    this.readingTime += seconds
  }
  toast(_s: Story, words: string, duration = 4) {
    text(this.notice, words)
    this.until = this.readingTime + Math.max(duration, Math.min(10.5, 1.15 + words.length * .048))
    show(this.notice)
  }
  // A failed reach is a hint, never grounds for replacing an event.
  reachHint(s: Story, words: string) {
    if (this.until <= this.readingTime) this.toast(s, words)
  }
  audioStatus(s: Story, interrupted: boolean) {
    const message = 'Sound interrupted. Pause and resume to reconnect.'
    if (!interrupted) {
      if (this.audioInterrupted) this.dismiss(message)
      this.audioInterrupted = false
    } else if (!this.audioInterrupted && this.until <= this.readingTime) {
      this.audioInterrupted = true
      this.toast(s, message, 7)
    }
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
    if (b.signal === 'entry') {
      if (this.until <= this.readingTime) this.toast(s, b.text, 3)
      return
    }
    if (b.type === 'evidence' && b.signal === 'picked') {
      this.toast(s, b.text + ' It’s in Files.', 6)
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
        if (b.signal === 'test-failed') this.routeWarning = from + b.text
        this.toast(s, from + b.text)
        break
      case 'change':
        // The station shows the successful retry. Retire only the matching
        // error, since a newer clock or vote may already be on screen.
        if (b.signal === 'patch') this.dismiss(this.routeWarning)
        else if (b.signal === 'digit') this.toast(s, b.text)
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
  channel(s: Story, r: RadioState, p: Preferences, caller?: Agent) {
    const voice = voiceReady(r)
    const shortcut = voice ? 'V' : 'T'
    const id = caller ?? s.active ?? 'ada'
    const air = r.listening ? 'listening' : r.speaking || r.output ? 'receiving' : caller ? 'open' : ''
    if (this.talk.dataset.air !== air) this.talk.dataset.air = air
    const name = agentName(id)
    const action = (caller && caller !== s.active ? 'Answer ' : 'Talk to ') + name
    const label = action + (voice ? ' · Hold to speak' : ' · Type a reply')
    if (this.talk.dataset.agent !== id) {
      this.talk.dataset.agent = id
      this.talk.style.setProperty('--accent', people[id].color)
      this.channelKeys.forEach((button, i) => button.setAttribute('aria-pressed', String(agents[i] === id)))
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
    text(this.talkText, status ? name + ' · ' + status : action)
  }
  captions(s: Story, r: RadioState, sound: string, p: Preferences, inTalk: boolean, source?: string, position?: number, announcement = '', caller?: Agent, phone?: 'office' | 'ops') {
    if (!r.notice && this.voiceNotice) this.dismiss(this.voiceNotice)
    const notice = r.notice === 'Voice is back.' ? r.notice + ' Hold ' + label(p.keys, 'V') + '.' : r.notice
    if (notice && notice !== this.voiceNotice) this.toast(s, notice, 6)
    this.voiceNotice = notice
    this.channel(s, r, p, caller)
    const micLevel = r.listening ? r.level.toFixed(3) : ''
    if (micLevel !== this.micLevel) {
      this.micLevel = micLevel
      if (micLevel) this.talk.style.setProperty('--mic-level', micLevel)
      else this.talk.style.removeProperty('--mic-level')
    }
    const lineHeld = phone && !r.output && !sound && !announcement && !source && !r.busy
    const words = r.output || sound || announcement || (lineHeld ? (phone === 'office' ? '[Phone on hold, Shift Office]' : '[Phone on hold, Operations]') : '')
    const panel = document.body.dataset.panel
    const recordingName = lineHeld ? '' : announcement ? 'Alert' : source === 'call' ? 'June’s call' : source === 'echo' ? 'Earlier Eve' : 'Radio'
    const name = r.output && r.from
      ? (r.from === s.active ? '' : channel(r.from) + ' ') + agentName(r.from)
      : recordingName
    if (words !== this.lastCaption && !r.listening) {
      this.lastCaption = words
      text(this.alert, name && words ? name + ' · ' + words : words)
    }
    const showText = p.captions || p.muted || !p.audible || p.voice * p.master === 0
    const written = inTalk && r.from && r.from === s.active && (r.streaming || s.people[r.from].history.at(-1)?.body === r.output)
    const captions = r.output ? !written && (showText || !!r.written || !r.online || !!r.notice) : showText
    const line = captions && !r.listening ? words : ''
    // Only the operator's current transmission. Avoid duplicating text
    // chat, which already has a permanent line in the radio transcript.
    const heard = r.microphoneTurn ? pendingInput(r) : ''
    const input = this.parts.input
    text(input, heard ? 'You · ' + heard : '')
    show(input, !!heard)
    const monitoring = !heard && !line && !!panel && !inTalk && (r.listening || (panel === 'map' && r.busy && !r.output))
    text(this.parts.actor, monitoring ? phase(r) : line ? name : '')
    // Hold the last spoken page during the fade after playback. Returning
    // to the first page would repeat the line when the stream closes.
    if (r.streaming) this.progressive = r.output
    else if (this.progressive !== r.output) this.progressive = ''
    text(this.parts.words, this.flow.current(name, line, this.readingTime, !!this.progressive, p.captionSize, r.output ? undefined : position))
    const color = r.output && r.from ? people[r.from].color : '#d8dfef'
    if (this.speechColor !== color) {
      this.speechColor = color
      this.speech.style.setProperty('--accent', color)
    }
    show(this.speech, !!heard || !!line || monitoring)
    // Radio, quick replies and the map share a narrow strip with
    // captions. Give the notice its full reading time once it is free.
    this.waitingNotice = (panel === 'radio' || panel === 'quick' || panel === 'map') &&
      (!!heard || !!line || monitoring)
    show(this.notice, !this.waitingNotice && this.until > this.readingTime)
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
    if (panel === 'radio' || panel === 'quick') {
      if (!this.drawerWarnings?.isConnected) this.drawerWarnings = $('#drawer .reprisals')
      if (this.drawerWarnings) updateReprisals(this.drawerWarnings, s)
    } else {
      this.drawerWarnings = undefined
      if (!panel) updateReprisals(this.reprisals, s)
    }
    show(this.notice, this.until > this.readingTime)
    // The instrument cluster, reticle and map are hidden while reading.
    // Keep the countdown and notices live, and refresh targeting on exit.
    if (panel) return
    const blocker = w.gateInSight()
    const item = this.nearItem(s, w, p.touch)
    const deck = !item && pickRadio(w, p.touch)
    const id = item || deck ? undefined : this.reachable(s, w, p.touch)
    const blocked = blocker && s.gates[blocker]
    this.focusID = id
    this.focusedItem = item
    const tilt = !item && !id && !deck && !blocked && aimTilt(s, w, p.touch, route.target)
    show(this.focus, !!(id || blocked || item || deck || tilt))
    if (item) {
      if (this.focus.dataset.id !== 'item-' + item) {
        this.focus.dataset.id = 'item-' + item
        this.focus.innerHTML = `<button data-go="use">${key('E', p.keys)} View ${propName(item).toLowerCase()}</button>`
      }
    } else if (deck) {
      const name = deck.channel ? 'Radio · ' + agentName(deck.channel) : 'Radio'
      if (this.focus.dataset.id !== name) {
        this.focus.dataset.id = name
        this.focus.innerHTML = `<button data-go="use">${key('E', p.keys)} ${name}</button>`
      }
    } else if (id) {
      if (this.focus.dataset.id !== id) {
        this.focus.dataset.id = id
        this.focus.innerHTML = `<button data-go="use">${key('E', p.keys)} ${titleCase(stations[id].label)}</button>`
      }
    } else if (blocked) {
      if (this.focus.dataset.id !== 'lock-' + blocked) {
        this.focus.dataset.id = 'lock-' + blocked
        this.focus.innerHTML = `<button data-go="use">${key('E', p.keys)} Locked · Ask ${agentName(blocked)} to open it</button>`
      }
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
