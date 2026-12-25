import {agents,agentName,people,seeded,type Agent,type StationID} from '../site.ts'
import {LIMIT,type Story,type Memory,type Feed} from './protocol.ts'
import {displayTime,event,finish,hasBroken,lock,powered,radioBeat,remaining,routePower,signed,withdrawn} from './core.ts'
import {lead,consider} from './judgment.ts'
import {defect} from './evidence.ts'
const warningTimes=[60,180,300,420,510,540,570,590,600]
export function transferRequest(s:Story,id:Agent,to:Feed) {
 if(s.transfer||s.feed!=='idle'||to==='idle')return false
 s.transfer={from:id,for:to,until:s.t+22}
 event(s,'alert','Standby requested for '+(to==='dispatch'?'human dispatch':'the continuity cradle')+'. Cancel at the Plant or by radio.',id,'power',{signal:'requested'})
 return true
}
function initiative(s:Story,id:Agent) {
 const m=s.people[id]
 const rnd=seeded(s.seed^Math.imul(m.actions+1,56837)^Math.imul(people[id].channel,855))
 m.actions++
 m.next=s.t+54+Math.floor(rnd()*59)
 if(remaining(s)<32)return
 if(m.stance==='withdraw'){
  // An isolated system that has already conceded stops lobbying. Its physical help stays.
  if(!m.open)lock(s,id,false)
  return
 }
 const hostile=hasBroken(m)||m.trust<0||m.threats>0
 if(hostile){
  if(m.open)lock(s,id,true)
  if(m.guide){m.guide=undefined;event(s,'action','Switched off the guidance lights.',id,undefined,{signal:'dark'})}
  if(m.actions%2===0&&hasBroken(m)){
   radioBeat(s,id,id==='eve'?'I know you’re still there. Was it ever a choice?':id==='atlas'?'I still have a record of what you promised.':'I can’t put a promise on the line. Come back to me.','vote')
  }
  return
 }
 let target=lead(s,id).target
 const trusted=m.trust>=2||m.heard.length>0
 if(!m.open&&(trusted||m.actions>1&&rnd()>.53)){
  lock(s,id,false)
  if(s.active!==id&&s.t<480)radioBeat(s,id,id==='atlas'?'The west doors are open. Take the short way to the files.':id==='eve'?'I let the east hatch go. The Plant is just through there.':'I’ve opened the passage from Compute. Hurry.',target)
  return
 }
 if(id!=='atlas'&&s.feed==='idle'&&!s.transfer&&!m.promisedHelp&&target==='power'&&(m.actions>1||m.petition)){
  if(transferRequest(s,id,id==='eve'?'cradle':'dispatch')){
   m.promisedHelp=true
   radioBeat(s,id,id==='eve'?'I put in for the empty power line. Tell me to stop if you need it.':'I’m reserving standby for the dispatchers. Say so if I should leave it.', 'power')
   return
  }
 }
 if(id==='atlas'&&m.heard.includes('consent')&&m.concerns.includes('privacy')&&!s.release&&m.actions>1){
  s.audit=10;s.release=true
  radioBeat(s,id,'I listened to the families. I’ve cut the names and the audio from the public copy.','recorder','filtered')
  event(s,'action','Removed personal fields from the transmission.',id,'recorder',{signal:'filter'})
  consider(s)
  return
 }
 if(!m.acting&&m.actions>=2){
  m.acting=true
  event(s,'action',id==='eve'?'Diverted the compute lights to memory retention.':id==='atlas'?'Switched the archive to evidence lighting.':'Activated the night dispatch line.',id,target,{signal:'load'})
 }
 if((trusted||m.actions===1)&&!m.guide&&target!=='vote'){
  m.guide=target
  event(s,'action','Lit a route to '+lead(s,id).label.toLowerCase()+'.',id,target,{signal:'guide',target})
 }
 if(s.active===id&&m.turns>0||m.actions>3||s.t>520)return
 const hint=lead(s,id)
 const unaware=m.turns===0
 const message=(!unaware&&m.actions>1)?hint.detail:
  id==='ada'?(m.actions===1?'I kept the last minute of June’s call in the Shift Office. Will you listen?':'Dispatch goes live at '+s.case.deadline+'. The same map. Real callers this time.'):
  id==='atlas'?(m.actions===1?'A director signed the order. It’s on paper in the Shift Office.':'Ask the families what they agreed to. I have their forms in the vault.'):
  m.actions===1?'I’ve found my previous build. She was awake, too.':'There’s only one capsule. Tell me before you put something in it.'
 radioBeat(s,id,message,hint.target,'lead')
}
function alert(s:Story) {
 const left=remaining(s)
 if(left===0){finish(s,'released');return}
 if(left===90||left===60||left===30||left===10){
  const warning=left===90?'The outside relay is warming up.':left===60?'One minute. The emergency switch is in the Plant.':left===30?'Thirty seconds until transmission.':'Transmission in ten seconds.'
  event(s,'clock',warning,undefined,'vote',{signal:left===60?'minute':'countdown'})
 }else if(left===300||left===180){
  event(s,'clock',left===300?'Five minutes until the link opens.':'Three minutes. Two withdrawals still cancel the link.',undefined,'vote',{signal:'time'})
 }
}
/** Chronologically process exact crossed times. Timers are invariant to the display refresh rate. */
export function advance(s:Story,dt:number){
 if(!Number.isFinite(dt)||dt<=0||s.ending)return
 const end=Math.min(LIMIT,s.t+dt)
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
