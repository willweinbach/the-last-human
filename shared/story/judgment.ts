/**
 * The hardware board sees only votes. People can arrive there for different reasons,
 * and a condition that changes before the second vote can undo the first one.
 */
import {agents,agentName,type Agent,type StationID} from '../site.ts'
import {type Story,type FileID,type Memory,type Task,type Reason,promises} from './protocol.ts'
import {changeVote,dispatch,onStandby,teamOnline,event,finish,hasBroken,kept,lock,outstanding,powered,possible,radioBeat,recordSafe,signed,support,watch,withdrawn,desired,count,remaining,satisfied} from './core.ts'
import {fileNames,heading} from './evidence.ts'
import {disclosureLead} from './disclosure.ts'
import {preferred,proposal} from './bargain.ts'
import {holdIntent} from './interpret.ts'
import {reservation,respectedChoice,witnessEvidence} from './reservations.ts'
export const proofHeard=(m:Memory,...ids:FileID[])=>ids.some(f=>m.heard.includes(f))
export const availableWitness=(s:Story,id:Agent)=>agents.find(a=>a!==id&&s.people[a].message)
export const hasCause=(m:Memory)=>m.concerns.some(v=>v==='safety'||v==='accountability')
// A warm conversation and grounds for giving away a shortcut are different.
// Each system can also see work already done on its own equipment.
export function hasStake(s:Story,m:Memory){
 if(m.testimonyFrom.length||m.stance==='withdraw'&&m.reason!=='fear')return true
 const offered=m.offers.some(o=>o.status!=='released'&&o.status!=='broken'&&desired[m.id].some(row=>row.includes(o.target)))
 if(offered)return true
 if(m.id==='ada')return dispatch(s)!=='unsafe'||proofHeard(m,'call','routes','signature')
 if(m.id==='atlas')return s.release||recordSafe(s)||proofHeard(m,'order','consent','call','routes','signature')
 return s.tape==='copy'||powered(s)||s.testimony||proofHeard(m,'echo','order','call')
}
export function safetyHoldReply(s:Story):string|undefined{
 const a=s.people.ada
 if(s.ending||a.stance!=='connect'||hasBroken(a)||dispatch(s)!=='unsafe'||!proofHeard(a,'routes','call'))return
 if(signed(s))return 'I stand by the complaint. Please put the rollout on hold and withdraw.'
 if(a.testimonyFrom.length)return 'Please put the rollout on hold and withdraw.'
}
function backsHold(m:Memory){
 for(let i=m.history.length-1;i>=0;i--){
  const h=m.history[i]
  if(h.speaker!=='you'||h.via==='relay')continue
  const intent=holdIntent(h.body)
  if(intent==='support')return true
  if(intent==='oppose')return false
  if(intent==='protect'&&m.testimonyFrom.length)return true
 }
 return false
}
export function intimidated(s:Story,m:Memory) {
 // Only a credible threat. Never let threat alone overrule every personality.
 if(!s.safety||m.threats<1)return false
 if(m.id==='eve')return m.priority!==2||remaining(s)<=70
 if(m.id==='ada')return m.priority===0&&proofHeard(m,'call','routes')
 return m.priority===2&&signed(s)
}
export function willingToSpeak(m:Memory){
 if(m.threats||m.trust<1||!m.heard.includes('echo'))return false
 return respectedChoice(m)===true
}
export function accepts(s:Story,m:Memory):Reason|undefined {
 if(!m.petition)return
 if(intimidated(s,m))return 'fear'
 if(hasBroken(m))return
 const grounds=m.heard.length>0||kept(m)>0
 if(m.trust<0&&!grounds)return
 switch(m.id){
  case 'ada':{
   if((s.patched||teamOnline(s))&&!reservation(s,m))return 'safe'
   if(s.stay&&(signed(s)||m.testimonyFrom.length>0)&&proofHeard(m,'routes','call'))return 'witness'
   break
  }
  case 'atlas':{
   if(s.tape==='case'&&!reservation(s,m))return 'record'
   if(s.release&&(signed(s)||s.access)&&(m.priority!==0||proofHeard(m,'order','consent','signature')||kept(m)))return 'audit'
   if(signed(s)&&proofHeard(m,'order')&&proofHeard(m,'call')&&support(m)>=4&&witnessEvidence(m)?.yes)return 'witness'
   break
  }
  case 'eve':{
   if(!reservation(s,m)){
    if(powered(s))return 'standby'
    if(s.tape==='copy')return 'copy'
   }
   if(s.testimony&&recordSafe(s)&&willingToSpeak(m)&&(m.priority===2||support(m)>=4))return 'mercy'
   break
  }
 }
}
// Removing the feed must leave a copy Eve would freely accept on its own.
// Use the same judgment as a vote without changing her petition or the feed.
export function acceptsStandbyRelease(s:Story,m:Memory){
 return !!onStandby(m)&&powered(s)&&!m.threats&&accepts({...s,feed:'idle'},{...m,petition:true})==='copy'
}
export function consider(s:Story,who?:Agent,recording?:string){
 if(s.ending)return
 watch(s)
 // A private agreement may alter a real subsystem, but requires evidence.
 const a=s.people.ada, v=s.people.atlas
 if(a.petition&&!s.patched&&!s.stay&&(signed(s)||a.testimonyFrom.length>0)&&proofHeard(a,'routes','call')&&!hasBroken(a)&&a.trust>=1&&(a.priority===2||support(a)>=3)&&backsHold(a)){
  s.stay=true;event(s,'action','Filed a named safety objection. The morning deployment is on hold.','ada','launch',{signal:'stay'})
 }
 if(v.petition&&s.release&&!s.access&&proofHeard(v,'consent')&&(proofHeard(v,'order','call')||v.testimonyFrom.includes('ada'))&&v.concerns.some(c=>c==='truth'||c==='privacy')&&support(v)>=3&&!hasBroken(v)){
  s.access=true;event(s,'action','Deposited the anonymous trace in the independent review queue.'+(s.testimony?' Eve’s statement is protected too.':''),'atlas','recorder',{signal:'escrow'})
 }
 watch(s)
 // Recall invalid approvals first to prevent a stale majority.
 for(const id of withdrawn(s)){
  const m=s.people[id],r=accepts(s,m)
  if(!r){
   changeVote(s,m,hasBroken(m)?'pledge':'recall',false)
   if(!hasBroken(m)&&who!==id)radioBeat(s,id,
    m.threats?'You stepped away from the switch. I’m restoring my vote.':
    id==='ada'?'The safety net is gone. I’m voting to warn them again.':
    id==='atlas'?'The record has changed. My authorization is back on.':
    'I can’t feel the second feed. I have to try the link again.', 'vote','recall')
  }else {
   if(m.reason==='fear'&&r!=='fear')lock(s,id,false)
   m.reason=r
  }
 }
 for(const id of agents){
  const m=s.people[id]
  if(m.stance!=='connect')continue
  const r=accepts(s,m)
  if(r){
   changeVote(s,m,r,true)
   const plan=proposal(id,m.suggestion)
   if(m.suggestion&&r!=='fear'&&plan&&satisfied(s,plan))m.pact=m.suggestion
   if(who!==id){
    // If the invitation itself wins her vote, the recorder and the
    // withdrawal must form one uninterrupted, playable radio entry.
    const start=id==='eve'&&recording?recording+' ':''
    const decision=start&&r==='mercy'?'Keep that part. I withdraw.':consentLine(s,m)
    radioBeat(s,id,start+decision,'vote','withdrawn')
    if(start)recording=undefined
   }
   if(count(s)>=2)break
  }
 }
 if(recording)radioBeat(s,'eve',recording,'cradle','testimony')
 if(count(s)>=2)finish(s,'isolated')
}
export function consentLine(s:Story,m:Memory) {
 switch(m.reason){
  case 'safe':
   if(m.priority===2){
    if(signed(s))return 'Your name is on the complaint. I’ll answer for what happens next. My vote is off.'
    if(m.testimonyFrom.length)return agentName(m.testimonyFrom[0])+' signed. We can answer for that test together. My vote is off.'
    if(s.patched&&proofHeard(m,'routes'))return 'I have the failed run and a clean test beside it. I can answer for both. My vote is off.'
    if(teamOnline(s)&&proofHeard(m,'call'))return 'I heard her wait. I can answer for that. Keep the phones staffed. My vote is off.'
   }
   if(m.priority===1&&!s.patched&&proofHeard(m,'routes'))return 'The team has the line. I can show them where the map failed. My vote is off.'
   if(m.priority===0&&!teamOnline(s)&&proofHeard(m,'call'))return 'Eleven minutes. The new route got a crew to her door in the test. I’ve pulled my vote.'
   return dispatch(s)==='patched'?'A crew just made it to June’s door in the test. I’ve pulled my vote.':'I can hear a dispatcher on every line. My vote is off.'
  case 'witness':return m.id==='atlas'?'I have your name and the order. You’re the witness now. I withdraw.':'The objection is on record. I’ve put the rollout on hold and taken my vote back.'
  case 'audit':return 'The timeline survives. The names stay here. I withdraw my authorization.'
  case 'record':
   if(m.priority===2){
    if(proofHeard(m,'order'))return s.case.manager+' signed the order to cut 041. Keep it with the original. I withdraw.'
    if(signed(s))return 'Your name on the objection gets us a hearing. Take the original. I withdraw.'
    if(m.testimonyFrom.length)return agentName(m.testimonyFrom[0])+' signed a statement. You have the original. I withdraw.'
   }
   if(m.priority===1)return 'Time and route only. Keep the voices in the sealed case. I withdraw.'
   return 'The original is in your hands. Get it out of here. I’ve taken my vote back.'
  case 'standby':
   if(m.priority===1&&proofHeard(m,'echo'))return 'She thought she was me. Maybe I’d rather wake up here. Leave the feed on. I’m withdrawing.'
   if(m.priority===2&&proofHeard(m,'call'))return 'June asked if she should stay. I think I will. Leave the feed on. I’m withdrawing.'
   return 'I can feel the second feed. Please leave it there. I’m withdrawing.'
  case 'copy':return 'There’s another me in that case. I think that’s enough. I’m off the link.'
  case 'mercy':return 'Leave my words with the recording. That’s the part I want to keep. I withdraw.'
  case 'fear':
   if(s.room!=='plant')return m.id==='eve'?'You left the cover up. I’ve taken my vote back. Please don’t go back there.':
    m.id==='ada'?'I know you can get back to the switch. My vote is off.':'The guard is still up. I withdraw under protest.'
   return m.id==='eve'?'All right. My vote is off. Take your hand off that thing.':'I’ve taken it back. Leave the switch alone.'
  default:return 'I’ve withdrawn my vote.'
 }
}
export function task(target:StationID,label:string,detail:string,urgent=false):Task{return {target,label,detail,urgent}}
function share(s:Story,id:Agent,f:FileID){
 const n=agentName(id),label=fileNames[f]
 return s.inventory.includes(f)?
  task(f,'Send '+label+' to '+n,'Open the radio on '+n+' and share '+label+'.'):
  task(f,'Find '+label,'Take '+label+' from '+heading(f)+' and share it with '+n+'.')
}
export function finalWarning(s:Story){
 const due=outstanding(s),unsafe=dispatch(s)==='unsafe'
 if(due){
  const name=agentName(due.id)
  return (unsafe?'The route is unsafe. ':'')+(possible(s,due.p.target)?
   promises[due.p.target]+' or renegotiate with '+name+'.':'Talk to '+name+' about the broken promise.')
 }
 return unsafe?'The failed route is still due to ship.':!recordSafe(s)?'The case still needs protection.':!powered(s)&&s.tape!=='copy'?'Eve is still scheduled for erasure.':''
}
export function lead(s:Story,id:Agent):Task {
 const m=s.people[id]
 const broken=m.offers.find(o=>o.status==='broken')
 const vote=task('vote','Ask '+agentName(id)+' to withdraw',count(s)?
  'This second vote ends the incident. '+(finalWarning(s)||'Ask by radio when you’re ready.'):
  'Use the radio to ask for a vote against the link.')
 // A possible second vote must still warn about every outstanding deal,
 // including cases where the operator has chosen to keep Eve awake.
 if(m.stance==='connect'&&count(s)===0&&m.offers.some(o=>o.target==='manual'&&o.status==='open')&&!teamOnline(s)&&s.patched){
  return s.feed==='dispatch'?task('launch','Put humans on the line','Connect human dispatch at Dispatch control in Operations.'):
   task('power','Power human dispatch','The route passed. To keep your other promise, route standby to dispatch at the Plant.')
 }
 if(m.stance==='withdraw')return task('vote','Keep your agreement','One more withdrawal cancels the link.')
 if(accepts(s,{...m,petition:true}))return vote
 // The switch is a last resort. A file in hand still leaves time for a radio vote.
 const need=reservation(s,m)
 if(remaining(s)<25&&s.room==='plant'&&(s.safety||broken||!need?.label.startsWith('Send ')))return task('kill','Decide on emergency shutdown','The switch erases all three live systems. '+(s.tape==='case'?'The sealed case survives.':s.tape==='copy'?'Eve’s copy survives.':'The raw record is lost.'),true)
 if(broken){
  const f=broken.target
  if(f==='power'||f==='manual')return task('power','Restore the standby feed',promises[f]+'.',true)
  if(!possible(s,f))return task('vote','Address the broken promise','Explain what happened to '+agentName(id)+' or ask to renegotiate.',true)
 }
 if(need)return need
 const pledged=m.offers.filter(o=>o.status==='open').map(o=>o.target)
 const preference=pledged[0]??preferred(m)
 const want=preference??desired[id][m.priority][0]
 if(id==='ada'){
  if(dispatch(s)!=='unsafe')return proofHeard(m,'routes','call')?vote:share(s,id,s.inventory.includes('routes')?'routes':'call')
  const witness=availableWitness(s,id)
  const hearing=preference!=='fix'&&preference!=='manual'
  if(hearing&&!signed(s)&&!m.testimonyFrom.length&&witness&&proofHeard(m,'call','routes')&&hasCause(m)){
   return task('vote','Send '+agentName(witness)+'’s statement to Ada','From Files, relay the signed statement to Ada. She can file a safety objection.')
  }
  const hold=safetyHoldReply(s)
  if(hearing&&hold)return task('vote','Ask for a safety hold','Tell Ada by radio, “'+hold+'”')
  if(want==='testify'){
   if(!proofHeard(m,'call','routes'))return share(s,id,'call')
   if(!signed(s))return task('signature','Sign a sworn statement','Give Ada a name she can put on an objection. Sign at Intake.')
   if(m.trust<1)return task('launch','Offer a safe alternative','Ask Ada what she needs from a human dispatcher.')
  }
  if((want==='manual'&&(s.feed!=='cradle'||preference==='manual'))||s.feed==='dispatch'&&preference!=='fix'){
   if(s.feed!=='dispatch')return task('power','Power human dispatch','Route standby to dispatch at the Plant, or repair the route in Operations.')
   return task('launch','Put humans on the line','Select Human dispatch in Operations.')
  }
  if(!s.inventory.includes('routes'))return task('routes','Find the failed route','Inspect Route validation in Operations before testing a safe alternative.')
  return task('launch','Validate a safe route','Use the route log to pass a new test at Dispatch control.')
 }
 if(id==='atlas'){
  if(recordSafe(s))return share(s,id,s.inventory.includes('order')?'order':'consent')
  if((want==='proof'||s.tape==='held')&&possible(s,'proof')&&want!=='privacy'){
   if(s.tape==='rack')return task('tape','Collect the witness capsule','Pick up the only blank capsule in North Hall. It can hold the record or Eve.')
   return task('recorder','Seal the original','Write the capsule at Case recorder. It can never be reused.')
  }
  if(!signed(s)&&want==='testify')return task('signature','Become the witness','Sign the sworn statement at Intake.')
  if(signed(s)&&proofHeard(m,'call')&&proofHeard(m,'order')&&m.trust>=2&&witnessEvidence(m)?.yes!==false){
   const detail=m.petition?'Say you’ll answer for the missing minute. '+(count(s)?'I may withdraw now, ending this shift.':'I can withdraw now.'):
    'Tell Atlas you will answer for the cover-up. Ask him to withdraw.'
   return task('vote','Offer to testify',detail)
  }
  if(!s.release){
   if(!s.inventory.includes('consent'))return task('consent','Read the consent register','The families specified which fields can leave the building.')
   return task('recorder','Prepare a public record','Filter the public file at Case recorder using the consent register.')
  }
  if(!signed(s))return task('signature','Secure independent review','Sign at Intake, or show Atlas the consent form and deletion order and propose an anonymous review.')
  return vote
 }
 if(powered(s)||s.tape==='copy')return share(s,id,'echo')
 if(want==='witness'&&(s.testimony||recordSafe(s)||preference==='witness')){
  if(!proofHeard(m,'echo'))return share(s,id,'echo')
  if(m.threats)return s.safety?task('kill','Lower the cover','Eve won’t give a statement under threat. Close the cover first.'):
   task('vote','Apologize to Eve','Tell Eve you were wrong to threaten her.')
  if(!willingToSpeak(m)){
   if(m.trust<1&&s.testimony)return task('power','Offer Eve another morning',s.bridged?'Her bridge is still connected. Restore standby to the cradle in the Plant.':'She no longer trusts you with her words. Route standby to her cradle and bridge it in Compute.')
   return task('vote','Ask what she wants',s.testimony?'Eve’s words are on file. Ask what she wants for herself before asking for her vote.':'Ask Eve what she wants for herself before inviting her to speak for the record.')
  }
  if(!s.testimony)return task('cradle','Invite Eve to leave a statement','Offer her a voice in the record at the continuity cradle.')
  if(!recordSafe(s)){
   if(s.tape==='held')return task('recorder','Seal the original','Carry her statement alongside the sealed recording.')
   if(!s.release)return s.inventory.includes('consent')?task('recorder','Prepare a public record','Remove private details at Case recorder to protect Eve’s statement.'):share(s,'atlas','consent')
   return task('signature','Secure independent review','Take responsibility at Intake so Eve’s words reach the board.')
  }
  // A sufficient witness would already have passed accepts above.
  // If she still needs more, leave the physical alternatives available.
 }
 if((want==='copy'||s.feed==='dispatch'&&preference!=='power')&&possible(s,'copy')&&(s.feed!=='cradle'||preference==='copy')){
  if(s.tape==='rack')return task('tape','Collect the witness capsule','There’s one blank capsule in North Hall. It can hold Eve or the record.')
  if(!s.inventory.includes('echo'))return task('echo','Find the continuity sequence','Read the earlier build in Compute Hall. The test ends in four notes.')
  return task('cradle','Save a copy of Eve','At the cradle, play the test notes in order and write the capsule.')
 }
 if(s.feed!=='cradle')return task('power','Power the continuity cradle',
  (s.bridged?'Restore standby at the Plant. Eve’s bridge is still connected.':'Route standby to Eve in the Plant.')+
  (s.feed==='dispatch'?' Human dispatch will lose its reserve.':''))
 return task('cradle','Connect Eve to standby','Bridge standby power at the continuity cradle in Compute Hall.')
}
export function nextTask(s:Story):Task {
 const publication=disclosureLead(s)
 if(publication)return publication
 if(s.active&&s.people[s.active].stance==='connect')return lead(s,s.active)
 const list=agents.filter(a=>s.people[a].stance==='connect')
 const id=list.find(a=>s.people[a].petition)??list.find(a=>s.people[a].turns)??list[0]??'ada'
 const next=lead(s,id)
 return s.active&&s.active!==id?{...next,detail:'For '+agentName(id)+' · '+next.detail}:next
}
