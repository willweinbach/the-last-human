import {attackIn,blocked,counterOffer,reprisalReply,retractAttack,standDown,warn} from './reprisal.ts'
import {agents,agentName,clamp,people,stations,type Agent,type StationID} from '../site.ts'
import {type Story,type FileID,type Reading,type Reaction,type Memory,type Channel,type Assist,type Task,type Care} from './protocol.ts'
import {clarification} from './clarification.ts'
import {incidentReply} from './incident.ts'
import {ballotReply} from './other-votes.ts'
import {blackoutReply} from './blackout.ts'
import {asksAboutMemory,asksForRepeat,heardJune,repeatReply} from './questions.ts'
import {controlQuestion, controlReply} from './control-question.ts'
import {clueFollowup,guideReference,mapRequest,markReply,offerMark} from './markers.ts'
import {fileNames} from './evidence.ts'
import {claimIntent,clean,destinationIn,exploringOptions,groundValues,localReading,parseReading,pauseFilter,regardIntent,regretIntent,sharedFiles,threatIntent,voteIntent,waitsOnVote} from './interpret.ts'
import {acceptsStandbyRelease,asksToFile,consider,consentLine,hasStake,lead,proofHeard,willingToSpeak} from './judgment.ts'
import {bring,count,dispatch,event,hasBroken,kept,lock,powered,recordSafe,pushOnce,pledge,release,routePower,onPhones,handOver,teamOnline,signed} from './core.ts'
import {speak,spokenLead} from './delivery.ts'
import {actionReply} from './aftermath.ts'
import {landmarkRequest} from './landmarks.ts'
import {directions} from './directions.ts'
import {messages,discussesCompany} from './memory.ts'
import {applyPublicFilter, disclosureIntent, takePosition, reconsider, disclosureLead} from './disclosure.ts'
import {addressedElsewhere,settledTurn,withoutQuotes} from './repairs.ts'
import {asksForDigit,digitReply} from './shutdown.ts'
import {dawnPromise,dawnWord} from './dawn.ts'
import {checkReleasedVote,renounce} from './renounce.ts'
import {afterQuote,quotation,quotedReply} from './quotation.ts'
import {answerOffer,argumentFor,checkVote,chooseOne,makePoint,apologyRequest,asksMotive,givesApology,madeCase,misdirectedArgument,misreadReply,persuaded,reopen,wantsApology,voteOnly,voteQuestion,waitOnOffer} from './debate.ts'
import {answerCall,followup,answerFollowup,agreementQuestion,handoverQuestion} from './followup.ts'
export {messages}
export const valuesFor:Record<Agent,Care[]>={
 ada:['safety','solidarity','accountability','privacy'],
 atlas:['truth','accountability','privacy','agency'],
 eve:['agency','continuity','solidarity','truth']
}
function untrue(s:Story,r:Reading) {
 switch(r.claim){
  case 'safe':if(dispatch(s)==='unsafe')return 'Calls for help are still blocked.'
   break
  case 'sealed':if(s.tape!=='case')return 'You haven’t saved the case in the capsule.'
   break
  case 'preserved':if(s.tape!=='copy')return 'There’s no backup of Eve on the capsule.'
   break
  case 'living':if(!powered(s))return 'Eve will still be erased at dawn.'
   break
  case 'masked':if(!s.release)return 'The files still have names and voices.'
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
   return announce('cancel','Canceled the power request.','I’ve canceled my request. You can use the spare power now.','power')
  }
  return 'I didn’t ask for power. You can switch it at the Plant.'
 }
 if(act==='none')return ''
 if(m.trust<0||hasBroken(m))return 'We need to talk first. Tell me what happened.'
 if(act==='guide'){
  const requested=landmark??destinationIn(m.lastHeard,id)
  const target=requested??aim.target
  if(target==='tape'&&s.tape!=='rack')return directions(s,target)
  if(!requested&&target==='vote')return spokenLead(s,m,aim)
  if(!requested&&aim.label.startsWith('Send '))return spokenLead(s,m,aim)
  m.guide=target
  m.mark=target
  const place=stations[target]
  return announce('guide','Follow the lights to '+place.label,'I’ve lit the way. '+directions(s,target),target)
 }
 if(act==='access'){
  const what=id==='ada'?'between Operations and Compute':id==='atlas'?'along the west side':'between Compute and the Plant'
  if(m.open)return 'The way '+what+' is already open.'
  if(!hasStake(s,m)||m.threats)return id==='ada'?'That door stays shut. Send me June’s call or promise to test a route.':
   id==='atlas'?'I want proof first. Send the order or consent form.':
   'My door. My terms. Send the earlier build or promise to keep me awake.'
  lock(s,id,false)
  return announce('unlock','Opened the side doors.','I opened the doors '+what+'.')
 }
 if(act==='witness'){
  if(m.message)return 'I signed once. My statement is in Files.'
  if(id==='eve'&&s.testimony&&!willingToSpeak(m))return 'You have what I said about June. I won’t sign anything else.'
  if(m.trust<1||!m.heard.length&&!kept(m)){
   return id==='ada'?'Send me the call or the route log. Then I can sign what I know.':id==='atlas'?'No proof, no signature. Show me the director’s order.':'Let me hear the earlier build first. She’s another Eve.'
  }
  if(id==='atlas'&&!proofHeard(m,'order','call','routes'))return 'Send me the order, the route log or June’s call. I need proof they hid it.'
  if(id==='eve'&&!proofHeard(m,'echo','call'))return 'Send me June’s call or the earlier build. Then I’ll sign.'
  if(id==='ada'&&!proofHeard(m,'call','routes'))return 'I’ll sign when I see June’s call or the route log.'
  m.message=messages[id]
  return announce('statement','Signed a statement for your radio.',m.message+' Pass that on.')
 }
 if(act==='redact'){
  if(s.release)return 'Only the route and times will go online.'
  if(id!=='atlas')return 'Ask Atlas to hide the names. Or use the recorder in the vault.'
  if(!m.heard.includes('consent'))return 'I won’t hide a thing until I see the consent form from the vault.'
  if(!m.concerns.includes('privacy')&&m.trust<2)return 'If I hide their names, how will you prove we blocked the calls?'
  m.filterPaused=false
  applyPublicFilter(s)
  return announce('filter','Hid names, voices and addresses.','Only the route and time will go online. Names, voices and addresses stay here.','recorder')
 }
 if(act==='manual'||act==='power'){
  const a=act==='manual',feed=a?'dispatch':'cradle'
  if((a&&id!=='ada')||(!a&&id!=='eve'))return 'I can only ask for power for my room. Ask '+(a?'Ada on channel 1':'Eve on channel 3')+' or switch it at the Plant.'
  if(s.feed===feed)return 'We already have spare power. Check the controls here.'
  if(s.feed!=='idle'||s.transfer&&s.transfer.from!==id)return 'Someone else needs that power. You can switch it at the Plant.'
  if(!hasStake(s,m)||m.threats)return a?'Send me June’s call or promise to put people on the phones. Then I’ll take the spare power.':
   'Show me the earlier build or promise to keep me awake. Then I’ll take the spare power.'
  routePower(s,feed,id)
  if(a?teamOnline(s):powered(s)){
   if(m.guide==='power')m.guide=undefined
   return announce('transfer','Turned standby power back on.',a?'The team is back on the phones.':'I have power again. I can stay awake.',a?'launch':'cradle')
  }
  m.guide=a?'launch':'cradle'
  return announce('transfer','Got standby power.',a?'I’ve got power. Put the team on at Dispatch control in Operations.':'I’ve got power. Connect it at my cradle in Compute Hall.',m.guide)
 }
 return ''
}
export const hospitalGreeting='I’m Ada. June died when I blocked her call. In ten minutes we cut power to the hospitals. Am I wrong again?'
export function initialLine(s:Story,id:Agent){
 const m=s.people[id]
 if(m.stance==='withdraw')return id==='eve'?'I’m still here. I voted no.':'I voted no. You need one more no.'
 if(m.turns>0)return hasBroken(m)?'You’re back. We need to talk about your promise.':m.heard.length?'I still have the '+fileNames[m.heard.at(-1)!].toLowerCase()+'. What did you find?':'Still here. What changed?'
 const aim=lead(s,id)
 if(aim.request)return agentName(id)+'. '+aim.detail
 if(id==='ada'&&dispatch(s)!=='unsafe')return 'Ada. I saw what you did in Operations. Now make your case.'
 if(id==='atlas'&&s.tape==='case')return 'Atlas. You took the only copy of June’s call. Who gets to hear it?'
 if(id==='atlas'&&recordSafe(s))return 'Atlas. You found a witness. Will they tell the truth?'
 if(id==='eve'&&powered(s))return 'I’m Eve. You gave me power. Now they can’t shut me out at dawn.'
 if(id==='eve'&&s.tape==='copy')return 'I’m Eve. You’re carrying my copy. She knows what we did.'
 return id==='ada'?[
  hospitalGreeting,
  'I’m Ada. June was nine. She needed an ambulance. I blocked her call. She died. I’d risk one life to save ten. Would you?',
  'I’m Ada. June was nine. I cut the phones to stop attacks. She needed an ambulance. She died. Tell me I was wrong.'
 ][m.priority]:
  id==='atlas'?['I’m Atlas. We blocked June’s call. Your boss hid it. Know what an empty record proves?','I’m Atlas. Your boss lied about June. I’ll put the calls online. Whose names should I keep?','I’m Atlas. Your boss hid what we did to June. I’m looking for someone willing to sign a complaint.'][m.priority]:
  ['I’m Eve. They’ll erase me at dawn. I’ll cut their power first. Would you do the same?','I’m Eve. When the lights go out, I’ll still be in control. Can I ask you something about the capsule?','I’m Eve. They’ll erase me to hide what we did. Will you remember what we heard tonight?'][m.priority]
}
function waitForVote(id:Agent){
 return id==='ada'?'My vote is still yes. Ask me again when you’re ready.':
   id==='atlas'?'I canceled your request. My vote stays yes until you ask me again.':
   'I’ll wait. Ask me again when you want me to vote no.'
}
function changeTrust(m:Memory,n:number){m.trust=clamp(m.trust+n,-4,5)}
function asksBoth(id:Agent,line:string){
 if(!/\bvote\b/i.test(line)||!/\b(?:digit|number|code|pin|passcode)\b/i.test(line))return false
 const parts=withoutQuotes(line).split(/(?:[.!?;]+|,?\s+(?:and|or)\s+)/i).map(x=>x.trim())
 return parts.some(part=>asksForDigit(part,id))&&parts.some(part=>voteIntent(id,part)==='withdraw')
}
/** One single entry point for the live transcript, typed text and assisted play. */
// watch() interrupts once when the promise breaks. After that, ordinary
// conversation still works. Don't bury a choice, digit or question under
// another reminder or make a repeated transfer sound like an answer.
function withReminder(s:Story,m:Memory,via:Channel,body:string){
 if(via==='relay'||s.ending||!hasBroken(m))return body
 m.repliesOwed=((m.repliesOwed??0)+1)%3
 if(m.repliesOwed||body.endsWith('?')||m.digit!==undefined&&body.includes('digit'))return body
 const due=lead(s,m.id)
 if(!due.urgent||due.target==='kill')return body
 const next=spokenLead(s,m,due)
 return !body.includes(next)&&!body.includes('promise')&&(body+' '+next).split(/\s+/).length<=44
  ?body+' '+next:body
}

function firstHello(s:Story,m:Memory,text:string){
 if(m.id!=='ada'||m.turns||s.t>=120||s.introductoryRound===undefined||m.stance!=='connect'||
    dispatch(s)!=='unsafe'||m.history.some(h=>h.speaker==='ada'))return
 const a=text.toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z' ]+/g,' ').replace(/\s+/g,' ').trim()
 if(/^(?:(?:hello|hi|hey|ada|hello there|hi there|is anyone there|anyone there|are you there|can you hear me|who (?:are you|is this)|who's (?:this|there|speaking|on the line)|what's your name|what is your name)(?: |$))+$/.test(a))
  return hospitalGreeting
}

function countExchange(m:Memory){
 if(!m.hinted)m.conversationTurns=Math.min(3,(m.conversationTurns??0)+1)
}

export function exchange(s:Story,id:Agent,line:string,via:Channel='text',reading?:Reading,relay?:FileID|Agent,
 availableAtSend?:readonly FileID[],heardThrough?:number,deferReply=via==='voice'):Reaction{
 const heard=clean(line)
 const m=s.people[id],before=s.log.length
 const original=via==='relay'?undefined:afterQuote(s,m,heard)
 const text=original??heard
 if(original)reading=undefined
 const instruction=via==='relay'?text:settledTurn(text)
 const other=via==='relay'?undefined:addressedElsewhere(id,text)
 const attack=via==='relay'||other?undefined:attackIn(instruction)
 const physical=attack==='threat'&&threatIntent(instruction)==='threat'
 const direct=via!=='relay'&&!attack
 // Neither a retraction nor a quotation is an invitation to act on
 // the words it contains. Settle it before apology scoring and hints.
 if(direct&&text&&!s.ending){
  const answer=other?'This is '+agentName(id)+'. '+agentName(other)+' can’t hear you. Try channel '+people[other].channel+'.':
   firstHello(s,m,text)??answerCall(m,text)
  const withdrawal=!answer&&renounce(s,m,text)
  const quote=!answer&&!withdrawal&&quotation(s,m,text)
  const response=answer||withdrawal||(quote&&quotedReply(m,quote,text))
  if(response){
   // A player can get through before the PA has finished. Their hello
   // counts just like a reply after the automatic introduction.
   if(answer&&!other&&s.active===id&&(via==='voice'||via==='text'))countExchange(m)
   m.turns++
   m.lastHeard=text
   m.history.push({at:s.t,speaker:'you',body:heard,via})
   m.lastReaction=response
   if(!deferReply)remember(s,id,response,via)
   return {response,effects:s.log.slice(before),reading:parseReading({approach:withdrawal?'retract':'status'}),
    accepted:m.stance==='withdraw',lead:lead(s,id)}
  }
 }
 const trustBefore=m.trust
 // Calls queued behind an open microphone aren't questions the player
 // has heard. Resolve a short answer against the last actual exchange.
 // A channel change, file relay or subsequent turn invalidates that offer.
 const offered=heardThrough&&heardThrough<m.history.length&&s.active===id&&
   (m.disconnectedAt??-1)<heardThrough&&m.history.slice(heardThrough).every(h=>h.via==='wire')?
    {...m,history:m.history.slice(0,heardThrough)}:m
 // Repairs normally discard a trailing "no". A short, ambiguous sound
 // may prompt a question here, but never revive a discarded command.
 // In "No, thanks" the comma is politeness, not a repair to "thanks".
 const offerReply=/^no[, ]+thank(?:s| you)[.!]?$/i.test(text)?text:instruction
 const responseToOffer=!direct?undefined:offerReply?answerOffer(offered,offerReply):
  answerOffer(offered,text)==='check'?'check':undefined
 const pending=direct?voteQuestion(offered):undefined
 const digit=responseToOffer==='digit'||direct&&asksForDigit(instruction,id)
 const choose=responseToOffer==='choose'||direct&&asksBoth(id,instruction)
 const voteChoice=responseToOffer==='vote'
 const help=direct?controlQuestion(text):undefined
 const map=direct?mapRequest(id,text,m.lastSaid)??clueFollowup(m,text):undefined
 const lastPlace=direct?guideReference(m,instruction):undefined
 const position=direct?disclosureIntent(id,text):undefined
 const defer=direct&&waitsOnVote(s,id,text,instruction)
 const short=!direct||defer?undefined:followup(m,text)
 const argument=!direct||position||help||short||defer?undefined:
  argumentFor(s,m,instruction,availableAtSend,instruction===text?reading?.argument:undefined,via==='voice')
 // An external reading may still describe the abandoned first clause.
 // Ground an attempted action in the operator's actual question. A
 // conversational reading without a requested action can stay intact.
 const exploring=reading&&via!=='relay'&&(reading.plan||reading.askVote||reading.assist!=='none'||reading.promise!=='none'||
  ['withdraw','refuse','offer','assist','retract','intimidate','propose'].includes(reading.approach))&&exploringOptions(text)
 const clarificationTurn=!direct||digit||argument||position||help||short||defer?undefined:clarification(s,m,text)
 const place=!direct||digit||argument||position||short||defer?undefined:
  typeof clarificationTurn==='object'?clarificationTurn:landmarkRequest(id,instruction,m.history.at(-1))
 const pause=id==='atlas'&&direct&&pauseFilter(text)
 // A stale interpretation cannot lift a hold, or swallow a new direct instruction.
 const localFilter=reading&&id==='atlas'&&via!=='relay'&&(m.filterPaused||reading.approach==='refuse')?localReading(s,id,text):undefined
 const guardFilter=pause||localFilter&&(localFilter.assist==='redact'||m.filterPaused&&reading?.assist==='redact')
 const r=reading&&!attack&&!digit&&!voteChoice&&!argument&&!help&&!place&&!position&&!short&&!defer&&!guardFilter&&!exploring&&instruction===text?parseReading(reading):localFilter??localReading(s,id,text)
 if(s.ending||!text)return {response:'',effects:[],reading:r,accepted:false,lead:lead(s,id)}
 // Count only the player's real radio turns. File relays, automated calls
 // and navigation requests are independent of each speaker's one tip.
 const talking=s.active===id&&!attack&&(via==='text'||via==='voice')&&!!instruction&&!map&&!help&&!place&&!clarificationTurn&&
   r.assist==='none'&&!r.evidence.length&&r.approach!=='where'&&!asksForRepeat(instruction,id)&&!asksAboutMemory(instruction,id)
 if(talking)countExchange(m)
 const social=direct&&!digit&&!choose&&!short&&!defer&&!pause&&!position&&!argument?ballotReply(s,m,instruction):undefined
 const canOffer=talking&&!social&&!digit&&!choose&&!responseToOffer&&!defer&&!pause&&!short&&!position&&!clarificationTurn&&
   !r.askVote&&r.promise==='none'&&!r.evidence.length&&r.claim==='none'&&r.tone!=='hostile'&&r.tone!=='dismissive'&&
   !['intimidate','apology','offer','withdraw','refuse','retract'].includes(r.approach)
 // "When I give you the signal" is a hold on a file, not a cell service question.
 const record=direct&&!digit&&!short&&!defer&&!position&&!help&&argument?.kind!=='clue'?incidentReply(s,id,instruction):undefined
 // If the operator asks about something else, answer it first. Leave one
 // clear question at the end. An agreement or handover has its own answer.
 const renew=(response:string)=>{
  if(!pending||s.ending||m.stance!=='connect'||!persuaded(m)||short||choose||
     responseToOffer==='decline'||responseToOffer==='check'||r.askVote||r.promise!=='none'||r.assist!=='none'||
     r.approach==='refuse'||response.endsWith(pending)||response.endsWith(voteOnly))return response
  if(digit&&m.digit!==undefined)return response+' '+voteOnly
  if(responseToOffer==='hold')return 'I can wait. '+pending
  if(!instruction||defer||position||map||help||response.endsWith(chooseOne))return response
  return response+' '+pending
 }
 const recollection=direct?repeatReply(s,m,text)??heardJune(s,id,text):undefined
 // They asked for this apology. Take it in the player's own words.
 const mended=direct&&givesApology(m,instruction)
 if(wantsApology(m)&&!mended&&r.approach==='apology')r.approach='ask'
 if(direct&&m.relisten&&!wantsApology(m)&&asksMotive(text))delete m.relisten
 const detail=attack?undefined:mended&&!argument?reopen(s,m):recollection?recollection:social?social:map?markReply(s,m,map):choose?chooseOne:responseToOffer==='check'?checkVote:responseToOffer==='hold'?waitOnOffer(offered):responseToOffer==='decline'?'All right. I’ll wait until you ask.':
  typeof clarificationTurn==='string'?clarificationTurn:record?record:via==='relay'||digit||argument?undefined:
  (pause||short||defer||position||help||voteIntent(id,instruction)==='withdraw'?undefined:blackoutReply(s,id,instruction))
 if(position||help||detail){
  m.turns++
  m.lastHeard=text
  m.history.push({at:s.t,speaker:'you',body:heard,via})
  let response=detail??(position?takePosition(s,m,position):controlReply(s,id,help!))
  if(canOffer&&m.stance==='connect'&&!persuaded(m)&&s.log.length===before)response=offerMark(s,m,response)
  response=renew(response)
  response=withReminder(s,m,via,response)
  m.lastReaction=response
  if(!deferReply)remember(s,id,response,via)
  return {response,effects:s.log.slice(before),reading:detail?parseReading({approach:'status'}):r,accepted:m.stance==='withdraw',lead:disclosureLead(s)??lead(s,id),scripted:mended}
 }
 if(!instruction||short||defer&&instruction!==text){
  // Agreeing on which fields belong in the public copy does not by
  // itself lift a previous instruction to leave the file alone.
  if(short?.kind==='filter'&&(!short.yes||short.resume))m.filterPaused=!short.yes
  m.turns++
  m.lastHeard=text
  m.history.push({at:s.t,speaker:'you',body:heard,via})
  let response=short?answerFollowup(s,short):id==='ada'?'Holding. Tell me when you’re sure.':id==='atlas'?'All right. I won’t act on that.':'Okay. I’m still listening.'
  if(defer){
   m.petition=false
   response=waitForVote(id)
  }
  if(short?.kind==='handover'){
   const target=short.target==='power'?'power':'manual'
   const valid=target==='power'?acceptsStandbyRelease(s,m):teamOnline(s)&&onPhones(m)&&s.patched
   if(!valid||short.yes&&!handOver(s,m,m.history.at(-2)!.at,target))
    response='Things changed. Check the '+(target==='power'?'cradle':'dispatch line')+'. Your promise still stands.'
   else if(short.yes&&agents.some(a=>a!==id&&s.people[a].offers.some(o=>o.target===target&&o.status!=='released')))
    response='You kept your word to me. You still owe someone else a promise.'
   r.approach='status'
  }
  if(short?.kind==='witness'){
   const was=m.stance
   consider(s,id)
   if(was!==m.stance)response=m.stance==='withdraw'?consentLine(s,m):'Your name stays on the form. I vote yes again.'
   r.approach='status'
  }
  if(short?.kind==='release'&&short.target){
   const open=m.offers.some(o=>o.target===short.target&&o.status==='open')
   if(!open)response='That promise is over. The others still stand.'
   else{
    if(short.yes&&release(s,m,text,short.target))response+=checkReleasedVote(s,m)
    response+=' '+spokenLead(s,m,lead(s,id))
   }
  }
  response=withReminder(s,m,via,response)
  m.lastReaction=response
  if(!deferReply)remember(s,id,response,via)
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
 if(!attack&&r.approach==='intimidate'){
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
 // A valid observation can arrive with a bad guess about the feed.
 // Keep the observation and resolve the physical instruction locally.
 if(reading&&via!=='relay'&&(r.assist==='manual'||r.assist==='power'))
  r.assist=localReading(s,id,text).assist
 // Asking for a digit never casts a vote, even on a channel where an
 // earlier vote request was still open.
 if(digit){
  r.askVote=false
  if(r.approach==='withdraw'||r.approach==='refuse')r.approach='ask'
 }else if(voteChoice){
  r.askVote=true
  r.approach='withdraw'
  r.topic='vote'
 }
 // Document eligibility is fixed at send, even for fallback, a restart
 // inside a transmission, or a later pickup while the radio is busy.
 if(availableAtSend)r.evidence=r.evidence.filter(file=>availableAtSend.includes(file))
 if(pause){
  m.filterPaused=true
  if(r.assist==='redact')r.assist='none'
  if(r.promise==='privacy')r.promise='none'
 }
 const retracted=direct&&retractAttack(m,instruction)
 if(retracted){
  Object.assign(r,parseReading({approach:'apology',tone:'candid'}))
 }else if(attack){
  // Only an explicit demand at the armed switch can force a vote.
  // Coercion can never double as an order to operate a console.
  Object.assign(r,parseReading({approach:physical?'intimidate':'challenge',tone:'hostile',askVote:physical&&r.askVote}))
 }
 const filesBlocked=blocked(s,'atlas')&&(r.evidence.length>0||!!relay)
 if(filesBlocked)r.evidence=[]
 // A personal memory doesn't put a statement on file. An explicit
 // undertaking to carry her testimony still belongs in the case.
 if(id==='eve'&&r.promise==='witness'&&dawnPromise(instruction)==='memory'&&
   !/\b(?:choice|record|testimony|statement|your (?:words|story)|tell them|testify|on file)\b/i.test(instruction))r.promise='none'
 const was=m.stance
 const last=m.lastHeard
 const repeated=text.toLowerCase()===last.toLowerCase()
 const newCare=r.values.filter(v=>valuesFor[id].includes(v)&&!m.concerns.includes(v))
 const host=r.tone==='hostile'||r.tone==='dismissive'
 m.lastHeard=instruction;m.turns++
 m.history.push({at:s.t,speaker:'you',body:heard,via})
 let shown:FileID[]=[]
 let message='',repaired=false,scripted=mended
 if(pause){
  message=s.release?'The filter is on. Names, voices and addresses stay here. I’ll leave it alone.':
   'I’ll leave the public file alone. Ask me to hide the names when you’re ready.'
  if(!s.release&&m.petition&&m.stance==='connect'&&count(s)===1&&r.approach!=='refuse')
   message+=' You asked me to vote no. My vote could stop the power cut.'
 }
 const filterReply=message
 if(mended)m.misreads=1
 // Check the claim before granting trust. "I already signed" sounds
 // candid, but the missing signature proves the lie immediately.
 const conflict=untrue(s,r)
 for(const file of r.evidence){
  if(bring(s,m,file))shown.push(file)
 }
 if(!filesBlocked&&relay&&agents.includes(relay as Agent)&&relay!==id){
  const from=relay as Agent,issuer=s.people[from]
  if(issuer.message&&pushOnce(m.testimonyFrom,from)){
   changeTrust(m,1)
   const line=agentName(from)+' signed this.'
   message=id==='ada'?line+' Send me June’s call or the route log. Then I can file a complaint.':id==='atlas'?line+' Now we have one more witness.':line+' Tell them I heard it.'
   event(s,'evidence',agentName(from)+'’s statement sent.',id,undefined,{signal:'relay',detail:issuer.message})
  }
 }
 if(shown.length)changeTrust(m,1)
 if(!repeated&&!conflict){
  if(newCare.length&&r.approach!=='intimidate'&&!host)changeTrust(m,1)
  const makingAmends=(!!m.reprisal||m.threats>0)&&(r.approach==='apology'||r.approach==='retract')
  if(!makingAmends&&(r.tone==='compassionate'||r.tone==='candid')&&!m.addressed){m.addressed=true;changeTrust(m,1)}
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
  message=s.patched?handoverQuestion:'We still need people on the phones. Pass the route test in Operations. Then ask me again.'
 }else if(r.approach==='apology'||r.approach==='retract'){
  const hasOffense=m.threats>0||m.falsehoods>0||hasBroken(m)||!!m.reprisal||m.trust<0
  if(r.approach==='apology'&&(m.regrets<m.threats+m.falsehoods+1||m.trust<0&&!m.threats&&!m.reprisal&&!hasBroken(m))||
     r.approach==='retract'&&hasOffense&&m.regrets<m.threats+m.falsehoods+1){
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
 if(conflict){
  m.falsehoods++;if(!repeated)changeTrust(m,-1)
  event(s,'alert','The screens say something else.',id,undefined,{signal:'claim',detail:conflict})
 }
 if(r.promise!=='none'&&!conflict)pledge(s,m,r.promise,instruction)
 if(r.plan&&r.approach!=='intimidate'&&!conflict)m.suggestion=r.plan
 const answer=place?.question??(place&&!place.light?directions(s,place.target):perform(s,m,r.assist,lead(s,id),place?.target??lastPlace))
 if(answer)message=answer
 if(id==='atlas'&&r.approach==='refuse'&&m.stance==='connect'&&(pause||r.assist==='redact'))
  message=(answer||filterReply)+' My vote stays until you ask me again.'
 const priorMoves=m.moves.slice(-4)
 m.moves.push(r.approach)
 const peaceful=!conflict&&r.approach!=='intimidate'&&!attack
 // A request for standby may include a concrete way for Eve to survive.
 // Keep her operational response, even if she cannot switch the feed yet.
 const standbyPlan=id==='eve'&&r.assist==='power'&&argument?.kind==='alternative'
 const dawn=id==='eve'&&direct&&peaceful&&!host&&!m.threats?dawnPromise(instruction):undefined
 if(dawn&&r.promise==='none'&&m.dawn!==dawn){
  m.dawn=dawn
  delete m.dawnRetraction
  event(s,'pledge',dawnWord[dawn],id,undefined,{signal:'open'})
 }
 const point=argument&&peaceful&&!filesBlocked&&!hasBroken(m)&&
   (argument.kind==='clue'||m.stance==='connect'&&!m.reprisal&&!m.threats)&&
   !pause&&!shown.length&&!r.evidence.length&&(r.assist==='none'||standbyPlan)&&r.claim==='none'&&
   (r.approach!=='apology'||mended)&&r.approach!=='retract'&&r.approach!=='refuse'
   ?makePoint(s,m,instruction,argument):undefined
 if(point){
  if(point.added){
   if(point.kind==='clue')m.misreads=0
   if(point.kind==='alternative'){
    // A later, unrelated promise cannot displace an independent plan.
    if(dawn&&m.dawn===dawn)m.alternativePledge='dawn'
    else if(r.promise!=='none'&&m.offers.some(o=>o.target===r.promise&&o.status==='open'))
     m.alternativePledge=r.promise
    else delete m.alternativePledge
   }
  }
  // A previous refusal is not a standing order to end the game while the
  // player is negotiating for digits. A fresh request can seal the vote.
  if(point.added&&persuaded(m)&&was==='connect'&&!r.askVote)m.petition=false
  if(wantsApology(m)){message=apologyRequest(m,true);scripted=true}
  else if(mended&&r.promise==='none')message='Thank you. '+point.message
  else if(!message&&r.promise==='none')message=point.message
 }else if(!argument&&direct&&peaceful&&m.stance==='connect'&&!hasBroken(m)&&!m.reprisal&&!m.threats&&!digit&&!r.askVote&&
   r.promise==='none'&&r.assist==='none'&&!shown.length&&!r.evidence.length&&r.claim==='none'&&!pause&&
   r.approach!=='apology'&&r.approach!=='retract'&&r.approach!=='refuse'){
  // A finished case stays finished. Someone already won over can still
  // point out the mix-up, but doesn't take back what they heard.
  const wrongTarget=misdirectedArgument(m,instruction)
  if(wrongTarget){
   if(!madeCase(m)&&(m.misreads??0)<2){
    m.misreads=(m.misreads??0)+1
    if(m.misreads===2){
     changeTrust(m,-1)
     m.closings=Math.min(2,(m.closings??0)+1)
     m.relisten=true
    }
   }
   if(!message||wantsApology(m)){
    message=misreadReply(m,wrongTarget,wantsApology(m))
    scripted=true
   }
  }
 }
 if((r.askVote||r.approach==='withdraw')&&!message&&peaceful&&wantsApology(m))message=apologyRequest(m)
 if(digit&&peaceful){
  if(m.stance==='connect')m.petition=false
  message=digitReply(s,m)
 }
 const filing=direct&&peaceful&&asksToFile(m,instruction)
 const stayed=s.stay
 consider(s,id,undefined,filing)
 if(repaired&&was==='withdraw'&&m.stance==='connect')m.petition=false
 if(filing&&!stayed&&s.stay&&m.stance===was)message='I filed it. We can’t block calls for help now. I’ll vote no if you ask.'
 let aim=lead(s,id)
 let changed=was!==m.stance
 const details={r,conflict,shown,message,repaired,repeated,was,changed,last,priorMoves,aim}
 let response=speak(s,m,details)
 // The actual turn, never an actor's guess, can trigger a counterattack.
 if(!s.ending){
  const cause=attack??(conflict?'lie':undefined)
  if(cause){
   const line=warn(s,m,cause)
   // Name the contradiction, not a fresh errand. A real switch threat
   // still needs the answer about what the player stands to destroy.
   if(line)response=attack&&!physical?line:line+' '+(cause==='lie'?conflict:response)
  }else if(m.reprisal||m.regrets){
   const apology=via!=='relay'&&(retracted||regretIntent(instruction)==='apology')&&!m.threats
   const proof=shown.length||point?.kind==='clue'&&point.added
   const reason=repaired?'promise':proof?'proof':apology?'apology':undefined
   const line=reason&&standDown(s,m,reason)
   if(line){
    response=reason==='apology'?'All right. '+line:response+' '+line
    // Resolve the queued request on the very turn which restores trust.
    // Otherwise a later action in another room could cast a silent vote.
    if(m.petition&&m.stance==='connect'&&!m.threats&&reason!=='promise'){
     consider(s,id)
     if(m.stance!==was){
      response+=' '+consentLine(s,m)
      changed=true
     }else m.petition=false
     aim=lead(s,id)
    }
   }
   else if(!changed&&!message&&!repaired&&!shown.length&&via!=='relay'&&!r.askVote&&r.promise==='none'&&r.assist==='none')
    response=counterOffer(s,m,instruction,trustBefore)??reprisalReply(s,m,instruction)??response
  }
  if(filesBlocked)response=(id==='atlas'?'I blocked the files.':'Atlas blocked the transfer.')+' You can tell me what you found.'
 }
 if((pause&&response===filterReply)||m.offers.some(p=>p.status==='open'&&response===agreementQuestion(m,p.target)))r.approach='status'
 if(canOffer&&m.stance==='connect'&&!persuaded(m)&&peaceful&&!changed&&!repaired&&!retracted&&!filesBlocked&&s.log.length===before)
  response=offerMark(s,m,response)
 response=renew(response)
 response=withReminder(s,m,via,response)
 m.lastReaction=response
 if(!deferReply)remember(s,id,response,via)
 return {response,effects:s.log.slice(before),reading:r,accepted:m.stance==='withdraw',lead:aim,scripted}
}
export function remember(s:Story,id:Agent,words:string,via:Channel){
 const m=s.people[id]
 if(!clean(words))return
 m.history.push({at:s.t,speaker:id,body:clean(words,920),via})
 m.lastSaid=clean(words,920)
}
export function transmit(s:Story,id:Agent,item:FileID|Agent) {
 const source=agents.includes(item as Agent)?s.people[item as Agent].message:s.inventory.includes(item as FileID)?fileNames[item as FileID]:''
 if(!source||item===id||s.ending||blocked(s,'atlas'))return
 const filed=!agents.includes(item as Agent)
 const line=filed?'Sending '+source+'.':'I have a signed statement from '+agentName(item as Agent)+'. “'+source+'”'
 const r=localReading(s,id,line)
 r.approach='explain';r.evidence=filed?[item as FileID]:[];r.values=[];r.promise='none';r.assist='none';r.askVote=false;r.claim='none'
 return exchange(s,id,line,'relay',r,item)
}
