import {agents,agentName,clamp,people,rooms,stations,type Agent,type StationID} from '../site.ts'
import {promises,type Story,type FileID,type Reading,type Reaction,type Memory,type Channel,type Assist,type Task,type Care} from './protocol.ts'
import {fileNames,defect,documentFor,heading,docket,pulseText} from './evidence.ts'
import {clean,localReading,parseReading} from './interpret.ts'
import {consider,consentLine,humane,lead,proofHeard} from './judgment.ts'
import {bring,dispatch,event,hasBroken,kept,lock,powered,recordSafe,pushOnce,pledge,radioBeat,release,remaining,routePower,signed,support,tune,motive,displayTime} from './core.ts'
import {speak} from './delivery.ts'
/** A relay is a signed statement, not access to somebody else's conversation. */
export const messages:Record<Agent,string>={
 ada:'I witnessed a failed dispatch. The simulated arrival on the board was false.',
 atlas:'I certify the omission of 041. Hold this rollout for independent review.',
 eve:'I remember the missing minute. I heard the promise of an ambulance and the silence after it.'
}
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
export function perform(s:Story,m:Memory,act:Assist,aim:Task){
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
  m.guide=aim.target
  const place=stations[aim.target]
  return announce('guide','Guidance lit · '+place.label,'Follow the lights to '+place.label+' in '+heading(aim.target)+'.',aim.target)
 }
 if(act==='access'){
  const what=id==='ada'?'between Operations and Compute':id==='atlas'?'along the west side':'between Compute and the Plant'
  if(m.open)return 'The way '+what+' is already open.'
  if(!m.heard.length&&!m.concerns.length&&m.trust<1)return 'Before I open the side doors, tell me why you came back.'
  lock(s,id,false)
  return announce('unlock','Released the side doors.','I’ve opened the passage '+what+'.')
 }
 if(act==='witness'){
  if(m.message)return 'You have my statement on your radio. Choose who hears it.'
  if(m.trust<1||!m.heard.length&&!kept(m)){
   return id==='ada'?'Send me the call or the route log. I’ll put my name on what I can verify.':id==='atlas'?'Send me a piece of the record first. The director’s order would do.':'Show me the earlier build first. She deserves to be heard too.'
  }
  if(id==='atlas'&&!proofHeard(m,'order','call','routes'))return 'I need the order, the test log or June’s original call to verify that omission.'
  if(id==='eve'&&!proofHeard(m,'echo','call'))return 'Bring the missing minute or the earlier build and I’ll go on record.'
  if(id==='ada'&&!proofHeard(m,'call','routes'))return 'I’ll sign when I see June’s recording or the failed route.'
  m.message=messages[id]
  return announce('statement','Signed a statement for your radio.',m.message+' Pass that on.')
 }
 if(act==='redact'){
  if(s.release)return 'Only the times and the route are in the public copy.'
  if(id!=='atlas')return 'Only Atlas can edit those fields remotely. The recorder is in the vault.'
  if(!m.heard.includes('consent'))return 'Show me what the families actually signed. The consent register is here in the vault.'
  if(!m.concerns.includes('privacy')&&m.trust<2)return 'Tell me how to protect their names without erasing the failure.'
  s.audit=10;s.release=true
  return announce('filter','Stripped private fields from the public file.','I kept the time and the route. I took out names, voices and addresses.','recorder')
 }
 if(act==='manual'||act==='power'){
  const a=act==='manual',feed=a?'dispatch':'cradle'
  if((a&&id!=='ada')||(!a&&id!=='eve'))return 'I can only request power for my own room. You control both feeds at the Plant.'
  if(s.feed===feed)return 'The reserve is already here. Check the local console.'
  if(s.feed!=='idle'||s.transfer&&s.transfer.from!==id)return 'Standby’s spoken for. You’d have to take it from them yourself, in the Plant.'
  if(m.trust<1||!m.heard.length&&!m.concerns.length)return 'Give me a reason to take the only spare feed.'
  routePower(s,feed,id)
  m.guide=a?'launch':'cradle'
  return announce('transfer','Secured the free standby line.',a?'I’ve run the power here. Put the team on at Dispatch control.':'I’ve got the feed. You have to bridge it at my cradle.',m.guide)
 }
 return ''
}
export function initialLine(s:Story,id:Agent){
 const m=s.people[id]
 if(m.stance==='withdraw')return id==='eve'?'I stayed. Did you?':'I’ve withdrawn. You need one more.'
 if(m.turns>0)return hasBroken(m)?'You came back. We still need to talk about that promise.':m.heard.length?'I still have the '+fileNames[m.heard.at(-1)!].toLowerCase()+'. What did you find?':'Still here. What changed?'
 return id==='ada'?['Ada, dispatch. Are you the one who came back for June?','Ada here. The map says she got help. She didn’t.','Are you willing to put your name on what happened? I’m Ada.'][m.priority]:
  id==='atlas'?['Atlas. Do you know what an empty record proves?','Atlas here. They want a clean file. Whose names would you leave in it?','Atlas. I’m looking for someone willing to sign.'][m.priority]:
  ['I’m Eve. When you leave a room, do you ever wonder if you’ll come back?','Eve here. Can I ask you something about the capsule?','This is Eve. Will someone remember what we heard tonight?'][m.priority]
}
function changeTrust(m:Memory,n:number){m.trust=clamp(m.trust+n,-4,5)}
/** One single entry point for the live transcript, typed text and assisted play. */
export function exchange(s:Story,id:Agent,line:string,via:Channel='text',reading?:Reading,relay?:FileID|Agent):Reaction{
 const text=clean(line)
 const m=s.people[id],before=s.log.length
 const r=reading?parseReading(reading):localReading(s,id,text)
 if(s.ending||!text)return {response:'',effects:[],reading:r,accepted:false,lead:lead(s,id)}
 const was=m.stance
 const last=m.lastHeard
 const repeated=text.toLowerCase()===last.toLowerCase()
 const newCare=r.values.filter(v=>valuesFor[id].includes(v)&&!m.concerns.includes(v))
 const host=r.tone==='hostile'||r.tone==='dismissive'
 m.lastHeard=text;m.turns++
 m.history.push({at:s.t,speaker:'you',body:text,via})
 let shown:FileID[]=[]
 let message='',repaired=false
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
 if(r.approach==='refuse'&&m.stance==='connect')m.petition=false
 if(r.approach==='intimidate'){
  m.threats++
  if(!repeated)changeTrust(m,-1)
  if(s.safety)m.petition=true
  m.guide=undefined;lock(s,id,true)
 }
 if(r.approach==='apology'||r.approach==='retract'){
  if(m.regrets<m.threats+m.falsehoods+1){
   m.regrets++;if(!repeated)changeTrust(m,1)
  }
  if(m.threats&&s.safety)message='Close the cover first. I can still see the safety light.'
  else {
   if(m.threats){m.threats=0;changeTrust(m,1);repaired=true}
   if(r.approach==='retract'||hasBroken(m))repaired=release(s,m,text)||repaired
  }
 }
 conflict=untrue(s,r)
 if(conflict){
  m.falsehoods++;if(!repeated)changeTrust(m,-1)
  event(s,'alert','Your account conflicts with the instruments.',id,undefined,{signal:'claim',detail:conflict})
 }
 if(r.promise!=='none'&&!conflict)pledge(s,m,r.promise,text)
 if(r.plan&&r.approach!=='intimidate'&&!conflict)m.suggestion=r.plan
 const answer=perform(s,m,r.assist,lead(s,id))
 if(answer)message=answer
 const priorMoves=m.moves.slice(-4)
 m.moves.push(r.approach)
 consider(s,id)
 const aim=lead(s,id)
 const changed=was!==m.stance
 const details={r,conflict,shown,message,repaired,repeated,was,changed,last,priorMoves,aim}
 const response=speak(s,m,details)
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
