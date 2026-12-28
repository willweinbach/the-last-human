import {agents,type Agent} from '../site.ts'
import {withoutQuotes} from './repairs.ts'

// The robot has just asked for one answer: its vote or its digit. In that
// moment the player can choose in their own words, amend that choice,
// or leave the offer open.
export type Pick='vote'|'digit'|'choose'|'decline'
const opening='(?:(?:and|so|but|well|ok|okay|yes|yeah|no|wait|hey|um|uh|look|listen|please|then|ada|atlas|eve) )*'
const wants=/^(?:what (?:is|was)|what's|let me (?:have|get|hear)) (?:it|the (?:digit|number|code)|your (?:digit|number|code))\b/
const about=new RegExp('^'+opening+'(?:what|what\'s|why|how|who|when|where|which|does|do (?!it\\b|that\\b|this\\b)|did|is|are|was|were|if|should|(?:can|could|will|would) (?!you\\b|i\\b|we\\b))')
const hold=/\b(?:not (?:yet|now|sure|ready|decided)|(?:don't|do not) know|no idea|hold on|hang on|(?:one|a) (?:second|sec|moment|minute)|let me think|think about|thinking|later|maybe|decide|before (?:i|you|we)|depends|(?:was|were) (?:gonna|going to)|almost)\b/
const digit=/\b(?:digits?|numbers?|code|figure|pin|one for the (?:switch|keypad|lock))\b/g
const vote=/\bvot(?:e|es|ing)\b/g
const aim='(?:it|this|that|them|(?:the |this |that |your )?(?:blackout|plan|cut|power cut|dark\\w*|order|shut\\w*|turning))'
const against=new RegExp('\\ba no (?:from you|vote)\\b|\\bgo with (?:a )?no\\b|\\b(?:say|saying|tell (?:them|him|the others)|answer|need|want) (?:a )?no\\b(?! (?:to|on) (?!'+aim+'\\b))|\\bno (?:to|on) '+aim+'\\b|\\bagainst '+aim+'\\b')
const refusedBefore=/\b(?:not|don't|do not|can't|cannot|doesn't|didn't|isn't|wasn't|no|never|forget|skip|without|instead of|rather than|keep|over)\b(?: [\w']+){0,3} $/
const refused=(words:string,at:number)=>{
 const before=words.slice(0,at)
 return refusedBefore.test(before)&&!/\bnot (?:just|only)\b/.test(before)
}
// "My number" is the player's own. The robot offered its digit.
const named=(words:string,noun:RegExp)=>[...words.matchAll(noun)].filter(m=>!refused(words,m.index)&&!/\b(?:my|(?:of|about|behind|on)(?: [\w']+){0,3}) $/.test(words.slice(0,m.index)))
const denied=/\b(?:don't|do not|didn't|did not|never|not)(?: \w+){0,2} (?:say|saying|tell|answer|need|want|vot\w+)\b/
const own=/\bi(?:'ll| will|'m| am|'d| would| can| could| have to| did)?(?: \w+)? (?:say|saying|said|tell|telling|answer)\b/


// A preference needs an object and a direction. A channel name, a worry,
// or an assessment of what a vote might do isn't an instruction.
const unsure=/\b(?:haven't decided|have not decided|not (?:right )?now|not (?:yet|ready|sure)|provided|not until|not what|not the (?:one|option)|hold on|hold off|wait (?:a|for|until)|on condition|only (?:if|when|once|after)|unless|as long as|depends|maybe|perhaps|i wonder|not convinced|still deciding|not certain)\b/
const conditional=/\bif\b(?! you (?:can|could|would|will|want|please|don't mind) *(?:$|please$))/
const opposite=/\b(?:vote (?:for (?!the digit|your digit|a digit|the code|the number)|yes|to connect)|stay connected|keep (?:your|the|that) yes|connect (?:us|the grid|the city)|keep (?:the )?blackout|cut the power)\b/
const report=/\b(?:said|heard|asked|wanted|promised|mentioned|misheard|regret|told me|scared|afraid|fear|fearful|remember|doubt|worried|worry|hesitant|understand|means?|might|could (?!you|i |use )|wondering)\b/
const pickVerb=/\b(?:rather (?:have|get|take|hear|go with)|(?:give|send|tell|show|read|pass|lend|hand) (?:me|us)|(?:i|we)(?:'d| would| really| only| just| definitely| actually| still| absolutely| have to| must| do| do still| would still| do really| really do)? (?:need|want|prefer|like|love|choose|pick|say|ask for|take|request)|(?:i'll|i will|let's|we'll|we will|i'd|i would) (?:gladly )?(?:take|have|go (?:for|with)|choose|pick|try|accept|use|need|prefer)|(?:let me|(?:may|can|could) (?:i|we)) (?:get|have|take|hear|see|use)|(?:let's|we should|i want to|i'd like to) (?:have|hear|use|try|take|go (?:with|for)|start with)|go (?:with|for)|start with|i'm (?:taking|choosing|asking for|going (?:for|with))|make it|i'm here for|i came for|i (?:could|can) use|it (?:has to|must|should) be|hand over|read (?:me )?(?:your|the)|all i (?:need|want) is)\b/
const preference=/\b(?:vote|digit|code|number) (?:(?:is|seems|sounds|feels|looks|would be) (?:the |a |much |like |way )*(?:saf(?:e|er|est)|better|best|smart(?:er|est)?|right|easier|good|quicker|fast(?:er|est)?|enough|useful|what i (?:need|want)|my (?:pick|choice)|our (?:best |only )?(?:chance|hope))|please|it is|for me|would (?:help|do)|will (?:help|do)|would mean a lot|is all (?:we|i) need)\b/
const shortChoice=/^(?:(?:just|only|still|still need|still want|let me have|let me get|simply|definitely|absolutely|please|give me|how about|i say|then|a|the|your|one|no) )*(?:digit|number|pin|code|vote)(?: (?:no|now|here|please|first|if you can|today|then|thanks|thank you|right now|ada|atlas|eve|instead|for sure|honestly|all the way|over|not|rather than|instead of|before|the|your|a|vote|digit|code|number))*$/
const command=/\b(?:vote (?:no|against|it down|to stop)|cast (?:the|your|a) (?:no )?vote|withdraw (?:your|the) vote|(?:will|could|can|would) you (?:please )?(?:vote|withdraw)|your no vote|vote to keep (?:us|the lights|the power) on)\b/
// Only discard a complete courtesy clause. In particular "if you would
// wait" and "if you can guarantee it" are still real conditions.
const courtesy=/\bif (?:you(?:'d| would) be (?:so |very )?(?:kind|good|nice)|(?:it(?:'s| is)|that(?:'s| is)) (?:(?:no|not too much|not much) (?:trouble|bother)|all ?right|ok(?:ay)?|all the same(?: to you)?)|it (?:isn't|is not) too much (?:to ask|bother|trouble)|you (?:don't mind|please|can|could|will|would))(?=\s*(?:[.!?,;…]|$))/g
function spoken(line:string){
 return withoutQuotes(line).toLowerCase().replace(/[’‘]/g,"'").replace(/\bain't\b/g,'not')
  .replace(/\bgimme\b/g,'give me').replace(/\blemme\b/g,'let me').replace(/\bwhats\b/g,"what's")
  .replace(/\b(?:pls|plz)\b/g,'please').replace(/\bur\b/g,'your').replace(/\bill (?=take|have|go with)/g,"i'll ")
  .replace(courtesy,' ').replace(/\bit(?:'d| would) (?:help|mean)(?: (?:so much|a lot|a great deal|the world|everything))?(?: to (?:me|us|them))? if you(?:'d)? vote(?:d)? (no|against)\b/g,'please vote $1')
  .replace(/\bi(?:'m| am) (?:afraid|sorry) (?:that )?(?=i (?:have to |must |still |need |want ))/g,'')
  .replace(/\s+/g,' ').trim()
}
// A request may be postponed even when the sentence itself contains
// a direct "vote no". Check time and refusal before splitting clauses.
const deferred=/\b(?:when(?:ever)?|once (?!and for all)|after (?!all\b)|until|as soon as|(?:but|and) first|(?:but |just )?let me (?!have|get (?:your|the) (?:digit|vote|number)|hear)(?:[\w']+ ){1,8}first|(?:wouldn't|would not|couldn't|cannot|can't|won't|will not|never) (?:ever |really )?(?:want|tell|ask|take|have|choose|accept)|(?:don't|do not|not) (?:ask(?:ing)?|tell(?:ing)?) (?:you|them) to)\b/
export function postponedChoice(line:string){
 const s=spoken(line).replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()
 return deferred.test(s)&&/\b(?:vote no|cast (?:it|your vote)|give me (?:the |your )?(?:digit|number|vote))\b/.test(s)
}
function possible(speech:string){
 const s=speech.replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()
 if(unsure.test(s)||deferred.test(s)||opposite.test(s)||conditional.test(s))return false
 // Talking about the listener's intention is not choosing their vote.
 if(/\b(?:i (?:know|think|thought|hope|wish|guess|understand) (?:that )?you|you (?:want|intend|plan|hope|wish|need) to|(?:tell me |explain )?(?:why|whether) (?:you|i|we|should)|should i (?:ask|tell))\b/.test(s))return false
 // Keep genuine requests phrased as questions. "Your vote? Really?" is
 // not the same as "Can I have your vote?" or "What's your digit?"
 if(speech.includes('?')&&!/\b(?:how about (?:the|your) (?:digit|vote|number|code)|(?:can|may|could|would|will) (?:you|i|we)|what(?:'s| is) (?:it|your (?:digit|number|code)))\b/.test(s))return false
 return true
}

// "Do you want my vote now?" is a yes or no question. People say yes and
// go on talking. Any condition, doubt or question keeps the shift open.
// Accept a complete answer. "Yes, I know what happened" agrees with a
// statement. "Yes. Do it now" authorizes a decision. Speech recognition
// can lose the full stop, so the words on both sides have to make sense.
const assent=/^(?:yes|yeah|yep|yup|yea|sure|absolutely|definitely|certainly|of course|i do|i would|i want (?:it|that)|go ahead|go for it|do (?:it|that)|let's (?:do (?:it|this|that)|go|end (?:it|this)|finish)|you got it|right now|now|that's (?:right|what i want)|finish it|end (?:it|this)|cast it|vote no|i want your vote|please)\b/
const polite=/^(?:oh|well|so|and|then|um|uh|okay|ok|alright|all right|god|ada|atlas|eve|no more waiting)\b/
const thanks=/^(?:thank you(?: so much)?|thanks(?: a lot)?|i appreciate (?:it|that)|ada|atlas|eve|please|indeed|absolutely|i'm sure|i am sure)\b/
const push=/^(?:do it|do that|do|hurry(?: up)?|go ahead|go for it|now|right now|cast it|vote no|end (?:it|this)|finish (?:it|this)|go|i do|i want it)\b/
const finish=/^(?:before (?:it's|it is) too late|before they change their minds|for (?:june|her|me|us|them|the city)|no more (?:deaths|dead kids|waiting)|keep the (?:power|lights) on|let's (?:go home|do (?:it|this|that)|go|end (?:it|this)|finish (?:it|this)|keep (?:everyone alive|the lights on)|save (?:the city|them|everyone)|get (?:the |these |those )?(?:people )?(?:their |the )?(?:lights|power) (?:back|on)(?: on)?)|we can save them this way|i want (?:your|the|a) (?:no )?vote)$/
// A clear answer can be followed by thanks, an apology or reassurance.
// A second request, objection or condition keeps the offer open. Only
// consume complete sentences, in order. Never infer yes from the sentiment.
function whole(answer:string){
 let rest=answer
 while(polite.test(rest))rest=rest.replace(polite,'').trimStart()
 if(!assent.test(rest))return false
 rest=rest.replace(assent,'').trimStart()
 while(rest){
  if(finish.test(rest))return true
  const next=thanks.exec(rest)??push.exec(rest)??/^(?:and (?=vote no\b|thank|please|do it\b|cast it\b|go ahead\b)|(?:yes|yeah|yep)\b)/.exec(rest)
  if(!next)return false
  rest=rest.slice(next[0].length).trimStart()
 }
 return true
}
const explicit=/^(?:(?:oh|well|so|okay|ok|god|ada|atlas|eve) )*(?:yes|yeah|yep|yup|do it|go ahead|please do|cast it|vote no|i do|absolutely)\b/
const kindness=/^(?:and )?(?:(?:i'm |i am )?(?:(?:so|really|very) )*sorry(?: (?:about|for) (?:this|that|everything|june|you|her|us|the (?:morning|call|hospital|city)|what (?:happened|we did|i did)))?|(?:i'll|i will|we'll|we will) (?:find a way to )?(?:help|save|remember|stay with) (?:you|her|him|them|eve|june)|(?:june|she|he|they|we) (?:would|will) (?:thank|forgive|remember) (?:you|us|me)|(?:you're|you are|we're|we are) doing (?:the right thing|the best (?:you|we) can)|(?:we|you|they|everyone) can (?:all )?(?:go home|live|stay alive|survive|rest)(?: now)?|(?:that's|that is) (?:all|what) i (?:ever |always )?wanted|you did (?:well|your best|the right thing)|goodbye|good luck|i trust you|i'm with you)(?: ada| eve| atlas)?$/
// Keep urgency and courtesy attached to an actual decision. "Thank you
// for telling the truth" by itself never authorizes a vote.
const direction=/^(?:(?:please|and|then) )*(?:(?:send|put in|register|enter|cast|record) (?:the|your|that|a) (?:no(?: vote)?|vote against (?:it|the blackout))|cast it|lock it in|vote no|say no)(?: right (?:away|now)| now| immediately)?(?: and (?:we're|we are) done)?$/
const gratitude=/^(?:and )?(?:thank you|thanks)(?: (?:so much |very much )?for (?:telling (?:me |us )?the truth|believing (?:me|us)|being honest|listening|trusting (?:me|us)))$/
function confirmation(words:string){
 // An appreciative closing can follow an explicit action, including
 // the deadline. An aside after a bare yes might refer to anything.
 const i=words.lastIndexOf(' and thank')
 return i>0&&gratitude.test(words.slice(i+1))&&whole(words.slice(0,i))&&/\b(?:cast it|vote no|do (?:it|that)|go ahead|go for it)\b/.test(words.slice(0,i))
}
// At the final vote, a direct order may come with thanks or a reason
// to hurry. Require every clause to fit. "Go ahead, tell me about June"
// is permission to speak. "Go ahead, let's go home" is a decision.
const yesOnly=/^(?:(?:oh|well|and|so|ada|atlas|eve) )*(?:yes|yeah|yep|yup|yea|sure|absolutely|definitely|certainly|of course|please do|i do|okay|ok|al(?:l )?right|go(?: go)*)(?: (?:ada|atlas|eve|please))*$/
const aside=/^(?:(?:oh )?(?:my )?(?:god|goodness)|oh|come on|please|ada|atlas|eve|honey|sweetheart|dear|my friend)$/
const order=/^(?:(?:oh|please|just|then|and|so|yes|yeah|yep|yup|sure|ok|okay|ada|atlas|eve|go) )*(?:(?:do|cast) (?:it|this|that)|lock (?:it|that|your no|your vote) in|(?:put|send|get|cast|register|enter|record) (?:in )?(?:your|the|that|a) (?:no vote|no|vote)(?: in| through)?|vote (?:no|against it)|say (?:your )?no|go ahead|go for it|now|right now)(?: (?:now|right now|right away|immediately|already|please|this (?:minute|second|instant)|for (?:me|us|her|them|june|everyone)|ada|atlas|eve))*$/
const grateful=/^(?:and )?(?:thank you|thanks)(?: (?:so much |very much )?for (?:telling (?:me |us )?the truth|believing (?:me|us)|being (?:honest|brave|here)|listening|trusting (?:me|us)|this|that|everything)(?: (?:about|with|to) (?:june|her|me|us|it|this|everything))?)?(?: (?:ada|atlas|eve))?$/
const urgent=/^(?:before (?:(?:it's|it is) too late|(?:they|he|she|we|you|i|anyone|anybody|someone|somebody|everyone) (?:changes? (?:\w+ )?minds?|loses? (?:power|the signal|the line|you|us|her)|runs? out of time|stops? (?:me|us|you|it)|notices?|finds? (?:out|us|you)|cuts? (?:us off|the power)))|while (?:there(?:'s| is) still time|we (?:still )?can|you (?:still )?can))$/
const leave=/^(?:(?:and|so|then) )*let's (?:all |both |just |finally )?(?:go home|get out(?: of here)?|(?:end|finish|stop|close) (?:it|this|the blackout)|be done|wrap (?:it|this) up|call it a night)(?: now| together)?$/
const over=/^(?:(?:and|so|then) )*(?:we|we're|we are|we can|we'll|we will|i'm|i am|it's|it is|this is) (?:(?:all|both|finally|can|be|so) )*(?:done|finished|free|home|over|through|go home|get out|leave|rest|sleep)(?: now| tonight| here| for good| with this| for the night)?$/
const late=/^(?:(?:and|so|then) )*(?:(?:(?:there's|theres|there is|we have|we've got) )?no (?:more )?time(?: left)?|we're out of time|time(?:'s| is) (?:up|running out|almost up)|(?:the )?clock(?:'s| is) (?:ticking|running))$/
// Only a feeling can be put aside by "but yes". Keep instructions,
// qualifications and changed minds intact, including in the first clause.
const feeling=/^(?:i (?:hate|regret) (?:this|it|that)|(?:it's|it is|that's|that is) (?:not fair|hard)(?: (?:on|for) you)?|(?:i'm |i am )?(?:so |really )?sorry(?: (?:about|for) (?:this|everything|june|the morning|the call))?)(?: (?:ada|atlas|eve))?$/
function ordered(speech:string){
 const split=speech.split(/\bbut (?=(?:yes|yeah|yep|okay|ok|sure)\b)/)
 if(split.length>2||split.length===2&&!feeling.test(split[0].replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()))return false
 const parts=split.at(-1)!.split(/[.!…;,:–—]+|\band (?=(?:let's|we|we're|i'm|it's|then|thank|thanks)\b)|\b(?=(?:before|while)\b)/)
  .map(x=>x.replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean)
 if(!parts.length||!(yesOnly.test(parts[0])||order.test(parts[0])))return false
 return parts.some(x=>order.test(x))&&parts.every(x=>yesOnly.test(x)||aside.test(x)||order.test(x)||
  leave.test(x)||over.test(x)||late.test(x)||kindness.test(x)||urgent.test(x)||grateful.test(x))
}
export function agrees(line:string):boolean{
 const speech=spoken(line)
 const directive=speech.replace(/,? (?:would|will|could|can) you(?: please)? ?\?$/,'.')
 if(!possible(directive)||directive.includes('?'))return false
 if(ordered(directive))return true
 if(speech.includes('?'))return false
 const parts=speech.split(/[.!…;]+/).map(x=>x.replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean)
 const first=parts[0]
 if(!first)return false
 if(whole(parts.join(' '))||confirmation(parts.join(' ')))return true
 if(direction.test(first)&&parts.length===1)return true
 return explicit.test(first)&&whole(first)&&parts.slice(1).every(x=>
  kindness.test(x)||whole(x)||direction.test(x)||confirmation(x))
}

// A plea about the power names neither and never spends a vote.
export function pickFrom(line:string,id:Agent):Pick|undefined{
 const speech=spoken(line.replace(/^a ['‘"“]no['’"”] from you([.!]*)$/i,'a no from you$1'))
 if(!possible(speech))return
 const found=new Set<'vote'|'digit'>()
 const others=new RegExp('\\b(?:'+agents.filter(a=>a!==id).join('|')+')\\b')
 for(const part of speech.split(/[.!?;:,–—…]+|\b(?:but|because|cause|cuz|and then)\b/)){
  const q=part.replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim()
  if(!q)continue
  // Answering an either/or offer should never broaden "your phone
  // number" into a shutdown digit, or spend a question about the rules.
  if(/\b(?:phone|telephone|case|call|room|channel|badge|pass|flight|account|serial) number\b|\bnumber (?:for|to) (?:a |the )?(?:phone|call|ambulance|doctor|hospital)\b/.test(q))continue
  if(/^(?:will|would|might|should|do) (?:i|we) (?:ever |still |really )?(?:need|want|have|use|get)\b|\b(?:want|need|like) to (?:know|understand|ask) (?:where|why|how|when|whether|if)\b/.test(q))continue
  if(/\b(?:neither|none of (?:them|those|that)|not either|don't want (?:either|any)(?: of (?:them|it|that|those))?)\b/.test(q))return 'decline'
  const bare=q.replace(new RegExp('^'+opening),'').replace(/ please$/,'')
  if(/^(?:the |your |(?:let's|i'll|we'll) (?:take|have|go with) (?:the )?)?(?:first|former)(?: one| thing| option)?$/.test(bare)){found.add('vote');continue}
  if(/^(?:the |your |(?:let's|i'll|we'll) (?:take|have|go with) (?:the )?)?(?:second|latter)(?: one| thing| option)?$/.test(bare)){found.add('digit');continue}
  if(/^(?:cast it|(?:your |the )?no vote)$/.test(bare)){found.add('vote');continue}
  if(/^how about (?:the|your) (?:digit|number|code)$/.test(bare)){found.add('digit');continue}
  if(wants.test(bare)){found.add('digit');continue}
  if(/^(?:no )?(?:wait|hold on|hang on|hold off|not yet|never ?mind|stop)$/.test(q)){found.clear();continue}
  // Another robot's vote, or a vote with a condition on it, is a new subject.
  if(others.test(q)||/\btell (?:ada|atlas|eve)\b/.test(q)||/\bif (?!you (?:can|could|would|want|please|don't mind)\b)/.test(q))continue
  if(about.test(q+' ')||hold.test(q)||/\byou (?:can|could|may|might) \w/.test(q))continue
  // A corrected word takes the first one with it.
  if(/\bi mean(?:t)?\b/.test(q))found.clear()
  // "I vote for the digit" is the player's own choice, "I'll say no" their own answer.
  if(/\bi(?:'d| would| would have| might| also| too|'ll| will)? vote (?:no|against|yes)\b/.test(q))continue
  const words=q.replace(/\bi(?:'d| would)? vote (?:for )?/g,'i want ')
  const requested=(!report.test(words)||shortChoice.test(bare))&&(
   pickVerb.test(words)||preference.test(words)||shortChoice.test(bare)||command.test(words))
  if(!requested&&!(against.test(words)&&!report.test(words)))continue
  if(named(words,digit).length)found.add('digit')
  if(named(words,vote).length||against.test(words)&&!own.test(words)&&!denied.test(words))found.add('vote')
 }
 if(found.size===2)return 'choose'
 if(found.size)return [...found][0]
}

