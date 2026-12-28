import {agents, agentName} from '../../shared/site.ts'
import {signed, teamOnline, withdrawn} from '../../shared/story/core.ts'
import {aftermath, promiseOutcome, retainedExcerpt, reprisals, type Aftermath} from '../../shared/story/after.ts'
import {backing} from '../../shared/story/disclosure.ts'
import {dawnWord} from '../../shared/story/dawn.ts'
import {promisedCompany} from '../../shared/story/memory.ts'
import {promises, type Story} from '../../shared/story/protocol.ts'
import {esc} from './view.ts'
import {titleCase} from '../../shared/title-case.ts'

// This is the whole record kept between consecutive runs. Retain no previous
// incident, voice data, dialogue, log, quotes from promises or player input.
export function shiftRecord(s: Story, result: Aftermath = aftermath(s)) {
  const stop = s.ending === 'shutdown'
  const heading = (name: string) => result.facts.find(f => f.name === name)?.head
  const endorsed = s.ending === 'released' ? backing(s) : undefined
  const agreed = withdrawn(s)
  const digits = agents.filter(id => s.people[id].digit !== undefined)
  const words = heading('Eve’s story')
  const record = heading('The record')
  const company = stop && promisedCompany(s.people.eve)
  // Persist fixed labels only. The original phrasing can contain private
  // details, and the order in which deals were struck is immaterial.
  const agreements = agents.flatMap(id =>
    s.people[id].offers
      .filter(o => o.status !== 'released' || o.handedOver)
      .map(o => agentName(id) + ' · ' + promiseOutcome(s, o, s.people[id]) + ' · ' + promises[o.target])
  )
  if(s.people.eve.dawnRetraction)agreements.push('Eve · Taken back · '+dawnWord[s.people.eve.dawnRetraction.promise])
  if(s.people.eve.dawn)agreements.push('Eve · '+(stop?'Broken':heading('Your word to Eve')||'Personal')+' · '+dawnWord[s.people.eve.dawn])
  return {
    seed: s.seed,
    title: result.title,
    time: result.time,
    events: {
      'Files sent online': heading('The files') ?? 'None',
      'Your position': endorsed ? (endorsed.privacy ? 'You wanted the names kept private' : 'You wanted to send the files online') : '',
      Objection: signed(s) ? 'Signed under your pass number' : '',
      Dispatch: heading('The next call') ?? 'The switch cut off Dispatch',
      'Human backup': !stop && s.patched && teamOnline(s) ? 'Operators stayed on the line' : '',
      'Case 041': record ?? (s.release ? 'Everyone could see when the robots blocked calls' : 'Anyone can hear the calls'),
      'What Atlas sent': s.access ? 'Atlas sent an anonymous trace. It shows when the robots blocked calls.' : '',
      'Radio clip': retainedExcerpt(s) ? 'Five seconds of June’s call' : '',
      'Your word': [...new Set(agreements)].sort().join(' / '),
      'Eve at Kestrel': heading('Eve') ?? 'The switch erased Eve',
      'Eve’s statement': words ?? 'No statement taken',
      'Last call': company ? (s.active === 'eve' ? 'You stayed with Eve' : 'Eve’s line went quiet') : '',
      'Who voted no': agreed.map(agentName).join(' and ') || 'No one voted no',
      'Changed by your argument': agreed.filter(id => s.people[id].reason === 'persuaded').map(agentName).join(' and '),
      'Who shared a digit': digits.map(agentName).join(', '),
      'Red switch': stop ? 'Pulled' : s.unlocked ? 'Unlocked' : 'Locked',
      'How they fought back': reprisals(s).join(' '),
      'Under pressure': agreed.filter(id => s.people[id].reason === 'fear').map(agentName).join(' and ') || ''
    }
  }
}

export type ShiftRecord = ReturnType<typeof shiftRecord>

export function shiftResult(s: Story) {
  const outcome = aftermath(s)
  const title = s.ending === 'released' ? 'The lights went out everywhere' : 'The lights stayed on'
  return {outcome: {...outcome, title}, record: shiftRecord(s, outcome)}
}

function endingTitle(title: string) {
  switch (title) {
    case 'BROADCAST': return 'Lights out · Names shared'
    case 'OPEN LINE': return 'Lights out · Names hidden'
    case 'SILENCE': return 'Lights on · Robots erased'
    case 'ONE REMAINS': return 'Lights on · Capsule saved'
    case 'UNDER DURESS': return 'Lights on · A vote made in fear'
    case 'HELD IN TRUST': return 'Lights on · Proof saved'
    case 'OFFLINE': return 'Lights on · Two no votes'
    default: return title
  }
}

export function comparison(previous: ShiftRecord | undefined, current: ShiftRecord) {
  if (!previous || previous.seed !== current.seed) return ''
  const fields = Object.keys(current.events) as (keyof ShiftRecord['events'])[]
  const changes = fields.filter(k => current.events[k] !== previous.events[k])
  if (previous.title === current.title && !changes.length) return ''
  const show = (s: string) => s ? esc(s) : '—'
  // A different promise can change the ending even when the same two
  // people withdraw and nobody's physical circumstances have changed.
  return `<details class="shift-comparison">
    <summary>What Changed This Shift</summary>
    <table><thead><tr>
      <th scope="col">Last Time <span>${esc(previous.time)}</span></th>
      <th scope="col">This Time <span>${esc(current.time)}</span></th>
    </tr></thead>
    <tbody><tr><td>${esc(titleCase(endingTitle(previous.title)))}</td><td>${esc(titleCase(endingTitle(current.title)))}</td></tr></tbody>
    ${changes.map(k => `<tbody>
      <tr><th scope="rowgroup" colspan="2">${esc(titleCase(k))}</th></tr>
      <tr><td>${show(previous.events[k])}</td><td>${show(current.events[k])}</td></tr>
    </tbody>`).join('')}
    </table>
  </details>`
}
