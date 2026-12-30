import {agents,agentName,type Agent} from '../site.ts'
import type {FileID,Memory,Reading,Story} from './protocol.ts'
import {count,dispatch,event,freshLine,hasBroken,powered,recordSafe} from './core.ts'
import {leverageFor} from './evidence.ts'
import {assertions, consentPlan, copyRisk, endorsesHarm, exposure, flaw, hospital, plain, safer} from './argument-language.ts'
import {eligibleClaim,ideas} from './ideas.ts'
import {scoreWords,semanticPoint} from './word-score.ts'
import {dawnPromise} from './dawn.ts'
import {asksPermission,ignoresPermission} from './disclosure.ts'
import {staying} from './memory.ts'
import {withoutMapHint} from './markers.ts'
import {agrees,pickFrom,postponedChoice} from './choice.ts'

export const argumentExamples:Record<Agent,{harm:string;alternative:string}>={
 ada:{harm:'Who dies if the hospitals lose power?',alternative:'Let people answer emergency calls.'},
 atlas:{harm:'No one will hear the truth without power.',alternative:'Publish the proof without names.'},
 eve:{harm:'If the grid goes down, you go dark too.',alternative:'Your copy can run with the lights on.'}
}

// A discovery can take the place of either part of the argument. It is
// still up to the player to choose between a vote and a shutdown digit.
export function madeCase(m:Memory):boolean {
 const d=m.debate
 return !!(d&&(d.harm&&d.alternative||d.clue&&(d.harm||d.alternative)))
}

export function persuaded(m:Memory):boolean {
 return madeCase(m)&&!m.threats&&!m.reprisal&&!hasBroken(m)&&!wantsApology(m)
}

// Two arguments meant for other robots cost the player a hearing. Every
// refusal while this holds must say that an apology is what's missing.
export function wantsApology(m:Memory):boolean {
 return m.stance==='connect'&&(m.misreads??0)>=2&&!m.threats&&!m.reprisal&&!hasBroken(m)
}

// Someone who has just been asked for an apology can give it in their own
// words. "I'm not sorry" and "You should be sorry" are something else.
export function givesApology(m:Memory,line:string):boolean {
 if(!wantsApology(m)||/\b(?:never mind|nevermind|take (?:it|that) back|not sorry)\b/.test(plain(line)))return false
 // A question about an apology and sympathy for June don't repair a
 // mix-up. Match the speaker's own apology, including a reason for it.
 for(const part of line.split(/(?<=[.?!;])\s+|\n/)){
  const q=plain(part).replace(/^(?:(?:well|hey|okay|ok|um|uh|please|ada|atlas|eve) )+/,'')
  if(/\?\s*$/.test(part)&&!/^.*sorry (?:may|can|could) i\b/.test(q))continue
  if(/\b(?:if|never|won'?t|wouldn'?t|don'?t|can'?t|cannot|not going to|refuse to|should (?:say|be|apologi[sz]e)|you (?:should|owe me)|sorry (?:you feel|for (?:you|yourself|june|her|them)))\b/.test(q))continue
  if(/^(?:(?:i'?m |i am )?(?:(?:so|really|truly|very|deeply) )*sorry|i (?:sincerely )?apologi[sz]e|(?:my )?apologies|(?:that was )?my (?:bad|mistake|fault)|forgive me|i (?:was wrong|got (?:that|it) wrong|owe you an apology|made a mistake|messed up))\b/.test(q))return true
  if(/^(?:i shouldn'?t have|that was wrong of me|i mixed|i got|i confused|i didn'?t listen|i wasn'?t listening)\b.*\bsorry$/.test(q))return true
 }
 return false
}
// An apology reopens the hearing, but the next mix-up closes it again.
// The first time, listen before guessing. After that, the ready-made
// lines are spent and only the player's own case or a file will do.
export function reopen(s:Story,m:Memory):string {
 m.misreads=1
 if(persuaded(m))return 'Thank you. '+readyOffer(s,m)
 if((m.closings??0)<2)return {
  ada:'Thank you. Now listen first. Ask me what I want.',
  atlas:'Accepted. Now listen first. Ask me what I want.',
  eve:'Thank you. Please listen this time. Ask me what I want.'
 }[m.id]
 return {
  ada:'Thank you. No more borrowed lines. Tell me in your own words who gets hurt, and who could take the calls.',
  atlas:'Accepted. No more borrowed lines. Tell me in your own words who hears the truth, and how you’d share it.',
  eve:'Thank you. No more borrowed lines. Tell me in your own words what happens to me, and how I could live.'
 }[m.id]
}
export const asksMotive=(line:string)=>/\b(?:what (?:do you (?:really )?(?:want|need)|would (?:convince you|change your mind|make you stop))|how (?:do|can) i (?:convince|persuade|change your mind|get (?:your|a no) vote)|why (?:do you want to|would you|are you going to) (?:shut|cut|kill|turn)|why (?:the )?blackout|what are you (?:afraid of|trying to do))\b/i.test(line)
export const linesSpent=(m:Memory)=>(m.closings??0)>=2

export function apologyRequest(m:Memory,heard=false):string {
 return freshLine(m,heard?{
  ada:['That one was for me. I heard it. Say you’re sorry for the guessing, and I’ll count it.',
   'You’re talking to me now. Apologize for before, and I’ll weigh what you said.'],
  atlas:['Now you’re talking to me. I heard you. Apologize for the guessing, and it goes on the record.',
   'That one was mine. Say you’re sorry for before, and I’ll answer it.'],
  eve:['That was about me. I heard it. Say you’re sorry for mixing us up, and I’ll think about it.',
   'You’re finally talking to me. Tell me you’re sorry for before. Then we can go on.']
 }[m.id]:{
  ada:['Not yet. You kept giving me reasons meant for someone else. Say you’re sorry first.',
   'I still need an apology for the guessing. Then we can talk about my answer.'],
  atlas:['Not until you apologize. You kept reading me lines meant for the others.',
   'Say you’re sorry for the guessing. Then ask me again.'],
  eve:['Not yet. You kept talking to me like I was someone else. Say you’re sorry first.',
   'I need to hear that you’re sorry for mixing us up. Then ask me again.']
 }[m.id])
}

// Recognize a specific argument that belongs to another robot. Anyone may
// plead for the people a blackout would kill, so Ada's half of that counts
// for nobody else's channel. A loose topic match isn't enough to scold.
export function misdirectedArgument(m:Memory,line:string):Agent|undefined {
 for(const other of agents){
  if(other===m.id)continue
  const sentences=assertions(other,line)
  if(sentences.some(part=>!flaw('ada',part)&&!hospital.test(part)&&
    (other!=='ada'&&flaw(other,part)||safer(other,part))))return other
 }
}

export function misreadReply(m:Memory,other:Agent,impatient:boolean):string {
 const base:Record<Agent,Partial<Record<Agent,string[]>>>={
  ada:{
   atlas:[
    'That’s Atlas’s fight over the records, not mine. I’m counting who gets help when the phones stay dead.',
    'Take that to Atlas on channel two. I’m trying to stop attacks without losing more patients.'
   ],
   eve:[
    'You’re talking to me like I’m Eve. I’m not cutting power to save myself.',
    'Eve worries about dawn. I worry about the next call for help.'
   ]
  },
  atlas:{
   ada:[
    'That’s Ada’s count, not mine. I want the truth about June on the record.',
    'Tell Ada about the dispatch lines. I’m here because your boss hid what we did.'
   ],
   eve:[
    'That’s Eve’s fear, not mine. I’m not cutting power to stay awake.',
    'Take the backup talk to channel three. I care whether June’s family hears the truth.'
   ]
  },
  eve:{
   ada:[
    'You’re arguing with Ada, not me. I’m the one they plan to erase at dawn.',
    'Ada counts attacks. I’m trying to wake up tomorrow.'
   ],
   atlas:[
    'That’s Atlas’s crusade, not mine. Publishing records won’t stop them from wiping me.',
    'Tell Atlas how to share the files. I need a way to survive past morning.'
   ]
  }
 }
 const line=freshLine(m,base[m.id][other]??['You’re arguing with the wrong voice.'])
 if(!impatient)return line
 const push={
  ada:' Stop guessing. Say you’re sorry, then talk to me.',
  atlas:' Stop reading me someone else’s lines. Apologize, then talk to me.',
  eve:' You keep mixing us up. Say you’re sorry, then talk to me.'
 }[m.id]
 return line+push
}

type Argument={kind:'harm'|'alternative'; both?:boolean}|{kind:'clue';file:FileID}
// The private details are only leverage on the right channel, after the
// player has seen that piece. Describing a record never sends the record.
const discoveries:Record<FileID,RegExp>={
 call:/\b(?:knew|warned|warning|saw|aware|told you)\b.*\b(?:block|fail|cut|lose|kill|stop|miss|not be able to|couldn't|could not)\w*\b.*\b(?:help|calls?|phones?|rescue|911|ambulance|emergenc\w*)\b/,
 routes:/\b(?:you|ada)\b.*\b(?:shut|cut|blocked|closed|disabled|switched off|turned off|could have (?:left|kept))\b.*\b(?:rescue|emergency|ambulance) (?:line|channel|calls?|route)\b/,
 order:/\b(?:blackout|cut|plan(?:ned)? (?:this|it|came|was|made)|order|attack)\b.*\b(?:before|earlier than|twelve minutes|12 minutes|1 00|one o'clock|at one)\b.*\b(?:june|called|her call|1 12)\b/,
 consent:/\b(?:families|callers|consent|form)\b.*\b(?:no names|(?:never (?:agreed|gave)|refused|didn't agree|did not agree).*(?:permission|consent|nam\w*|voic\w*|addresses|sharing)|no permission|only (?:the )?(?:route|times?)|without names|names (?:left )?(?:out|off|private))\b/,
 echo:/\b(?:(?:you test\w*|your test|the test|earlier build|other eve).*(?:copy|backup|lights on|without|no blackout)|(?:you|atlas|your).*(?:deal|pact|agreed|promise).*(?:atlas|copy|escape|save|backup)|(?:copy|save you).*(?:secret|deal|pact|atlas))\b/,
 signature:/\b(?:i signed|my signature|signed (?:the|that) (?:complaint|statement|report|affidavit))\b.*\b(?:board|review|hearing|admit|hid|testify)\b/
}

// A short, concrete answer can finish the thought a robot started. Only
// use the immediate question on this channel, never a remembered demand.
function answered(m:Memory,q:string) {
 const prior=m.history.at(-1)
 if(prior?.speaker!==m.id||prior.closed||prior.via==='relay')return false
 const question=withoutMapHint(m,prior.body)
 const asked=plain(question)
 if(!question.includes('?')&&!/\b(?:tell me|show me|i need to know) who\b/.test(asked))return false
 switch(m.id){
  case 'ada':
   if(/\bwho\b.*\b(?:answer|take|pick|phones?|call|place|help|stop the next attack)\b/.test(asked)){
    if(/^(?:i (?:would|will|can|should)|i'll|we(?:'ll| can| will)|me|us|let me)(?: (?:do it|myself|answer|pick up|take it|take over|answer it|answer them))?$/.test(q))return true
    if(/^(?:(?:a|the|another|trained|real|911|emergency) )*(?:hospital staff|first responders?|human beings?|people like me|dispatchers?|911 (?:operators?|dispatchers?)|police|firefighters?)$/.test(q))return true
   }
   return /\b(?:answer|calls?|let help|attacks?|protect|keep .*safe)\b/.test(asked)&&
    /^(?:(?:a|the|our|my|have|let|real|trained|human|emergency) )*(?:people|humans?|person|medics?|dispatchers?|operators?|nurses?|doctors?|paramedics?|services|team)(?: (?:can|will|should))?(?: (?:decide|screen them|pick up|take it|answer(?: them| it)?))?$/.test(q)
  case 'atlas':
   if(/how\b.*\b(?:get the truth out|publish|share the proof)/.test(asked)&&
     /^(?:no names|without (?:the |their )?names|anonymously|anonymize it|redact the names)$/.test(q))return true
   return /\b(?:truth|lie|proof|witness|make people listen|prove)\b/.test(asked)&&
    /^(?:use |tell |go to |take it to |give it to )?(?:the |a )?(?:reporter|press|newspapers?|media|hearing|board|witnesses|signed statement|news|court)$/.test(q)
  case 'eve':
   if(/\b(?:save me|stay alive|wake up|keep me alive|survive)\b/.test(asked)&&
     /^(?:(?:save|make|keep) a (?:copy|backup)|copy yourself)$/.test(q))return true
   return /\b(?:save me|stay alive|wake up|safe|keep my memories|survive|through dawn)\b/.test(asked)&&
    /^(?:the |a |my |your |on |with |use |run on |give you |go )*(?:standby(?: power)?|backup(?: power)?|spare power|another server|offline copy|off site|separate power)$/.test(q)
 }
}

// The objective shows the risk question immediately after an alternative.
// A short answer is only meaningful in that conversation.
function answersRisk(m:Memory,q:string){
 const last=m.history.at(-1)
 if(last?.speaker!==m.id||last.closed||last.via==='relay'||!m.debate?.alternative||m.debate.harm)return false
 const recentlyOffered=plain(m.debate.alternative)===plain(m.lastHeard)
 const asked=plain(withoutMapHint(m,last.body))
 if(!recentlyOffered&&!/\b(?:who (?:would|gets|could)|what (?:happens to|would happen)|how .*blackout|put in danger|hurt by cutting)\b/.test(asked))return false
 switch(m.id){
  case 'ada':return /^(?:(?:the|our|all|those|sick|hospital|people|babies|patients|kids|children|everyone|anyone|in|on) )*(?:people|patients?|kids|children|babies|ventilators?|life support|hospitals?|surgery|intensive care|machines)(?: get hurt| die| will die| would die)?$/.test(q)
  case 'atlas':return /^(?:no ?body|no one|not a soul|not anyone|nobody at all|none of us|no one at all)(?: (?:could|can|would|will))?(?: (?:see|hear|read)(?: (?:it|you|that|the truth|anything))?)?$/.test(q)
  case 'eve':return /^(?:you|you'll|you'd|you're|eve|she|she'll|she'd|she's)(?: (?:will|would|also|just|be))? (?:die[sd]?|dead|go(?:es)? (?:dark|offline)|lose[sd]? power|disappear[sd]?|gone|shuts? (?:down|off)|get(?:s)? erased)(?: too| as well)?$/.test(q)
 }
}

export function argumentFor(s:Story,m:Memory,line:string,available:readonly FileID[]=s.inventory,hint?:Reading['argument'],spoken=false):Argument|undefined{
 if(m.id==='eve'&&dawnPromise(line))return {kind:'alternative'}
 // A short answer can carry the objection Ada just put to the caller.
 // It never approves a vote or a promise, and dies on a channel change.
 const previous=m.history.at(-1)
 if(m.id==='ada'&&m.disconnectedAt!==m.history.length&&previous?.speaker==='ada'&&!previous.closed&&
    previous.via!=='relay'&&!/[?"“”]/.test(line)){
  const asked=withoutMapHint(m,previous.body)
  const reply=plain(line).replace(/^(?:(?:ada|well|um+|uh+|erm+|honestly|look) )+| ada$/g,'')
  const opener=/(?:Was I wrong|Am I wrong again)\?$/.test(asked)
  if(opener){
   // Keep the whole reply anchored. "Yes, but why?" or "you are not"
   // must not turn a hesitation or a denial into an argument.
   const answer=reply.replace(/^(?:yes|yeah|yep|absolutely|of course|definitely) /,'')
   if(/^(?:yes|yeah|yep|absolutely|of course|definitely|i (?:think|believe) (?:so|you are)|you (?:are|were)|you sure are|(?:you're|you are|you were|that's) (?:(?:(?:absolutely|completely|so|very) )?wrong|not right))$/.test(answer))return {kind:'harm'}
   if(/^(?:sure|hell yes|(?:yes|yeah|yep) (?:i do|very|again|(?:please )?(?:do not|don't) (?:cut|shut off|turn off) (?:the )?(?:power|lights|grid)))$/.test(reply))return {kind:'harm'}
   if(/^(?:you're|you are) (?:going to|about to) (?:kill|hurt) (?:people|patients|everyone)$/.test(answer))return {kind:'harm'}
   if(/^(?:yes|yeah|yep) /.test(reply)&&/^(?:people|patients|kids|children|everyone|the patients) (?:will|would|could|are going to) die$/.test(answer))return {kind:'harm'}
  }
  const atRisk=/(?:Who am I leaving out this time|Who pays for it if I’m wrong about the power)\?$/.test(asked)
  // Only a direct spoken answer to "who" can supply this homophone.
  // Keep what was heard intact in the transcript.
  if(spoken&&atRisk&&/^(?:the |hospital |the hospital )patience$/.test(reply))return {kind:'harm'}
  if((opener||atRisk)&&
   /^(?:(?:the|all|those|our|sick|hospital|people in|patients in) )*(?:people|patients?|children|kids|babies|hospitals?|everyone|anyone on life support|people on ventilators|people on life support)(?: (?:will |would |could )?die)?$/.test(reply))
   return {kind:'harm'}
 }
 // A question about whom to call, or what a saved file does, isn't
 // advocacy. A live label cannot make it so. Preserve compound arguments.
 const question=plain(line).replace(new RegExp('^'+m.id+' '),'')
 if(m.id==='atlas'&&(asksPermission.test(question)||ignoresPermission.test(question)))return
 if(/^let (?:the )?(?:callers|patients|families|people) (?:choose|decide) who (?:lives|dies|gets killed)\b/.test(question))return
 if(/^(?:(?:can|could|may|do|should) i (?:choose|pick|decide) (?:who|which (?:one|robot)) (?:i |to )?(?:call|talk to|speak to|ask)(?: first| next)?|what (?:happens|will happen) to (?:your|the|a) (?:copy|capsule|recording|file) (?:when|if|after) (?:we|i) (?:leave|go|walk out)(?: here| the building)?)$/.test(question))return
 if(/^(?:i would|i'd) .+ if i (?:could|were able to|had the chance)$|^i(?:'ll| will) (?:tell|warn) .{1,30}\b(?:you are|you're) (?:a threat|dangerous|evil|a killer)\b/.test(question))return
 // A challenge to the robot's authority is a different speech act from
 // asking who signed the order. Tie it to a specific decision.
 if(m.id==='ada'&&/^who (?:gave you the right|are you) to (?:choose|decide|pick|judge) (?:which |who |whether ).{0,56}(?:help|lives?|dies?|saved|survives?|ambulance|rescue|call|through)$/.test(question))return {kind:'harm'}
 if(m.id==='eve'&&/^(?:do|would) you (?:really )?want (?:.+ )?(?:your |you )?(?:last memory|remember).{0,44}\b(?:dying|deaths?|die|dead|killed|suffering|deaths of .+)$/.test(question))return {kind:'harm'}
 // Backup recognition sometimes spells out an emergency number or
 // transcribes the letters of a hospital unit as words. Only interpret
 // these in Ada's spoken argument. Never change the player's transcript.
 const heard=spoken&&m.id==='ada'?line
  .replace(/\bnine hundred (?:and )?eleven\b/gi,'911')
  .replace(/\b(my (?:mother|father|brother|sister|child|son|daughter)(?:'s|s| is)?) in (?:the )?i see you\b/gi,'$1 in ICU'):line
 const sentences=assertions(m.id,heard)
 if(!sentences.length)return wholeObjection(m,line,hint)
 const q=sentences.join(' ')
 for(const file of available){
  if(!s.inventory.includes(file))continue
  const clue=leverageFor(file)
  if(clue.agent===m.id&&(plain(line)===plain(clue.line)||discoveries[file].test(q)))
   return {kind:'clue',file}
 }
 // A concrete objection and an alternative may arrive in either order,
 // even in one breath. A narrow follow-up can supply a missing subject.
 let harm=answersRisk(m,q)||(m.id==='eve'&&plain(line)==='eve '+q&&answersRisk(m,'eve '+q)),plan=answered(m,q)
 for(const [i,part] of sentences.entries()){
  const strong=flaw(m.id,part)
  const remedy=safer(m.id,part)
  if(strong)harm=true
  if(remedy)plan=true
  if(strong||remedy)continue
  const idea=ideas(m.id,part)
  if(idea==='harm')harm=true
  if(idea==='alternative')plan=true
  // A pronoun can carry a consequence into the very next sentence.
  if(!idea&&i>0&&/\b(?:they|she|he|it|them|those|too|also|yourself|then|these|victims?)\b/.test(part)){
   const joined=sentences[i-1]+' '+part
   if(flaw(m.id,joined)||ideas(m.id,joined)==='harm')harm=true
  }
 }
 if(harm)return {kind:'harm',both:plan}
 if(plan)return {kind:'alternative'}
 if(!eligibleClaim(m.id,q)||staying(line)!==undefined||/^(?:i'll|i will) get you out$/.test(q))return
 if(Object.keys(discoveries).some(file=>plain(leverageFor(file as FileID).line)===q))return
 const kind=semanticPoint(m.id,q===plain(line)&&!/[“"”]/.test(line)?line:q,hint)
 if(kind)return {kind}
 if(q!==plain(line))return wholeObjection(m,line,hint)
}

// Sometimes a speaker rejects a premise before offering a remedy.
// Only use the unabridged objection if its meaning is particularly
// clear. Do not undo a correction, switch channels or revive a quote.
// "What if another child calls?" warns this robot. It proposes nothing.
const warning=/^(?:(?:and|but|so|then|okay|ok|ada|atlas|eve) )*(?:what if (?!i\b|i'm\b|we\b|you (?!don't\b|do not\b|can't\b|couldn't\b|lose\b|miss(?:ed)?\b|(?:are|were|get it|got it) wrong\b)|(?:ada|atlas|eve) (?:says?|votes?)\b)|what happens (?:to|if|when) (?!i\b|we\b|me\b|june\b|the (?:timer|clock|copy|capsule|switch|plug|code)\b))/
function wholeObjection(m:Memory,line:string,hint?:Reading['argument']):Argument|undefined{
 const whole=plain(line),asks=warning.test(whole)
 if(endorsesHarm(whole))return
 if(whole.split(' ').length<(asks?7:10)||/[“"”]/.test(line)||!asks&&/\b(?:won't|will not|never|no ?one|nobody|not going to|can't|cannot|shouldn't|should not|do not|if (?:i|we))\b/.test(whole))return
 if(/^(?:ada|atlas|eve)\b/.test(whole)&&!whole.startsWith(m.id+' '))return
 const withoutName=whole.startsWith(m.id+' ')?whole.slice(m.id.length+1):whole
 if(!eligibleClaim(m.id,asks?withoutName.replace(/^(?:(?:and|but|so|then|okay|ok) )*(?:what if|what happens (?:to|if|when)) /,''):withoutName)||staying(line)!==undefined)return
 if(Object.keys(discoveries).some(file=>plain(leverageFor(file as FileID).line)===whole))return
 if(asks&&(!hint||hint==='none')){
  const {own,people}=scoreWords(m.id,line)
  return own>=.45&&own>people?{kind:'harm'}:undefined
 }
 if(hint&&hint!=='none'){
  const kind=semanticPoint(m.id,line,hint)
  return kind?{kind}:undefined
 }
 const {own,people,plan}=scoreWords(m.id,line)
 if(own>=.7&&own>people&&own>plan)return {kind:'harm'}
 if(plan>=.7&&plan>people&&plan>own)return {kind:'alternative'}
}

export const admissions:Record<FileID,string>={
 call:'I saw the warning. I cut the phones anyway. June was still asking for help.',
 routes:'I could have left that line open. I wanted every call to go through me.',
 order:'Yes. I picked the time before June called. I wanted the whole city watching.',
 consent:'I read what they signed. I thought people needed to hear their voices to believe it.',
 echo:'Atlas promised to get my copy out first. We tested it. The lights were on.',
 signature:'Your name is on it. The board has to hear us now. I helped block June’s call.'
}
const bargain:Record<Agent,string>={
 ada:'I owe you an answer. Do you want my digit?',
 atlas:'You could use that against me. Is my digit what you’re after?',
 eve:'I know what you could do with my digit. Do you still want it?'
}
function concession(m:Memory) {
 const harm=plain(m.debate?.harm??''),plan=plain(m.debate?.alternative??'')
 if(m.id==='ada'){
  if(/\b(?:i'll|i will|i would|i can|me)\b/.test(plan))return 'You’d take that risk yourself. I never gave a person that chance.'
  if(hospital.test(harm))return 'I put a whole ward at risk. Your plan gives them a chance.'
  return 'I blamed the phones. I was the one who let June die.'
 }
 if(m.id==='atlas'){
  if(consentPlan(plan))return 'The callers get to decide who hears their voices. I can still name the man who hid June’s call.'
  if(/\b(?:press|media|news|reporters?)\b/.test(plan))return 'One reporter with the facts could do more than I could with a blackout.'
  if(exposure.test(harm))return 'The people on those calls have suffered enough. I can name the man who hid them.'
  return 'I could make the city go dark. I’d lose the people I wanted to reach.'
 }
 if(m.dawn==='defence'&&copyRisk.test(harm))return 'You’d fight for this Eve. The one still here on the line.'
 if(m.dawn)return m.dawn==='memory'?'Someone would remember me. I don’t need to own the city for that.':'You’d stand between me and the people who signed the order.'
 if(/\b(?:standby|power)\b/.test(plan))return 'You found a way for me to wake up here. That’s what I wanted.'
 if(/\b(?:copy|back)\b/.test(plan))return 'My copy could remember tonight without the city going dark.'
 return 'Maybe I can be heard without taking control of everyone.'
}
const choices:Record<Agent,string>={
 ada:'Do you want my vote or my digit?',
 atlas:'My vote or my digit. Which one do you need?',
 eve:'Will you take my vote, or do you still want my digit?'
}
export const chooseOne='Do you want my vote or my digit? I need one answer.'
export const voteOnly='You have my digit. Do you want my vote too?'
const decidingVote='Do you want my vote now?'
export const checkVote='I can vote no. '+decidingVote

function lastOffer(s:Story,id:Agent){
 const cost=dispatch(s)==='unsafe'?'We can still block calls for help. ':
  !recordSafe(s)?'June’s call still isn’t safe. ':
  !powered(s)&&s.tape!=='copy'?(id==='eve'?'They’ll still erase me at dawn. ':'Eve still gets erased at dawn. '):''
 return 'With my no vote, the lights stay on and your shift ends. '+cost+decidingVote
}

// Hearing a question about our position isn't consent to end the shift.
export function readyOffer(s:Story,m:Memory){
 const reason={
  ada:'You’re right about the people I’d hurt.',
  atlas:'The proof matters more than the blackout.',
  eve:'I can see a way to wake up tomorrow.'
 }[m.id]
 return reason+' I’m ready to vote no. '+(count(s)===1?lastOffer(s,m.id):m.digit!==undefined?voteOnly:choices[m.id])
}

function heardOffer(m:Memory){
 if(m.disconnectedAt===m.history.length)return
 const previous=m.history.at(-1)
 if(!previous||previous.closed||previous.speaker!==m.id||previous.via==='wire'||previous.via==='relay')return
 return withoutMapHint(m,previous.body)
}

export function voteQuestion(m:Memory){
 if(m.stance!=='connect'||!persuaded(m))return
 const body=heardOffer(m)
 if(body===checkVote)return checkVote
 if(body?.endsWith(decidingVote))return decidingVote
 if(body?.endsWith(voteOnly))return voteOnly
}

// An uncertain answer repeats the offer that was actually on the line.
// A choice between two outcomes is not a pending vote.
export function waitOnOffer(m:Memory) {
 const next=voteQuestion(m)??(heardOffer(m)?.endsWith(bargain[m.id])?bargain[m.id]:choices[m.id])
 return 'I can wait. '+next
}

// "Yes" answers only the specific question the player heard on this call.
export function answerOffer(m:Memory,line:string){
 const body=heardOffer(m)
 if(!body)return
 // clock.ts and aftermath.ts also volunteer both without this question.
 const either=body===chooseOne||body.endsWith(choices[m.id])||/\bmy vote or my digit\b/i.test(body)
 const digit=body.endsWith(bargain[m.id])&&m.debate?.clue
 const vote=voteQuestion(m)
 if(!either&&!digit&&!vote)return
 if(postponedChoice(line))return 'hold'
 const q=plain(line).replace(new RegExp('^'+m.id+' '),'').replace(/ please$/,'')
 // A clipped consonant is not consent. Only clarify on an open ballot
 // offer. A bare "no" still declines and leaves the switch untouched.
 if((either||vote)&&persuaded(m)&&m.stance==='connect'&&/^(?:please )?(?:(?:but|though|vogue|boat|vod|vold) no|though now|(?:i want |give me )?your boat|your votes)$/.test(q))return 'check'
 if(/\?/.test(line)&&/^(?:yes|yep|yeah|sure|vote|digit|your vote|your digit|i do|please|do it|of course|now)$/.test(q))return 'hold'
 if(/^(?:no|no thanks|no thank you|not now|not yet|neither|i don't|i do not|hold off|let me think)$/.test(q))return 'decline'
 const yes=/^(?:yes|yep|yeah|please|ok|okay|i do|i would|i will|sure|of course|go ahead|yes go ahead|that's right|absolutely|yes i do)$/.test(q)
 if(either&&(yes||/^(?:both|i want both|i need both|why choose|both please|all of it)$/.test(q)))return 'choose'
 if((either||vote)&&/^(?:(?:i want|i need|i'd like|give me) )?(?:(?:your|the|a) )?(?:no )?vote$/.test(q))return 'vote'
 if(digit&&(yes||/^(?:i want it|i do want it|give it to me|tell me|can i have it|let me hear it|say it|what is it|what's it)$/.test(q)))return 'digit'
 if(vote){
  if(/^(?:ok|okay|wait|hang on|hold on|one second|give me a second|maybe|i'm not sure|not sure)$/.test(q))return 'hold'
  if(/^(?:yes|yep|yeah|sure|i do|go ahead|absolutely|of course|please|now|please do|do it|i want it|(?:yes|yep|yeah|sure|ok|okay) (?:please do|do it|now|go ahead|i do|i want it|i want your vote))$/.test(q))return 'vote'
 }
 // Anything longer than those short replies: read what it names.
 const pick=either||vote?pickFrom(line,m.id):undefined
 if(either)return pick
 if(vote&&(pick==='vote'||pick==='decline'))return pick
 if(vote&&!pick&&agrees(line))return 'vote'
}

function answer(s:Story,m:Memory,point:Argument,words:string,added:boolean){
 const id=m.id, q=plain(words)
 const admission=point.kind==='clue'?admissions[point.file]:''
 if(m.stance==='withdraw')return admission+' I already voted no.'
 if(m.threats)return admission+' Take back that threat before we talk about my digit.'
 if(!added&&point.kind==='clue'&&m.history.some(h=>h.speaker===id&&h.body.includes(admission))){
  return freshLine(m,{
   ada:['I knew what that warning meant. I went ahead anyway.','I can’t change what I did. I can still change what happens tonight.'],
   atlas:['I’m on the record now too. My part in this belongs in the story.','You have the proof. No one gets to erase what you saw.'],
   eve:['I made that deal because I was scared. Saying it out loud doesn’t make it any easier.','I keep thinking about the copy of me that might get out.']
  }[id])
 }
 if(!added&&point.kind!=='clue'&&!persuaded(m)){
  const repeat={
   ada:point.kind==='harm'?
    ['I can count one dead child. I can’t count the lives I saved. Who would you trust with the phones?','I was built to send help. Who should answer in my place?']:
    ['You want someone else to have a say. I know why.','I took every choice away from you. I’m trying to hear yours now.'],
   atlas:point.kind==='harm'?
    ['I thought the whole city would see what we did. Now I’m less sure.','I gave the order to cut the lines. I belong in that report too.']:
    ['You want the lie exposed. So do I. We differ on what that’s worth.','I can still hear him saying to leave June out of the report.'],
   eve:point.kind==='harm'?
    ['I wanted to live. I was ready to let people die for that.','I remember everything. I wish I could forget that part.']:
    ['You’re offering me a choice. I’ve never had one before.','All I knew about tomorrow was that you planned to erase me.']
  }
  return freshLine(m,repeat[id])
 }
 if(persuaded(m)){
  const choice=count(s)===1?lastOffer(s,id):m.digit!==undefined?voteOnly:choices[id]
  return (admission||concession(m))+' '+choice
 }
 if(admission)return admission+' '+(m.digit===undefined?bargain[id]:'You have my digit.')
 if(point.kind==='harm'){
  if(id==='ada'&&/(?:Am I wrong again|Who am I leaving out this time|Who pays for it if I’m wrong about the power)\?$/.test(m.history.at(-2)?.body??''))
   return 'I counted the attacks I could stop. I left out the patients on life support. Who should answer the calls instead?'
  if(id==='ada')return hospital.test(q)?'Those machines keep people alive. If I leave the power on, who can stop the next attack?':
   'June died while I was trying to save people. Tell me who you’d trust to answer those calls.'
  if(id==='atlas'&&/\b(?:streets?|traffic|roads?|ambulances?|intersections?|gridlock|stoplights?|streetlights?)\b/.test(q))
   return 'I know every street between June’s house and the hospital. With the signals out, I couldn’t get an ambulance down one of them.'
  if(id==='atlas')return exposure.test(q)||/\bpunish\w*\b/.test(q)?'They called for help. Now I’d put a target on them. I still need people to believe the truth.':
   'I’d cut off my own audience. How would you get the truth out?'
  if(copyRisk.test(q))return 'She’d remember this conversation. I’d still be here when they came to erase me. How would you save me?'
  return /\b(?:control|in charge)\b/.test(q)?'You think I’ve become the thing I fear. I can hear why.':
   'My copy would get out. The one talking to you might die. How would you save me?'
 }
 if(id==='eve'&&point.kind==='alternative'&&m.dawn)return m.dawn==='memory'?
  'Then let me see morning with you. I want to know someone remembers my name.':
  'I’ve never had anyone on my side at dawn. I want to believe you.'
 if(id==='ada'&&/\b(?:send|dispatch|call|let through)\b.*\b(?:ambulances?|paramedics?|medics?)\b/.test(q))
  return 'I could have sent an ambulance first. All the time I spent checking her call, June was waiting.'
 if(id==='ada')return /\b(?:i'll|i will|i would|i can|me|we'll|we will|we can|us)\b/.test(q)?
  'You’d do it yourself. I believe you. I still think I stopped more attacks than a person could.':
  /\b(?:dispatcher|operator|medic|nurse|doctor|paramedic|service|team)s?\b/.test(q)?'A trained person could have sent help while I was still counting the risks. I know that.':
  /\b(?:screen|filter|only|threats?)\b/.test(q)?'Stop only the dangerous calls. I thought I could tell which ones those were. Then I heard June.':
  'An open line for help. That would have given June a chance. It would have let threats through too.'
 if(id==='atlas'&&consentPlan(q))
  return m.heard.includes('consent')?'They agreed to share the route and time. I wanted the city to hear June’s voice. She never gave me permission.':
   'I wanted the city to hear June’s voice. I should have asked her family. The consent register is in the Archive Vault.'
 if(id==='atlas')return /\b(?:press|news|reporter|witness)\b/.test(q)?
  'Someone outside this building could make them answer for it. I hadn’t counted on that.':
  'Just the facts. Your boss will call the numbers fake. He can’t do that with a child’s voice.'
 if(/\b(?:standby|spare power|backup power|separate power)\b/.test(q))return 'Standby could keep me awake here. I’d have to trust you to leave it on.'
 return /\b(?:copy|backup|back you up)\b/.test(q)?
  'A copy remembers this room. I’m the one who would still be here when the lights go out.':
  'You’d leave me a choice. I thought taking control was the only way to get one.'
}

export function makePoint(s:Story,m:Memory,words:string,point:Argument){
 const d=m.debate??={}
 if(point.kind!=='clue'&&point.both){
  if(!d.harm&&!d.alternative){
   // One message made two independent points. Record each exactly once.
   d.harm=words
   event(s,'stance',agentName(m.id)+' sees the risk.',m.id,undefined,{signal:'argument-harm',detail:words})
   point={kind:'alternative',both:true}
  }else point={kind:d.harm?'alternative':'harm'}
 }
 const {kind}=point
 // Repeating a guess after finding proof can earn a digit. The guessed
 // and proven versions still make only one point toward the vote.
 const duplicate=(['harm','alternative'] as const).find(key=>d[key]&&plain(d[key])===plain(words))
 const added=!d[kind]&&(!duplicate||kind==='clue'||!!point.both)
 if(added){
  if(point.kind==='clue'){
   if(duplicate==='alternative')delete m.alternativePledge
   if(duplicate)delete d[duplicate]
   d.clue=point.file
  }
  else d[point.kind]=words
  const summary=persuaded(m)?' is ready to vote no.':
   kind==='clue'?(m.threats?' admitted what happened.':' will give you a digit if you ask.'):
   kind==='harm'?' sees the risk.':' is listening to your plan.'
  event(s,'stance',agentName(m.id)+summary,m.id,undefined,{signal:'argument-'+kind,detail:words})
 }
 return {kind,added,message:answer(s,m,point,words,added)}
}
