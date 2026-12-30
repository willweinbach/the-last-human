import {agents, type Agent} from '../site.ts'
import {promises, type Story} from '../story/protocol.ts'
import {clean,regretIntent} from '../story/interpret.ts'
import {choiceEvidence,testimonyStatus,witnessEvidence} from '../story/reservations.ts'
import {introduction,promisedCompany} from '../story/memory.ts'
import {settledTurn,withoutQuotes} from '../story/repairs.ts'
import {jolted,secondsUntil,timeLost} from '../story/reprisal.ts'

// A channel carries only its owner's memories. Other agents expose their
// public vote, never their words, offers, fears or evidence.
export function scene(s:Story, id:Agent, includeText=true) {
 const m = s.people[id]
 const history = m.history.filter(h => (h.speaker === id || h.speaker === 'you') && (includeText || h.via !== 'text'))
 // Keep the first exchange and the latest decision, including the
 // question behind a short yes or no. Stay within the same 14-turn frame.
 const keep=new Set<typeof history[number]>()
 if(history.length>12){
  const first=history.slice(0,-12).findIndex(h=>h.speaker==='you')
  if(first>=0)for(const h of history.slice(first,first+2))keep.add(h)
  if(id==='eve'||id==='atlas'){
   const evidence=id==='eve'?choiceEvidence:witnessEvidence
   const index=evidence({...m,history})?.index
   if(index!==undefined)for(const h of history.slice(Math.max(0,index-1),index+1))keep.add(h)
  }
 }
 for(let i=history.length-1;i>=0&&keep.size<14;i--)keep.add(history[i])
 const recent=history.filter(h=>keep.has(h))
 // Retain a few older first-person facts without making up a biography.
 // They are operator quotes, never promoted to verified instrument readings.
 const earlier=history.filter(h=>h.speaker==='you'&&h.via!=='relay'&&!recent.includes(h))
 const operatorName=introduction({...m,history})??null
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
 // A mutually agreed handover still counts as work done, even after
 // releasing other promises. Each service earns credit at most once.
 const retired=m.offers.filter(o=>o.status==='released').reverse()
 const keepReleased=new Set<typeof retired[number]>()
 for(const target of ['manual','power']){
  const handover=retired.find(o=>o.target===target&&o.handedOver)
  if(handover)keepReleased.add(handover)
 }
 for(const o of retired){
  if(keepReleased.size===2)break
  keepReleased.add(o)
 }
 const offers=m.offers.filter(o=>o.status!=='released'||keepReleased.has(o))
 return {
  id, seed:s.seed, t:s.t, room:s.room, operatorName,
  // The tab checkpoint retains decisions without retaining dialogue.
  // A recalled answer is context, never a fresh "yes" on this call.
  recalled:includeText&&!m.recalled?null:id==='eve'?choiceEvidence(m)?.yes??null:id==='atlas'?witnessEvidence(m)?.yes??null:null,
  dawn:id==='eve'?m.dawn??null:null,
  debate:m.debate?{
   harm:m.debate.harm?(includeText?clean(m.debate.harm,160):'raised'):undefined,
   alternative:m.debate.alternative?(includeText?clean(m.debate.alternative,160):'raised'):undefined,
   clue:m.debate.clue,
  }:null,
  digit:m.digit??null, unlocked:!!s.unlocked,mark:m.mark??null,
  hinted:m.hinted??null,cluePin:m.cluePin??null,conversationTurns:m.conversationTurns??0,
  reprisal:m.reprisal?{phase:m.reprisal.phase,cause:m.reprisal.cause,
   seconds:Math.ceil(secondsUntil(s,m.reprisal.until)-1e-9),
   ...(id==='eve'?{lost:timeLost(s)}:{}),
   ...(jolted(s,id)?{activeFor:Math.ceil(secondsUntil(s,m.reprisal.jolt!)-1e-9)}:{})}:null,
  feed:s.feed, tape:s.tape, manual:s.manual, patched:s.patched, stay:s.stay, release:s.release, access:s.access,
  bridged:s.bridged, testimony:s.testimony, safety:s.safety,
  reservation:s.transfer?.from ?? null, reserveSeconds:s.transfer?Math.max(0,Math.ceil(s.transfer.until-s.t)):0,
  withdrawn:agents.filter(a => s.people[a].stance === 'withdraw'),
  opening:s.introductoryRound!==undefined,playedCall:!!s.playedCall,recentCall:s.playedAt!==undefined&&s.playedAt<=s.t&&s.t-s.playedAt<=60,
  inventory:s.inventory.slice(), heard:m.heard.slice(), witnesses:m.testimonyFrom.slice(),
  signed:Boolean(m.message), petition:m.petition, concerns:m.concerns.slice(), trust:m.trust,
  misreads:m.misreads??0,closings:m.closings??0,relisten:!!m.relisten,
  moves:m.moves.slice(-4), reason:m.reason, actions:m.actions, turns:m.turns, threats:m.threats,
  falsehoods:m.falsehoods, regrets:m.regrets, open:m.open, addressed:m.addressed,
  earlier:[...new Set(quotes.map(q=>clean(q,180)))],guide:m.guide??null,
  company:company?(!company.body||!includeText&&company.via==='text'?'Offered to stay on this channel.':clean(settledTurn(company.body),180)):null,
  history:recent.map(h=>({speaker:h.speaker, body:clean(h.body,500), via:h.via,...(h.closed?{closed:true as const}:{})})),
  offers:offers.map(o=>({target:o.target,status:o.status,said:includeText&&o.said?clean(o.said,190):promises[o.target],
   ...((!includeText||!o.said)&&testimonyStatus(m,o)?{appearance:true as const}:{}),
   ...(o.handedOver?{handedOver:true as const}:{})})),
 }
}

export type Scene = ReturnType<typeof scene>
