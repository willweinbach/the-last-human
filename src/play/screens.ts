import {
  agents,
  agentName,
  people,
  rooms,
  stations,
  stationCode,
  isAgent,
  type Agent,
  type StationID
} from '../../shared/site.ts'
import {carried, count, onPhones, onStandby, powered, signed, stanceName, teamOnline} from '../../shared/story/core.ts'
import {buttons, description, powerName} from '../../shared/story/consoles.ts'
import {accepts, acceptsStandbyRelease, safetyHoldReply, finalWarning} from '../../shared/story/judgment.ts'
import {backing} from '../../shared/story/disclosure.ts'
import {asksStandby, handoverQuestion} from '../../shared/story/followup.ts'
import {testimonyStatus} from '../../shared/story/reservations.ts'
import {dawnWord} from '../../shared/story/dawn.ts'
import {promisedCompany} from '../../shared/story/memory.ts'
import {documentFor, fileNames, leverageFor, pulseSymbols, anonymousMask, privateMask} from '../../shared/story/evidence.ts'
import {blocked as fileBlock} from '../../shared/story/reprisal.ts'
import {linesSpent, persuaded, wantsApology} from '../../shared/story/debate.ts'
import {argumentsFor} from './arguments.ts'
import {isFile, promises, type Story, type Choice, type FileID} from '../../shared/story/protocol.ts'
import {comparison, shiftResult, type ShiftRecord} from './comparison.ts'
import {pendingVote, relayWarning, replyWarning, voteWarning} from './petition.ts'
import {esc, key, tint, channelButtons, clockAt, trail, shell} from './view.ts'
import {titleCase} from '../../shared/title-case.ts'
import {currentObjective} from './objective.ts'
import {codeSlots, keypad} from './keypad.ts'
import {stationTools, readClue} from './inspection.ts'
import {lostTakes} from '../radio/lost.ts'
import type {RadioState} from '../../shared/radio/wire.ts'

export const portrait = (id: Agent) => `<span aria-hidden="true" class="headshot ${id}"></span>`

function file(s: Story, id: FileID) {
  const d = documentFor(s, id)
  return `<article class="file">
    <div class="code">${esc(titleCase(d.source))} &nbsp;·&nbsp; ${esc(d.time)}</div>
    <h3>${esc(titleCase(d.title))}</h3>
    <blockquote>${esc(d.lead)}</blockquote>
    <p>${esc(d.body)}</p>
  </article>`
}

function choice(c: Choice, warning?: string) {
  const selected = !!c.group && c.hot
  const field = c.id.startsWith('field-')
  const explanation = field ? (selected ? 'Include on apply' : 'Hide on apply') : c.explanation
  return `<button class="choice${c.hot ? ' chosen' : ''}${c.danger ? ' caution' : ''}" data-go="act/${c.id}" ${c.disabled ? 'disabled' : ''}
    ${c.group && c.group !== 'Restoration sequence' ? `aria-pressed="${!!selected}"` : ''} ${c.hold ? `data-hold="${c.hold}"` : ''}>
    <span>${esc(titleCase(c.title))}${c.id === 'pull' ? '<em class="continuous">Permanent shutdown. Release to cancel.</em><em class="tap-confirm">Permanent shutdown. Press twice to commit.</em>' : explanation ? `<em>${esc(explanation)}</em>` : ''}${warning ? `<em class="vote-risk">${esc(warning)}</em>` : ''}</span>
    ${c.hold && !c.disabled ? `<small><span class="continuous">Hold </span><span class="tap-confirm">Arm </span>${c.hold}s</small>` : ''}
    </button>`
}

export function feedPanel(s: Story) {
  const now =
    s.feed === 'idle'
      ? 'Available'
      : s.feed === 'cradle'
        ? s.bridged
          ? 'Connected'
          : 'Awaiting bridge'
        : s.manual
          ? 'Connected'
          : 'Awaiting operator'
  const name = s.feed === 'idle' ? 'Unassigned' : powerName(s.feed)
  const request = s.transfer
  return `<div class="feed-status" role="group" aria-label="Current standby feed">
    <div class="code">Standby Supply</div>
    <div class="feed-now"><b>${esc(titleCase(name))}</b><span>${titleCase(now)}</span></div>
    ${
      request
        ? `<div class="feed-request"><span>${agentName(request.from)} requested ${request.for === 'cradle' ? 'the continuity cradle' : 'human dispatch'}.</span>
      <b>Transfer in <time>${transferClock(s)}</time></b></div>`
        : s.feed === 'dispatch' && !s.manual
          ? '<p>Connect the team at Dispatch control in Operations.</p>'
          : s.feed === 'cradle' && !s.bridged
            ? '<p>Bridge standby at the continuity cradle in Compute Hall.</p>'
            : '<p>Only one system can receive standby power.</p>'
    }
    </div>`
}

export const transferClock = (s: Story) => (s.transfer ? Math.max(0, Math.ceil(s.transfer.until - s.t)) + 's' : '')

const patientFiles = (s: Story) => s.case.calls.toLocaleString('en-US') + ' patient files'

export function pendingFilter(s: Story) {
  if (!s.release && s.audit !== (privateMask | anonymousMask))
    return `Filter not applied. All ${patientFiles(s)} are still queued.`
}

function recorderPanel(s: Story) {
  const outgoing = s.release ? 'Anonymous route and times' : patientFiles(s)
  return `<div class="outgoing${s.release ? ' filtered' : ''}" role="status"><small>Queued</small><b>${titleCase(outgoing)}</b></div>
    <p class="desc">${esc(description(s, 'recorder'))}</p>`
}

function fileOptions(s: Story, id: FileID, controls: Choice[]) {
  if (id === 'signature' && !signed(s)) {
    const sign = controls.find(c => c.id === 'sign')
    const terms = `<blockquote class="clue-context">The robots blocked June’s call. The boss hid it. I want them to answer for it. Keep the callers’ names private.</blockquote>
      <p class="clue-context">${esc(description(s, id))}</p>`
    const primary = sign ? `<button class="choice" data-go="act/sign" data-hold="${sign.hold}" aria-description="${esc(sign.explanation ?? '')}">
      <span>${esc(sign.title)}</span><small><span class="continuous">Hold </span><span class="tap-confirm">Arm </span>${sign.hold}s</small>
    </button>` : ''
    return stationTools(id, stations[id].label, primary, terms, sign?.hold)
  }
  const recipients = controls.map(c => {
    const agent = c.id.slice(5)
    if (!c.id.startsWith('send-') || !isAgent(agent)) return ''
    const warning = voteWarning(s, id, c)
    const warningId = 'share-risk-' + agent
    return `<button data-go="act/${c.id}" aria-label="${esc(titleCase(c.title))}"
        ${warning ? `aria-describedby="${warningId}"` : ''} ${c.disabled ? 'disabled' : ''}>
        ${portrait(agent)}${agentName(agent)}
        ${c.disabled ? '<span class="sent">Sent</span>' : ''}
      </button>
      ${warning ? `<p class="vote-risk" id="${warningId}">${esc(warning)}</p>` : ''}`
  }).join('')
  const playback = id === 'call' || id === 'echo' ? `
    <button data-go="${id === 'call' ? 'act/play' : 'echo-play'}" aria-label="${id === 'call' ? 'Play June’s Call' : 'Play Eve’s Message'}">
      <span class="play-shape" aria-hidden="true"></span> Play
    </button>
    <button data-go="stop-recording" data-shortcut="X" aria-label="Stop Playback" hidden>
      <span class="stop-shape" aria-hidden="true"></span> Stop playback ${key('X')}
    </button>` : ''
  const primary = playback || '<button data-go="read-station">Read</button>'
  return stationTools(id, stations[id].label, primary,
    `<div class="file-recipients" role="group" aria-label="Send to">${recipients}</div>${readClue(s, id)}`)
}

export function station(s: Story, id: StationID, navigation = '') {
  const node = stations[id],
    room = rooms[node.room]
  const control = buttons(s, id)
  if (isFile(id)) return fileOptions(s, id, control)
  let body = `<p class="desc">${esc(description(s, id))}</p>`
  if (id === 'kill') body += keypad(s)
  if (id === 'power') body = feedPanel(s)
  if (id === 'recorder') body = recorderPanel(s)
  if (id === 'vote') {
    body += `<div class="code">${count(s)} of 2 NO votes</div><div class="board">${agents.map(a => `<div ${tint(a)}>${portrait(a)}<b>${agentName(a)}</b><small>${titleCase(stanceName(s.people[a].stance))}</small></div>`).join('')}</div>`
  }
  if ((id === 'recorder' || id === 'cradle') && s.tape !== 'rack') {
    body += `<div class="cartridge"><span>Capsule</span><b>${titleCase(carried(s))}</b></div>`
  }
  if (id === 'cradle' && s.tape === 'held') {
    body += `<div class="notes" role="status" aria-label="Restoration sequence">${Array.from({length: 4}, (_, i) => `<span>${pulseSymbols[s.sequence[i]] ?? '—'}</span>`).join('')}</div>`
  }
  const clue = ({cradle: 'echo', recorder: 'consent', launch: 'routes'} as Partial<Record<StationID, FileID>>)[id]
  if (clue && s.inventory.includes(clue)) {
    body += `<details class="reference" data-read="reference"><summary>Radio File &nbsp; / &nbsp; ${esc(titleCase(fileNames[clue]))}</summary>${file(s, clue)}</details>`
  }

  for (const c of control) {
    if (c.group === 'Keypad') continue
    if (!c.group) body += choice(c, voteWarning(s, id, c))
    else if (control.find(other => other.group === c.group) === c) {
      body += `<fieldset class="bank ${id}"><legend>${id === 'recorder' ? 'Public Copy · Draft' : esc(titleCase(c.group))}</legend>
        ${control
          .filter(o => o.group === c.group)
          .map(c => choice(c))
          .join('')}</fieldset>`
    }
  }
  return shell(
    'terminal',
    `${room.name} &nbsp; / &nbsp; ${stationCode(id)}`,
    node.label,
    `<div class="response" role="status" hidden></div><div class="scroll stack" style="--accent:${id === 'kill' ? '#ff697b' : room.color}">${body}</div>
    <footer><button data-go="close" class="minor">${key('E')} Step Away</button><button class="minor" data-go="map">Floor Plan</button></footer>`,
    'close',
    navigation
  )
}

export type RadioTab = 'talk' | 'files' | 'log'
export function voiceAction(radio?: Partial<RadioState>) {
  if (radio?.listening) return 'Release to Finish'
  if (radio?.phase === 'connecting') return 'Opening Mic'
  if (radio?.inputUnavailable || radio?.retryVoice) return 'Hold to Retry Voice'
  return radio?.online === false ? '' : 'Hold to Talk'
}
export function receiver(s: Story, tab: RadioTab, navigation = '', radio?: Partial<RadioState>) {
  const a = s.active ?? 'ada',
    m = s.people[a]
  const talk = voiceAction(radio)
  const objective = currentObjective(s)
  const labels = {talk: 'Channel', files: 'Files', log: 'Record'}
  return shell(
    'radio',
    `<span class="phase"></span>`,
    people[a].tag,
    `
    <div class="radio-controls">
      <div class="tuning" ${tint(a)}>${portrait(a)}
        <div><strong>${agentName(a)}</strong><small>${titleCase(stanceName(m.stance))}</small></div>
        <div class="meter" aria-hidden="true"><i></i></div>
      </div>
      <div class="channels segments" role="group" aria-label="Robot channels" ${tint(a)}>${channelButtons(a)}</div>
      <nav class="radio-tabs segments" aria-label="Radio sections">${(['talk', 'files', 'log'] as const).map(t => `<button class="minor" data-go="tab/${t}" aria-pressed="${t === tab}">${labels[t]}${t === 'files' ? ` &nbsp;<span class="file-count">${s.inventory.length + agents.filter(id => s.people[id].message).length}</span>` : ''}</button>`).join('')}</nav>
    </div>
    ${codeSlots(s)}
    <aside class="radio-objective" aria-label="Stop the blackout"><b>${esc(objective.label)}</b><p>${esc(objective.detail)}</p></aside>
    ${
      tab === 'talk'
        ? `<ol class="scroll transcript" aria-label="Conversation with ${agentName(a)}" ${tint(a)}>${history(s, radio)}</ol>
      <div class="cue-notice" role="status" hidden></div>
      <div class="compose">
        <div class="row segments"><button class="primary" data-go="ptt"${talk ? '' : ' hidden'}>${talk}</button><button data-go="quick"${talk ? '' : ' class="primary"'}>Quick Replies</button></div>
        <form id="message" class="segments"><input aria-label="Message to ${agentName(a)}" placeholder="Type a message to ${agentName(a)}…" maxlength="500" name="message" autocomplete="off" autocapitalize="sentences" enterkeyhint="send"><button type="submit">Send</button></form>
        <div class="row segments"><button class="minor" data-go="interrupt">Interrupt</button><button class="minor" data-go="hint">Next Lead</button></div>
      </div>`
        : tab === 'files'
          ? archive(s, a)
          : record(s, radio)
    }
  `,
    'close',
    navigation
  )
}

// The game can commit a vote or an incoming call before the first sample
// plays. Match exactly one robot turn, even when timestamps are shared.
function spokenTurn(s: Story, radio?: Partial<RadioState>) {
  if (!radio?.streaming || !radio.from) return
  const id = radio.from, turns = s.people[id].history
  const turn = radio.streamingIndex !== undefined
    ? turns[radio.streamingIndex]
    : turns.findLast(t => t.speaker === id && t.at === radio.streamingAt)
  if (turn?.speaker === id && (radio.streamingAt === undefined || turn.at === radio.streamingAt)) return turn
}

export function history(s: Story, radio?: Partial<RadioState>) {
  const id = s.active ?? 'ada'
  const streaming = radio?.streaming && radio.from === id
  const current = streaming ? spokenTurn(s, radio) : undefined
  const live = (at: number) => `<li class="${id}" data-live-reply${radio?.output ? '' : ' hidden'}>
    <small>${agentName(id)} &nbsp; ${clockAt(at)}</small><div data-live-text>${esc(radio?.output ?? '')}</div></li>`
  const rows = s.people[id].history.map(t => {
    if (t.speaker === 'you' && t.via === 'voice') return ''
    if (t === current) return live(t.at)
    const interrupted = lostTakes.get(t)
    return `<li class="${t.speaker}"><small>${t.speaker === 'you' ? 'You' : agentName(t.speaker)} &nbsp; ${clockAt(t.at)}</small>
      <div>${interrupted ? esc(interrupted.replace(/[… .]+$/, '')) + '… [signal lost]<br>' : ''}${esc(t.body)}</div></li>`
  })
  // Live can begin talking before the input transcript or game result exists.
  if (streaming && !current) rows.push(live(radio.streamingAt ?? s.t))
  return rows.join('') || '<li>Channel open. Ask what happened to June.</li>'
}

// A transfer or promise can change while a button is focused. Give each
// choice its own identity, including the recipient and the direction of any
// commitment. In particular, asking about the terms is never a vote request.
function replies(s: Story) {
  const id = s.active ?? 'ada',
    m = s.people[id]
  const list: [string, string][] = [
    ['june', 'What happened to June?'],
    ['personal', 'What do you want for yourself?'],
    ['phones', 'Why did you cut cell service?'],
    ['grid', 'Why do you want to shut down the power grid?'],
    ['terms', 'What do you need to vote no?'],
    ['pin', agents.every(a => s.people[a].digit !== undefined) ? 'Mark the red switch on my map.' :
      m.cluePin ? 'Show me your clue on my map.' : 'Mark your station on my map.'],
    ['guide', 'Show me the way.'],
    ['access', 'Please open your shortcut.'],
    ['statement', 'Can I have your signed statement?'],
    [
      'assist',
      {
        ada: 'Please route standby to dispatch.',
        atlas: 'Please redact the patient names.',
        eve: 'Please reserve standby power.'
      }[id]
    ],
    [
      'promise',
      {
        ada: 'I will test the route for the next ambulance.',
        atlas: 'I will protect the families’ privacy.',
        eve: 'I will keep you awake.'
      }[id]
    ],
    ['cost', 'Was June’s death worth it?']
  ]
  const found = s.inventory.some(file => leverageFor(file).agent === id)
  const action = id === 'ada' ? s.patched || teamOnline(s) : id === 'atlas' ? s.tape === 'case' : powered(s) || s.tape === 'copy'
  const progress = !!(action || m.debate || m.heard.length || m.testimonyFrom.length || m.offers.some(o => o.status === 'honored') ||
    m.stance === 'withdraw' || m.digit !== undefined || accepts(s, {...m, petition:true}))
  const opening = !m.turns && !found && !progress
  if (opening) list.splice(5)
  const ideas = argumentsFor(m, found)
  const decision: [string, string][] = []
  if (m.digit !== undefined) decision.push(['repeat-digit', 'Repeat your digit.'])
  else if (!opening && (s.t >= 8 || progress || m.history.some(h => h.speaker === id && /\bdigit|shutdown code/i.test(h.body))))
    decision.push(['digit', 'Give me your digit.'])
  if (m.stance !== 'withdraw' && progress) decision.unshift(['withdraw', 'Will you vote no?'])
  for (const file of s.inventory) {
    const clue = leverageFor(file)
    if (clue.agent === id && m.debate?.clue !== file) ideas.push(['clue-' + file, clue.line])
  }
  list.splice(2, 0, ...ideas)
  list.splice(m.debate?.clue || persuaded(m) || m.stance === 'withdraw' ? 0 : 2 + ideas.length, 0, ...decision)
  if (backing(s)?.id === id) list.push(['reconsider', 'I changed my mind. Don’t share the files.'])
  else if (id === 'atlas' && m.stance === 'connect' && m.heard.includes('consent'))
    list.push(['publish-filtered', 'Share only the route and time.'])
  const hold = s.active === 'ada' && safetyHoldReply(s)
  if (hold) list.splice(2, 0, [signed(s) ? 'hold-signed' : 'hold-witness', hold])
  if (id === 'eve' && !opening)
    list.push(
      promisedCompany(m)
        ? ['leave', 'I have to leave. Goodbye, Eve.']
        : ['stay', 'I’ll stay on the line with you.']
    )
  const last = m.disconnectedAt === m.history.length ? undefined : m.history.at(-1)
  if (last?.speaker === id && asksStandby(last.body) && (onStandby(m)?.changed ?? Infinity) <= last.at)
    list.unshift(['release-standby', 'Yes, release me.'], ['keep-standby', 'No, keep it on.'])
  else if (acceptsStandbyRelease(s, m))
    list.push(['ask-standby', 'Can we renegotiate the promise about standby?'])
  if (last?.speaker === id && last.body === handoverQuestion && (onPhones(m)?.changed ?? Infinity) <= last.at)
    list.unshift(['release-team', 'Yes, release me.'], ['keep-team', 'No, keep them on.'])
  else if (onPhones(m) && s.patched)
    list.push(['ask-team', 'Can we renegotiate the promise about the dispatchers?'])
  if (m.offers.some(p => p.status === 'open' || p.status === 'broken'))
    list.push(['renegotiate', 'Can we renegotiate our deal?'])
  if (!m.reprisal && (m.threats || m.falsehoods || m.offers.some(o => o.status === 'broken')))
    list.push(['apology', 'I’m sorry. I was wrong.'])
  if (s.transfer?.from === id) list.unshift(['cancel', 'Cancel the standby request.'])
  if (s.active === id && pendingVote(s, id)) list.unshift(['wait', 'Wait for my signal before you vote no.'])
  if (wantsApology(m)) {
    const at = list.findIndex(([action]) => action === 'apology')
    if (at >= 0) list.splice(at, 1)
    list.unshift(['apology', 'I’m sorry. I was wrong.'])
  }
  if (m.relisten && !wantsApology(m) && !linesSpent(m) && !persuaded(m) && m.stance === 'connect') {
    const at = list.findIndex(([action]) => action === 'personal')
    if (at >= 0) list.unshift(...list.splice(at, 1))
  }
  if (m.reprisal) {
    const repair = m.reprisal.cause === 'broken' ? 'I broke my promise. Can we renegotiate our deal?'
      : m.reprisal.cause === 'lie' ? 'I lied. I’m sorry.'
      : 'I’m sorry. I was wrong.'
    list.unshift(['repair-' + m.reprisal.cause, repair])
  }
  return list.filter(([action]) => m.stance !== 'withdraw' || (action !== 'grid' && action !== 'terms'))
    .map(([action, line]) => ({key: id + '-' + action, line}))
}

export function suggestions(s: Story) {
  return replies(s).map(reply => reply.line)
}

export function replyFor(s: Story, key: string) {
  return replies(s).find(reply => reply.key === key)?.line
}

export function quick(s: Story, navigation = '') {
  const id = s.active ?? 'ada'
  // Warn before a direct request without predicting anyone’s answer.
  const deciding = count(s) === 1 && s.people[id].stance === 'connect'
  const risk = deciding ? finalWarning(s) : ''
  return shell(
    'quick',
    'Send a message',
    `To ${agentName(s.active ?? 'ada')}`,
    `<div class="scroll stack">${replies(s)
      .map(({line, key}) => {
        const request = key === id + '-withdraw'
        const warn = deciding && (request || key.startsWith(id + '-hold-'))
        const note = request && risk ? ' ' + esc(risk) : ''
        const warning = warn ? 'A second NO vote ends this shift.' + note : esc(replyWarning(s, id, line) ?? '')
        const body = warning ? `<span>${esc(line)}<em class="vote-risk">${warning}</em></span>` : esc(line)
        return `<button data-go="say/${key}">${body}</button>`
      })
      .join('')}</div>
    <footer><button class="minor" data-go="tab/talk">Back to Radio</button></footer>`,
    'tab/talk',
    navigation
  )
}

function archive(s: Story, id: Agent) {
  const blocked = fileBlock(s, 'atlas')
  const m = s.people[id]
  const available: (FileID | Agent)[] = [...s.inventory, ...agents.filter(id => s.people[id].message)]
  return `<div class="scroll stack">
    ${blocked ? '<p role="status">Atlas blocked file transfers. <button data-go="respond/atlas">Talk to Atlas</button></p>' : ''}
    ${available.length ? `<p>Inspect a clue in private or send a copy to ${agentName(id)}.</p>` : '<p>Pick up hidden items or read records at stations. Your clues stay here until you decide what to share.</p>'}
    ${available
      .map(item => {
        const agent = isAgent(item)
        const name = agent ? agentName(item) + '’s statement' : fileNames[item]
        const sent = agent ? m.testimonyFrom.includes(item) : m.heard.includes(item)
        const warning = !blocked && !sent && id !== item && relayWarning(s, id, item)
        return `<div class="row entry">${agent ? `<details data-read="${item}"><summary>${esc(titleCase(name))}</summary>${esc(s.people[item].message)}</details>` :
          `<button class="inspect-file" data-go="inspect/${item}" aria-label="Inspect ${esc(name)}">${esc(titleCase(name))}<small>Inspect</small></button>`}
      ${id === item ? '' : `<button data-go="relay/${item}" aria-label="${sent ? 'Sent to ' : 'Send to '}${agentName(id)} · ${esc(name)}" ${warning ? `aria-describedby="risk-${item}"` : ''} ${sent || blocked ? 'disabled' : ''}>${sent ? 'Sent' : blocked ? 'Blocked' : 'Send to ' + agentName(id)}</button>`}
      ${warning ? `<em class="vote-risk" id="risk-${item}">${esc(warning)}</em>` : ''}</div>`
      })
      .join('')}
    ${carried(s) ? `<p>Carrying &nbsp; / &nbsp; ${carried(s)}</p>` : ''}
    </div>`
}
function record(s: Story, radio?: Partial<RadioState>) {
  const current = spokenTurn(s, radio)
  const call = current?.via === 'wire' ? s.log.findLast(b =>
    b.type === 'call' && b.from === current.speaker && b.at === current.at && b.text === current.body) : undefined
  const offers = agents.flatMap(id =>
    s.people[id].offers.map(
      o =>
        `<div><small>${agentName(id)} &nbsp; / &nbsp; ${esc(titleCase(testimonyStatus(s.people[id], o) ?? o.status))}</small><p>${promises[o.target]}</p>${o.said ? `<q>${esc(o.said)}</q>` : ''}</div>`
    )
  )
  if (s.people.eve.dawn) offers.push(
    `<div><small>Eve &nbsp; / &nbsp; Dawn</small><p>${dawnWord[s.people.eve.dawn]}</p></div>`
  )
  const company = promisedCompany(s.people.eve)
  if (company)
    offers.push(
      `<div><small>Eve &nbsp; / &nbsp; Personal</small><p>You offered to stay on the line. ${
        s.active === 'eve' ? 'Her channel is open.' : 'Switch back to Eve to keep her company.'
      }</p></div>`
    )
  return `<div class="scroll stack"><h3>Promises</h3>${offers.join('') || '<p>No promises made.</p>'}
    <h3>Incident Log</h3><ol class="trail">${trail(s.log.slice().reverse(), call, radio?.output)}</ol></div>`
}

/** Only the actual final exchange can play over the room. A later report
 * has its own authored perspective and cannot stand in for that exchange. */
export function lastWords(s: Story) {
  if (s.ending !== 'isolated') return
  const decision = s.log.findLast(b => b.type === 'vote' && b.from && s.people[b.from].stance === 'withdraw')
  const id = decision?.from
  if (!id || !decision || Math.abs(s.t - decision.at) > 0.01) return
  const line = s.people[id].history.findLast(v => v.speaker === id && Math.abs(v.at - decision.at) < 0.01)
  if (line) return {id, body: line.body}
}

export function report(s: Story, previous?: ShiftRecord, current = shiftResult(s)) {
  const a = current.outcome,
    id = isAgent(a.voice) ? a.voice : undefined
  // A promise with its own consequence (such as Eve at dawn) still
  // belongs to the shift record. Print its text just once on this page.
  const otherPromises = a.bonds.filter(word => !a.facts.some(f => f.story === word))
  const final = lastWords(s)
  return `<div class="report-art ${id ?? 'human'}" aria-hidden="true"></div>
    <div class="report scroll" tabindex="0" ${id ? tint(id) : ''}>
    <div class="report-title">
      <div class="code">Shift Report · ${esc(s.case.deadline)}<br>${esc(titleCase(a.label))} &nbsp; / &nbsp; ${a.time} left</div>
      <h2 tabindex="-1">${esc(titleCase(a.title))}</h2>
      <p>${esc(a.short)}</p>
      <button class="minor watch-ending" data-go="watch-ending"><span aria-hidden="true">▶</span> Watch Ending</button>
      <p role="status" data-film-notice hidden></p>
      <blockquote>“${esc(a.line)}”</blockquote>
      <small>${id ? agentName(id) : 'Operator ' + s.callsign}</small>
    </div>
    <div class="facts">
      <h3>${esc(titleCase(a.head))}</h3>
      ${comparison(previous, current.record)}
      ${a.facts.map(f => `<article ${isAgent(f.source) ? tint(f.source) : ''}><small>${esc(titleCase(f.name))}</small><h3>${esc(titleCase(f.head))}</h3><p>${esc(f.story)}</p></article>`).join('')}
      ${otherPromises.length ? `<article><h3>Your Word</h3>${otherPromises.map(v => `<p>${esc(v)}</p>`).join('')}</article>` : ''}
      <details><summary>How It Happened</summary>
      ${final ? `<p class="last" ${tint(final.id)}><b>${agentName(final.id)}</b> “${esc(final.body)}”</p>` : ''}
      <ol class="trail">${trail(a.trace)}</ol></details>
      <p>${esc(a.again)}</p><small>Case Seed &nbsp; ${s.seed}</small>
    </div>
    </div>
    <footer><button class="primary" data-go="replay">Replay Case</button>
    <button data-go="new">New Case</button><button class="minor" data-go="home">Main Menu</button></footer>`
}
