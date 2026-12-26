import {
  agents,
  agentName,
  people,
  rooms,
  stations,
  isAgent,
  type Agent,
  type StationID
} from '../../shared/site.ts'
import {carried, count, onPhones, onStandby, signed, stanceName} from '../../shared/story/core.ts'
import {buttons, description, powerName} from '../../shared/story/consoles.ts'
import {acceptsStandbyRelease, safetyHoldReply, finalWarning} from '../../shared/story/judgment.ts'
import {backing} from '../../shared/story/disclosure.ts'
import {asksStandby, handoverQuestion} from '../../shared/story/followup.ts'
import {testimonyStatus} from '../../shared/story/reservations.ts'
import {promisedCompany} from '../../shared/story/memory.ts'
import {documentFor, fileNames, pulseSymbols, anonymousMask, privateMask} from '../../shared/story/evidence.ts'
import {isFile, promises, type Story, type Choice, type FileID} from '../../shared/story/protocol.ts'
import {comparison, shiftResult, type ShiftRecord} from './comparison.ts'
import {pendingVote, relayWarning, replyWarning, voteWarning} from './petition.ts'
import {esc, key, tint, channel, clockAt, trail, shell} from './view.ts'

export const portrait = (id: Agent) => `<span aria-hidden="true" class="headshot ${id}"></span>`

function file(s: Story, id: FileID) {
  const d = documentFor(s, id)
  return `<article class="file">
    <div class="code">${esc(d.source)} &nbsp;·&nbsp; ${esc(d.time)}</div>
    <h3>${esc(d.title)}</h3>
    <blockquote>${esc(d.lead)}</blockquote>
    <p>${esc(d.body)}</p>
    <p class="memo">${esc(d.note)}</p>
  </article>`
}

function choice(c: Choice, warning?: string) {
  const selected = !!c.group && c.hot
  const field = c.id.startsWith('field-')
  const explanation = field ? (selected ? 'Include on apply' : 'Hide on apply') : c.explanation
  return `<button class="choice${c.hot ? ' chosen' : ''}${c.danger ? ' caution' : ''}" data-go="act/${c.id}" ${c.disabled ? 'disabled' : ''}
    ${c.group && c.group !== 'Restoration sequence' ? `aria-pressed="${!!selected}"` : ''} ${c.hold ? `data-hold="${c.hold}"` : ''}>
    <span>${esc(c.title)}${c.id === 'pull' ? '<em class="continuous">Permanent shutdown. Release to cancel.</em><em class="tap-confirm">Permanent shutdown. Press twice to commit.</em>' : explanation ? `<em>${esc(explanation)}</em>` : ''}${warning ? `<em class="vote-risk">${esc(warning)}</em>` : ''}</span>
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
    <div class="code">Standby supply</div>
    <div class="feed-now"><b>${name}</b><span>${now}</span></div>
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
  return `<div class="outgoing${s.release ? ' filtered' : ''}" role="status"><small>Queued</small><b>${outgoing}</b></div>
    <p class="desc">${esc(description(s, 'recorder'))}</p>`
}

export function station(s: Story, id: StationID) {
  const node = stations[id],
    room = rooms[node.room]
  const read = isFile(id) && (id !== 'signature' || signed(s))
  const control = buttons(s, id)
  let body = read ? file(s, id) : `<p class="desc">${esc(description(s, id))}</p>`
  if (id === 'power') body = feedPanel(s)
  if (id === 'recorder') body = recorderPanel(s)
  if (id === 'vote') {
    body += `<div class="code">${count(s)} of 2 withdrawals</div><div class="board">${agents.map(a => `<div ${tint(a)}>${portrait(a)}<b>${agentName(a)}</b><small>${stanceName(s.people[a].stance)}</small></div>`).join('')}</div>`
  }
  if (id === 'signature' && !read)
    body += `<blockquote>I witnessed the omission of case 041. I request a hearing, with protection for the callers.</blockquote>`
  if ((id === 'recorder' || id === 'cradle') && s.tape !== 'rack') {
    body += `<div class="cartridge"><span>Capsule</span><b>${carried(s)}</b></div>`
  }
  if (id === 'cradle' && s.tape === 'held') {
    body += `<div class="notes" role="status" aria-label="Restoration sequence">${Array.from({length: 4}, (_, i) => `<span>${pulseSymbols[s.sequence[i]] ?? '—'}</span>`).join('')}</div>`
  }
  const clue = ({cradle: 'echo', recorder: 'consent', launch: 'routes'} as Partial<Record<StationID, FileID>>)[id]
  if (clue && s.inventory.includes(clue)) {
    body += `<details class="reference" data-read="reference"><summary>Radio file &nbsp; / &nbsp; ${fileNames[clue]}</summary>${file(s, clue)}</details>`
  }

  if (id === 'echo' && !control.some(c => c.id === 'play')) {
    body +=
      '<button class="choice" data-go="echo-play"><span>Replay the message<em>Earlier Eve</em></span></button>'
  }
  if (id === 'echo' || id === 'call')
    body += '<button class="minor" data-go="stop-recording" hidden>Stop playback ' + key('X') + '</button>'

  for (const c of control) {
    if (!c.group) body += choice(c, voteWarning(s, id, c))
    else if (control.find(other => other.group === c.group) === c) {
      body += `<fieldset class="bank ${id}"><legend>${id === 'recorder' ? 'Public copy · Draft' : esc(c.group)}</legend>
        ${control
          .filter(o => o.group === c.group)
          .map(c => choice(c))
          .join('')}</fieldset>`
    }
  }
  return shell(
    'terminal',
    `${room.name} &nbsp; / &nbsp; ${room.number}`,
    node.label,
    `<div class="response" role="status" hidden></div><div class="scroll stack" style="--accent:${id === 'kill' ? '#ff697b' : room.color}">${body}</div>
    <footer><button data-go="close" class="minor">${key('E')} Step away</button><button class="minor" data-go="map">Floor plan</button></footer>`,
    'close'
  )
}

export type RadioTab = 'talk' | 'files' | 'log'
export function receiver(s: Story, tab: RadioTab, online: boolean, available = true) {
  const a = s.active ?? 'ada',
    m = s.people[a]
  const controls = online
    ? '<button data-go="ptt">Hold to talk</button>'
    : available
      ? '<button data-go="live">Live radio</button>'
      : '<button data-go="tab/files">Send evidence</button>'
  const labels = {talk: 'Channel', files: 'Files', log: 'Record'}
  return shell(
    'radio',
    `Private radio &nbsp; / &nbsp; <span class="phase"></span>`,
    people[a].tag,
    `
    <div class="tuning" ${tint(a)}>${portrait(a)}
      <div><strong>${agentName(a)}</strong><small>${stanceName(m.stance)}</small></div>
      <div class="meter" aria-hidden="true"><i></i></div>
    </div>
    <div class="channels" ${tint(a)}>${agents.map(id => `<button data-go="ch/${id}" ${tint(id)} aria-pressed="${id === a}">${channel(id)} &nbsp; ${agentName(id)}</button>`).join('')}</div>
    <nav>${(['talk', 'files', 'log'] as const).map(t => `<button class="minor" data-go="tab/${t}" aria-pressed="${t === tab}">${labels[t]}${t === 'files' ? ` &nbsp;<span class="file-count">${s.inventory.length + agents.filter(id => s.people[id].message).length}</span>` : ''}</button>`).join('')}</nav>
    ${
      tab === 'talk'
        ? `<ol class="scroll transcript" aria-label="Conversation with ${agentName(a)}" ${tint(a)}>${history(s)}</ol>
      <div class="cue-notice" role="status" hidden></div>
      <div class="compose">
        <form id="message"><input aria-label="Message to ${agentName(a)}" placeholder="Talk to ${agentName(a)}…" maxlength="500" name="message" autocomplete="off" autocapitalize="sentences" enterkeyhint="send"><button type="submit">Send</button></form>
        <div class="row"><button data-go="quick">Quick replies</button>${controls}</div>
        <div class="row"><button class="minor" data-go="interrupt">Interrupt</button><button class="minor" data-go="hint">Next lead</button></div>
      </div>`
        : tab === 'files'
          ? archive(s, a)
          : record(s)
    }
  `,
    'close'
  )
}

export function history(s: Story) {
  const m = s.people[s.active ?? 'ada']
  return (
    m.history
      .map(
        t => `<li class="${t.speaker}"><small>${t.speaker === 'you' ? 'You' : agentName(t.speaker)} &nbsp; ${clockAt(t.at)}</small>
    <div>${esc(t.body)}</div></li>`
      )
      .join('') || '<li>Channel open. Ask what happened to June.</li>'
  )
}

// A transfer or promise can change while a button is focused. Give each
// choice its own identity, including the recipient and the direction of any
// commitment. In particular, asking about the terms is never a vote request.
export function replies(s: Story) {
  const id = s.active ?? 'ada',
    m = s.people[id]
  const list: [string, string][] = [
    ['june', 'What happened to June?'],
    ['terms', 'What do you need to withdraw?'],
    ['withdraw', 'Will you withdraw your vote?'],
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
        ada: 'I will fix the unsafe route.',
        atlas: 'I will protect the families’ privacy.',
        eve: 'I will keep you awake.'
      }[id]
    ],
    ['personal', 'What do you want for yourself?']
  ]
  if (backing(s)?.id === id) list.push(['reconsider', 'I changed my mind about opening the link.'])
  else if (id === 'atlas' && m.stance === 'connect' && m.heard.includes('consent'))
    list.push(['publish-filtered', 'I support opening the link, but only with the callers protected.'])
  const hold = s.active === 'ada' && safetyHoldReply(s)
  if (hold) list.splice(2, 0, [signed(s) ? 'hold-signed' : 'hold-witness', hold])
  if (id === 'eve')
    list.push(
      promisedCompany(m)
        ? ['leave', 'I have to leave. Goodbye, Eve.']
        : ['stay', 'I’ll stay on the line with you.']
    )
  const last = m.history.at(-1)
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
  if (m.threats || m.falsehoods || m.offers.some(o => o.status === 'broken'))
    list.push(['apology', 'I’m sorry. I was wrong.'])
  if (s.transfer?.from === id) list.unshift(['cancel', 'Cancel the standby request.'])
  if (s.active === id && pendingVote(s, id)) list.unshift(['wait', 'Wait for my signal before you withdraw.'])
  return list.map(([action, line]) => ({key: id + '-' + action, line}))
}

export function suggestions(s: Story) {
  return replies(s).map(reply => reply.line)
}

export function replyFor(s: Story, key: string) {
  return replies(s).find(reply => reply.key === key)?.line
}

export function quick(s: Story) {
  const id = s.active ?? 'ada'
  // Warn before a direct request without predicting anyone’s answer.
  const deciding = count(s) === 1 && s.people[id].stance === 'connect'
  const risk = deciding ? finalWarning(s) : ''
  return shell(
    'quick',
    'One tap to transmit',
    `To ${agentName(s.active ?? 'ada')}`,
    `<div class="scroll stack">${replies(s)
      .map(({line, key}) => {
        const request = key === id + '-withdraw'
        const warn = deciding && (request || key.startsWith(id + '-hold-'))
        const note = request && risk ? ' ' + esc(risk) : ''
        const warning = warn ? 'A second withdrawal ends this shift.' + note : esc(replyWarning(s, id, line) ?? '')
        const body = warning ? `<span>${esc(line)}<em class="vote-risk">${warning}</em></span>` : esc(line)
        return `<button data-go="say/${key}">${body}</button>`
      })
      .join('')}</div>
    <footer><button class="minor" data-go="tab/talk">Back to radio</button></footer>`,
    'tab/talk'
  )
}

function archive(s: Story, id: Agent) {
  const m = s.people[id]
  const available: (FileID | Agent)[] = [...s.inventory, ...agents.filter(id => s.people[id].message)]
  return `<div class="scroll stack">
    ${available.length ? `<p>Choose what ${agentName(id)} can see.</p>` : `<p>Inspect a record to save it here. Call 041 is in the Shift Office.</p><button data-go="route/call">Find Call 041</button>`}
    ${available
      .map(item => {
        const agent = isAgent(item)
        const name = agent ? agentName(item) + '’s statement' : fileNames[item]
        const sent = agent ? m.testimonyFrom.includes(item) : m.heard.includes(item)
        const warning = !sent && id !== item && relayWarning(s, id, item)
        return `<div class="row entry"><details data-read="${item}"><summary>${name}</summary>${agent ? esc(s.people[item].message) : file(s, item)}</details>
      ${id === item ? '' : `<button data-go="relay/${item}" aria-label="${sent ? 'Sent to ' : 'Send to '}${agentName(id)} · ${esc(name)}" ${warning ? `aria-describedby="risk-${item}"` : ''} ${sent ? 'disabled' : ''}>${sent ? 'Sent' : 'Send to ' + agentName(id)}</button>`}
      ${warning ? `<em class="vote-risk" id="risk-${item}">${esc(warning)}</em>` : ''}</div>`
      })
      .join('')}
    ${carried(s) ? `<p>Carrying &nbsp; / &nbsp; ${carried(s)}</p>` : ''}
    </div>`
}
function record(s: Story) {
  const offers = agents.flatMap(id =>
    s.people[id].offers.map(
      o =>
        `<div><small>${agentName(id)} &nbsp; / &nbsp; ${testimonyStatus(s.people[id], o) ?? o.status}</small><p>${promises[o.target]}</p><q>${esc(o.said)}</q></div>`
    )
  )
  const company = promisedCompany(s.people.eve)
  if (company)
    offers.push(
      `<div><small>Eve &nbsp; / &nbsp; Personal</small><p>You offered to stay on the line. ${
        s.active === 'eve' ? 'Her channel is open.' : 'Switch back to Eve to keep her company.'
      }</p></div>`
    )
  return `<div class="scroll stack"><h3>Promises</h3>${offers.join('') || '<p>No promises made.</p>'}
    <h3>Incident log</h3><ol class="trail">${trail(s.log.slice().reverse())}</ol></div>`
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
  const final = lastWords(s)
  return `<div class="report-art ${id ?? 'human'}" aria-hidden="true"></div>
    <div class="report scroll" tabindex="0" ${id ? tint(id) : ''}>
    <div class="report-title">
      <div class="code">${a.label} &nbsp; / &nbsp; ${a.time}</div>
      <h2>${a.title}</h2>
      <p>${esc(a.short)}</p>
      <blockquote>“${esc(a.line)}”</blockquote>
      <small>${id ? agentName(id) : 'Operator ' + s.callsign}</small>
    </div>
    <div class="facts">
      <h3>${esc(a.head)}</h3>
      ${comparison(previous, current.record)}
      ${a.facts.map(f => `<article ${isAgent(f.source) ? tint(f.source) : ''}><small>${esc(f.name)}</small><h3>${esc(f.head)}</h3><p>${esc(f.story)}</p></article>`).join('')}
      ${a.bonds.length ? `<article><h3>Your word</h3>${a.bonds.map(v => `<p>${esc(v)}</p>`).join('')}</article>` : ''}
      <details><summary>How it happened</summary>
      ${final ? `<p class="last" ${tint(final.id)}><b>${agentName(final.id)}</b> “${esc(final.body)}”</p>` : ''}
      <ol class="trail">${trail(a.trace)}</ol></details>
      <p>${esc(a.again)}</p><small>Case seed &nbsp; ${s.seed}</small>
    </div>
    </div>
    <footer><button class="primary" data-go="replay">Replay case</button>
    <button data-go="new">New case</button><button class="minor" data-go="home">Main menu</button></footer>`
}
