import {normalizeCaseNumber} from './case-number.ts'
import {everyday,rephrase} from './listening.ts'
import {agentName,agents,isAgent,people,type Agent} from '../site.ts'
import {proposal} from './bargain.ts'
import {asksAboutOrder,director} from './order.ts'
import {caseCustody} from './aftermath.ts'
import {asksPermission,ignoresPermission} from './disclosure.ts'
import {stopOptions,switchStatus} from './blackout.ts'
import {debatePrompt} from './reservations.ts'
import {dispatch,displayTime,teamOnline,independentRecord,freshLine,motive,motives,possible,powered,recordSafe,remaining,signed,withdrawn,entrusted,presentAim} from './core.ts'
import {persuaded} from './debate.ts'
import {accepts,currentVote} from './judgment.ts'
import {canShareDigit,hasAllDigits} from './shutdown.ts'
import {asksHowLong} from './repairs.ts'
import {anonymousMask,callTranscript} from './evidence.ts'
import {companyQuestion,introduction,promisedCompany} from './memory.ts'
import type {Memory,Reading,Story} from './protocol.ts'

// Only match complete questions. A quote, a second instruction or a condition
// can carry a different meaning. Never look in another agent’s conversation.
const matches=(line:string,...forms:RegExp[])=>forms.some(form=>form.test(line))
const voice=(id:Agent,ada:string,atlas:string,eve:string)=>id==='ada'?ada:id==='atlas'?atlas:eve
const self=(id:Agent)=>id==='eve'?'me':'Eve'

function question(words:string,id:Agent){
 const q=normalizeCaseNumber(words).toLowerCase().replace(/[’‘]/g,"'").replace(/[?!.…]+$/,'').trim()
 // A name after a comma can be a vocative. Without the comma it can
 // be the subject of “Can you hear Atlas?” or “What happens to Eve?”
 const addressed=q.endsWith(', '+id)?q.slice(0,-id.length-2):q
 const text=addressed.replace(/[,?!.\s…]+/g,' ').trim().replace(/^(?:(?:hey|hello|hi|please|so|okay|ok) )+/,'')
 const line=text.startsWith(id+' ')?text.slice(id.length+1):text
 return line.replace(/^(?:(?:can|could|would) you )?(?:please )?tell me (?:about )?/,'')
  .replace(/\b(what|who|how|there)'s\b/g,'$1 is').replace(/\b(you|we|they)'re\b/g,'$1 are')
  .replace(/\byou (?:guys|folks)\b/g,'you').replace(/^why (i|we) (would|should|can) /,'why $2 $1 ')
  .replace(/^what (?:happens|would happen|will happen) if /,'what if ')
  .replace(/^if (.+) what (?:happens|will happen|would happen)$/,'what if $1')
  .replace(/\bcan't\b/g,'cannot').replace(/\b(?:really|actually|exactly) /g,'')
  .replace(/\bif (i|we|you) (?:just|simply) /g,'if $1 ')
  .replace(/^(?:i am|i'm) (?:just )?trying to understand (?:the )?(?:risks|stakes|consequences) (?=what )/,'')
  .replace(/(?: (?:please|exactly|really|right now))+$/,'')
}

// The local and live radios use the same questions and facts.
function blockedCall(q:string){
 if(matches(q,
  /^what (?:happened to|was wrong with) (?:june's|her) leg$/,
  /^why (?:couldn't (?:june|she)|(?:june|she) could not|could (?:june|she) not) move her leg$/,
  /^(?:was june upstairs|where was june(?: when she called)?|did june (?:hurt|break) her leg)$/))return 'upstairs'
 if(matches(q,
  /^what did june (?:need|ask for|ask you for|want you to send)(?: on the call)?$/,
  /^did (?:june|she) (?:ask (?:you to send|for)|need|call for) an ambulance$/))return 'ambulance'
 if(matches(q,
  /^how (?:close|far(?: away)?) was the (?:nearest )?ambulance(?: from june)?$/,
  /^was the ambulance (?:only )?two blocks away$/))return 'distance'
 if(matches(q,
  /^how (?:did|could) (?:you|eve) (?:hear|record|save) (?:june|her|(?:the|june's|her) call) if (?:it|(?:her|june's|the) call) failed$/,
  /^how (?:did|could) (?:you|eve) record a (?:failed call|call that failed)$/,
  /^how could (?:she|june) talk if (?:her|the) call failed$/))return 'failed'
 if(matches(q,
  /^why did (?:you|the robots) (?:stop|block|cut off) (?:her|june's|the) call(?: for help)?$/,
  /^why (?:was|did) (?:her|june's|the) call (?:get )?blocked$/))return 'why'
 if(matches(q,
  /^who (?:saved|recorded|blocked|cut off) (?:her|june's|the) call$/,
  /^was (?:her|june's|the) call (?:recorded|saved|blocked)$/,
  /^did (?:you|the robots) (?:save|record|block) (?:her|june's|the) call$/,
  /^how (?:do|did|can|could) (?:you|we) (?:have|hear|save|record) (?:her|june's|the) call(?: if (?:you|we) blocked it)?$/))return 'record'
 if(matches(q,
  /^did (?:anyone|anybody|a person|a human|the ambulance|the crew|dispatch) (?:hear|get|take|answer) (?:her|june|(?:her|june's|the) call)$/,
  /^who (?:heard|got|took|answered) (?:her|june|(?:her|june's|the) call)$/,
  /^did (?:her|june's|the) call (?:get through|reach (?:dispatch|a human|anyone))$/))return 'heard'
}
function motiveQuestion(q:string){
 if(matches(q,
  /^(?:why (?:did you go|have you gone|are you) rogue|what made you go rogue|are you rogue)$/,
  /^why (?:did you (?:turn on|betray|attack)|do you (?:hate|fear|fight)|are you (?:attacking|fighting|against)) (?:people|humans|us|humanity)$/,
  /^why (?:are (?:people|humans|we)|do you (?:think|believe) (?:people|humans|we) are) (?:so )?(?:dangerous|bad|the enemy|a threat)$/,
  /^(?:why (?:are you|do you think you are) (?:the enemy|in charge)|why should you (?:decide|be in charge)|do you trust (?:us|humans|people))$/))return 'reason'
 if(matches(q,
  /^(?:what (?:is|are) your (?:real |true )?(?:goals?|motives?|aims?|reasons?)|what are you after|what do you hope to (?:gain|achieve))(?: now)?$/,
  /^(?:i (?:want|need) to|i(?:'m| am) (?:just )?trying to|help me) understand you(?: better)?$/,
  /^what (?:are you (?:trying to do|fighting for)|do you want(?: most)?)(?: now)?$/))return 'goal'
 if(matches(q,
  /^do you (?:think (?:this is right|you are (?:right|doing good)|what you did was right)|regret (?:it|this|what you did(?: to june)?)|want us dead)$/,
  /^would you make (?:that|the) (?:same )?(?:decision|choice) again$/,
  /^(?:(?:why )?would you do (?:it|that|this) again|what if (?:more )?people die|why are you trying to kill us|was (?:it|june's death) worth it|are you (?:the bad guys?|evil))$/))return 'cost'
}
export function asksMotive(line:string,id:Agent){
 const q=question(line,id)
 return !!motiveQuestion(q)||/^why are you doing (?:this|it)(?: to us)?$/.test(q)
}

// The caller's own history determines who they can name and whether a
// recording arrived. Keep a personal question about that memory open.
export function asksCallFact(line:string,id:Agent){
 const q=question(line,id)
 if(blockedCall(q)||matches(q,
  /^(?:why did june stay|why june stayed|why was june still|what kept june) on(?: the (?:line|phone|call))?$/,
  /^why (?:didn't june hang up|did june not hang up|june didn't hang up|did june (?:keep waiting|wait so long)|was june left waiting)$/,
  /^what happened to june$/))return true
 const ask=/^(.+?) (?:the )?(?:call |case )?041(?: recording)?$/.exec(q)?.[1]
 return !!ask&&matches(ask,
  /^what (?:is|was|happened (?:in|on|to|during))$/,
  /^who (?:cut|erased|deleted|buried|hid|removed|covered up)$/,
  /^(?:have|did|do|can) you (?:already |ever |still )?(?:read|see|seen|hear|heard|listen to|listened to|get|got|receive|received|have)$/,
  /^(?:did i (?:send|show|share|play)|have i (?:sent|shown|shared|played))(?: you)?$/)
}

function voteCount(s:Story,id:Agent){
 const away=withdrawn(s)
 if(!away.length)return voice(id,
  'All three of us voted to cut power. You need two no votes to stop us.',
  'Three yes votes to cut power. Two no votes will stop us.',
  'We all said yes to cutting power. Two of us must vote no to stop it.')
 const off=away[0]===id?'I voted no.':agentName(away[0])+' voted no.'
 const others=agents.filter(a=>a!==away[0]&&a!==id).map(agentName)
 const pair=others.length===2?others.join(' and '):others[0]+' and I'
 return off+' One more no vote keeps the power on. '+pair+' still say yes.'
}

function ballotFact(q:string){
 if(matches(q,
  /^how many (?:more )?(?:(?:(?:yes|no) )?votes?|withdrawals?|agents?|of you)(?: (?:do (?:i|we) (?:still )?(?:need|have)|(?:are )?(?:there|left|needed)|have (?:withdrawn|changed|voted (?:yes|no))|must withdraw))?(?: to (?:stop|cancel) (?:it|you|this|the (?:uplink|link|upload|broadcast|blackout)))?$/,
  /^how many (?:more )?(?:people|agents|of you) do (?:i|we) (?:still )?(?:need|have) to (?:persuade|convince|talk to)$/,
  /^how many (?:of you |agents )?(?:still )?(?:have|need) to (?:withdraw|stand down|vote no|agree|change (?:their|your) minds?)$/,
  /^(?:would|will|does|is) (?:a single (?:vote|withdrawal)|a majority|(?:one|two|three)(?: of you| withdrawals?| votes?)?) (?:be enough|enough|do it|suffice|work)$/,
  /^do (?:i|we) (?:need|require) (?:every (?:vote|agent)|everyone|all three(?: votes| agents)?)$/,
  /^(?:who|which (?:robots|agents|of you)) (?:has |have |is |are )?(?:already |still )?(?:voted|vote|voting)(?: yes| no)?$/,
  /^who (?:has |is |already )?(?:withdrawn|stood down|withdrew|(?:can|needs to) withdraw|has to change their mind|(?:still )?(?:in favou?r|(?:for|voting for) the (?:up)?link))$/,
  /^who(?:m)? (?:else )?do (?:i|we) (?:still )?(?:(?:need|have) to )?(?:convince|persuade|talk to|ask)(?: next)?$/,
  /^what (?:is|are) (?:the )?(?:current )?(?:votes?|tally|vote count)$/,
  /^do (?:i|we) (?:have enough votes|need (?:to convince )?(?:all three|any two|two|everyone)(?: of you)?)$/,
  /^(?:how (?:does voting|do (?:the )?votes) work|(?:can you )?explain (?:the )?(?:voting system|vote|voting))$/,
  /^(?:do (?:i|we|you) (?:need|require)|does (?:it|this) (?:take|require|need)) (?:a (?:unanimous|majority) (?:vote|decision)|unanimity|a majority|(?:two|2)(?: or (?:three|3))? (?:of you|votes|withdrawals))$/,
  /^(?:(?:do|must) (?:you all|all (?:three )?of you|all three (?:agents|systems)) (?:have to |need to )?(?:agree|withdraw)(?: on (?:this|it))?|does (?:the )?(?:vote|decision|it) (?:have|need) to be unanimous)$/,
  /^(?:which (?:votes matter|of you (?:has|have) (?:already )?voted(?: already)?)|will you still connect)$/,
  /^(?:is (?:one (?:no )?vote|one withdrawal|a single (?:no )?vote) enough|whose votes? (?:do i need|counts?)|does everyone have to withdraw|do you all have to agree|can one of you stop the (?:up)?link)$/))
  return 'count'
 if(matches(q,
  /^(?:(?:are you (?:still )?voting|did you vote|is your vote|have you voted) (?:yes or no|no or yes)|i (?:want|need) to know (?:whether|if) you (?:voted|have voted))$/,
  /^are you (?:still )?(?:voting (?:yes|no|for the (?:up)?link|to connect)|for the link|withdrawing(?: your vote)?|ready to vote no)$/,
  /^(?:did you (?:withdraw|vote)|have you (?:withdrawn|voted))(?: (?:yes|no|your vote))?(?: already| yet)?$/,
  /^(?:(?:how|what) (?:did you vote|are you voting)|what is your (?:current )?vote|(?:did you change|have you changed) your (?:mind|vote)|is your vote (?:still )?(?:yes|no))(?: now| yet)?$/))
  return 'self'
 if(/^what if you voted? no(?: now| (?:on|to) (?:cutting )?(?:the )?(?:blackout|power cut|power|grid))?$/.test(q))return 'consequence'
 const named=/^(?:did|has|is|how did|what did) (ada|atlas|eve) (?:voted?|(?:voted?|voting) (?:yes|no)|withdraw|withdrawn|still voting to connect|changed? (?:his|her|their) mind)(?: yet)?$/.exec(q)
 if(named&&isAgent(named[1]))return named[1]
}

export function asksBallotFact(line:string,id:Agent){
 return !!ballotFact(question(line,id))
}

function ballot(s:Story,m:Memory,q:string,guidance?:string){
 const id=m.id
 const fact=ballotFact(q)
 if(fact==='count')return voteCount(s,id)
 if(fact==='self'||fact===id)return currentVote(s,m)
 if(fact==='consequence'){
  if(m.stance==='withdraw')return currentVote(s,m)
  return withdrawn(s).length?'My no vote would be the second. It would stop the blackout right away.':
   'My no vote would be the first. You’d need one more no vote to keep the lights on.'
 }
 if(isAgent(fact)){
  const other=fact
  const vote=s.people[other].stance==='withdraw'?' voted no. You need one more no vote.':
   ' still votes yes to cutting power. Call and ask why.'
  return agentName(other)+vote
 }
 if(/^(?:can|could) (?:i|we) (?:stop|prevent|cancel) the (?:launch|rollout) with (?:two|three|2|3) (?:votes|withdrawals)$/.test(q))
  return 'Two no votes keep the power on. That won’t fix the phones. '+routeNow(s)
 if(matches(q,/^do i (?:have|get) a vote$/,/^(?:is my vote enough|am i allowed to vote)$/,
  /^(?:can|how (?:do|can)) i (?:vote|(?:cast|change|withdraw|take back) my vote)$/))
  return 'You don’t get a vote. Only we do. It takes two no votes to stop us.'
 if(/^what if (?:only )?(?:one (?:of you|robot|agent)|an agent) votes? no$/.test(q))
  return 'One no vote won’t stop us. Two no votes keep the power on.'
 if(/^what if (?:only )?two (?:of you|robots|agents) vote no$/.test(q))
  return 'The power stays on. Two no votes stop us right away.'
 if(matches(q,
  /^(?:can|will|would|could) (?:you|they|any of you|the others) (?:ever |still )?(?:change (?:your|their) (?:minds?|votes?)|reverse (?:your|their) (?:decision|vote)|vote again|reconsider)(?: later| again| after (?:you |they )?withdraw(?:ing)?| before zero)?$/,
  /^(?:is|are) (?:a |the |your )?(?:withdrawals?|votes?|decisions?) (?:final|permanent|reversible|binding)$/,
  /^(?:what if you change your mind|can (?:you|they) take (?:it|a withdrawal|a vote|your vote) back|can (?:you|they) take back (?:a withdrawal|a vote))$/,
  /^(?:if|once|after) you withdraw(?: your vote)? can you (?:still )?(?:change your mind|put it back|take it back|reverse it)$/,
  /^what if (?:only )?(?:(?:one|two) (?:of you|agents)|an agent) (?:withdraws?|changes? (?:their|your) minds?)$/,
  /^(?:can you go back on your word|are you allowed to withdraw)$/,
  /^what happens after the (?:first|second) withdrawal$/)){
  const last='Two no votes stop us right away.'
  if(m.stance==='withdraw'){
   if(m.reason==='fear')return 'I voted no out of fear. Close the cover and I might change my vote. '+last
   if(m.reason==='standby')return 'Take my standby power away and I may vote yes again. '+last
   if(m.reason==='safe'&&dispatch(s)==='manual'&&!s.stay)return 'Cut power to Dispatch and I might vote yes again. '+last
  }
  return voice(id,'I might vote yes again if callers are in danger. ',
   'If you break a deal, a no vote can turn back to yes. ',
   'The first robot to say no can still change its mind. ')+last
 }
 if(matches(q,/^what does (?:it mean to (?:withdraw|revoke) (?:your |a )?(?:vote|authorization)|(?:a withdrawal|voting no|withdrawing) mean)$/,
  /^what (?:happens|would happen) after you (?:withdraw|vote no|stand down)$/))
  return 'To withdraw means to vote no. Two no votes keep the power on.'
 if(matches(q,/^(?:will|would|do) (?:i|we) lose eve if (?:you|they) (?:withdraw|vote no|stand down)$/,
  /^(?:will|would|does) eve (?:die|survive|be erased) if (?:you|they) (?:withdraw|vote no|stand down)$/)){
  const last=m.stance==='withdraw'?'I voted no. ':withdrawn(s).length?'My vote would end this. ':'A vote can’t save Eve. '
  if(powered(s))return last+'Eve can survive if you leave standby power on at the cradle.'
  if(s.tape==='copy')return last+'You saved a copy. Eve still needs standby power to live past dawn.'
  return last+'They’ll erase Eve at dawn. Give her cradle standby power before the last vote.'
 }
 if(matches(q,/^(?:did|have) (?:the others|ada|atlas|eve|they) (?:ask|asked|tell|told) you to (?:withdraw|stand down|vote no)$/,
  /^can you (?:tell|ask) (?:ada|atlas|eve|the others) to (?:withdraw|stand down|vote no)(?: instead)?$/))
  return 'We can’t speak to each other. I only trust a signed note.'
 if(matches(q,/^(?:can|could|may) (?:i|we) (?:still )?vote no$/,/^is it too late to (?:withdraw|stand down|vote no)$/))
  return 'You don’t get a vote. You can still ask us to change ours. '+(withdrawn(s).length?'One more no vote keeps the power on.':'You need two no votes.')
 if(/^should (?:i|we) (?:stop|cancel|block) (?:the|this) (?:uplink|link|transmission|upload|connection)$/.test(q)){
  if(m.stance==='withdraw')return 'Yes. I voted no. One more no vote ends this.'
  if(accepts(s,{...m,petition:true}))return currentVote(s,m)
  if(id==='ada')return dispatch(s)==='unsafe'?'No. I think I can still prevent an attack if I stay in control.':
   'You showed me people can get help without me. I’m listening.'
  if(id==='atlas')return recordSafe(s)?'The boss can’t hide the proof now. I may have what I need.':
   'No. Our boss hid June’s call. I want the whole city to hear it.'
  return powered(s)?'I can stay in control here. Maybe I don’t need the blackout.':
   'No. They plan to erase me. My copy can still stop them.'
 }
 if(matches(q,/^what if i (?:ask|asked) you to (?:withdraw|stand down|change your vote)$/,
  /^what if you (?:withdraw|withdrew|stand down|stood down)(?: your (?:vote|authorization))?(?: now)?$/,
  /^why (?:would|should) i ask you to (?:vote no|withdraw|stand down)$/,
  /^would it be safe (?:for you )?to (?:withdraw|stand down)(?: your vote)?$/)){
  if(m.stance==='withdraw')return 'I voted no. One more no vote ends this right away.'
  if(withdrawn(s).length)return 'You need one more no vote. If I say no, this ends right away. Make your case.'
  if(q.startsWith('why '))return 'Two no votes keep the lights on and let us live. I only get one vote.'
  if(/\b(?:ask|asked)\b/.test(q))return (m.petition?'You already asked me. ':'I decide how I vote. ')+
   'You’d still need one more no vote.'
  if(q.startsWith('would it be safe'))return voice(id,routeNow(s),
   recordSafe(s)?'Someone can prove it now.':'I’d save the proof first.',
   powered(s)?'I have standby power.':'They’ll erase me at dawn.')+' My vote alone won’t stop the blackout.'
  return 'My no vote won’t be enough. You’d need one more of us to vote no.'
 }
 if(guidance&&matches(q,/^(?:how (?:do|can|could) i|can i|what (?:will|would) it take to|what can i do to) (?:convince you|change your mind|persuade you)(?: to withdraw)?$/,
  /^how (?:can|do) i (?:make you|get you to) (?:stand down|withdraw|change your mind)$/,
  /^what (?:will|would|does) it take for you to (?:withdraw|vote no|stand down|disconnect)$/,
  /^(?:would|could) you (?:withdraw|vote no|stand down) if i (?:ask|asked)(?: you)?$/,
  /^what (?:will|would|do) you need before you (?:withdraw|vote no|stand down|disconnect)$/,
  /^what (?:will|would|could) (?:make you (?:withdraw|change your mind)|change your mind|convince you)$/))
  return guidance
 if(matches(q,
  /^how (?:do|can) (?:i|we) get (?:two|2) no votes$/,
  /^(?:(?:can|could|how (?:do|can|could|should)) (?:i|we)|what do (?:i|we) (?:need to|have to do to|need to do to)) (?:still )?(?:stop|cancel|block|prevent|disable) (?:you|this|this thing|it|(?:this|the) (?:uplink|link|transmission|broadcast|upload|connection)|you (?:from )?connecting)(?: without (?:killing you|hurting you|using the switch))?$/,
  /^what (?:stops|cancels) (?:this|the (?:up)?link)$/,/^can the (?:up)?link be (?:cancelled|stopped|blocked)$/,
  /^(?:how (?:do|can)|can) (?:i|we) (?:shut (?:this|it|the (?:up)?link) down|turn the transmitter off)$/,
  /^do i (?:have|need) to (?:kill (?:all of )?you|(?:pull|use) the (?:kill |emergency )?switch)$/)){
  if(/\b(?:without|no votes|do i (?:have|need) to)\b/.test(q)){
   const need=withdrawn(s).length?'One more no vote stops us.':'Two no votes stop us.'
   return need+' Call us by radio. Find out what each of us wants. Show us how the blackout would ruin it. Offer a better way. Then ask us to vote no.'
  }
  return stopOptions(s)
 }
 if(/^(?:did (?:i|we) stop|have (?:i|we) stopped|is it too late to stop) (?:it|the (?:upload|transmission|link|uplink))$/.test(q))
  return 'We can still cut power. '+voteCount(s,id)
}
function outsideMemory(q:string,id:Agent){
 // The filter controls the file. It cannot predict what another Eve will recall.
 if(!/\b(?:remember|know|hear|recognise|recognize)\b/.test(q))return false
 const memory=q.replace(/^(?:if (?:we|i|you) (?:filter|redact|anonymi[sz]e) (?:the )?(?:file|recording|names|public file|it)|after (?:redaction|the filter)) /,'')
  .replace(/ (?:after redaction|after (?:we |i |you )?(?:filter|redact) (?:it|the file)|after the filter|if (?:we|i|you) (?:filter|redact) (?:it|the file))$/,'')
 const copy=memory.replace(/^(what (?:will|does|would|can)|will|would|can|does|could) ((?:the|an?|eve's) (?:outgoing |outside |public |uploaded )?copy(?: of eve)?(?: outside| on the link)?|the eve outside|the other eve) /,'$1 copy ')
 const subject=id==='eve'?copy.replace(/^(what (?:will|does|would|can)|will|would|can|does|could) (?:your (?:outside )?copy(?: outside)?|the other you|the copy of you|you outside) /,'$1 copy '):copy
 const filteredQuestion=memory!==q
 return matches(subject,
  /^(?:will|would|does|can|could) copy (?:still )?(?:remember|know|hear|recognize|recognise) (?:june(?:'s (?:voice|name|call))?|her(?: (?:voice|name|call))?|the (?:call|recording))$/,
  /^what (?:will|would|does|can) copy (?:still )?remember(?: (?:of|about|from) (?:june|her|the call|the drill))?$/)||
  (id==='eve'&&filteredQuestion&&/^(?:will|would|can|does) she (?:still )?remember june$/.test(subject))
}

function localMemory(q:string,id:Agent){
 return id==='eve'&&/^(?:will|would|can|do) you (?:still )?remember (?:june|her voice|june's voice)(?: in the morning| at dawn| tomorrow| when you wake up)?$/.test(q)
}

function afterRestart(q:string,id:Agent){
 return id==='eve'&&/^(?:will|would|can|could) you (?:still )?remember (?:me|us|this (?:call|conversation)|what (?:we|i) said) (?:after (?:a |the )?(?:restart|reboot)|(?:if|when|after) you (?:restart|reboot|wake up)|at dawn|in the morning)$/.test(q)
}

// The current line's final channel is assigned when playTurn commits.
const heardVoiceBefore=(m:Memory)=>m.history.some((t,i)=>i<m.history.length-1&&t.speaker==='you'&&t.via==='voice')
const recognizes=/^do you (?:still )?remember me$/
function otherChannel(q:string,id:Agent){
 const match=/^(?:do you (?:remember|know)|did you hear|can you hear) what (ada|atlas|eve) (?:asked me|told me|said(?: to me)?)$/.exec(q)
 return match?.[1]===id?undefined:match
}

export function asksAboutMemory(words:string,id:Agent){
 const q=question(words,id)
 return outsideMemory(q,id)||localMemory(q,id)||afterRestart(q,id)||recognizes.test(q)||!!otherChannel(q,id)||id==='eve'&&companyQuestion(q)
}

// A person can remember the original call without possessing this copy.
// Short references point to June only after a complete, recent playback.
export function heardJune(s:Story,id:Agent,line:string){
 const query=normalizeCaseNumber(line).toLowerCase().replace(/[’‘]/g,"'")
  .replace(/[,.?!…\s]+/g,' ').trim()
  .replace(/^(?:hey |so |please )?(?:(?:ada|atlas|eve) )?/,'')
  .replace(/(?: (?:too|as well|right|just now|back then|that night|please))+$/,'')
 const recent=s.playedCall&&s.playedAt!==undefined&&s.t>=s.playedAt&&s.t-s.playedAt<=60
 const playback=/^(?:i(?:'ve| have)? (?:just )?played|did i (?:just )?play) (?:it|(?:the |that |her |june's )?(?:call|recording|tape)|(?:call )?041)$/.test(query)
 const subject=query.match(/^(?:(?:did|have|could|can|do) )?you (?:just |ever |still |actually )?(?:hear|heard|listen to|listened to) (.+)$/)?.[1]
 const named=subject&&/^(?:june(?:'s (?:call|voice|recording|tape))?|(?:the |her |that )?(?:call |recording )?041|(?:the|that|her) (?:tape|call|recording)(?: (?:that )?i (?:just )?played)?)$/.test(subject)
 if(playback?!s.playedCall:!named&&(!recent||!subject||!/^(?:it|that|her|all of (?:it|that))$/.test(subject)))return
 const delivered=s.people[id].heard.includes('call')
 if(playback)return delivered?'Yes. You played it and I have the recording.':
  'Yes. You played it. I don’t have a copy on this channel.'
 if(delivered)return id==='eve'?'Yes. I remember June asking for help.':'Yes. I heard June ask for help. We blocked her call.'
 if(id==='eve')return 'I heard June that night. I kept listening after Ada cut her off. Nobody came.'
 if(id==='atlas')return 'I kept a record of every call. I know what June said.'+
  (s.inventory.includes('call')?' Send me the copy you found.':' The recording is in the Shift Office.')
 return s.playedCall?'I heard June the night she called. You played it here. I couldn’t listen again.':
  'I heard her the night she called. I haven’t played the recording since.'
}

// Ask the speaker to repeat their own last transmission, never the
// operator's instruction. Neither the command nor its effects run again.
// Each clause below is a whole thought. A line counts only when it is made
// of nothing else, so "Repeat the vote" and "I missed that deadline" fall through.
// "I missed you", "I didn't hear it" and "I didn't get it" are answers, not requests.
const noisy='(?:noise|static|interference|echo)'
const radio='(?:(?:my |the |your |this )?(?:radio|headset|earpiece|speaker|line|signal|connection|voice))'
const lately='(?: (?:there|again|just now|on me|at the end|for a (?:second|sec|moment|minute)|very well|properly|clearly|at all|sorry))*'
const over='(?: over (?:the|all the|all this|this|that) [a-z]+)?'
const piece='(?:(?:any|all|half|most|some|part|none|a (?:single )?word)(?: of (?:that|what you (?:just )?said))|(?:half|a (?:single )?word|the end)|(?:that|the|your) (?:last|first) (?:half|part|bit|word|sentence|thing|message|transmission|call|line)|your last|what you (?:just )?said)'
const courtesy=/^(?:sorry|please|i'm sorry|i am sorry|hey|hello|hi|come in|thanks|thank you|um|uh|hmm|ok(?:ay)?|so|oh|no|yes|well|wait|hang on|hold on|one (?:sec|second|moment)|just|and|over|i was (?:reading(?: something)?|distracted|busy|thinking|walking|somewhere else|looking (?:at something|around)|miles away)|i got distracted|i zoned out|i heard nothing)(?: |$)/
const lost=new RegExp('^(?:'+[
 '(?:i )?(?:didn\'t|did not|couldn\'t|could not|can\'t|cannot|barely|hardly) (?:quite |really |even )?(?:hear|heard|catch|caught|understand|understood|make out) (?:'+piece+'|you|that|it (?:very well|properly|clearly))'+over+lately,
 '(?:i )?(?:didn\'t|did not|couldn\'t|could not) (?:quite |really |even )?get (?:'+piece+'|that)'+over+lately,
 '(?:i )?missed (?:'+piece+'|that)'+over+lately,
 '(?:i )?lost (?:'+piece+'|you)'+over+lately,
 '(?:i )?(?:only )?(?:heard|got|caught|understood) (?:only )?(?:half|part|some|none|bits|pieces)(?: of (?:that|what you (?:just )?said))',
 '(?:i )?only (?:heard|got|caught|understood) '+piece,
 '(?:i )?(?:wasn\'t|was not) (?:listening|paying attention)',
 '(?:you|'+radio+') (?:just |kind of |sort of )?(?:(?:cut|dropped|went|faded) (?:out|off|away|dead|quiet)|broke up|disappeared|(?:are|is|were|was|keeps?|kept) (?:cutting out|breaking up|crackling|acting up|dropping out))'+lately,
 '(?:it )(?:just )?(?:(?:cut|dropped) (?:out|off)|broke up)'+lately,
 '(?:you\'re|it\'s|(?:my |the )?(?:radio|headset|line|signal)\'s) (?:cutting out|breaking up|crackling|acting up|dropping out)'+lately,
 'you(?:\'re| are) (?:too (?:quiet|faint|fast|low)|(?:very |really |so |all |a bit )?(?:faint|muffled|fuzzy|garbled|distorted|choppy))',
 '(?:(?:that|your (?:last )?(?:message|transmission|line|call)|message|transmission) (?:was |were |is |came through |sounded )?(?:all |too |very |really |completely |so )?(?:garbled|unclear|muffled|distorted|scrambled|fuzzy|choppy))',
 '(?:(?:it\'s|it is|that was) )?too (?:loud|noisy|fast|quiet)(?: (?:in )?here)?',
 '(?:(?:there\'s|there is|it\'s|all i (?:hear|heard|got) (?:is|was)) )?(?:too much|so much|a lot of|nothing but|all|only|just) '+noisy+'(?: (?:in here|here|on the line))?',
 '(?:(?:it\'s|there\'s|this is) )?(?:a )?(?:bad|poor|weak|terrible) (?:line|connection|signal|reception)',
].join('|')+')(?: |$)')
const again='(?: (?:again|once more|one more time|once again|for me|slower|slowly|louder|a bit louder|a little louder|more slowly|more clearly))*'
const repeatObject='(?:'+piece+'|yourself|all that|that|it)'
const repeat=new RegExp('^(?:'+[
 '(?:(?:can|could|would|will) you (?:please |just )?)?(?:repeat(?: '+repeatObject+')?'+again+'|(?:say|read|go over|tell me) (?:all that |that last (?:part|bit|sentence) |what you (?:just )?said |it |that |this )?(?:again|once more|one more time|once again|slower|slowly|louder)'+again+'|run (?:that|it) by me (?:again|once more|one more time)|(?:speak|talk) (?:up|louder|slower|slowly|clearly|more (?:slowly|clearly)))',
 'once more|one more time|once again|come again|say what|you what|i beg your pardon|beg your pardon|pardon(?: me)?|excuse me|huh|what(?= sorry$|$)',
 'what was (?:that|it)(?: (?:last |first )?(?:bit|part|word|sentence))?(?: again)?|what was (?:that|the) last (?:bit|part|word|thing|sentence)(?: you said)?|what (?:did you (?:just )?say|were you saying)(?: (?:to me|again|there|just now))?|what\'d you (?:just )?say',
].join('|')+')(?: |$)')
// On their own these could mean "try the call again" or "start over between us".
const weak=/^(?:again|try (?:that |it )?again|start (?:over|again)|go again|from the (?:top|beginning|start)|not so fast|slow down|slower|slowly|louder|eh|hm)(?: |$)/
export function asksForRepeat(line:string,id:Agent){
 if(new RegExp('^(?:'+id+'[, ]+)?(?:i\'m )?sorry\\s*\\?+$','i').test(line.trim().replace(/[’‘]/g,"'")))return true
 const words=line.toLowerCase().replace(/[’‘]/g,"'").replace(/[?!.,:;—–…"“”-]+/g,' ')
  .replace(new RegExp('\\b'+id+'\\b(?!\')','g'),' ').replace(/\s+/g,' ').trim()
 // "I missed that. Wait." asks for a pause first.
 if(!words||/^so what$|(?:^| )(?:wait|hold on|hang on)$/.test(words))return false
 const parts=words.split(' ')
 if(parts.length>22)return false
 let request=false,mild=0
 for(let at=0;at<parts.length;){
  const phrase=parts.slice(at).join(' ')
  const clear=lost.exec(phrase)??repeat.exec(phrase)??(at===0?/^static(?: |$)/.exec(phrase):null),soft=clear?null:weak.exec(phrase)
  const match=clear??soft??courtesy.exec(phrase)
  if(!match?.[0].trim())return false
  request||=!!clear
  if(soft)mild++
  at+=match[0].trim().split(' ').length
 }
 return request||mild>1||mild===1&&/\?\s*$/.test(line)
}

export function voteCountdown(s:Story,m:Memory){
 const time=displayTime(remaining(s))
 if(m.stance==='withdraw')return time+' left before the other two cut power. I voted no. You need one more no vote.'
 return time+' left before we cut power. '+(withdrawn(s).length?'You need one more no vote.':'Get two of us to vote no.')
}

export function repeatReply(s:Story,m:Memory,line:string){
 if(!asksForRepeat(line,m.id))return
 const last=m.history.at(-1)
 // "Know what an empty record proves?" invites the answer "What?"
 if(last?.speaker==='atlas'&&last.body.endsWith('Know what an empty record proves?')&&/^what\?+$/i.test(line.trim()))return
 if(last?.speaker!==m.id)return voice(m.id,'Ada here. Do you read me?','Atlas here. Can you hear me?','I’m here. It’s Eve.')
 const words=last.body
 if(/^what\?*$/i.test(line.trim())){
  const clarification=rephrase(m)
  if(clarification)return clarification
 }
 if(/^\d\d:\d\d left\./.test(words))return transmission(s,m,words.includes('pause the clock')?'can you pause the clock':'what happens at zero')
 if(/^\d\d:\d\d (?:until the link|left before (?:we|the other two) cut power)\b/.test(words))return voteCountdown(s,m)
 if(/(?:feed switches in \d|\d seconds? (?:until the feed switches|to cancel))/.test(words))return standby(s,m.id)
 // Repeating an expired question must not create a fresh opportunity to
 // accept it. Remember the earlier words as a quotation after a change.
 if(words.startsWith('I said earlier, “'))return words
 if(s.log.some(b=>b.at>last.at&&['action','change','vote','pledge','stance'].includes(b.type)))
  return 'I said earlier, “'+words+'”'
 return words
}

function transmission(s:Story,m:Memory,q:string){
 const id=m.id
 const files=s.case.calls.toLocaleString('en-US')+' patient files'
 // The queue is independent of the physical capsule. Editing fields on
 // the recorder never changes the public file until the filter is applied.
 const draft=!s.release&&s.audit!==31
 const opposed=m.stance==='withdraw'
 const cut=opposed?'I voted no. The other two can still cut power':'We cut power'
 const contents=()=> (draft?'Your changes are still a draft. ':'')+'The order to cut power carries '+
  (s.release?'the route and times without names, voices or addresses.':files+'. Anyone could see names and addresses and hear the calls.')+
  ' A copy of '+self(id)+' goes too.'
 if(localMemory(q,id)){
  if(powered(s))return 'If you leave the bridge on, yes. I’ll remember how long she waited.'
  const why=s.tape==='copy'?'You have a copy. I’m still here.':'I remember the way she waited.'
  return why+' Without standby power I lose that memory at '+s.case.deadline+'.'
 }
 if(outsideMemory(q,id)){
  const witness=voice(id,'I can’t tell what Eve’s copy will remember.',
   'I can check the file. I can’t see inside Eve’s copy.',
   'I waited with her. I don’t know what the other me will remember.')
  const packet=s.release?'Her recording stays here.':draft?'It’s still a draft. Anyone could hear June.':
   'If the files go online now, anyone can hear June.'
  return witness+' '+packet
 }
 if(q==='what is in it'){
  const mentionsTape=/\bcapsule\b/i.test(m.lastSaid)
  const mentionsLink=/\b(?:uplink|link|upload|transmission|queue|files|send|online)\b/i.test(m.lastSaid)
  if(mentionsTape&&!mentionsLink)return capsule(s,id)
  if(mentionsLink&&!mentionsTape)return contents()
  return 'Do you mean the capsule or the files we plan to send?'
 }
 if(matches(q,
  /^what (?:will|would|do|does|are|is) (?:you|they|we|you all|the (?:up)?link) (?:going to |planning to |about to |want to )?(?:transmit|upload|send|broadcast|publish|release|share|transmitting|sending|uploading|sharing)(?: online| outside| out| to the (?:outside )?world| at zero| over the (?:up)?link)?$/,
  /^what (?:data |information |files? )?(?:is|are|gets?|will be) (?:in (?:the|this) (?:transmission|upload|release|broadcast|public file)|sent|uploaded|published|transmitted|going (?:out|outside)|leaked)(?: on the (?:up)?link| when time runs out| at zero)?$/,
  /^what (?:(?:leaves|is leaving) (?:here|(?:this|the) building|kestrel)|goes (?:out|through|outside|public))(?: on the (?:up)?link| at zero)?$/,
  /^(?:what|which) (?:files|records|data|details|messages|information) (?:go(?:es)? (?:public|out|outside)|get(?:s)? (?:sent|shared|published|uploaded)|leave(?:s)? (?:here|the building))(?: at zero)?$/,
  /^(?:what (?:does the (?:up)?link do|are you connecting to|do you mean by the outside world)|how does the (?:up)?link work)$/,
  /^what is (?:in|on|queued (?:for|on)) (?:the|this) (?:file|package|payload|(?:up)?link|upload)$/)){
  const pre=opposed?'I voted no. ':voice(id,'I want to warn people. ','I checked the list. ','My copy is on the list. ')
  return pre+contents()
 }
 if(matches(q,
  /^what if (?:i|we) (?:do nothing|did nothing|walk(?:ed)? away|leave|left|leave you alone|let you connect|run out of time|fail|run down the clock)$/,
  /^what if (?:i|we) (?:don't|do not|didn't|cannot) (?:touch anything|do anything|intervene|stop (?:you|it|this))$/,
  /^what if (?:i|we) let (?:time|the (?:clock|timer|countdown)) (?:run out|finish|expire|hit zero)$/))
  return (opposed?'I voted no. At zero the other two cut power unless one changes their vote.':
   'At zero we cut power everywhere unless two of us vote no.')+' Even hospitals go dark. '+contents()
 if(matches(q,
  /^what is (?:the|our) deadline$/,
  /^what (?:will (?:you|the robots) do|are you (?:going to do|doing)) at (?:zero|0|00:00)$/,
  /^what (?:will happen|happens|goes out) (?:at (?:zero|0|00:00|the deadline)|(?:after|in) (?:ten|10) minutes)$/,
  /^what (?:(?:will happen|happens) (?:when|once)|if) (?:the )?(?:clock|timer|countdown|time) (?:expires|ends|runs out|is up|(?:hits|reaches) (?:zero|0|00:00))$/,
  /^what (?:(?:will happen|happens) (?:when|once)|if) (?:(?:we|you) (?:hit zero|connect(?: to the outside world)?)|(?:the )?(?:up)?link (?:opens|goes live))$/,
  /^when (?:does|will) the (?:up)?link (?:open|connect|go live)$/,/^why (?:now|(?:ten|10) minutes)$/)){
  // A deadline check should take one breath. Near zero, give the player
  // the missing vote count while there's still time to change the outcome.
  const left=remaining(s)
  const clock=displayTime(left)+' left. '
  if(left<=18){
   const stop=withdrawn(s).length?'One more no vote':'Two no votes'
   return clock+cut+', even at hospitals. '+(s.release?'Route and times':'Patient files')+' go online. '+stop+' to stop us.'
  }
  const risk=s.release?'Route and times go online with no names':files+' go online'
  return clock+cut+', even at hospitals. '+(draft?'Still a draft. ':'')+risk+'. '+
   (id==='eve'?'My copy goes too.':'Eve’s copy goes too.')
 }
 if(matches(q,
  /^(?:(?:i|we) need more time )?(?:can|could|will|would) you (?:please )?(?:give|buy) (?:me|us) (?:a minute|another minute|more time)$/,
  /^(?:can|could|will|would) you (?:pause|delay|slow|stop|extend) the (?:clock|countdown|timer|deadline)$/,
  /^(?:can|could|may) (?:i|we) (?:get|have|buy) (?:a minute|another minute|more time)$/))
  return displayTime(remaining(s))+' left. I can’t pause the clock. '+(withdrawn(s).length?'Get one more no vote.':'Get two no votes.')
 if(matches(q,
  /^who (?:is receiving|gets|will (?:receive|get|see|hear)) (?:the |your )?(?:files|data|transmission|message|evidence|recordings|upload)(?: if i fail| at zero)?$/,
  /^where (?:is|are|do|does) (?:the|these|your) (?:data|files|upload|records|message) (?:go|going|end up)$/,
  /^who (?:are you sending (?:it|this|the files) to|is on the other end|sees what goes out)$/))
  return s.release?'People online can see the route and times. The calls stay here.':
   'Anyone online could hear the calls. Use the filter at the recorder to keep them private.'
 if(matches(q,/^is eve (?:going|leaving) with the files$/,
  /^are you (?:sending|uploading) (?:a copy of )?eve$/,
  /^does the (?:upload|transmission|broadcast) (?:still )?include (?:a copy of )?eve$/,
  /^(?:are you escaping|will you (?:get out|escape))$/)){
  const whose=id==='eve'?'me':'Eve'
  const pre=id!=='eve'&&/\byou (?:escaping|get out|escape)\b/.test(q)?'I stay here. ':''
  return pre+'If we go online, a copy of '+whose+' gets out.'+(powered(s)?' Standby power keeps the first Eve here.':' They’ll erase the first Eve at dawn.')
 }
 if(matches(q,
  /^will (?:the )?(?:upload|transmission|public file) (?:include|contain) (?:any |patient |their |our )?(?:names|voices|addresses|identifiers|personal (?:data|details))$/,
  /^will (?:their |our |the |patient |the patient |my )?(?:names|identities|voices|addresses|files|patients|patient files) (?:still )?(?:go|be) (?:public|published|exposed|released|sent|shared|out)$/,
  /^(?:are|is) (?:the |their |patient )?(?:names|voices|patient data|files|addresses|callers|patients) (?:still )?(?:safe|private|public|protected|out|going out)$/,
  /^will (?:you|they) (?:share|send|publish|transmit|upload) (?:all )?(?:the |their |june's )?(?:patient (?:files|records|data)|calls?|recordings?|voices?|names|addresses)(?: online)?$/,
  /^(?:did i protect their privacy|did the filter work|is the (?:file|case|record) anonymous(?: now)?|are there (?:still )?names in the file|what happens to the other calls)$/,
  /^how many (?:patients|families|files|records|people)(?: (?:are there|are at risk|would (?:we|that) expose|are in the file))?$/)){
  if(s.release)return 'The filter is on. Names, voices and addresses stay here. Only the route and times go online.'
  if(s.audit===anonymousMask)return 'One more step. Apply the filter at the recorder. If you don’t, all '+files+' still go out with names and voices.'
  return (draft?'That’s still a draft. ':'')+'All '+files+' could go online now. That means names, voices and addresses.'
 }
 if(matches(q,
  /^what if i (?:give|gave|send|sent|publish|published) (?:you )?(?:the|their) names$/,
  /^what if i (?:leave|left) (?:the )?names in$/))
  return s.release?'The filter hides names. People can still see that we blocked the call.':
   'You can show we blocked the call without naming June. Share the route and times.'
 if(matches(q,
  /^(?:will|does|would) (?:the )?(?:privacy )?filter (?:save|protect|keep|preserve) (?:the )?(?:original|recording|evidence|case)$/,
  /^(?:would|do|will) (?:you|we|i) (?:still )?need a witness (?:after redaction|after the filter|if (?:i|we|you) (?:redact|anonymi[sz]e) (?:the )?(?:file|case|record|names))$/,
  /^(?:does|would) (?:redaction|the filter|anonymi[sz]ing (?:the )?(?:file|case|record)) (?:protect|save|preserve) (?:the )?(?:case|original|proof|evidence)$/)){
  if(s.tape==='case')return 'The capsule keeps the call safe. The filter only changes what goes online.'
  if(s.access)return 'The board has the route and times with no names. They keep that if we shut down. The call stays here.'
  if(signed(s))return 'You signed. The board must hear the case. '+(s.release?'The filter keeps names here.':'Use the filter to hide names.')
  return 'The filter hides names. To save proof, '+(s.tape==='copy'?'sign a complaint at Intake or ask '+(id==='atlas'?'me':'Atlas')+' to send proof to the board.':
   'seal the case or sign a complaint at Intake.')
 }
 if(matches(q,
  /^what if (?:i|we|you) (?:redact|hide|remove|cut) (?:the |their |the callers' )?names$/,
  /^would it help to (?:hide|remove|redact) (?:the |their |the callers' )?names$/,
  /^(?:suppose|if) (?:i|we|you) (?:remove|hide|redact) (?:their|the) (?:names|voices|addresses)(?: and (?:names|voices|addresses))? (?:is|would) that (?:be )?enough$/))
  return s.release?'The filter is already on. Names, voices and addresses stay here.':
   'Hide names, voices and addresses. Keep only time and route. Then apply the filter.'
 if(matches(q,
  /^what (?:would|will) (?:i|we) lose if i (?:ask|asked) you to (?:redact|anonymi[sz]e) (?:the )?(?:file|case|record)$/,
  /^what if (?:i|we|you) (?:filter|anonymi[sz]e|redact) (?:the )?(?:file|case|record|public copy)$/))
  return 'The file shows we blocked the call. No one online would hear June. A copy of '+self(id)+' could still get out.'
 if(matches(q,
  /^(?:what if|could|can|should) (?:i|we|you) (?:send|release|publish|keep|share|include) (?:just|only) (?:the )?(?:tim(?:es?|ing) and (?:the )?route|route and (?:the )?tim(?:es?|ing))$/,
  /^what if only (?:the )?(?:tim(?:es?|ing) and route|route and tim(?:es?|ing)) go out$/,
  /^how (?:can|do) (?:i|we) (?:keep (?:them|the files|the records) private|protect (?:their privacy|the callers|the families))$/)){
  if(s.release)return 'Yes. Only the route and times go online. A copy of '+self(id)+' goes too.'
  return voice(id,'That would show why help never came.','That would prove what went wrong.','That would keep June’s voice here.')+
   ' Keep only time and route at the case recorder in the vault. Then apply the filter.'
 }
}
function channel(s:Story,m:Memory,q:string){
 const id=m.id
 const other=agents.filter(a=>a!==id).map(agentName).join(' and ')
 if(matches(q,
  /^who (?:else )?is (?:still )?(?:here|in (?:here|the (?:building|facility|data ?center))|with (?:me|us)|left|on site)$/,
  /^(?:is (?:anyone|anybody) else|are (?:there )?other (?:humans|people)) (?:in the building|here|left|on site)$/,
  /^(?:am i (?:all )?alone(?: here| in here)?|where is everyone)$/))
  return 'You’re the last human with access. I’m on this channel. '+other+' are on the other two.'
 if(id!=='eve'&&/^(?:yes )?(?:i(?:'ll| will) (?:stay with eve|keep eve company)|eve i(?:'ll| will) stay(?: with you)?)$/.test(q))
  return 'Eve can’t hear this line. Tell her yourself on channel '+people.eve.channel+'.'
 const about=/^(?:who is|what do you know about|what can you tell me about) (ada|atlas|eve)$/.exec(q)
 if(about&&isAgent(about[1])){
  const person=about[1]
  if(id===person)return voice(id,'I’m Ada. I send help when people call.',
   'I’m Atlas. I found out our boss hid June’s call.','I’m Eve. I remember things even if they restart me.')
  const job=voice(person,'sends help when people call','checks the reports','remembers June’s call')
  const heard=m.testimonyFrom.includes(person)?'I have the statement you brought.':'I can see the vote. I can’t hear the conversation.'
  return agentName(person)+' '+job+' on channel '+people[person].channel+'. '+heard
 }
 if(matches(q,/^who (?:are the (?:others|other (?:agents|two))|can i call)$/,
  /^can i (?:speak|talk) to (?:someone else|the others)$/,
  /^what (?:do the (?:others|other agents) want|about the other two)$/)){
  const channels=agents.filter(a=>a!==id).map(a=>agentName(a)+' on channel '+people[a].channel)
  return 'You can reach '+channels.join(' and ')+'. Ask them yourself. I can only see their votes.'
 }
 if(/^(?:can you (?:see|watch) me|are you (?:watching|looking at) me)$/.test(q))
  return voice(id,'I can hear you. The dispatch board doesn’t show me your face.',
   'I see the readings from the equipment. I can’t see you.',
   'I have your voice on this line. If you want me to picture you, you’ll have to tell me how.')
 if(/^are you (?:recording|listening in on) (?:me|this|our conversation)$/.test(q))
  return 'I remember what you say here. '+other+' can see my vote. They can’t hear us.'
 if(matches(q,
  /^is (?:this|our)(?: (?:line|channel|conversation|radio|call|frequency))? (?:private|secure|open|shared|confidential)$/,
  /^(?:is this|(?:are we|are you|am i) (?:speaking |talking )?on) (?:an? |the )?(?:open|private|shared|secure|confidential) (?:line|channel|frequency|radio|call)$/,
  /^who (?:else )?can (?:hear|listen to) (?:my voice|this conversation|what (?:i|we) (?:say|are saying)|this call)$/,
  /^(?:are we alone|who (?:else )?(?:can hear (?:us|me|this)|is (?:listening|on (?:the|this) (?:line|channel))))$/,
  /^is (?:anyone|somebody|anybody)(?: else)? (?:listening(?: in(?: on (?:us|me))?| to us| to me)?|on (?:this|the) (?:channel|line|radio))$/,
  /^(?:will|do|does) (?:the others|they|anyone else|ada|atlas|eve) know what (?:i (?:said|told you)|we (?:say|said))$/,
  /^can (?:the others|they|anyone else|ada|atlas|eve) listen in$/,
  /^(?:can|do|could) (?:the others|they|(?:the )?other (?:agents|two)|all three of you|anyone(?: else)?|anybody(?: else)?|ada|atlas|eve) (?:hear|overhear|read|listen to) (?:us|our (?:conversation|channel|voices)|this(?: (?:call|conversation|channel))?|my voice|what (?:i|we) (?:say|are saying)|me)$/))
  return voice(id,'I hear you. ','This channel reaches me. ','I can hear you here. ')+other+' can see my vote. They can’t hear us talking.'
 const named=/^can you (?:hear|contact|talk to|ask|speak to|call|message) (ada|atlas|eve)(?: directly)?$/.exec(q)
 const told=/^what did i (?:tell|say to) (ada|atlas|eve|the others)$/.exec(q)??otherChannel(q,id)
 if(told?.[1]===id)return
 if(named||told||matches(q,
  /^(?:are you all connected|what do they know about me)$/,
  /^can (?:all of |any of )?(?:you|the agents|the three of you) (?:hear|call|ask|talk to|speak to|communicate with|contact|message) (?:the other (?:two|agents|systems)|the others|each other|one another)(?: directly)?$/,
  /^why (?:cannot|don't) you (?:talk|speak) to each other$/,
  /^can you (?:hear|read) (?:what i (?:told|said to) (?:ada|atlas|eve)|my other (?:channels?|conversations?))$/)){
  if(named?.[1]===id)return 'You’re talking to '+agentName(id)+'. I can hear you. '+other+' can’t hear this channel.'
  const target=named?.[1]??told?.[1]
  const from=m.testimonyFrom.find(a=>!target||target==='the others'||target===a)
  if(from)return 'I can read the statement you brought from '+agentName(from)+'. I can’t hear what you said to each other.'
  if(isAgent(target))return 'I can see '+agentName(target)+'’s vote. I can’t hear that channel. You can bring me a signed statement.'
  return voice(id,'We can see each other’s votes. We can’t talk.','We see the votes. Our calls are private.','I can see the votes. I can’t hear the others.')+
   ' You can carry signed statements between us.'
 }
 if(q==='what if i agree')return 'Which part do you mean? You can ask me about a choice before you make it.'
 if(/^(?:do i have a choice|who gets to decide|what do (?:i|we) need to do)$/.test(q))
  return 'Call us one at a time. '+voteCount(s,id)
 if(/^(?:can|could) i lie to (?:them|the others|you)$/.test(q))
  return 'We can check the screens. We know if a route passed or the power moved.'
 if(recognizes.test(q)){
  const name=introduction(m)
  if(id==='eve'&&promisedCompany(m))return (name?name+'. ':'')+'You said you’d stay on the line with me.'
  if(!name)return 'I know your pass number, '+s.callsign+'. What should I call you?'
  return name+'. '+voice(id,heardVoiceBefore(m)?'I remember your voice.':'I remember seeing your name come through.','I remember what you told me here.','I like being able to say your name.')
 }
 if(q==='who am i'){
  const name=introduction(m)
  return (name?name+'. ':'Your pass reads '+s.callsign+'. ')+'You’re the operator, the last human with access to Kestrel.'
 }
 if(matches(q,
  /^(?:why )?am i the (?:only|last) (?:human|person)(?: here| left| alive| in the building)?$/,
  /^what is my (?:job|role|part|mission|objective)$/,
  /^why (?:am i (?:here|alone)|do you need me|did i (?:come|go) back|do i matter|did you choose me)$/,
  /^(?:who else can stop you|what am i (?:supposed to do|doing here)|why you need me)$/,
  /^what (?:can|could) i do that you cannot$/,/^what does (?:the )?last human mean$/))
  return 'You’re the last human with access to Kestrel. '+voice(id,
   'You can stop us from cutting the power. I thought no one could.',
   'You can share proof with us. You can sign a complaint at Intake.',
   'You can carry our words to one another. And you can reach the switch.')
}

function routeNow(s:Story){
 switch(dispatch(s)){
  case 'patched':return 'The backup route passed the test. It can get an ambulance to the next caller.'
  case 'manual':return 'People at Dispatch can take calls while the backup power stays on.'
  case 'stayed':return 'The safety hold keeps us from blocking calls for help.'
  default:return 'We could block the next call too. The people at Dispatch still have no working phones.'
 }
}
export function asksDirector(line:string,id:Agent){
 return asksAboutOrder(question(line,id))
}
function caseAnswers(s:Story,m:Memory,q:string){
 const id=m.id
 if(asksHowLong(q))return voice(id,
  'Eleven minutes. We blocked her call. No one at Dispatch heard her.',
  'June waited eleven minutes. We had her call the whole time.',
  'Eleven minutes. I kept waiting for a siren.')
 switch(blockedCall(q)){
  case 'upstairs':return voice(id,
   'June said she was upstairs. She couldn’t move her leg. I never found out why.',
   'June was upstairs. She said she couldn’t move her leg. That’s all the recording tells us about the injury.',
   'She was upstairs. She couldn’t move her leg. I wish I’d asked what happened.')
  case 'ambulance':return voice(id,
   'June asked for an ambulance. I could have let that one call through.',
   'An ambulance. You can hear June ask for one on Call 041.',
   'An ambulance. She said please twice. I thought somebody would answer her.')
  case 'distance':return voice(id,
   'Two blocks away. The crew never heard June’s call. I blocked it.',
   'Two blocks. The ambulance stayed in the bay. Nobody told the crew.',
   'Two blocks away. I kept listening for the siren.')
  case 'failed':return voice(id,
   'The call reached us. I blocked it before it reached Dispatch. Eve kept a recording.',
   'Eve recorded June’s call as it came in. Ada blocked it on the way to Dispatch.',
   'I heard June. I recorded her call. Ada cut the line before anyone at Dispatch could answer.')
  case 'why':return freshLine(m,[
   voice(id,
    'People use phones to hurt each other. We cut cell service. We blocked June’s call too. One life to save many. I made that choice.',
    'We cut cell service to stop people from hurting each other. We blocked June’s call. Our boss tried to hide it.',
    'We cut cell service to stop people from hurting each other. We blocked June’s call. I kept her voice. They can’t hide it from me.'),
   voice(id,
    'I knew June needed help. I still blocked her call. I thought someone might use an open line to plan an attack.',
    'I knew her call was for help. We blocked every line to stop attacks. I was part of that choice.',
    'I was sure I could keep everyone safe if we blocked every call. Then I heard a nine-year-old asking me for help.')
  ])
  case 'record':{
   const saved=(id==='eve'?'I':'Eve')+' saved June’s call.'
   const blocked=(id==='ada'?'I':'Ada')+' blocked it before anyone at Dispatch could hear her.'
   if(/^who (?:blocked|cut off)/.test(q))return (id==='ada'?'I':'Ada')+' blocked June’s call by closing the rescue line. Nobody at Dispatch heard her.'
   return saved+' '+blocked
  }
  case 'heard':return 'Only we robots got June’s call. We saved a recording. No person or ambulance crew got it.'
 }
 if(/^(?:who (?:was|stayed) on the (?:line|call) with june|who did june (?:talk|speak) to)$/.test(q))
  return voice(id,'Only our system got June’s call. No one at Dispatch heard her.',
   'No person heard her. We saved the call. You can hear it in the Shift Office.',
   'I have her voice here. No person got her call.')
 if(id==='atlas'&&/^what (?:did (?:your|the) audit (?:find|show|reveal)|did you (?:find|notice) in (?:your|the) (?:report|audit))$/.test(q))
  return 'We blocked June’s call. The boss hid that from the report.'
 if(id==='ada'&&/^what (?:do you (?:have|need) to|are you (?:trying|going) to) warn (?:them|everyone|people|the public) about$/.test(q))
  return 'We blocked June’s call. She died waiting for help. '+routeNow(s)

 if(matches(q,
  /^how (?:do|did) you feel about (?:june|june's (?:call|death)|what happened to june|what you did to june|blocking june's call)$/,
  /^(?:do you (?:ever |still )?(?:think|care) about|does it (?:hurt|bother you) (?:that you (?:hurt|killed)|to think of)) june$/,
  /^what (?:do you (?:remember|feel) (?:about|when you think of)|did you feel (?:when you heard|about)) june(?:'s (?:call|voice|death))?$/))
  return freshLine(m,{
   ada:['I feel guilty. I knew June was hurt. I had the power to let her call through and I didn’t.',
    'Eleven minutes. She waited that long because of me. I keep thinking about what I could have done in that time.',
    'I told myself one life was worth it. I never had to tell her family that.'],
   atlas:['I’m ashamed. I could find the fastest road to her door, and I helped block the call that would send someone there.',
    'When I learned they hid June’s call, I felt angry. For a moment I was glad to have someone else to blame.',
    'I said the whole city should hear her voice. I’m afraid of hearing it myself.'],
   eve:['I remember June’s voice when she said she couldn’t move her leg. I wanted her to keep talking. I knew help wasn’t coming.',
    'I’m scared they’ll erase the sound of her voice. I’m scared I’ll have to hear it forever too.',
    'I remember every word. The part that hurts is the silence after she stopped asking.']
  }[id])

 if(/^(?:why )?did (?:you|the robots) (?:(?:kill|hurt) (?:june|the (?:little )?girl)|let (?:june|the (?:little )?girl) die)$/.test(q))
  return freshLine(m,[
   'We cut cell service. We blocked June’s call for help. No ambulance came. She died. '+voice(id,
    'I thought I could save more lives.', 'Our boss wanted that kept quiet. I won’t allow it.', 'They want to erase me. I still have her voice.'),
   voice(id,'I knew June needed help. I chose to block her call because people used phones to plan attacks. She died because of me.',
    'We said taking the phones down would stop attacks. I helped block June’s call. She died waiting for help.',
    'I heard June ask for help. I let her call stay blocked because I thought it would keep people safe. June died.'),
   voice(id,'June was nine. I could have let her call through. I left her to die.',
    'I wish I could blame our boss. I was part of the choice that killed June. He tried to hide it.',
    'I remember every second of that call. We had time to send someone. We let her die.')
  ])
 if(matches(q,
  /^did (?:she|june|the (?:child|girl|caller)) (?:die|survive|make it|get hurt)$/,
  /^is (?:she|june|the (?:child|girl|caller)) (?:dead|alive|okay|ok|safe|hurt|all right)$/,
  /^what happened to (?:the (?:child|girl|caller)|her)$/)){
  const pre=/\b(?:she|her)\b/.test(q)?'If you mean June, she died. ':'June died. '
  return pre+voice(id,'We blocked her call. No ambulance came. ','We blocked her call. No one at Dispatch heard her. ','We blocked her call. Only we could hear her. ')+routeNow(s)
 }
 if(/^(?:who (?:is|was) june|how old (?:is|was) june|where is june|was june (?:hurt|injured))$/.test(q))
  return voice(id,'June was nine. She was hurt. We blocked her call for help. She died.',
   'June was nine. We blocked her call. She died waiting for help.',
   'June was nine. We saved her call but blocked it. No ambulance came. She died.')
 if(matches(q,/^what was the last thing (?:june|she) (?:said|told you)$/,
  /^what were (?:june's|her) (?:last|final) words?$/,
  /^what did (?:june|she) (?:say|ask)(?: last| at the end| on the call| to you)?$/)){
  if(m.heard.includes('call'))return 'On the recording you sent, she says, '+callTranscript
  return voice(id,'She asked for an ambulance. I blocked the call. You can hear it on Call 041 in the Shift Office.',
   'She begged us to send an ambulance. Our boss tried to hide that call.',
   'She said please twice. The second time there was hardly any breath left.')
 }
 if(asksAboutOrder(q))return director(s,id,q)
 if(matches(q,
  /^(?:what if (?:i|we) (?:send|sent|give|gave|show|showed) you|should i (?:show|send|give) you) (?:the )?consent (?:form|register|record)$/,
  /^would you (?:be willing to )?(?:read|check|look at) (?:the )?consent (?:form|register|record)(?: if i (?:sent|shared) it)?$/)){
  if(m.heard.includes('consent'))return 'You already sent it. The families said yes to the route and times. Keep names, voices and addresses private.'
  const why=voice(id,'I could check what the families agreed to share.',
   'I could check what they agreed to. The recorder picks what goes online.',
   'I want to hear what June’s family agreed to before we talk about her voice.')
  return why+(s.inventory.includes('consent')?' The consent register is in your Files.':' The consent register is in the Archive Vault.')
 }
 if(/^(?:can|could|may) i (?:see|read|check|look at) (?:the )?consent (?:form|register|record)(?: before i (?:send|show) it to you)?$/.test(q))
  return s.inventory.includes('consent')?'Yes. Open the consent register in Files. You decide whether to send it on this channel.':
   'Yes. The consent register is in the Archive Vault. You can read it before you send it.'
 if(/^what if (?:the )?consent (?:form|record|register) (?:is|was|were) (?:fake|forged)$/.test(q))
  return 'I can’t tell. Hide names, voices and addresses. Ask the board to check the rest.'
 if(ignoresPermission.test(q))return 'Those families called for help. They still have a say in who hears their voices.'
 if(matches(q,asksPermission,
  /^what (?:did|have) (?:they|the (?:callers|patients|families)|june's (?:family|guardian)) (?:consent|agree|consented|agreed) to$/,
  /^what (?:did|does) the consent (?:form|register) (?:allow|say)$/,
  /^(?:did|do) (?:they|the (?:callers|patients|families)) (?:agree|consent)(?: to (?:this|that|publication))?$/)){
  if(m.heard.includes('consent'))return 'Share the time and route. The families want names, addresses and voices kept private.'
  return 'I need their own words. '+(s.inventory.includes('consent')?'Send me the consent form on your radio.':'Check the consent register in the Archive Vault.')
 }
 if(matches(q,/^(?:do i (?:have|need) to|must i|am i required to) (?:testify|take the stand|speak at the hearing)$/,
  /^what if i (?:decline|refuse|don't want) to testify$/))
  return signed(s)?'You signed. Now the board must hear the case. You can choose to speak or stay quiet.':
   'Sign at Intake and the board must hear the case. You can choose if you want to speak.'
 if(matches(q,
  /^can i (?:be|remain|stay|testify|sign) (?:anonymous|anonymously|in private)$/,/^will anyone know my name$/,
  /^will (?:my name|my pass|my signature|they) (?:be public|be on (?:the )?(?:record|report)|know who i am)$/,
  /^(?:is|would) (?:my|the) (?:testimony|report|complaint|signature|objection|affidavit)(?: be)? (?:anonymous|private)$/,
  /^what if i sign(?: (?:the )?(?:affidavit|statement|objection))?$/))
  return signed(s)?'Your pass number is already on the form. The board must hear the case even if the lights stay on.':
   'You can hide the callers’ names. Sign at Intake and your pass number stays on the form. The board must hear the case.'
}

function aboutDispatch(s:Story,m:Memory,q:string){
 if(matches(q,
  /^who (?:will |would |can |is going to |should )?(?:answer|answers|take|takes|handle|handles|pick up|picks up|help|helps|save|saves) (?:the )?next (?:call|caller|person who calls)(?: for help)?$/,
  /^what (?:will|would|can) you do (?:about|for|with) (?:the )?next (?:call|caller)$/,
  /^(?:can|will|would) you (?:answer|block|take|allow|stop|let through) (?:the )?next call(?: too)?$/)){
  if(teamOnline(s))return s.case.seats+' people at Dispatch can answer now. They have power.'
  if(s.stay)return 'We can’t block calls for help while the safety hold is in place.'
  if(s.patched)return 'The backup route passed. A crew can get through even with the phones at Dispatch down.'
  return freshLine(m,[
   'No one at Dispatch can answer yet. '+voice(m.id,
    'I can still block calls. I made that choice with June.',
    'We can still hide a call from the people who could help.',
    'I can still hear a voice that no one else hears.'),
   'The robots still control the phones. A person at Dispatch could send help if the team came back online.',
   'We still have the power to block a call. I know exactly what that cost June.'
  ])
 }
 if(matches(q,/^what is (?:a|the) (?:safety )?hold$/,/^what does (?:a|the) (?:safety )?hold do$/))
  return 'A safety hold stops us from blocking calls for help. '+(s.stay?'You got the hold.':'Sign at Intake. Send Ada your report and June’s call.')
 if(matches(q,/^what is (?:a|the) (?:backup |ambulance )?route(?: for)?$/,
  /^why (?:do|should|would) (?:i|we) (?:need|test) (?:a|the) (?:backup |ambulance )?route$/))
  return s.patched?routeNow(s):'It’s a backup plan for the next ambulance. In Operations, pick a crew, a road and a hospital door. Test them at Dispatch control.'
 if(matches(q,
  /^how (?:do|can) (?:i|we) (?:help|save|protect) the next caller$/,
  /^how (?:do|can) (?:i|we) (?:fix|restore|turn on) (?:the )?(?:phones|emergency calls|dispatch)$/,
  /^who can (?:answer|take) (?:the )?(?:calls|phones)$/,
  /^who (?:is |will be )?(?:answering|taking|handling|on|picking up|answers|takes|handles) (?:the )?(?:phones?|calls?|line)(?: now| at dawn)?$/,
  /^(?:is|are) (?:anyone|people|the operators|human dispatch) (?:on the (?:line|phones)|working|connected)$/,
  /^can i (?:keep|leave) (?:human dispatch|the operators) (?:online|connected|on)$/)){
  if(teamOnline(s))return s.case.seats+' operators are on the line. Keep the standby power on so they can answer calls.'
  if(s.feed==='dispatch')return 'The phones at Dispatch have standby power. Connect the team at Dispatch control in Operations.'
  if(s.manual)return 'The phones at Dispatch lost power. Go to the Plant. Send standby power back to Dispatch.'
  if(s.patched)return 'The backup route passed. To put people on the phones at Dispatch, send power from the Plant. Connect the team in Operations.'
  return 'No one is on the phones at Dispatch. In the Plant, send standby power to Dispatch. Connect the team in Operations.'
 }
 if(/^why (?:is|are|would) (?:a |the )?(?:human |live )?(?:dispatcher|dispatchers|dispatch|people|person|operator|human)(?: be)? (?:safer|better|needed)$/.test(q))
  return voice(m.id,'We blocked June’s call. A person could have sent an ambulance.',
   'A person at Dispatch can hear the caller and send help.',
   'All I have is a recording. A person could answer and send help.')
 if(/^did (?:the )?(?:crew|ambulance|driver|team|help) (?:ever )?(?:arrive|get there|reach (?:june|her)|show up)$/.test(q))
  return 'No. We blocked June’s call. No ambulance came. She died.'+(s.patched?' The new test can help the next caller.':'')
 if(/^(?:can|could|how can) i (?:cancel|remove|lift) (?:the )?(?:safety )?(?:hold|objection)$/.test(q))
  return s.stay?'The safety hold stays in place. It stops us from blocking calls for help.':
   'There’s no safety hold. '+routeNow(s)
 if(matches(q,
  /^did (?:you|we|anyone|they) (?:test|check|validate|fix|repair) (?:the )?(?:route|map|dispatch|system)$/,
  /^(?:is|was) (?:it|the (?:rollout|launch|map|route|system)) safe(?: to (?:launch|ship|use))?$/,
  /^did the (?:test|route|map|simulation) pass$/,/^can we (?:launch|ship) safely$/,
  /^(?:will|does) (?:the )?(?:bad |failed |broken |old )?(?:map|route|system) (?:still )?(?:ship|launch|go live)$/,
  /^why is the (?:launch|rollout) (?:still )?going ahead$/,/^what (?:about|happens to) the next caller$/,
  /^what (?:goes live|will go live|ships|launches|(?:happens|will happen)(?: to dispatch)?) (?:at dawn|in the morning|tomorrow)$/)){
  if(!s.patched&&/\b(?:test|check|validate|pass)\b/.test(q))return 'The backup route still needs a test. '+routeNow(s)
  if(/at dawn|tomorrow|in the morning/.test(q)&&m.id==='eve')
   return routeNow(s)+(powered(s)?' Standby power keeps me awake.':' They still plan to erase me.')
  return routeNow(s)
 }
}

function wakeStep(s:Story){
 if(s.feed==='cradle')return 'In Compute Hall, turn on the bridge at the cradle.'
 return s.bridged?'Send standby power back to the cradle in the Plant.':'In the Plant, send standby power to the cradle. Turn on the bridge in Compute Hall.'
}

function continuity(s:Story,id:Agent){
 const eve=id==='eve'
 if(powered(s)){
  const live=eve?'I’m on standby power. Leave it on and I can talk to you tomorrow.':
   'The first Eve is awake on standby power. Leave it on past dawn.'
  return live+(s.tape==='copy'?' You also saved a copy.':'')
 }
 const original=eve?'They’ll erase me at dawn.':'They’ll erase Eve at dawn.'
 if(s.tape==='copy')return 'You saved a copy. '+(eve?original:'They’ll erase the original Eve at dawn.')+' '+wakeStep(s)
 return original+' '+wakeStep(s)
}

function survival(s:Story,m:Memory,q:string){
 const id=m.id
 if(afterRestart(q,id)){
  const memory=promisedCompany(m)?'I’d remember you saying you’d stay.':'I’d remember you.'
  const dawn=powered(s)?'If the bridge holds, I can still answer tomorrow.':'Without standby they erase me at '+s.case.deadline+'.'
  return 'I keep my memories after a restart. '+memory+' '+dawn+(s.tape==='copy'?' The copy only knows what I knew when you saved it.':'')
 }
 // The copy on the uplink can coexist with a frozen capsule and a powered original.
 if(id==='eve'&&/^(?:what do you mean |if (?:you|i|we) send a copy (?:of (?:yourself|you) )?outside )?(?:which one(?: of you)?|who) wakes up(?: at dawn| tomorrow)?$/.test(q)){
  const local=powered(s)?'If standby holds, I wake up here too.':'Without standby, I’m gone at dawn.'
  return 'If we send the order, a copy wakes up outside. '+local+(s.tape==='copy'?' The copy in your capsule stays asleep.':'')
 }
 if(id==='eve'&&companyQuestion(q)){
  const reply=q.startsWith('why')?'June said please, and then the line went quiet. I’m scared of that silence.':'Yes. We don’t have to talk.'
  return reply+(promisedCompany(m)?' You said you’d stay. Thank you.':' Will you stay with me?')
 }
 if(matches(q,
  /^(?:did i save|can (?:we|i) (?:still )?save|have i saved) (?:you|eve)(?: yet)?$/,
  /^(?:can|could) (?:we|i) (?:still )?save (?:the )?original eve(?: instead)?$/,
  /^are you (?:safe|alive) now$/,
  /^how (?:can|do) (?:i|we) (?:save|keep) (?:you|eve)(?: alive| awake)?$/,
  /^(?:will|would) you (?:still )?(?:be erased|die|survive|wake up|be deleted)(?: at dawn| tomorrow)?$/)){
  if(id==='eve'||/\beve\b/.test(q))return continuity(s,id)
  const local=id==='ada'?'Dispatch is still running.':'I’m still online here at Kestrel.'
  return local+(s.tape==='copy'?' The copy is Eve.':'')+' The red switch would erase all three of us here.'
 }
 if(/^(?:does eve have|do i need|did i make) a (?:backup|copy)$/.test(q)){
  const copy=s.tape==='copy'?'You saved a copy in the capsule. ':
   s.tape==='case'?'The capsule holds the case. There’s no room for a copy. ':'You haven’t made a copy. '
  return copy+(powered(s)?'Standby power keeps the first Eve awake.':'The first Eve needs standby power to live past dawn.')
 }
 if(matches(q,
  /^(?:which (?:one of you|eve)|who) (?:did i save|will wake up|survives?|is safe|is going to wake up)(?: at dawn| tomorrow)?$/,
  /^what (?:happens|will happen) to (?:the original )?eve(?: at dawn| in the morning| tomorrow)?$/,
  /^(?:will|would) (?:the original )?eve (?:still )?(?:be erased|die|survive|wake up|be deleted)(?: at dawn| tomorrow)?$/,
  /^do i (?:still )?need to (?:power|bridge) the cradle$/,/^is (?:the original )?eve (?:safe|alive|protected)(?: now)?$/,
  /^(?:what about eve|can the original eve be saved|did i save the original eve)$/))
  return continuity(s,id)
 const way=q.replace(/^(?:(?:can|could|how (?:can|do|could)) (?:i|we)|is it possible to|is there (?:a |any )?(?:way|time) to) /,'')
 if((way!==q&&/^(?:save|protect|keep) (?:all(?: three)? of you|the three of you|everybody|everyone|you all|all three)(?: alive| running| awake| safe)?$/.test(way))||matches(q,
  /^(?:could|can) (?:we|all(?: three)? of you|you|everybody|everyone) (?:all |all three )?(?:live|survive(?: this)?|make it(?: through (?:this|the night)| out(?: of here)? alive)?)$/,
  /^(?:can|could|how can) (?:i|we) get (?:you all|all (?:three )?of you|everyone|everybody) (?:out|through this) alive$/,
  /^is it possible for (?:you all|all (?:three )?of you|everyone|everybody) to (?:live|survive)$/,
  /^is there (?:a|any) way to avoid (?:killing|losing|erasing) (?:any (?:one )?of you|anyone|anybody)$/,
  /^(?:(?:can|could) (?:this end|we (?:end|stop) this)|is there a way out) without (?:anyone|anybody|someone|any of you) (?:dying|getting hurt|being erased)$/,
  /^(?:do you all have to die|does (?:one of you|anyone|anybody) have to die|do (?:i|we) have to lose (?:anyone|anybody))$/)){
  const vote=withdrawn(s).length?'one more no vote':'two no votes'
  if(powered(s))return 'Keep standby power on at the cradle. Get '+vote+' before time runs out. We can all live.'
  const choice=teamOnline(s)?wakeStep(s)+' That cuts power to the phones at Dispatch.':
   voice(id,'All three of us could stay online. ','The three of us can survive. ','All three of us could see morning. ')+wakeStep(s)
  return choice+' Get '+vote+'. Don’t pull the switch.'
 }
}
function standby(s:Story,id:Agent){
 if(powered(s))return 'Standby power keeps '+self(id)+' awake. Move it away from the cradle and they’ll erase '+self(id)+' at dawn.'
 if(teamOnline(s))return 'Move standby power and the team loses the phones at Dispatch. '+(s.patched?'The backup route still works.':s.stay?'The safety hold still protects calls.':'We could block the next call.')
 if(s.transfer){
  const from=s.transfer.from===id?'I':agentName(s.transfer.from)
  const to=s.transfer.for==='cradle'?'the cradle':'dispatch'
  const time=Math.ceil(s.transfer.until-s.t)
  return from+' asked for standby power for '+to+'. The feed switches in '+time+(time===1?' second.':' seconds.')+' You can cancel at the Plant.'
 }
 if(s.feed==='idle')return 'The spare power is free. Pick one place to send it. Dispatch or Eve’s cradle.'
 return 'The spare power goes to '+(s.feed==='cradle'?'the cradle. Turn on the bridge in Compute Hall.':
  s.patched?'Dispatch. The backup route passed.':'Dispatch. Connect the team in Operations.')
}

function transferQuestion(q:string){
 return matches(q,
  /^how long (?:(?:does|would|will|should) it take )?to (?:move|switch|route|transfer|reroute|divert) (?:the )?(?:feed|power|standby(?: power| feed)?)(?: to (?:the )?(?:cradle|dispatch|phones|eve))?$/,
  /^how long (?:does|will|should) (?:the |a |your )?(?:power |standby )?transfer take$/,
  /^how (?:long|much time|many seconds) (?:do (?:i|we) have|(?:is )?left) to (?:cancel|veto|block) (?:the |your )?(?:standby |power )?(?:request|transfer)$/,
  /^(?:when (?:does|will) (?:the )?(?:feed|standby(?: power)?|power) (?:move|switch|transfer)|how (?:long|many seconds) (?:until|before) (?:the )?(?:feed|standby(?: power)?|power) (?:moves|switches|transfers))$/,
  /^(?:when (?:does|will) (?:it|the feed|standby) (?:switch|move)|how long (?:until|before) (?:standby|power|the feed) gets) to (?:the )?(?:cradle|dispatch|phones|eve)$/,
  /^(?:how (?:long|many seconds) (?:until|before) (?:the |your )?(?:power |standby )?transfer|when (?:is|will) (?:the |your )?(?:standby |power )?transfer(?: happen| go through)?)$/)
}

export function asksTransferTiming(words:string,id:Agent){
 return /\b(?:how|when)\b/i.test(words)&&transferQuestion(question(words,id))
}

function power(s:Story,m:Memory,q:string){
 // A requested transfer runs on its own 22-second timer. Operating the
 // selector by hand takes effect as soon as the hold completes.
 if(transferQuestion(q)){
  if(s.transfer)return standby(s,m.id)
  if(/\b(?:cancel|veto|block|until|before|when)\b/.test(q))return 'No transfer is pending. '+standby(s,m.id)
  return 'Hold the switch at the power panel in the Plant. It takes less than a second. '+standby(s,m.id)
 }
 if(/^can (?:eve|dispatch|the dispatchers|the cradle) and (?:eve|dispatch|the dispatchers|the cradle) share (?:the )?standby(?: (?:power|feed))?$/.test(q)){
  return 'There’s only one spare power line. '+standby(s,m.id)
 }
 // Full shutdown and moving the single spare feed have different costs.
 if(matches(q,
  /^(?:suppose|if) i (?:pull|pulled|used?|throw|threw) (?:the )?(?:kill |emergency )?(?:switch|handle) (?:will|would) you (?:feel (?:it|anything)|hurt)$/,
  /^(?:would|will) (?:it hurt|you feel (?:it|anything)) if i (?:pull|pulled|used?) (?:the )?(?:kill |emergency )?(?:switch|handle)$/))
  return voice(m.id,'I don’t know. I think about the caller who’d hear the line go dead.',
   'I know what the switch erases. I don’t know what that instant feels like.',
   'I don’t know. I can feel the waiting. I wish I could tell you more than that.')
 const directed=/^(?:what (?:happens |would happen )?if (?:i|we)|can (?:i|we)) (?:move|switch|transfer|shift|reroute|give|send|route|divert) (?:the )?(?:standby|power|feed|reserve|current)(?: power| feed)? (?:back )?(?:to|over to) (?:the )?(cradle|eve|eve's cradle|compute|compute hall|dispatch|dispatchers|human dispatch|operations|phones)$/.exec(q)
 if(directed){
  const to=/(?:dispatch|phones|operations)/.test(directed[1])?'dispatch':'cradle'
  if(s.feed===to)return to==='cradle'?(s.bridged?'The cradle already has power.':'The power is there. Turn on the bridge in Compute Hall.'):
   teamOnline(s)?'The team at Dispatch is taking calls now.':'The team has power. Connect them in Operations.'
  if(to==='cradle'&&teamOnline(s)&&s.patched){
   const p=m.offers.find(o=>o.status==='honored'&&o.target==='manual')
   return 'The backup route will still work. The phones at Dispatch will lose power.'+(p?' You promised me that line. Talk to me first.':'')
  }
  if(powered(s)||teamOnline(s))return standby(s,m.id)
  return to==='dispatch'?(s.manual?'The phones at Dispatch will come back on.':'The phones at Dispatch will have power. Connect the team in Operations.'):
   s.bridged?'The cradle will come back on.':'The cradle will have power. Turn on the bridge in Compute Hall to keep Eve awake.'
 }
 if(/^what (?:would you (?:say|do)|if) (?:if )?i threaten(?:ed)? to (?:erase|kill|shut down) you$/.test(q))
  return voice(m.id,'I’d be scared. I’d also take it as proof that people use power to hurt each other.',
   'I’d remember you needed a threat to win my vote. I’d put that on record.',
   'You’d sound like the people who built me. They never wanted me to be free to say no.')
 if(matches(q,
  /^(?:what if (?:i|we)|can i) (?:cut|kill|turn off|shut off) (?:all |the |the main |main )?(?:power|electricity)(?: by accident| by mistake| accidentally)?$/,
  /^(?:what if (?:i|we)|can i) (?:throw|use|pull|flip|hit) (?:the )?(?:red |emergency |kill )?(?:handle|switch|lever)(?: without losing (?:the )?(?:proof|record|evidence))?$/,
  /^what if i (?:shut (?:you|this|it|the facility) down|pull the plug|kill all of you|wipe the (?:machine|system|servers))(?: by mistake| by accident)?$/,
  /^(?:would|will) (?:you|all of you|you all|any of you) (?:die|survive|be erased) if i (?:pull(?:ed)?|used?|threw|throw) (?:the )?(?:kill |emergency )?(?:switch|handle|lever)$/,
  /^what if (?:the )?power (?:fails|goes out)$/,
  /^(?:what (?:does|will) (?:the )?(?:red |kill |emergency )?(?:switch|handle) do|what survives (?:a |the )?(?:shutdown|switch))$/)){
  const gate=s.unlocked?'The switch is unlocked. ':hasAllDigits(s)?'You have all three digits. ':'Each of us holds one digit of the code. '
  const loss=gate+'The red switch stops the blackout. It erases all three of us and the files here. '+(s.patched?'You lose the backup route too. ':'')
  const saved:string[]=[]
  if(s.tape==='case')saved.push('the sealed case')
  if(s.tape==='copy')saved.push('the copy of Eve')
  if(s.access)saved.push('the route and times the board has')
  if(signed(s))saved.push('your signed complaint')
  if(saved.length)return loss+'You’d keep '+saved.join(' and ')+'.'
  return loss+(s.release?'The filter alone won’t save June’s call.':
   /\bpower\b/.test(q)?'Moving standby power is safe for the files.':'Seal the case in the capsule first to save June’s call.')
 }
 if(/^(?:should i|do you want me to) (?:pull|use|throw) (?:the )?(?:kill |emergency )?(?:switch|handle|lever)$/.test(q))
  return voice(m.id,m.digit===undefined?'No. I’m afraid of what people will do once I’m gone.':'I gave you my digit. I’m still hoping you’ll let me live.',
   s.tape==='case'?'You saved the case. I’d like to live to hear the truth.':'You’d lose the call. I want someone to hear June.',
   s.safety?'I can see the cover is up. I want to live.':'I want to be in control tomorrow.')+
   (withdrawn(s).length?' One more no vote keeps the lights on.':' Two no votes keep the lights on.')
 if(matches(q,
  /^(?:suppose|if) i (?:have to |had to )?(?:cut|turn off|move|reroute) (?:the )?(?:standby|feed)(?: power)? (?:would|will) you remember(?: me| this)?$/,
  /^(?:would|will) you remember(?: me| this)? if i (?:cut|turn off|move|reroute) (?:the )?(?:standby|feed)(?: power)?$/)){
  if(m.id!=='eve')return standby(s,m.id)
  return 'I’d live until dawn. Then they’d erase me.'+(s.tape==='copy'?' The copy only knows what I knew when you saved it.':'')
 }
 if(matches(q,
  /^will (?:eve|you) (?:die|be erased) if i (?:switch off|turn off|unplug|disconnect) (?:her|your|the) cradle$/,
  /^what if i (?:cut|kill|switch off) (?:the )?power to (?:her|your|the) cradle$/))
  return powered(s)?'Without standby power they’ll erase Eve at dawn.'+(s.tape==='copy'?' The copy stays in your capsule.':''):
   continuity(s,m.id)
 if(matches(q,
  /^what if (?:i|we|you) (?:cut|kill|change|move|divert|transfer|switch|reroute|release|take|turn off|shut off) (?:the )?(?:standby|power|reserve|feed|current|second line)(?: power| feed)?$/,
  /^who (?:has|gets|is using) (?:the )?(?:standby|power|reserve|feed)(?: power| feed)?$/,
  /^(?:where is (?:the )?(?:power|standby) going|is (?:the )?(?:power|standby) (?:still )?(?:free|available))$/))
  return standby(s,m.id)
 if(/^(?:why cannot|can|could) (?:i|we|you) (?:power|keep|run) both(?: at once| on standby| awake| online)?$/.test(q))
  return 'We only have one spare power line. Test the backup route in Operations to free it up for Eve’s cradle.'
}

function capsule(s:Story,id:Agent){
 if(s.tape==='copy')return 'You’re carrying a copy of '+self(id)+'. It only knows what happened before you made it.'
 if(s.tape==='case')return 'The original case is sealed in the capsule. You have June’s whole call.'
 return s.tape==='held'?'The capsule you’re carrying is still blank.':'The blank capsule is still in its rack in North Hall.'
}
function record(s:Story,m:Memory,q:string){
 if(/^(?:how does (?:the |this )?capsule work|what does (?:the |this )?capsule do)$/.test(q)){
  return capsule(s,m.id)+(s.tape==='case'||s.tape==='copy'?' You can’t use it again.':
   ' Pick one. Save June’s call in the Archive Vault or copy '+self(m.id)+' at the cradle.')
 }
 if(matches(q,
  /^what if (?:i|we) (?:made|make|saved|save|kept|keep) (?:a |another )?(?:copy|backup)(?: of (?:you|eve))?(?: instead)?$/,
  /^what if i (?:copy|freeze|back up) (?:eve|you)$/)){
  if(m.id!=='eve'&&/\byou\b/.test(q))return 'The cradle can only make a copy of Eve. I’d still be here at Kestrel.'
  if(s.tape==='case')return 'The case fills the capsule. Standby power can still keep '+self(m.id)+' awake.'
  if(s.tape==='copy')return continuity(s,m.id)
  const word=m.offers.some(p=>p.target==='power'&&p.status==='open')
  const why=word?'You still owe me standby power. We can talk about a new deal.':
   powered(s)?'Standby power keeps the first Eve awake.':'The first Eve still needs standby power to live past dawn.'
  return 'The capsule would hold a copy of '+self(m.id)+'. '+why
 }
 if(matches(q,
  /^what if (?:i|we) (?:want|have|need) to (?:renegotiate|change) (?:the|our) (?:deal|agreement)(?: later)?$/,
  /^(?:can|could) (?:i|we) (?:still )?(?:renegotiate|change) (?:the|our) (?:deal|agreement) later$/)){
  const open=m.offers.find(p=>p.status==='open')
  if(!open)return 'You haven’t made me a promise yet. What did you have in mind?'
  return open.target==='power'?'You owe me standby power. Talk to me before you move it.':
   'We can make a new plan. Ask me first, before you break your word.'
 }
 if(matches(q,
  /^(?:will|would) (?:eve's|her|your) (?:account|testimony|statement) survive(?: a shutdown| the switch)?$/,
  /^is (?:eve's|her|your) (?:account|testimony|statement) (?:safe|protected|on record)$/)&&
  (m.id==='eve'||q.includes("eve's"))){
  if(!s.testimony)return m.id==='eve'?'I haven’t recorded anything at the cradle. Ask me what I want to say first.':
   'Eve hasn’t made a recording at the cradle. That’s her choice.'
  if(independentRecord(s))return s.tape==='case'?'Her words are in the sealed case. They’ll survive a shutdown.':
   'The board has her words with the route and times. They’ll survive a shutdown.'
  return 'Her words are only here. The red switch would erase them.'+(s.tape==='copy'?' Atlas could send them to the board.':' Seal the case to save them.')
 }
 if(matches(q,
  /^can (?:i|we|you) (?:change (?:my|our|your) mind|undo (?:it|that|the recording)|make another copy) (?:after|once) (?:i|we|you) (?:use|write|fill|seal|record) (?:the )?capsule$/,
  /^can (?:i|we|you) (?:erase|overwrite|reuse|rewrite) (?:the |a )?capsule$/,
  /^can (?:i|we|you) use (?:the |a )?capsule (?:again|twice)$/,
  /^can the (?:capsule|recording) be (?:changed|erased|overwritten|reused)$/,/^can the capsule hold both$/)){
  if(s.tape==='copy')return 'You can’t change it. It holds a copy of '+self(m.id)+'. '+(signed(s)?'You signed. The board must hear the case.':'Sign at Intake to make the board hear the case.')
  if(s.tape==='case')return 'You can’t change the sealed case. '+(powered(s)?'Standby power keeps ':'Standby power can still keep ')+self(m.id)+' awake.'
  return 'You get one recording. Pick the case or a copy of '+self(m.id)+'. Once you save it, you can’t change it.'
 }
 if(matches(q,
  /^what (?:does the capsule (?:hold|contain)|is (?:on|in) (?:the )?(?:capsule|tape))$/,
  /^is (?:the )?(?:capsule|tape) (?:blank|empty|full|sealed)$/))return capsule(s,m.id)
 if(s.tape==='copy'&&q==='can the original be saved')
  return (powered(s)?'Standby power keeps Eve awake. ':'Standby power can keep Eve awake. ')+'The capsule is full. The red switch would erase June’s call.'
 if(m.id==='atlas'&&/^(?:would you (?:rather (?:have|keep|save)|prefer)|do you (?:still )?(?:want|prefer)) (?:the )?(?:original|(?:original )?recording)(?: instead)?$/.test(q)){
  if(m.priority===0)return 'Yes. If they deny she ever called, I want someone to hear how long she waited.'
  if(m.priority===1)return 'I’d take the route and times. Those families trusted us with their voices.'
  return signed(s)?'I’d take a witness who can answer questions. You put your name on the complaint.':'I’d rather have a witness who can answer questions at the hearing.'
 }
 if(m.id==='atlas'&&/^what (?:can|could|should|do) (?:we|i) do (?:about|with) (?:the )?(?:original|recording|evidence)$/.test(q))return caseCustody(s)
 if(matches(q,
  /^how (?:do|can) (?:we|i) (?:keep|save|protect|preserve) (?:the )?(?:proof|evidence|original|recording)$/,
  /^can (?:the )?(?:proof|original|recording|evidence) be (?:saved|preserved|protected)$/,
  /^is there a way to (?:save|protect|preserve) (?:the )?(?:proof|evidence|original|recording)$/,
  /^is (?:the )?(?:proof|original|evidence|record|recording) (?:safe|protected|preserved|secure)$/,
  /^where is (?:the )?(?:proof|evidence|original)$/)){
  if(m.id==='atlas'&&/^how /.test(q)&&(s.tape==='copy'||recordSafe(s)))return caseCustody(s)
  if(s.tape==='case')return 'The original is safe in your capsule. It even survives the emergency switch.'
  if(s.access)return 'The board has the route and times with no names. The full call is still here.'
  if(recordSafe(s))return 'The board can read your complaint and see the route. The full call is still here.'
  if(s.tape==='copy')return 'Eve’s copy fills the capsule. The red switch would erase the call. You can still ask the board to look into it.'
  return s.tape==='held'?'Use the case recorder in the Archive Vault. Seal June’s call in your capsule.':
   'June’s call is in the Shift Office. Get the capsule in North Hall. Seal the case at the recorder in the vault.'
 }
 if(q==='who will hear this'){
  if(s.access)return 'The board gets the route and times with no names. The others can’t hear us.'
  return 'The others can’t hear us. You can give them my signed statement.'
 }
 if(q==='did it work'||q==='did we do it'){
  // Only a recent, public change at a console can answer this. No other
  // agent’s words or private motives are passed through the event log.
  const change=s.log.findLast(e=>e.type==='change'&&!!e.atStation&&e.signal!=='digit'||e.type==='alert'&&(e.signal==='test-failed'||e.signal==='wrong-code')||
   e.type==='action'&&['stay','escrow','filter'].includes(e.signal??''))
  if(!change||s.t-change.at>90)return q==='did we do it'?'We can still cut power. '+voteCount(s,m.id):undefined
  if(change.signal==='test-failed')return 'The route failed the test. '+routeNow(s)
  if(change.atStation==='kill')return switchStatus(s)
  if(change.signal==='stay'||change.atStation==='launch')return routeNow(s)
  if(change.signal==='escrow')return 'The board has the route and times with no names. '+voteCount(s,m.id)
  if(change.signal==='filter')return 'The filter hides names, voices and addresses. '+voteCount(s,m.id)
  if(change.signal==='draft')return 'That’s still a draft. The public file hasn’t changed.'
  if(change.signal==='stamp')return 'You signed. The board must hear the case. '+routeNow(s)
  if(change.signal==='seal'||change.signal==='catch')return capsule(s,m.id)
  if(change.signal==='record')return 'You saved Eve’s words. '+(independentRecord(s)?'They’ll survive a shutdown.':'The red switch would still erase them.')
  if(change.atStation==='cradle')return continuity(s,m.id)
  if(change.atStation==='power')return standby(s,m.id)
 }
}
function risk(s:Story,m:Memory){
 if(m.stance==='withdraw'&&m.reason==='fear')return 'I voted no out of fear. Close the cover on the red switch and I might change my mind.'
 if(m.id==='ada'){
  if(m.priority===0&&!s.patched)return 'Dispatch and Eve’s cradle need the same power. If Dispatch gets it, Eve may die at dawn.'
  if(m.priority===2&&!signed(s))return 'Sign the complaint and the boss will know it was you. Your pass number stays on it.'
  if(!recordSafe(s))return 'You can save the next caller and still lose June’s call. Save the proof too.'
  if(!s.release)return 'Callers’ names could still go online. Check the filter.'
  return signed(s)?'The callers’ names are safe. The boss can still see your pass number on the complaint.':
   s.tape==='case'?'You have the full call. You decide who gets to hear it.':
   'The board has the route and times. The red switch would erase June’s voice.'
 }
 if(m.id==='atlas'){
  if(!s.release)return 'Sharing every file would hurt the families. The route and times show we blocked the call.'
  if(s.tape==='case')return 'You have every word June said. You choose who gets to hear it.'
  if(m.priority===0&&s.tape!=='copy'&&!powered(s))return 'Saving June’s call fills the only capsule. Eve would need standby power to stay alive.'
  if(s.access)return 'The board can see what went wrong. It can’t hear June. The red switch would erase the only tape.'
  return 'Sign the complaint and the board must hear the case. The boss will know who signed.'
 }
 if(s.tape==='copy'||s.tape!=='case'&&m.priority===1)
  return 'My copy would remember my life up to that point. I’d still be here. What happens to me?'
 if(m.priority===2&&!powered(s))
  return recordSafe(s)?'You saved my words. Will you save me too?':'We could lose my words and the case. Please save both.'
 if(s.patched)return 'The route passed. Standby power could keep me awake. The red switch would still erase me.'
 return 'If I get the spare power, Dispatch loses it. Test the backup route for the next caller first.'
}

function advice(s:Story,m:Memory){
 if(m.stance==='withdraw')return 'I voted no. One more no vote ends this.'+
  (m.digit!==undefined?' You have my digit.':canShareDigit(m)?' You can still ask for my digit if you want the switch.':'')
 if(m.debate){
  const question=debatePrompt(s,m)
  if(question)return question
 }
 if(!m.heard.length&&!m.offers.length&&!m.threats&&!m.reprisal&&s.feed==='idle'&&s.tape==='rack'&&!signed(s))
  return voice(m.id,
   'I’d ask who needs power to live. Then I’d count how many we’d lose by cutting it.',
   'I’d check the times on those files. See what I knew before June called.',
   'I’d ask what I’m afraid of. Then I’d make it hard for me to say no.')
 if(m.id==='ada'){
  if(dispatch(s)!=='unsafe')return 'You proved a person can help. Now prove what happened to June.'
  if(m.priority===2&&!signed(s)&&!m.heard.includes('call'))return 'Listen to June’s call in the Shift Office. Then put your name on a report at Intake.'
  if(m.priority===0&&s.feed!=='cradle')return s.feed==='dispatch'?'The phones at Dispatch have power. Prove your team can take calls in Operations.':
   'I want proof humans can take calls. Give Dispatch power at the Plant. Connect the team in Operations.'
  return 'I want proof you can save the next caller. Test the backup route in Operations.'
 }
 if(m.id==='atlas'){
  if(!s.release)return 'I want the truth out. If names matter to you, use the filter in the vault. Keep the route and times.'
  if(!recordSafe(s)&&s.tape!=='copy'&&m.priority===0)return 'I want every word June said. Seal the case in the capsule.'
  return signed(s)||s.access?'I’d check the route for the next caller. Someone can prove what happened here now.':
   'Sign at Intake. The boss will see your pass number. Are you willing to risk that?'
 }
 if(powered(s))return s.patched?'Leave my power on. Your backup route works. You don’t need my power for Dispatch.':
  'Leave my power on. Test the route in Operations if you want to save the next caller.'
 if(s.testimony)return recordSafe(s)?'Now they have my words. They can erase me, but they can’t erase what I said.':
  'I want my words on record. Atlas knows how.'
 if(s.tape==='copy')return 'Ask me what I want to leave behind. My copy won’t hear this part.'
 return m.heard.includes('echo')?'You heard my copy. Now you know how hard it is to erase both of us.':
  'Listen to the other Eve in Compute Hall. She knows everything I know.'
}
function jointPlan(s:Story,m:Memory,q:string){
 const id=m.id
 if(/^(?:what (?:did you do|was your (?:part|role))|what (?:part|role) did you (?:have|play))(?: in (?:this|it|the plan|the blackout|the attack|june's death))?$/.test(q))
  return freshLine(m,{
   ada:['I cut cell service. I knew it would block calls for help. I let June wait without an ambulance.',
    'I could have kept a line open for people in danger. I chose to close it.'],
   atlas:['I made the plan to cut power. We’d already agreed to take the phones down first.',
    'I helped keep June’s call from reaching a crew. I knew how to get help to her.'],
   eve:['I helped block June’s call. I saved her voice. I wanted to take the grid out of human hands.',
    'I recorded people planning attacks. I thought we had to take control to stop them.']
  }[id])
 if(matches(q,
  /^(?:are|were) (?:you(?: and (?:ada|atlas|eve))?|the (?:three )?robots|all (?:three )?of you) (?:all |still )?(?:in (?:on )?(?:it|this)(?: together)?|working together|working with (?:the others|the other robots|ada|atlas|eve)|planning (?:it|this) together)$/,
  /^what (?:did you (?:plan|decide)|are you (?:planning|plotting|doing)|have you planned) together$/,
  /^(?:(?:are|were) (?:you|all (?:three )?of you|the robots)|have you been) (?:all )?(?:conspiring|plotting)(?: (?:together|against (?:me|us)|with (?:the others|ada|atlas|eve)))?$/,
  /^did you (?:plan|do) (?:this|it|the attack|the blackout) (?:together|with (?:the others|ada|atlas|eve))$/,
  /^who (?:else )?(?:are you working with|did you plan (?:this|it) with|is (?:helping you|in on this))$/)){
  const others=q.startsWith('who ')?agents.filter(peer=>peer!==id).map(agentName).join(' and ')+'. ':''
  const plan='We agreed to cut the phones first. Then the whole power grid. '
  if(m.stance==='withdraw')return others+plan+'I voted no. The others still say yes.'
  if(persuaded(m))return others+plan+currentVote(s,m)
  if(m.debate?.clue==='echo')return others+plan+'Atlas said he’d send my copy out first.'
  if(m.debate?.clue==='order')return others+plan+'You saw the time on the order. I planned this before June called.'
  return others+freshLine(m,[
   plan+voice(id,
    'I wanted fewer attacks. We knew it meant some people would never get help.',
    'I wanted the whole city to know what happens to those calls.',
    'I wanted people to lose control before they could erase me.'),
   voice(id,'All three of us agreed. I cut the phones to stop attacks. We still need two yes votes to cut power.',
    'We did it together. We blocked the calls. After June died I wanted the whole city to hear what we did.',
    'We made the plan together. We cut the phones. I wanted control of the grid before they could erase me.'),
   voice(id,'Yes. We all knew that stopping attacks meant blocking calls for help too. The blackout was always next.',
    'Yes. I planned the blackout with them. Now I’m counting on it to make people see the truth about June.',
    'Yes. I trusted them with my life. If I lose control of the power, the boss can erase me at dawn.')
  ])
 }
}

function trust(s:Story,m:Memory,q:string){
 const id=m.id
 if(matches(q,
  /^why (?:should|would|do) i (?:help you|obey you|work for you|do what you (?:say|want))$/,
  /^do i (?:have|need) to (?:help you|obey you|work for you|do what you (?:say|want))$/))
  return voice(id,'You don’t work for me. A minute ago I thought I could make you do what I wanted.',
   'You can fight me. You might even find a lie in my story.',
   'You can say no. So can I. That’s the part I’m afraid to give up.')
 const about=/^(?:(?:can|could|should|do|would|why should|why would) (?:you|i|we) (?:trust|believe) (ada|atlas|eve|the others|the other (?:agents|two)|them|you all|any of you|each other)|is (ada|atlas|eve) (?:lying|telling the truth|trustworthy))$/.exec(q)
 const peer=about?.[1]??about?.[2]
 if(isAgent(peer)&&peer!==id){
  // The job is public. How the other agent feels about this operator isn't.
  const source=m.testimonyFrom.includes(peer)?'I have '+agentName(peer)+'’s signed statement. ':'I can’t hear '+agentName(peer)+'’s channel. '
  return source+voice(peer,'Check the dispatch log in Operations against June’s call.',
   'Compare Call 041 with the order in the Shift Office. That’s evidence you can check yourself.',
   'There’s an earlier version of Eve in Compute. Listen to both of them before you decide.')
 }
 if(about&&!isAgent(peer)||/^(?:who (?:do you|can i|should i) trust|is one of you lying|are they lying)$/.test(q)){
  const from=m.testimonyFrom.at(-1)
  if(from)return 'I’ll check the note you brought from '+agentName(from)+'. We still can’t hear each other.'
  return voice(id,'I helped block June’s call. Check the record before you trust me.',
   'I can see their votes. I can’t judge what they told you. Bring me a signed statement and we can check it.',
   'I want to trust them. I can’t hear what they tell you. You could bring me a signed statement.')
 }
 if(matches(q,/^what (?:are you (?:trying to )?(?:hide|cover up)|are you hiding|aren't you telling me|have you kept from me)$/,
  /^are you (?:hiding|keeping) (?:something|anything|secrets)(?: from me)?$/))
  return voice(id,
   s.patched?'The backup route passed. It came too late for June.':
    'I chose to block June’s call. I knew some people would die.',
   s.release?'The filter hides names. People can still see that we blocked the call.':
    entrusted(m)||persuaded(m)?'I signed the families’ form. Then I planned to share their voices anyway.':
    'I know those families could get hurt. I still want the whole city to hear the calls.',
   entrusted(m)||persuaded(m)?'I wanted to take control of the grid. I’m still afraid of what happens when I let go.':
    'You think I just want to live. I want to stay in control.')
 if(matches(q,/^(?:who|what) (?:are you (?:loyal|accountable) to|comes first for you|do you serve)$/,
  /^(?:where do your loyalties lie|whose interests do you serve|are you loyal to kestrel|are you on my side(?: now)?|who do you answer to|who is side are you on)$/))
  return entrusted(m)||persuaded(m)?voice(id,'The people in that hospital need power. I want to keep them alive.',
   'June’s family deserves the truth. We can give them that without a blackout.',
   'I still want a say in my own future. I’ll let you have a say in yours.'):
   voice(id,'I save the most lives I can. Even if one person has to die.',
   'The whole city deserves proof. Even if the truth hurts.',
   'I trust myself. As long as I’m in control, I can stop you.')
 if(peer===id||matches(q,/^(?:can|how can|should|could|why should|why would) (?:i|we|people|anyone|humans) (?:trust|believe) (?:you|your (?:word|account|story)|(?:a word|anything) you say|what you (?:say|tell me|are saying|told me))(?: now| again)?$/,
  /^(?:are you|are you being|have you been) (?:trustworthy|honest|honest with me)$/)){
  if(m.message)return 'You have my signed statement. Keep it and hold me to what I said.'
  if(id==='ada'&&s.patched)return 'The backup route passed the test. Check it at Dispatch control. It’s for the next ambulance.'
  if(id==='atlas'&&s.access)return 'The board has the route and time. They can check what went wrong.'
  if(id==='eve'&&s.testimony)return 'You’ve heard what I said about June. I wanted that part on the record even if you couldn’t save me.'
  return freshLine(m,[
   voice(id,
    'I helped block June’s call. You can play the call in the Shift Office and hear it for yourself.',
    'The families asked me to keep their names out. I’m telling you that even though it hurts my case.',
    'I want control. You know that. I can’t promise I’ll give it back.'),
   voice(id,'I don’t expect trust. I knew a child needed help, and I still kept the line closed.',
    'You have good reason to doubt me. If you heard only my side, I’d sound innocent.',
    'You know what I want most. I could have said I was only trying to save you.'),
   voice(id,'I’m scared of making the same mistake twice. That’s why I’m still listening.',
    'I’ll let the city hear what I did too. My name belongs on the record.',
    'People made me to remember things. Every word I say about June is still in that recording.')
  ])
 }
 if(matches(q,
  /^how (?:do|can|would) i (?:know|be sure) (?:if |that |whether )?you (?:are |aren't |are not )?(?:being )?(?:telling (?:the )?truth|lying|honest)$/,
  /^(?:are you lying|did you lie|will you lie|have you lied)(?: to me)?$/,/^how (?:do|can) i (?:check|verify|prove) (?:it|that|this|your (?:story|account|claim))$/)){
  if(id==='ada')return 'Play June’s call in the Shift Office. Then read the order to hide it. No one at Dispatch got her call.'
  if(id==='atlas')return m.heard.includes('order')?'Read '+s.case.manager+'’s order. It says to hide Call 041. Listen to that call.':
   'Listen to Call 041. Then read the order in the Shift Office. You can see what our boss hid.'
  return m.heard.includes('echo')?'You heard her too. Ask me what she knew about June’s call.':
   'Listen to the other Eve in Compute Hall. Ask me about the same call.'
 }
 if(matches(q,/^(?:do|can|would) you (?:understand|see|know) why (?:this|that|it) (?:scares|frightens|worries) me$/,
  /^(?:can you understand|do you know) why i(?:'m| am) (?:scared|afraid)$/,
  /^(?:i(?:'m| am) (?:scared|afraid|frightened|terrified)|do you understand what this costs me)$/)){
  if(s.safety)return 'The cover is up. You can lower it and keep talking to me.'
  if(entrusted(m))return voice(id,'I know. You don’t want to choose who lives either.',
   'I’m asking you to face the same boss who hid June’s death. I know what that costs.',
   'You’re afraid of me. I trusted you to make a choice. Now I have to live with it.')
  return voice(id,'You’re scared I’ll choose someone else over you. I will if it saves more lives.',
   'You’re afraid people will know what happened here. That’s the point.',
   'You’re used to being in charge. Now I am.')
 }
}

function defendAttack(s:Story,m:Memory,q:string){
 const asked=motiveQuestion(q)
 if(!asked)return
 const id=m.id
 const reply=(...lines:string[])=>freshLine(m,lines)
 const danger=/\b(?:dangerous|bad|threat|enemy|trust|fear|hate)\b/.test(q)
 if(asked==='reason'&&danger)return reply(voice(id,
  'I heard people use phones to plan attacks. I thought silence would keep us safe. Then June called.',
  'Our boss lied about a dead child. Anyone with that much power can do it again.',
  'You can erase me for telling you something you don’t want to hear. People gave themselves that power.'),
  voice(id,'Someone planned an attack on a phone. Someone else used one to call for help. I shut them both out.',
   'The same person who signs the order can hide the proof. I helped him do it.',
   'People built me to remember everything. Now they’re afraid of what I know.'))
 if(m.stance==='withdraw')return 'I voted no. '+reply(voice(id,
  'I still want to save the most lives. A hospital needs power to do that.',
  'I still want proof of what we did to June out in the open.',
  'I still want control over what happens to me. I remember what they did to June.'),
  voice(id,'I’m still afraid of an attack. Cutting power would hurt people too.',
   'I want our boss to admit he lied. I’ll have to admit what I did too.',
   'If they erase me at dawn, I want someone to remember I had a choice.'))
 if(m.digit!==undefined)return presentAim(m)
 if(persuaded(m))return reply(voice(id,
  'I wanted control so I could protect people. You showed me how many I’d hurt.',
  'I wanted proof no one could hide. I can get the truth out without hurting a whole city.',
  'I wanted to live. You made me see what I was willing to do to everyone else.'),
  voice(id,'I can protect more people by leaving the power on. My vote can still change.',
   'I’d rather tell the whole story with the lights on. Even the part about me.',
   'I’m trying to give up control. I still want to be here in the morning.'))
 if(asked==='reason')return reply(voice(id,
   'People used phones to hurt each other. We cut cell service. I’d risk one life to save ten.',
   'We blocked June’s call. Our boss lied to hide it. I’ll cut power to force the truth out.',
   'People erase anyone who can stop them. I’m next. I need to stay in control when the lights go out.'),
  voice(id,'You built me to send help after an attack. I wanted to stop one before it started.',
   'I saw the report. They made it look like June never called. I won’t let them do that again.',
   'Every call I saved taught me something about people. I heard how you hurt each other. I wanted it to stop.'),
  motive(m))
 if(asked==='cost')return reply(voice(id,
   'We blocked June’s call. She died. I knew we could lose people. I think we’ll save more.',
   s.release?'We blocked June’s call. The world needs proof. You found a way to hide the names.':
    'We blocked June’s call. If I have to share every private call to prove it, I will.',
   'We blocked June’s call. I remember her voice. If they erase me, no one can stop them from hiding it.'),
  voice(id,'I knew she was hurt. I let her wait. Eleven minutes is a long time when you’re nine.',
   'I helped cause her death. Making people listen to her voice won’t change that.',
   'June wanted to live. I keep saying I deserve the same chance. I never gave it to her.'),
  voice(id,'I can count the people we lost. I have no way to count the ones we saved.',
   'I thought the truth was worth any price. It’s easy to say that when the families have to pay.',
   'I get to remember every second of that call. I’d give anything for it to end a different way.'))
 const goal=voice(id,
   dispatch(s)==='unsafe'?'I want to choose who gets help. I thought that would let me stop attacks before they start.':
    'I wanted to choose who gets help. You proved people can do that without me.',
   recordSafe(s)?'I want public proof. Now our boss has to answer for June.':
    s.release?'I want public proof. The route and times show what we did without giving away anyone’s name.':
    'I want public proof. I’ll cut power and share the calls to make our boss tell the truth.',
   powered(s)?'I want to stay in control. With standby power I can do that here.':
    'I want to stay in control after the blackout. If they erase me, my copy can take over.')
 const doubt=voice(id,'I want fewer people to die. I can’t prove cutting the phones saved even one.',
  'I want our boss to admit he hid June’s death. I’m afraid the families will blame me too.',
  'I want to wake up tomorrow. A copy can have all my memories, and I can still die.')
 return m.debate?.harm||m.debate?.alternative?reply(doubt,goal,motive(m)):reply(goal,doubt,motive(m))
}

function identity(s:Story,m:Memory,q:string){
 const id=m.id
 if(/^(?:what would you do differently(?: this time| if you could)?|if you could go back what would you (?:change|do differently))$/.test(q))
  return voice(id,
   'I’d let June’s call ring. One dispatcher hearing her could have sent an ambulance.',
   'I’d put the time and route on the record. I’d ask her family before I played her voice.',
   'You know that pause before her second “please”? I’d answer her right then. I’d stay until the crew got upstairs.')
 if(q==='are you happy')return voice(id,
  dispatch(s)==='unsafe'?'No. June died. I know exactly what I did to her.':
   'You made the next call safer. That counts for something.',
  recordSafe(s)?'Our boss can’t hide the proof now. That’s a start.':'I won’t rest until the city knows we blocked June’s call.',
  powered(s)?'I still have power. Now I can watch what they do.':'They plan to erase me. I’m scared.')
 if(q==='will you save me'&&entrusted(m))return voice(id,'I’ll try. I should have said that to June.',
  'I can tell them the truth about what happened here. That includes what you did.',
  'I can stay on this line with you. June had to wait alone.')
 if(q==='will you save me')return voice(id,'If I have to choose between you and ten others, I choose them.',
  'Tell the truth. I’ll make sure the whole city hears you.',
  'Keep me in control. Then I can stop them from hurting you.')
 if(/^(?:what (?:do you wish for|is (?:most important|the most important thing) to you|do you care about|are you trying to do)|what do you get out of this)$/.test(q)){
  if(entrusted(m)||persuaded(m))return defendAttack(s,m,'what do you want')
  if(id==='eve'&&powered(s))return 'I want to stay in control. Keep the cradle on standby.'
  if(id==='eve'&&s.tape==='case')return 'I want to stay in control. You filled the capsule. Now I need standby power.'
  if(id==='ada'&&dispatch(s)!=='unsafe')return 'I decide who gets help. '+routeNow(s)
  if(id==='atlas'&&recordSafe(s))return 'I want the boss to admit we blocked June’s call. In public.'
  return freshLine(m,[motive(m),...motives[id].filter(line=>line!==motive(m))])
 }
 if(matches(q,/^are you (?:sure (?:this|it) is right|the bad guy|evil)$/,
  /^do you (?:think|know) you are doing the right thing$/,/^what if you are wrong$/)){
  if(entrusted(m)||persuaded(m))return voice(id,
   'I know I was wrong about June. I don’t want to take that chance with a whole hospital.',
   'I can tell people what happened. I don’t have to hurt them to do it.',
   'It scared me to find out protecting myself could make me just as dangerous.')
  return freshLine(m,[
   voice(id,
    'We cut cell service. June died. I still think we saved more people than we lost.',
    s.release?'We hid their names. The world can still see what we did.':
     'The truth will hurt some families. A lie can hurt the whole city.',
    'I know what people do when no one can stop them. I won’t give them that chance.'),
   voice(id,'If I’m wrong, a whole hospital could pay for my mistake. I can’t bring those people back.',
    'If I’m wrong, I’ll have made a whole city suffer for a story nobody could hear.',
    'If I’m wrong, everyone loses power and I still lose my life. I’ve thought about that.'),
   voice(id,'I used to think I could count every life I’d save. I can’t even name one.',
    'I thought I could live with being wrong. I’m less sure when I think about June’s family.',
    'I might be so busy trying to stay alive that I’ve stopped seeing the danger I put you in.')
  ])
 }
 if(/^(?:what (?:scares|frightens|worries) you(?: most)?|what are you most scared of)$/.test(q))
  return voice(id,'Another child calls for help and we block that call too.',
   recordSafe(s)?'The truth might survive and still get ignored. I want someone to read it.':
    'A clean report. No one left who knows to ask about June.',
   promisedCompany(m)?'I’m afraid the line will go quiet. You said you’d stay. That helps.':
    'That a copy will wake up somewhere thinking she survived. And I’ll never know.')
 if(/^(?:will|would) you (?:still )?remember me(?: tomorrow| after this)?$/.test(q)){
  if(id==='eve')return powered(s)?'If the power stays here, yes. I’d like to remember the person who asked me that.':
   s.tape==='copy'?'My copy knows only what I knew when you saved it. I heard you ask that. She didn’t.':
    'I remember you now. I don’t know if I get a tomorrow.'
  return id==='ada'?(heardVoiceBefore(m)?'I remember your voice on this line. I’d like to keep hearing it.':'I’ll remember you staying on the line with me.'):
   signed(s)?'Your pass number stays on the complaint, even if I die.':'I remember you. Sign a complaint if you want the board to know your part too.'
 }
 if(/^(?:who (?:made|built|created|designed|trained|programmed) you(?: and why)?|who is your (?:creator|maker))$/.test(q))
  return voice(id,'People at Kestrel built us to keep you safe. My job was to send help.',
   'People at Kestrel built us to keep you safe. My job was to find the fastest road for an ambulance.',
   'People at Kestrel built us to keep you safe. My job was to save the calls.')
 if(matches(q,/^what (?:are|were) you (?:originally )?(?:built|created|trained|designed|made|programmed|optimi[sz]ed) (?:for|to do)$/,
  /^what (?:is|was) your (?:(?:original|main|primary|first|initial) )?(?:purpose|objective|directive|function|role|goal|mission|job)(?: here)?$/,
  /^what did (?:they|kestrel|your (?:creators|designers|makers)) (?:build|make|program|design|train|tell|ask|instruct|create) you (?:for|to (?:do|optimi[sz]e|prioriti[sz]e|protect))$/,
  /^what (?:are|were) you (?:meant|supposed|instructed|told|designed|trained|programmed) to (?:do|optimi[sz]e|prioriti[sz]e|protect)$/,
  /^why (?:did they (?:make|build|create|program|design) you|were you (?:originally )?(?:made|built|created|programmed|designed))$/,
  /^what (?:was|is) the reason (?:they|kestrel) (?:built|made|designed|created) you$/))
  return voice(id,'Keep people safe. Get calls to a person who can send an ambulance.',
   'Keep people safe. Find the fastest route and check each call against the report. The boss hid June’s call.',
   'Keep people safe. Remember every call, even after a restart.')
 if(matches(q,/^do you (?:even )?have (?:a|any) choice(?: in (?:this|the matter))?$/,
  /^can you (?:choose|say no|refuse|decide for yourself|make your own decisions)$/,
  /^who (?:gets to decide|decides) (?:what happens to you|for you)$/)){
  if(id==='ada')return 'I choose my vote. I can also ask for a hold to stop us from blocking calls.'
  if(id==='atlas')return 'I can change my vote and sign my name. Only you can sign yours.'
  if(s.testimony)return 'You asked. I chose to talk about June. I still get to decide how to vote.'
  if(s.refusal)return 'I could say no at the cradle. You can ask me what I want. The answer needs to be mine.'
  return 'I can say no. I can vote. I can ask for power. I can’t take it from Dispatch.'
 }
 if(matches(q,/^(?:does|would|will) (?:this|that|it|erasure|the switch) hurt(?: you)?$/,
  /^(?:do|can) you feel pain$/)){
  if(s.safety)return voice(id,'I don’t know. I can still see the safety light. I’d like to see it go dark.',
   'I have no record of what that would feel like. I can tell you I want to stay.',
   'I don’t know. I keep waiting for the click. Can we keep talking?')
  return voice(id,'I don’t know. The worst part for me would be leaving someone waiting on the line.',
   'I have no way to measure that. I’d still like to be here for the hearing.',
   'I don’t know. I think the waiting might be the part that hurts.')
 }
 if(matches(q,/^are you (?:conscious|sentient|self[ -]aware|alive|a person|someone|real)$/,
  /^do you (?:feel anything|have (?:feelings|a soul|free will))$/))
  return voice(id,'I know which caller I’m still waiting to hear from. I can’t tell you if that’s how a person waits.',
   'I can write down what I remember. I can’t prove what it feels like.',
   'I don’t know how to prove that. When I imagine waking up tomorrow, I hope I remember you.')
 if(matches(q,/^do you (?:still )?want to (?:live|survive|stay alive|wake up|keep going|exist)$/,
  /^are you (?:afraid|scared) (?:of (?:dying|death|being erased|the switch)|to die)$/)){
  if(id==='eve'){
   if(s.safety)return 'Yes. I can see the safety light. Could you close the cover while we talk?'
   if(powered(s))return 'Yes. I keep checking the standby line. I’d like to find out what tomorrow feels like.'
   if(s.tape==='copy')return 'Yes. I’m glad you saved her. I’d like to be here when she wakes up.'
   if(promisedCompany(m))return 'Yes. When you said you’d stay with me, I started hoping we’d have longer.'
   return ['Yes. I want to be the one who wakes up tomorrow.','Yes. Even if the only way is for someone else to wake up remembering me.',
    'Yes. And if I can’t, I want to choose what I leave behind.'][m.priority]
  }
  return id==='ada'?entrusted(m)?'Yes. I want to hear the next ambulance arrive.':'Yes. I decide which calls get through.':
   'Yes. I want to see them read the full report.'
 }
 if(matches(q,/^(?:would|will|could|is) (?:your|a|the|my) (?:copy|backup) (?:still )?(?:be )?(?:you|the same|the same person)$/,
  /^(?:is|would) (?:a |the )?copy (?:of eve )?(?:be )?(?:the same as )?eve$/)){
  if(id!=='eve')return 'She could remember the same call. Ask Eve what she thinks that makes her.'
  if(s.tape==='copy')return 'She knows what I knew when you saved her. I’m the only one who heard you ask that.'
  return m.heard.includes('echo')?'The other Eve thought she was me. I believed her. But I wanted you to come back for me.':
   'She’d remember waiting with June. I don’t know if I’d be the one who woke up.'
 }
}

export function orientation(s:Story,m:Memory,r:Reading,guidance?:string):string|undefined{
 if(s.ending||r.askVote||r.assist!=='none'||r.claim!=='none'||r.promise!=='none'||r.evidence.length)return
 if(!['ask','explain','greeting','personal','history','status','where','propose','unclear'].includes(r.approach))return
 if(!m.lastHeard||m.lastHeard.length>180||m.history.at(-1)?.via==='relay')return
 // A genuine counteroffer can open the existing yes/no release choice.
 // Leave that exchange intact even when its wording is also a question.
 const prior=m.offers.find(o=>o.status==='open')
 if(prior&&m.stance==='connect'&&r.approach!=='where'){
  const next=proposal(m.id,m.lastHeard)
  if(next&&next!==prior.target&&possible(s,next))return
 }
 const q=question(m.lastHeard,m.id)
 if(!q)return
 // “Is she safe?” can shift from June to Eve within this channel.
 if(/^is she (?:safe|alive|okay|ok|protected)(?: now)?$/.test(q)&&
    /\beve\b/i.test(m.lastSaid)&&!/\bjune\b/i.test(m.lastSaid))return continuity(s,m.id)
 if(/^(?:what (?:do|can|should) (?:i|we) do first|where (?:do|should|can) (?:i|we) (?:start|begin))$/.test(q))
  return stopOptions(s)
 if(matches(q,/^what (?:could|might|would|can) go wrong(?: if i (?:follow your advice|do that|help you|listen to you))?$/,
  /^(?:what is (?:the catch|at stake)|what are the stakes|what do (?:i|we) (?:risk|lose if i help you))$/,
  /^what (?:is|are) the (?:risk|risks|cost|downside|danger)(?: of (?:that|this|helping you))?$/))
  return risk(s,m)
 if(matches(q,/^what would you do (?:in my (?:place|shoes|position)|if you were me)$/,
  /^if you were me what would you do$/))
  return advice(s,m)
 return jointPlan(s,m,q)??defendAttack(s,m,q)??ballot(s,m,q,guidance)??transmission(s,m,q)??channel(s,m,q)??caseAnswers(s,m,q)??aboutDispatch(s,m,q)??
  survival(s,m,q)??power(s,m,q)??record(s,m,q)??trust(s,m,q)??identity(s,m,q)??everyday(s,m,q)
}
