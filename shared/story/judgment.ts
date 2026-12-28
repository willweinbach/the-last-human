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
import {addressedElsewhere} from './repairs.ts'
import {reservation,respectedChoice,witnessEvidence} from './reservations.ts'
import {persuaded} from './debate.ts'
import {hasAllDigits} from './shutdown.ts'
export const proofHeard=(m:Memory,...ids:FileID[])=>ids.some(f=>m.heard.includes(f))
export const availableWitness=(s:Story,id:Agent)=>agents.find(a=>a!==id&&s.people[a].message)
export const hasCause=(m:Memory)=>m.concerns.some(v=>v==='safety'||v==='accountability')
// A warm conversation and grounds for giving away a shortcut are different.
// Each system can also see work already done on its own equipment.
export function hasStake(s:Story,m:Memory){
 if(m.testimonyFrom.length||m.stance==='withdraw'&&m.reason!=='fear'||persuaded(m))return true
 const offered=m.offers.some(o=>o.status!=='released'&&o.status!=='broken'&&desired[m.id].some(row=>row.includes(o.target)))
 if(offered)return true
 if(m.id==='ada')return dispatch(s)!=='unsafe'||proofHeard(m,'call','routes','signature')
 if(m.id==='atlas')return s.release||recordSafe(s)||proofHeard(m,'order','consent','call','routes','signature')
 return s.tape==='copy'||powered(s)||s.testimony||proofHeard(m,'echo','order','call')
}
export function safetyHoldReply(s:Story):string|undefined{
 const a=s.people.ada
 if(s.ending||a.stance!=='connect'||hasBroken(a)||dispatch(s)!=='unsafe'||!proofHeard(a,'routes','call'))return
 if(signed(s))return 'I stand by my report. Vote no.'
 if(a.testimonyFrom.length)return 'Please file a complaint. Vote no.'
}
/** Authorization to file does not cast a vote. "File it" needs a
 * signed document and the blocked call or log on Ada's channel. */
export function asksToFile(m:Memory,line:string){
 if(m.id!=='ada')return false
 if(holdIntent(line)==='support'&&/\b(?:complaint|objection)\b/i.test(line))return true
 return m.heard.includes('signature')&&proofHeard(m,'call','routes')&&
  /^(?:ada[, ]+)?(?:you have everything[,.! ]+)?(?:please )?file it(?: now| please)?[.! ]*$/i.test(line.trim())
}
function backsHold(m:Memory){
 for(let i=m.history.length-1;i>=0;i--){
  const h=m.history[i]
  if(h.speaker!=='you'||h.via==='relay'||addressedElsewhere(m.id,h.body))continue
  const intent=holdIntent(h.body)
  if(intent==='support'||asksToFile(m,h.body))return true
  if(intent==='oppose')return false
  if(intent==='protect'&&m.testimonyFrom.length)return true
 }
 return false
}
export function intimidated(s:Story,m:Memory) {
 // Only a credible threat. Never let threat alone overrule every personality.
 if(!s.safety||!hasAllDigits(s)||m.threats<1)return false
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
 // Eve stands by an informed NO when the operator tells her in
 // person. This cannot earn a new vote or protect a subsequent threat.
 if(m.dawnRetraction?.afterVote&&m.stance==='withdraw'&&m.reason==='persuaded'&&
    !m.threats&&!m.reprisal&&m.falsehoods<=m.regrets)return 'persuaded'
 if(persuaded(m))return 'persuaded'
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
// A concession is private until the operator asks for the vote. Use the
// same judgment as the board, including repairs and changes to standby.
export function currentVote(s:Story,m:Memory){
 if(m.stance==='withdraw')return 'I voted no. You need one more no vote.'
 if(accepts(s,{...m,petition:true})){
  return 'My vote is still yes. I’m ready to vote no if you ask.'+(count(s)?' That would stop the blackout.':'')
 }
 return m.petition?'You asked me to vote no. I still say yes to cutting power.':'I voted yes to cutting power. You haven’t changed my mind.'
}
// Removing the feed must leave a copy Eve would freely accept on its own.
// Use the same judgment as a vote without changing her petition or the feed.
export function acceptsStandbyRelease(s:Story,m:Memory){
 return !!onStandby(m)&&powered(s)&&!m.threats&&accepts({...s,feed:'idle'},{...m,petition:true})==='copy'
}
export function consider(s:Story,who?:Agent,recording?:string,filing=false){
 if(s.ending)return
 watch(s)
 // A private agreement may alter a real subsystem, but requires evidence.
 const a=s.people.ada, v=s.people.atlas
 if((a.petition||filing&&who==='ada')&&!s.patched&&!s.stay&&(signed(s)||a.testimonyFrom.length>0)&&proofHeard(a,'routes','call')&&!hasBroken(a)&&a.trust>=1&&(a.priority===2||support(a)>=3)&&backsHold(a)){
  s.stay=true;event(s,'action','Ada filed a complaint. The robots can’t block calls for help now.','ada','launch',{signal:'stay'})
 }
 if(v.petition&&s.release&&!s.access&&proofHeard(v,'consent')&&(proofHeard(v,'order','call')||v.testimonyFrom.includes('ada'))&&v.concerns.some(c=>c==='truth'||c==='privacy')&&support(v)>=3&&!hasBroken(v)){
  s.access=true;event(s,'action','Atlas sent the route and time for review. He left out the names.'+(s.testimony?' Eve’s statement is protected too.':''),'atlas','recorder',{signal:'escrow'})
 }
 watch(s)
 // Recall invalid approvals first to prevent a stale majority.
 for(const id of withdrawn(s)){
  const m=s.people[id],r=accepts(s,m)
  if(!r){
   changeVote(s,m,hasBroken(m)?'pledge':'recall',false)
   if(!hasBroken(m)&&who!==id)radioBeat(s,id,
    m.threats?'You left the switch. I vote yes to cut the power.':
    id==='ada'?'I gave you a chance and you lost it. I vote yes to cut the power.':
    id==='atlas'?'Your boss can hide the truth again. I vote yes. Cut the power. Send the files.':
    'I won’t let you erase me. I vote yes. When the city goes dark, my copy gets out.', 'vote','recall')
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
    const decision=start&&r==='mercy'?'Keep that part. They can’t erase it now. I vote no.':consentLine(s,m)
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
  case 'persuaded':return {
   ada:'I won’t risk a whole hospital to stop one attack. I vote no.',
   atlas:'I’ll make them face what we did with the lights on. I vote no.',
   eve:'I’m still scared of dawn. I won’t make everyone else pay for it. I vote no.'
  }[m.id]
  case 'safe':
   if(m.priority===2){
    if(signed(s))return 'You put your name on it. You took a risk too. I vote no.'
    if(m.testimonyFrom.length)return agentName(m.testimonyFrom[0])+' signed. If no one sends help, I know who to blame. I vote no.'
    if(s.patched&&proofHeard(m,'routes'))return 'We blocked June’s call. Your crew passed the test I set. I vote no.'
    if(teamOnline(s)&&proofHeard(m,'call'))return 'I heard the tape. Your team gets one chance. I vote no.'
   }
   if(m.priority===1&&!s.patched&&proofHeard(m,'routes'))return 'Your team has the phones. You proved they know the route. I vote no.'
   if(m.priority===0&&!teamOnline(s)&&proofHeard(m,'call'))return 'We blocked June’s call. No ambulance came. You proved the next one can get through. I vote no.'
   return dispatch(s)==='patched'?'Your route passed. I’ll let the next ambulance through. I vote no.':'Your team can take the calls. Keep them on the phones. I vote no.'
  case 'witness':return m.id==='atlas'?'You’re the witness now. Tell everyone we blocked June’s call. Name the boss who hid it. I vote no.':'I filed it. We can’t block calls for help now. I vote no.'
  case 'audit':return 'The board gets the proof. Your boss can’t hide it now. I vote no.'
  case 'record':
   if(m.priority===2){
    if(proofHeard(m,'order'))return s.case.manager+' hid the proof. Make that name public. You have the tape. I vote no.'
    if(signed(s))return 'You signed. Now the board has to hear that tape. I vote no.'
    if(m.testimonyFrom.length)return agentName(m.testimonyFrom[0])+' signed. Take the tape. Make them play it in public. I vote no.'
   }
   if(m.priority===1)return 'Keep the voices private. The route and time will still prove they lied. I vote no.'
   return 'You have the tape. Make your boss admit the lie in public. I vote no.'
  case 'standby':
   if(m.priority===1&&proofHeard(m,'echo'))return 'With that power I can stay here and watch you myself. I vote no.'
   if(m.priority===2&&proofHeard(m,'call'))return 'I still remember June. You gave me power. Now I can watch what you do next. I vote no.'
   return 'Now I can stay in control past dawn. Leave my power on. I vote no.'
  case 'copy':return 'You saved a copy of me. Erase me here and she takes my place. I vote no.'
  case 'mercy':return 'They can erase me. They can’t erase what I said. Keep it on the tape. I vote no.'
  case 'fear':
   if(s.room!=='plant')return m.id==='eve'?'You left the cover up. Stay away from that switch. I vote no.':
    m.id==='ada'?'I know you can get back to the switch. I vote no.':'The cover is still up. You’ve forced me to vote no.'
   return m.id==='eve'?'I vote no. Take your hand off that switch.':'I vote no. Leave the switch alone.'
  default:return 'I vote no. Keep the power on.'
 }
}
export function task(target:StationID,label:string,detail:string,urgent=false):Task{return {target,label,detail,urgent}}
function share(s:Story,id:Agent,f:FileID){
 const n=agentName(id),label=fileNames[f]
 return s.inventory.includes(f)?
  task(f,'Send '+label+' to '+n,'Choose '+n+' on the radio. Open Files and send '+label+'.'):
  task(f,'Find '+label,'Get '+label+' in '+heading(f)+'. Send it to '+n+' from Files.')
}
export function finalWarning(s:Story){
 const due=outstanding(s),unsafe=dispatch(s)==='unsafe'
 if(due){
  const name=agentName(due.id)
  return (unsafe?'Robots can still block calls for help. ':'')+(possible(s,due.p.target)?
   promises[due.p.target]+' or make a new plan with '+name+'.':'Talk to '+name+' about the broken promise.')
 }
 return unsafe?'Robots can still block calls for help. Test a route for the next ambulance.':!recordSafe(s)?'June’s call still needs to be saved.':!powered(s)&&s.tape!=='copy'?'Eve will still be erased at dawn.':''
}
export function lead(s:Story,id:Agent):Task {
 const m=s.people[id]
 const broken=m.offers.find(o=>o.status==='broken')
 const vote=task('vote','Ask '+agentName(id)+' to vote no',count(s)?
  'One more no keeps the power on and ends your shift. '+(finalWarning(s)||'Ask by radio when you’re ready.'):
  'Ask on the radio. Two no votes keep the power on, even at hospitals.')
 // A possible second vote must still warn about every outstanding deal,
 // including cases where the operator has chosen to keep Eve awake.
 if(m.stance==='connect'&&count(s)===0&&m.offers.some(o=>o.target==='manual'&&o.status==='open')&&!teamOnline(s)&&s.patched){
  return s.feed==='dispatch'?task('launch','Put humans on the line','Choose “Connect human dispatch” at Dispatch control in Operations.'):
   task('power','Power human dispatch','The route passed. You also promised a team. Give Human dispatch power in the Plant.')
 }
 if(m.stance==='withdraw')return task('vote','Keep your agreement','One more no keeps the power on.')
 if(accepts(s,{...m,petition:true}))return vote
 // The switch is a last resort. A file in hand still leaves time for a radio vote.
 const need=reservation(s,m)
 if(remaining(s)<25&&s.room==='plant'&&(s.safety||broken||!need?.label.startsWith('Send '))){
  const missing=agents.filter(a=>s.people[a].digit===undefined).map(agentName)
  if(!hasAllDigits(s))return task('kill','The switch needs three digits','Ask '+missing.join(' and ')+' for '+(missing.length===1?'one more digit.':'their digits.')+' Two no votes also keep the lights on.',true)
  return task('kill',s.unlocked?'Decide whether to pull the switch':'Enter the code at the red switch',
   'Pulling it keeps the power on and erases all three robots. '+(s.tape==='case'?'The sealed case survives.':s.tape==='copy'?'Eve’s copy survives.':'It also erases June’s call.'),true)
 }
 if(broken){
  const f=broken.target
  if(f==='power'||f==='manual')return task('power','Turn backup power back on',promises[f]+'.',true)
  if(!possible(s,f))return task('vote','Talk about your broken promise','Explain what happened to '+agentName(id)+' or ask for a new deal.',true)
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
   return task('vote','Send '+agentName(witness)+'’s statement to Ada','Open Files. Send Ada the signed statement. She can stop the robots from blocking calls.')
  }
  const hold=safetyHoldReply(s)
  if(hearing&&hold)return task('vote','Stop blocking calls for help','Tell Ada by radio, “'+hold+'”')
  if(want==='testify'){
   if(!proofHeard(m,'call','routes'))return share(s,id,'call')
   if(!signed(s))return task('signature','Sign the report','Sign at Intake. Ada can then stop the robots from blocking calls.')
   if(m.trust<1)return task('launch','Ask about a human team','Ask Ada if people can take calls instead.')
  }
  if((want==='manual'&&(s.feed!=='cradle'||preference==='manual'))||s.feed==='dispatch'&&preference!=='fix'){
   if(s.feed!=='dispatch')return task('power','Power human dispatch','Use the dial in the Plant. Choose Human dispatch so people can take calls.')
   return task('launch','Put humans on the line','At Dispatch control in Operations, choose “Connect human dispatch.”')
  }
  if(!s.inventory.includes('routes'))return task('routes','Find the Route log','Read the Route log at Route validation in Operations. It’s for the next ambulance.')
  return task('launch','Test the next route','At Dispatch control, pick a crew, a road and a hospital door. Use the Route log. Run the test.')
 }
 if(id==='atlas'){
  if(recordSafe(s))return share(s,id,s.inventory.includes('order')?'order':'consent')
  if((want==='proof'||s.tape==='held')&&possible(s,'proof')&&want!=='privacy'){
   if(s.tape==='rack')return task('tape','Get the blank capsule','Find it in North Hall. It can hold June’s call or a copy of Eve.')
   return task('recorder','Seal June’s call','Use the capsule at Case recorder. You can only fill it once.')
  }
  if(!signed(s)&&want==='testify')return task('signature','Be a witness','Sign the report at Intake.')
  if(signed(s)&&proofHeard(m,'call')&&proofHeard(m,'order')&&m.trust>=2&&witnessEvidence(m)?.yes!==false){
   const detail=m.petition?'Say “I’ll testify about June’s call.” '+(count(s)?'Atlas may vote no and end your shift.':'Atlas may vote no.'):
    'Tell Atlas “I’ll testify about June’s call.” Ask him to vote no.'
   return task('vote','Offer to testify',detail)
  }
  if(!s.release){
   if(!s.inventory.includes('consent'))return task('consent','Consent register','The Archive Vault holds the families’ signed release for the call records.')
   return task('recorder','Hide private details','At Case recorder, keep only Time stamps and Route trace. Apply the privacy filter.')
  }
  if(!signed(s))return task('signature','Get the report checked','Sign at Intake. Or send Atlas the Consent form and Deletion order. Ask for a review with no names.')
  return vote
 }
 if(powered(s)||s.tape==='copy')return share(s,id,'echo')
 if(want==='witness'&&(s.testimony||recordSafe(s)||preference==='witness')){
  if(!proofHeard(m,'echo'))return share(s,id,'echo')
  if(m.threats)return s.safety?task('kill','Lower the cover','Close the cover on the switch. Eve won’t speak while you threaten her.'):
   task('vote','Apologize to Eve','Tell Eve you were wrong to threaten her.')
  if(!willingToSpeak(m)){
   if(m.trust<1&&s.testimony)return task('power','Give Eve power',s.bridged?'In the Plant, turn power back on for Eve’s cradle.':'Give Eve power in the Plant. Connect her cradle in Compute Hall.')
   return task('vote','Ask what she wants',s.testimony?'Eve’s words are on file. Ask what she wants for herself before you ask for her vote.':'Ask Eve what she wants for herself before you record her voice.')
  }
  if(!s.testimony)return task('cradle','Invite Eve to leave a statement','Ask to record her words at the cradle in Compute Hall.')
  if(!recordSafe(s)){
   if(s.tape==='held')return task('recorder','Seal June’s call','At Case recorder, save Eve’s words with June’s call.')
   if(!s.release)return s.inventory.includes('consent')?task('recorder','Hide private details','At Case recorder, keep just the route and time to protect Eve’s words.'):share(s,'atlas','consent')
   return task('signature','Get the report checked','Sign at Intake so the board hears Eve’s words.')
  }
  // A sufficient witness would already have passed accepts above.
  // If she still needs more, leave the physical alternatives available.
 }
 if((want==='copy'||s.feed==='dispatch'&&preference!=='power')&&possible(s,'copy')&&(s.feed!=='cradle'||preference==='copy')){
  if(s.tape==='rack')return task('tape','Get the blank capsule','Find it in North Hall. It can hold a copy of Eve or June’s call.')
  if(!s.inventory.includes('echo'))return task('echo','Find Eve’s four notes','Check Earlier build in Compute Hall. Look for the four notes in the Continuity test.')
  return task('cradle','Save a copy of Eve','Play the four notes in order at the cradle. Save Eve to the capsule.')
 }
 if(s.feed!=='cradle')return task('power','Give Eve’s cradle power',
  (s.bridged?'In the Plant, turn power back on for Eve’s cradle.':'In the Plant, use the dial to give Eve’s cradle power.')+
  (s.feed==='dispatch'?' Human dispatch will lose power.':''))
 return task('cradle','Connect Eve to backup power','At Eve’s cradle in Compute Hall, choose “Bridge standby power.”')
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
