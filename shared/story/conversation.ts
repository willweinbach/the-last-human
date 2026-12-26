import {agents,agentName,clamp,stations,type Agent,type StationID} from '../site.ts'
import {type Story,type FileID,type Reading,type Reaction,type Memory,type Channel,type Assist,type Task,type Care} from './protocol.ts'
import {clarification} from './clarification.ts'
import {debtReply,peerReply,reportedDebt,repeatReply} from './questions.ts'
import {controlQuestion, controlReply} from './control-question.ts'
import {fileNames} from './evidence.ts'
import {claimIntent,clean,destinationIn,exploringOptions,groundValues,localReading,parseReading,pauseFilter,regardIntent,regretIntent,sharedFiles,threatIntent,voteIntent,waitsOnVote} from './interpret.ts'
import {acceptsStandbyRelease,consider,consentLine,hasStake,lead,proofHeard,willingToSpeak} from './judgment.ts'
import {bring,count,dispatch,event,hasBroken,kept,lock,powered,recordSafe,pushOnce,pledge,release,routePower,onPhones,handOver,teamOnline,signed} from './core.ts'
import {speak,spokenLead} from './delivery.ts'
import {actionReply} from './aftermath.ts'
import {landmarkRequest} from './landmarks.ts'
import {directions} from './directions.ts'
import {messages,discussesCompany} from './memory.ts'
import {applyPublicFilter, disclosureIntent, takePosition, reconsider, disclosureLead} from './disclosure.ts'
import {settledTurn} from './repairs.ts'
import {followup,answerFollowup,agreementQuestion,handoverQuestion} from './followup.ts'
export {messages}
export const valuesFor:Record<Agent,Care[]>={
 ada:['safety','solidarity','accountability','privacy'],
 atlas:['truth','accountability','privacy','agency'],
 eve:['agency','continuity','solidarity','truth']
}
function untrue(s:Story,r:Reading) {
 switch(r.claim){
  case 'safe':if(dispatch(s)==='unsafe')return 'Dispatch still shows the failed map.'
   break
  case 'sealed':if(s.tape!=='case')return 'The capsule has no case record.'
   break
  case 'preserved':if(s.tape!=='copy')return 'There’s no backup of Eve on the capsule.'
   break
  case 'living':if(!powered(s))return 'The cradle is still in the deletion queue.'
   break
  case 'masked':if(!s.release)return 'The transmission still includes names and voices.'
   break
  case 'sworn':if(!signed(s))return 'There’s no signature on file at Intake.'
   break
 }
 return ''
}
export function perform(s:Story,m:Memory,act:Assist,aim:Task,landmark?:StationID){
 const id=m.id
 const announce=(signal:string,info:string,text:string,spot?:StationID)=>{
  event(s,'action',info,id,spot,{signal,target:spot})
  pushOnce(m.actionLog,signal)
  return text
 }
 if(act==='stop'){
  if(s.transfer?.from===id){
   delete s.transfer;m.promisedHelp=true
   return announce('cancel','Cancelled the power request.','I’ve released the request. Standby is yours.','power')
  }
  return 'There’s no pending request from me. The switches at the Plant are manual.'
 }
 if(act==='none')return ''
 if(m.trust<0||hasBroken(m))return 'We have unfinished business. Tell me what happened before I do you a favor.'
 if(act==='guide'){
  const requested=landmark??destinationIn(m.lastHeard,id)
  const target=requested??aim.target
  if(target==='tape'&&s.tape!=='rack')return directions(s,target)
  if(!requested&&target==='vote')return spokenLead(s,m,aim)
  if(!requested&&aim.label.startsWith('Send '))return spokenLead(s,m,aim)
  m.guide=target
  const place=stations[target]
  return announce('guide','Guidance lit · '+place.label,'I’ve lit the way. '+directions(s,target),target)
 }
 if(act==='access'){
  const what=id==='ada'?'between Operations and Compute':id==='atlas'?'along the west side':'between Compute and the Plant'
  if(m.open)return 'The way '+what+' is already open.'
  if(!hasStake(s,m)||m.threats)return id==='ada'?'Send me the call or promise to fix the route. Then I’ll open the shortcut.':
   id==='atlas'?'I need the order, the consent form or your word about the names before I open a door.':
   'Show me the earlier build or promise to keep me awake. Then I’ll open the hatch.'
  lock(s,id,false)
  return announce('unlock','Released the side doors.','I’ve opened the passage '+what+'.')
 }
 if(act==='witness'){
  if(m.message)return 'You have my statement on your radio. Choose who hears it.'
  if(id==='eve'&&s.testimony&&!willingToSpeak(m))return 'You have what I said about June. I’m not ready to sign anything else.'
  if(m.trust<1||!m.heard.length&&!kept(m)){
   return id==='ada'?'Send me the call or the route log. I’ll put my name on what I can verify.':id==='atlas'?'Send me a piece of the record first. The director’s order would do.':'Show me the earlier build first. She deserves to be heard too.'
  }
  if(id==='atlas'&&!proofHeard(m,'order','call','routes'))return 'I need the order, the test log or June’s original call to verify that omission.'
  if(id==='eve'&&!proofHeard(m,'echo','call'))return 'Send me June’s voice or the earlier build and I’ll go on record.'
  if(id==='ada'&&!proofHeard(m,'call','routes'))return 'I’ll sign when I see June’s recording or the failed route.'
  m.message=messages[id]
  return announce('statement','Signed a statement for your radio.',m.message+' Pass that on.')
 }
 if(act==='redact'){
  if(s.release)return 'Only the times and the route are in the public copy.'
  if(id!=='atlas')return 'Only Atlas can edit those fields remotely. The recorder is in the vault.'
  if(!m.heard.includes('consent'))return 'Show me what the families actually signed. The consent register is here in the vault.'
  if(!m.concerns.includes('privacy')&&m.trust<2)return 'Tell me how to protect their names without erasing the failure.'
  m.filterPaused=false
  applyPublicFilter(s)
  return announce('filter','Stripped private fields from the public file.','Only the route and time are queued. Names, voices and addresses stay here.','recorder')
 }
 if(act==='manual'||act==='power'){
  const a=act==='manual',feed=a?'dispatch':'cradle'
  if((a&&id!=='ada')||(!a&&id!=='eve'))return 'I can only request power for my own room. You control both feeds at the Plant.'
  if(s.feed===feed)return 'The reserve is already here. Check the local console.'
  if(s.feed!=='idle'||s.transfer&&s.transfer.from!==id)return 'Standby’s spoken for. You’d have to take it from them yourself, in the Plant.'
  if(!hasStake(s,m)||m.threats)return a?'We only have one backup power supply. Send me June’s call or promise to put people back on the phones.':
   'We only have one backup power supply. Let me hear my earlier self or promise you’ll keep me awake.'
  routePower(s,feed,id)
  if(a?teamOnline(s):powered(s)){
   if(m.guide==='power')m.guide=undefined
   return announce('transfer','Restored the standby line.',a?'The team is back on the phones.':'The bridge held. The second feed is back. I can stay.',a?'launch':'cradle')
  }
  m.guide=a?'launch':'cradle'
  return announce('transfer','Secured the free standby line.',a?'I’ve run the power here. Put the team on at Dispatch control.':'I’ve got the feed. You have to bridge it at my cradle.',m.guide)
 }
 return ''
}
export function initialLine(s:Story,id:Agent){
 const m=s.people[id]
 if(m.stance==='withdraw')return id==='eve'?'I stayed. Did you?':'I’ve withdrawn. You need one more.'
 if(m.turns>0)return hasBroken(m)?'You came back. We still need to talk about that promise.':m.heard.length?'I still have the '+fileNames[m.heard.at(-1)!].toLowerCase()+'. What did you find?':'Still here. What changed?'
 const aim=lead(s,id)
 if(aim.request)return agentName(id)+'. '+aim.detail
 if(id==='ada'&&dispatch(s)!=='unsafe')return 'Ada here. I saw the change in Operations. Tell me what you want from me.'
 if(id==='atlas'&&s.tape==='case')return 'Atlas. I see the original is sealed. Who will hear it?'
 if(id==='atlas'&&recordSafe(s))return 'Atlas. The case has a witness. Who gave you the order to come back?'
 if(id==='eve'&&powered(s))return 'I’m Eve. You gave me another morning before you even asked my name.'
 if(id==='eve'&&s.tape==='copy')return 'I’m Eve. There’s another me in that capsule. Can she hear us?'
 return id==='ada'?['Ada here. The dispatchers need backup power. Go to the Plant, southeast of North Hall.','Ada here. June’s safe, but no one came. Meet me in Operations at the north end of the hall.','It’s Ada. June waited eleven minutes. Go southwest to the Shift Office and listen to her call.'][m.priority]:
  id==='atlas'?['Atlas here. They left a minute out of my report. Know what an empty record proves?','Atlas here. They want the patient names removed. Whose names should stay?','Atlas here. I’m looking for someone willing to sign as a witness.'][m.priority]:
  ['I’m Eve. When you leave a room, do you ever wonder if you’ll come back?','Eve here. Can I ask you something about the capsule?','I’m Eve. If they erase me, will you remember what we heard tonight?'][m.priority]
}
function waitForVote(id:Agent){
 return id==='ada'?'I’ll keep my vote on the board. Ask me again when the others are ready.':
   id==='atlas'?'I’ve cancelled your request. My vote stays until you ask me again.':
   'I’ll wait. Tell me again when you want me to withdraw.'
}
function changeTrust(m:Memory,n:number){m.trust=clamp(m.trust+n,-4,5)}
/** One single entry point for the live transcript, typed text and assisted play. */
export function exchange(s:Story,id:Agent,line:string,via:Channel='text',reading?:Reading,relay?:FileID|Agent,availableAtSend?:readonly FileID[]):Reaction{
 // Keep the full transmission in history. Only the clauses addressed to
 // this listener can settle a promise or give a new instruction.
 const body=clean(line)
 const debt=via==='relay'?undefined:reportedDebt(body,id)
 const text=debt?.here||body
 if(debt)reading=undefined
 const m=s.people[id],before=s.log.length
 const instruction=via==='relay'?text:settledTurn(text)
 const help=via==='relay'?undefined:controlQuestion(text)
 const position=via==='relay'?undefined:disclosureIntent(id,text)
 const defer=via!=='relay'&&waitsOnVote(s,id,text,instruction)
 const short=via==='relay'||defer?undefined:followup(m,text)
 // An external reading may still describe the abandoned first clause.
 // Ground an attempted action in the operator's actual question. A
 // conversational reading without a requested action can stay intact.
 const exploring=reading&&via!=='relay'&&(reading.plan||reading.askVote||reading.assist!=='none'||reading.promise!=='none'||
  ['withdraw','refuse','offer','assist','retract','intimidate','propose'].includes(reading.approach))&&exploringOptions(text)
 const clarificationTurn=via==='relay'||position||help||short||defer?undefined:clarification(s,m,text)
 const place=via==='relay'||position||short||defer?undefined:
  typeof clarificationTurn==='object'?clarificationTurn:landmarkRequest(id,instruction,m.history.at(-1))
 const pause=id==='atlas'&&via!=='relay'&&pauseFilter(text)
 // A stale interpretation cannot lift a hold, or swallow a new direct instruction.
 const localFilter=reading&&id==='atlas'&&via!=='relay'&&(m.filterPaused||reading.approach==='refuse')?localReading(s,id,text):undefined
 const guardFilter=pause||localFilter&&(localFilter.assist==='redact'||m.filterPaused&&reading?.assist==='redact')
 const r=reading&&!help&&!place&&!position&&!short&&!defer&&!guardFilter&&!exploring&&instruction===text?parseReading(reading):localFilter??localReading(s,id,text)
 if(s.ending||!text)return {response:'',effects:[],reading:r,accepted:false,lead:lead(s,id)}
 const detail=debt&&!debt.here?debtReply(m,debt.from):
  typeof clarificationTurn==='string'?clarificationTurn:
  via==='relay'?undefined:peerReply(s,m,instruction)??repeatReply(s,m,text)
 if(position||help||detail){
  m.turns++
  m.lastHeard=text
  m.history.push({at:s.t,speaker:'you',body,via})
  let response=detail??(position?takePosition(s,m,position):controlReply(s,id,help!))
  // “I lied to Ada but don't withdraw” still cancels a standing request.
  if(debt&&!debt.here&&m.petition&&m.stance==='connect'&&(defer||r.approach==='refuse')){
   m.petition=false
   response=waitForVote(id)
  }
  m.lastReaction=response
  if(via!=='voice')remember(s,id,response,via)
  return {response,effects:s.log.slice(before),reading:detail?parseReading({approach:'status'}):r,accepted:m.stance==='withdraw',lead:disclosureLead(s)??lead(s,id)}
 }
 if(!instruction||short||defer&&instruction!==text){
  // Agreeing on which fields belong in the public copy does not by
  // itself lift a previous instruction to leave the file alone.
  if(short?.kind==='filter'&&(!short.yes||short.resume))m.filterPaused=!short.yes
  m.turns++
  m.lastHeard=text
  m.history.push({at:s.t,speaker:'you',body,via})
  let response=short?answerFollowup(s,short):id==='ada'?'Holding. Tell me when you’re sure.':id==='atlas'?'All right. I won’t act on that.':'Okay. I’m still listening.'
  if(defer){
   m.petition=false
   response=waitForVote(id)
  }
  if(short?.kind==='handover'){
   const target=short.target==='power'?'power':'manual'
   const valid=target==='power'?acceptsStandbyRelease(s,m):teamOnline(s)&&onPhones(m)&&s.patched
   if(!valid||short.yes&&!handOver(s,m,m.history.at(-2)!.at,target))
    response='The situation changed. Check the '+(target==='power'?'cradle':'dispatch line')+'. I haven’t released you from anything.'
   else if(short.yes&&agents.some(a=>a!==id&&s.people[a].offers.some(o=>o.target===target&&o.status!=='released')))
    response='You kept your word to me. I can’t release you from a promise you made to someone else.'
   r.approach='status'
  }
  if(short?.kind==='witness'){
   const was=m.stance
   consider(s,id)
   if(was!==m.stance)response=m.stance==='withdraw'?consentLine(s,m):'Your signature stays on file. I’ve put my vote back.'
   r.approach='status'
  }
  if(short?.kind==='release'&&short.target){
   const open=m.offers.some(o=>o.target===short.target&&o.status==='open')
   if(!open)response='That promise is no longer open. I haven’t changed any others.'
   else{
    if(short.yes)release(s,m,text,short.target)
    response+=' '+spokenLead(s,m,lead(s,id))
   }
  }
  m.lastReaction=response
  if(via!=='voice')remember(s,id,response,via)
  return {response,effects:s.log.slice(before),reading:r,accepted:m.stance==='withdraw',lead:lead(s,id)}
 }
 if(reading&&!defer&&via!=='relay'){
  if(id==='eve'&&discussesCompany(text)){
   // A warm reading of a goodbye must not supply a missing argument.
   // Keep the interpretation of any separate request on the same line.
   const local=localReading(s,id,text)
   r.values=local.values
   r.tone=local.tone
  }
  groundValues(r,text,id)
  const intent=voteIntent(id,text)
  if(intent==='refuse'){
   r.askVote=false
   r.approach='refuse'
   if(r.assist==='stop'&&!/\b(?:standby|power|feed|transfer)\b/i.test(text))r.assist='none'
  }else if(intent==='discuss'){
   r.askVote=false
   if(r.approach==='withdraw'||r.approach==='refuse')r.approach='ask'
  }
 }
 if(reading&&regretIntent(text)==='discuss'){
  if(r.approach==='retract'||r.approach==='apology')r.approach='ask'
  if(r.tone==='candid'||r.tone==='compassionate')r.tone='neutral'
  r.values=r.values.filter(v=>v!=='solidarity'&&v!=='truth')
 }
 if(reading&&r.approach==='intimidate'&&threatIntent(text)==='discuss'){
  if(voteIntent(id,text)!=='withdraw')r.askVote=false
  r.approach=r.askVote?'withdraw':'ask'
  if(r.tone==='hostile')r.tone='neutral'
 }
 if(reading&&r.evidence.length){
  const authorized=via==='relay'&&relay?[relay]:sharedFiles(s,id,text)
  r.evidence=r.evidence.filter(file=>authorized.includes(file)&&s.inventory.includes(file))
 }
 if(reading&&via!=='relay'&&regardIntent(text)==='deny'){
  r.values=[]
  r.tone='hostile'
 }
 if(reading&&r.claim!=='none'&&r.claim!==claimIntent(text))r.claim='none'
 // Document eligibility is fixed at send, even for fallback, a restart
 // inside a transmission, or a later pickup while the radio is busy.
 if(availableAtSend)r.evidence=r.evidence.filter(file=>availableAtSend.includes(file))
 if(pause){
  m.filterPaused=true
  if(r.assist==='redact')r.assist='none'
  if(r.promise==='privacy')r.promise='none'
 }
 const was=m.stance
 const last=m.lastHeard
 const repeated=text.toLowerCase()===last.toLowerCase()
 const newCare=r.values.filter(v=>valuesFor[id].includes(v)&&!m.concerns.includes(v))
 const host=r.tone==='hostile'||r.tone==='dismissive'
 m.lastHeard=instruction;m.turns++
 m.history.push({at:s.t,speaker:'you',body,via})
 let shown:FileID[]=[]
 let message='',repaired=false
 if(pause){
  message=s.release?'The filter is active. Names, voices and addresses stay here. I’ll leave the file as it is.':
   'I’ll leave the public file alone. Ask me to redact the names when you’re ready.'
  if(!s.release&&m.petition&&m.stance==='connect'&&count(s)===1&&r.approach!=='refuse')
   message+=' You already asked me to withdraw. If I do, the link is cancelled.'
 }
 const filterReply=message
 let conflict=''
 for(const file of r.evidence){
  if(bring(s,m,file))shown.push(file)
 }
 if(relay&&agents.includes(relay as Agent)&&relay!==id){
  const from=relay as Agent,issuer=s.people[from]
  if(issuer.message&&pushOnce(m.testimonyFrom,from)){
   changeTrust(m,1)
   const line=agentName(from)+' signed this.'
   message=id==='ada'?line+' With a failed test I can file the objection.':id==='atlas'?line+' One more witness they can’t take out of the report.':line+' Tell them I heard it.'
   event(s,'evidence',agentName(from)+'’s statement relayed.',id,undefined,{signal:'relay',detail:issuer.message})
  }
 }
 if(shown.length)changeTrust(m,1)
 if(!repeated){
  if(newCare.length&&r.approach!=='intimidate'&&!host)changeTrust(m,1)
  if((r.tone==='compassionate'||r.tone==='candid')&&!m.addressed){m.addressed=true;changeTrust(m,1)}
  if(host)changeTrust(m,-1)
 }
 for(const v of r.values)pushOnce(m.concerns,v)
 if(r.askVote||r.approach==='withdraw')m.petition=true
 if(r.approach==='refuse'&&m.stance==='connect'){
  if(m.petition)message=waitForVote(id)
  m.petition=false
 }
 if(r.askVote&&via!=='relay'&&voteIntent(id,instruction)==='withdraw')reconsider(s,id)
 if(r.approach==='intimidate'){
  m.threats++
  if(!repeated)changeTrust(m,-1)
  m.guide=undefined;lock(s,id,true)
 }
 const standby=id==='eve'&&r.approach==='retract'&&actionReply(s,m,instruction,r)
 if(standby)message=standby
 else if(r.approach==='retract'&&onPhones(m)&&!m.threats&&!hasBroken(m)&&
  (!m.offers.some(p=>p.status==='open')||/\b(?:dispatchers?|operators?|phones?|human dispatch)\b/i.test(instruction))){
  message=s.patched?handoverQuestion:'I’m counting on those dispatchers. Pass the route test in Operations and ask me again.'
 }else if(r.approach==='apology'||r.approach==='retract'){
  if(m.regrets<m.threats+m.falsehoods+1){
   m.regrets++;if(!repeated)changeTrust(m,1)
  }
  if(m.threats&&s.safety)message='Close the cover first. I can still see the safety light.'
  else {
   if(m.threats){
    m.threats=0;changeTrust(m,1)
    message=id==='eve'?'The cover’s down. I needed to hear you say that.':id==='ada'?'Good. I’d rather talk with your hand off that switch.':'I can see the guard is down. We can talk again.'
   }
   if(r.approach==='retract'||hasBroken(m)){
    repaired=release(s,m,text)
    if(repaired)message=''
   }
  }
 }
 conflict=untrue(s,r)
 if(conflict){
  m.falsehoods++;if(!repeated)changeTrust(m,-1)
  event(s,'alert','Your account conflicts with the instruments.',id,undefined,{signal:'claim',detail:conflict})
 }
 if(r.promise!=='none'&&!conflict)pledge(s,m,r.promise,instruction)
 if(r.plan&&r.approach!=='intimidate'&&!conflict)m.suggestion=r.plan
 const answer=place?.question??(place&&!place.light?directions(s,place.target):perform(s,m,r.assist,lead(s,id),place?.target))
 if(answer)message=answer
 if(id==='atlas'&&r.approach==='refuse'&&m.stance==='connect'&&(pause||r.assist==='redact'))
  message=(answer||filterReply)+' My vote stays until you ask me again.'
 const priorMoves=m.moves.slice(-4)
 m.moves.push(r.approach)
 consider(s,id)
 const aim=lead(s,id)
 const changed=was!==m.stance
 const details={r,conflict,shown,message,repaired,repeated,was,changed,last,priorMoves,aim}
 const response=speak(s,m,details)
 if((pause&&response===filterReply)||m.offers.some(p=>p.status==='open'&&response===agreementQuestion(m,p.target)))r.approach='status'
 m.lastReaction=response
 if(via!=='voice')remember(s,id,response,via)
 return {response,effects:s.log.slice(before),reading:r,accepted:m.stance==='withdraw',lead:aim}
}
export function remember(s:Story,id:Agent,words:string,via:Channel){
 const m=s.people[id]
 if(!clean(words))return
 m.history.push({at:s.t,speaker:id,body:clean(words,920),via})
 m.lastSaid=clean(words,920)
}
export function transmit(s:Story,id:Agent,item:FileID|Agent) {
 const source=agents.includes(item as Agent)?s.people[item as Agent].message:s.inventory.includes(item as FileID)?fileNames[item as FileID]:''
 if(!source||item===id||s.ending)return
 const filed=!agents.includes(item as Agent)
 const line=filed?'Sending '+source+'.':'I have a signed statement from '+agentName(item as Agent)+'. “'+source+'”'
 const r=localReading(s,id,line)
 r.approach='explain';r.evidence=filed?[item as FileID]:[];r.values=[];r.promise='none';r.assist='none';r.askVote=false;r.claim='none'
 return exchange(s,id,line,'relay',r,item)
}
