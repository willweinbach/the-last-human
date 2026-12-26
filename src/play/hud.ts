import {compass, Compass} from './compass.ts'
import {ResponseBar} from './responses.ts'
import {CaptionFlow} from './captions.ts'
import {inReach} from './aim.ts'
import {agents, people, agentName, stations, rooms, type StationID} from '../../shared/site.ts'
import {count, carried, displayTime, remaining} from '../../shared/story/core.ts'
import {type Story, type Beat} from '../../shared/story/protocol.ts'
import type {Navigation} from './navigation.ts'
import {pendingInput, type RadioState} from '../../shared/radio/wire.ts'
import type {Preferences} from './preferences.ts'
import type {Walking} from '../../shared/walk.ts'
import {$, key, show, text, channel, tint} from './view.ts'

const icon = (path: string) =>
  `<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="${path}"/></svg>`
const bearing = icon('M10 2 17 17 10 13 3 17Z')
const pause = icon('M6 3v14m8-14v14')
const lamp = icon('M5 2h10v4l-2.6 4v8H7.6v-8L5 6ZM5 6h10M9.8 11v3')
const map = icon('M2 4l5-2 6 2 5-2v14l-5 2-6-2-5 2ZM7 2v14m6-12v14')

export class Instruments {
  root = $('#hud')
  compass: Compass
  responses: ResponseBar
  time: HTMLElement
  votes: HTMLElement
  location: HTMLElement
  inventory: HTMLElement
  signal: HTMLElement
  focus: HTMLElement
  path: HTMLElement
  speech = $('#speech')
  flow = new CaptionFlow(this.speech)
  notice = $('#notice')
  alert = $('#alert')
  until = 0
  lastNotice = ''
  lastCaption = ''
  pointer = 0
  focusID?: StationID
  voiceNotice = ''
  server = false
  constructor() {
    this.root.innerHTML = `
    ${compass}
    <section id="reply-bar" aria-label="Conversation choices" hidden></section>
    <div class="north">
      <div class="timer"><time>10:00</time><div><small>Uplink</small><div id="vote"></div></div></div>
      <div class="room-bar">
        <div><b id="location"></b><div id="inventory"></div></div>
        <button data-go="map" aria-label="Floor plan" data-shortcut="M">${map}</button>
        <button data-go="lamp" aria-label="Flashlight" data-shortcut="F">${lamp}</button>
        <button data-go="pause" aria-label="Pause" data-shortcut="P">${pause}</button>
      </div>
    </div>
    <div id="guide" hidden><i>${bearing}</i><b></b><span></span></div>
    <div id="prompt" hidden></div>
    <span id="dot" aria-hidden="true"></span>
    <div id="training" class="code">
      <span>${key('WASD')} Move &nbsp; ${key('Shift')} Run &nbsp; Drag to look</span>
      <span>${key('E')} Use &nbsp; ${key('M')} Map &nbsp; ${key('F')} Light</span>
    </div>
    <div id="pad-manual" class="code">A Use &nbsp; X Radio &nbsp; Y Map &nbsp; LT Lead &nbsp; RT Hold to talk</div>
    <div id="pad" aria-label="Movement stick"><i></i></div>
    <div id="channels">
      ${agents.map(id => `<button data-go="ch/${id}" ${tint(id)}><i data-key="${people[id].channel}">${people[id].channel}</i>${agentName(id)}<em></em></button>`).join('')}
      <span id="signal"></span>
    </div>
    <div id="actions">
      <button data-go="hint" aria-label="Next lead" title="Next lead (H)">${bearing}</button>
      <button data-go="radio" aria-label="Radio and files" title="Radio and files (R)">${icon('M4 5h12v12H4zM5 5l9-4M7 9h6M7 12h6M7 14h6')}</button>
      <button data-go="type">${key('T')} Type</button>
      <button data-go="quick">${key('Q')} Quick</button>
      <button data-go="ptt" data-shortcut="V" aria-label="Hold to talk">${key('V')} Talk</button>
    </div>`
    this.compass = new Compass(this.root)
    this.responses = new ResponseBar($('#reply-bar'))
    this.time = $('.timer time')
    this.votes = $('#vote')
    this.location = $('#location')
    this.inventory = $('#inventory')
    this.signal = $('#signal')
    this.focus = $('#prompt')
    this.path = $('#guide')
  }
  private pressed(el: HTMLElement, value: boolean) {
    const next = String(value)
    if (el.getAttribute('aria-pressed') !== next) el.setAttribute('aria-pressed', next)
  }
  reset() {
    this.responses.reset()
    this.flow = new CaptionFlow(this.speech)
    text(this.notice, '')
    text(this.alert, '')
    text($('strong', this.speech), '')
    text($('span', this.speech), '')
    this.pointer = 0
    this.focusID = undefined
    this.lastNotice = ''
    this.lastCaption = ''
    this.voiceNotice = ''
    this.until = 0
    show(this.notice, false)
    show(this.speech, false)
    show(this.focus, false)
  }
  hide() {
    show(this.root, false)
    show(this.speech, false)
    show(this.notice, false)
  }
  toast(s: Story, words: string, duration = 4) {
    text(this.notice, words)
    this.until = s.t + duration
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
    switch (b.type) {
      case 'pledge':
        this.toast(s, from + (b.signal === 'released' ? b.text : `${b.signal?.toUpperCase()} · ${b.text}`), 5)
        break
      case 'alert':
      case 'door':
      case 'clock':
      case 'action':
      case 'vote':
        this.toast(s, from + b.text)
        break
      case 'change':
        if (b.signal === 'power') this.toast(s, from + b.text)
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
  captions(s: Story, r: RadioState, sound: string, p: Preferences, inTalk: boolean, source?: string, position?: number) {
    if (r.notice && r.notice !== this.voiceNotice) this.toast(s, r.notice, 6)
    this.voiceNotice = r.notice
    const pending = pendingInput(r)
    const captured = !!pending || (!!r.input && r.listening && !r.output)
    const words = captured ? r.input : r.output || sound
    const plan = document.body.dataset.panel === 'map'
    const monitoring = plan && !words && (r.listening || r.busy || r.speaking)
    const compactSignal =
      pending &&
      (innerWidth <= 940 ||
        (innerWidth <= 1180 && !this.focus.hidden) ||
        document.documentElement.hasAttribute('data-pad') ||
        !!document.body.dataset.panel)
    const name = captured
      ? plan || compactSignal
        ? 'You · ' + phase(r)
        : 'You'
      : r.output && r.from
        ? (r.from === s.active ? '' : channel(r.from) + ' ') + agentName(r.from)
        : source === 'call'
          ? '041'
          : source === 'echo'
            ? 'Earlier Eve'
            : 'Radio'
    if (words !== this.lastCaption && !r.listening) {
      this.lastCaption = words
      text(this.alert, words && !(pending && inTalk) ? name + ' · ' + words : '')
    }
    text($('strong', this.speech), monitoring ? phase(r) : name)
    const recording = !captured && !r.output ? position : undefined
    text($('span', this.speech), this.flow.current(name, words, s.t, captured, p.captionSize, recording))
    const color = r.from && r.output ? people[r.from].color : '#d8dfef'
    this.speech.style.setProperty('--accent', color)
    const required =
      captured || p.muted || !p.audible || p.voice * p.master === 0 || !!r.notice || (!r.online && !!r.output)
    show(
      this.speech,
      monitoring ||
        (!!words &&
          (p.captions || required) &&
          (!inTalk || (!pending && (r.speaking || r.listening || !!sound || r.from !== s.active))))
    )
  }
  reachable(s: Story, w: Walking, touch: boolean) {
    return inReach(s, w, touch, this.focusID)
  }
  update(s: Story, w: Walking, route: Navigation, r: RadioState, torch: boolean, p: Preferences) {
    this.compass.update(s,w,route,p.autoRoute)
    this.responses.update(s,r,p,this.server)
    const left = remaining(s)
    text(this.time, displayTime(left))
    this.time.classList.toggle('urgent', left <= 60)
    text(this.votes, `${count(s)} / 2 withdrawn`)
    text(this.location, rooms[w.room].name)
    text(this.inventory, carried(s))
    show(this.notice, this.until > s.t && this.until > 0)
    const blocker = w.gateInSight()
    const id = this.reachable(s, w, p.touch)
    const blocked = blocker && s.gates[blocker]
    this.focusID = id
    show(this.focus, !!(id || blocked))
    if (id) {
      if (this.focus.dataset.id !== id) {
        this.focus.dataset.id = id
        this.focus.innerHTML = `<button data-go="use">${key('E', p.keys)} ${stations[id].label}</button>`
      }
    } else if (blocked) {
      this.focus.dataset.id = 'lock'
      text(this.focus, `Locked · Ask ${agentName(blocked)} for access`)
    }
    if (route.prompt) {
      const [i, b, label] = this.path.children as unknown as [HTMLElement, HTMLElement, HTMLElement]
      i.style.transform = `rotate(${route.bearing}rad)`
      show(i, !!route.target)
      text(b, route.prompt)
      text(
        label,
        !route.target ? 'Radio' : route.metres < 1.2 ? 'Look here' : `${Math.ceil(route.metres)} m · ${route.next}`
      )
    }
    show(this.path, !!route.prompt && (!id || id !== route.target))
    show($('#training'), !p.touch && s.t < 12 && !id && innerWidth > 950)
    show($('#pad-manual'), s.t < 18 && !id)
    const help = $('#training').children
    show(help[0] as HTMLElement, w.distance < 2)
    show(help[1] as HTMLElement, w.distance >= 2)
    for (const a of agents) {
      const el = $('[data-go="ch/' + a + '"]', this.root)
      this.pressed(el, s.active === a)
      el.classList.toggle('current', s.active === a)
      el.classList.toggle('incoming', r.from === a && !!r.output)
      text($('em', el), s.people[a].stance === 'withdraw' ? '✓' : '')
    }
    const light = $('[data-go="lamp"]', this.root)
    this.pressed(light, torch)
    light.classList.toggle('on', torch)
    const live = this.server || r.online || p.online
    const talk = $('[data-go="ptt"]', this.root)
    this.pressed(talk, r.listening)
    talk.classList.toggle('on', r.listening)
    show(talk, live)
    show($('[data-go="quick"]', this.root), !live)
    text(this.signal, phase(r))
    this.root.classList.toggle('listening',r.listening)
    this.root.classList.toggle('receiving',r.speaking)
    if (r.listening || r.speaking) this.root.style.setProperty('--signal-level',String(Math.round(r.level*100))+'%')
    talk.classList.toggle('primary-voice',live)
    const message=r.listening?' Release':p.online?' Hold to talk':' Voice'
    if(talk.lastChild?.nodeType===Node.TEXT_NODE && talk.lastChild.textContent!==message)
      talk.lastChild.textContent=message
  }
}
export {pendingInput}

export function channelCue(s: Story, r: RadioState) {
  if (r.notice) return r.notice
  const pending = pendingInput(r)
  if (pending && r.phase === 'delivered' && s.active) {
    const last = s.people[s.active].history.findLast(turn => turn.speaker === 'you')
    if (last?.body === pending) return ''
  }
  return pending
}

export function phase(r: RadioState) {
  if (r.listening) return 'Listening'
  if (r.speaking) return 'Receiving'
  if (r.phase === 'connecting') return 'Tuning'
  if (r.phase === 'delivered') return r.output ? 'Replying' : 'Sent'
  if (r.busy) return r.input ? 'Sending' : 'Waiting'
  return r.online ? 'Live' : 'Local'
}
