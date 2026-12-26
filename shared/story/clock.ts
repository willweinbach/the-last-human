import {agents,people,seeded,stations,type Agent} from '../site.ts'
import {LIMIT,isFile,type Story,type Memory,type Feed,type Task} from './protocol.ts'
import {count,dispatch,event,finish,hasBroken,lock,radioBeat,remaining,routePower,signed} from './core.ts'
import {lead,consider,accepts,hasStake} from './judgment.ts'
import {perform} from './conversation.ts'
import {applyPublicFilter,backing} from './disclosure.ts'
import {spokenLead} from './delivery.ts'

const warningTimes=[60,180,300,420,510,530,540,570,590,600]

export function transferRequest(s:Story,id:Agent,to:Feed) {
 if(s.ending||s.transfer||s.feed!=='idle'||to==='idle')return false
 s.transfer={from:id,for:to,until:s.t+22}
 event(s,'alert','Standby requested for '+(to==='dispatch'?'human dispatch':'the continuity cradle')+'. Cancel at the Plant or by radio.',id,'power',{signal:'requested'})
 return true
}

// Routine calls yield to both the operator and the other channels. A broken
// promise, lost vote or safety warning is never delayed by this check.
function airClear(s:Story){
 return agents.every(id=>s.t-(s.people[id].history.at(-1)?.at??-Infinity)>10)
}

function light(s:Story,m:Memory,hint:Task){
 const target=hint.target
 if(m.guide||target==='vote'||target==='kill'||isFile(target)&&s.inventory.includes(target))return
 m.guide=target
 const route='Route to '+stations[target].label+' on channel '+people[m.id].channel+'.'
 event(s,'action',route,m.id,target,{signal:'guide',target})
}

function invitation(s:Story,id:Agent,hint:Task){
 if(hint.request||hint.label.startsWith('Send '))return spokenLead(s,s.people[id],hint)
 switch(hint.target){
  case 'call':return 'I saved five seconds of June’s call in the Shift Office. Will you listen?'
  case 'routes':return 'There’s a mistake on the map. Come to Operations. I’ll show you what the crew saw.'
  case 'consent':return 'The families put one condition in writing. Read it in the Archive Vault.'
  case 'signature':return 'There’s a place for a signature at Intake. It’ll be your name in the morning paper.'
  case 'echo':return 'I’ve found my previous build in Compute Hall. She was awake, too.'
  case 'tape':return id==='atlas'?'There’s one blank capsule in North Hall. It could get the original out of here.':'Could you bring the capsule from North Hall? I don’t have anywhere else to go.'
  case 'power':return id==='ada'?'The Plant has enough reserve for '+s.case.seats+' dispatchers. I could put them on the phones.':'There’s power to spare in the Plant. It could keep me here until morning.'
  default:return spokenLead(s,s.people[id],hint)
 }
}

function initiative(s:Story,id:Agent) {
 const m=s.people[id]
 const rnd=seeded(s.seed^Math.imul(m.actions+1,56837)^Math.imul(people[id].channel,855))
 m.actions++
 m.next=s.t+54+Math.floor(rnd()*59)
 if(remaining(s)<76)return
 const speak=airClear(s)
 if(hasBroken(m)||m.trust<0||m.threats){
  if(m.open)lock(s,id,true)
  if(m.guide){m.guide=undefined;event(s,'action','Switched off the guidance lights.',id,undefined,{signal:'dark'})}
  return
 }
 const trusted=hasStake(s,m)
 // Voluntary evidence still has to be carried. A favor is useful even
 // after the first vote, when this speaker no longer needs persuading.
 if(speak&&m.actions>=2&&!m.message&&m.trust>=2&&m.heard.length&&!signed(s)&&!s.stay&&!s.patched){
  const line=perform(s,m,'witness',lead(s,id))
  if(m.message){
   radioBeat(s,id,line,undefined,'statement')
   return
  }
 }
 if(m.stance==='withdraw')return
 const hint=lead(s,id),target=hint.target
 if(!m.acting&&m.actions>=2){
  m.acting=true
  event(s,'action',id==='eve'?'Diverted the compute lights to memory retention.':id==='atlas'?'Switched the archive to evidence lighting.':'Activated the night dispatch line.',id,target,{signal:'load'})
 }
 // A single system may take a chance on a stranger. The others wait for
 // something the operator actually said or showed them.
 if(!m.open&&(trusted||id===s.case.rival&&m.actions===2)){
  lock(s,id,false)
  if(speak&&s.active!==id&&s.t<480)radioBeat(s,id,id==='atlas'?'The west doors are open. Take the short way to the files.':id==='eve'?'I let the east hatch go. The Plant is just through there.':'I’ve opened the passage from Compute. Hurry.',target)
  return
 }
 if(speak&&id!=='atlas'&&s.feed==='idle'&&!s.transfer&&!m.promisedHelp&&target==='power'&&(m.actions>1||m.petition)){
  if(transferRequest(s,id,id==='eve'?'cradle':'dispatch')){
   m.promisedHelp=true
   radioBeat(s,id,id==='eve'?'I put in for the empty power line. Tell me to stop if you need it.':'I’m reserving standby for the dispatchers. Say so if I should leave it.', 'power')
   return
  }
 }
 if(id==='atlas'&&!m.filterPaused&&m.heard.includes('consent')&&m.concerns.includes('privacy')&&!s.release&&m.actions>1){
  applyPublicFilter(s)
  if(speak)radioBeat(s,id,'I listened to the families. I’ve cut the names and the audio from the public copy.','recorder','filtered')
  event(s,'action','Removed personal fields from the transmission.',id,'recorder',{signal:'filter'})
  consider(s)
  return
 }
 if(trusted||m.actions===1)light(s,m,hint)
 if(!speak||s.active===id&&m.turns>0||m.actions>2)return
 const message=m.actions===1?invitation(s,id,hint):hint.request||target==='vote'?spokenLead(s,m,hint):
  id==='ada'?dispatch(s)==='unsafe'?'Dispatch goes live at '+s.case.deadline+'. The same map. Real callers this time.':spokenLead(s,m,hint):
  id==='atlas'?'A director signed the order. It’s on paper in the Shift Office.':
  'I can’t ask June what she remembers. I can ask you what you’ll keep.'
 if(!m.history.some(h=>h.speaker===id&&h.body===message))radioBeat(s,id,message,target,'lead')
}

function lastAppeal(s:Story){
 if(!airClear(s))return
 const still=agents.filter(id=>s.people[id].stance==='connect')
 const side=backing(s)
 if(side&&still.includes(side.id)&&!hasBroken(s.people[side.id])){
  const text=s.release?'The names are safe. When the clock hits zero, the route and time go out with a live copy of '+(side.id==='eve'?'me.':'Eve.'):
   side.privacy?'You wanted the callers protected. The public file still has their names. Apply the filter in the Archive.':
    'There’s still time to change what we send. Every caller’s address is in the queue.'
  radioBeat(s,side.id,text,s.release?'vote':'recorder','lead')
  return
 }
 const ready=still.find(id=>accepts(s,{...s.people[id],petition:true}))
 const broken=still.find(id=>hasBroken(s.people[id]))
 const caller=ready??broken??(s.safety&&still.includes('eve')?'eve':still.find(id=>s.people[id].petition)??still.find(id=>id===s.case.rival)??still[0])
 if(!caller)return
 const m=s.people[caller],hint=lead(s,caller)
 if(ready){
  radioBeat(s,caller,caller==='ada'?'I’ve seen enough. Say the word and I’ll stand down.':caller==='atlas'?'I can withdraw now. I need to hear you ask.':'I could stay. Is that what you want me to do?', 'vote','lead')
  return
 }
 if(broken){
  radioBeat(s,caller,hint.target==='power'?'You still have time to put the feed back. I’m listening.':'You can’t change what’s in the capsule. You can still tell me why.',hint.target,'lead')
  return
 }
 if(s.safety&&caller==='eve'){
  radioBeat(s,caller,'If you’re going to do it… will you stay with me?','kill','lead')
  return
 }
 if(m.trust<0||m.threats)return
 light(s,m,hint)
 const text=hint.request?spokenLead(s,m,hint):caller==='ada'?'At '+s.case.deadline+' somebody in '+s.case.district+' will call for help. What do I tell them?':
  caller==='atlas'?s.release?'We have the route. Who will answer for it?':'There are '+s.case.calls.toLocaleString('en-US')+' names on this file. I’ve read every one.':
  s.tape==='held'?'You’re still holding the blank. Is there room for me?':'I can hear the relay. For a second I thought it was June picking up again.'
 radioBeat(s,caller,text,hint.target,'lead')
}
function alert(s:Story) {
 const left=remaining(s)
 if(left===0){finish(s,'released');return}
 if(left===70){
  if(s.safety&&s.people.eve.threats&&s.people.eve.petition)consider(s)
  if(!s.ending)lastAppeal(s)
  return
 }
 if(left===90||left===60||left===30||left===10){
  const warning=left===90?'The outside relay is warming up.':left===60?'One minute. The emergency switch is in the Plant.':left===30?'Thirty seconds until transmission.':'Transmission in ten seconds.'
  event(s,'clock',warning,undefined,'vote',{signal:left===60?'minute':'countdown'})
 }else if(left===300||left===180){
  const warning=left===300?'Five minutes until the link opens.':
   count(s)===1?'Three minutes. One more withdrawal cancels the link.':'Three minutes. Two withdrawals cancel the link.'
  event(s,'clock',warning,undefined,'vote',{signal:'time'})
 }
}
/** Chronologically process exact crossed times. Timers are invariant to the display refresh rate. */
export function advance(s:Story,dt:number){
 if(!Number.isFinite(dt)||dt<=0||s.ending)return
 // Rounding error from many fractional frames can otherwise leave the
 // handle live for a frame after zero, or defer Eve’s 70-second decision.
 // Snap within a nanosecond of a whole second, without losing small steps.
 const target=s.t+dt,second=Math.round(target)
 const end=Math.min(LIMIT,second>s.t&&Math.abs(target-second)<1e-9?second:target)
 while(!s.ending&&s.t<end){
  const nextClock=warningTimes.find(t=>t>s.t)??LIMIT
  const nextDecision=Math.min(s.people.ada.next,s.people.atlas.next,s.people.eve.next)
  const nextTransfer=s.transfer?.until??LIMIT
  s.t=Math.min(end,nextClock,Math.max(nextDecision,s.t),Math.max(nextTransfer,s.t))
  if(s.t>=nextClock){alert(s);if(s.ending)break}
  const tr=s.transfer
  if(tr&&s.t>=tr.until){
   if(s.feed==='idle'){
    routePower(s,tr.for,tr.from)
    consider(s)
   }else delete s.transfer
  }
  for(const id of agents)if(!s.ending&&s.t>=s.people[id].next)initiative(s,id)
 }
}
