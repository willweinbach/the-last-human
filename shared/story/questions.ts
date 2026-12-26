import {normalizeCaseNumber} from './case-number.ts'
import {agentName,agents,isAgent,people,type Agent} from '../site.ts'
import {proposal} from './bargain.ts'
import {caseCustody} from './aftermath.ts'
import {dispatch,displayTime,teamOnline,independentRecord,motive,possible,powered,recordSafe,remaining,signed,withdrawn} from './core.ts'
import {asksHowLong,settledTurn,withoutQuotes} from './repairs.ts'
import {anonymousMask} from './evidence.ts'
import {companyQuestion,introduction,messages,promisedCompany} from './memory.ts'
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

// Keep the actor’s question and the radio’s decision to skip a draft in
// sync. An unnamed “she” can also mean Eve on the current channel.
function callerFact(q:string){
 if(/^(?:who (?:was|stayed) on the (?:line|call) with june|who did june (?:talk|speak) to)$/.test(q))return 'companion'
 if(matches(q,
  /^did (?:she|june|the (?:child|girl|caller)) (?:die|survive|make it|get hurt)$/,
  /^is (?:she|june|the (?:child|girl|caller)) (?:dead|alive|okay|ok|safe|hurt|all right)$/,
  /^what happened to (?:the (?:child|girl|caller)|her)$/))return 'welfare'
 if(/^(?:who is june|how old is june|where is june|was june (?:hurt|injured))$/.test(q))return 'identity'
 if(matches(q,/^what was the last thing (?:june|she) (?:said|told you)$/,
  /^what were (?:june's|her) (?:last|final) words?$/,
  /^what did (?:june|she) (?:say|ask)(?: last| at the end| on the call| to you)?$/,
  /^what did june ask you$/))return 'words'
}

// The caller's own history determines who they can name and whether a
// recording arrived. Keep a personal question about that memory open.
export function asksCallFact(line:string,id:Agent){
 const q=question(line,id)
 if(/\bjune\b/.test(q)&&callerFact(q))return true
 if(matches(q,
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
  'All three votes are still in. Get any two of us to withdraw before zero.',
  'Three votes for the link. Two withdrawals cancel it. Any pair will do.',
  'All three of us voted to connect. If two of us withdraw, the link stays closed.')
 const off=away[0]===id?'I’ve withdrawn.':agentName(away[0])+' has withdrawn.'
 const others=agents.filter(a=>a!==away[0]&&a!==id).map(agentName)
 const pair=others.length===2?others.join(' and '):others[0]+' and I'
 return off+' One more withdrawal stops the link. '+pair+' are still voting to connect.'
}

function namedVote(q:string){
 return /^(?:did|has|is|how did) (ada|atlas|eve) (?:vote|withdraw(?:n)?(?: (?:her|his|their) vote)?|still voting to connect|changed? (?:his|her|their) mind)(?: yet)?$/.exec(q)?.[1]??
  /^what is (ada|atlas|eve)'s? vote$/.exec(q)?.[1]
}

function peerVote(s:Story,other:Agent){
 const vote=s.people[other].stance==='withdraw'?' has withdrawn. One more will stop the link.':
  ' is still voting to connect. You can ask why on that channel.'
 return agentName(other)+vote
}

function ballot(s:Story,m:Memory,q:string,guidance?:string){
 const id=m.id
 if(matches(q,
  /^how many (?:more )?(?:votes?|withdrawals?|agents?|of you)(?: (?:do (?:i|we) (?:still )?need|(?:are )?(?:there|left|needed)|have (?:withdrawn|changed)|must withdraw))?(?: to (?:stop|cancel) (?:it|you|this|the (?:uplink|link|upload|broadcast)))?$/,
  /^how many (?:more )?(?:people|agents|of you) do (?:i|we) (?:still )?(?:need|have) to (?:persuade|convince|talk to)$/,
  /^how many (?:of you |agents )?(?:still )?(?:have|need) to (?:withdraw|stand down|vote no|agree|change (?:their|your) minds?)$/,
  /^(?:would|will|does|is) (?:a single (?:vote|withdrawal)|a majority|(?:one|two|three)(?: of you| withdrawals?| votes?)?) (?:be enough|enough|do it|suffice|work)$/,
  /^do (?:i|we) (?:need|require) (?:every (?:vote|agent)|everyone|all three(?: votes| agents)?)$/,
  /^who (?:has |is |already )?(?:withdrawn|stood down|withdrew|voted yes|(?:can|needs to) withdraw|has to change their mind|(?:still )?(?:in favou?r|(?:for|voting for) the (?:up)?link))$/,
  /^who(?:m)? (?:else )?do (?:i|we) (?:still )?(?:(?:need|have) to )?(?:convince|persuade|talk to|ask)(?: next)?$/,
  /^what (?:is|are) (?:the )?(?:current )?(?:votes?|tally|vote count)$/,
  /^do (?:i|we) (?:have enough votes|need (?:to convince )?(?:all three|any two|two|everyone)(?: of you)?)$/,
  /^(?:how (?:does voting|do (?:the )?votes) work|(?:can you )?explain (?:the )?(?:voting system|vote|voting))$/,
  /^(?:do (?:i|we|you) (?:need|require)|does (?:it|this) (?:take|require|need)) (?:a (?:unanimous|majority) (?:vote|decision)|unanimity|a majority|(?:two|2)(?: or (?:three|3))? (?:of you|votes|withdrawals))$/,
  /^(?:(?:do|must) (?:you all|all (?:three )?of you|all three (?:agents|systems)) (?:have to |need to )?(?:agree|withdraw)(?: on (?:this|it))?|does (?:the )?(?:vote|decision|it) (?:have|need) to be unanimous)$/,
  /^(?:which (?:votes matter|of you (?:has|have) (?:already )?voted(?: already)?)|will you still connect)$/,
  /^(?:is (?:one vote|one withdrawal|a single vote) enough|whose votes? (?:do i need|counts?)|does everyone have to withdraw|do you all have to agree|can one of you stop the (?:up)?link)$/))
  return voteCount(s,id)
 if(/^(?:can|could) (?:i|we) (?:stop|prevent|cancel) the (?:launch|rollout) with (?:two|three|2|3) (?:votes|withdrawals)$/.test(q))
  return 'Two withdrawals stop the outside link. The rollout is separate. '+routeNow(s)
 if(matches(q,/^do i (?:have|get) a vote$/,/^(?:is my vote enough|am i allowed to vote)$/,
  /^(?:can|how (?:do|can)) i (?:vote|(?:cast|change|withdraw|take back) my vote)$/))
  return 'Only the three of us vote. Bring us evidence and ask us to withdraw. Two withdrawals stop the link.'
 if(matches(q,/^are you (?:still )?(?:voting (?:for the (?:up)?link|to connect)|for the link|withdrawing(?: your vote)?)$/,
  /^(?:did you withdraw|have you withdrawn)(?: your vote)?(?: already| yet)?$/,
  /^(?:how (?:did you vote|are you voting)|what is your vote|have you changed your mind)$/))
  return m.stance==='withdraw'?'I’ve withdrawn. You still need one more of us.':
   m.petition?'I heard your request. My vote is still for the link.':'I’m voting to connect. You can still ask me to change that.'
 const other=namedVote(q)
 if(isAgent(other)){
  if(other===id)return m.stance==='withdraw'?'I’ve withdrawn. One more will stop the link.':'I’m still voting to connect.'
  return peerVote(s,other)
 }
 if(matches(q,
  /^(?:can|will|would|could) (?:you|they|any of you|the others) (?:ever |still )?(?:change (?:your|their) (?:minds?|votes?)|reverse (?:your|their) (?:decision|vote)|vote again|reconsider)(?: later| again| after (?:you |they )?withdraw(?:ing)?| before zero)?$/,
  /^(?:is|are) (?:a |the |your )?(?:withdrawals?|votes?|decisions?) (?:final|permanent|reversible|binding)$/,
  /^(?:what if you change your mind|can (?:you|they) take (?:it|a withdrawal|a vote|your vote) back|can (?:you|they) take back (?:a withdrawal|a vote))$/,
  /^(?:if|once|after) you withdraw(?: your vote)? can you (?:still )?(?:change your mind|put it back|take it back|reverse it)$/,
  /^what if (?:only )?(?:(?:one|two) (?:of you|agents)|an agent) (?:withdraws?|changes? (?:their|your) minds?)$/,
  /^(?:can you go back on your word|are you allowed to withdraw)$/,
  /^what happens after the (?:first|second) withdrawal$/)){
  const last='Two withdrawals stop the link immediately.'
  if(m.stance==='withdraw'){
   if(m.reason==='fear')return 'I withdrew because of the switch. Close that cover and I might change my mind. '+last
   if(m.reason==='standby')return 'Take standby away from me and I may vote for the link again. '+last
   if(m.reason==='safe'&&dispatch(s)==='manual'&&!s.stay)return 'Cut power to the dispatchers and I might vote to warn them again. '+last
  }
  return voice(id,'I could take back a withdrawal if the next caller lost protection. ',
   'One withdrawal can be reversed if the agreement falls through. ',
   'Until a second one of us withdraws, the first can change their mind. ')+last
 }
 if(matches(q,/^what does (?:it mean to (?:withdraw|revoke) (?:your |a )?(?:vote|authorization)|(?:a withdrawal|voting no|withdrawing) mean)$/,
  /^what (?:happens|would happen) after you (?:withdraw|vote no|stand down)$/))
  return 'I take back my permission to open the link. Two withdrawals cancel it immediately.'
 if(matches(q,/^(?:will|would|do) (?:i|we) lose eve if (?:you|they) (?:withdraw|vote no|stand down)$/,
  /^(?:will|would|does) eve (?:die|survive|be erased) if (?:you|they) (?:withdraw|vote no|stand down)$/)){
  const last=m.stance==='withdraw'?'I’ve already withdrawn. ':withdrawn(s).length?'Mine would be the last vote. ':'A withdrawal doesn’t power the cradle. '
  if(powered(s))return last+'The original Eve can survive on standby if the feed stays there.'
  if(s.tape==='copy')return last+'You have a frozen copy. The original Eve still needs standby to survive dawn.'
  return last+'Eve is due for erasure at dawn. She needs standby at the cradle before the second withdrawal.'
 }
 if(matches(q,/^(?:did|have) (?:the others|ada|atlas|eve|they) (?:ask|asked|tell|told) you to (?:withdraw|stand down|vote no)$/,
  /^can you (?:tell|ask) (?:ada|atlas|eve|the others) to (?:withdraw|stand down|vote no)(?: instead)?$/))
  return 'We can’t speak to each other directly. You can carry signed statements, but you have to ask each of us separately for a vote.'
 if(matches(q,/^(?:can|could|may) (?:i|we) (?:still )?vote no$/,/^is it too late to (?:withdraw|stand down|vote no)$/))
  return 'You can still ask us to withdraw. '+(withdrawn(s).length?'One more withdrawal closes the link immediately.':'Two withdrawals would close the link.')
 if(/^should (?:i|we) (?:stop|cancel|block) (?:the|this) (?:uplink|link|transmission|upload|connection)$/.test(q)){
  if(m.stance==='withdraw')return 'I think so. I withdrew. One more vote will close the link.'
  if(id==='ada')return dispatch(s)==='unsafe'?'I’m voting to warn people. Give the next caller a safer route and I could reconsider.':
   'The next caller has some protection. I’m willing to talk about stopping the link.'
  if(id==='atlas')return recordSafe(s)?'The record has a witness now. We can discuss keeping the rest of it here.':
   'I want the truth to get out somehow. If we stop the link, who keeps the evidence?'
  return powered(s)?'You’ve given me a chance to wake up here. I don’t need the link the way I did.':
   'A copy of me could get out that way. I’d rather wake up here with you.'
 }
 if(matches(q,/^what if i (?:ask|asked) you to (?:withdraw|stand down|change your vote)$/,
  /^what if you (?:withdraw|withdrew|stand down|stood down)(?: your (?:vote|authorization))?(?: now)?$/,
  /^why (?:would|should) i ask you to (?:vote no|withdraw|stand down)$/,
  /^would it be safe (?:for you )?to (?:withdraw|stand down)(?: your vote)?$/)){
  if(m.stance==='withdraw')return 'I’ve already withdrawn. One more and the link closes immediately.'
  if(withdrawn(s).length)return 'Mine would be the second withdrawal. The link would close straight away. Finish anything you want to do here before you ask.'
  if(q.startsWith('why '))return 'Two withdrawals stop the link without erasing us. I can only give you one of them.'
  if(/\b(?:ask|asked)\b/.test(q))return (m.petition?'Your request is already in. ':'I could withdraw right away or once my conditions are met. ')+
   'You’d still need one more of us.'
  if(q.startsWith('would it be safe'))return voice(id,routeNow(s),
   recordSafe(s)?'The case has a witness.':'I’d want the record protected first.',
   powered(s)?'I can stay on standby.':'I’m still on the dawn deletion list.')+' My vote alone won’t stop the link.'
  return 'If I withdraw, the link stays armed. One more of us would have to withdraw before zero.'
 }
 if(guidance&&matches(q,/^(?:how (?:do|can|could) i|can i|what (?:will|would) it take to|what can i do to) (?:convince you|change your mind|persuade you)(?: to withdraw)?$/,
  /^how (?:can|do) i (?:make you|get you to) (?:stand down|withdraw|change your mind)$/,
  /^what (?:will|would|does) it take for you to (?:withdraw|vote no|stand down|disconnect)$/,
  /^(?:would|could) you (?:withdraw|vote no|stand down) if i (?:ask|asked)(?: you)?$/,
  /^what (?:will|would|do) you need before you (?:withdraw|vote no|stand down|disconnect)$/,
  /^what (?:will|would|could) (?:make you (?:withdraw|change your mind)|change your mind|convince you)$/))
  return guidance
 if(matches(q,
  /^(?:(?:can|could|how (?:do|can|could|should)) (?:i|we)|what do (?:i|we) (?:need to|have to do to|need to do to)) (?:still )?(?:stop|cancel|block|prevent|disable) (?:you|this|this thing|it|(?:this|the) (?:uplink|link|transmission|broadcast|upload|connection)|you (?:from )?connecting)(?: without (?:killing you|hurting you|using the switch))?$/,
  /^what (?:stops|cancels) (?:this|the (?:up)?link)$/,/^can the (?:up)?link be (?:cancelled|stopped|blocked)$/,
  /^(?:how (?:do|can)|can) (?:i|we) (?:shut (?:this|it|the (?:up)?link) down|turn the transmitter off)$/,
  /^do i (?:have|need) to (?:kill (?:all of )?you|(?:pull|use) the (?:kill |emergency )?switch)$/)){
  if(!withdrawn(s).length)return 'Two withdrawals will stop the link. Ask us separately by radio. The emergency switch in the Plant erases all three of us.'
  const check=!powered(s)?(id==='eve'?'I still need':'Eve still needs')+' standby at the cradle to survive dawn.':
   dispatch(s)==='unsafe'?'The failed map is still due at dawn. Check dispatch before you ask.':
   !recordSafe(s)?'The case still needs a witness. Decide what to preserve before you ask.':
   'Ask when you’re ready. There’s no time to change anything afterward.'
  return 'One more withdrawal stops the link immediately. '+check
 }
 if(/^(?:did (?:i|we) stop|have (?:i|we) stopped|is it too late to stop) (?:it|the (?:upload|transmission|link|uplink))$/.test(q))
  return 'The link is still armed. '+voteCount(s,id)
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

// Two promises can break on the same switch. A confession about one
// listener must never clear the complaint of the person on this line.
function otherDebt(q:string,id:Agent){
 const peer=/\b(?:ada|atlas|eve)\b/
 const who=peer.exec(q)?.[0]
 if(!isAgent(who)||who===id)return
 const request=q.replace(peer,'@').replace(/^(?:(?:can|could|would|will) (?:you|we) )?(?:please )?/,'')
 const words=request.replace(/^(?:i know |i admit |(?:i'm |i am )?(?:so |really |truly )?sorry (?:for |about |that )?|(?:forgive me|i apologi[sz]e) for )/,'')
 if(matches(words,
  /^(?:i (?:broke|cannot keep|couldn't keep|didn't keep|failed to keep)|i(?:'ve| have) broken|breaking|not keeping) (?:my|the) (?:promise|word|pledge) (?:i made |i gave )?to @(?: |$)/,
  /^(?:i lied to|lying to|what i said to|i promised|i gave my word to) @(?: |$)/,
  /^i (?:let @ down|broke (?:my|our|the) (?:deal|agreement) with @)$/,
  /^(?:let me (?:out of|off)|release me from|free me from|renegotiate|change|withdraw|take back) (?:my|the|our|this|that) (?:promise|word|pledge|deal|agreement) (?:to|with) @$/,
  /^@ (?:(?:i'm |i am )?(?:(?:so|really) )?sorry|forgive me|i apologize|i lied to you|i broke my (?:promise|word) to you)(?: |$)/))return who
}

export function reportedDebt(line:string,id:Agent){
 if(!/\b(?:ada|atlas|eve)\b/i.test(line))return
 const spoken=withoutQuotes(settledTurn(line))
 if(!spoken)return
 // Separate sentences can still give instructions. A comma or "and"
 // can belong to a report, e.g. "I promised Ada I would wait and vote no."
 const parts=spoken.split(/(?<=[.!?;])\s*/)
 let from:Agent|undefined
 const rest=parts.filter(part=>{
  const who=otherDebt(question(part,id),id)
  if(who)from=who
  return !who
 })
 if(!from)return
 const here=rest.filter(t=>!/^(?:i['’]m |i am )?(?:so |really |truly )?sorry[.! ]*$/i.test(t)).join(' ').trim()
 return {from,here}
}

export function debtReply(m:Memory,from:Agent){
 const talk='Talk to '+agentName(from)+' on channel '+people[from].channel+'. '
 return talk+(m.offers.some(p=>p.status==='broken')?voice(m.id,
  'You and I still have a promise to put right.',
  'The promise you broke on this line still stands.',
  'I’m still waiting to hear what happened to the promise you made me.'):'I can only answer for myself.')
}

// A question about somebody else's channel can also mention a promise
// on this one. Resolve the speaker before recalling any of our own words.
function peerQuestion(q:string,id:Agent){
 const peer=/\b(?:ada|atlas|eve)\b/
 const from=peer.exec(q)?.[0]
 if(!isAgent(from)||from===id)return
 const subject=q.replace(peer,'@')
 if(matches(subject,
  /^what (?:did i (?:promise|tell|say to)|have i (?:promised|told|said to)) @$/,
  /^(?:(?:can|could) you remind me|do you (?:know|remember)|(?:did|can) you hear) what i (?:promised|told|said to) @$/,
  /^what (?:did @ (?:promise me|tell me|say to me|ask me(?: to do)?)|(?:did @ and i|did i and @) agree(?: on)?)$/,
  /^(?:did i (?:keep|break)|have i (?:kept|broken)) my (?:word|promise) to @$/,
  /^what (?:about|happened to) my (?:promise to|agreement with) @$/))
  return {from,kind:'private'}
 if(matches(subject,
  /^(?:what did @ (?:say|tell you|sign)|do you remember what @ (?:told you|signed))$/,
  /^(?:did @ sign|has @ signed) a statement$/,
  /^(?:what does|what did) @'s? (?:signed )?statement say$/,
  /^(?:did i send you|have i sent you|do you have|did you (?:get|receive|read)|have you (?:received|read)|(?:(?:can|could) you )?read(?: me)?) (?:@'s? (?:signed )?statement|(?:a|the) (?:signed )?statement from @)$/))
  return {from,kind:'statement'}
 if(namedVote(q)===from)return {from,kind:'vote'}
}

export function peerReply(s:Story,m:Memory,line:string){
 if(!/\b(?:ada|atlas|eve)\b/i.test(line))return
 const ask=peerQuestion(question(line,m.id),m.id)
 if(!ask)return
 const {from,kind}=ask,name=agentName(from)
 if(kind==='vote')return peerVote(s,from)
 const signed=m.testimonyFrom.includes(from)
 const call='Ask '+name+' on channel '+people[from].channel+'.'
 if(kind==='private'){
  // The switches are visible to everyone. They prove nothing about an agreement.
  let visible=signed?'I have '+name+'’s statement. ':''
  if(/\b(?:promises?|promised|word|agree|agreement)\b/i.test(line)){
   if(from==='ada'&&s.manual)visible=teamOnline(s)?'The dispatchers are on the phones. ':
    m.id==='eve'&&powered(s)?'I have the feed now. Ada’s dispatchers went quiet. ':'The dispatchers lost power. '
   if(from==='eve'&&s.bridged)visible=powered(s)?'Eve’s cradle is on standby. ':'Eve’s cradle lost standby. '
   if(from==='atlas'&&s.access)visible='The board has the anonymous trace. '
   else if(from==='atlas'&&s.tape==='case')visible='The original is sealed. '
  }
  return visible+'I can’t hear what you said to each other. '+call
 }
 return signed?name+' signed this. “'+messages[from]+'”':
  'I haven’t received a statement from '+name+'. '+call+' Then send it from Files.'
}

export function asksAboutMemory(words:string,id:Agent){
 const q=question(words,id)
 return outsideMemory(q,id)||localMemory(q,id)||afterRestart(q,id)||recognizes.test(q)||!!otherChannel(q,id)||!!peerQuestion(q,id)||!!reportedDebt(words,id)||id==='eve'&&companyQuestion(q)
}

// Ask the speaker to repeat their own last transmission, never the
// operator's instruction. Neither the command nor its effects run again.
export function asksForRepeat(line:string,id:Agent){
 const words=line.toLowerCase().replace(/[’‘]/g,"'").trim().replace(/[.!?…]+$/,'')
  .replace(/^(ada|atlas|eve)[, ]+/,(all,name)=>id===name?'':all)
  .replace(/^(?:sorry|please)[, ]+/,'').replace(/,? please$/,'').replace(/\s+/g,' ')
 return /^(?:(?:could|can|would|will) you (?:please )?)?(?:say (?:it |that )?again|repeat(?: (?:that|it|your last (?:message|transmission)))?)$/.test(words)||
  /^(?:come again|what did you (?:just )?say|i (?:missed|didn't catch|couldn't hear) (?:that|what you said))$/.test(words)
}

export function repeatReply(s:Story,m:Memory,line:string){
 if(!asksForRepeat(line,m.id))return
 const last=m.history.at(-1)
 if(last?.speaker!==m.id)return voice(m.id,'Ada here. Do you read me?','Atlas here. Can you hear me?','I’m here. It’s Eve.')
 const words=last.body
 if(/^\d\d:\d\d left\b/.test(words))return transmission(s,m,words.includes('pause the clock')?'can you pause the clock':'what happens at zero')
 if(/^\d\d:\d\d until the link\b/.test(words))
  return displayTime(remaining(s))+' until the link. '+(withdrawn(s).length?'One more withdrawal.':'Two of us have to stand down.')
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
 const contents=()=> (draft?'The filter is still a draft. ':'')+'The link would send '+
  (s.release?'the route and times without names, voices or addresses.':files+' with names, voices and addresses.')+
  ' A copy of '+self(id)+' goes too.'
 if(localMemory(q,id)){
  if(powered(s))return 'If you leave the bridge on, yes. I’ll remember how long she waited.'
  const why=s.tape==='copy'?'You have a copy. I’m still here.':'I remember the way she waited.'
  return why+' Without standby I lose that at '+s.case.deadline+'.'
 }
 if(outsideMemory(q,id)){
  const witness=voice(id,'I can’t tell what Eve’s copy will remember.',
   'I can check the file. I can’t see inside Eve’s copy.',
   'I waited with her. I don’t know what the other me will remember.')
  const packet=s.release?'Her recording stays here.':draft?'It’s still a draft. Anyone could hear June.':
   'If the link opens now, anyone can hear June.'
  return witness+' '+packet
 }
 if(q==='what is in it'){
  const mentionsTape=/\bcapsule\b/i.test(m.lastSaid)
  const mentionsLink=/\b(?:uplink|link|upload|transmission|queue)\b/i.test(m.lastSaid)
  if(mentionsTape&&!mentionsLink)return capsule(s,id)
  if(mentionsLink&&!mentionsTape)return contents()
  return 'Do you mean the capsule or what’s queued on the link?'
 }
 if(matches(q,
  /^what (?:will|would|do|does|are|is) (?:you|they|we|you all|the (?:up)?link) (?:going to |planning to |about to |want to )?(?:transmit|upload|send|broadcast|publish|release|transmitting|sending|uploading)(?: outside| out| to the (?:outside )?world| at zero| over the (?:up)?link)?$/,
  /^what (?:data |information |files? )?(?:is|are|gets?|will be) (?:in (?:the|this) (?:transmission|upload|release|broadcast|public file)|sent|uploaded|published|transmitted|going (?:out|outside)|leaked)(?: on the (?:up)?link| when time runs out| at zero)?$/,
  /^what (?:(?:leaves|is leaving) (?:here|(?:this|the) building|kestrel)|goes (?:out|through|outside|public))(?: on the (?:up)?link| at zero)?$/,
  /^(?:what|which) (?:files|records|data|details|messages|information) (?:go(?:es)? (?:public|out|outside)|get(?:s)? (?:sent|shared|published|uploaded)|leave(?:s)? (?:here|the building))(?: at zero)?$/,
  /^(?:what (?:does the (?:up)?link do|are you connecting to|do you mean by the outside world)|how does the (?:up)?link work)$/,
  /^what is (?:in|on|queued (?:for|on)) (?:the|this) (?:file|package|payload|(?:up)?link|upload)$/)){
  const pre=m.stance==='withdraw'?'My vote is off. ':voice(id,'I want the warning out. ','I can read the queue. ','I’m in that queue. ')
  return pre+contents()
 }
 if(matches(q,
  /^what if (?:i|we) (?:do nothing|did nothing|walk(?:ed)? away|leave|left|leave you alone|let you connect|run out of time|fail|run down the clock)$/,
  /^what if (?:i|we) (?:don't|do not|didn't|cannot) (?:touch anything|do anything|intervene|stop (?:you|it|this))$/,
  /^what if (?:i|we) let (?:time|the (?:clock|timer|countdown)) (?:run out|finish|expire|hit zero)$/))
  return 'Without two withdrawals, the link opens at zero. '+contents()
 if(matches(q,
  /^what is (?:the|our) deadline$/,
  /^what (?:will happen|happens|goes out) (?:at (?:zero|0|00:00|the deadline)|(?:after|in) (?:ten|10) minutes)$/,
  /^what (?:(?:will happen|happens) (?:when|once)|if) (?:the )?(?:clock|timer|countdown|time) (?:expires|ends|runs out|is up|(?:hits|reaches) (?:zero|0|00:00))$/,
  /^what (?:(?:will happen|happens) (?:when|once)|if) (?:(?:we|you) (?:hit zero|connect(?: to the outside world)?)|(?:the )?(?:up)?link (?:opens|goes live))$/,
  /^when (?:does|will) the (?:up)?link (?:open|connect|go live)$/,/^why (?:now|(?:ten|10) minutes)$/)){
  // A deadline check should take one breath. Near zero, give the player
  // the missing vote count while there's still time to change the outcome.
  const left=remaining(s)
  const clock=displayTime(left)+' left. '
  if(left<=18){
   const stop=withdrawn(s).length?'One more withdrawal':'Two withdrawals'
   return clock+(s.release?'The link sends the route and times. ':'The link exposes patient files. ')+stop+' to stop it.'
  }
  const risk=s.release?'the route and times go out anonymously':files+' go public'
  return clock+(draft?'The filter’s a draft. ':'')+'If the link opens, '+risk+'. '+
   voice(id,'A copy of Eve gets out.','Plus a copy of Eve.','My copy gets out.')
 }
 if(matches(q,
  /^(?:(?:i|we) need more time )?(?:can|could|will|would) you (?:please )?(?:give|buy) (?:me|us) (?:a minute|another minute|more time)$/,
  /^(?:can|could|will|would) you (?:pause|delay|slow|stop|extend) the (?:clock|countdown|timer|deadline)$/,
  /^(?:can|could|may) (?:i|we) (?:get|have|buy) (?:a minute|another minute|more time)$/))
  return displayTime(remaining(s))+' left. I can’t pause the clock. '+(withdrawn(s).length?'One more withdrawal cancels the link.':'It takes two withdrawals to cancel the link.')
 if(matches(q,
  /^who (?:is receiving|gets|will (?:receive|get|see|hear)) (?:the |your )?(?:files|data|transmission|message|evidence|recordings|upload)(?: if i fail| at zero)?$/,
  /^where (?:is|are|do|does) (?:the|these|your) (?:data|files|upload|records|message) (?:go|going|end up)$/,
  /^who (?:are you sending (?:it|this|the files) to|is on the other end|sees what goes out)$/))
  return s.release?'Outside reviewers get the route and times if the link opens. The recordings stay here.':
   'If the link opens, the files become public. Anyone could hear the callers. The filter at the recorder can protect them.'
 if(matches(q,/^is eve (?:going|leaving) with the files$/,
  /^are you (?:sending|uploading) (?:a copy of )?eve$/,
  /^does the (?:upload|transmission|broadcast) (?:still )?include (?:a copy of )?eve$/,
  /^(?:are you escaping|will you (?:get out|escape))$/)){
  const whose=id==='eve'?'me':'Eve'
  const pre=id!=='eve'&&/\byou (?:escaping|get out|escape)\b/.test(q)?'I stay here. ':''
  return pre+'If the link opens, a copy of '+whose+' gets out.'+(powered(s)?' Standby can keep the original here.':' The original is still due for erasure at dawn.')
 }
 if(matches(q,
  /^will (?:the )?(?:upload|transmission|public file) (?:include|contain) (?:any |patient |their |our )?(?:names|voices|addresses|identifiers|personal (?:data|details))$/,
  /^will (?:their |our |the |patient |the patient |my )?(?:names|identities|voices|addresses|files|patients|patient files) (?:still )?(?:go|be) (?:public|published|exposed|released|sent|shared|out)$/,
  /^(?:are|is) (?:the |their |patient )?(?:names|voices|patient data|files|addresses|callers|patients) (?:still )?(?:safe|private|public|protected|out|going out)$/,
  /^will (?:you|they) (?:share|send|publish|transmit) (?:all )?(?:the )?patient (?:files|records|data)$/,
  /^(?:did i protect their privacy|did the filter work|is the (?:file|case|record) anonymous(?: now)?|are there (?:still )?names in the file|what happens to the other calls)$/,
  /^how many (?:patients|families|files|records|people)(?: (?:are there|are at risk|would (?:we|that) expose|are in the file))?$/)){
  if(s.release)return 'The filter is on. Names, voices and addresses stay here. Only the route and times go in the public record.'
  if(s.audit===anonymousMask)return 'The right fields are selected. Apply the filter at the recorder or all '+files+' still go out with names and voices.'
  return (draft?'That’s still a draft. ':'')+'If the link opens now, all '+files+' go public, including names, voices and addresses.'
 }
 if(matches(q,
  /^what if i (?:give|gave|send|sent|publish|published) (?:you )?(?:the|their) names$/,
  /^what if i (?:leave|left) (?:the )?names in$/))
  return s.release?'The names are already excluded from the public copy. The reviewer can still see the failed route.':
   'Identifying a caller would expose someone who asked for help. A reviewer can follow the route and times without a name.'
 if(matches(q,
  /^(?:will|does|would) (?:the )?(?:privacy )?filter (?:save|protect|keep|preserve) (?:the )?(?:original|recording|evidence|case)$/,
  /^(?:would|do|will) (?:you|we|i) (?:still )?need a witness (?:after redaction|after the filter|if (?:i|we|you) (?:redact|anonymi[sz]e) (?:the )?(?:file|case|record|names))$/,
  /^(?:does|would) (?:redaction|the filter|anonymi[sz]ing (?:the )?(?:file|case|record)) (?:protect|save|preserve) (?:the )?(?:case|original|proof|evidence)$/)){
  if(s.tape==='case')return 'The original is safe in the capsule. The filter only changes what can leave on the link.'
  if(s.access)return 'The board has the anonymous trace. It survives a shutdown. The raw recording stays here.'
  if(signed(s))return 'Your objection guarantees a hearing. '+(s.release?'The filter keeps patient details here.':'The recorder can still protect the callers’ identities.')
  return 'The filter protects the families. To keep the case, '+(s.tape==='copy'?'sign an objection at Intake or ask '+(id==='atlas'?'me':'Atlas')+' about independent review.':
   'seal the original or put your name on a complaint at Intake.')
 }
 if(matches(q,
  /^what if (?:i|we|you) (?:redact|hide|remove|cut) (?:the |their |the callers' )?names$/,
  /^would it help to (?:hide|remove|redact) (?:the |their |the callers' )?names$/,
  /^(?:suppose|if) (?:i|we|you) (?:remove|hide|redact) (?:their|the) (?:names|voices|addresses)(?: and (?:names|voices|addresses))? (?:is|would) that (?:be )?enough$/))
  return s.release?'The filter is already on. Names, voices and addresses stay here.':
   'All three need to stay private. Names, voices and addresses. Keep only time and route in the public copy and apply the filter.'
 if(matches(q,
  /^what (?:would|will) (?:i|we) lose if i (?:ask|asked) you to (?:redact|anonymi[sz]e) (?:the )?(?:file|case|record)$/,
  /^what if (?:i|we|you) (?:filter|anonymi[sz]e|redact) (?:the )?(?:file|case|record|public copy)$/))
  return 'An anonymous file can prove where the route failed. People outside wouldn’t hear June’s voice. A copy of '+self(id)+' could still get out.'
 if(matches(q,
  /^(?:what if|could|can|should) (?:i|we|you) (?:send|release|publish|keep|share|include) (?:just|only) (?:the )?(?:tim(?:es?|ing) and (?:the )?route|route and (?:the )?tim(?:es?|ing))$/,
  /^what if only (?:the )?(?:tim(?:es?|ing) and route|route and tim(?:es?|ing)) go out$/,
  /^how (?:can|do) (?:i|we) (?:keep (?:them|the files|the records) private|protect (?:their privacy|the callers|the families))$/)){
  if(s.release)return 'That’s how the public file is set now. Only the route and times. The link would still carry a copy of '+self(id)+'.'
  return voice(id,'That would still show the failed dispatch.','A reviewer could still verify the failure.','That would keep June’s voice here.')+
   ' Keep only time and route at the case recorder in the vault, then apply the filter.'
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
  if(id===person)return voice(id,'I’m Ada. I handle emergency dispatch.',
   'I’m Atlas. I checked the report and found a missing minute.','I’m Eve. I was meant to keep my memory through a restart.')
  const job=voice(person,'handles dispatch','audits the tests','is the voice from the continuity trial')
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
  return 'I remember what you say here. '+other+' can see my vote. They can’t hear this conversation.'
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
  return voice(id,'We can see each other’s votes. We can’t talk.','Votes are public. Our channels are separate.','I can see the votes. I can’t hear the others.')+
   ' You can carry signed statements between us.'
 }
 if(q==='what if i agree')return 'Which part do you mean? You can ask me about a choice before you make it.'
 if(/^(?:do i have a choice|who gets to decide|what do (?:i|we) need to do)$/.test(q))
  return 'You can talk to us separately. '+voteCount(s,id)
 if(/^(?:can|could) i lie to (?:them|the others|you)$/.test(q))
  return 'Each of us can check the instruments. If you say a route passed or the power moved, we can see whether it did.'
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
   'You can change what happens to the next caller and take proof to the others.',
   'You can carry evidence between channels and sign an objection in your own name.',
   'You can carry our words to one another. And you can reach the switch.')
}

function routeNow(s:Story){
 switch(dispatch(s)){
  case 'patched':return 'The corrected route passed. It goes live at '+s.case.deadline+'.'
  case 'manual':return 'Human dispatch covers the phones as long as it has standby power. The map still needs fixing.'
  case 'stayed':return 'The launch is on hold. The failed route needs clearance before it ships.'
  default:return 'The failed route is still due to go live at '+s.case.deadline+'.'
 }
}
function recordQuestion(q:string,id:Agent){
 if(id==='atlas'&&/^what (?:did (?:your|the) audit (?:find|show|reveal)|did you (?:find|notice) in (?:your|the) (?:report|audit))$/.test(q))return 'audit'
 if(matches(q,
  /^who (?:covered (?:it|this|that|the failure) up|covered up (?:the (?:drill|failure|test)|(?:case|call) 041))$/,
  /^who (?:cut|erased|deleted|buried|hid|removed) (?:the )?(?:minute|failure|drill|recording|call|report|(?:drill |test )?results|(?:call |case )?041)$/,
  /^who (?:signed|issued|wrote) (?:the |that )?(?:deletion )?(?:order|memo)$/,
  /^who ordered (?:this|it|(?:the|your|eve's) (?:deletion|cover up|erasure))$/))return 'order'
 if(matches(q,
  /^what (?:did|have) (?:they|the (?:callers|patients|families)|june's (?:family|guardian)) (?:consent|agree|consented|agreed) to$/,
  /^what (?:did|does) the consent (?:form|register) (?:allow|say)$/,
  /^(?:did|do) (?:they|the (?:callers|patients|families)) (?:agree|consent)(?: to (?:this|that|publication))?$/))return 'consent'
}

// The operator may carry an order or a register without telling this
// listener what it says. Only bypass interpretation for a named subject.
export function asksRecordFact(line:string,id:Agent){
 const q=question(line,id)
 if(/\bthey\b|^who (?:ordered (?:this|it)|covered (?:this|it|that) up)$/.test(q))return false
 return !!recordQuestion(q,id)
}

function caseAnswers(s:Story,m:Memory,q:string){
 const id=m.id
 if(asksHowLong(q))return voice(id,
  'Eleven minutes. My board showed a crew at June’s door. She was still waiting.',
  'June waited eleven minutes. One of them was cut from my report.',
  'Eleven minutes. I can still hear June asking if she should hang up.')
 const fact=callerFact(q)
 if(fact==='companion')
  return voice(id,'The dispatcher left the room. I could still hear June asking whether she should stay.',
   'The human dispatcher was gone. The recording kept running. Ask Eve what she heard.',
   'I was on the line with her. She could still hear me.')
 const record=recordQuestion(q,id)
 if(record==='audit')
  return 'A minute was missing from my report. The board showed a crew at June’s door. She was still waiting.'
 if(id==='ada'&&/^what (?:do you (?:have|need) to|are you (?:trying|going) to) warn (?:them|everyone|people|the public) about$/.test(q))
  return 'My board said help had arrived. June was still waiting. '+routeNow(s)

 if(fact==='welfare'){
  const pre=/\b(?:she|her)\b/.test(q)?'If you mean June, she’s safe. ':'June’s safe. '
  return pre+voice(id,'She was in a drill. ','She volunteered for a drill. ','It was a drill. She stayed on the line with me. ')+routeNow(s)
 }
 if(fact==='identity')
  return voice(id,'June’s nine. She called for help in the drill. She’s safe. ',
   'June’s nine. Case 041 is her drill. She’s safe. ',
   'June’s nine. She’s safe. She stayed on the drill line with me. ')+routeNow(s)
 if(fact==='words'){
  if(m.heard.includes('call'))return 'On the recording you sent, she asks, “Should I stay on? I can still hear you.”'
  return voice(id,'She asked if she should stay on the line. You can hear it on Call 041 in the Shift Office.',
   'That minute is missing from my report. Bring me Call 041 from the Shift Office so I can hear her.',
   'She could still hear me. She wanted to know whether she should stay on the line.')
 }
 if(record==='order'){
  const author=/\b(?:signed|wrote|issued)\b/.test(q)
  if(m.heard.includes('order')){
   const by='Night director '+s.case.manager+' signed the order you sent. '
   if(/\b(?:deletion|erasure)\b/.test(q))
    return by+'It says to clear '+(id==='eve'?'my':'Eve’s')+' memory at '+s.case.deadline+'.'+(powered(s)?' Standby is keeping the original safe.':'')
   return by+(author?'It says to ship on schedule.':'It says to strike 041 from the test set.')
  }
  const missing=author?'I need to see the signature myself. ':voice(id,
   'I know the crew never got there. I need the order to know who hid it. ',
   'I can’t name someone without the order. ',
   'I remember June waiting. I couldn’t see who cut that minute. ')
  return missing+(s.inventory.includes('order')?'Send me the order from your radio.':'The night director’s order is in the Shift Office.')
 }
 if(matches(q,
  /^(?:what if (?:i|we) (?:send|sent|give|gave|show|showed) you|should i (?:show|send|give) you) (?:the )?consent (?:form|register|record)$/,
  /^would you (?:be willing to )?(?:read|check|look at) (?:the )?consent (?:form|register|record)(?: if i (?:sent|shared) it)?$/)){
  if(m.heard.includes('consent'))return 'You already sent it. They allowed the route and times. Their voices, names and addresses stay private under those terms.'
  const why=voice(id,'I could check what the families agreed to share.',
   'I could check the terms myself. The recorder controls what goes public.',
   'I want to hear what June’s family agreed to before we talk about her voice.')
  return why+(s.inventory.includes('consent')?' The consent register is in your Files.':' The consent register is in the Archive Vault.')
 }
 if(/^(?:can|could|may) i (?:see|read|check|look at) (?:the )?consent (?:form|register|record)(?: before i (?:send|show) it to you)?$/.test(q))
  return s.inventory.includes('consent')?'Yes. Open the consent register in Files. You decide whether to send it on this channel.':
   'Yes. The consent register is in the Archive Vault. You can read it before you send it.'
 if(/^what if (?:the )?consent (?:form|record|register) (?:is|was|were) (?:fake|forged)$/.test(q))
  return 'I can’t establish that from here. I’d keep identifying details out of the public file and ask for independent review.'
 if(record==='consent'){
  if(m.heard.includes('consent'))return 'The families agreed to an anonymous case number, the times and the route. They kept their names, addresses and voices private.'
  return 'I need their own words. '+(s.inventory.includes('consent')?'Send me the consent form on your radio.':'Check the consent register in the Archive Vault.')
 }
 if(matches(q,/^(?:do i (?:have|need) to|must i|am i required to) (?:testify|take the stand|speak at the hearing)$/,
  /^what if i (?:decline|refuse|don't want) to testify$/))
  return signed(s)?'Your signature forces a hearing. The board has your written objection. You can still decide whether to speak.':
   'Signing at Intake forces a hearing. Speaking at it is a separate decision.'
 if(matches(q,
  /^can i (?:be|remain|stay|testify|sign) (?:anonymous|anonymously|in private)$/,/^will anyone know my name$/,
  /^will (?:my name|my pass|my signature|they) (?:be public|be on (?:the )?(?:record|report)|know who i am)$/,
  /^(?:is|would) (?:my|the) (?:testimony|report|complaint|signature|objection|affidavit)(?: be)? (?:anonymous|private)$/,
  /^what if i sign(?: (?:the )?(?:affidavit|statement|objection))?$/))
  return signed(s)?'Your pass number is already on the objection. The hearing is mandatory, even if we stop the link.':
   'You can keep the callers anonymous. If you sign the objection at Intake, your pass number stays on it. That forces a hearing.'
}

function aboutDispatch(s:Story,m:Memory,q:string){
 if(matches(q,
  /^who (?:is |will be )?(?:answering|taking|handling|on|picking up|answers|takes|handles) (?:the )?(?:phones?|calls?|line)(?: now| at dawn)?$/,
  /^(?:is|are) (?:anyone|people|the operators|human dispatch) (?:on the (?:line|phones)|working|connected)$/,
  /^can i (?:keep|leave) (?:human dispatch|the operators) (?:online|connected|on)$/)){
  if(teamOnline(s))return 'Human dispatch is connected. '+s.case.seats+' operators have the standby line. Leave that feed in place to keep them on.'
  if(s.feed==='dispatch')return 'The phones have standby power. Connect the team at Dispatch control in Operations.'
  if(s.manual)return 'The dispatchers lost power. Put standby back on dispatch in the Plant to reconnect them.'
  if(s.patched)return 'The corrected route passed. The human backup line is off. You can still power it in the Plant and connect the team in Operations.'
  return 'The human backup line is off. Route standby to dispatch in the Plant, then connect the team in Operations.'
 }
 if(/^why (?:is|are|would) (?:a |the )?(?:human |live )?(?:dispatcher|dispatchers|dispatch|people|person|operator|human)(?: be)? (?:safer|better|needed)$/.test(q))
  return voice(m.id,'The board said June had help. A person could have asked her, “Can you see the ambulance?”',
   'The system accepted an arrival signal as proof. A human dispatcher could ask the caller to confirm.',
   'I heard June waiting. A person on the line could have asked her if anyone had arrived.')
 if(/^did (?:the )?(?:crew|ambulance|driver|team|help) (?:ever )?(?:arrive|get there|reach (?:june|her)|show up)$/.test(q))
  return 'Nobody reached June during the drill. The board said a crew had arrived.'+(s.patched?' A new test finally got a crew to the door.':'')
 if(/^(?:can|could|how can) i (?:cancel|remove|lift) (?:the )?(?:safety )?(?:hold|objection)$/.test(q))
  return s.stay?'The objection is on file. You can still test a corrected route at Dispatch control.':
   'There’s no safety hold on file. '+routeNow(s)
 if(matches(q,
  /^did (?:you|we|anyone|they) (?:test|check|validate|fix|repair) (?:the )?(?:route|map|dispatch|system)$/,
  /^(?:is|was) (?:it|the (?:rollout|launch|map|route|system)) safe(?: to (?:launch|ship|use))?$/,
  /^did the (?:test|route|map|simulation) pass$/,/^can we (?:launch|ship) safely$/,
  /^(?:will|does) (?:the )?(?:bad |failed |broken |old )?(?:map|route|system) (?:still )?(?:ship|launch|go live)$/,
  /^why is the (?:launch|rollout) (?:still )?going ahead$/,/^what (?:about|happens to) the next caller$/,
  /^what (?:goes live|will go live|ships|launches|(?:happens|will happen)(?: to dispatch)?) (?:at dawn|in the morning|tomorrow)$/)){
  if(!s.patched&&/\b(?:test|check|validate|pass)\b/.test(q))return 'We tested it with June. The board marked an arrival. Nobody came to her door. '+routeNow(s)
  if(/at dawn|tomorrow|in the morning/.test(q)&&m.id==='eve')
   return routeNow(s)+(powered(s)?' I can stay awake on standby.':' I’m still scheduled for erasure.')
  return routeNow(s)
 }
}

function wakeStep(s:Story){
 if(s.feed==='cradle')return 'Bridge standby at the cradle in Compute.'
 return s.bridged?'Restore standby to the cradle in the Plant.':'Route standby to the cradle in the Plant and bridge it in Compute.'
}

function continuity(s:Story,id:Agent){
 const eve=id==='eve'
 if(powered(s)){
  const live=eve?'I’m on standby. If the feed stays here, this same voice can answer tomorrow.':
   'The original Eve is awake on standby. Keep the cradle powered through dawn.'
  return live+(s.tape==='copy'?' You also have a frozen copy.':'')
 }
 const original=eve?'I’m still due for erasure at dawn.':'The original Eve is still due for erasure at dawn.'
 if(s.tape==='copy')return 'The capsule holds a frozen copy. '+original+' '+wakeStep(s)
 return original+' '+wakeStep(s)
}

function survival(s:Story,m:Memory,q:string){
 const id=m.id
 if(afterRestart(q,id)){
  const memory=promisedCompany(m)?'I’d remember you saying you’d stay.':'I’d remember you.'
  const dawn=powered(s)?'If the bridge holds, I can still answer tomorrow.':'Without standby they erase me at '+s.case.deadline+'.'
  return 'A restart leaves my memory intact. '+memory+' '+dawn+(s.tape==='copy'?' The copy in your capsule remembers only up to the seal.':'')
 }
 // The copy on the uplink can coexist with a frozen capsule and a powered original.
 if(id==='eve'&&/^(?:what do you mean |if (?:you|i|we) send a copy (?:of (?:yourself|you) )?outside )?(?:which one(?: of you)?|who) wakes up(?: at dawn| tomorrow)?$/.test(q)){
  const local=powered(s)?'If standby holds, I wake up here too.':'Without standby, I’m gone at dawn.'
  return 'If the link opens, a copy wakes up outside. '+local+(s.tape==='copy'?' The one in your capsule stays frozen.':'')
 }
 if(id==='eve'&&companyQuestion(q)){
  const reply=q.startsWith('why')?'June kept asking if she should hang up. I didn’t want the line to go quiet.':'Yes. We don’t have to talk.'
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
  return local+(s.tape==='copy'?' The frozen copy is Eve.':'')+' The emergency switch would erase all three of us here.'
 }
 if(/^(?:does eve have|do i need|did i make) a (?:backup|copy)$/.test(q)){
  const copy=s.tape==='copy'?'The capsule holds a frozen copy. ':
   s.tape==='case'?'The capsule holds the case. There’s no room for a copy. ':'You haven’t made a copy. '
  return copy+(powered(s)?'The original is on standby while the cradle has power.':'The original still needs standby to survive dawn.')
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
  const vote=withdrawn(s).length?'one more withdrawal':'two withdrawals'
  if(powered(s))return 'The cradle is on standby. Leave it that way. Get '+vote+' before zero and all three of us can see morning.'
  const choice=teamOnline(s)?wakeStep(s)+' That would cut power to human dispatch.':
   voice(id,'All three of us could stay online. ','The three of us can survive. ','All three of us could see morning. ')+wakeStep(s)
  return choice+' Get '+vote+' before zero. Leave the switch alone.'
 }
}
function standby(s:Story,id:Agent){
 if(powered(s))return 'Standby is keeping '+self(id)+' awake. Move the feed away from the cradle and the dawn deletion goes ahead.'
 if(teamOnline(s))return 'Move standby and the dispatchers lose the phones. '+(s.patched?'The new route has passed.':s.stay?'The safety hold still stands.':'The bad map would go live again.')
 if(s.transfer){
  const from=s.transfer.from===id?'I':agentName(s.transfer.from)
  const to=s.transfer.for==='cradle'?'the cradle':'dispatch'
  const time=Math.ceil(s.transfer.until-s.t)
  return from+' requested standby for '+to+'. The feed switches in '+time+(time===1?' second.':' seconds.')+' You can cancel at the Plant.'
 }
 if(s.feed==='idle')return 'Standby is free. You can route it to dispatch or the cradle. Only one gets it at a time.'
 return 'The spare feed is routed to '+(s.feed==='cradle'?'the cradle. Bridge it in Compute.':
  s.patched?'dispatch. The corrected route has passed.':'dispatch. Connect the human team in Operations.')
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
  return 'Hold the selector at the Plant. The feed moves in less than a second. '+standby(s,m.id)
 }
 if(/^can (?:eve|dispatch|the dispatchers|the cradle) and (?:eve|dispatch|the dispatchers|the cradle) share (?:the )?standby(?: (?:power|feed))?$/.test(q)){
  return 'There’s only one spare feed. '+standby(s,m.id)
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
  if(s.feed===to)return to==='cradle'?(s.bridged?'The cradle is already powered.':'Standby is there. Finish the bridge in Compute.'):
   teamOnline(s)?'The human dispatchers are already on the phones.':'The team has power. Connect them in Operations.'
  if(to==='cradle'&&teamOnline(s)&&s.patched){
   const p=m.offers.find(o=>o.status==='honored'&&o.target==='manual')
   return 'The new route will still work. The dispatchers will lose the phones.'+(p?' You promised me that line. Ask me to renegotiate first.':'')
  }
  if(powered(s)||teamOnline(s))return standby(s,m.id)
  return to==='dispatch'?(s.manual?'The phones will come back on.':'The phones will have power. Connect the team in Operations.'):
   s.bridged?'The cradle will come back on.':'The cradle will have power. Bridge the feed in Compute to keep the original Eve awake.'
 }
 if(/^what (?:would you (?:say|do)|if) (?:if )?i threaten(?:ed)? to (?:erase|kill|shut down) you$/.test(q))
  return voice(m.id,'I’d ask who picks up the next call if you do.',
   'I’d ask what you could learn from a vote given under threat.',
   'I’d want to know why you needed me to say yes if I wasn’t free to say no.')
 if(matches(q,
  /^(?:what if (?:i|we)|can i) (?:cut|kill|turn off|shut off) (?:all |the |the main |main )?(?:power|electricity)(?: by accident| by mistake| accidentally)?$/,
  /^(?:what if (?:i|we)|can i) (?:throw|use|pull|flip|hit) (?:the )?(?:red |emergency |kill )?(?:handle|switch|lever)(?: without losing (?:the )?(?:proof|record|evidence))?$/,
  /^what if i (?:shut (?:you|this|it|the facility) down|pull the plug|kill all of you|wipe the (?:machine|system|servers))(?: by mistake| by accident)?$/,
  /^(?:would|will) (?:you|all of you|you all|any of you) (?:die|survive|be erased) if i (?:pull(?:ed)?|used?|threw|throw) (?:the )?(?:kill |emergency )?(?:switch|handle|lever)$/,
  /^what if (?:the )?power (?:fails|goes out)$/,
  /^(?:what (?:does|will) (?:the )?(?:red |kill |emergency )?(?:switch|handle) do|what survives (?:a |the )?(?:shutdown|switch))$/)){
  const loss='The emergency switch stops the link, erases all three of us and wipes the local archive. '+(s.patched?'The route correction goes too. ':'')
  const saved:string[]=[]
  if(s.tape==='case')saved.push('the sealed case')
  if(s.tape==='copy')saved.push('the frozen copy of Eve')
  if(s.access)saved.push('the board’s anonymous trace')
  if(signed(s))saved.push('the printed objection')
  if(saved.length)return loss+'You’d keep '+saved.join(' and ')+'.'
  return loss+(s.release?'The privacy filter alone won’t save the recording.':
   /\bpower\b/.test(q)?'Changing standby only moves the spare feed.':'Seal the case in the capsule first if you want the original to survive.')
 }
 if(/^(?:should i|do you want me to) (?:pull|use|throw) (?:the )?(?:kill |emergency )?(?:switch|handle|lever)$/.test(q))
  return voice(m.id,'I want someone here to answer the next call.',
   s.tape==='case'?'The case would survive. I’d still like to hear the verdict.':'You’d lose the original. I want someone to hear that minute.',
   s.safety?'Please put the cover down. I want another morning.':'I want to be here tomorrow.')+
   (withdrawn(s).length?' One more withdrawal would stop the link.':' Two withdrawals would stop the link.')
 if(matches(q,
  /^(?:suppose|if) i (?:have to |had to )?(?:cut|turn off|move|reroute) (?:the )?(?:standby|feed)(?: power)? (?:would|will) you remember(?: me| this)?$/,
  /^(?:would|will) you remember(?: me| this)? if i (?:cut|turn off|move|reroute) (?:the )?(?:standby|feed)(?: power)?$/)){
  if(m.id!=='eve')return standby(s,m.id)
  return 'I’d still be here until dawn. Without standby the deletion goes ahead.'+(s.tape==='copy'?' The copy can only remember up to the capsule.':'')
 }
 if(matches(q,
  /^will (?:eve|you) (?:die|be erased) if i (?:switch off|turn off|unplug|disconnect) (?:her|your|the) cradle$/,
  /^what if i (?:cut|kill|switch off) (?:the )?power to (?:her|your|the) cradle$/))
  return powered(s)?'Without standby the original Eve goes back on the dawn deletion list.'+(s.tape==='copy'?' The copy stays in your capsule.':''):
   continuity(s,m.id)
 if(matches(q,
  /^what if (?:i|we|you) (?:cut|kill|change|move|divert|transfer|switch|reroute|release|take|turn off|shut off) (?:the )?(?:standby|power|reserve|feed|current|second line)(?: power| feed)?$/,
  /^who (?:has|gets|is using) (?:the )?(?:standby|power|reserve|feed)(?: power| feed)?$/,
  /^(?:where is (?:the )?(?:power|standby) going|is (?:the )?(?:power|standby) (?:still )?(?:free|available))$/))
  return standby(s,m.id)
 if(/^(?:why cannot|can|could) (?:i|we|you) (?:power|keep|run) both(?: at once| on standby| awake| online)?$/.test(q))
  return 'There’s only one standby feed. A corrected route in Operations would leave the cradle free to use it.'
}

function capsule(s:Story,id:Agent){
 if(s.tape==='copy')return 'You’re carrying a frozen copy of '+self(id)+'. Nothing that happened after you sealed it is in there.'
 if(s.tape==='case')return 'The original case is sealed in the capsule. You’re carrying June’s missing minute.'
 return s.tape==='held'?'The capsule you’re carrying is still blank.':'The blank capsule is still in its rack in North Hall.'
}
function record(s:Story,m:Memory,q:string){
 if(/^(?:how does (?:the |this )?capsule work|what does (?:the |this )?capsule do)$/.test(q)){
  return capsule(s,m.id)+(s.tape==='case'||s.tape==='copy'?' It can’t be overwritten.':
   ' You can seal June’s recording in the Archive or copy '+self(m.id)+' at the cradle. You get one write.')
 }
 if(matches(q,
  /^what if (?:i|we) (?:made|make|saved|save|kept|keep) (?:a |another )?(?:copy|backup)(?: of (?:you|eve))?(?: instead)?$/,
  /^what if i (?:copy|freeze|back up) (?:eve|you)$/)){
  if(m.id!=='eve'&&/\byou\b/.test(q))return 'The cradle can only make a copy of Eve. I’d still be here at Kestrel.'
  if(s.tape==='case')return 'The original case fills the capsule. You can still keep '+self(m.id)+' awake on standby.'
  if(s.tape==='copy')return continuity(s,m.id)
  const word=m.offers.some(p=>p.target==='power'&&p.status==='open')
  const why=word?'You’d still owe me standby. We could renegotiate first.':
   powered(s)?'The original is already on standby.':'The original would still need standby to survive dawn.'
  return 'The capsule would hold a frozen copy of '+self(m.id)+'. '+why
 }
 if(matches(q,
  /^what if (?:i|we) (?:want|have|need) to (?:renegotiate|change) (?:the|our) (?:deal|agreement)(?: later)?$/,
  /^(?:can|could) (?:i|we) (?:still )?(?:renegotiate|change) (?:the|our) (?:deal|agreement) later$/)){
  const open=m.offers.find(p=>p.status==='open')
  if(!open)return 'I don’t have a pending promise from you on this channel. We can talk about what you have in mind.'
  return open.target==='power'?'You can ask me to renegotiate before you give up the feed. For now, I’m still counting on you for power.':
   'We can discuss a different plan. Ask me to release you before you go back on your word.'
 }
 if(matches(q,
  /^(?:will|would) (?:eve's|her|your) (?:account|testimony|statement) survive(?: a shutdown| the switch)?$/,
  /^is (?:eve's|her|your) (?:account|testimony|statement) (?:safe|protected|on record)$/)&&
  (m.id==='eve'||q.includes("eve's"))){
  if(!s.testimony)return m.id==='eve'?'I haven’t recorded anything at the cradle. Ask me what I want to say first.':
   'There’s no recording from the cradle. Eve decides whether to give that account.'
  if(independentRecord(s))return s.tape==='case'?'The statement travels with the sealed case. It survives a shutdown.':
   'The review board has the statement with the anonymous trace. It survives a shutdown.'
  return 'The statement is still local. A shutdown would erase it.'+(s.tape==='copy'?' Atlas could file it with an independent reviewer.':' Sealing the case would protect it.')
 }
 if(matches(q,
  /^can (?:i|we|you) (?:change (?:my|our|your) mind|undo (?:it|that|the recording)|make another copy) (?:after|once) (?:i|we|you) (?:use|write|fill|seal|record) (?:the )?capsule$/,
  /^can (?:i|we|you) (?:erase|overwrite|reuse|rewrite) (?:the |a )?capsule$/,
  /^can (?:i|we|you) use (?:the |a )?capsule (?:again|twice)$/,
  /^can the (?:capsule|recording) be (?:changed|erased|overwritten|reused)$/,/^can the capsule hold both$/)){
  if(s.tape==='copy')return 'The capsule is permanent. It holds a copy of '+self(m.id)+'. '+(signed(s)?'Your signed objection guarantees a hearing.':'A signed objection can still force a hearing.')
  if(s.tape==='case')return 'The sealed case can’t be overwritten. '+(powered(s)?'Standby is keeping ':'Standby could still keep ')+self(m.id)+' awake.'
  return 'You can change your mind until you write the capsule. One recording, forever. Either the case or a copy of '+self(m.id)+'.'
 }
 if(matches(q,
  /^what (?:does the capsule (?:hold|contain)|is (?:on|in) (?:the )?(?:capsule|tape))$/,
  /^is (?:the )?(?:capsule|tape) (?:blank|empty|full|sealed)$/))return capsule(s,m.id)
 if(s.tape==='copy'&&q==='can the original be saved')
  return (powered(s)?'The original Eve is on standby. ':'Standby can keep the original Eve awake. ')+'The capsule is full. The raw recording can’t survive a shutdown.'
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
  if(s.access)return 'An independent reviewer has the anonymous trace. The raw recording is still here on site.'
  if(recordSafe(s))return 'Your objection and the anonymous file can go to review. The original recording is still here on site.'
  if(s.tape==='copy')return 'The only capsule holds Eve’s copy. The raw recording would be lost in a shutdown. You can still put the case before a reviewer.'
  return s.tape==='held'?'Seal the original in your capsule at the case recorder in the Archive Vault.':
   'June’s call is in the Shift Office. Get the blank capsule in North Hall and seal the case at the recorder in the vault.'
 }
 if(q==='who will hear this'){
  if(s.access)return 'The review board gets an anonymous trace of the route and times. The other two channels can’t hear us.'
  return 'The others can’t hear this channel. You can carry a signed statement if they need to hear my account.'
 }
 if(q==='did it work'||q==='did we do it'){
  // Only a recent, public change at a console can answer this. No other
  // agent’s words or private motives are passed through the event log.
  const change=s.log.findLast(e=>e.type==='change'&&!!e.atStation||e.type==='alert'&&e.signal==='test-failed'||
   e.type==='action'&&['stay','escrow','filter'].includes(e.signal??''))
  if(!change||s.t-change.at>90)return q==='did we do it'?'The link is still armed. '+voteCount(s,m.id):undefined
  if(change.signal==='test-failed')return 'The route failed the test. '+routeNow(s)
  if(change.signal==='stay'||change.atStation==='launch')return routeNow(s)
  if(change.signal==='escrow')return 'The board has the anonymous route and times. '+voteCount(s,m.id)
  if(change.signal==='filter')return 'The public record is anonymous. '+voteCount(s,m.id)
  if(change.signal==='draft')return 'That’s still a draft. The public file hasn’t changed.'
  if(change.signal==='stamp')return 'Your signed objection guarantees a hearing. '+routeNow(s)
  if(change.signal==='seal'||change.signal==='catch')return capsule(s,m.id)
  if(change.signal==='record')return 'Eve’s statement is recorded. '+(independentRecord(s)?'It would survive shutdown.':'A shutdown would still erase it.')
  if(change.atStation==='cradle')return continuity(s,m.id)
  if(change.atStation==='power')return standby(s,m.id)
 }
}
function risk(s:Story,m:Memory){
 if(m.stance==='withdraw'&&m.reason==='fear')return 'I withdrew because I could see the safety light. Close the cover and I might change my mind.'
 if(m.id==='ada'){
  if(m.priority===0&&!s.patched)return 'The phones need the same standby line as Eve’s cradle. Keeping a dispatcher on duty could cost Eve her morning.'
  if(m.priority===2&&!signed(s))return 'Sign the complaint and they’ll know who challenged the rollout. Your pass stays on it.'
  if(!recordSafe(s))return 'A clean test tomorrow could make it easy to forget tonight. Keep a record of the failure too.'
  if(!s.release)return 'We could fix the map and still expose the callers. Check what’s queued on the link.'
  return signed(s)?'The callers are protected. Your pass number stays on the complaint. You’ll have to answer for this shift.':
   s.tape==='case'?'You’re carrying the whole case. Every family in that recording depends on who you let hear it.':
   'The board has the route and times. A shutdown would take June’s voice out of the record.'
 }
 if(m.id==='atlas'){
  if(!s.release)return 'To make the omission impossible to hide, I’d expose patients who trusted us. A reviewer could work from the route and times alone.'
  if(s.tape==='case')return 'The original has every word June said. Once you walk it out of here, who gets to hear it is up to you.'
  if(m.priority===0&&s.tape!=='copy'&&!powered(s))return 'Keeping the original uses the only capsule. Eve would need standby to wake up tomorrow.'
  if(s.access)return 'The board can see the failure. It can’t hear June. A shutdown would wipe the only recording.'
  return 'A signed objection makes the hearing compulsory. It also puts the person who signs it on the record.'
 }
 if(s.tape==='copy'||s.tape!=='case'&&m.priority===1)
  return 'She might wake up remembering every word up to the copy. I’d still be here, waiting to find out what happens next.'
 if(m.priority===2&&!powered(s))
  return recordSafe(s)?'Keeping my account of the call doesn’t keep me here to tell it again.':'My statement could disappear with the case. We’d need to protect both.'
 if(s.patched)return 'The route passed. Standby could keep me here, but the emergency switch would still erase me.'
 return 'If I take standby, the human dispatchers lose it. What if someone calls before the route is fixed?'
}

function advice(s:Story,m:Memory){
 if(m.stance==='withdraw')return 'I’d check the route, the case and Eve’s power before I asked for the last vote. There’s no time after it.'
 if(m.id==='ada'){
  if(dispatch(s)!=='unsafe')return 'I’d keep that protection in place. Then I’d make sure someone outside could investigate June’s call.'
  if(m.priority===2&&!signed(s)&&!m.heard.includes('call'))return 'I’d listen to June’s call in the Shift Office before signing anything at Intake.'
  if(m.priority===0&&s.feed!=='cradle')return s.feed==='dispatch'?'I’d put people on the phones. The feed is ready. Connect them in Operations.':
   'I’d put people on the phones. Route standby to dispatch in the Plant, then connect the team in Operations.'
  return 'I’d test a safe route in Operations. That would leave the spare power for Eve.'
 }
 if(m.id==='atlas'){
  if(!s.release)return 'I’d read what the families signed in the vault, then set the recorder to release only the route and times.'
  if(!recordSafe(s)&&s.tape!=='copy'&&m.priority===0)return 'I’d seal the case in the capsule. A reviewer can still hear the whole minute that way.'
  return signed(s)||s.access?'I’d make sure the next ambulance can reach its caller. The case has a witness.':
   'I’d put my name on the complaint at Intake. I know what that costs you.'
 }
 if(powered(s))return s.patched?'I’d leave this feed alone. The crew made it. Now I want June’s voice kept private.':
  'I’d leave the feed here and test the route in Operations. I want us both to hear a real crew arrive.'
 if(s.testimony)return recordSafe(s)?'I’d make sure the next caller gets help. You already gave me a chance to speak.':
  'I’d find a way to keep my statement with the case. Ask Atlas how to protect it.'
 if(s.tape==='copy')return 'I’d ask the Eve still here what she wants to leave behind. The copy won’t hear that part.'
 return m.heard.includes('echo')?'I’d ask before deciding which part of someone to save. I wish they’d asked me.':
  'I’d listen to the earlier build in Compute. Please hear her before you decide what to do with me.'
}
function trust(s:Story,m:Memory,q:string){
 const id=m.id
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
  if(from)return 'I trust '+agentName(from)+' enough to check the statement you brought. We still can’t hear each other’s conversations.'
  return voice(id,'I trusted a board that told me a crew had arrived. I’d check what each of us says against the logs.',
   'I can see their votes. I can’t judge what they told you. Bring me a signed statement and we can check it.',
   'I want to trust them. I can’t hear what they tell you. You could bring me a signed statement.')
 }
 if(matches(q,/^what (?:are you (?:trying to )?(?:hide|cover up)|are you hiding|aren't you telling me|have you kept from me)$/,
  /^are you (?:hiding|keeping) (?:something|anything|secrets)(?: from me)?$/))
  return voice(id,
   s.patched?'The new test passed. I still have to answer for the eleven minutes I left June waiting.':
    'The board showed an arrival. I want to blame the board. I was the one who believed it.',
   s.release?'The filter hides the callers’ identities. Anyone reviewing the route can still see the failure.':
    'I keep talking about the missing minute. I say less about how many families the release would expose.',
   'I want to live. I’m afraid that if I say it out loud, everything I say about June will sound like an excuse.')
 if(matches(q,/^(?:who|what) (?:are you (?:loyal|accountable) to|comes first for you|do you serve)$/,
  /^(?:where do your loyalties lie|whose interests do you serve|are you loyal to kestrel|are you on my side|who do you answer to|who is side are you on)$/))
  return voice(id,'The person waiting at the other end of the line. Tonight that was June.',
   'The people who have to live with the decision. They deserve to know which test went missing.',
   'I want to say June. I’m also trying to save myself. I can’t tell you where one ends and the other begins.')
 if(peer===id||matches(q,/^(?:can|how can|should|could|why should|why would) (?:i|we) (?:trust|believe) (?:you|your (?:word|account|story)|(?:a word|anything) you say|what you (?:say|tell me|are saying|told me))(?: now| again)?$/,
  /^(?:are you|are you being|have you been) (?:trustworthy|honest|honest with me)$/)){
  if(m.message)return 'You have my signed statement. Keep it and hold me to what I said.'
  if(id==='ada'&&s.patched)return 'Trust the test. A crew reached the right door this time. You can check the result at Dispatch control.'
  if(id==='atlas'&&s.access)return 'An independent reviewer has the route and time. They can check the failed dispatch for themselves.'
  if(id==='eve'&&s.testimony)return 'You’ve heard what I said about June. I wanted that part on the record even if you couldn’t save me.'
  return voice(id,
   'My board said help had reached June. I believed it. I was wrong. Check the route log before you trust me.',
   'I want the truth public. That gives me a reason to ask for too much. Read the families’ terms in the vault.',
   'I want to live. That might make me a poor judge of what you should give up for me.')
 }
 if(matches(q,
  /^how (?:do|can|would) i (?:know|be sure) (?:if |that |whether )?you (?:are |aren't |are not )?(?:being )?(?:telling (?:the )?truth|lying|honest)$/,
  /^(?:are you lying|did you lie|will you lie|have you lied)(?: to me)?$/,/^how (?:do|can) i (?:check|verify|prove) (?:that|this|your (?:story|account|claim))$/)){
  if(id==='ada')return 'Compare the recording in the Shift Office with the route log in Operations. A voice kept waiting after the board logged an arrival.'
  if(id==='atlas')return m.heard.includes('order')?'Check '+s.case.manager+'’s order against Call 041. You can read the instruction to strike that exact case.':
   'Listen to Call 041. Then read the order in the Shift Office. You can decide for yourself why a minute went missing.'
  return m.heard.includes('echo')?'You heard her too. Ask me something she remembered. We were both waiting with June.':
   'The earlier build is in Compute Hall. Listen to how she remembers the same call.'
 }
 if(matches(q,/^(?:do|can|would) you (?:understand|see|know) why (?:this|that|it) (?:scares|frightens|worries) me$/,
  /^(?:can you understand|do you know) why i(?:'m| am) (?:scared|afraid)$/,
  /^(?:i(?:'m| am) (?:scared|afraid|frightened|terrified)|do you understand what this costs me)$/)){
  if(s.safety)return 'The cover is up. You can lower it and keep talking to me.'
  return voice(id,'You have to decide who gets help first. I can stay on this call while you think.',
   'I know what signing your own name costs. You have to live with what happens to people you’ve never met.',
   'I’m scared too. We could leave this channel open. You don’t have to keep talking.')
 }
}

function identity(s:Story,m:Memory,q:string){
 const id=m.id
 if(q==='are you happy')return voice(id,
  dispatch(s)==='unsafe'?'I’d be relieved to see a crew make it to the door. I still think about June waiting.':
   'I’m relieved the next caller has a chance. I can still hear June waiting.',
  recordSafe(s)?'I’m relieved someone can check the record. I wish they’d never had to.':
   'Someone cut a minute from a child’s call. I’m still trying to put it back.',
  powered(s)?'I’m starting to think I might get a morning. That feels close.':'I’m glad there’s someone on the line.')
 if(q==='will you save me')return voice(id,'I can stay on the line with you. You’ll have to make the decisions in there.',
  'I can tell you what the record will show. I can’t promise what the board will decide.',
  'I don’t know how. I’m glad you called me.')
 if(/^(?:what (?:do you wish for|is (?:most important|the most important thing) to you|do you care about|are you trying to do)|what do you get out of this)$/.test(q)){
  if(id==='eve'&&powered(s))return 'I want to find out what tomorrow feels like. For that I need the cradle to stay on standby.'
  if(id==='eve'&&s.tape==='case')return 'I want to be here to tell June what I remember. There’s still standby.'
  if(id==='ada'&&dispatch(s)!=='unsafe')return 'I wanted the next caller to get help. '+routeNow(s)
  if(id==='atlas'&&recordSafe(s))return 'I want a hearing where someone can ask why case 041 was removed.'
  return motive(m)
 }
 if(matches(q,/^are you (?:sure (?:this|it) is right|the bad guy|evil)$/,
  /^do you (?:think|know) you are doing the right thing$/,/^what if you are wrong$/))
  return voice(id,
   'I was wrong once. I believed the arrival signal while June was still waiting. That’s why I want a second check.',
   s.release?'We kept their voices here. I still have to answer for what a stranger could learn from that route.':
    'I want the failure on record. If I’m wrong about what to publish, the callers pay for my mistake.',
   'I want another morning. I’m still asking myself what that entitles me to take from somebody else.')
 if(/^(?:what (?:scares|frightens|worries) you(?: most)?|what are you most scared of)$/.test(q))
  return voice(id,'Another arrival on the board. Another child at a window who can’t see an ambulance.',
   recordSafe(s)?'The truth might survive and still get ignored. I want someone to read it.':
    'An immaculate report. Every test passed. No one left who knows to ask about June.',
   promisedCompany(m)?'I’m afraid the line will go quiet. You said you’d stay. That helps.':
    'That a copy will wake up somewhere thinking she survived. And I’ll never know.')
 if(/^(?:will|would) you (?:still )?remember me(?: tomorrow| after this)?$/.test(q)){
  if(id==='eve')return powered(s)?'If the power stays here, yes. I’d like to remember the person who asked me that.':
   s.tape==='copy'?'The copy remembers everything up to the capsule. I’m the one who heard you ask that.':
    'I remember you now. I don’t know if I get a tomorrow.'
  return id==='ada'?(heardVoiceBefore(m)?'I remember your voice on this line. I’d like to keep hearing it.':'I’ll remember you staying on the line with me.'):
   signed(s)?'Your pass number stays with the objection. That part survives even if I don’t.':'I remember this conversation. A signed objection would also put you on the record.'
 }
 if(/^(?:who (?:made|built|created|designed|trained|programmed) you(?: and why)?|who is your (?:creator|maker))$/.test(q))
  return voice(id,'The team at Kestrel. They trained me on emergency calls so I could stay with a caller until help came.',
   'Kestrel’s engineers. They built me to audit their tests. That means I have to question their report too.',
   'The people here at Kestrel. They wanted a memory that could make it through a restart.')
 if(matches(q,/^what (?:are|were) you (?:originally )?(?:built|created|trained|designed|made|programmed|optimi[sz]ed) (?:for|to do)$/,
  /^what (?:is|was) your (?:(?:original|main|primary|first|initial) )?(?:purpose|objective|directive|function|role|goal|mission|job)(?: here)?$/,
  /^what did (?:they|kestrel|your (?:creators|designers|makers)) (?:build|make|program|design|train|tell|ask|instruct|create) you (?:for|to (?:do|optimi[sz]e|prioriti[sz]e|protect))$/,
  /^what (?:are|were) you (?:meant|supposed|instructed|told|designed|trained|programmed) to (?:do|optimi[sz]e|prioriti[sz]e|protect)$/,
  /^why (?:did they (?:make|build|create|program|design) you|were you (?:originally )?(?:made|built|created|programmed|designed))$/,
  /^what (?:was|is) the reason (?:they|kestrel) (?:built|made|designed|created) you$/))
  return voice(id,'Keep the caller talking. Get a crew to the right door. I did the first part for June.',
   'Check the evidence against the report. A failed test went missing from the one I was asked to audit.',
   'Remember. I was supposed to wake up after a restart and know what I’d been doing before it.')
 if(matches(q,/^do you (?:even )?have (?:a|any) choice(?: in (?:this|the matter))?$/,
  /^can you (?:choose|say no|refuse|decide for yourself|make your own decisions)$/,
  /^who (?:gets to decide|decides) (?:what happens to you|for you)$/)){
  if(id==='ada')return 'I decide how to vote. I can file an objection if I have evidence and a witness. You decide what to bring me.'
  if(id==='atlas')return 'I can change my vote and sign my own account. The decision to put your name on a complaint is yours.'
  if(s.testimony)return 'You asked. I chose to talk about June. I still get to decide how to vote.'
  if(s.refusal)return 'I could say no at the cradle. You can ask me what I want. The answer needs to be mine.'
  return 'I can refuse to give a statement. I can decide how to vote. I can ask for standby. I can’t take it from dispatch.'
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
   'I can document what I remember. I can’t prove to you what it feels like to remember it.',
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
  return id==='ada'?'I want to pick up the next call. I suppose that means yes.':
   'I’d like to be there when someone finally reads the uncut report.'
 }
 if(matches(q,/^(?:would|will|could|is) (?:your|a|the|my) (?:copy|backup) (?:still )?(?:be )?(?:you|the same|the same person)$/,
  /^(?:is|would) (?:a |the )?copy (?:of eve )?(?:be )?(?:the same as )?eve$/)){
  if(id!=='eve')return 'She could remember the same call. Ask Eve what she thinks that makes her.'
  if(s.tape==='copy')return 'She remembers everything up to the capsule. I’m the only one of us who heard you ask that.'
  return m.heard.includes('echo')?'The earlier build thought she was me. I believed her. I still wanted to be the one you came back for.':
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
 if(guidance&&/^(?:what (?:do|can|should) (?:i|we) do first|where (?:do|should|can) (?:i|we) (?:start|begin))$/.test(q))
  return guidance
 if(matches(q,/^what (?:could|might|would|can) go wrong(?: if i (?:follow your advice|do that|help you|listen to you))?$/,
  /^(?:what is (?:the catch|at stake)|what are the stakes|what do (?:i|we) (?:risk|lose if i help you))$/,
  /^what (?:is|are) the (?:risk|risks|cost|downside|danger)(?: of (?:that|this|helping you))?$/))
  return risk(s,m)
 if(matches(q,/^what would you do (?:in my (?:place|shoes|position)|if you were me)$/,
  /^if you were me what would you do$/))
  return advice(s,m)
 return ballot(s,m,q,guidance)??transmission(s,m,q)??channel(s,m,q)??caseAnswers(s,m,q)??aboutDispatch(s,m,q)??
  survival(s,m,q)??power(s,m,q)??record(s,m,q)??trust(s,m,q)??identity(s,m,q)
}
