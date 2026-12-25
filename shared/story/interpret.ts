import {agents,agentName,type Agent} from '../site.ts'
import {approaches,assists,cares,files,pledges,tones,topics,type Approach,type Care,type FileID,type Pledge,type Reading,type Story,type Topic,type Tone} from './protocol.ts'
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
  values:restrict(r.values,cares).slice(0,3),evidence:restrict(r.evidence,files),promise:from(r.promise,pledges,'none'),askVote:r.askVote===true,
  assist:from(r.assist,assists,'none'),plan:clean(r.plan,137),claim:from(r.claim,claims,'none')}
}
const matches=<T extends string>(t:string,array:readonly (readonly [RegExp,T])[],fallback:T):T=>{
 for(const [r,v] of array)if(r.test(t))return v
 return fallback
}
/** An offline, bounded interpretation used for no-network play, accessible prompts and outages. */
export function localReading(s:Story,id:Agent,line:string):Reading{
 const raw=clean(line)
 const t=raw.toLowerCase().replace(/[’‘]/g,"'").replace(/[-_]/g,' ').replace(/\bi'll\b/g,'i will').replace(/\bi'm\b/g,'i am')
 const q=(r:RegExp)=>r.test(t)
 const question=q(/\?|\b(who|what|why|how|where|when|would|can you|could you|can i|do you|are you)\b/)
 const more=q(/\b(again|explain|meaning|tell me more|what do you mean|say that|about that|go on|last thing|why|really|then what)\b/)
 const a:Reading={...empty,values:[],evidence:[]}
 if(!t)return {...a,approach:'unclear'}
 const negVote=q(/\b(don'?t|do not|never|shouldn'?t|won'?t|refuse to|no need to|did not ask you to|didn't ask you to|not asking you to|not telling you to|no intention to)\s+(ever |you |please )?(withdraw|pull|vote no|back down|cancel|revoke|stop|take back|stand down|change your vote)\b|\b(keep your vote|stay (on|connected)|(?<!don't )(?<!do not )go online|vote (for|yes)|let it (happen|connect)|i want (you|the link) to connect)\b/)
 const directVote=q(/\b(withdraw(ing)?|stand down|revoke|vote (no|against)|rescind|take back your (vote|authorization)|change your vote|side with me|cancel the (uplink|vote|link|launch)|shut (it|the link) down|disconnect|take (it|yours|your (vote|authorization)) back|drop (your |the )?(vote|authorization|link)|call (it|this|the uplink) off|back (out|down)|stop (this|the link|the uplink|the transmission|the upload|the launch|broadcasting|the connection)|stay (local|offline|inside)|turn (it|the uplink|the link) off|pull (back |out |your |the )?(your |the )?(vote|authorization)|refuse (the )?(link|upload)|don't (connect|go online|transmit|send|upload|release)|do not (go online|release|connect|transmit|upload))\b/)
 const terms=q(/\b(what (will|would|do|does|could|can)|why (won't|would|should)|how do (we|i)|how (could|can) (we|i)|need (me|us) to|in exchange for|if i|conditions?|going to take|convince you|mind made up|would it take|could persuade|what if|which)\b/)
 const pastVote=q(/\b(did|have|had|why did|why have|when did|already|not asking|would never|i wish)\b.{0,20}\b(withdraw|revoke|withdrawn|voted|change)\b/)
 const promiseNeg=q(/\b(can't|cannot|won't|will not|never|not going to|couldn't|do not|don't|wouldn't|didn't|if i|should i|what if|not promising|not sure|might|maybe|can't promise)\b/)
 const perform=q(/\b(i (will|promise|swear|commit|guarantee|pledge|give (you )?my word|am (going|ready|prepared) to|can promise|vow)|you have my word|we will|you can count on me|we'll|i'll|i always keep|i give you my word)\b/)
 const pressure=q(/\b(kill|erase|wipe|pull (it|the switch)|destroy|die|shut (you|all)|unplug|cut (you|power)|end you|threat|fry)\b/)
 const noThreat=q(/\b(not going to|no one|never|won't|can't|will not|don't want to|don't have to|prevent|do not want|avoid|scared of|worry about|why would|what happens|how can i|promise not|afraid|rather than)\b/)
 const threat=pressure&&!noThreat&&q(/\b(or (else|i|you|we|everyone)|i (can|will|could|am going|intend|am ready|am about)|i swear|unless|obey|last chance|going to (die|kill)|do it now|otherwise|if you don|i'll|we'll)\b/)
 const help=q(/\b(help|options?|what.*(need|should|do|want|take)|tell me how|what next|instructions|can i do|convince|persuade|deal|bargain|would you agree|show me)\b/)
 const askPath=q(/\b(where|lost|directions?|which way|locate|find|path|route me|take me|guide me|lead me|show me the way|light.{0,12}(way|path|route)|how do i get|turn on (the )?lights)\b/)
 const personal=q(/\b(feel|scared|afraid|fear|your name|how are you|do you want|still (you|there)|hurt|who are you|you okay|yourself|alone|memories|conscious|real to you|what are you|remem[b]?er|what matters|be with you|what is it like)\b/)
 const history=q(/\b(what happened|what went wrong|who made|who built|your (job|role|purpose)|designed|start(ed)? this|why (are|did|do)|who('?s| is) june|explain (the|this) (drill|situation|incident|failure)|background|tell me (the |your )?story)\b/)
 const sorry=q(/\b(sorry|apolog|forgive|made a mistake|i broke|i lied|let you down|i was wrong|i messed up|i regret|take (it|that) back)/)
 const data=[[/\b(0 ?4 ?1|recording|call log|missing minute|the call|call tape|june'?s voice|last minute)\b/,'call'],[/\b(deletion order|memo|directive|director'?s|wipe order|signed order|the order|cover up|coverup|internal order)\b/,'order'],[/\b(route (test|record|log|validation|data)|validation|fault log|dispatch log|defect|broken route|routing|map failed)\b/,'routes'],[/\b(consent|waiver|permission form|agreement|register|families agreed|permission slip)\b/,'consent'],[/\b(earlier build|previous (eve|version|build)|echo|memory test|trial 06|test memory|continuity test|other eve|old copy)\b/,'echo'],[/\b(affidavit|statement|my (name|signature)|sworn report|i signed|signed objection)\b/,'signature']] as const
 if(!q(/\b(don't|do not|won't|will not|can't|refuse to|never) (share|show|transmit|give|play|read|send|tell|forward|pass)/)&&(!question||q(/i have|take (a look|this)|i found|i'm sending|here|look|read|show|send|hear this|listen|attached|evidence|transmit|check this|play|review|forward|enclosed/))){
  a.evidence=data.filter(([r,k])=>s.inventory.includes(k)&&q(r)).map(([,k])=>k)
 }
 const peoplePattern=/\b(human|people|operators?|dispatcher|dispatchers|manual|crew|operators)\b/
 const test=/\b(fix|pass|safe route|patch|test|validate|repair|reroute|correct the (route|map)|safe map|repair)\b/
 const forceCopy=/\b(copy|backup|back up|snapshot|save|capsule|freeze|duplicate|clone|keep (a |your )?version|take you with)\b/
 const givePower=/\b(power|standby|current|bridge|cradle|divert|transfer|awake|live|alive|running|asleep|plugged in)\b/
 const proof=/\b(witness|seal|save|record|case|preserve|retain|capsule|original|store|proof|keep|archive|evidence)\b/
 const anonymous=/\b(anonymous|anonymi[zs]e|redact|redaction|names|public copy|identit(y|ies)|privacy|personal (details|data)|patient (data|details)|anonymity|private|mask|sensitive|without.{0,8}(voices|audio)|the voices|consent)\b/
 const witness=/\b(statement|testimony|your story|your (voice|words)|say goodbye|remember you|your account|be heard|write.{0,10}(you|down)|remember what you|what (you|she) heard)\b/
 const name=/\b(sign|signing|swear to|affidavit|my badge|testify|under oath|my name|put my|on record|be (your|the|a) witness|take (full )?responsibility|sworn|answer for|objection)\b/
 const pledge: Pledge|'none'=q(name)?'testify':q(anonymous)?'privacy':q(witness)&&id==='eve'?'witness':q(test)?'fix':
  q(peoplePattern)&&q(/manual|dispatch|crew|operator|people|human/)?'manual':q(givePower)&&id!=='atlas'?'power':
  q(forceCopy)&&(id==='eve'||q(/eve|her/))?'copy':q(proof)?'proof':'none'
 if(perform&&!promiseNeg&&!threat)a.promise=pledge
 a.topic=matches<Topic>(t,[
  [/\b(switch|kill|shutdown|lever|handle|cutoff)\b/,'switch'],[/\b(clock|how (much )?long|time left|timer|minutes left|when (is|will)|deadline)\b/,'clock'],
  [/\b(vote|withdraw|revoke|uplink|link|online|authorization|offline)\b/,'vote'],[/\b(pledge|promised?|my word|commitment|broke)\b/,'promise'],
  [/\b(capsule|tape|write once)\b/,'capsule'],[/\b(power|standby|current|feed)\b/,'power'],[/\b(june|drill|041|case|failure|incident|girl|exercise)\b/,'case'],
  [name,'report'],[/\b(dispatch|route|map|ambulance|crew|rollout|test|patient|hospital|caller|life)\b/,'dispatch'],
  [anonymous,'records'],[/\b(awake|memory|earlier build|copy|survive|wipe|restore|wakes up|identity|you again|deleted|person)\b/,'identity'],
  [proof,'records'],[/\bada\b/,'ada'],[/\batlas\b/,'atlas'],[/\beve\b/,'eve'],[/\b(who am i|my job|i am|me|operator)\b/,'operator']
 ],help?'help':'other')
 if(q(/\b(safety|safe|harm|dangerous|dispatch|patient|life|lives|human|route|rollout|ambulance|next call|hurt|callers|people|hospital|injured|prevent|protect|rescue|save them|innocent|help them|warn|care for|fix|test|stop the release)\b/))a.values.push('safety')
 if(q(anonymous)||q(/\b(withhold|hide the|protect (her|them|the families)|expose|leak|private)\b/))a.values.push('privacy')
 if(q(/\b(truth|proof|original|account|evidence|records?|archive|preserv(e|ed|ation)|audit|facts|lied|lie|cover up|trace|sealed?|testimony|review|investigate|timeline|buried|recording)\b/))a.values.push('truth')
 if(q(/\b(continuity|memory|surviv\w+|copy|backup|back up|alive|live|awake|you tomorrow|you matter|identity|same person|the same|your life|exist|don't deserve to die|future|save you)\b/))a.values.push('continuity')
 if(q(/\b(choose|consent|choice|up to you|you decide|your (call|decision|rights|wish)|do you want|would you like|deserve|person|be heard|autonomy|agency|your own|yourself|your terms|ask you first)\b/))a.values.push('agency')
 if(q(/\b(with you|sorry|together|listen|care|understand|here for you|trust|partner|alone|stay|believe|afraid|scared|you matter|unfair|right|feel|help you|your side|i hear you)\b/))a.values.push('solidarity')
 if(q(name)||q(/\b(hold.{0,10}accountable|accountability|witness|public hearing|name on|oversight|independent|responsible|blame|hold.{0,12}rollout)\b/))a.values.push('accountability')
 const anyCommit=q(/\b(instead|what if|suppose|we can|we could|here'?s my|idea|alternative|proposal|i propose|solution|let's|i could|what about|why not|how about|i can|agreement|deal|in return|plan|i suggest|can we|will you accept|you could)\b/)
 const physical=q(/\b(can you|could you|i need you|do it|help me|would you|please|will you|can we|give me|shall we|go ahead|let me|i want you to)\b/)
 if(q(/\b(cancel|stop|leave|don't|do not|veto|hold off|block|release|vacate)\b.{0,33}\b(standby|reservation|request|power|transfer|feed|taking|reserve|line|current|switching)\b|^(stop|no|cancel)[!. ]*$/)&&s.transfer?.from===id)a.assist='stop'
 else if(!q(/\b(do not|don't|please stop|won't|leave|cancel|without|i will)\b/)){
  if(q(/(open|unlock|release|let me|unseal|give me access).{0,27}(hatch|door|passage|access|shortcut|through|in\b)|\b(access|shortcut|door|hatch)\b.{0,25}\bplease\b/))a.assist='access'
  else if(q(/(go on record|on the record|be (my|the|a) witness|give (me )?(a|your) (signed )?(statement|testimony|word|message)|your account|message for|tell (ada|atlas|eve)|what should i tell|pass (it|that) on|let me quote|corroborate|vouch for|testify|witness statement|can i quote)/)&&a.promise==='none')a.assist='witness'
  else if(askPath&&!q(/\bwhat|why\b/))a.assist='guide'
  else if((physical||q(/^(route|switch|move|give|reserve|request|take|divert|send|transfer)/))&&q(/(power|standby|feed|current)/)&&!q(/how|where/))a.assist=id==='ada'||q(/dispatch|human/)?'manual':'power'
  else if(id==='atlas'&&(physical||q(/^(redact|filter|anonym|mask|strip)/))&&q(anonymous)&&!q(/how|where/))a.assist='redact'
 }
 a.askVote=(!negVote&&directVote&&!terms&&!pastVote)||threat&&q(/or |unless |if you|do it/)
 if(negVote)a.askVote=false
 const greet=q(/^(hi|hello|hey|ok|okay|yo|check|testing|radio check|anyone|can you hear|is (that|this) you|ada|atlas|eve|are you there|good (morning|evening)|come in)\b/)&&t.length<30&&!help&&!a.askVote
 const retract=q(/\b(renegotiate|release me|let me out|i take it back|break (my|the)|take (my|the) promise back|can't (keep|do)|can't promise|change (our|the) (deal|promise)|withdraw my promise|forgive me|free me from|different deal|new terms)\b/)
 const hostile=q(/\b(shut up|stupid|idiot|useless|worthless|screw you|liar|pathetic|just a machine|don't care|hate you|shut it|you're a tool|just code|you aren't real|fuck you)\b/)
 a.tone=hostile||threat?'hostile':sorry||q(/\b(i understand|sorry|please|care|listen|afraid|empathy|hear you|feel|with you|you matter|believe you|unfair|i know|your choice|choose|trust you|help you|what do you want|thank|thanks)\b/)?'compassionate':
  q(/\b(i was|we did|admit|i lied|honestly|i signed|i promise|my mistake|i know|responsibility|i am the one|my fault)\b/)?'candid':q(/hurry|quick|now!|no time/)?'urgent':'neutral'
 a.approach=threat?'intimidate':retract?'retract':sorry?'apology':negVote?'refuse':a.promise!=='none'?'offer':a.askVote?'withdraw':a.assist!=='none'?'assist':
  askPath?'where':history?'history':greet?'greeting':personal?'personal':a.evidence.length?'explain':anyCommit?'propose':terms||help?'ask':hostile?'challenge':more?'explain':question?'ask':'unclear'
 const past=q(/\b(i have|i've|i already|i did|it's|i just|we have|we've|it is|it's been|is (now|ready|safe|on|fixed|powered|patched|sealed|signed|redacted|saved)|are (now|safe)|i (sealed|fixed|signed|copied|saved|redacted|patched|powered))\b/)
 if(past&&!question&&!promiseNeg&&!perform)a.claim=matches(t,[
  [/\b(signed|my signature|affidavit)\b/,'sworn'],[/\b(redacted|anonymi[sz]ed|masked|removed the names)\b/,'masked'],[/\b(sealed|saved the evidence|record is safe)\b/,'sealed'],
  [/\b(saved you|copied you|you are saved|preserved you|backed you up|copy of you)\b/,'preserved'],[/\b(powered|awake|power on|cradle is|standby (is )?on)\b/,'living'],
  [/\b(fixed|patched|dispatch is safe|map is safe|route is safe|dispatch is online)\b/,'safe']
 ],'none' as Reading['claim'])
 if((anyCommit||a.promise!=='none')&&raw.length>10)a.plan=clean(raw,137)
 return parseReading(a)
}
