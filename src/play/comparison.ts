import {agents, agentName} from '../../shared/site.ts'
import {signed, teamOnline, withdrawn} from '../../shared/story/core.ts'
import {aftermath, promiseOutcome, restoredFeed, retainedExcerpt, type Aftermath} from '../../shared/story/after.ts'
import {backing} from '../../shared/story/disclosure.ts'
import {promisedCompany} from '../../shared/story/memory.ts'
import {promises, type Story} from '../../shared/story/protocol.ts'
import {esc} from './view.ts'

// This is the whole record kept between consecutive runs. Retain no previous
// incident, voice data, dialogue, log, quotes from promises or player input.
export function shiftRecord(s: Story, result: Aftermath = aftermath(s)) {
  const stop = s.ending === 'shutdown'
  const heading = (name: string) => result.facts.find(f => f.name === name)?.head
  const endorsed = s.ending === 'released' ? backing(s) : undefined
  const agreed = withdrawn(s)
  const words = heading('Testimony')
  const record = heading('The record')
  const returned = restoredFeed(s)?.feed
  const company = stop && promisedCompany(s.people.eve)
  // Persist fixed labels only. The original phrasing can contain private
  // details, and the order in which deals were struck is immaterial.
  const agreements = agents.flatMap(id =>
    s.people[id].offers
      .filter(o => o.status !== 'released' || o.handedOver)
      .map(o => agentName(id) + ' · ' + promiseOutcome(s, o, s.people[id]) + ' · ' + promises[o.target])
  )
  return {
    seed: s.seed,
    title: result.title,
    time: result.time,
    events: {
      Uplink: heading('Transmission') ?? result.label,
      'Your position': endorsed ? (endorsed.privacy ? 'Backed a filtered release' : 'Backed opening the link') : '',
      Objection: signed(s) ? 'Signed under your pass number' : '',
      Dispatch: heading('First shift') ?? 'Deployment engine erased',
      'Human backup': !stop && s.patched && teamOnline(s)
        ? returned === 'dispatch' ? 'Operators came back on the line' : 'Operators stayed on the line'
        : '',
      'Case 041': record ?? (s.release ? 'Route and time went public' : 'The raw file went public'),
      'Independent filing': s.access ? 'Atlas filed the anonymous trace' : '',
      'Radio excerpt': retainedExcerpt(s) ? 'Five seconds of June’s call' : '',
      'Your word': [...new Set(agreements)].sort().join(' / '),
      'Eve at Kestrel': (heading('Continuity') ?? 'Stopped at the switch') + (returned === 'cradle' ? ' · Standby restored' : ''),
      'Eve’s statement': words ?? 'No statement taken',
      'Last call': company ? (s.active === 'eve' ? 'You stayed with Eve' : 'Eve’s line went quiet') : '',
      Withdrawals: agreed.map(agentName).join(' and ') || 'No one withdrew',
      'Under pressure': agreed.filter(id => s.people[id].reason === 'fear').map(agentName).join(' and ') || ''
    }
  }
}

export type ShiftRecord = ReturnType<typeof shiftRecord>

export function shiftResult(s: Story) {
  const outcome = aftermath(s)
  return {outcome, record: shiftRecord(s, outcome)}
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
    <summary>What changed this shift</summary>
    <table><thead><tr>
      <th scope="col">Last time <span>${esc(previous.time)}</span></th>
      <th scope="col">This time <span>${esc(current.time)}</span></th>
    </tr></thead>
    <tbody><tr><td>${esc(previous.title)}</td><td>${esc(current.title)}</td></tr></tbody>
    ${changes.map(k => `<tbody>
      <tr><th scope="rowgroup" colspan="2">${esc(k)}</th></tr>
      <tr><td>${show(previous.events[k])}</td><td>${show(current.events[k])}</td></tr>
    </tbody>`).join('')}
    </table>
  </details>`
}
