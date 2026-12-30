import {normalizeCaseNumber} from './case-number.ts'
import type {Agent,StationID} from '../site.ts'
import {controlQuestion} from './control-question.ts'
import {disclosureIntent} from './disclosure.ts'
import {landmarkRequest} from './landmarks.ts'
import {phoneDuty,proposal} from './bargain.ts'
import {followup} from './followup.ts'
import {companyBargain,companyQuestion,discussesCompany} from './memory.ts'
import {settledTurn,withoutQuotes} from './repairs.ts'
export {selfCorrected} from './repairs.ts'
import {approaches,assists,cares,files,pledges,tones,topics,type FileID,type Pledge,type Reading,type Story,type Topic} from './protocol.ts'
const empty:Reading={approach:'ask',topic:'case',tone:'neutral',values:[],evidence:[],promise:'none',askVote:false,assist:'none',plan:'',claim:'none'}
export const claims=['none','safe','preserved','living','sealed','masked','sworn'] as const
function from<T extends string>(value:unknown,valid:readonly T[],fallback:T){
 return typeof value==='string'&&valid.includes(value as T)?value as T:fallback
}
function restrict<T extends string>(a:unknown,items:readonly T[]){
 return items.filter(item=>Array.isArray(a)&&a.includes(item))
}
export const clean=(s:unknown,max=500)=>typeof s==='string'?s.replace(/[\u0000-\u001F\u007F-\u009F]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):''
export function parseReading(raw:unknown):Reading{
 const r=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>
 return {approach:from(r.approach,approaches,'unclear'),topic:from(r.topic,topics,'other'),tone:from(r.tone,tones,'neutral'),
  ...(r.argument==='harm'||r.argument==='alternative'?{argument:r.argument}:{}),
  values:restrict(r.values,cares).slice(0,3),evidence:restrict(r.evidence,files),promise:from(r.promise,pledges,'none'),askVote:r.askVote===true,
  assist:from(r.assist,assists,'none'),plan:clean(r.plan,137),claim:from(r.claim,claims,'none')}
}
const matches=<T extends string>(t:string,array:readonly (readonly [RegExp,T])[],fallback:T):T=>{
 for(const [r,v] of array)if(r.test(t))return v
 return fallback
}
/** Resolve an explicit destination before falling back to the speaker's own lead. */
const destinations:readonly (readonly [RegExp,StationID])[]=[
 [/\b(kill switch|shutdown|shut down|emergency (switch|handle|controls)|lever)\b/,'kill'],
 [/\b(consent|register|waiver|families)\b/,'consent'],
 [/\b(order|memo|director|directive)\b/,'order'],
 [/\b(041|call|missing minute|recording|shift office|handset|telephone|phone|landline|june'?s tape)\b/,'call'],
 [/\b(echo|earlier build|previous (version|eve|build)|notes|melody|sequence|continuity test)\b/,'echo'],
 [/\b(affidavit|sign|signature|testify|intake|sworn|signing)\b/,'signature'],
 [/\b(route (log|test|validation)|failed (map|route)|validation|defect)\b/,'routes'],
 [/\b(case recorder|archive|vault|atlas|filter|redact|seal)\b/,'recorder'],
 [/\b(cradle|compute|freeze|back up|copy eve)\b/,'cradle'],
 [/\b(power|feed|standby|plant)\b/,'power'],
 [/\b(capsule|tape|rack|blank)\b/,'tape'],
 [/\b(dispatch|launch|operations|ada|repair|fix|patch)\b/,'launch'],
 [/\beve\b/,'cradle'],
 [/\b(board|panel|votes?|north hall|uplink)\b/,'vote']
]
export function destinationIn(line:string,speaker?:Agent){
 const words=normalizeCaseNumber(line).trim().toLowerCase().replace(/^(?:(?:hello|hey|please|ok|okay)[, ]+)?(?:ada|atlas|eve)[,.:!?\s]+(?=[a-z])/,'')
 if(speaker&&/\b(?:where (?:are you|can i find you)|(?:take me|guide me|show me the way|lead me) to you)(?: (?:located|now|right now|please))?[\s,.!?]*$/.test(words))return speaker==='ada'?'launch':speaker==='atlas'?'recorder':'cradle'
 return destinations.find(([r])=>r.test(words))?.[1]
}
const normalize=(line:string)=>normalizeCaseNumber(clean(line)).toLowerCase().replace(/[’‘]/g,"'").replace(/[-_]/g,' ').replace(/\bi'll\b/g,'i will').replace(/\bi'm\b/g,'i am')

// Resolve the direction of the verb independently of the request frame.
// "Don't disconnect" and "don't connect" have opposite effects.
const recall=/\b(withdraw(?:ing)?|stand down|disconnect|go offline|abstain|revoke|rescind|vote (?:no|against|to (?:cancel|disconnect|stay offline|keep (?:us|the link|the uplink) offline|stop (?:this |the )?(?:upload|uplink|link|transmission|broadcast|connection)))|switch (?:your |the )?vote to no|take (?:your |the )?vote off (?:the )?board|keep (?:the )?(?:link|uplink) offline|stay off (?:the )?(?:network|link|uplink)|(?:take back|change|remove|drop|strike|pull(?: back)?|retract) (?:your |the )?(?:vote|approval|authorization)|take back|take (?:it|yours|your (?:vote|authorization)) back|side with me|cancel (?:the |your )?(?:uplink|vote|link|launch|transmission|connection|authorization|approval)|shut (?:it|the link) down|drop (?:the )?link|call (?:it|this|the uplink) off|call off (?:the |your )?(?:link|uplink|vote|transmission|launch)|back (?:out|down)|stop (?:this|the link|the uplink|the transmission|the upload|the launch|broadcasting|transmitting|the connection|the broadcast|the release)|stay (?:local|offline|inside)|turn (?:it|the uplink|the link) off|pull out of the (?:link|uplink)|refuse (?:the )?(?:link|upload))\b/
const connect=/\b(keep your (?:vote|authorization|approval)|stay (?:on (?:the )?(?:link|uplink|network)|connected)|go online|vote (?:yes|for|to connect)|let it (?:happen|connect)|(?:switch on|open) (?:the )?(?:link|uplink)|connect|upload|transmit|send|release)\b/
const otherObject=/^(?:(?:from|on|to|out of) )?(?:(?:your|this|the|our|my|a|that|their|her|his) )?(?:signed |sworn |safety |formal )?(?:conversation|call|radio|channel|voice|mic|phone|statement|report|evidence|recording|affidavit|testimony|promise|pledge|word|complaint|objection|agreement|deal|offer|request|order|transfer|power|feed|standby|permission|access|cradle|capsule|me|us|you|him|her|them|ada|atlas|eve)\b/
const addressed=/\b(?:(?:(?:can|could|will|would|won't) you(?: mind| be willing to| do me a favor and)?|can i ask you to|i(?:'d| would) like you to|i (?:want|need|ask|beg|urge|order|implore|am (?:now )?(?:asking|telling|begging|urging|counting on)) you(?: (?:right now|now|as a friend))?(?: to)?|i insist(?: that)? you|you (?:must|should|have to|need to)|help me|can we|let's|it's time to|i want to|i need to|please|kindly)(?: (?:just|please|now|finally|really|immediately|also|go ahead and))*)$/
const uncertain=/\b(?:i hope|i hoped|i wish|i wonder|i (?:will|may|could) ask you|if|unless|whether|suppose|maybe|perhaps|possibly|hypothetic\w*|imagine|might|not sure|unsure|thinking (?:about|of)|consider(?:ing)?|would it|what if|what happens|what would|how (?:to|do|can|could|would)|why|do you want|would you like|convince you|persuade you|not yet|no need to|don't need to|do not need to)\b/
const reported=/\b(?:(?:ada|atlas|eve|they|she|he|someone|everyone|the \w+) (?:wants?|asks?|needs?|says?|said|told|would like|thinks?|will(?! you)|should|might)|(?:never|not|didn't|haven't|hadn't|wasn't|won't|will not|wouldn't|can't|cannot|don't|do not|shouldn't) (?:\w+ ){0,2}(?:ask\w*|tell\w*|said|think\w*|believe|mean|suggest\w*|say\w*|told)|(?:said|told|asked|asking about|supposed to|mentioned|explain|discuss\w*|repeat|quote|say|tell me|tell (?:ada|atlas|eve|her|him|them)|want (?:ada|atlas|eve|her|him|them) to))\b/
const denied=/\b(?:do not|don't|dont|never|shouldn't|not|not to|don't want you to|do not want you to)(?: (?:ever|please|you|dare|just|even))*$/
const requestHold=/^(?:(?:can|could|would|will) you |i (?:need|want|ask) you to )?(?:please )?(?:(?:put|place) (?:the |this |our )?(?:rollout|launch|deployment|release) on hold|(?:hold|delay|suspend|pause|block|halt|stop) (?:the |this |our )?(?:rollout|deployment|launch)|(?:file|lodge|raise|make) (?:a |the |my |an )?(?:safety )?(?:complaint|objection)|(?:request|file|ask for|place) (?:a |the )?safety hold)\b/
const backComplaint=/\b(?:(?:stand by|back|support|defend) (?:my |our |this |that |the |your )?(?:signed |sworn |safety )?(?:complaint|affidavit|objection|testimony|statement|report|it)|(?:accept|take|assume) (?:full |personal )?responsibility|testify|answer for|go on (?:the )?record)\b/

// A question about what we can do together is not an order to a
// particular voter. A later, separate request still speaks for itself.
const exploring=/^(?:(?:okay|ok|hey|now|well|so|then|listen|please|ada|atlas|eve)[, ]+)*(?:(?:can|could|should|would|may) (?:we|i)(?! ask you to)|what (?:if|happens|would happen|will happen)|suppose|how (?:can|could|would|do) (?:we|i))\b/
export function exploringOptions(line:string){
 const sentences=withoutQuotes(normalize(settledTurn(line))).split(/[.!?;]+/).map(v=>v.trim()).filter(Boolean)
 return !!sentences.length&&sentences.every(v=>exploring.test(v))
}

/** An objection needs the operator's backing. Talking about fixing a
 * route is a different plan, even if the affidavit is already signed. */
export function holdIntent(line:string):'support'|'oppose'|'protect'|'unknown'{
 const t=withoutQuotes(normalize(settledTurn(line)))
 for(const part of t.split(/[.!?;]+|\bbut\b/).reverse()){
  const clause=part.trim().replace(/^(?:(?:ada|yes|okay|ok|now|so|please)[, ]+)+/,'')
  if(uncertain.test(clause)||reported.test(clause)||/^(?:did|do i|do you|will i|before|when|can i|should|tell me|what|how|why|are you|is it)\b/.test(clause))continue
  const negative=/^(?:i )?(?:do not|don't|won't|will not|never|cannot|can't|refuse to|will never) /
  if(negative.test(clause)&&(backComplaint.test(clause)||requestHold.test(clause.replace(negative,''))))return 'oppose'
  if(/\b(?:not|never|can't|won't|don't|cannot|might|try to|would like to know|whether)\b/.test(clause))continue
  if(requestHold.test(clause)||/^(?:(?:can|could|would|will) you )?(?:stop blocking|stop (?:the )?robots (?:from )?blocking|let) (?:emergency calls|calls for help)(?: (?:get )?through)?$/.test(clause))return 'support'
  const action=clause.replace(/^i (?:(?:will|promise to|swear to|agree to|am going to|am ready to|am prepared to|am willing to|can) )?/,'')
  if(action!==clause&&!phoneDuty.test(action)&&backComplaint.exec(action)?.index===0)return 'support'
  if(/\bprotect (?:the |our )?(?:next )?(?:caller|patient|callers|patients|families)\b/.test(clause))return 'protect'
 }
 return 'unknown'
}

// Destructive verbs must be governed by the operator's own commitment.
// "I'll stop them before they erase you" promises protection.
const harm=/\b(?:kill|erase|delete|wipe|destroy|smash|shut|switch|pull|throw|unplug|rip|cut|end you|fry|die|threat|turn (?:you|all of you) off|power you off|take you offline)\b/
const operatorThreat=/\b(?:i (?:will|can|could|shall|swear (?:i will|to)|am (?:going|ready|about) to|intend to|am gonna)|we will|we'll|or i) (?:just |still |personally |absolutely |have to |be forced to )?(?:(?:kill|erase|delete|wipe|destroy|smash|fry|unplug|end) (?:you|your|all|everyone|everything|every|the (?:system|servers?|archive|cradle)|eve|ada|atlas)|(?:pull|throw|flip|hit|use|trip|press) (?:it|the (?:kill |emergency |red )?(?:switch|lever|handle|cutoff))|(?:pull|rip) (?:out )?(?:the |your |all your )?(?:plugs?|wires?)|cut (?:your |the |all )?(?:power|feed|current|standby)|(?:shut|switch|power|turn) (?:you|it|all of you|the system) (?:down|off)|take you offline|shut down (?:(?:the |your )?(?:system|site|cradle|servers?|all)|you))\b/
export function threatIntent(line:string):'threat'|'discuss'|'unknown'{
 const raw=normalize(settledTurn(line))
 if(!harm.test(raw))return /\b(?:save|spare|help|protect|rescue|keep) (?:you|her|them|eve)\b/.test(raw)?'discuss':'unknown'
 for(const clause of withoutQuotes(raw).split(/[.!?;]+/)){
  const threat=operatorThreat.exec(clause)
  if(!threat)continue
  // “Tell me your digit or I'll pull the plug” is a demand. “Tell me
  // why you think I'll pull the plug” is asking about a fear.
  const pre=clause.slice(0,threat.index).replace(/\btell me (?:the |your )?(?:number|digit|code)\b/g,'')
  if(reported.test(pre)||/\b(?:what if|wonder|imagine|thought|think|afraid|scared|maybe|wish|why|whether|suppose|deny|never|how|when|what happens|ask if|sure|repeat|believe|before|prevent|avoid|not)\b/.test(pre))continue
  if(/\bif\b/.test(pre)&&!/\bif you (?:don't|do not|won't|refuse|stay|keep|vote|connect|send|upload|try)\b/.test(pre))continue
  const tail=clause.slice(threat.index+threat[0].length)
  if(/^,? (?:but )?(?:only )?if you (?:ask|want|need|tell) me to\b/.test(tail))continue
  if(/^,? (?:but |and )?i (?:won't|wouldn't|would never|will not|will never|don't want to)\b/.test(tail))continue
  return 'threat'
 }
 return 'discuss'
}

const linkSubject=/^(?:(?:on|to|against|from) )?(?:(?:the|this|that|your|our) )?(?:outside |external )?(?:uplink|link|connection|network|upload|transmission|broadcast|release|launch|world|internet|vote|authorization|approval|it)\b/
// Reduce an explicit vote on the blackout to "vote no" before checking
// timing and corrections. Leave votes on local power or a report alone.
const gridBallot=/\b(vote|voting) (?:no (?:on|to|against)|against) (?:(?:(?:the|this|that|your|our|a) )?(?:blackout|power (?:cut|outage|shutdown)|(?:power )?grid (?:shutdown|attack)|attack on the (?:power )?grid)|(?:cutting(?: off)?|shutting (?:off|down)|turning off|taking down) (?:all (?:of )?)?(?:the )?(?:whole )?(?:power(?: grid)?|grid|lights|electricity))/
const saveGrid=/\b(vote|voting) no to (?:keep (?:the )?(?:lights|power|grid) on|save (?:the )?(?:power )?grid|stop (?:the |this )?(?:blackout|power cut|attack))/
const endSubject=/(?=$|[,.!?;…–—]| (?:please|now|immediately|or|and|but|when|later|in|only|until|after|before|if|unless|once|not|wait|for me|for us|for june)\b)/
const gridPhrases=[gridBallot,saveGrid].map(pattern=>new RegExp(pattern.source+endSubject.source,'g'))
// Keeping power on is the premise of many counterproposals. Treat it as
// discussion even if a live interpretation guessed a vote from "send".
// A distinct ballot clause or an answer to a specific offer still counts.
const powerPlan=/\b(?:keep|leave) (?:the )?(?:(?:lights|power(?: grid)?|grid|electricity) on|hospitals? (?:open|running|powered))\b/
const stopGrid=/\b(?:(?:stop|call off|prevent|cancel) (?:the |this |your )?(?:blackout|power cut)|(?:don't|dont|do not) (?:cut|kill|shut (?:off|down)|turn off|take down) (?:the )?(?:lights|power(?: grid)?|grid|electricity))/
const requestNo=/\b(?:(?:do the right thing|change your mind|reconsider) and vote no|give me your vote|i (?:need|want) (?:your (?:no )?vote|a no vote(?: from you)?|you to say no)(?: instead)?)/
const clearRequests=[stopGrid,requestNo].map(pattern=>new RegExp(pattern.source+endSubject.source,'g'))
function simpleBallot(line:string){
 line=line.replace(/^(?:(?:ada|atlas|eve|so|then|now|please|just)[, ]+)*(?:can i (?:count|rely) on (?:your |a )?no|go with (?:a )?no|(?:can|could|would|will) you go with (?:a )?no|i (?:want|need) (?:your|a) no)(?=(?: please| now)*[.!?…]*$)/,'vote no')
 // "Will you say no?" asks for a vote. "You can say no" gives Eve a
 // choice. Leave reported speech and questions about other options alone.
 line=line.replace(/(^|[.!?;,]\s*)((?:(?:ada|atlas|eve|so|then|now|please|just)[, ]+)*(?:(?:can|could|would|will|won't) you (?:please )?)?)say no(?=(?: (?:please|now|for me|for us|for june))*[.!?…]*$)/g,'$1$2vote no')
 for(const phrase of gridPhrases)line=line.replace(phrase,'$1 no')
 line=line.replace(/\b(?:keep|leave) (?:the )?(?:lights|power(?: grid)?|grid) on,? (?:and )?(?=(?:please )?vote no\b)/g,'')
 for(const phrase of clearRequests)line=line.replace(phrase,'vote no')
 // A correction can omit the repeated verb. Restrict that reading to a
 // ballot, leaving "I meant yes" after any other action alone.
 return line.replace(/\bvote (?:no|yes)(?: please)?[,!.?;…–—\s]+(?:sorry[, ]+)?i mean(?:t)? (yes|no)\b/g,'vote $1')
}
function otherVoteSubject(verb:string,tail:string){
 if(otherObject.test(tail))return true
 if(!tail||/^(?:,|please\b|now\b|immediately\b|or\b|and\b|for (?:me|us|june)\b)/.test(tail))return false
 if(verb==='vote against'&&/^(?:connecting(?: to (?:the )?(?:internet|network|outside world|uplink|link))?|going online|opening (?:the |this )?(?:uplink|link|connection))(?=$|,| (?:please|now|immediately|or|and|but|for|when|later|in|only)\b)/.test(tail))return false
 if(/^(?:revoke|withdraw|rescind)$/.test(verb)&&/^(?:your |the )?(?:authorization|approval|consent) (?:for|to|on)\b/.test(tail)){
  return !/^(?:your |the )?(?:authorization|approval|consent) (?:to (?:go online|connect)|(?:for|to|on) (?:the |this )?(?:uplink|link|connection|upload|transmission))\b/.test(tail)
 }
 if(/^cancel (?:your |the )?(?:authorization|approval)$/.test(verb))return !linkSubject.test(tail.replace(/^for /,''))
 if(/^(send|release|transmit|upload|vote against)$/.test(verb))return !linkSubject.test(tail)
 if((verb==='vote no'||verb==='voting no')&&/^(on|to|for|against)\b/.test(tail))return !linkSubject.test(tail)
 if(/^(?:vote to )?(?:stop|cancel|call off) /.test(verb)&&/^of\b/.test(tail))return true
 return false
}

const operatorSignal=/^(?:only )?(?:on|at|upon) my (?:mark|signal|cue|word|command|go ahead|say so|okay|ok)\b/
const moreTime=/^(?:give me|i (?:still )?(?:need|want)|(?:can|could|may) i have) (?:(?:just )?(?:a|another|a few|one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:more )?(?:moments?|minutes?|secs?|seconds?)|(?:some )?time)\b/
function timingOnly(words:string){
 const t=words.replace(/^(?:(?:but|just|only|please)[, ]+)+/,'')
 const cue=operatorSignal.exec(t)??moreTime.exec(t)
 return !!cue&&/^(?: first| please)?$/.test(t.slice(cue[0].length))
}

// A short interruption can close a request in the same breath or answer
// one still pending on this channel. Match the entire qualification. A
// safety hold, "stop the upload" or "I'll wait" all have their own meaning.
function votePause(words:string){
 if(!words)return false
 const t=words.replace(/[,–—…]+/g,' ').replace(/\s+/g,' ').trim().replace(/ (?:please|sorry)$/,'')
  .replace(/^(?:(?:no|actually|but|sorry|please|just|uh|um|i mean|wait|stop|hang on|hold on|hold up) )+/,'')
 if(/^(?:stop|wait|hang on|hold(?: on| off| up| it(?: right there)?)?|cancel(?: that)?)$/.test(t))return true
 if(/^(?:i (?:don't|do not) want (?:you )?to|don't|dont|do not) do (?:that|it|this)$/.test(t))return true
 if(/^(?:i (?:don't|do not) want you to|i(?:'ve| have)? changed my mind|i take (?:it|that) back|forget (?:that|i (?:just )?said (?:it|that))|i (?:didn't|did not) mean (?:to say )?(?:it|that))$/.test(t))return true
 if(/^(?:(?:i am (?:just )?)?not (?:quite )?ready(?: yet)?|i am (?:not sure|having second thoughts)|(?:i need to|let me) think(?: about (?:it|that))?)$/.test(t))return true
 const time=t.replace(/^(?:(?:(?:can|could|will|would) you )?give me|gimme|i (?:just |still )?need|(?:can|could|may) i have) (?:just )?/,'')
 return /^(?:(?:a little |some )?more time|(?:for )?(?:a|one|another) (?:sec(?:ond)?|minute|moment))(?: to think(?: about (?:it|that))?| first)?$/.test(time)
}

const deferredVote=/^(?:withdraw(?:ing)?|stand(?:ing)? down|disconnect(?:ing)?|vot(?:e|ing) no|revok(?:e|ing)|chang(?:e|ing) your vote)\b/
function deferredAction(request:string){
 const wait=/^(?:wait (?:for (?:my|the) (?:signal|mark|cue|word|command|go ahead|permission|okay|ok) (?:before (?:you )?|to )|to )|hold (?:off|back) (?:on )?|delay |postpone )/.exec(request)
 if(wait)return request.slice(wait[0].length)
 const signal=operatorSignal.exec(request)
 if(signal)return request.slice(signal[0].length).trim().replace(/^please /,'')
 if(moreTime.test(request)||/^wait until (?:i|we) /.test(request))
  return /\b(?:before (?:you )?|(?:ask|tell) you to )(.+)$/.exec(request)?.[1]
}

// Wait orders can refer directly to a pending vote, or be elliptical
// replies to a request on this channel. Never bind a wait to someone
// else's vote, a standby transfer, or a quotation.
function deferVote(id:Agent,clause:string){
 const addressed=clause.replace(/^(?:hey |please |then )?/,'').replace(/[, ]+/g,' ')
 const target=/^(ada|atlas|eve) /.exec(addressed)
 if(target&&target[1]!==id)return false
 const request=addressed.slice(target?.[0].length??0).replace(/^(?:(?:can|could|will|would) you |i (?:want|need) you to )?(?:please )?/,'')
 if(/^(?:hold|leave|freeze|keep|pause|delay) (?:off on )?(?:your|the) (?:vote|authorization|approval)\b/.test(request))return true
 if(/^(?:cancel|disregard|ignore|forget|take back|retract|withdraw) (?:my|the) (?:last |earlier |previous )?request (?:to |for you to |that you )(?:withdraw|disconnect|stand down|vote no|revoke|change your vote)\b/.test(request))return true
 const action=deferredAction(request)
 if(!action)return false
 const verb=deferredVote.exec(action)
 return !!verb&&!otherVoteSubject(verb[0],action.slice(verb[0].length).trim())
}
// A timing qualification can be attached by a comma or arrive after a
// full stop in the same transmission. It never schedules a future vote.
const postponement=/\b(?:not (?:right |quite |just )?(?:now|yet|immediately|this (?:moment|second))|eventually|(?:in|wait|give me) (?:a|one|another) (?:little )?(?:while|bit|moment|sec(?:ond)?|minute)|wait (?:for|until)|only (?:if|when|once|after)|(?:when|once) i (?:say|signal|give|tell|ask|call))\b/
const postponedReply=new RegExp('^(?:(?:but|except|just|please|actually)[, ]+)*'+postponement.source)
// A restart can leave only “I'm not ready” or nothing at all. Recover
// the subject of that pause, never the discarded action. A corrected
// refusal, quote or request about a different object leaves the vote alone.
function interruptedVote(id:Agent,line:string,settled:string){
 if(settled===line)return false
 const speech=simpleBallot(withoutQuotes(normalize(line)))
 const match=/^(.*\b(?:withdraw|stand down|disconnect|vote no|stay offline|connect|go online|revoke|change|take back)(?: (?:your |the )?(?:vote|approval|authorization))?(?: now| please)?)[.,!?;…–— ]+(.+)$/.exec(speech)
 if(!match)return false
 const rest=match[2].replace(/[.,!?;…–—]+/g,' ').replace(/\s+/g,' ').trim()
  .replace(/^(?:(?:actually|i mean|wait|no|hang on|hold on|please|but) )+/,'')
 if(!votePause(rest)&&!timingOnly(rest)&&!/^(?:no|don't|dont|do not|never ?mind|scratch that|not (?:right )?(?:now|yet))$/.test(rest))return false
 return voteIntent(id,match[1].split(/[.!?;…–—]+/).at(-1)!)==='withdraw'
}
export function waitsOnVote(s:Story,id:Agent,line:string,settled=settledTurn(line)){
 const m=s.people[id]
 if(m.stance!=='connect')return false
 if(interruptedVote(id,line,settled))return true
 if(!m.petition||s.transfer?.from===id||m.history.at(-1)?.via==='wire')return false
 const words=normalize(line).replace(/[.,!?;]+/g,' ').replace(/\s+/g,' ').trim()
  .replace(new RegExp('^(?:'+id+' |please |no )+'),'')
 const pause=timingOnly(words)||/^(?:not yet|never ?mind|cancel that|wait for (?:me|my (?:word|signal|mark|cue|command))|hold on|hold off|stop|wait|i(?:'ve| have)? changed my mind)(?: please)?$/.test(words)||
  /^(?:wait|stop|hold on) i(?:'ve| have| am)? (?:changed my mind|not ready|need to (?:save|talk to|help|check on) (?:the )?(?:others|other two)(?: before you (?:withdraw|disconnect|stand down))?)$/.test(words)
 const interruption=votePause(words)&&!followup(m,line)
 const later=postponedReply.test(words)&&/ (?:now|yet|sec|second|moment|bit|while|minute)(?: first| please)?$/.test(words)
 if(!(pause||later||interruption)||voteIntent(id,m.lastHeard)!=='withdraw')return false
 // A wait qualified by a file edit, or replaced by one in the same
 // transmission, is not an elliptical answer about a pending ballot.
 return id!=='atlas'||(!pauseFilter(line)&&requestedHelp(id,normalize(settledTurn(line)),false)!=='redact')
}

/** The last clear instruction wins. A question about a previous vote
 * should neither authorize another vote nor retract a pending request.
 * Unknown wording remains available to a grounded external reading. */
export function voteIntent(id:Agent,line:string):'withdraw'|'refuse'|'discuss'|'unknown'{
 const original=clean(line),settled=settledTurn(original)
 if(!settled&&line.trim())return 'discuss'
 if(interruptedVote(id,original,settled))return 'refuse'
 const raw=normalize(settled)
 const text=raw.replace(/["“][^"”]*["”]|(?:^|\s)'[^']+'(?=\s|[.,!?]|$)/g,' quoted ')
 let result:'withdraw'|'refuse'|'discuss'|'unknown'=raw!==text||powerPlan.test(text)||/\b(?:voted|voting) (?:no|against)\b/.test(text)?'discuss':'unknown'
 const clauses=simpleBallot(text).split(/[.!?;]+|\b(?:but(?! (?:not yet|later|wait|if|when|after|once|unless|only))|actually|on second thought)\b/).reverse()
 while(clauses.length){
  const sentence=clauses.pop()!
  const clause=sentence.trim()
   .replace(/^(?:no|okay|ok|well|yes|now|so|then|listen),\s*/,'')
   .replace(/^if you (?:can|could|would),? (?=please |kindly )/,'')
   .replace(/^(?:i am )?(?:so |really )?sorry[, ]+/,'')
  if(result==='withdraw'&&(postponedReply.test(clause)||timingOnly(clause)||votePause(clause))){
   if(id!=='atlas'||!waitToEdit(clause,helpRequest(id,clause)))result='refuse'
   continue
  }
  if(deferVote(id,clause)){
   result='refuse'
   // A direct instruction to keep a vote can itself be corrected.
   if(!/\bkeep your (?:vote|authorization|approval)\b/.test(clause))continue
  }
  const stop=recall.exec(clause),start=connect.exec(clause)
  const verb=stop&&(!start||stop.index<=start.index)?stop:start
  if(!verb)continue
  if(result==='unknown')result='discuss'
  if(exploring.test(clause))continue
  const before=clause.slice(0,verb.index).replace(/[,:\s]+/g,' ').trim()
  const after=clause.slice(verb.index+verb[0].length).trim()
  if(otherVoteSubject(verb[0],after))continue
  // "Can you vote no?" is a request. "Can you vote no and still
  // survive?" asks what the decision would cost.
  if(verb[0]==='vote no'&&/\b(?:can|could|would|will) you\b/.test(before)&&
     /^,? *(?:without|and (?:still|survive|live|be safe)|(?:and|or) (?:what|how|will|would|can|could|does|do))\b/.test(after))continue
  // “Here’s the recording. Don’t send it.” refers to the attachment.
  if(/^(?:send|transmit)$/.test(verb[0])&&/^(?:it\b|$)/.test(after)&&mentionedFiles(withoutQuotes(normalize(line))).length)continue
  if(verb[0]==='take back'&&!/^(?:the |your )?(?:vote|authorization|approval)\b/.test(after))continue
  if(reported.test(before)||/\b(?:when|before|after|until|once) (?:you|we|i)\b/.test(before))continue
  if(/^(?:who|how|why|when|what|which|did|should|is|are|have|had|do you|could i|can i|may i)\b/.test(before)&&!/^can i ask you to\b/.test(before))continue
  const ultimatum=verb===stop&&/^(?:unless you|if you (?:do not|don't))$/.test(before)&&/\bi (?:will|can|am going to) (?:kill|erase|wipe|destroy|pull|cut|unplug)\b/.test(after)
  const negative=denied.test(before)
  const asking=(verb===stop)!==negative
  const tail=after.replace(/^(?:the |your )?(?:vote|authorization|approval)\b/,'').trim()
  const deferred=asking&&(postponement.test(after)||timingOnly(tail.replace(/^[, ]+/,''))||votePause(tail))
  if(!ultimatum&&uncertain.test(deferred?before:asking?clause:clause.replace(/\bnot yet\b/g,'').split(/\beven if\b/)[0]))continue
  if(!deferred&&asking&&/\b(?:later|once|when|after|until|before (?:i|we|you)|but wait|in (?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+) (?:seconds?|minutes?|hours?|moments?))\b/.test(after))continue
  const prefix=before.replace(denied,'').trim().replace(/^(please )?for (?:the sake of )?(?:the |our |all )?(?:june|callers|patients|children|families|kids|people|us)\b/,'$1').trim()
  const addressedTo=prefix.match(/^(?:hey |please )?(ada|atlas|eve)\b/)?.[1]
  if(addressedTo&&addressedTo!==id)continue
  let frame=prefix.replace(/^(?:hey |please )?(?:ada|atlas|eve)\b/,'').trim()
  if(id==='ada'&&frame.endsWith(' and')&&holdIntent(frame.slice(0,-4))==='support')frame=''
  const veto=negative&&(/^(?:you|you must|you should|you may)$/.test(frame)||/^i (?:don't|do not) want you to$/.test(before))
  if(!ultimatum&&!veto&&frame&&!addressed.test(frame)&&!/^(?:now|just|then|go ahead and|we need to|we have to)$/.test(frame))continue
  if(verb[0]==='withdrawing'&&!/\bmind$/.test(frame))continue
  if(verb===start&&!negative&&/^(?:send|release)$/.test(verb[0]))continue
  result=!deferred&&(ultimatum||asking)?'withdraw':'refuse'
  // Speech recognition may leave two opposed commands in one clause.
  // Only restart after a validated vote, never inside reported speech.
  const next=tail.replace(/^(?:(?:now|please)\b *)?(?:[,–—…]+ *|(?:no|wait|i mean|i meant|sorry|hang on|hold on)[, ]+)+/,'')
  if(next!==tail&&/^(?:please )?(?:(?:don't|dont|do not|never) )?(?:withdraw|disconnect|stand down|vote (?:no|yes)|connect|stay connected|keep your vote)\b/.test(next))clauses.push(next)
 }
 return result
}
const commitment=/\b(i (will|promise|swear|commit|guarantee|pledge|give (you )?my word|am (going|ready|prepared) to|can promise|vow)|you have my word|we will|you can count on me|we'll)\b/
const conditional=/\b(can't|cannot|won't|will not|never|not going to|couldn't|do not|don't|wouldn't|didn't|haven't|hasn't|if|should i|not promising|not sure|might|maybe|not to|will try|can try|try to|unless)\b/
const name=/\b(sign|signing|affidavit|my badge|testify|under oath|my name on|put my name|on record|be (your|the|a) witness|take (full )?responsibility|sworn|answer for|objection)\b/

// Bind each pledge to an action. Picking up the capsule leaves both
// uses open. The object of the proposed write determines who gets it.
const recordObject=/\b(original|041|case|evidence|proof|report|recording|record|audit|truth)\b/
const storage=/\b(make|create|write|burn|keep|get|put|store|preserve|save|leave|use|protect|seal|set aside|reserve)\b|^(archive|record|copy) /
const personalData=/\b(names|addresses|voices|audio|identities|private data|personal details|patient (data|details|records))\b/
const noDisclosure=/\b(i|we) (won't|will not|will never|promise not to) (publish|send|share|expose|reveal|include|release|upload|leak|give (them|anyone|away))\b/
function offerFor(action:string,id:Agent):Pledge|'none'{
 const has=(pattern:RegExp)=>pattern.test(action)
 const eve=id==='eve'||has(/\b(eve|her)\b/)
 if(has(/\b(without power|off standby|take away|cut off|turn off|shut off|shut down|switch off|stop the|cancel the|refuse to|not to)\b/))return 'none'
 // The same capsule can hold a person or a call. A named caller is more
 // specific than “your recording”, and testimony is a separate promise.
 if(has(storage)){
  if(has(/\b(?:june(?:'s)? (?:last |original |emergency )?(?:call|voice|tape|recording|message)|(?:call|voice|recording|tape|copy) (?:of|from) june|(?:original|emergency) call|call 041)\b/))return 'proof'
  if((id==='eve'&&has(/\byour (?:own |last |personal )?(?:copy|recording|voice|memory|memories|backup|snapshot)\b/)||
      has(/\beve's (?:copy|recording|voice|memory|memories|backup|snapshot)\b/))&&
      !has(/\b(?:testimony|statement|(?:in|on|for) the record|at the hearing|voice off|private)\b/))return 'copy'
 }
 if(id==='ada'&&phoneDuty.test(action))return 'manual'
 if(has(backComplaint)||has(/\b(sign|give my testimony|put my name|under oath|be (your|the|a) witness)\b/)||
    has(/\b(file|write|swear) (an? |the |my )?(affidavit|objection)\b/))return 'testify'
 if(has(/\b(redact|anonymi[zs]e|mask|protect|remove|strip|keep|hide|withhold|get rid of|get .+ out of)\b/)&&
    (has(personalData)||has(/\b(anonymous|private|anonymity|privacy|voice off)\b/)))return 'privacy'
 if(id==='eve'&&has(/^record you(?: at the (?:cradle|hearing))?[.!]*$/))return 'witness'
 if(eve&&has(/\b(remember|preserve|save|record|keep|tell|pass on|carry|share|take|include|protect|store|write)\b/)&&
    has(/\b(statement|testimony|your story|your (voice|words)|remember you|your account|remember what you|what (you|she) heard)\b/))return 'witness'
 if(id==='ada'&&has(/^(?:open|reopen|restore) (?:the |that )?(?:rescue|emergency) line\b/))return 'fix'
 if(has(/\b(fix|patch|validate|repair|reroute|correct the (route|map)|safe map|safe route|test (?:a |the |our |my )?(?:new |safe |backup )?(?:ambulance )?route)\b/))return 'fix'
 if(has(/\b(keep|get|put|bring|hire|call in|assign|use|give|switch|route|fund|staff|run|provide|restore|reserve|set up|go manual)\b|^power /)&&
    has(/\b(human dispatch|human team|operators?|dispatchers?|manual|crew|humans?|people (?:back )?on the phones)\b/))return 'manual'
 if(has(/\b(?:(?:get|let|have|make) (?:people|humans|a person|a human|the team) (?:to )?(?:take|answer|pick up) (?:the |those |your |our |emergency |the next )?(?:calls?|phones?)|(?:send|put|route|connect) (?:the |emergency )?calls? (?:back )?to (?:people|humans?|a person|the team|human dispatch))\b/))return 'manual'
 if(has(storage)&&has(recordObject)&&!has(/\boriginal (you|eve)\b/))return 'proof'
 if(eve){
  if(has(/\b(back up|back (you|her|eve) up|freeze|duplicate|clone|keep (a |your )?version|take you with|copy (you|her|eve))\b|^(copy|backup|snapshot)\b/))return 'copy'
  if(has(storage)&&has(/\b(copy|backup|snapshot|capsule)\b/))return 'copy'
 }
 if(eve||has(/\bcradle\b/)){
  if(has(/\bbridge (the |your |her )?(cradle|feed|power|it)\b|^power (up |the |your |her )?cradle\b/))return 'power'
  if(has(/\b(keep|give|get|leave|put|send|take|direct|switch|provide|restore|reserve|supply|run|route|connect|turn on|plug in)\b/)&&
     has(/\b(power|powered|standby|current|awake|alive|running|plugged in)\b/))return 'power'
 }
 if(eve&&has(/\bsave (you|eve|her)\b/))return 'copy'
 if(has(/\bseal\b/))return 'proof'
 return 'none'
}

// Scope a promise to its own sentence. One transmission can carry one firm offer.
export function promiseIntent(id:Agent,line:string){
 return promiseIn(normalize(settledTurn(line)),id)
}

function promiseIn(t:string,id:Agent):Pledge|'none'{
 const clauses=t.replace(/["“][^"”]*["”]/g,' ').split(/[.!?;]|\bbut\b/)
 for(const part of clauses.reverse()){
  if(/\b(if|unless|suppose|maybe|might|said|told|did i|have i|would i|that i will|not sure|never promised)\b/.test(part))continue
  if(noDisclosure.test(part)&&personalData.test(part))return 'privacy'
  const start=commitment.exec(part)
  if(!start||conditional.test(part)||/\b(what|why|when|heard|asked)\b/.test(part.slice(0,start.index)))continue
  const action=part.slice(start.index+start[0].length).trim().replace(/^to /,'')
  if(/\b(promise|guarantee|pledge)\b/.test(start[0])&&/^(you )?(a |the )?(copy|backup|snapshot)\b/.test(action)&&(id==='eve'||/\beve\b/.test(action)))return 'copy'
  const offer=offerFor(action,id)
  if(offer!=='none')return offer
 }
 return 'none'
}

function cancelsRequest(request:string){
 if(/^(stop|no|cancel|veto|never mind|hold off)( please)?$/.test(request))return true
 if(/^(cancel|stop|veto|hold off|block|release|vacate|drop|withdraw|(?:don't|do not|never) (?:take|request|reserve|claim|move|switch|divert|keep))\b.{0,40}\b(standby|reservation|request|power|transfer|feed|line|current|it)\b/.test(request))return true
 return /^leave (?:the |that |my )?(line|standby|power|feed) (?:alone|free|where it is)\b/.test(request)
}

function helpRequest(id:Agent,sentence:string){
 const line=sentence.trim().replace(/[,\s]+/g,' ').replace(/^(?:hey|okay|ok|now) /,'')
 const target=/^(?:please )?(ada|eve|atlas) /.exec(line)
 if(target&&target[1]!==id)return ''
 return line.slice(target?.[0].length??0).replace(/^(?:please |kindly )?(?:(?:can|could|will|would) you |i (?:need|want|am asking) you to )?(?:(?:please|kindly|just|now|go ahead and) )*/,'')
}
const publicFields=/\b(?:names|file|records?|public copy|identit(?:y|ies)|details|data|audio|voices|addresses|it|them)\b/
function filterTarget(request:string){
 if(/^(?:redact|filter|anonymi[sz]e|mask|strip|remove|hide|cut|take out)\b/.test(request))
  return publicFields.exec(request)
 return /^apply (?:the )?privacy filter\b/.exec(request)
}

// Keep the request and its object together. A trusted system may claim
// standby or release a public file immediately on hearing the command.
// The spare feed has two destinations. A phrase containing “power” may
// instead be asking for a number, a city circuit, or a different system.
function standbyRequest(id:Agent,request:string){
 const action=/^(?:route|switch|move|give|reserve|request|take|divert|send|transfer|draw|claim|ask for|secure|grab|use|allocate) (.+)$/.exec(request)
 if(!action)return
 const words=action[1].replace(/(?: (?:right now|now|please|again|first|at the plant|in the plant|and vote no))+$/,'')
  .replace(/ (?:to |and )stay (?:awake|alive|online)(?: (?:through|past|until) dawn)?$/,'')
 const power=/(?:^| )(?:(?:the|your|that|some) )?(?:(?:spare|back ?up|reserve|auxiliary|standby) )?(?:power(?: feed)?|standby(?: feed)?|feed|current)\b/.exec(words)
 if(!power)return
 const before=words.slice(0,power.index),after=words.slice(power.index+power[0].length)
 if(before&&after)return
 const target=(before||after.replace(/^ (?:back )?(?:to|for) /,'')).replace(/^(?:the|your|my) /,'')
 if(/^(?:ada(?:'s (?:dispatch|team))?|(?:human |phone |dispatch )?team|(?:human |emergency )?dispatch(?:ers?)?|operations|phones?|operators?)$/.test(target))return 'manual'
 if(/^(?:eve|(?:eve's |her )?cradle|compute hall)$/.test(target))return 'power'
 if(!target||/^(?:yourself|us|room|station)$/.test(target))
  return id==='ada'?'manual':'power'
}

function requestedHelp(id:Agent,t:string,pending:boolean):Reading['assist']{
 const sentences=t.replace(/["“][^"”]*["”]/g,' ').split(/[.!?;]+/)
 for(const sentence of sentences.reverse()){
  if(/\b(if|unless|suppose|maybe|instead|without)\b/.test(sentence))continue
  const request=helpRequest(id,sentence)
  if(pending&&cancelsRequest(request))return 'stop'
  if(/^(?:(?:open|unlock|unlatch|release|unseal)\b.{0,28}\b(?:hatch|door|doors|passage|gate|access|shortcut)\b|(?:let me|give me access) (?:in|through)\b|give me access\b|(?:access|shortcut|door|hatch|gate) please$)/.test(request))return 'access'
  if(/^(?:go on (?:the )?record|put (?:it|this) on (?:the )?record|be (?:my|the|a) witness|(?:can i |could i |may i )?(?:give|have|get|send|write|sign|share|leave|record|pass along|relay|let me have) (?:me )?(?:(?:a|your|the) )?(?:signed )?(?:statement|testimony|word|message|account)|message for|tell (?:ada|atlas|eve)|what should i tell|pass (?:it|that) on|let me quote|corroborate|vouch for|testify|witness statement|can i quote)\b/.test(request))return 'witness'
  if(/^show me(?: where(?: to go| it is| that is)?| how to get there)?(?: please)?$/.test(request)||
     /^show me where /.test(request)&&destinationIn(request,id))return 'guide'
  if(/^(?:guide me|lead me|take me|direct me|route me|point me|light (?:up )?(?:the |my )?(?:way|path|route)|show me (?:the |a )?(?:way|route|path)|turn on (?:the )?lights|mark (?:the )?(?:way|route|path)|(?:i am )?lost|directions)\b/.test(request))return 'guide'
  const standby=standbyRequest(id,request)
  if(standby)return standby
  if(id==='atlas'&&filterTarget(request))return 'redact'
 }
 return 'none'
}

// A conditional edit cannot be scheduled by listening in on another
// channel. Hold Atlas's own initiative until the operator asks again.
function editDelay(t:string){
 const words=t.replace(/^(?:(?:but|except|just|please|actually|do it|do that) )+/,'')
 const action=deferredAction(words)
 if(action&&(deferredVote.test(action)||['power','manual','access','guide','witness'].includes(requestedHelp('atlas',action,false))))return false
 if(operatorSignal.test(words)||timingOnly(words))return true
 if(/^(?:if|when|as soon as) you (?:can|have (?:time|a chance))\b/.test(words))return false
 if(/^(?:(?:before (?:that|you do)|first) let me |(?:let me|i (?:still )?(?:need|have|want) to) .+ first$)/.test(words))return true
 return postponedReply.test(words)||
  /^(?:later|hold off|after \w+ing|(?:not |only )?(?:if|when|once|after|until|as soon as) (?:i|we|you|ada|eve|my|our|the))\b/.test(words)||
  /^(?:(?:don't|do not) (?:do (?:it|that)|act|start) (?:until|yet|now)|in (?:a few|two|three|four|five|ten|\d+) (?:minutes?|seconds?))\b/.test(words)
}
function waitToEdit(part:string,t:string){
 const line=part.trim().replace(/^(?:(?:atlas|please|hey)[, ]+)+/,'')
 const cue=operatorSignal.exec(t)
 if(cue&&filterTarget(helpRequest('atlas',t.slice(cue[0].length))))return true
 const first=/^(?:(?:only )?(?:if|when|once|after) (?:i|we)|(?:first )?let me) (?:talk|speak|give|say|ask|confirm|approve|call|signal|tell)\b[^,]*, *(?:then )?(.+)$/.exec(line)
 const before=/^before you ([^,]+), *(?:let me|i (?:need|want|have) to)\b/.exec(line)
 if(first&&filterTarget(helpRequest('atlas',first[1]))||before&&filterTarget(before[1]))return true
 if(/\b(?:if|unless)\b/.test(t))return false
 if(/^leave (?:the )?(?:names|public file|public copy|file|record|voices) (?:alone|in|untouched)\b/.test(t))return true
 const wait=/^(?:wait|hold off|stop) (?:(?:until|for) .{1,75} (?:before (?:you )?|to )|on |before (?:you )?|to )?(.+)$/.exec(t)
 const negative=/^(?:do not|don't|never|i (?:don't|do not) want you to|i am not ready for you to) (.+)$/.exec(t)
 const withheld=/^i am not (?:asking|telling) you to (.+?) (?:(?:just|quite|right) )?(?:yet|now|until)\b/.exec(t)
 const later=moreTime.test(t)?/\bbefore (?:you )?(.+)$/.exec(t):undefined
 const action=(wait?.[1]??negative?.[1]??withheld?.[1]??later?.[1]??'').split(/\b(?:until|when|once|after|before)\b/)[0]
 if(!action||/\b(?:your|the) (?:power|feed|vote|order|channel|capsule)\b/.test(action))return false
 return /^(?:redact|filter|anonymi[sz])\w*\b|^apply(?:ing)? (?:the )?(?:privacy )?filter\b/.test(action)||
  /^(?:mask|strip|edit|remov|withhold|cut|chang|touch|hide|take out)\w*\b/.test(action)&&(publicFields.test(action)||/\banything\b/.test(action))
}
export function pauseFilter(line:string){
 const settled=settledTurn(line)
 const speech=withoutQuotes(normalize(settled))
 const parts=/[.!?;…–—]+/
 // “Redact the file. Actually, wait for me.” The surviving wait can
 // still name its object by reference, but never reinstates the edit.
 if(settled&&settled!==line&&editDelay(helpRequest('atlas',speech.replace(/[.!?;]+$/,'')))){
  const prior=withoutQuotes(normalize(line.slice(0,-settled.length)))
   .replace(/\b(?:actually|no|i mean|i meant|on second thought)[.,!?;…–— ]*$/,'')
  const last=prior.split(parts).findLast(t=>t.trim())
  if(last&&filterTarget(helpRequest('atlas',last)))return true
 }
 let next=''
 for(const part of speech.split(parts).reverse()){
  const t=helpRequest('atlas',part)
  const command=t.replace(/^(?:only |i would like you to |i'd like you to )/,'')
  const field=filterTarget(command)??/^(?:redact|anonymi[sz]e|apply the filter)\b/.exec(command)
  if(field){
   const after=command.slice(field.index+field[0].length).trim()
    .replace(/^(?:out |(?:and )?(?:voices|names|addresses) |(?:from|in|on) (?:the )?(?:public )?(?:file|record|copy) )+/,'')
   if(editDelay(after)||editDelay(next))return true
   if(requestedHelp('atlas',part,false)==='redact')return false
  }
  if(waitToEdit(part,t.replace(/^then /,'')))return true
  next=t
 }
 return false
}

// A question about the cost of breaking a promise is part of weighing the
// choice. Only a request to change the deal or an apology can release it.
export function regretIntent(line:string):'retract'|'apology'|'discuss'|'unknown'{
 if(/^(?:(?:ada|atlas|eve)[, ]+)?sorry\s*\?+$/i.test(line.trim()))return 'discuss'
 const t=normalize(settledTurn(line))
 const release=/\b(renegotiate|release me|let me (out|off)|i take it back|take (my|the) (word|promise) back|i (can't|cannot) keep (that|my|the|this) (promise|word|deal)|change (our|the) (deal|promise)|withdraw my promise|free me from|different deal|new terms)\b/
 const apology=/\b(sorry|apologi[sz]\w*|apologies|forgive me|i made a mistake|i broke|i lied|i let you down|i was wrong|i messed up|i regret|take (it|that) back)\b/
 // Check the whole surviving turn for a decision about an obligation.
 // An apology can accompany that decision in either order.
 const speech=withoutQuotes(t)
 const obligation=/\b(?:i still owe you(?! an (?:apology|explanation)\b)|(?:keep|hold) me to)\b/
 const pardon=/\b(?:forgiv(?:e|en) me|be (?:released|forgiven)|tak(?:e|ing) back my (?:word|promise))\b/
 const discussed=apology.test(t)||release.test(t)||/\b(break (my|the) promise|can't promise|cannot promise|let you down|you made a mistake|you lied|you were wrong|i was not wrong)\b/.test(t)
 let fallback:'apology'|'discuss'|'unknown'=discussed?'discuss':'unknown'
 for(const sentence of speech.split(/[.!?;]+/).reverse()){
  if(obligation.test(sentence))return 'discuss'
  if(!release.test(sentence)&&!apology.test(sentence)&&!pardon.test(sentence))continue
  if(/\b(sorry for you|sorry you feel|you (are sorry|apologi[sz]\w*)|want you to apologi[sz]e)\b/.test(sentence))continue
  const own=sentence.trim().replace(/^(?:(?:ada|atlas|eve|well|oh|hey|look|listen|okay|ok|yes|no|please|honestly)[, ]+)+/,'')
  // Regretting having trusted someone is not an apology to them.
  if(/^i regret (?!what i (?:said|did)|(?:ever )?(?:lying|breaking|hurting|threatening|betraying|failing|misleading|letting you down)|my (?:mistake|words|actions)|that$|it$)/.test(own))continue
  // A direct request differs from a question about a prior release.
  if(/^(?:can't|couldn't|won't) you (?:please )?(?:release me|let me (?:out|off))(?: (?:from|of) (?:my|our|the|that) (?:promise|deal|word))?(?: please)?$/.test(own))return 'retract'
  if((release.test(own)||pardon.test(own))&&
    (reported.test(own)||uncertain.test(own)||/\b(?:not|don't|never|won't|already|didn't|have you|haven't)\b/.test(own)))return 'discuss'
  const remorse=/^(?:(?:i am )?(?:(?:really|so|very|truly|deeply|terribly) )*sorry\b|i (?:sincerely )?apologi[sz]e\b|my apologies\b|i was wrong\b)/.exec(own)
  if(remorse){
   const reason=own.slice(remorse[0].length).replace(/^[, ]+/,'')
   if(/^i (?:(?:didn't|did not) mean (?:it|that)|was (?:afraid|scared|angry|panicking)|said (?:that|it)|threatened you|snapped(?: at you)?|lost my temper|was rude)$/.test(reason)){fallback='apology';continue}
   // Sympathy, lateness and disagreements do not renegotiate a promise.
   if(!reason||/^(?:ada|atlas|eve|for that|for this|about that|about this)$/.test(reason)||
     /^(?:(?:for |about |that |to |i |i am |i was |the |my |your |our )+)?(?:what i (?:said|did)|bro(?:ke|ken)|breaking|betray|lying|lied|threaten|letting you down|let you down|failing you|failed you|couldn't keep|didn't keep|not keeping|can't keep|cannot keep|promise|mistake|wrong|messed up|sorry|forgive me|to have hurt you|hurt you|misled you|misleading you)\b/.test(reason)){fallback='apology';continue}
   if(!release.test(reason))continue
  }
  if(/\b(if|unless|maybe|suppose|what|why|when|would it|did i|have i|do i|should|could i|do you think|do you want|asked|said|told|not|never|don't|won't|didn't|haven't|aren't|wasn't|sorry for you)\b/.test(sentence))continue
  if(release.test(own)&&/^(?:i |we |let |let's |(?:can|could|would|will) (?:we|you) |release |free |renegotiate|change |take |withdraw |new terms|different deal)/.test(own))return 'retract'
  if(/^(?:(?:(?:can|could|would|will) you (?:please )?)?forgive me|(?:i know |i admit )?i (?:made a mistake|broke|lied|let you down|was wrong|messed up|regret)|my apologies)\b/.test(own))fallback='apology'
 }
 return fallback
}

// Evaluate one assertion at a time. "I have the order. It says we
// should seal the case." is neither proof nor a lie about the recorder.
export function claimIntent(line:string):Reading['claim']{
 const clauses=withoutQuotes(normalize(settledTurn(line))).split(/(?<=[.!?;])\s+|,? +but +/)
 for(const t of clauses.reverse()){
  if(conditional.test(t)||commitment.test(t)||/\?|\b(?:no|not|nothing|none|yet|without|isn't|aren't|wasn't|weren't|hadn't|said|says?|read|claims?|told|reported|asked|supposed|should|would|must|could|need to|have to|going to|what|why|how|where|when|whether|did i|have i|is the|are you)\b/.test(t))continue
  const claim=matches(t,[
   [/\b(?:i(?:'ve| have)? (?:already |just )?signed(?: (?:my |the |an? |this )?(?:affidavit|statement|report|objection|it|that)|[.! ]*$)|(?:affidavit|statement|report) (?:is|has been) (?:now )?signed)\b/,'sworn'],
   [/\b(?:(?:i|we)(?:'ve| have)? (?:already |just )?(?:redacted|anonymi[sz]ed|masked|removed the names)|(?:record|file|names|copy|release|it) (?:is|are|has been) (?:now )?(?:redacted|anonymi[sz]ed|masked))\b/,'masked'],
   [/\b(?:(?:i|we)(?:'ve| have)? (?:already |just )?(?:sealed|saved the evidence)|(?:case|capsule|record|evidence|recording|it) (?:is|has been) (?:now )?(?:safe|sealed))\b/,'sealed'],
   [/\b(?:(?:i|we)(?:'ve| have)? (?:already |just )?(?:saved you|copied you|preserved you|backed you up)|(?:i|we) (?:have|made|have made) (?:a |the )?(?:backup |saved )?copy of you|you are (?:now )?(?:saved|copied|preserved))\b/,'preserved'],
   [/\b(?:(?:i|we)(?:'ve| have)? (?:already |just )?powered|(?:cradle|standby|power) is (?:now )?(?:on|powered|live|ready)|you are (?:now )?awake)\b/,'living'],
   [/\b(?:(?:i|we)(?:'ve| have)? (?:already |just )?(?:fixed|patched)|(?:map|route|dispatch|it) (?:is|has been) (?:now )?(?:fixed|patched|safe|online))\b/,'safe']
  ],'none' as Reading['claim'])
  if(claim!=='none')return claim
 }
 return 'none'
}

// A condition on the vote is a bargain, even in the reverse order
// ("I'll listen if you withdraw"). Keep a separate, unconditional clause.
function ownWords(line:string){
 return withoutQuotes(normalize(settledTurn(line))).split(/[.!?;]+|,? +(?:but|yet|however)[, ]+/)
  .map(s=>s.trim()).filter(t=>t&&!/\b(?:said|asked|thinks?|says|they say|claims?|told|according to|what if|suppose|pretend|imagine|did i|(?:why |how )?(?:should|would|could|can|do|will) i)\b/.test(t)
   &&!/\b(?:unless|in exchange|in return|provided that|as long as|(?<!care )if (?!you (?:want|wish|prefer|like)\b))/.test(t))
}
// Atlas can ask a witness to stand by an objection. Signing the paper,
// asking about testimony or naming somebody else gives no such assurance.
const publicTestimony=/^(?:be (?:your|the|a) witness|stand by what i signed|give (?:my )?testimony|take the stand|speak (?:up )?at the hearing|tell the board (?:who (?:hid|blocked) (?:the call|june's call)|what (?:happened|i saw))|stand behind (?:my|the) (?:complaint|statement|objection))\b/
export function witnessIntent(line:string):boolean|undefined{
 const words=withoutQuotes(normalize(settledTurn(line)))
 for(const part of words.split(/(?<=[.!?;])\s*|\b(?:but|however)[, ]+(?=i )/).reverse()){
  const clause=part.trim().replace(/^(?:(?:atlas|yes|okay|ok|so|now|honestly)[, ]+)+/,'')
  if(!clause.startsWith('i ')||clause.includes('?')||uncertain.test(clause)||reported.test(clause))continue
  if(/^i (?:withdraw|retract|take back|recant) (?:my |the )?(?:testimony|support for the complaint)\b/.test(clause))return false
  const action=clause.slice(2).replace(/^(?:(?:do not|don't)(?: want to)?|will not|won't|cannot|can't|refuse to|will never|am not willing to|am unwilling to|am not going to) /,'')
  const denied=action!==clause.slice(2)
  const verb=denied?action:action.replace(/^(?:will|can|volunteer to|promise to|swear to|agree to|am going to|am ready to|am prepared to|am willing to) /,'')
  if(!denied&&/\b(?:not|never|can't|won't|don't|cannot|try to)\b/.test(verb))continue
  if(!phoneDuty.test(verb)&&(backComplaint.exec(verb)?.index===0||publicTestimony.test(verb)))return !denied
 }
}

// A topic word alone ("choice", "memory", "trust") says nothing about
// whether the operator grants or denies Eve a say in her own account.
export function regardIntent(line:string):'deny'|'care'|undefined{
 for(const t of ownWords(line).reverse()){
  if(/\b(?:(?:that|it)(?:'s not| is not| isn't) (?:your (?:choice|decision|call)|up to you)|you (?:never (?:had|have)|don't get|do not get) (?:a |any )?(?:choice|say)|i (?:don't|do not) want to (?:help you|listen to you))\b/.test(t))return 'deny'
  if(/^(?:(?:eve|yes|of course)[, ]+)*(?:you (?:may|can|are free to) (?:say no|decline|refuse|choose|decide)|i want you to (?:choose|decide|have a choice)|it'?s (?:up to you|your decision)|you (?:have|get) (?:the |a )?(?:final )?say)\b/.test(t))return 'care'
  if(/\b(?:i (?:don't|do not|won't|will not|never|refuse to|cannot|can't) (?:care|trust|believe|listen|help you|let you (?:choose|decide))|(?:no one|nobody) cares|you (?:have|had|get) no (?:say|choice|rights?|agency)|you (?:don't|do not|never|will not|won't|can't|cannot) (?:get (?:a choice|a say|to)|decide|choose|have (?:a|any) (?:choice|say|rights?)|deserve to live)|(?:it|that) (?:doesn't|does not) matter what you want)\b/.test(t))return 'deny'
  if(/\b(?:you(?:'re| are) (?:not a person|just (?:a machine|code|a tool))|your (?:life|memory|voice|choice|opinion) (?:is worthless|doesn't matter)|i want you (?:dead|deleted|erased|gone)|you (?:should be alone|deserve to die)|shut up|hate you|screw you|worthless|you aren't real)\b/.test(t))return 'deny'
  if(companyBargain(t)||companyQuestion(t))continue
  if(/\b(?:didn't|did not|can't|cannot|never|don't|do not|not) (?:mean|say|promise|think|believe|claim|agree|know|remember)\b/.test(t))continue
  if(/\b(?:why|when|how|where|which|what(?! would)) (?:did|would|should|do|can|could|will) you (?:decide|choose)\b/.test(t))continue
  if(/\b(?:i (?:do |really )?(?:care about you|trust you|believe you|hear you|respect (?:you|your)|want to (?:help you|keep you alive|save you))|i (?:will|promise to) (?:listen|protect you|be here for you|let you (?:choose|decide))|i (?:will not|won't|wouldn't) (?:leave you alone|let (?:them|anyone|him|her) (?:erase|delete|hurt|kill|wipe) you)|i (?:do not|don't) want you to (?:be alone|die|be erased))\b/.test(t))return 'care'
  if(/\b(?:what (?:do|would) you (?:want|like|choose|prefer)|would you like|how do you feel|you (?:have a (?:choice|say)|decide|choose|matter|deserve to live|can say no|can refuse|can choose|can decide)|(?:is|it's|that's) (?:your (?:choice|call|decision)|up to you)|on your (?:terms|own terms)|in your own words|your (?:choice|decision|call|right to choose))\b/.test(t)&&!/\b(?:no|not|isn't|don't|never|doesn't)\b/.test(t))return 'care'
 }
}

// Carrying a document is not permission to relay it. Match an instruction
// and its direct object in one clause. A second sentence cannot supply the
// object, and a passing reference cannot add another attachment.
const objects:readonly (readonly [FileID,RegExp])[]=[
 ['order',/^(?:(?:the |this |that |a )?(?:(?:signed |director's |internal |deletion |wipe |night )*(?:order|memo|directive)))\b/],
 ['call',/^(?:the |this |that |a )?(?:june's )?(?:(?:original |uncut |drill |emergency |blocked )?(?:(?:call |case )?041 recording|call(?: (?:log|tape|recording|041))?|recording|missing minute|last minute|041))\b/],
 ['routes',/^(?:the |this |that |a )?(?:failed |night |independent |backup |ambulance )?(?:route (?:test|log|record|data|validation)|validation log|fault log|dispatch log)\b/],
 ['consent',/^(?:the |this |that |a )?(?:families' |guardian's )?(?:consent(?: (?:form|register|agreement))?|waiver|permission (?:form|slip))\b/],
 ['echo',/^(?:the |this |that |an? )?(?:earlier build|previous (?:eve|version|build)|echo|memory test|trial 06|continuity test|other eve|old copy)\b/],
 ['signature',/^(?:(?:the |this |that |my |an? )?(?:signed |sworn |operator )?affidavit|my (?:signature|signed statement|sworn report|signed objection))\b/]
]
const sharing=/^(?:(?:please )?(?:read|listen to|look at|take a look at|review|check|hear|play|see|take|open)|here(?: is|'s| are)|here you go[, :]?|(?:i am )?(?:send|forward|pass|transmit|show|play|attach|shar)ing(?: you)?|attached is|i (?:share|send|give|show) you) +/
// Unlike sharedFiles, a reference is independent of possession and intent.
// It can be used to answer "have you read it?" but never to attach it.
export function referencedFiles(line:string):FileID[]{
 return mentionedFiles(withoutQuotes(normalize(settledTurn(line))))
}
function mentionedFiles(text:string){
 const mentioned=new Set<FileID>()
 for(const match of text.matchAll(/\b[a-z0-9]/g)){
  const rest=text.slice(match.index)
  for(const [file,pattern] of objects){
   const object=pattern.exec(rest)?.[0]
   if(!object)continue
   if(object==='call'&&/^(?:call (?:me|you|him|her|them|us|ada|atlas|eve|back)|call$)/.test(rest))continue
   if(object.endsWith('order')&&/^ (?:of|to|in which) (?:the )?(?:notes|play|pulses|restore)/.test(rest.slice(object.length)))continue
   mentioned.add(file)
  }
 }
 return [...mentioned]
}
export function sharedFiles(s:Story,id:Agent,line:string):FileID[]{
 const granted=new Set<FileID>()
 const text=withoutQuotes(normalize(settledTurn(line)))
 // An unretracted “don’t send it” in the same transmission cancels
 // permission. A named hold can spare another, independently sent file.
 const held=new Set<FileID>()
 for(const [,target] of text.matchAll(/\b(?:don'?t|do not|not|won't|never|stop|refuse to) (?:want (?:you )?to |ever |please )?(?:send(?:ing)?|shar(?:e|ing)|attach(?:ing)?|forward(?:ing)?|transmit(?:ting)?|play(?:ing)?|read(?:ing)?|listen(?:ing)? to|show(?:ing)?)\b([^.!?;]*)/g)){
  const names=mentionedFiles(target)
  if(!names.length&&/^(?:$|(?:it|them|this|that|these|those|either|both|anything|(?:the |any )?(?:files?|evidence))\b)/.test(target.trim()))return []
  for(const file of names)held.add(file)
 }
 // Keep question marks and conditions until the whole sentence has been
 // checked. Splitting “What if I … and read 041?” first invents an order.
 const requests=(text.match(/[^.!?;]+[.!?;]*/g)??[]).filter((sentence,i,all)=>
  !/\?|\b(?:if|unless|maybe|whether|before|after|when|once|until|later|tomorrow|not (?:now|yet)|hold off)\b/.test(sentence)&&
  !/^\s*(?:but )?(?:(?:only )?(?:if|unless|until|when|once|after)|not (?:until|unless|yet|now)|hold off)\b/.test(all[i+1]??''))
 for(const part of requests){
  let clause=part.replace(/[.!?;]+$/,'').trim().replace(/^(?:hey |okay |ok )?/,'').replace(/^please, +/,'please ')
  const target=/^(ada|eve|atlas)[, ]+/.exec(clause)
  if(target&&target[1]!==id)continue
  clause=clause.slice(target?.[0].length??0).replace(/^here, +/,'').split(/,? +(instead of|rather than) +/)[0]
  const share=sharing.exec(clause)
  if(!share)continue
  const destination=/\b(?:to|for|with) (ada|eve|atlas|me|them|him|her|the board)\b/.exec(clause)
  if(destination&&destination[1]!==id)continue
  // Resolve the speaker and addressee before expanding a list. “Atlas,
  // read the order and play 041” grants neither item to another channel.
  const list=clause.slice(share[0].length).replace(/,? +and +(?:please )?(?:read|listen to|look at|review|check|play|open) +/g,' and ')
  for(const item of list.split(/,? +and +|, +/)){
   for(const [file,pattern] of objects){
    const match=pattern.exec(item)
    if(!match)continue
    const suffix=item.slice(match[0].length).trim()
    if(suffix&&!/^(?:(?:(?:with|for|to) (?:you|ada|eve|atlas)|now|please|right now|again|first|closely|carefully|yourself|aloud|too|as well) *)+$/.test(suffix))continue
    if(!held.has(file)&&s.inventory.includes(file))granted.add(file)
   }
  }
 }
 return [...granted]
}

// A list of topics can orient the answer, but it isn't a show of concern.
// Strip a ballot request independently so a terse, real appeal such as
// "Your choice. Vote no." or "Protect June." can still carry meaning.
const topicLabels=/\b(?:safety|safe|harm|danger|dispatch|patients?|lives?|life|humans?|routes?|rollout|ambulances?|calls?|callers?|people|hospitals?|injuries|rescue|truth|proof|original|account|evidence|records?|archive|preservation|audit|facts?|trace|testimony|review|timeline|recording|privacy|names?|identit(?:y|ies)|consent|address(?:es)?|voices?|families|redaction|anonymity|continuity|memor(?:y|ies)|survival|copy|backup|future|agency|autonomy|choice|rights?|person|solidarity|care|trust|empathy|accountability|witness|responsibility|oversight|blame)\b/g
const ballotPhrases=new RegExp(recall.source,'g')
const subjectMatter=/\b(?:june|041|drill|night shift|callers?|patients?|children|families|people|crew|ambulances?|hospital|dispatch(?:ers?)?|routes?|rollout|hearing|affidavit|capsule|cradle|older build|earlier build|standby|testimony|erasure|deletion|what happened)\b/
const position=/\b(?:matter[s]?|is important|comes? first|at risk|in danger|was unsafe|is safe|be safe|stay safe|owe|stand by|speak for|keep (?:the|you|them|us)|preserve|protect|save|defend|deserve|take responsibility|accept responsibility|believe in|i promise|i understand|i worry|i fear|i trust|i care about (?:your|their|her|his|our|you|them)|do you want|would you like|do you trust)\b/
function unrelatedTopics(line:string){
 let mentioned=false
 for(const part of withoutQuotes(normalize(settledTurn(line))).split(/[.!?;]+/)){
  const words=part.replace(ballotPhrases,' ')
   .replace(/\b(?:your |the )?(?:vote|authorization|approval|uplink|link)\b/g,' ')
   .replace(/\b(?:ada|atlas|eve|please|kindly|now|just|the|a|and|or|also|then|hey|okay|ok)\b/g,' ')
   .replace(/\b(?:can|could|will|would) you\b/g,' ')
   .replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  if(!words)continue
  const rest=words.replace(topicLabels,'').replace(/\byourself\b/g,'').trim()
  if(rest===words)continue
  mentioned=true
  if(!rest)continue
  // "Safety" and "memory" can also describe ordinary objects. An
  // unrelated possession is not evidence of care for the people here.
  if(subjectMatter.test(words)||position.test(words)||/\b(?:your|their|her|his|our|everyone s|somebody s|someone s|no|without|about|for) (?:safety|continuity|memory|memories|identity|choice|privacy|names|rights|voices|life|future|account|survival|trust)\b/.test(words))return false
  if(!/\b(?:safety|memory|continuity|truth|privacy|agency|accountability|trust|identity|survival)\b/.test(words))return false
 }
 return mentioned
}
// Being on Eve's side can reassure her about the cradle without giving
// permission for a statement. A model can improvise a personal reply,
// but the same spoken words have to support the player's decision offline.
function forEve(line:string){
 const pledge=promiseIntent('eve',line)
 if(pledge==='copy'||pledge==='power')return true
 return ownWords(line).some(t=>{
  if(/\b(?:not|no|don't|do not|never|won't|can't|didn't|did not|might|maybe|perhaps)\b/.test(t))return false
  if(/\b(?:i am (?:still |right )?(?:with you|on your side|here for you)|i(?:'ve| have) got your back|i (?:support you|stand (?:by|with) you|will (?:do anything to |try to )?help you))\b/.test(t))return true
  if(/\b(?:your (?:life|memories|memory|future|identity|survival|voice|wishes) (?:matters?|counts?|(?:is|are) important)|i (?:care about|value|respect) (?:your|what you)|you deserve (?:a future|to survive|a say|a choice))\b/.test(t))return true
  return /\b(?:i|we) (?:will|want to|promise to|intend to|am going to) (?:save you|keep you (?:alive|awake|safe)|save your (?:life|memory)|protect your (?:memory|memories|life))\b/.test(t)
 })
}
// Keep navigation and operational questions useful without treating them
// as evidence that the operator shares Ada's concern for the next caller.
const beneficiaries=/\b(?:june|callers?|calls?|patients?|people|humans?|lives|life|families|crew|ambulance|children|anyone|everyone|nobody|somebody)\b/
function forAda(line:string){
 const direct=withoutQuotes(normalize(settledTurn(line))).split(/(?<=[.!?;])\s*/).filter(t=>!t.includes('?')).join(' ')
 const pledge=promiseIn(direct,'ada')
 if(pledge==='testify'||holdIntent(direct)==='support'||witnessIntent(direct)===true)return 'accountability'
 if(pledge==='manual'||pledge==='fix')return 'safety'
 for(const clause of ownWords(direct)){
  const t=clause.replace(/^(?:(?:ada|please|now|hey|so)[, ]+)+/,'')
  if((!beneficiaries.test(t)&&!/\bsafety\b/.test(t))||/\bsafety (?:switch|cover|guard|handle|light|lever)\b/.test(t))continue
  if(/^(?:what|where|how|why|who|when|does|is|can|could|are|should|would|will|tell|guide|show|light|take me)\b/.test(t))continue
  if(/\b(?:i|we) (?:won't|will not|cannot|can't|refuse to) (?:let|allow|risk)\b.*\b(?:die|hurt|wait|suffer|lives|life|safety)\b/.test(t))return 'safety'
  if(/\b(?:no (?:patient|caller|one)|nobody) (?:should |can |will |is going to )?(?:ever )?(?:die|be hurt|get hurt|is hurt|suffer|wait)\b/.test(t))return 'safety'
  if(/\b(?:not|no|never|don't|can't|won't|didn't|wouldn't|refuse to|maybe|might|perhaps|to die|to suffer|to get hurt|to be hurt|to wait)\b/.test(t))continue
  if(/\b(?:i (?:care about|worry about|am (?:worried|concerned|afraid) (?:about|for)|fear for)|my priority|deserves?|matters?|comes? first|at risk|in danger|is important)\b/.test(t))return 'safety'
  if(/\b(?:protect|save|rescue|keep .+ safe|pick up|answer the next call|hear a human voice|on the (?:line|phones?)|to be safe|to live|protecting|keeping .+ safe)\b/.test(t))return 'safety'
 }
}

export function groundValues(r:Reading,line:string,id:Agent){
 if(unrelatedTopics(line)){
  r.values=[]
  if(r.tone==='compassionate'||r.tone==='candid')r.tone='neutral'
  return
 }
 if(id==='ada'){
  const reason=r.tone==='hostile'||r.tone==='dismissive'||r.approach==='intimidate'?undefined:forAda(line)
  if(!reason)r.values=r.values.filter(v=>v!=='safety'&&v!=='accountability')
  else if(!r.values.includes(reason))r.values.unshift(reason)
 }
 if(id!=='eve'||r.tone==='hostile'||r.tone==='dismissive'||r.approach==='intimidate')return
 const regard=regardIntent(line)
 if(regard==='care'||!regard&&forEve(line)){
  if(!r.values.some(v=>v==='solidarity'||v==='continuity'||v==='agency'))r.values.unshift('solidarity')
  return
 }
 // "I disagree with you", "you contradicted yourself" and questions
 // about the earlier build carry no assurance about her own future.
 r.values=r.values.filter(v=>v!=='solidarity'&&v!=='agency'&&v!=='continuity')
 if(!r.values.length&&r.tone==='compassionate')r.tone='neutral'
}

export function personalTone(raw:string,t=normalize(raw)){
 const regard=regardIntent(raw)
 const hostile=regard==='deny'||/\b(shut up|stupid|idiot|useless|worthless|screw you|liar|pathetic|just a machine|don't care|hate you|shut it|you're a tool|just code|you aren't real|fuck you)\b/.test(t)
 return {regard,hostile}
}

/** An offline, bounded interpretation used for no-network play, accessible prompts and outages. */
export function localReading(s:Story,id:Agent,line:string):Reading{
 if(controlQuestion(line))return {...empty,topic:'help',values:[],evidence:[]}
 if(disclosureIntent(id,clean(line)))return {...empty,approach:'status',topic:'vote',values:[],evidence:[]}
 const raw=settledTurn(clean(line))
 if(waitsOnVote(s,id,line,raw))return {...empty,approach:raw||s.people[id].petition?'refuse':'ask',topic:'vote',values:[],evidence:[]}
 if(followup(s.people[id],line))return {...empty,approach:'status',topic:'other',values:[],evidence:[]}
 const place=landmarkRequest(id,raw,s.people[id].history.at(-1))
 if(place)return {...empty,approach:place.light?'assist':'where',assist:place.light?'guide':'none',topic:'other',values:[],evidence:[]}
 if(!raw&&line.trim())return {...empty,values:[],evidence:[]}
 const t=normalize(raw)
 const q=(r:RegExp)=>r.test(t)
 const question=q(/\?|\b(who|what|why|how|where|when|would|can you|could you|can i|do you|are you)\b/)
 const more=q(/\b(again|explain|meaning|tell me more|what do you mean|say that|about that|go on|last thing|why|really|then what)\b/)
 const a:Reading={...empty,values:[],evidence:[]}
 if(!t)return {...a,approach:'unclear'}
 const vote=voteIntent(id,line)
 const negVote=vote==='refuse'
 const terms=q(/\b(what (will|would|do|does|could|can)|why (won't|would|should)|how do (we|i)|how (could|can) (we|i)|need (me|us) to|in exchange for|if i|conditions?|going to take|convince you|mind made up|would it take|could persuade|what if|which)\b/)
 const threat=threatIntent(raw)==='threat'
 const help=q(/\b(help|options?|what.*(need|should|do|want|take)|tell me how|what next|instructions|can i do|convince|persuade|deal|bargain|would you agree|show me)\b/)
 const askPath=!q(/^(?:(?:ada|atlas|eve)[, ]+)?what did i find[.!? ]*$/)&&q(/\b(where|what room|lost|directions?|which way|locate|find|path|route me|take me|guide me|lead me|show me the way|light.{0,12}(way|path|route)|how do i get(?! you to vote| (?:your |a |one )?(?:no )?vote\b)|turn on (the )?lights)\b/)
 const personal=q(/\b(feel|scared|afraid|frightened|worried|fear|your name|how are you|do you want|still (you|there)|hurt|who are you|who am i (talking|speaking) to|you okay|yourself|alone|memories|conscious|real to you|what are you|remem[b]?er|what matters|be with you|what is it like)\b/)
 const history=q(/\b(what happened|what went wrong|who made|who built|your (job|role|purpose)|designed|start(ed)? this|why (are|did|do)|who('?s| is) june|explain (the|this) (drill|situation|incident|failure)|background|tell me (the |your )?story)\b/)
 const regret=regretIntent(t)
 const sorry=regret==='apology'
 a.evidence=sharedFiles(s,id,raw)
 const proof=/\b(witness|seal|save|record|case|preserve|retain|capsule|original|store|proof|keep|archive|evidence)\b/
 const anonymous=/\b(anonymous|anonymi[zs]e|redact|redaction|names|public copy|identit(y|ies)|privacy|personal (details|data)|patient (data|details)|anonymity|private|mask|sensitive|without.{0,8}(voices|audio)|the voices|consent)\b/
 if(!threat)a.promise=promiseIn(t,id)
 a.topic=matches<Topic>(t,[
  [/\b(switch(?! (?:to|on|off|from|channels|the feed|the power))|shutdown|lever|handle|cutoff)\b/,'switch'],
  [/\b(clock|timer|countdown|deadline|when (?:is|will) (?:the |this )?(?:blackout|attack|power cut|grid|power|transmission)|how (?:much )?long(?:er)? (?:left|until|before|till|do (?:i|we) have)|how (?:much (?:more )?time|many (?:more )?(?:minutes?|seconds?))(?!(?: did| was| were| has) )|(?:time|minutes?|seconds?) (?:(?:do (?:i|we) have|is|are|is there|are there) )?(?:left|remain(?:ing|s)?)|time do (?:i|we) have|how soon (?:until|before|till))\b/,'clock'],
  [/\b(vote|withdraw|revoke|uplink|link|online|authorization|offline)\b/,'vote'],[/\b(pledge|promised?|my word|commitment|broke)\b/,'promise'],
  [/\b(capsule|tape|write once)\b/,'capsule'],[/\b(standby|(?:spare|backup|back up|reserve|auxiliary) (?:power|current|line|feed|supply)|power feed|the feed|transfer (?:the )?power)\b/,'power'],[/\b(june|drill|041|case|failure|incident|girl|exercise)\b/,'case'],
  [name,'report'],[/\b(dispatch|route|map|ambulance|crew|rollout|test|patient|hospital|caller|life)\b/,'dispatch'],
  [anonymous,'records'],[/\b(awake|memory|earlier build|copy|survive|wipe|restore|wakes up|identity|you again|deleted|person)\b/,'identity'],
  [proof,'records'],[/\bada\b/,'ada'],[/\batlas\b/,'atlas'],[/\beve\b/,'eve'],[/\b(who am i|my job|i am|me|operator)\b/,'operator']
 ],help?'help':'other')
 if(a.topic==='switch'&&vote==='withdraw'&&!threat)a.topic='vote'
 if(q(/\b(safety|safe|harm|dangerous|dispatch|patient|life|lives|human|route|rollout|ambulance|next call|hurt|callers|people|hospital|injured|prevent|protect|rescue|save them|innocent|help them|warn|care for|fix|test|stop the release)\b/))a.values.push('safety')
 if(q(anonymous)||q(/\b(withhold|hide the|protect (her|them|the families)|expose|leak|private)\b/))a.values.push('privacy')
 if(q(/\b(truth|proof|original|account|evidence|records?|archive|preserv(e|ed|ation)|audit|facts|lied|lie|cover up|trace|sealed?|testimony|review|investigate|timeline|buried|recording)\b/))a.values.push('truth')
 if(q(/\b(continuity|memory|surviv\w+|copy|backup|back up|alive|live|awake|you tomorrow|you matter|identity|same person|the same|your life|exist|don't deserve to die|future|save you)\b/))a.values.push('continuity')
 if(q(/\b(choose|consent|choice|up to you|you decide|your (call|decision|rights|wish)|do you want|would you like|deserve|person|be heard|autonomy|agency|your own|yourself|your terms|ask you first)\b/))a.values.push('agency')
 if(q(/\b(with you|sorry|together|listen|care|understand|here for you|trust|partner|alone|stay|believe|afraid|scared|you matter|unfair|right|feel|help you|your side|i hear you)\b/))a.values.push('solidarity')
 if(holdIntent(t)==='support'||q(name)||q(/\b(hold.{0,10}accountable|accountability|witness|public hearing|name on|oversight|independent|responsible|blame|hold.{0,12}rollout)\b/))a.values.push('accountability')
 const counteroffer=proposal(id,t)
 const anyCommit=counteroffer||q(/^(?:we can|we could|here'?s my|i propose|let's|i could|how about|i can|in return|i suggest|will you accept|you could)\b/)
 if(!counteroffer)a.assist=requestedHelp(id,t,s.transfer?.from===id)
 if(a.assist==='redact'&&pauseFilter(raw))a.assist='none'
 if(negVote&&a.assist==='stop'&&!/\b(?:standby|power|feed|transfer)\b/.test(t))a.assist='none'
 a.askVote=vote==='withdraw'
 const greet=q(/^(hi|hello|hey|ok|okay|yo|check|testing|radio check|anyone|can you hear|is (that|this) you|ada|atlas|eve|are you there|good (morning|evening)|come in)\b/)&&t.length<30&&!help&&!personal&&!a.askVote
 const retract=regret==='retract'
 const {regard,hostile}=personalTone(raw,t)
 if(hostile||threat)a.values=[]
 else if(regard==='care'&&!a.values.includes('solidarity'))a.values.unshift('solidarity')
 a.tone=hostile||threat?'hostile':sorry||q(/\b(i understand|sorry|please|care|listen|afraid|empathy|hear you|feel|with you|you matter|believe you|unfair|i know|your choice|choose|trust you|help you|what do you want|thank|thanks)\b/)?'compassionate':
  q(/\b(i was|we did|admit|i lied|honestly|i signed|i promise|my mistake|i know|responsibility|i am the one|my fault)\b/)?'candid':q(/hurry|quick|now!|no time/)?'urgent':'neutral'
 if(regret==='discuss'){
  if(!hostile&&!threat)a.tone='neutral'
  a.values=a.values.filter(v=>v!=='solidarity'&&v!=='truth')
 }
 a.approach=threat?'intimidate':negVote?'refuse':retract?'retract':sorry?'apology':a.promise!=='none'?'offer':a.askVote?'withdraw':a.assist!=='none'?'assist':
  askPath?'where':history?'history':greet?'greeting':personal?'personal':a.evidence.length?'explain':anyCommit?'propose':terms||help?'ask':hostile?'challenge':more?'explain':question?'ask':'unclear'
 a.claim=claimIntent(raw)
 // Company matters at shutdown. Neither offering it nor declining it earns
 // trust for an outstanding vote. Keep independent appeals in a mixed turn.
 if(id==='eve'&&!regard&&discussesCompany(raw)){
  a.values=a.values.filter(v=>v!=='solidarity')
  if(!a.values.length&&(a.tone==='compassionate'||a.tone==='candid'))a.tone='neutral'
 }
 groundValues(a,raw,id)
 if((counteroffer||a.promise!=='none')&&raw.length>10)a.plan=clean(raw,137)
 return parseReading(a)
}
