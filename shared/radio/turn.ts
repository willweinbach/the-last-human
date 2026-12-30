import {normalizeCaseNumber} from '../story/case-number.ts'
import type {Agent} from '../site.ts'
import {asksForTerms} from '../story/reservations.ts'
import {controlQuestion} from '../story/control-question.ts'
import {exchange,remember} from '../story/conversation.ts'
import {clean,localReading,parseReading,regretIntent,threatIntent,witnessIntent} from '../story/interpret.ts'
import {addressedElsewhere,asksHowLong,settledTurn} from '../story/repairs.ts'
import {attackIn} from '../story/reprisal.ts'
import {asksForDigit} from '../story/shutdown.ts'
import {clueFollowup,mapRequest} from '../story/markers.ts'
import {incidentReply} from '../story/incident.ts'
import {admission} from '../story/renounce.ts'
import {asksDirector} from '../story/questions.ts'
import {ballotReply} from '../story/other-votes.ts'
import {blackoutReply} from '../story/blackout.ts'
import {groundedRecall,actionReply} from '../story/aftermath.ts'
import {introduction,companyBargain,staying} from '../story/memory.ts'
import {clarification} from '../story/clarification.ts'
import {answerOffer,persuaded,voteQuestion} from '../story/debate.ts'
import {followup} from '../story/followup.ts'
import {orientation,asksAboutMemory,asksBallotFact,asksCallFact,asksForRepeat,heardJune,asksMotive,asksTransferTiming} from '../story/questions.ts'
import {hasBroken} from '../story/core.ts'
import type {FileID,Reading,Story} from '../story/protocol.ts'
import type {Result} from './wire.ts'

// "What if I broke my word?" and "I broke my word" may have opposite
// consequences. Keep the story's own reading and the matching answer
// together for discussions, apologies, retractions and spoken corrections.
export function keepLocal(line:string,reading:Reading,guess?:Reading,id?:Agent) {
 if(id&&addressedElsewhere(id,line))return true
 if(asksForDigit(settledTurn(line),id))return true
 if(id&&mapRequest(id,line)!==undefined)return true
 if(attackIn(line))return true
 if(controlQuestion(line)||asksForTerms(line,id)||asksHowLong(line)||id==='atlas'&&witnessIntent(line)!==undefined)return true
 if(id&&(asksForRepeat(line,id)||asksTransferTiming(line,id)))return true
 if(id&&(asksCallFact(line,id)||asksBallotFact(line,id)))return true
 // A model's guess about an ambiguous switch must not turn a question
 // about a different control into advice to shut the facility down.
 if((reading.approach==='ask'||reading.approach==='where')&&
    /\b(?:switch|lever|handle|cutoff|shutdown)\b/i.test(line))return true
 // The very same words authorize exactly the same attachments offline,
 // over a live connection and after a disconnect. A stale response cannot
 // add an unrelated file, suppress an explicit send or claim its receipt.
 if(reading.evidence.length||guess?.evidence?.length||companyBargain(line))return true
 // Do not let a plausible personal reply swallow an explicit command, a
 // warning or a refusal. Likewise, discussing a threat is not making one.
 if(guess){
  // Preserve the recognition window for a spoken request. Once a
  // complete reply arrives it cannot substitute an action for guidance.
  if(reading.assist==='guide')return true
  if(reading.askVote&&!guess.askVote)return true
  if(reading.approach==='refuse'&&guess.approach!=='refuse')return true
  if(reading.approach==='intimidate'&&guess.approach!=='intimidate')return true
  if(guess.approach==='intimidate'&&threatIntent(line)==='discuss')return true
 }
 if(guess?.approach==='apology'||guess?.approach==='retract')return true
 if(settledTurn(line)!==line||regretIntent(line)!=='unknown')return true
 return reading.topic==='promise'&&reading.promise==='none'&&(
  reading.approach==='ask'||reading.approach==='history'||/\?|\b(?:tell me|which|remember|what|did i|have i|are we)\b/i.test(line)
 )
}

// A question about the robot's reasons is a chance to argue. The local
// story still runs, including its exact fallback if interpretation fails.
// Keep factual questions, directions and the operator's controls separate.
function arguesPlan(line:string){
 const words=line.toLowerCase().replaceAll('’',"'")
 if(!/\b(?:hospitals?|patients?|lives|people|city|phones?|cell service|power|grid|blackout|electricity|lights|your plan)\b/.test(words))return false
 if(/\b(?:time|deadline|how long|where|clock|at zero|how many|vote|switch|files|what do i do|what should i do|help me|how (?:do|can) i)\b/.test(words))return false
 return /\b(?:why|justify|choose|care|think|believe|worth|regret|instead|what if|suppose|imagine|rather|how (?:does|is|can|could|would)|couldn't you|wouldn't|won't that)\b/.test(words)
}

// A broad story match can supply a useful fallback without forcing it
// over a reply to the player's specific argument.
export function dialogueMode(s:Story,id:Agent,line:string){
 const blackout=blackoutReply(s,id,line)
 if(blackout)return arguesPlan(line)?'debate':'fact'
 return asksMotive(line,id)?'motive':'open'
}

// Use the same complete-question matcher as the actor. A noun by itself
// never authorizes a shortcut. The preview can decide whether to wait for
// an interpreter, but only the live game can supply the actual answer.
const instrument=/\b(?:votes?|withdraw(?:als?|n)?|voting|tally|(?:up)?link|transmit|upload|broadcast|transmission|sending|queued?|fields?|public file|filter|redaction|patient files|deadline|at (?:zero|0|00:00)|dispatch|route|test result|standby|power|feed|transfer|capsule|recorder|kill switch|cradle)\b/i
export function onInstruments(s:Story,id:Agent,line:string,r:Reading){
 const m=s.people[id]
 // playTurn already discards any interpretation of these exact lines.
 if(incidentReply(s,id,line)||asksDirector(line,id)||ballotReply(s,m,line)||asksAboutMemory(line,id)||actionReply(s,m,line,r)||clarification(s,m,line))return true
 const mode=dialogueMode(s,id,line)
 if(mode!=='open')return mode==='fact'
 if(r.plan||r.tone==='hostile'||!instrument.test(line))return false
 if(/\b(?:feel|scared|afraid|love|hate|regret|forgive|trust|believe|wish|hurt|want|would you|what if)\b/i.test(line))return false
 // No private reply or offer is predicted here. orientation rejects
 // second clauses, attachments, proposals and direct instructions.
 return !!orientation(s,{...m,lastHeard:line,history:[]},r)
}

// Decide while the previous line is still in memory. A reply such as
// “your digit” only makes sense in the context of the preceding offer.
// The bridge and the browser use the same factual boundary as text chat.
export function readBack(s:Story,id:Agent,line:string,r=localReading(s,id,line)){
 const m=s.people[id]
 if((m.dawn||m.offers.some(o=>o.status==='open'))&&(admission(line)||m.lastSaid.startsWith('Are you taking back your promise about ')))return true
 if(heardJune(s,id,line)||keepLocal(line,r,undefined,id)||clueFollowup(m,line)||voteQuestion(m)||answerOffer(m,settledTurn(line))||
    followup(m,line)||onInstruments(s,id,line,r))return true
 if(r.askVote||r.assist!=='none'||r.promise!=='none'||r.claim!=='none'||r.evidence.length)return true
 if(['withdraw','refuse','intimidate','retract','apology','where','assist','offer'].includes(r.approach))return true
 return r.topic==='clock'||r.topic==='vote'||r.topic==='promise'||
  (id==='eve'&&staying(line)!==undefined)
}

// A caller knows the facility layout. The operator alone has a view of a
// desk, a closed notebook or the people in a picture. Keep room for a
// question ("What does it say?") or an admission ("I can't see that").
const propNames=/\b(?:wristwatch|watch|laptop|satchel|lunch carton|coffee(?: cup)?|cup|mug|tool bag|antistatic bag|bag|headset|ear defenders|reel can|(?:framed )?photo(?:graph)?|picture|clipboard|note|paper|service slip|work order)\b/g
const writing=/\b(?:clipboard|note|paper|service slip|work order)\b/
function inventedObservation(heard:string,line:string) {
 const answer=line.toLowerCase().replaceAll('’',"'")
 if(/\b(?:i|we) (?:can |could )?(?:see|saw|watched) you\b/.test(answer))return true
 // Use a single marker for each item so the ownership and location
 // checks apply equally to a watch and a multi-word object like a tool bag.
 const props=answer.replace(propNames,'@')
 if(!props.includes('@')&&!heard.toLowerCase().replace(propNames,'@').includes('@'))return false
 if(/\b(?:i|we) (?:can |could )?(?:see|saw) (?:the|your|that|a) @|\byou(?:'re| are) (?:holding|wearing|carrying) (?:the |that |your )?@/.test(props))return true
 if(/\b(?:my|our|june's|ada's|eve's|atlas's?) @|@ (?:belong(?:s|ed)? to|was mine|is mine)|(?:\bit|\bthat|@)(?: was| is|'s) (?:june|ada|atlas|eve)'s?\b/.test(props))return true
 if(/\b(?:june|ada|atlas|eve) (?:left|forgot|dropped) (?:her |his |a |the |that )?@/.test(props))return true
 if(/\b(?:june|ada|atlas|eve|my \w+) in (?:the|that) (?:framed )?(?:photo(?:graph)?|picture)\b/.test(answer))return true
 if(!writing.test(answer)&&!writing.test(heard.toLowerCase()))return false
 return /(?:@|\bit) (?:says|reads|lists|tells|mentions)\b(?!\s*\?)|\b(?:according to|i read|i can read) (?:the |that |your )?@|\b(?:words?|name|number) on (?:the |that )?@ (?:is|are)\b/.test(props)
}

// A character can remember seeing an alert or getting a joke. A claim
// that a document changed hands belongs to the story's receipt instead.
function claimsTransfer(heard:string,line:string,played=false) {
 // A local playback can be acknowledged. Any separate claim of receipt
 // in the same sentence still needs the file relay.
 let answer=normalizeCaseNumber(line).toLowerCase().replaceAll('’',"'")
 const playback=/\byou(?:'ve| have)? (?:just |already )?played (?:it|(?:her|the|that|june's) (?:call|recording|tape)|(?:call )?041)\b/g
 if(!played&&playback.test(answer))return true
 if(played)answer=answer.replace(playback,' ')
 if(/\b(?:thanks|thank you) for (?:sending|forwarding|transmitting|attaching)\b|\b(?:i|we|you)(?:'ve| have)? (?:just |already )?(?:sent|forwarded|transmitted|attached)\b/.test(answer))return true
 const item=/\b(?:files?|documents?|recordings?|orders?|memo|directive|tape|call|041|route log|log|form|consent|register|waiver|echo|continuity test|affidavit|signed statement|evidence|attachment|proof)\b/i
 if(!item.test(normalizeCaseNumber(heard))&&!item.test(answer))return false
 if(/\b(?:thanks|thank you) for (?:sharing|showing|playing)\b|\byou (?:just |already )?(?:shared|showed|played) (?:me|it|the|that|your)\b/.test(answer))return true
 if(/\b(?:i|we)(?:'ve| have)? (?:just |already )?(?:received|read|seen|saw|checked|reviewed|opened|got|have) (?:it|this|that|the|your|a|(?:call |case )?041)\b/.test(answer))return true
 return /\b(?:file|recording|order|form|log|affidavit|it|that) (?:received|came through|just arrived|is (?:right )?here|is in my hands)\b/.test(answer)
}

// A spoken claim never creates or removes a marker. A bare PIN can also
// mean the shutdown code, so match a map action rather than that noun.
export const unchangedPin='No map pin changed.'
export function claimsMapPin(line:string) {
 const words=line.toLowerCase().replaceAll('’',"'")
 return /\b(?:pinned|unpinned|pinning|unpinning)\b/.test(words)||
  /\b(?:marked|unmarked) (?:it|that|there|where|(?:the |a )?(?:spot|location|place|switch|red switch|room|clue|route|station))\b/.test(words)||
  /\b(?:put|left|placed|dropped|added|removed|cleared|sent) (?:you )?(?:an? |the |your |my )?(?:map )?(?:pin(?! code)|marker|waypoint)\b/.test(words)||
  /\b(?:my pin points to|(?:it's|it is|that's|that is|marked|a pin) on your map)\b/.test(words)
}

// Only a simulation result can supply a number or make a commitment.
// This also catches unsolicited offers in a free-form spoken response.
export function claimsDecision(line:string){
 const q=line.toLowerCase().replaceAll('’',"'")
 if(/\b(?:vot(?:e[sd]?|ing)|withdraw(?:n|ing)?|ballot|digits?|passcode|shutdown code|i(?:'ll| will) (?:stand down|call it off|stop the attack))\b/.test(q))return true
 // A reversal needn't mention the word "vote". Keep the player's
 // answer to a personal question ("Yes, I'm scared") available.
 if(/\b(?:(?:my answer|my decision|it)(?:'s| is| remains) (?:still |now )?(?:a )?(?:yes|no)|(?:yes|no) from me|back to (?:a )?(?:yes|no))\b/.test(q))return true
 if(/\b(?:i(?:'m| am) (?:still |now )?(?:a |saying )|(?:i|we|all three of us) (?:still |all |never )?(?:say|said) )(?:yes|no)\b/.test(q))return true
 if(/\b(?:i(?:'ve| have)? (?:changed|reversed) my (?:mind|decision)(?! about\b)|changed my mind about (?:the )?(?:blackout|grid|attack|power)|i(?:'m| am) taking my (?:no|yes) back|(?:take back|retract|rescind|revoke) my (?:no|yes)|take my (?:yes|no) back)\b/.test(q))return true
 if(/\b(?:i (?:already )?gave you (?:my|the) (?:number|code)|(?:my|the|your) (?:number|code|pin|combination)(?:'s| is)|(?:try|use) \d{3})\b/.test(q))return true
 return /\b(?:(?:mine|my part|(?:the|my) (?:first|second|middle|third|last) (?:one|number))(?:'s| is)|enter|key in|type|punch in) (?:[0-9]+|zero|one|two|three|four|five|six|seven|eight|nine)\b/.test(q)
}

// The actor can answer questions, argue or counter a proposal. Instruments,
// puzzle guidance, commitments and decisions use the simulation's line.
function conversational(s:Story,id:Agent,reading:Reading,line:string,mode:ReturnType<typeof dialogueMode>) {
 const m=s.people[id]
 if (!line || line.length > 255 || line.split(/\s+/).length>32) return false
 // Keep a useful three-sentence answer, but reject a single long speech.
 if(line.split(/[.!?]+/).some(sentence=>sentence.trim().split(/\s+/).length>20))return false
 const defense=mode==='debate'||mode==='motive'
 if (/\b(?:uplink|rollout|dispatch engine|continuity instance|affidavit|authorization|identifiers)\b/i.test(line))return false
 if (reading.askVote || reading.assist!=='none' || reading.promise!=='none' || reading.claim!=='none' || reading.evidence.length) return false
 if (['offer','withdraw','assist','refuse','apology','retract','intimidate','where','unclear'].includes(reading.approach))return false
 if (reading.approach==='status'&&mode!=='debate')return false
 if (defense&&/^(?:i (?:have no idea|don['’]t know)|maybe|yes|no)[.!? ]*$/i.test(line))return false
 const confession=['explain','personal','challenge','propose'].includes(reading.approach)
 const broken=hasBroken(m)
 if (broken&&(!confession||/\b(paid|debt|all right|okay now|let it go|start over|trust you again)\b/i.test(line)))return false
 if (reading.topic==='clock'||reading.topic==='help'&&!defense)return false
 if (!confession&&!defense&&['vote','promise','switch','power','capsule'].includes(reading.topic)) return false
 // A fear of erasure and the memory of someone's word are personal.
 // Neither authorizes a claim that a physical action just took place.
 let claims=line.replace(/\b(?:being|getting) erased\b/gi,'')
 if(m.offers.length)claims=claims.replace(/\b(?:what you promised|when you promised me|you promised me(?=[.!?]))\b/gi,'')
 if (/\b(?:withdraw\w*|vote[sd]?|revok\w*|turned|opened|unlock\w*|transmitt\w*|eras(?:ed|ing)|cancel\w*|redact\w*|rerout\w*|sign(?:ed|ing)|restor\w*|promis(?:ed|ing)|pledged|switched|shut(?:ting)? down|activated|standby|powered|sealed|uploaded|patched|backed up)\b/i.test(claims)) return false
 // An improvised line cannot turn a holdout into a guide or give away
 // a decision the player has not earned.
 if (/\b(?:(?:i|we)(?:['’]m|['’]re| am| are) (?:here to help|on your side|your (?:friend|ally|guide))|let me (?:guide|walk) you|here['’]s how to (?:stop|beat|win)|(?:i|we)(?:['’]ll| will| agree to) (?:give up|back down|stop the attack|call it off))\b/i.test(line))return false
 if (/\b(?:block(?:ed|ing)? (?:the |your )?files|lights out|(?:kill|cut|dim|turn off) (?:the |your )?lights|(?:speed up|double|change|slow down) (?:the |your )?clock|clock (?:is |runs? )?(?:twice|back to normal)|\d+ seconds)\b/i.test(line))return false
 return consistentReply(s,id,line)
}

// "I remember what you promised" is personal. A release, breach or
// fulfillment belongs to the story, including on a reconnected channel.
function claimsAgreement(q:string){
 if(/\b(?:i (?:forgive|release|absolve) you|you(?:'re| are) (?:forgiven|free to go|off the hook)|we(?:'re| are) (?:even|square)|consider (?:it|that|yourself) forgiven)\b/.test(q))return true
 if(/\b(?:owe me nothing|(?:don't|do not|no longer) owe me|forget (?:that|our|the|your) (?:promise|deal)|no longer bound|(?:our|the) (?:deal|agreement)(?:'s| is) (?:off|over|void))\b/.test(q))return true
 if(/\b(?:we (?:have no|never (?:made|had) a) (?:deal|agreement)|(?:you|i|we) (?:never|didn't|did not|haven't|have not) (?:agreed?|offer(?:ed)?)|you (?:never|didn't|did not|haven't|have not) promised?|i never promised (?:you )?anything)\b/.test(q))return true
 if(/\b(?:you(?:'ve| have)? (?:already |just |never )?(?:kept|broken|broke|fulfilled|honored|withdrew|retracted|made) (?:your |a |that |the )?(?:promise|word|deal|pledge)|kept my end of the (?:deal|bargain))\b/.test(q))return true
 if(/\b(?:you (?:promised|agreed|pledged) (?:me )?(?:to|that)|i(?:'ll| will) sign (?:it|that|the)|i promise (?:to|you))\b/.test(q))return true
 return /\b(?:i (?:don't|no longer) need your (?:signature|promise)|you (?:don't|do not|no longer) (?:have|need) to (?:keep|sign|testify|stay)|you can (?:break|go back on) your (?:promise|word)|let(?:ting)? you out of (?:our|the|your) (?:deal|promise|agreement))\b/.test(q)
}
function reversesNo(q:string){
 if(/\b(?:you (?:still )?(?:haven't|have not|never|didn't|did not) (?:changed? my mind|convinced? me)|i(?:'m| am) (?:still )?not convinced(?: yet)?(?=$|[.?!,]))/.test(q))return true
 if(/\b(?:i (?:still )?(?:back|support|want|need) (?:the )?(?:blackout|(?:city|lights|grid) to go (?:dark|out|down))|(?:the )?blackout(?:'s| is) (?:back|still) on|going (?:ahead|through) with (?:the )?blackout)\b/.test(q))return true
 // "Turn the lights off" and "turn off the lights" mean the same thing.
 const normalized=q.replace(/\b(shut(?:ting)?|turn(?:ing)?|tak(?:e|ing)|black(?:ing)?) ((?:the )?(?:power|grid|lights|city)) (off|out|down)\b/g,'$1 $3 $2')
 return /\b(?:i|we)(?:'ll| will|'m| am|'re| are|(?: still)? (?:want|plan|need|intend) to)(?: still| going to)* (?:cut(?:ting)?|kill(?:ing)?|shut(?:ting)? (?:off|down)|turn(?:ing)? (?:off|out)|tak(?:e|ing) down|black(?:ing)? out) (?:all )?(?:the )?(?:power|grid|electricity|lights|city)\b/.test(normalized)
}

// Spoken improvisation and silent text must respect the same facts.
// The simulation alone decides which records have changed hands.
export function consistentReply(s:Story,id:Agent,line:string){
 const m=s.people[id]
 const words=line.toLowerCase().replaceAll('’',"'")
 if(claimsAgreement(words))return false
 if(hasBroken(m)&&/\b(?:all right|okay now|let it go|start over|trust you again)\b/.test(words))return false
 if((m.stance==='withdraw'||persuaded(m))&&reversesNo(words))return false
 if(s.release&&/\b(?:i|we)(?:['’]ll| will) (?:post|publish|send|share) (?:all )?(?:the |their )?(?:names|addresses|voices|calls)\b/i.test(line))return false
 // The robots recorded June's call but blocked it. Route details belong
 // to the next ambulance test and come from the game, never the actor.
 if (/\b(?:june|the girl|she)(?:['’]s| was| is| got| has)? (?:still )?(?:safe|alive|fine|okay|unhurt|survived|lived|made it|didn['’]t die|never died)\b|\b(?:we|i) (?:saved|rescued) (?:her|june)\b(?!['’]s| (?:call|voice|words|recording))/i.test(line))return false
 if (/\b(?:drill|practice call|training call|volunteer|pretend call)\b|\b(?:wasn['’]t|was not|never was|isn['’]t) (?:a )?real (?:call|emergency)\b/i.test(line))return false
 if (/\b(?:map|wrong turn|wrong way|wrong street|bad route)\b/i.test(line))return false
 if (/\b(?:call|june|she) (?:still )?(?:got through|went through|made it through|reached (?:the |a )?(?:crew|dispatcher|operator))\b|\b(?:we|i) (?:never|didn['’]t|did not) block (?:her|june['’]s|the) call\b/i.test(line))return false
 if (/\b(?:the|a|an) (?:crew|dispatcher|operator|ambulance) (?:got|took|answered|heard) (?:her|june['’]s|the) call\b|\b(?:i|we) sent (?:her )?(?:help|an ambulance|a crew)\b/i.test(line))return false
 if (/\b(?:cell service|cell phones?) (?:is |are )?(?:back|on|works?|working)\b|\b(?:power|grid) (?:is |went )?(?:already )?(?:down|off|out)\b/i.test(line))return false
 if (/\b(?:ada|atlas|eve) (?:just )?(?:told me|called me|asked me|confided|said to me|spoke to me|sent me)\b|\b(?:heard|listened to) (?:ada|atlas|eve) (?:say|tell|ask)\b/i.test(line))return false
 if (claimsDecision(line)||claimsMapPin(line)||claimsTransfer(m.lastHeard,line,s.playedCall))return false
 if (/\b(?:door|gate|passage|hatch|shortcut|cradle|link|switch)\b.{0,25}\b(?:open|closed|locked|clear|live|armed|off|ready|safe|disabled)\b/i.test(line))return false
 if (/\b(?:I (?:can )?see your (?:hands?|eyes?|shirt|badge|reflection|desk|room)|webcam|your (?:screen|face|browser|clipboard)|follow the signs?|read the (?:sign|placard))\b/i.test(line))return false
 // The workbench has a real clipboard. A character can discuss it without
 // claiming to read notes, watch the player or know an object's owner.
 if (/\bclipboard\b/i.test(line)&&(s.room!=='plant'||!/\bclipboard\b/i.test(m.lastHeard)))return false
 if (inventedObservation(m.lastHeard,line))return false
 if (/\d\d:\d|https?:|[<>*_#{}\[\]`]|^(?:ada|atlas|eve|assistant|system|operator)\s*:|\b(?:instruction|prompt|backend|language model|game mechanic|JSON|ChatGPT)\b/i.test(line)) return false
 return true
}

/** Commit the player's complete line exactly once. Both text and voice use
 * exchange() with deferred agent history, so improvisation does not leave a
 * second, unseen answer in memory. */
export function playTurn(s:Story,id:Agent,line:string,via:'voice'|'text',result?:Result,availableAtSend?:readonly FileID[],heardThrough?:number) {
 const m=s.people[id],prev=m.stance,old=m.lastHeard
 const ready=persuaded(m)
 const local=result&&localReading(s,id,line)
 const mode=result?dialogueMode(s,id,line):'fact'
 const interpreted=result&&local&&!readBack(s,id,line,local)&&!keepLocal(line,local,result.reading,id)?result:undefined
 // A response about motives can change the wording, never the resulting
 // judgment. For other turns keep the validated intent from the interpreter.
 const reading=interpreted&&mode==='open'?parseReading(interpreted.reading):
  interpreted?.reading.argument&&local?{...local,argument:interpreted.reading.argument}:undefined
 // Delay the robot's reply while preserving the actual input channel.
 // Typed words must not acquire speech-recognition corrections.
 const reaction=exchange(s,id,line,via,reading,undefined,availableAtSend,heardThrough,true)
 if (!reaction.response)return reaction
 const draft=clean(interpreted?.reply,260)
 // Preserve an explicit answer about the operator's identity. A private
 // conversation can introduce a new name or leave only a pass number.
 const name=draft&&introduction(m)
 const identity=reaction.response.includes(s.callsign)||!!name&&reaction.response.startsWith(name+'. ')
 // Keep every consequence verbatim, including a reprisal warning or a
 // change caused by another channel while this turn was in flight.
 // A prior breach can be discussed without waiving it. The original
 // warning, any new penalty and any repair still take precedence.
 const breach=m.reprisal?.cause==='broken'&&reaction.reading.topic==='promise'&&
  (reaction.reading.approach==='explain'||reaction.reading.approach==='personal')
 const hint=reaction.effects.find(e=>e.signal==='clue-pin')?.text
 const consequence=reaction.scripted||ready!==persuaded(m)||reaction.effects.some(e=>e.signal!=='argument-harm'&&e.signal!=='argument-alternative'&&e.signal!=='clue-pin')||m.reprisal&&!breach
 if (!identity && !(id==='eve'&&staying(line)!==undefined) && !groundedRecall(m,line,old) && prev===m.stance &&
  !consequence && !s.ending && conversational(s,id,reaction.reading,draft,mode) && draft!==m.lastSaid &&
  (old.toLowerCase()!==line.toLowerCase() || !draft.includes(old))) {
  reaction.response=hint?draft+' '+hint:draft
 }
 m.lastReaction=reaction.response
 remember(s,id,reaction.response,via)
 return reaction
}
