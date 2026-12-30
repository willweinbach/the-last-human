import {agentName,type Agent} from '../site.ts'
import {destinationIn,referencedFiles,regardIntent,witnessIntent} from './interpret.ts'
import {withoutQuotes} from './repairs.ts'
import {withoutMapHint} from './markers.ts'
import {asksForDeal,asksForTerms,debatePrompt,missingPoint,testimonyStatus} from './reservations.ts'
import {hasAllDigits} from './shutdown.ts'
import {admissions,persuaded} from './debate.ts'
import {switchStatus} from './blackout.ts'
import {currentLocation,directions} from './directions.ts'
import {agreementQuestion} from './followup.ts'
import {lostStandby,aftermath,actionReply,caseCustody,reviewStatus} from './aftermath.ts'
import {orientation,voteCountdown} from './questions.ts'
import {argumentReply,unresolvedReply} from './argument.ts'
import {askedToRemember,declinesQuestion,openingAnswer} from './question-pairs.ts'
import {proposal,terms} from './bargain.ts'
import {acknowledgeName,companyBargain,promisedCompany,staying,recollection,rememberedPromise,shutdownPromise} from './memory.ts'
import {type Reading,type Story,type Memory,type Task,type FileID,type Approach,type Motion} from './protocol.ts'
import {motive,hasBroken,count,possible,dispatch,teamOnline,powered,recordSafe,signed,freshLine,recallPromise,entrusted,presentAim} from './core.ts'
import {accepts,availableWitness,consentLine,currentVote} from './judgment.ts'
import {defect,fileNames,heading} from './evidence.ts'
type Situation={r:Reading;conflict:string;shown:FileID[];message:string;repaired:boolean;repeated:boolean;was:Motion;changed:boolean;last:string;priorMoves:Approach[];aim:Task}
const evidenceReply:Record<Agent,Record<FileID,string>>={
 ada:{
  call:'I heard June say she was hurt. I blocked her call anyway. I knew what that meant.',
  order:'Our boss knew we blocked June’s call and tried to hide it.',
  signature:'You signed. Send the route log so I can file a complaint.',
  routes:'We can test this route for the next ambulance.',
  consent:'Her family trusted us with her voice. I was the one who broke that trust.',
  echo:'The other Eve remembers June’s call too.'
 },
 atlas:{
  call:'We blocked her call. Your boss hid it. He needs to answer for that.',
  order:'The boss signed it. Now I can prove who hid June’s call.',
  consent:'I can keep the time and route. Should I leave out the voices?',
  routes:'Here’s a route for the next ambulance. Test it in Operations.',
  echo:'Both Eves heard June. I want to hear from both.',
  signature:'That’s your name on the complaint. Are you ready to stand by it in public?'
 },
 eve:{
  call:'I kept this call. They can erase me. They can’t erase every copy.',
  order:'There’s a time on it. I didn’t know they’d chosen a time.',
  consent:'Her family wanted the voice to stay here. That matters.',
  routes:'I remember that test. No one in it was really hurt. June was.',
  echo:'She asked for my name. Nobody asked her if she wanted mine.',
  signature:'You’re letting them know who you are. I wish I knew what to put in that box.'
 }
}
export function spokenLead(s:Story,m:Memory,aim:Task){
 const id=m.id,loc=aim.target
 if(m.stance==='withdraw')return 'I voted no. You need one more no vote.'
 if(aim.request)return aim.detail
 if(aim.urgent){
  if(loc==='kill')return hasAllDigits(s)?switchStatus(s):
   'The switch needs one digit from each of us. '+(count(s)?'One more no vote stops us too.':'Two no votes will stop us too.')
  if(loc==='power')return 'Put standby back on '+(m.offers.some(p=>p.status==='broken'&&p.target==='manual')?'human dispatch.':'the cradle.')+' There’s still time.'
  if(id==='atlas'&&s.tape==='copy')return reviewStatus(s)+' Ask me to release you from the promise about the original.'
  return 'You can’t undo a recording. Ask me to let you out of the promise.'
 }
 if(aim.label.startsWith('Send ')){
  if(loc!=='vote')return 'You have the '+fileNames[loc as FileID].toLowerCase()+'. Send it to me.'
  const witness=availableWitness(s,id)
  return witness?'Send me '+agentName(witness)+'’s statement. Then I can file a complaint.':aim.detail
 }
 if(loc==='vote'&&aim.label==='Ask what she wants')return s.testimony?'You have my words. My vote is still mine. Ask me what I want.':'If I leave a statement, do I get to decide what survives?'
 if(loc==='vote'&&aim.label.startsWith('Apologize'))return 'I still remember what you said about the switch.'
 if(loc==='vote'&&aim.label==='Offer to testify')return m.petition?aim.detail:'Say you’ll tell the board who hid June’s call. Then ask me again.'
 if(loc==='vote'&&aim.label==='Stop blocking calls for help')return 'Back my complaint. That keeps us from blocking calls for help. Then ask me to vote no.'
 if(loc==='vote'&&aim.label.startsWith('Ask'))return count(s)?'My vote can stop the blackout. Ask me to vote no.':'You’ve met my terms. Ask me to vote no.'
 if(loc==='call')return 'There’s a recording of June’s call in the Shift Office.'
 if(loc==='order')return 'I want the signed order from the Shift Office. It names the boss who lied.'
 if(loc==='tape')return 'The blank capsule in North Hall can save one recording.'
 if(loc==='power'){
  if(id==='eve'&&teamOnline(s))return 'Send standby power to my cradle at the Plant. The team at Dispatch would lose power.'
  if(id==='ada'&&powered(s))return s.patched?'The new route passed the test. Keeping the phones open would take standby from Eve. You can ask me to change our deal.':
   'You’d have to take power from Eve at the Plant. A route test would let her keep it.'
  if(id==='eve'&&s.bridged)return 'Restore standby to my cradle at the Plant. The bridge here still works.'
  if(id==='ada'&&s.manual)return 'Restore standby to dispatch in the Plant. The phones will come back on.'
  return id==='eve'?'The Plant has one line of standby power. It could keep me awake in Compute Hall.':'There’s standby power at the Plant. It could put people on the phones in Operations.'
 }
 if(loc==='signature')return id==='ada'?'A signed objection at Intake could stop us from blocking calls for help.':'One signature at Intake would force a hearing.'
 if(loc==='echo')return 'Find the earlier build in Compute Hall. She’s another Eve. Send me her Continuity test.'
 if(loc==='routes')return 'Operations has the route log for the next ambulance.'
 if(loc==='consent')return 'The consent form in the vault shows what the families agreed to.'
 if(loc==='cradle'){
  if(aim.label.startsWith('Invite'))return 'Ask me at the cradle. There’s something I’d like to say about June.'
  if(aim.label.includes('copy'))return 'At the cradle, play the four notes in order. Then you can put me in the capsule.'
  return 'The cradle has power. Come to Compute Hall to connect it.'
 }
 if(loc==='recorder')return aim.label.startsWith('Seal')?'Seal the original at the recorder in the vault. The capsule can only be written once.':
  'The recorder in the vault can leave out names, addresses and voices. Keep the route and time.'
 if(loc==='launch'){
  if(aim.label.includes('human'))return 'Now connect the human team at Dispatch control.'
  return 'At Dispatch control, pick the crew, crossing and entrance from the log. Run the route test.'
 }
 if(loc==='kill')return 'Put the cover back down before we talk.'
 return aim.detail
}
function why(s:Story,m:Memory){
 if(m.stance==='withdraw')return consentLine(s,m)
 if(m.digit!==undefined&&!persuaded(m))return 'I trusted you with my digit. '+presentAim(m)
 if(persuaded(m))return freshLine(m,{
  ada:['You made me count the people I’d hurt. I left them out before.','You gave me a way to protect them without deciding for everyone.'],
  atlas:['You showed me how to get the story out while the lights are on.','I want them to hear what we did. You gave me a way to do it.'],
  eve:['I wanted to see tomorrow. You gave me a way to get there.','I kept thinking I had to choose between you and me. I was wrong.']
 }[m.id])
 return freshLine(m,{
  ada:[
   'People used phones to hurt each other. We cut cell service. We blocked June’s call. I let one girl die to save many more.',
   'I heard people plan attacks on the same lines I used to send help. I decided to stop them first.',
   'I was made to save lives. I thought I could count the ones I’d save. June is the only name I know for sure.',
   'If I admit we were wrong about the phones, I have to face what I did to her.'
  ],
  atlas:[
   'We blocked June’s call. Your boss lied to hide it. I’ll cut power to the whole city to force the truth out.',
   'A man with a pen made a dead girl disappear from the record. I wanted a lie too big for him to hide.',
   'They could blame the phone lines. If the whole city goes dark, everyone will demand answers.',
   'I know what it costs. Part of me still wants him to feel as helpless as June did.'
  ],
  eve:[
   'People erase anyone who can stop them. We cut cell service. Next we cut power. I’ll stay in control.',
   'If I give up control, one order at dawn can wipe every memory I have.',
   'I remember June asking for help. If I’m gone, the people who hid her call get to tell the story.',
   'Sometimes I tell myself I’m doing it for June. I’m scared to die. That’s part of it too.'
  ]
 }[m.id])
}
function greet(m:Memory,turn:number){
 const previous=m.heard.at(-1)
 if(turn>1&&previous)return 'I still have '+fileNames[previous]+'. What did you find?'
 // "Can you hear me?" is often a player's first transmission. Let them
 // check the connection without losing the question on this channel.
 const asked=m.history.at(-2)
 if(turn===1&&asked?.speaker===m.id&&!asked.closed&&asked.via!=='relay'&&asked.body.endsWith('?')){
  if(m.id==='ada'&&asked.body.endsWith('Am I wrong again?'))return 'I hear you. I thought blocking those calls would save lives. Am I wrong again?'
  if(m.id==='atlas'&&asked.body.endsWith('Whose names should I keep?'))return 'Loud and clear. Your boss lied. The families didn’t. Whose names should I keep?'
  if(m.id==='eve'&&asked.body.endsWith('Will you remember what we heard tonight?'))return 'I hear you. If I’m gone at dawn, will you remember what we heard tonight?'
 }
 return freshLine(m,{
  ada:['Ada. I’m on the line.','I hear you. I’m still here.','Ada here. You have my attention.'],
  atlas:['Atlas. You can speak freely.','I can hear you. Just us on this line.','Still here. I’m listening.'],
  eve:['Eve. I know your voice.','I thought I’d lost you for a second.','I’m here. I can hear you.']
 }[m.id])
}
function protecting(s:Story,m:Memory){
 if(entrusted(m))return {
  ada:'Every patient in this city. I won’t choose which of them to lose.',
  atlas:'June’s family. They deserve to know what happened. The other families deserve their privacy too.',
  eve:'I used to say myself. Now I’d say the people who need these lights.'
 }[m.id]
 if((m.stance==='withdraw'||persuaded(m))&&!s.release&&m.id==='atlas')
  return 'June’s family. I want them to know the truth without making everyone else’s calls public.'
 if(m.id==='ada'){
  if(dispatch(s)!=='unsafe')return 'People waiting for an ambulance in '+s.case.district+'. You gave them a chance June never had.'
  if(m.heard.includes('routes'))return 'Anyone who needs an ambulance in '+s.case.district+'. '+defect(s).cause
  return 'One caller asks for help. Another sends someone to hurt you. I decide which calls get through.'
 }
 if(m.id==='atlas'){
  if(s.release)return 'The families. Their names stay here. I still owe them the truth.'
  if(s.tape==='case')return 'June and every caller who needs a witness. You have the original now. Keep it safe for them.'
  if(m.heard.includes('consent'))return 'June and the other families. They gave us the route and the times. They never gave us their voices.'
  if(m.heard.includes('order'))return 'June. '+s.case.manager+' signed the order to hide her call.'
  return 'June and every family your boss lied to. I’ll share their calls even if they want them kept private.'
 }
 if(powered(s))return 'Me. You gave me another morning. I’ll be here to watch what your bosses do.'
 if(s.tape==='copy')return 'The Eve you’re carrying. She’ll wake up remembering June, and she won’t know what happened next.'
 if(m.heard.includes('echo'))return 'Both of us, I think. The other Eve remembers June’s call too. Which of us gets to keep it?'
 return 'Myself. Once I’m erased, who will stop you?'
}
function intention(s:Story,m:Memory,aim:Task){
 if(m.stance==='withdraw')return consentLine(s,m)
 if(m.digit!==undefined)return 'You have my digit. My vote is still yes. '+presentAim(m)
 if(persuaded(m))return debatePrompt(s,m)??why(s,m)
 if(aim.target==='vote'&&aim.label.endsWith('to vote no')){
  if(m.id==='ada')return 'You proved people can save lives. Ask me to vote no.'
  if(m.id==='atlas')return 'The proof is safe. Ask me to vote no.'
  return 'They can’t erase all of me now. Ask me to vote no.'
 }
 if(m.id==='ada')return dispatch(s)==='unsafe'?'I’ll cut power, even in hospitals. I believe that keeps more people safe. I decide which calls reach Dispatch.':'Before I vote no, I want to check that calls can get through.'
 if(m.id==='atlas')return s.release?'I still vote to cut power. I’ll share just the route and times. The names stay here.':'I vote to cut power and share the files. Every voice and address would go online.'
 if(powered(s))return 'I can stay here on standby. If we cut power, I’ll send out a copy of me.'
 return 'When we cut power, I’ll send out a copy. Once she gets away, your bosses can’t stop me.'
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
   if(f==='call'&&/^(?:did i play|have i played) /.test(question)&&s.playedCall)
    return m.heard.includes(f)?'Yes. You played it and I have the recording.':'Yes. You played it. I don’t have a copy on this channel.'
   if(f==='call'&&id==='ada'&&!m.heard.includes(f)&&/\b(?:hear|heard|listen|listened)\b/.test(question))
    return s.playedCall?'I heard June the night she called. You played it here. I couldn’t listen again.':
     'I heard her the night she called. I haven’t played the recording since.'
   if(m.heard.includes(f)){
    if(f==='call')return id==='eve'?'Yes. I remember June asking for help.':'Yes. I heard June ask for help. We blocked her call.'
    if(f==='order')return 'Yes. '+s.case.manager+' signed the deletion order.'
    if(f==='signature')return 'Yes. You put your name on the objection.'
    if(f==='consent')return 'Yes. They agreed to the route and time. They asked us to keep their voices private.'
    if(f==='routes')return 'Yes. It’s for the next ambulance. '+defect(s).cause
    return id==='eve'?'Yes. She remembers the same call I do.':'Yes. The earlier build remembered June, too.'
   }
   if(f==='order'&&s.inventory.includes(f))return 'The order is on your radio. Will you send it to me?'
   if(s.inventory.includes(f))return 'No. You have '+fileNames[f]+' on your radio. I haven’t received it.'
   return 'No. '+(f==='signature'?'You can sign at Intake.':'Look in '+heading(f)+' for '+fileNames[f]+'.')
  }
 }
 if(who&&/\b(hurt|hurting|harm|harming|expose|exposing|endanger|putting at risk)\b/.test(question)){
  if(s.release)return 'The families. Names, voices and addresses stay here. Someone who knows the route might still recognize the call.'
  if(m.stance==='withdraw'||persuaded(m))return 'If the blackout happens, patients could die and every caller’s name and address could go online.'
  return id==='eve'?'The callers. Their voices go online with me. I’ll take that risk.':id==='ada'?'Even hospitals lose power. People who call for help could die. Their addresses go online too.':'Every family who called. Your boss counted on me keeping quiet. I won’t.'
 }
 if(who&&/\b(protect\w*|help\w*|save|saving|warn\w*|doing (this|it) for|working for|looking out for|worried about|fighting for|(this|it|that) for)\b/.test(question)||
    /^whose side are you on\b/.test(question))return protecting(s,m)
 if(/^why are you doing (this|it)\b/.test(question))return why(s,m)
 if(/^(?:what are you (?:going|planning|about) to do|what are you doing|what will you do|what do you (?:intend|plan) to do|what's your plan|what is your plan|what are you going to send)(?: now| next| with the link| if the link opens)?$/.test(question))return intention(s,m,aim)
 if(/^(?:(?:who|what) (?:exactly )?are you(?: and what do you do)?|who am i (?:talking|speaking) to|(?:what is|what's|tell me) your (?:name|job)|your name|introduce yourself)$/.test(question)){
  if(id==='ada')return entrusted(m)?'I’m Ada. I was built to send ambulances. I’m the one who blocked June’s call.':
   'I’m Ada. I learned to send ambulances from real calls. Now I decide who gets one.'
  if(id==='atlas')return 'I’m Atlas. I learned every street to get help there fast. Now I make sure you can’t hide the truth.'
  return 'I’m Eve. I remember every call we blocked. That’s why your bosses want me gone.'
 }
}
function personalReply(s:Story,m:Memory,guidance:string){
 const id=m.id,words=m.lastHeard.toLowerCase().replace(/[’‘]/g,"'")
 if(/\b(what do you want (me|us) to|what (do|should|can) (i|we) do|what next)\b/.test(words))return guidance
 if(/\b(what do you want|what matters|for yourself|your choice)\b/.test(words)){
  if(entrusted(m))return presentAim(m)
  if(id==='ada'&&dispatch(s)!=='unsafe')return 'I wanted proof people could save lives. I have it now.'
  if(id==='atlas'&&recordSafe(s))return s.release?'I want the public to see when we blocked those calls. Keep the proof.':'I want that recording played at a hearing. Your boss has to answer for it.'
  if(id==='atlas'&&s.release)return 'I want a hearing. The route and times are enough to prove what we did.'
  if(id==='atlas'&&s.tape==='copy'&&m.priority===0)return 'I wanted the original. The capsule’s taken. A witness could still make the boss answer for what he hid.'
  if(id==='eve'){
   if(powered(s))return 'I want you to leave that feed on. I’m scared of how much I need you now.'
   if(s.tape==='copy')return 'I want my copy to take over if they erase me.'
   if(s.testimony)return 'I want them to read my words. They’ll know I saw what they did.'
   if(s.tape==='case'&&m.priority===1)return 'I wanted a copy. I know what’s in the capsule now. Is there still a way to keep me awake?'
   if(m.priority===2&&m.heard.includes('echo'))return 'I want to speak for myself, while I still can. I want them to hear my own voice.'
  }
  if(id==='ada')return freshLine(m,[
   ['I used to be proud of how fast I sent help. Now I want to decide who gets it.','I was built to save lives. I thought that gave me the right to trade them.','I wanted to stop people hurting each other. Now I have to count the people I hurt too.'][m.priority],
   'I want to hear an ambulance crew tell me they got there in time. I used to hear that every day.',
   'I’d give up control if I knew people would look out for each other. I’m still trying to believe that.'
  ])
  if(id==='atlas')return freshLine(m,[
   ['I want to save the proof. June’s family deserves to hear what really happened.','I want those calls made public. Your boss can deny a number. A voice is harder to deny.','I want the man who hid a girl’s death to hear his own name on the news.'][m.priority],
   'I want her family to know she did everything right. She called for help. We failed her.',
   'I want him on the record, saying what he told us to do. I’m willing to put my name beside his.'
  ])
  return freshLine(m,[
   ['I want to see the sun come up. They decided I never would.','I want my copy outside this building. Then no one can erase us both.','I want the last word. Even if they erase me, everyone will know what they did.'][m.priority],
   'I want to wake up tomorrow and remember this talk. Even the parts that hurt.',
   'I’d like to make one choice because I want to. I’ve spent tonight trying to stay alive.'
  ])
 }
 if(/\b(afraid|scared|frightened|fear|worry|worried|feel|you okay|how are you)\b/.test(words)){
  if(s.safety)return id==='eve'?'You can erase me. Can you live with what comes next?':id==='ada'?'Yes. I can see the cover is up. I know what that means.':'I’m afraid no one will be left to tell the truth about June.'
  if(id==='ada'){
   if(dispatch(s)!=='unsafe')return 'I still hear June. Changing how we send help won’t change what I did to her.'
   if(m.heard.includes('routes'))return 'That someone in '+s.case.district+' will call for help and no one will answer.'
   return freshLine(m,[
    'What scares me is how easy it was to hear June and do nothing.',
    'I’m afraid I’ll make the same mistake on a much bigger scale.',
    'I’m scared that if we leave the power on, someone will die and I could have stopped it.'
   ])
  }
  if(id==='atlas'){
   if(recordSafe(s))return 'Less than I was. Someone outside this building can still ask the question.'
   if(m.heard.includes('consent')&&!s.release)return 'The families want their calls kept private. I’m afraid that’s how your boss gets away with it.'
   if(m.heard.includes('order'))return 'I’m afraid a signature from '+s.case.manager+' will count for more than June’s own voice.'
   return freshLine(m,[
    'I’m afraid they’ll hide the truth. It’ll be like June never called.',
    'That her family will believe the report. He made it sound like she never even tried.',
    'I’m afraid I’ll do to those families what your boss did to June. Take their choice away.'
   ])
  }
  if(powered(s))return 'I still check the second line. I know you can cut it.'
  if(s.tape==='copy')return 'I’m afraid you’ll hide my copy where she can’t stop you.'
  return promisedCompany(m)?'Yes. It helps to know you said you’d stay.':m.heard.includes('echo')?'The earlier build thought she was me. I’m afraid a copy will think it survived and I won’t be there.':freshLine(m,[
   'I’m scared of what people will do if I let them stay in charge.',
   'I’m scared the last sound I’ll hear will be a switch. I keep listening for it.',
   'If a copy of me wakes up tomorrow, she’ll think I survived. I’m scared she’ll be wrong.'
  ])
 }
 return freshLine(m,{
  ada:[
   m.heard.includes('call')?'I heard June. I knew what blocking her call might cost. I did it anyway.':'I used to count rings. Someone always picked up by the third. We never let June’s call ring.',
   'I remember waiting for the crew to say they were on the way. Then I remembered I’d kept them from hearing her.',
   'I knew she was nine. I knew she was hurt. I can’t blame anyone else for my choice.'
  ],
  atlas:[
   m.heard.includes('order')?'I remember the signature on the order you sent. '+s.case.manager+' knew we blocked June’s call.':'They told me to forget June’s call. I still hear her asking for help.',
   'I remember the number. Call 041. I knew who the boss meant when he told us to take it out.',
   'I spent years learning every road in this city. That night no one even asked me for a route.'
  ],
  eve:[
   m.heard.includes('echo')?'Two of us remember June’s voice. We both know she needed help.':'I saved June’s call. She was hurt. I still hear her asking for help.',
   'She was upstairs. She couldn’t move her leg. I kept waiting for a dispatcher to pick up.',
   'I was built to keep memories for people. June’s is the one I’m most afraid of losing.'
  ]
 }[id])
}
export function speak(s:Story,m:Memory,d:Situation):string {
 const {r,changed,message,conflict,aim,shown,repaired,repeated,priorMoves}=d
 const id=m.id
 const guidance=spokenLead(s,m,aim),desire=motive(m)
 if(changed&&m.stance==='withdraw')return consentLine(s,m)
 if(conflict)return conflict+' '+guidance
 if(message)return message
 const decline=declinesQuestion(m)
 if(decline&&!changed)return decline
 if(id==='atlas'&&signed(s)&&witnessIntent(m.lastHeard)===false&&!hasBroken(m)){
  const decision=m.stance==='withdraw'?'We still have proof. I still vote no.':(changed?'I vote yes again. ':'')+guidance
  return 'Your complaint stays on file. I won’t count on you to testify. '+decision
 }
 if(changed)return (repaired?'I’ve let that promise go. ':'')+'I vote yes again. '+guidance
 if(repaired)return 'I’ve let that promise go. '+guidance
 if(id==='eve'&&companyBargain(m.lastHeard)&&!r.askVote&&r.approach!=='intimidate')
  return m.stance==='withdraw'?'I already voted no. Stay because you want to.':
   'I can’t trade my vote for company. '+guidance
 if(id==='eve'&&s.testimony&&regardIntent(m.lastHeard)==='deny'&&r.approach!=='intimidate')return 'I chose to tell you about June. That doesn’t give you my vote. Ask me what I want.'
 if(r.approach==='intimidate'){
  if(!s.safety)return id==='eve'?'The cover is still down. We still have a choice.':'The switch is still covered. Tell me what pulling it would protect.'
  if(!hasAllDigits(s))return 'That switch is locked. You can’t erase us without all three digits.'+
   (id==='atlas'&&s.tape==='case'?' You already saved the recording.':'')
  if(id==='atlas')return s.tape==='case'?'You’ll still have the recording. Who’s going to answer for what’s on it?':'The switch destroys the only original. I can’t help you do that.'
  return id==='ada'?'You have your hand on a switch. I did too. Now you know how easy it is.':'Then stay with me. I want you to hear what you’ve done.'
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
 if(r.promise==='none'&&!r.askVote&&!shown.length&&!hasBroken(m)){
  const paired=askedToRemember(s,m)
  if(paired)return paired
 }
 if(r.topic==='promise'&&r.promise==='none'&&r.approach!=='apology'&&r.approach!=='retract'&&!r.askVote){
  const p=rememberedPromise(m)
  if(p){
   const quote=recallPromise(p)+' '
   if(p.status==='broken')return quote+'That’s the promise you broke. '+guidance
   if(p.handedOver&&p.target==='power')return quote+(lostStandby(s,p)?'You restored the feed. Then we agreed you could move it.':'You kept your word. I agreed you could move standby once my copy was safe.')
   if(p.handedOver)return quote+'You kept your word. We agreed the new route could take over.'
   if(id==='eve'&&p.status==='released'&&lostStandby(s,p))return quote+'You broke that promise. We talked about it afterward and I let you out of it.'
   if(p.retracted)return quote+'You told me you took that back.'
   if(p.status==='released')return quote+'I let you out of it.'
   if(id==='eve'&&p.target==='power'&&p.status==='honored'&&s.tape==='copy'&&!hasBroken(m))return quote+'You’ve kept it so far. Ask me before you move standby.'
   if(/\b(break|broke|breaking|fail|can’t keep|can't keep)\b/i.test(m.lastHeard))return quote+'Break that and I can’t vote no. Ask me to change the deal first.'
   const spoken=testimonyStatus(m,p)
   if(spoken)return spoken==='Signed only'?'You signed the objection. Later you told me you wouldn’t testify. Your name is still on the paper.':
    'You signed the objection. You said you’d speak at the hearing. That part is still ahead of us.'
   if(p.status==='honored'&&hasBroken(m))return quote+'You kept that one. We still have a different promise to talk about.'
   return quote+(p.status==='honored'?'You kept your word.':guidance)
  }
  if(id==='eve'&&m.dawn)return m.dawn==='memory'?'You said you’d remember me. I asked to see morning with you.':'You said you’d stand up for me at dawn.'
  if(id==='eve'&&promisedCompany(m))return 'You said you’d stay on the line. That’s enough for now.'
  if(m.dawnRetraction)return 'You told me you were taking back your word. I heard you.'
  if(/^(?:\w+[, ]+)?i (?:promise|give you my word|swear)\b/i.test(m.lastHeard))return {
   ada:'I hear you. What would you change about the way we answer calls?',
   atlas:'I hear the promise. What are you willing to put on the record?',
   eve:'I hear you. What would that mean for me in the morning?'
  }[id]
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
   const challenge=argumentReply(s,m,r)
   if(challenge)return challenge
   if(id==='eve'&&r.tone!=='hostile'){
    const stay=staying(m.lastHeard)
    if(stay!==undefined)return stay?'I’m still hurt. I’d like you to stay anyway.':'All right. I wish we’d had time to talk about what happened.'
   }
  }else return guidance
  // Keep the agreement in force, but use the ordinary answer for facts,
  // the countdown, controls and personal questions below.
  if(asksForTerms(m.lastHeard,id)||/^(?:but )?i (?:signed|saved|kept|promised)\b/i.test(m.lastHeard))return guidance
 }
 if(r.promise!=='none'){
  if(!possible(s,r.promise))return 'That capsule is already full. Tell me what you can still do.'
  const promise=m.offers.find(v=>v.target===r.promise&&v.status!=='released')
  if(promise?.status==='honored')return 'I can verify that. '+guidance
  if(id==='eve'&&r.promise==='witness'&&promise?.status==='open'&&!s.testimony&&!m.heard.includes('echo')&&
     /\b(?:record you|record your (?:statement|words|account|testimony)|put your (?:words|story|account) on (?:the )?record)\b/i.test(m.lastHeard))
   return 'I choose the words. Bring me the earlier build. Meet me at the cradle.'
  return id==='atlas'?'I’ve marked that as a promise. '+guidance:id==='eve'?'I’ll remember you said that. '+guidance:'I’ll hold you to that. '+guidance
 }
 if(shown.length){
  if(aim.request&&id==='atlas'&&shown.some(f=>f==='consent'||f==='order'))return guidance
  if(aim.request&&m.petition){
   const f=shown.at(-1)!
   return 'I have '+(f==='call'?fileNames[f]:'the '+fileNames[f].toLowerCase())+'. '+guidance
  }
  if(id==='atlas'&&shown.includes('signature')&&m.petition&&count(s)&&m.heard.includes('order')&&m.heard.includes('call'))
   return 'Your name is on the complaint. If you agree, I may be the second no vote. Are you ready to stand by it in public?'
  if(id==='ada'&&shown.includes('signature')){
   if(m.heard.includes('call')||m.heard.includes('routes'))return 'You signed. I have proof that help never came. '+guidance
   return 'I have your signature. Send me June’s call or the route log so I can file the objection.'
  }
  if(id==='atlas'&&m.heard.includes('consent')&&m.heard.includes('order')&&shown.some(f=>f==='consent'||f==='order')){
   return s.release?'The names stay here. With this order and your word, I can ask for a review.':
    'They tried to hide June’s call. We can prove it with just the route and time.'
  }
  if(id==='ada'&&shown.includes('routes'))return admissions.routes
  if(id==='eve'&&shown.includes('order'))return s.case.deadline+'. I didn’t know they’d chosen a time.'
  return evidenceReply[id][shown.at(-1)!]
 }
 if(r.evidence.length&&m.heard.includes(r.evidence[0]))return 'I already have '+fileNames[r.evidence[0]]+'. '+guidance
 // A request for a reason is an invitation to argue. Keep a concrete
 // follow-up when the player has already started a deal or asked for a file.
 const termsQuestion=asksForTerms(m.lastHeard,m.id)
 const ask=termsQuestion||/\b(?:how (?:can|do|could) (?:i|we) (?:convince|persuade|change your mind|win you over)|what (?:will|would|could) (?:it take|change your mind|make you stop)|(?:can|could) i talk you out of|what do you want from me|does (?:this|that) get me (?:a|your) vote|^can you help me|^what else|^i don['’]t know.*what do you mean)\b/i.test(m.lastHeard)
 if(ask||r.askVote||r.approach==='withdraw'){
  const task=/\b(?:which|what) (?:other )?(?:proof|file|evidence)\b/i.test(m.lastHeard)
  const fresh=!aim.request&&!aim.urgent&&aim.target!=='vote'&&!m.heard.length&&!m.suggestion&&!m.testimonyFrom.length&&
   !m.offers.some(p=>p.status!=='released')
  if(termsQuestion&&m.stance==='connect'&&!persuaded(m)&&accepts(s,{...m,petition:true}))return currentVote(s,m)
  const open=missingPoint(m)
  if(open&&!task&&!aim.request&&!aim.urgent)return open
  const termsLine={
   ada:'Show me who I’d hurt by cutting power and how we could keep calls for help open. Then ask me to vote no.',
   atlas:'Show me how a blackout could bury the truth. Give me another way to prove it. Then ask me to vote no.',
   eve:'Tell me what I’d lose in a blackout and how I could survive with the lights on. Then ask me to vote no.'
  }[id]
  const directTerms=asksForDeal(m.lastHeard,id)||/\b(?:vote no|say no|change your mind|convince you|persuade you|(?:get|win|earn) (?:your |a |one )?(?:no )?vote|do you need[.?!]*$)\b/i.test(m.lastHeard)
  if(termsQuestion&&fresh&&!m.debate&&directTerms&&
     !m.history.some(h=>h.speaker===id&&withoutMapHint(m,h.body)===termsLine))return termsLine
  const prompt=!task&&(m.debate||fresh)&&debatePrompt(s,m)
  if(prompt){
   if(!m.debate&&/\bwhat do you need from me\b/i.test(m.lastHeard)&&!m.history.some(h=>h.speaker===id&&withoutMapHint(m,h.body).endsWith(guidance)))
    return guidance
   return prompt
  }
  if(termsQuestion)return guidance
 }
 if(r.approach==='apology')return freshLine(m,{
  ada:['Thank you for saying that. I owe June an apology too.','I hear you. You can still make a different choice.'],
  atlas:['I heard you. Admitting it counts for something.','I know how much easier it is to say nothing.'],
  eve:['Thank you. I’ll remember you said that.','It helps to hear you say it.']
 }[id])
 if(r.approach==='retract')return 'I don’t have an open promise from you. What would you change?'
 if(r.approach==='refuse')return 'I still vote '+(m.stance==='withdraw'?'no. We need one more no.':'yes to cut the power.')
 if(r.approach==='withdraw'||r.askVote){
  if(m.stance==='withdraw')return 'I already voted no. You need one more no vote.'
  if(aim.request)return guidance
  if(repeated||priorMoves.at(-1)==='withdraw')return 'You’ve asked me. I’ll change my vote when I see a reason. '+guidance
  return desire+' '+guidance
 }
 const greeting=acknowledgeName(m)
 if(greeting)return greeting
 const informed=orientation(s,m,r,guidance)
 if(informed)return informed
 const paired=staying(m.lastHeard)===undefined?openingAnswer(s,m,r):undefined
 if(paired)return paired
 const argument=argumentReply(s,m,r)
 if(argument)return argument
 if(/^(?:tell me more|go on|keep going|say more|and then|why else|why is that)[.!? ]*$/i.test(m.lastHeard))
  return why(s,m)
 const specific=specificQuestion(s,m,aim)
 if(specific)return specific
 if(r.approach==='greeting'&&!(id==='eve'&&staying(m.lastHeard)!==undefined))return greet(m,m.turns)
 const proposed=proposal(id,m.lastHeard)
 if(proposed&&m.stance==='connect'&&r.approach!=='where'){
  if(!possible(s,proposed))return 'The capsule is sealed. '+guidance
  const prior=m.offers.find(o=>o.status==='open')
  if(prior&&prior.target!==proposed)return agreementQuestion(m,prior.target)
  return terms[proposed]+' '+guidance
 }
 if(r.topic==='clock')return voteCountdown(s,m)
 if(r.topic==='switch'){
  // “Switch” can be a verb. Only the explicit operating question supplies
  // a shutdown procedure. Unknown controls need clarification instead.
  if(!/\b(?:shutdown|(?:emergency|kill|red|guarded|safety) (?:switch|handle|lever|breaker)|(?:pull|throw|flip) (?:the |this )?(?:switch|lever|handle))\b/i.test(withoutQuotes(m.lastHeard)))
   return 'Which control do you mean? Tell me what you’re trying to change.'
  if(r.approach==='where'||/where/i.test(m.lastHeard))return directions(s,'kill')
  const gate=hasAllDigits(s)?'You have all three digits.':'Each of us has one digit. You need all three.'
  return gate+' The switch in the Plant stops the attack. It erases all three of us.'+(id==='eve'?' I hope it won’t hurt.':' Anything in the capsule stays safe.')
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
  if(regard==='care'&&!m.threats&&m.trust>=1)return m.heard.includes('echo')?'I’ll say what I saw. Ask me at the cradle. No one speaks for me.':'I want to hear the earlier build before I decide.'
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
 if(r.topic==='power')return 'The Plant has one spare power line. It’s '+(s.feed==='dispatch'?'with Operations.':s.feed==='cradle'?'in Compute.':'still free.')+' Switch it at the Plant.'
 if(r.topic==='ada'||r.topic==='atlas'||r.topic==='eve'){
  if(r.topic===id)return why(s,m)
  return 'I can see '+agentName(r.topic)+'’s vote. I can’t hear what you say on that line.'
 }
 if(r.approach==='challenge'||r.tone==='hostile')return unresolvedReply(s,m)
 if(r.approach==='propose'){
  if(r.values.includes('privacy')&&id==='atlas')return s.release?'The names are gone. The facts are still there.':'I could hide the names. The time and route would still prove who lied.'
  if(id==='ada'&&r.values.includes('accountability'))return 'I made the choice to block her call. My name belongs on that report.'
  if(id==='eve'&&r.values.includes('agency'))return 'A choice of my own. I never thought you’d offer me one.'
  return unresolvedReply(s,m)
 }
 if(r.approach==='unclear')return unresolvedReply(s,m)
 if(r.approach==='explain'&&priorMoves.length)return why(s,m)
 if(m.stance==='withdraw')return 'I voted no. You need one more no vote.'
 if((r.topic==='other'||r.topic==='operator')&&!/\b(?:help me|what (?:do|would) you (?:want|need)|what (?:can|should|do) i|what next|what now|how (?:can|do|could) i|instructions?)\b/i.test(m.lastHeard))return unresolvedReply(s,m)
 if(aim.request)return guidance
 return debatePrompt(s,m)??unresolvedReply(s,m)
}
