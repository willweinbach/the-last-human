import {agents, type Agent} from '../site.ts'
import type {Story} from '../story/protocol.ts'
import {clean,regretIntent} from '../story/interpret.ts'
import {introduction,promisedCompany} from '../story/memory.ts'
import {settledTurn,withoutQuotes} from '../story/repairs.ts'

// A channel carries only its owner's memories. Other agents expose their
// public vote, never their words, offers, fears or evidence.
export function scene(s:Story, id:Agent) {
 const m = s.people[id]
 const history = m.history.filter(h => h.speaker === id || h.speaker === 'you')
 const recent = history.slice(-12)
 // Keep one early exchange alive even after a long negotiation.
 if (history.length > 12) {
  const first = history.slice(0,-12).findIndex(h => h.speaker === 'you')
  if (first >= 0) recent.unshift(...history.slice(first,Math.min(first+2,history.length-12)))
 }
 // Retain a few older first-person facts without making up a biography.
 // They are operator quotes, never promoted to verified instrument readings.
 const earlier=history.slice(0,-12).filter(h=>h.speaker==='you'&&h.via!=='relay'&&!recent.includes(h))
 const operatorName=introduction(m)??null
 const identity=operatorName?earlier.findLast(h=>introduction({...m,history:[h]})===operatorName):undefined
 // Reported speech and questions like "Do you think I lied?" should not
 // displace the actual introduction, personal memory or earlier admission.
 const statements=earlier.map(h=>settledTurn(h.body)).filter(Boolean).map(line=>({line,own:withoutQuotes(line)}))
 const memory=/\b(?:my (?:mother|father|sister|brother|son|daughter|family|friend)|i (?:remember|came back|grew up|was there|worked|used to|heard her))\b/i
 const admission=/\b(?:i (?:lied|failed|hurt|was wrong|made a mistake|broke|never told|need you to know)|my fault|forgive me)\b/i
 const quotes=[
  identity&&settledTurn(identity.body),
  statements.findLast(h=>memory.test(h.own)&&!h.own.includes('?'))?.line,
  statements.findLast(h=>admission.test(h.own)&&!h.own.includes('?')&&regretIntent(h.own)!=='discuss')?.line
 ].filter((h):h is string=>Boolean(h))
 const company=promisedCompany(m)
 const pending = m.offers.filter(o=>o.status!=='released')
 const released = m.offers.filter(o=>o.status==='released').slice(-2)
 return {
  id, seed:s.seed, t:s.t, room:s.room, operatorName,
  feed:s.feed, tape:s.tape, manual:s.manual, patched:s.patched, stay:s.stay, release:s.release, access:s.access,
  bridged:s.bridged, testimony:s.testimony, safety:s.safety,
  reservation:s.transfer?.from ?? null, reserveSeconds:s.transfer?Math.max(0,Math.ceil(s.transfer.until-s.t)):0,
  withdrawn:agents.filter(a => s.people[a].stance === 'withdraw'),
  inventory:s.inventory.slice(), heard:m.heard.slice(), witnesses:m.testimonyFrom.slice(),
  signed:Boolean(m.message), petition:m.petition, concerns:m.concerns.slice(), trust:m.trust,
  moves:m.moves.slice(-4), reason:m.reason, actions:m.actions, turns:m.turns, threats:m.threats,
  falsehoods:m.falsehoods, regrets:m.regrets, open:m.open, addressed:m.addressed,
  earlier:[...new Set(quotes.map(q=>clean(q,180)))],guide:m.guide??null,
  company:company?clean(settledTurn(company.body),180):null,
  history:recent.map(h=>({speaker:h.speaker, body:clean(h.body,500), via:h.via})),
  offers:pending.concat(released).sort((a,b)=>a.at-b.at).map(o=>({target:o.target,status:o.status,said:clean(o.said,190),...(o.handedOver?{handedOver:true as const}:{})})),
 }
}

export type Scene = ReturnType<typeof scene>
