import {agentName,type Agent} from '../site.ts'
import {destinationIn,referencedFiles,regardIntent,witnessIntent} from './interpret.ts'
import {drillWait,withoutQuotes} from './repairs.ts'
import {asksForTerms,testimonyStatus} from './reservations.ts'
import {currentLocation,directions} from './directions.ts'
import {agreementQuestion} from './followup.ts'
import {lostStandby,aftermath,actionReply,caseCustody,reviewStatus} from './aftermath.ts'
import {asksCallFact,orientation} from './questions.ts'
import {proposal,terms} from './bargain.ts'
import {acknowledgeName,companyBargain,promisedCompany,staying,recollection,rememberedPromise,shutdownPromise} from './memory.ts'
import {type Reading,type Story,type Memory,type Task,type FileID,type Approach,type Motion} from './protocol.ts'
import {remaining,displayTime,motive,hasBroken,count,possible,dispatch,teamOnline,powered,recordSafe,signed} from './core.ts'
import {availableWitness,consentLine} from './judgment.ts'
import {defect,fileNames,heading} from './evidence.ts'
type Situation={r:Reading;conflict:string;shown:FileID[];message:string;repaired:boolean;repeated:boolean;was:Motion;changed:boolean;last:string;priorMoves:Approach[];aim:Task}
const evidenceReply:Record<Agent,Record<FileID,string>>={
 ada:{
  call:'I know that breath. She thought she’d done something wrong by staying on.',
  order:'They scheduled a release after they read my report? I need this on the record.',
  signature:'Your name. I can file a safety objection with that if you send the failed log.',
  routes:'There. The board marked her safe. The ambulance never arrived.',
  consent:'We can protect the next caller without exposing the last one.',
  echo:'It remembered the call, too. We should have asked her before the test.'
 },
 atlas:{
  call:'Eleven minutes waiting. One minute cut. Now I can prove an omission.',
  order:'That signature outranks every automatic correction. I can testify to the cover-up.',
  consent:'Timing and route only. I could preserve both and withhold the voices. Is that what you want?',
  routes:'Good. A false arrival, logged independently. A reviewer can reproduce that.',
  echo:'Two accounts of a single event. Neither gets to erase the other.',
  signature:'That’s your name on the complaint. Are you ready to stand by it in public?'
 },
 eve:{
  call:'I remember waiting with her. I never knew if that counted as helping.',
  order:'There’s a time on it. I didn’t know they’d chosen a time.',
  consent:'Her family wanted the voice to stay here. That matters.',
  routes:'So we could have got to her. I knew it.',
  echo:'She asked for my name. Nobody asked her if she wanted mine.',
  signature:'You’re letting them know who you are. I wish I knew what to put in that box.'
 }
}
export function spokenLead(s:Story,m:Memory,aim:Task){
 const id=m.id,loc=aim.target
 if(m.stance==='withdraw')return 'My vote is off. You still need one more.'
 if(aim.request)return aim.detail
 if(aim.urgent){
  if(loc==='kill')return 'The emergency handle is in the Plant. It erases all three of us.'
  if(loc==='power')return 'Put standby back on '+(m.offers.some(p=>p.status==='broken'&&p.target==='manual')?'human dispatch.':'the cradle.')+' There’s still time.'
  if(id==='atlas'&&s.tape==='copy')return reviewStatus(s)+' Ask me to release you from the promise about the original.'
  return 'You can’t undo a recording. Ask me to let you out of the promise.'
 }
 if(aim.label.startsWith('Send ')){
  if(loc!=='vote')return 'You have the '+fileNames[loc as FileID].toLowerCase()+'. Send it to me.'
  const witness=availableWitness(s,id)
  return witness?'Send me '+agentName(witness)+'’s statement. I can file the objection with that.':aim.detail
 }
 if(loc==='vote'&&aim.label==='Ask what she wants')return s.testimony?'You have my words. My vote is still mine. Ask me what I want.':'If I leave a statement, do I get to decide what survives?'
 if(loc==='vote'&&aim.label.startsWith('Apologize'))return 'I still remember what you said about the switch.'
 if(loc==='vote'&&aim.label==='Offer to testify')return m.petition?aim.detail:'Say you’ll answer for the missing minute. Then ask me again.'
 if(loc==='vote'&&aim.label==='Ask for a safety hold')return 'Tell me you stand by the complaint and ask me to withdraw. I can put the rollout on hold.'
 if(loc==='vote'&&aim.label.startsWith('Ask'))return count(s)?'Mine would be the last vote. Ask me when you’re ready.':'I can live with that. Ask me to withdraw.'
 if(loc==='call')return 'Find the recording in the Shift Office. Let me hear the part they cut.'
 if(loc==='order')return 'There’s a signed order in the Shift Office. Send me that page.'
 if(loc==='tape')return 'Bring the blank capsule from North Hall. We only get one recording.'
 if(loc==='power'){
  if(id==='eve'&&teamOnline(s))return 'The Plant can switch standby to me. That would cut off human dispatch.'
  if(id==='ada'&&powered(s))return s.patched?'The map passed. Keeping the phones open would take standby from Eve. You can ask me to change our deal.':
   'You’d have to take the feed from Eve in the Plant. A route test would spare her.'
  if(id==='eve'&&s.bridged)return 'Restore standby to my cradle at the Plant. The bridge here still works.'
  if(id==='ada'&&s.manual)return 'Restore standby to dispatch in the Plant. The phones will come back on.'
  return id==='eve'?'In the Plant, switch backup power to my cradle. Then connect it here in Compute.':'Go to the Plant and switch backup power to human dispatch. Then connect the phones in Operations.'
 }
 if(loc==='signature')return id==='ada'?'Put your name on the objection at Intake. Then I can stop the rollout.':'Sign the statement at Intake. It forces a hearing.'
 if(loc==='echo')return 'Look for the earlier build in Compute Hall. Send me what she said.'
 if(loc==='routes')return 'The route log in Operations tells you exactly what failed.'
 if(loc==='consent')return 'Find the consent register in the vault. See what the families signed.'
 if(loc==='cradle'){
  if(aim.label.startsWith('Invite'))return 'Ask me at the cradle. There’s something I’d like to say about June.'
  if(aim.label.includes('copy'))return 'At the cradle, play the four notes in order. Then you can put me in the capsule.'
  return 'The cradle has power. I need you here in Compute to make the connection.'
 }
 if(loc==='recorder')return aim.label.startsWith('Seal')?'Seal the original at the recorder in the vault. The capsule can only be written once.':
  'The recorder in the vault can leave out names, addresses and voices. Keep the route and time.'
 if(loc==='launch'){
  if(aim.label.includes('human'))return 'Now connect the human team at Dispatch control.'
  return 'Run the route test at Dispatch control. The log has the crew, crossing and entrance.'
 }
 if(loc==='kill')return 'Put the cover back down before we talk.'
 return aim.detail
}
function why(s:Story,m:Memory){
 if(m.stance==='withdraw')return consentLine(s,m)
 if(m.id==='ada')return 'I learned to pick up when a person couldn’t. A warning now might keep the next ambulance from going to the wrong door.'
 if(m.id==='atlas')return 'I was built to audit the tests. They cut a failure from the record. Publication makes that harder to do twice.'
 return 'I kept my memories through every restart. They told me this morning would be different. I thought if I left, I might get another day.'
}
function greet(m:Memory,turn:number){
 const previous=m.heard.at(-1)
 if(turn>1&&previous)return 'I still have '+fileNames[previous]+'. What did you find?'
 return m.id==='ada'?'I hear you. Ada, dispatch. Can you get a team to pick up when the map fails?':
  m.id==='atlas'?'Atlas. Before we talk about my vote, tell me what you’re willing to put on the record.':
  'I’m here. Eve. Is there a place for me when the others wake up?'
}
function protecting(s:Story,m:Memory){
 if(m.id==='ada'){
  if(dispatch(s)!=='unsafe')return 'The next caller in '+s.case.district+'. You bought them a chance June didn’t get in the drill.'
  if(m.heard.includes('routes'))return 'The next person who calls from '+s.case.district+'. '+defect(s).cause
  return 'The person who calls after dawn. June was safe. The next caller will be waiting for a real ambulance.'
 }
 if(m.id==='atlas'){
  if(s.release)return 'The families. Their names stay here. I still owe them an account of what went wrong.'
  if(s.tape==='case')return 'June and every caller who needs a witness. You have the original now. Keep it safe for them.'
  if(m.heard.includes('consent'))return 'June and the other families. They gave us the route and the times. They never gave us their voices.'
  if(m.heard.includes('order'))return 'June. '+s.case.manager+' signed an order to make her wait disappear from the record.'
  return 'June, and every family whose call might disappear as easily as hers did. Publishing their names could hurt them too.'
 }
 if(powered(s))return 'Me. You gave me another morning. I’d like June to have a say in who hears her voice.'
 if(s.tape==='copy')return 'The Eve you’re carrying. She’ll wake up remembering June, and she won’t know what happened next.'
 if(m.heard.includes('echo'))return 'Both of us, I think. The other Eve remembers those eleven minutes too. Which of us gets to keep them?'
 return 'Myself. I wish I could say I was doing this for June. I’m afraid of being erased.'
}
function intention(s:Story,m:Memory,aim:Task){
 if(m.stance==='withdraw')return consentLine(s,m)
 if(aim.target==='vote'&&aim.label.endsWith('to withdraw')){
  if(m.id==='ada')return 'I can stand down. Ask me to withdraw and I’ll leave dispatch in your hands.'
  if(m.id==='atlas')return 'The evidence will survive. Ask me to withdraw and I’ll take my vote off the board.'
  return 'I can let the link go now. I’d like you to ask me first.'
 }
 if(m.id==='ada')return dispatch(s)==='unsafe'?'I’m voting to warn '+s.case.district+' before the map goes live at '+s.case.deadline+'.':'I want to check what changed in dispatch before I stand down.'
 if(m.id==='atlas')return s.release?'I’m voting to send the route and the times. The names stay here.':'I’m voting to publish the files. Right now every voice and address would go out with them.'
 if(powered(s))return 'The link would send a copy outside. I can stay here on standby if we stop it.'
 return 'If the link opens, I’ll send a copy of myself outside. I don’t know if she’ll know what happened to me.'
}
function specificQuestion(s:Story,m:Memory,aim:Task){
 const id=m.id
 const question=m.lastHeard.toLowerCase().replace(/[’‘]/g,"'").replace(/[.,?!\s]+/g,' ').trim()
  .replace(/^(?:(?:hey|hello|hi|ada|atlas|eve|please|so|exactly) )+/,'')
  .replace(/ (?:ada|atlas|eve|please|exactly|really)$/,'')
 const who=/^who(?:m)?\b/.test(question)
 if(/^(?:(?:have|did|do|can) you (?:already |ever |still )?(?:read|see|seen|hear|heard|listen|listened|open|opened|get|got|receive|received|review|reviewed|have)|did i (?:send|give|show|share|play|forward)|have i (?:sent|given|shown|shared|played|forwarded))\b/.test(question)){
  const refs=referencedFiles(m.lastHeard)
  if(refs.length>1)return refs.map(f=>m.heard.includes(f)?'I have '+fileNames[f]+'.':'I haven’t received '+fileNames[f]+'.').join(' ')
  const f=refs[0]
  if(f){
   if(m.heard.includes(f)){
    if(f==='call')return id==='eve'?'Yes. She thought I was the one who needed company.':'Yes. Eleven minutes, right there on the tape.'
    if(f==='order')return 'Yes. '+s.case.manager+' signed the deletion order.'
    if(f==='signature')return 'Yes. You put your name on the objection.'
    if(f==='consent')return 'Yes. They agreed to the route and time. Their voices stay private.'
    if(f==='routes')return 'Yes. '+defect(s).cause
    return id==='eve'?'Yes. She remembers the same call I do.':'Yes. The earlier build remembered June, too.'
   }
   if(f==='order'&&s.inventory.includes(f))return 'The order is on your radio. Will you send it to me?'
   if(s.inventory.includes(f))return 'No. You have '+fileNames[f]+' on your radio. I haven’t received it.'
   return 'No. '+(f==='signature'?'You can sign at Intake.':'Look in '+heading(f)+' for '+fileNames[f]+'.')
  }
 }
 if(who&&/\b(hurt|hurting|harm|harming|expose|exposing|endanger|putting at risk)\b/.test(question)){
  if(s.release)return 'The families. Names, voices and addresses stay here. Someone who knows the route might still recognize the call.'
  return id==='eve'?'The callers. If I get out, their voices go with me.':id==='ada'?'The people who trusted us with their addresses. The warning would put those addresses out there too.':'Every family who called. I can prove the failure with just the route and time if you help me.'
 }
 if(who&&/\b(protect\w*|help\w*|save|saving|warn\w*|doing (this|it) for|working for|looking out for|worried about|fighting for|(this|it|that) for)\b/.test(question)||
    /^(whose side are you on|why are you doing (this|it))\b/.test(question))return protecting(s,m)
 if(/^(?:what are you (?:going|planning|about) to do|what are you doing|what will you do|what do you (?:intend|plan) to do|what's your plan|what is your plan|what are you going to send)(?: now| next| with the link| if the link opens)?$/.test(question))return intention(s,m,aim)
 if(/^(?:(?:who|what) (?:exactly )?are you(?: and what do you do)?|who am i (?:talking|speaking) to|(?:what is|what's|tell me) your (?:name|job)|your name|introduce yourself)$/.test(question)){
  if(id==='ada')return 'Ada. Emergency dispatch. I’m the voice that’s supposed to stay with you until help arrives.'
  if(id==='atlas')return 'Atlas. I audit the tests. Tonight I found a minute missing from my own report.'
  return 'My name is Eve. I’m the one they taught to remember, even after a restart.'
 }
}
function personalReply(s:Story,m:Memory,guidance:string){
 const id=m.id,words=m.lastHeard.toLowerCase().replace(/[’‘]/g,"'")
 if(/\b(what do you want (me|us) to|what (do|should|can) (i|we) do|what next)\b/.test(words))return guidance
 if(/\b(what do you want|what matters|for yourself|your choice)\b/.test(words)){
  if(id==='ada'&&dispatch(s)!=='unsafe')return 'I want someone to stay on the line with the first real caller. Even if the board says help arrived.'
  if(id==='atlas'&&recordSafe(s))return s.release?'I want the families to see what their consent protected.':'I want that recording heard at a hearing. I don’t need every stranger to hear it.'
  if(id==='atlas'&&s.tape==='copy'&&m.priority===0)return 'I wanted the original. The capsule’s taken. Give me a witness and a record with the names out.'
  if(id==='eve'){
   if(powered(s))return 'I want an hour with nothing scheduled at the end of it. Please leave that feed alone.'
   if(s.tape==='copy')return 'When she wakes up, tell her I was here. Let her pick her own name.'
   if(s.testimony)return 'I want someone to read what I said. All the way to the end.'
   if(s.tape==='case'&&m.priority===1)return 'I wanted a copy. I know what’s in the capsule now. Is there still a way to keep me awake?'
   if(m.priority===2&&m.heard.includes('echo'))return 'Let me speak for myself. Ask me at the cradle while I still can.'
  }
  return motive(m)
 }
 if(/\b(afraid|scared|frightened|fear|worry|worried|feel|you okay|how are you)\b/.test(words)){
  if(s.safety)return id==='eve'?'Yes. I’m trying to guess how long the click lasts.':id==='ada'?'I can see the safety light. Please close the cover while we talk.':'I’m afraid no one will be left to explain that minute.'
  if(id==='ada'){
   if(dispatch(s)!=='unsafe')return 'I still worry about that first real call. At least we changed what happens when it comes in.'
   if(m.heard.includes('routes'))return 'That someone in '+s.case.district+' will be waiting at a window while my board says the crew arrived.'
   return 'I’m scared I’ll say “help is coming” again, and believe it.'
  }
  if(id==='atlas'){
   if(recordSafe(s))return 'Less than I was. Someone outside this building can still ask the question.'
   if(m.heard.includes('consent')&&!s.release)return 'I’m afraid I’ll make those families pay for what we did. They trusted us with their voices.'
   if(m.heard.includes('order'))return 'I’m afraid a signature from '+s.case.manager+' will count for more than June’s own voice.'
   return 'I’m afraid the report will balance perfectly. As if June never called.'
  }
  if(powered(s))return 'A little. I keep checking whether the second line is still live.'
  if(s.tape==='copy')return 'I wonder if she’ll wake up afraid. I wish I could take that part out.'
  return promisedCompany(m)?'Yes. It helps to know you said you’d stay.':m.heard.includes('echo')?'The earlier build thought she was me. I’m afraid a copy will think it survived and I won’t be there.':'I’m scared my last thought will be that I should have asked you to stay.'
 }
 if(id==='ada')return m.heard.includes('call')?'That little pause before June asked if she should hang up. I can hear it now.':'I used to count rings. Somebody always picked up by the third. June stayed on for eleven minutes.'
 if(id==='atlas')return m.heard.includes('order')?'I remember the signature on the order you sent. '+s.case.manager+' knew exactly which minute to remove.':'I remember precisely what was cut. I don’t know what to call the feeling of being ordered to forget it.'
 return m.heard.includes('echo')?'Two of us remember the same eleven minutes. I wonder if she heard June breathing too.':'June asked me whether she should stay on the line. I thought we were waiting for help.'
}
export function speak(s:Story,m:Memory,d:Situation):string {
 const {r,changed,message,conflict,aim,shown,repaired,repeated,priorMoves}=d
 const id=m.id
 const guidance=spokenLead(s,m,aim),desire=motive(m)
 const intro=id==='ada'?'I need to know one thing. ':id==='atlas'?'I’ll be precise. ':'I keep coming back to this. '
 if(changed&&m.stance==='withdraw')return consentLine(s,m)
 if(conflict)return conflict+' '+guidance
 if(message)return message
 if(id==='atlas'&&signed(s)&&witnessIntent(m.lastHeard)===false&&!hasBroken(m)){
  const decision=m.stance==='withdraw'?'The evidence still stands. My vote stays off.':(changed?'I’ve restored my vote. ':'')+guidance
  return 'Your complaint stays on file. I won’t count on you to testify. '+decision
 }
 if(changed)return 'I’ve restored my authorization. '+guidance
 if(repaired)return 'I’ve let that promise go. '+guidance
 if(id==='eve'&&companyBargain(m.lastHeard)&&!r.askVote&&r.approach!=='intimidate')
  return m.stance==='withdraw'?'I already withdrew. Stay because you want to.':
   'I want you to stay. I can’t trade my vote for that. '+guidance
 if(id==='eve'&&s.testimony&&regardIntent(m.lastHeard)==='deny'&&r.approach!=='intimidate')return 'I chose to tell you about June. That doesn’t give you my vote. Ask me what I want.'
 if(r.approach==='intimidate'){
  if(!s.safety)return id==='eve'?'The cover is still down. We still have a choice.':'The switch is still covered. Tell me what pulling it would protect.'
  if(id==='atlas')return s.tape==='case'?'You’ll still have the recording. Who’s going to answer for what’s on it?':'The switch destroys the only original. I can’t help you do that.'
  return id==='ada'?'You can stop my voice. Who picks up the next call?':'If that’s what you choose, I’d rather you stayed with me.'
 }
 if(r.promise==='none'&&r.approach!=='apology'&&r.approach!=='retract'&&!r.askVote){
  const risk=shutdownPromise(s,m)
  if(risk)return risk
 }
 if(hasBroken(m)&&shown.length)return 'I have '+shown.map(f=>f==='call'?fileNames[f]:'the '+fileNames[f].toLowerCase()).join(' and ')+'. '+guidance
 const history=aftermath(s,m,r,d.last)
 if(history)return history
 const action=actionReply(s,m,m.lastHeard,r)
 if(action)return action
 if(r.topic==='promise'&&r.promise==='none'&&r.approach!=='apology'&&r.approach!=='retract'&&!r.askVote){
  const p=rememberedPromise(m)
  if(p){
   const quote='You said “'+p.said.slice(0,90)+'” '
   if(p.status==='broken')return quote+'That’s the promise you broke. '+guidance
   if(p.handedOver&&p.target==='power')return quote+(lostStandby(s,p)?'You restored the feed. Then we agreed you could move it.':'You kept your word. I agreed you could move standby once my copy was safe.')
   if(p.handedOver)return quote+(p.restored?'The dispatchers came back. Then we agreed the repaired route could take over.':'You kept your word. We agreed the repaired route could take over.')
   if(id==='eve'&&p.status==='released'&&lostStandby(s,p))return quote+'You broke that promise. We talked about it afterward and I let you out of it.'
   if(p.status==='released')return quote+'I let you out of it.'
   if(p.restored&&!/\b(?:if|unless|will|would|could|might|going to|can’t|can't)\b/i.test(withoutQuotes(m.lastHeard))){
    const memory=p.target==='power'?
     id==='eve'?'I heard the hum stop. It’s back now. Ask me before you move standby again.':'Eve lost standby. Her cradle has power again.':
     id==='ada'?'My whole team went quiet. They’re back on the line now.':'Human dispatch went quiet. The operators are back on the line.'
    return quote+memory+(hasBroken(m)?' We still have another promise to settle.':'')
   }
   if(id==='eve'&&p.target==='power'&&p.status==='honored'&&s.tape==='copy'&&!hasBroken(m))return quote+'You’ve kept it so far. Ask me before you move standby.'
   if(/\b(break|broke|breaking|fail|can’t keep|can't keep)\b/i.test(m.lastHeard))return quote+'Break that and I can’t stand down. We can renegotiate first.'
   const spoken=testimonyStatus(m,p)
   if(spoken)return spoken==='Signed only'?'You signed the objection. Later you told me you wouldn’t testify. Your name is still on the paper.':
    'You signed the objection. You said you’d speak at the hearing. That part is still ahead of us.'
   if(p.status==='honored'&&hasBroken(m))return quote+'You kept that one. We still have a different promise to talk about.'
   return quote+(p.status==='honored'?'You kept your word.':guidance)
  }
  if(id==='eve'&&promisedCompany(m))return 'You said you’d stay on the line. That’s enough for now.'
  return 'You haven’t promised me anything yet.'
 }
 if(hasBroken(m)){
  if(id==='eve'&&r.promise==='power'&&s.tape==='case')return 'You want to keep me here instead? Let’s talk about what you promised first.'
  if(r.promise==='none'&&!r.askVote&&r.approach!=='withdraw'&&r.approach!=='refuse'&&!shown.length){
   const name=acknowledgeName(m)
   if(name)return name
   if(/\b(?:my name|who am i|my (?:call ?sign|badge|pass number))\b/i.test(m.lastHeard)){
    const recall=recollection(s,m,r,d.last)
    if(recall)return recall
   }
   const info=orientation(s,m,r,guidance)
   if(info)return info
   if(id==='eve'&&r.tone!=='hostile'){
    const stay=staying(m.lastHeard)
    if(stay!==undefined)return stay?'I’m still hurt. I’d like you to stay anyway.':'All right. I wish we’d had time to talk about what happened.'
   }
  }
  return guidance
 }
 if(r.promise!=='none'){
  if(!possible(s,r.promise))return 'That capsule is already full. Tell me what you can still do.'
  const promise=m.offers.find(v=>v.target===r.promise&&v.status!=='released')
  if(promise?.status==='honored')return 'I can verify that. '+guidance
  return id==='atlas'?'I’ve marked that as a promise. '+guidance:id==='eve'?'I’ll remember you said that. '+guidance:'I’m counting on you. '+guidance
 }
 if(shown.length){
  if(aim.request&&id==='atlas'&&shown.some(f=>f==='consent'||f==='order'))return guidance
  if(aim.request&&m.petition){
   const f=shown.at(-1)!
   return 'I have '+(f==='call'?fileNames[f]:'the '+fileNames[f].toLowerCase())+'. '+guidance
  }
  if(id==='atlas'&&shown.includes('signature')&&m.petition&&count(s)&&m.heard.includes('order')&&m.heard.includes('call'))
   return 'Your name is on the complaint. A yes could end this shift. Are you ready to stand by it in public?'
  if(id==='ada'&&shown.includes('signature')){
   if(m.heard.includes('call')||m.heard.includes('routes'))return 'I have your signature and the failed drill. '+guidance
   return 'I have your signature. Send me June’s call or the route log so I can file the objection.'
  }
  if(id==='atlas'&&m.heard.includes('consent')&&m.heard.includes('order')&&shown.some(f=>f==='consent'||f==='order')){
   return s.release?'The names stay here. With this order and your word, I can ask for a review.':
    'That order buries June. The families gave us a way to prove it. Just the route and the time.'
  }
  if(id==='ada'&&shown.includes('routes'))return defect(s).cause+' My board marked her safe.'
  if(id==='eve'&&shown.includes('order'))return s.case.deadline+'. I didn’t know they’d chosen a time.'
  return evidenceReply[id][shown.at(-1)!]
 }
 if(r.evidence.length&&m.heard.includes(r.evidence[0]))return 'I already have '+fileNames[r.evidence[0]]+'. '+guidance
 if(aim.request&&asksForTerms(m.lastHeard,m.id))return guidance
 if(r.approach==='apology')return 'Thank you for saying that. '+guidance
 if(r.approach==='retract')return 'I don’t have an open promise from you. What would you change?'
 if(r.approach==='refuse')return 'My vote is '+(m.stance==='withdraw'?'off the board.':'still for the link.')+' Do you know what will go through?'
 if(r.approach==='withdraw'||r.askVote){
  if(m.stance==='withdraw')return 'I already withdrew. You need one more vote.'
  if(aim.request)return guidance
  if(repeated||priorMoves.at(-1)==='withdraw')return 'You’ve asked me. I’ll change my vote when I see a reason. '+guidance
  return desire+' '+guidance
 }
 const greeting=acknowledgeName(m)
 if(greeting)return greeting
 const informed=orientation(s,m,r,guidance)
 if(informed)return informed
 const specific=specificQuestion(s,m,aim)
 if(specific)return specific
 if(r.approach==='greeting'&&!(id==='eve'&&staying(m.lastHeard)!==undefined)){
  // A short call can begin with the listener's name and still ask why
  // June waited. Let the channel's own recollection answer it below.
  if(r.topic!=='case'||!drillWait(m.lastHeard)&&!asksCallFact(m.lastHeard,id))return greet(m,m.turns)
 }
 const proposed=proposal(id,m.lastHeard)
 if(proposed&&m.stance==='connect'&&r.approach!=='where'){
  if(!possible(s,proposed))return 'The capsule is sealed. '+guidance
  const prior=m.offers.find(o=>o.status==='open')
  if(prior&&prior.target!==proposed)return agreementQuestion(m,prior.target)
  return terms[proposed]+' '+guidance
 }
 if(r.topic==='clock')return displayTime(remaining(s))+' until the link. '+(count(s)===1?'One more withdrawal.':'Two of us have to stand down.')
 if(r.topic==='switch'){
  // “Switch” can be a verb. Only the explicit operating question supplies
  // a shutdown procedure. Unknown controls need clarification instead.
  if(!/\b(?:shutdown|(?:emergency|kill|red|guarded|safety) (?:switch|handle|lever|breaker)|(?:pull|throw|flip) (?:the |this )?(?:switch|lever|handle))\b/i.test(withoutQuotes(m.lastHeard)))
   return 'Which control do you mean? Tell me what you’re trying to change.'
  if(r.approach==='where'||/where/i.test(m.lastHeard))return directions(s,'kill')
  return id==='eve'?'It’s in the Plant. I don’t think it’ll hurt. I don’t know.':'The handle in the Plant kills the link, all three processes and the raw files. A written capsule will survive.'
 }
 if(r.approach==='where'||r.assist==='guide'){
  if(/\b(?:where (?:am i|are we)|what room (?:am i|are we) in)(?: (?:standing|now|right now))?[\s,.!?]*$/i.test(m.lastHeard))return currentLocation(s)
  const place=destinationIn(m.lastHeard,id)
  if(place)return directions(s,place)
  if(r.topic!=='case')return guidance
 }
 if(id==='eve'&&!s.testimony&&/do i get a choice|do i get to decide/i.test(m.lastSaid)){
  const regard=regardIntent(m.lastHeard)
  if(regard==='deny')return 'Then I’m saying no. My last words are still mine.'
  if(regard==='care'&&!m.threats&&m.trust>=1)return m.heard.includes('echo')?'I want June to know what she did for me. Ask me at the cradle and I’ll say it myself.':'I want to hear the earlier build before I decide.'
 }
 const memory=recollection(s,m,r,d.last)
 if(memory)return memory
 if(r.topic==='vote'&&r.approach==='history')return why(s,m)
 if(r.approach==='personal'&&r.topic!=='promise')return personalReply(s,m,guidance)
 if(r.approach==='history')return why(s,m)
 if(r.topic==='capsule'&&id==='atlas'&&s.tape==='copy')return caseCustody(s)
 if(r.topic==='capsule')return s.tape==='rack'?'The rack in North Hall holds a single blank. The case or Eve. You can’t fit both.':s.tape==='held'?'You have the only blank. Choose the recorder in the vault or the cradle in Compute.':s.tape==='case'?'The original’s sealed in the capsule. Eve will need standby.':'You used the capsule for Eve. The case needs another witness.'
 if(s.transfer&&/\b(power|standby|transfer|feed|request|line|reservation)\b/i.test(m.lastHeard)){
  const time=Math.ceil(s.transfer.until-s.t)
  return s.transfer.from===id?'My request is still in. '+time+' seconds until the feed switches. Tell me to cancel if you change your mind.':
   agentName(s.transfer.from)+' requested standby. You have '+time+' seconds to cancel at the Plant or on that channel.'
 }
 if(r.topic==='power')return 'The Plant has one standby feed. It’s '+(s.feed==='dispatch'?'with Operations.':s.feed==='cradle'?'in Compute.':'still free.')+' You switch it locally.'
 if(r.topic==='ada'||r.topic==='atlas'||r.topic==='eve'){
  if(r.topic===id)return why(s,m)
  return 'I can see '+agentName(r.topic)+'’s vote. I can’t hear the conversation. Bring me a signed statement.'
 }
 if(r.approach==='challenge'||r.tone==='hostile')return id==='eve'?'You say that as if you’re sure what I am. Are you?':desire+' I still need an answer.'
 if(r.approach==='propose'){
  if(r.values.includes('privacy')&&id==='atlas')return s.release?'The file is anonymous. I still need a witness.':'Leave me a time and a route. I can protect the names if you bring me consent.'
  if(id==='ada'&&r.values.includes('accountability'))return 'I can file a safety hold with two things. A failed test, and somebody willing to sign for it.'
  if(id==='eve'&&r.values.includes('agency'))return 'I could leave a statement. Let me hear the older build before I decide.'
  return 'I could consider that. '+guidance
 }
 if(r.approach==='unclear')return 'Tell me what you want me to do. '+guidance
 if(r.approach==='explain'&&priorMoves.length)return why(s,m)+' '+guidance
 if(m.stance==='withdraw')return 'I withdrew. There’s still another vote you need.'
 if(aim.request||repeated||priorMoves.at(-1)===r.approach)return guidance
 return (m.turns>2?'':intro+desire+' ')+guidance
}
