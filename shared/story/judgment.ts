/**
 * The hardware board sees only votes. People can arrive there for different reasons,
 * and a condition that changes before the second vote can undo the first one.
 */
import {agents,agentName,stations,rooms,type Agent,type StationID} from '../site.ts'
import {LIMIT,type Story,type FileID,type Memory,type Task,type Reason,type Pledge,promises} from './protocol.ts'
import {changeVote,dispatch,event,finish,hasBroken,kept,lock,powered,possible,radioBeat,recordSafe,signed,support,watch,withdrawn,desired,count,remaining,displayTime,routePower} from './core.ts'
import {defect,fileNames,heading} from './evidence.ts'
export const proofHeard=(m:Memory,...ids:FileID[])=>ids.some(f=>m.heard.includes(f))
export const hasCause=(m:Memory)=>m.concerns.some(v=>v==='safety'||v==='accountability')
export function intimidated(s:Story,m:Memory) {
 // Only a credible threat. Never let threat alone overrule every personality.
 if(!s.safety||m.threats<1)return false
 if(m.id==='eve')return m.priority!==2||remaining(s)<70
 if(m.id==='ada')return m.priority===0&&proofHeard(m,'call','routes')
 return m.priority===2&&signed(s)
}
export function humane(s:Story,m:Memory){
 return m.concerns.some(v=>v==='agency'||v==='solidarity'||v==='continuity')&&m.threats===0&&m.trust>=1
}
export function accepts(s:Story,m:Memory):Reason|undefined {
 if(!m.petition)return
 if(intimidated(s,m))return 'fear'
 if(hasBroken(m))return
 const grounds=m.heard.length>0||kept(m)>0
 if(m.trust<0&&!grounds)return
 switch(m.id){
  case 'ada':{
   const mode=dispatch(s)
   if(mode==='manual'&& (m.priority===0||grounds||m.concerns.includes('safety')))return 'safe'
   if(mode==='patched'&&(m.priority===1||grounds||hasCause(m)))return 'safe'
   if(s.stay&&(signed(s)||m.testimonyFrom.length>0)&&proofHeard(m,'routes','call')&&hasCause(m))return 'witness'
   break
  }
  case 'atlas':{
   if(s.tape==='case'&&(m.priority===0||s.release||proofHeard(m,'order','consent','signature')))return 'record'
   if(s.release&&(signed(s)||s.access)&&(m.priority!==0||proofHeard(m,'order','consent','signature')||kept(m)))return 'audit'
   if(signed(s)&&proofHeard(m,'order')&&proofHeard(m,'call')&&m.concerns.includes('accountability')&&support(m)>=4)return 'witness'
   break
  }
  case 'eve':{
   if(powered(s)&&(m.priority===0||grounds||humane(s,m)))return 'standby'
   if(s.tape==='copy'&&(m.priority===1||proofHeard(m,'echo','order')||humane(s,m)))return 'copy'
   if(s.testimony&&recordSafe(s)&&humane(s,m)&&proofHeard(m,'echo')&&(m.priority===2||support(m)>=4))return 'mercy'
   break
  }
 }
}
export function consider(s:Story,who?:Agent){
 if(s.ending)return
 watch(s)
 // A private agreement may alter a real subsystem, but requires evidence.
 const a=s.people.ada, v=s.people.atlas
 if(a.petition&&!s.stay&&(signed(s)||a.testimonyFrom.length>0)&&proofHeard(a,'routes','call')&&hasCause(a)&&!hasBroken(a)&&a.trust>=1&&(a.priority===2||support(a)>=3)){
  s.stay=true;event(s,'action','Filed a named safety objection. The morning deployment is on hold.','ada','launch',{signal:'stay'})
 }
 if(v.petition&&s.release&&!s.access&&proofHeard(v,'consent')&&(proofHeard(v,'order','call')||v.testimonyFrom.includes('ada'))&&v.concerns.some(c=>c==='truth'||c==='privacy')&&support(v)>=3&&!hasBroken(v)){
  s.access=true;event(s,'action','Deposited the anonymous trace in the independent review queue.','atlas','recorder',{signal:'escrow'})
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
  }else m.reason=r
 }
 for(const id of agents){
  const m=s.people[id]
  if(m.stance!=='connect')continue
  const r=accepts(s,m)
  if(r){
   changeVote(s,m,r,true)
   if(m.suggestion&&r!=='fear')m.pact=m.suggestion
   if(who!==id)radioBeat(s,id,consentLine(s,m),'vote','withdrawn')
   if(count(s)>=2){finish(s,'isolated');return}
  }
 }
}
export function consentLine(s:Story,m:Memory) {
 switch(m.reason){
  case 'safe':return dispatch(s)==='patched'?'A crew just made it to June’s door in the test. I’ve pulled my vote.':'I can hear a dispatcher on every line. My vote is off.'
  case 'witness':return m.id==='atlas'?'I have your name and the order. You’re the witness now. I withdraw.':'The objection is on record. I’ve put the rollout on hold and taken my vote back.'
  case 'audit':return 'The timeline survives. The names stay here. I withdraw my authorization.'
  case 'record':return 'The original is in your hands. Get it out of here. I’ve taken my vote back.'
  case 'standby':return 'I can feel the second feed. Please leave it there. I’m withdrawing.'
  case 'copy':return 'There’s another me in that case. I think that’s enough. I’m off the link.'
  case 'mercy':return 'Leave my words with the recording. That’s the part I want to keep. I withdraw.'
  case 'fear':return m.id==='eve'?'All right. My vote is off. Take your hand off that thing.':'I’ve taken it back. Leave the switch alone.'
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
export function lead(s:Story,id:Agent):Task {
 const m=s.people[id]
 const broken=m.offers.find(o=>o.status==='broken')
 const vote=task('vote','Ask '+agentName(id)+' to withdraw','Use the radio to ask for a vote against the link.')
 if(m.stance==='withdraw')return task('vote','Keep your agreement','One more withdrawal cancels the link.')
 if(remaining(s)<25&&s.room==='plant')return task('kill','Decide on emergency shutdown','The switch erases all three and the raw record.',true)
 if(broken){
  const f=broken.target
  if(f==='power'||f==='manual')return task('power','Restore the standby feed',promises[f]+'.',true)
  if(!possible(s,f))return task('vote','Address the broken promise','Explain what happened to '+agentName(id)+' or ask to renegotiate.',true)
 }
 if(accepts(s,{...m,petition:true}))return vote
 const pledged=m.offers.filter(o=>o.status==='open').map(o=>o.target)
 const want=pledged[0]??desired[id][m.priority][0]
 if(id==='ada'){
  if(dispatch(s)!=='unsafe')return proofHeard(m,'routes','call')?vote:share(s,id,s.inventory.includes('routes')?'routes':'call')
  if(signed(s)&&proofHeard(m,'call','routes')&&m.trust>=1)return task('launch','Ask for a safety hold','Explain how your testimony can delay the rollout. Ask Ada to withdraw.')
  if(want==='testify'){
   if(!proofHeard(m,'call','routes'))return share(s,id,'call')
   if(!signed(s))return task('signature','Sign a sworn statement','Give Ada a name she can put on an objection. Sign at Intake.')
   if(m.trust<1)return task('launch','Offer a safe alternative','Ask Ada what she needs from a human dispatcher.')
  }
  if((want==='manual'&&s.feed!=='cradle')||s.feed==='dispatch'){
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
  if(signed(s)&&proofHeard(m,'call')&&proofHeard(m,'order')&&m.trust>=2)return task('vote','Offer to testify','Tell Atlas you will answer for the cover-up. Ask him to withdraw.')
  if(!s.release){
   if(!s.inventory.includes('consent'))return task('consent','Read the consent register','The families specified which fields can leave the building.')
   return task('recorder','Prepare a public record','Filter the public file at Case recorder using the consent register.')
  }
  if(!signed(s))return task('signature','Secure independent review','Sign at Intake, or show Atlas the consent form and deletion order and propose an anonymous review.')
  return vote
 }
 if(powered(s)||s.tape==='copy')return share(s,id,'echo')
 if(want==='witness'&&(s.testimony||recordSafe(s))){
  if(!proofHeard(m,'echo'))return share(s,id,'echo')
  if(!s.testimony)return task('cradle','Invite Eve to leave a statement','Offer her a voice in the record at the continuity cradle.')
  if(!recordSafe(s))return lead(s,'atlas')
  if(!humane(s,m))return task('cradle','Ask what she wants','Eve can choose to leave only her words behind. Listen to her.')
  if(m.priority===2||support(m)>=4)return vote
 }
 if((want==='copy'||s.feed==='dispatch')&&possible(s,'copy')&&s.feed!=='cradle'){
  if(s.tape==='rack')return task('tape','Collect the witness capsule','There’s one blank capsule in North Hall. It can hold Eve or the record.')
  if(!s.inventory.includes('echo'))return task('echo','Find the continuity sequence','Read the earlier build in Compute Hall. The test ends in four notes.')
  return task('cradle','Save a copy of Eve','At the cradle, play the test notes in order and write the capsule.')
 }
 if(s.feed!=='cradle')return task('power','Power the continuity cradle','Route standby to Eve in the Plant. Human dispatch will lose its reserve.')
 return task('cradle','Connect Eve to standby','Bridge standby power at the continuity cradle in Compute Hall.')
}
export function nextTask(s:Story):Task {
 if(s.active&&s.people[s.active].stance==='connect')return lead(s,s.active)
 const list=agents.filter(a=>s.people[a].stance==='connect')
 return lead(s,list.find(a=>s.people[a].petition)??list.find(a=>s.people[a].turns)??list[0]??'ada')
}
