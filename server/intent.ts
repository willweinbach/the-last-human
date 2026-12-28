import type {Assist,Pledge,Reading} from '../shared/story/protocol.ts'
import {clean,voteIntent} from '../shared/story/interpret.ts'
import {staying} from '../shared/story/memory.ts'
import type {Scene} from '../shared/radio/scene.ts'

const normalize=(s:string)=>clean(s).toLowerCase().replace(/[’‘]/g,"'").replace(/[^\p{L}\p{N}']+/gu,' ').trim()
export function includes(line:string,quote:string) {
 const q=normalize(quote)
 return q.length>=2 && (' '+normalize(line)+' ').includes(' '+q+' ')
}

// A structured response can interpret a human turn more generously than
// offline play. Only exceptional actions need a second check on the words.
// Other people's memories and earlier operator turns cannot supply consent.
const pledge:Record<Pledge,RegExp>={
 manual:/\b(manual|humans?|dispatchers?|phone bank|people on|staff the|operators?|take calls|(?:people|a person) (?:to )?(?:take|answer) (?:emergency )?calls)\b/,
 fix:/\b(route|test|validation|map|dispatch|patch|ambulance|address|routing|repair)\b/,
 testify:/\b(put my name|my name on|sign|signature|badge|testify|objection|affidavit|sworn|under oath|on record|answer for|responsibility)\b/,
 proof:/\b(evidence|proof|case|original|sealed|report|recording|capsule|archive|unaltered|audit|trail)\b/,
 privacy:/\b(names?|addresses|privacy|private|details|voices|personal|identit\w*|anonymous|mask|redact|consent|traceable|identif\w*)\b/,
 copy:/\b(backup|snapshot|copy|duplicate|clone|save|capsule|back (?:you|her|eve) up|version|spare|bring you with)\b/,
 power:/\b(power|alive|awake|here tomorrow|standby|feed|current|cradle|running|electricity|breathing|reserve)\b/,
 witness:/\b(words|voice|remember|account|testimony|story|heard|statement|your side|say goodbye|speak for)\b/,
}
const request:Record<Exclude<Assist,'none'>,RegExp>={
 guide:/\b(guide|lost|lead|show|direct|light|mark|path|directions?|guide lights|way|walk me|take me|route me|point me)\b/,
 access:/\b(doors?|hatch|passage|let me in|unlock|access|through|shortcut|gate|unlatch|entry)\b/,
 power:/\b(power|feed|standby|reserve|current|line|electricity|juice|supply|backup circuit)\b/,
 manual:/\b(power|feed|standby|reserve|current|line|electricity|juice|supply|backup circuit)\b/,
 redact:/\b(remove|obscure|withhold|exclude|mask|redact|anonymous|anonymi[sz]e|filter|strip|suppress|hide|protect|keep .{1,35} private|cut out)\b/,
 stop:/\b(cancel|stop|veto|block|hold off|drop|hold it|let go|never mind|release|back off)\b|^no(?: please)?$/,
 witness:/\b(witness|statement|testify|testimony|on record|on the record|account|say to|tell (?:ada|eve|atlas)|message|vouch|quote|signed|attest|corroborate)\b/
}
const achieved:Record<Exclude<Reading['claim'],'none'>,RegExp>={
 safe:/\b(repaired|fixed|patched|validated|rerouted|passed|corrected|route is safe|on manual|dispatch is safe)\b/,
 sealed:/\b(sealed|archived|preserved|saved|recorded|wrote|written|secured|stored|case is safe)\b/,
 preserved:/\b(copied|backed|saved|preserved|stored|frozen|safe on|in the capsule|installed|duplicated)\b/,
 living:/\b(powered|supplied|connected|awake|running|on standby|got the reserve|got the power|cradle is live|bridged)\b/,
 masked:/\b(masked|stripped|removed|anonymous|taken out|anonymi[sz]ed|excluded|redacted|left out|omitted)\b/,
 sworn:/\b(signed|signature|under oath|sworn|testified|my name (is )?on|on record|affidavit)\b/
}

export function ground(r:Reading,v:Scene,line:string,basis:string,local:Reading) {
 const text=normalize(line),quote=normalize(basis)
 const tentative=/\b(if|maybe|suppose|what about|not yet|later|unless|hypothetical|hypothetically|would it|i wonder|how do|why|what happens|do you want|would you like|should i|i might|i may|try to|not sure)\b/.test(text)
 const refusal=/\b(won't|will not|no need|not to|cannot|can't|don't want|do not want|never|i refuse|didn't|haven't|i wish|not asking|not promising|not going to)\b/.test(text)
 const veto=/\b(do not|don't|please stop|leave|without|do nothing|not yet|keep your vote)\b/.test(text)
 const reported=/\b(?:she|he|they|ada|atlas|eve|someone|nobody|no one) (?:said|says|asked|told|wants?|needs?)\b|\b(?:repeat after me|i never said|i didn't say|haven't asked|i wasn't asking)\b/.test(text)
 const question=/\b(?:can i|could i|may i|did i|have i|should i)\b/.test(text)
 const context=tentative||reported
 const intent=voteIntent(v.id,line)
 const direct=/\b(vote|abstain|withdraw|call off|authorization|approval|uplink|send|going online|transmission|offline|disconnect|stand down|link|back down|sit (?:this|it) out|network|connection|ballot|launch)\b/.test(quote)
 if(intent==='refuse'||intent==='discuss'){
  r.askVote=false
  if(r.approach==='withdraw'||r.approach==='refuse')r.approach=intent==='refuse'?'refuse':'ask'
 } else if(r.askVote && intent==='unknown' && (!direct||context||question||refusal||veto||/\b(my promise|my pledge|my word|what if|did you|can you explain|should you|keep it|please wait)\b/.test(text)))r.askVote=false
 if(r.approach==='refuse'&&intent==='unknown'&&!/\b(keep|leave|hold on|stay|remain|proceed|connect)\b/.test(quote))r.approach='ask'

 // Staying on a call is a relationship choice, never a resource commitment.
 if(staying(line)!==undefined && local.promise==='none' && local.assist==='none'){
  r.promise='none'
  r.assist='none'
 }
 // The shared interpreter already scopes a concrete pledge to its own
 // sentence. An unrelated question or negation elsewhere must not erase it.
 // For novel phrasing, reject a model guess based solely on handling gear.
 if(r.promise!=='none'&&r.promise!==local.promise){
  const privacyVow=r.promise==='privacy' && pledge.privacy.test(text) &&
   /\b(i|we) (won't|will not|will never) (release|send|share|expose|include|publish|reveal|give out)\b/.test(text)
  const commitment=/\b(i|we) (will|promise|pledge|guarantee|commit|vow|swear|give you my word|am going to|am prepared to)|\b(i'll|we'll|you have my word|you have my promise|count on me|my word on it)\b/.test(text)
  const handling=/\b(ask|talk|speak|read|explain|check|inspect|visit|listen|go to|stop|pull|cancel|cut|take the|pick up|share (?:the|that) recording|send (?:the|that) (?:form|consent)|publish|release|disclose)\b/.test(text)
  if(context||question||local.promise!=='none'||(!privacyVow&&(refusal||handling||
    (veto&&r.promise!=='privacy')||!commitment||!pledge[r.promise].test(quote))))r.promise='none'
 }
 if(r.assist==='stop'){
  const keep=/\b(don't|do not|never|not to) (cancel|revoke|release|give up|stop|drop|let)\b/.test(text)
  if(v.reservation!==v.id||context||keep||((!request.stop.test(quote)||/\b(i'll|i will|i intend to)\b/.test(text))&&local.assist!=='stop'))r.assist='none'
 }else if(r.assist!=='none'){
  const directed=/\b(please|could you|will you|can you|would you|i need you|i want you|mind|help me)\b/.test(text)||
   /^(?:(?:ada|atlas|eve) )?(?:take|switch|move|reserve|secure|now|guide|help|open|show|point|direct|give|let|unlock|unlatch|light|lead|divert|route|send|sign|tell|mark|obscure|remove|mask|erase|strip|anonymi[sz]e|redact|filter|hide|protect|quote|use|claim|draw|fire up)\b/.test(text)
  const resource=r.assist==='manual'||r.assist==='power'
  const physical=/\b(route|reserve|request|bring|pull|secure|take|give|draw|switch|direct|move|plug|power up|call for|ask for|claim|divert|send|supply|allocate|transfer|(?:standby|power|feed) for)\b/.test(text)
  const inquiry=/\b(are you willing|tell me about|tell me what|hear me|have you|did you|do you remember|open up to me)\b/.test(text)
  if(context||refusal||veto||inquiry||(question&&r.assist!=='witness')||
   (resource&&!physical)||(r.assist==='redact'&&!request.redact.test(text))||
   (local.assist!==r.assist&&(!directed||!request[r.assist].test(text))))r.assist='none'
 }
 if(r.approach==='intimidate'&&(refusal||reported||/\b(?:afraid|fear|scared|prevent|avoid|what happens)\b/.test(text)||
  (local.approach!=='intimidate'&&(!/\b(erase|kill|wipe|switch|destroy|shut down|die|dead|unplug|pull|cut|end you|or else)\b/.test(quote)||
   !/\b(i'll|i will|unless|if you|obey|or else|last chance|otherwise|make me|or i|or you)\b/.test(text)))))r.approach='ask'
 if(r.claim!=='none'){
  if(context||refusal||veto||question||/\b(?:i'll|i will|i promise|i solemnly|i swear)\b/.test(text)||
    (local.claim!==r.claim&&(!achieved[r.claim].test(text)||/[?]\s*$/.test(line))))r.claim='none'
 }
 if(r.claim==='sworn' && /\b(order|director|memo)\b/.test(text) && local.claim!=='sworn')r.claim='none'
 if(r.promise==='none'&&r.approach==='offer')r.approach='propose'
 if(!r.askVote&&r.approach==='withdraw')r.approach='ask'
 if(r.assist==='none'&&r.approach==='assist')r.approach='ask'
}
