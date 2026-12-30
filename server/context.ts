import {agents,locations,stationNames} from '../shared/site.ts'
import {approaches, cares, files, pledges, promises, LIMIT, type Story, type Reason} from '../shared/story/protocol.ts'
import {newIncident} from '../shared/story/core.ts'
import {clean} from '../shared/story/interpret.ts'
import {messages} from '../shared/story/conversation.ts'
import {activeSeconds,joltSeconds} from '../shared/story/reprisal.ts'
import type {Scene} from '../shared/radio/scene.ts'

export function check(ok:unknown):asserts ok {
 if (!ok) throw new Error('Invalid radio frame')
}
export function object(raw:unknown): Record<string,unknown> {
 check(raw && typeof raw === 'object' && !Array.isArray(raw))
 return raw as Record<string,unknown>
}
export function words(raw:unknown, length:number) {
 check(typeof raw === 'string' && raw.length <= length && clean(raw,length))
 return clean(raw,length)
}
export function choice<T extends string>(raw:unknown, options:readonly T[]):T {
 check(typeof raw === 'string' && options.includes(raw as T))
 return raw as T
}
function array<T>(raw:unknown, max:number, parse:(item:unknown)=>T) {
 check(Array.isArray(raw) && raw.length <= max)
 return raw.map(parse)
}
function list<T extends string>(raw:unknown, options:readonly T[]) {
 const items = array(raw,options.length,v=>choice(v,options))
 check(new Set(items).size === items.length)
 return items
}
function integer(raw:unknown,min=0,max=65535) {
 check(typeof raw === 'number' && Number.isInteger(raw) && raw >= min && raw <= max)
 return raw
}
function bool(raw:unknown) {
 check(typeof raw === 'boolean')
 return raw
}
function hidden(raw:unknown){
 if(raw==null)return null
 const file=choice(raw,files)
 check(file!=='signature')
 return file
}
const reasons = ['init','safe','witness','audit','record','standby','mercy','copy','self','fear','pledge','recall','exposed','rearmed','persuaded'] as const satisfies Reason[]

// Construct new values rather than sharing the browser's object graph or
// accepting instructions, role names, model parameters, target URLs or tools.
export function parseScene(raw:unknown):Scene {
 const a=object(raw)
 const id=choice(a.id,agents)
 const debate=a.debate==null?null:object(a.debate)
 const reprisal=a.reprisal==null?null:object(a.reprisal)
 const activeFor=reprisal?.activeFor===undefined?0:integer(reprisal.activeFor,0,joltSeconds)
 if(activeFor)check(reprisal?.phase==='warning'&&activeFor<=integer(reprisal.seconds,0,60))
 const operatorName=a.operatorName==null?null:words(a.operatorName,60)
 check(operatorName===null||/^\p{L}[\p{L}'’-]{0,29}$/u.test(operatorName))
 check(typeof a.t === 'number' && a.t >= 0 && a.t <= LIMIT)
 const lost=reprisal?.lost===undefined?0:integer(reprisal.lost,0,joltSeconds+(reprisal.phase==='active'?activeSeconds:0))
 if(lost)check(id==='eve'&&2*lost<=a.t+1e-8&&(!activeFor||lost+activeFor<=joltSeconds))
 const out:Scene={
  id,seed:integer(a.seed,0,0xffffffff),t:a.t,room:choice(a.room,locations),operatorName,
  recalled:a.recalled==null||id==='ada'?null:bool(a.recalled),
  dawn:a.dawn==null||id!=='eve'?null:choice(a.dawn,['memory','defence']),
  debate:debate&&{
   harm:debate.harm==null?undefined:words(debate.harm,160),
   alternative:debate.alternative==null?undefined:words(debate.alternative,160),
   clue:debate.clue==null?undefined:choice(debate.clue,files),
  },
  digit:a.digit==null?null:integer(a.digit,0,9),unlocked:a.unlocked==null?false:bool(a.unlocked),
  mark:a.mark==null?null:choice(a.mark,stationNames),
  hinted:hidden(a.hinted),cluePin:hidden(a.cluePin),conversationTurns:integer(a.conversationTurns??0,0,3),
  reprisal:reprisal&&{phase:choice(reprisal.phase,['warning','active']),cause:choice(reprisal.cause,['threat','lie','insult','broken']),
   seconds:integer(reprisal.seconds,0,60),...(id==='eve'?{lost}:{}),...(activeFor?{activeFor}:{})},
  feed:choice(a.feed,['idle','dispatch','cradle']),tape:choice(a.tape,['rack','held','case','copy']),
  manual:bool(a.manual),patched:bool(a.patched),stay:bool(a.stay),release:bool(a.release),access:bool(a.access),
  bridged:bool(a.bridged),testimony:bool(a.testimony),safety:bool(a.safety),reservation:a.reservation===null?null:choice(a.reservation,agents),
  reserveSeconds:integer(a.reserveSeconds,0,60),
  guide:a.guide===null?null:choice(a.guide,stationNames), earlier:array(a.earlier,3,v=>words(v,180)),
  company:a.company===null?null:words(a.company,180),
  opening:a.opening===undefined?false:bool(a.opening),playedCall:a.playedCall===undefined?false:bool(a.playedCall),
  recentCall:a.recentCall===undefined?false:bool(a.recentCall),
  withdrawn:list(a.withdrawn,agents),inventory:list(a.inventory,files),heard:list(a.heard,files),witnesses:list(a.witnesses,agents),
  signed:bool(a.signed), petition:bool(a.petition), concerns:list(a.concerns,cares), trust:integer(a.trust,-4,5),
  misreads:integer(a.misreads??0,0,2),closings:integer(a.closings??0,0,2),relisten:bool(a.relisten??false),
  moves:array(a.moves,4,v=>choice(v,approaches)),reason:choice(a.reason,reasons),actions:integer(a.actions),turns:integer(a.turns),
  threats:integer(a.threats),falsehoods:integer(a.falsehoods),regrets:integer(a.regrets),open:bool(a.open),addressed:bool(a.addressed),
  history:array(a.history,14,v=>{
   const h=object(v)
   return {speaker:choice(h.speaker,[id,'you']),body:words(h.body,500),via:choice(h.via,['voice','text','relay','wire']),
    ...(h.closed===true?{closed:true as const}:{})}
  }),
  offers:array(a.offers,10,v=>{
   const p=object(v)
   if(p.appearance!==undefined)check(p.appearance===true&&id==='atlas'&&p.target==='testify'&&p.status==='honored')
   if(p.handedOver!==undefined)check(p.handedOver===true&&p.status==='released'&&(
    p.target==='manual'&&a.patched===true||
    p.target==='power'&&id==='eve'&&a.tape==='copy'&&a.bridged===true))
   return {target:choice(p.target,pledges),status:choice(p.status,['open','honored','broken','released']),said:words(p.said,190),
    ...(p.appearance?{appearance:true as const}:{}),...(p.handedOver?{handedOver:true as const}:{})}
  }),
 }
 check(!out.witnesses.includes(id) && out.heard.every(file=>out.inventory.includes(file)))
 check(!out.debate?.clue||out.inventory.includes(out.debate.clue))
 check(!out.cluePin||out.cluePin===out.hinted)
 return out
}

// Rebuild the selected view for read-only use by shared language and lead
// helpers. Never replay the rest of the cast from a partial conversation.
export function preview(v:Scene):Story {
 const s = newIncident(v.seed)
 s.t=v.t
 if(v.opening)s.introductoryRound=Math.max(...agents.map(a=>s.people[a].next))
 if(v.playedCall)s.playedCall=true
 if(v.playedCall&&v.recentCall)s.playedAt=s.t
 s.room=v.room
 s.feed=v.feed
 s.tape=v.tape
 s.manual=v.manual
 s.patched=v.patched
 s.stay=v.stay
 s.release=v.release
 s.access=v.access
 s.bridged=v.bridged
 s.testimony=v.testimony
 s.safety=v.safety
 if(v.unlocked)s.unlocked=true
 s.inventory=v.inventory.slice()
 s.active=v.id
 if(v.reservation)s.transfer={from:v.reservation,for:v.reservation==='eve'?'cradle':'dispatch',until:s.t+v.reserveSeconds}
 for(const id of v.withdrawn)s.people[id].stance='withdraw'
 const m=s.people[v.id]
 if(v.dawn)m.dawn=v.dawn
 if(v.recalled!=null)m.decisionThrough=v.history.length
 const appearance=v.offers.some(p=>p.appearance)?[0]:[]
 if(v.recalled!=null||appearance.length||v.company)m.recalled={appearance,
  ...(v.company?{company:0}:{}),
  ...(v.recalled==null?{}:v.id==='eve'?{choice:v.recalled}:{witness:v.recalled})}
 if(v.debate)m.debate={...v.debate}
 if(v.digit!=null)m.digit=v.digit
 if(v.reprisal){
  const {phase,cause,seconds,activeFor=0,lost=0}=v.reprisal
  // Only the part of Eve's warning when the clock is accelerated costs
  // two incident seconds per real second.
  const fast=v.id==='eve'?(phase==='active'?seconds:activeFor):0
  // The radio preview has no incident log. Fold the time already
  // spent on the faster clock into its start, excluding the gap.
  m.reprisal={phase,cause,since:v.t-2*lost,until:v.t+seconds+fast,
   ...(phase==='warning'&&(activeFor||lost)?{jolt:v.t+activeFor+fast}:{})}
 }
 m.heard=v.heard.slice()
 m.testimonyFrom=v.witnesses.slice()
 m.guide=v.guide??undefined
 m.mark=v.mark??undefined
 m.hinted=v.hinted??undefined
 m.cluePin=v.cluePin??undefined
 m.conversationTurns=v.conversationTurns
 m.message=v.signed?messages[v.id]:''
 m.petition=v.petition
 m.concerns=v.concerns.slice()
 m.trust=v.trust
 if(v.misreads)m.misreads=v.misreads
 if(v.closings)m.closings=v.closings
 if(v.relisten)m.relisten=true
 m.moves=v.moves.slice()
 m.reason=v.reason
 m.actions=v.actions
 m.turns=v.turns
 m.threats=v.threats
 m.falsehoods=v.falsehoods
 m.regrets=v.regrets
 m.open=v.open
 m.addressed=v.addressed
 m.history=v.history.map(h=>({...h,at:0}))
 m.offers=v.offers.map(p=>({...p,said:p.said===promises[p.target]?'':p.said,at:0,changed:0}))
 m.lastHeard=v.history.findLast(h=>h.speaker==='you')?.body ?? ''
 m.lastSaid=v.history.findLast(h=>h.speaker===v.id)?.body ?? ''
 return s
}
