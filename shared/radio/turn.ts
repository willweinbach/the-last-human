import {normalizeCaseNumber} from '../story/case-number.ts'
import type {Agent} from '../site.ts'
import {asksForTerms} from '../story/reservations.ts'
import {controlQuestion} from '../story/control-question.ts'
import {exchange,remember} from '../story/conversation.ts'
import {clean,localReading,parseReading,regretIntent,threatIntent,witnessIntent} from '../story/interpret.ts'
import {drillWait,settledTurn} from '../story/repairs.ts'
import {groundedRecall,actionReply} from '../story/aftermath.ts'
import {introduction,companyBargain,staying} from '../story/memory.ts'
import {asksAboutMemory,asksCallFact,asksRecordFact,asksForRepeat,asksTransferTiming} from '../story/questions.ts'
import {hasBroken} from '../story/core.ts'
import type {FileID,Reading,Story} from '../story/protocol.ts'
import type {Result} from './wire.ts'

// "What if I broke my word?" and "I broke my word" may have opposite
// consequences. Keep the story's own reading and the matching answer
// together for discussions, apologies, retractions and spoken corrections.
export function keepLocal(line:string,reading:Reading,guess?:Reading,id?:Agent) {
 if(controlQuestion(line)||asksForTerms(line,id)||drillWait(line)||id==='atlas'&&witnessIntent(line)!==undefined)return true
 if(id&&(asksForRepeat(line,id)||asksTransferTiming(line,id)))return true
 if(id&&(asksRecordFact(line,id)||reading.topic==='case'&&asksCallFact(line,id)))return true
 // A model's guess about an ambiguous switch must not turn a question
 // about a different control into advice to shut the facility down.
 if(reading.topic==='switch'&&(reading.approach==='ask'||reading.approach==='where')&&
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
function claimsTransfer(heard:string,line:string) {
 const answer=normalizeCaseNumber(line).toLowerCase().replaceAll('’',"'")
 if(/\b(?:thanks|thank you) for (?:sending|forwarding|transmitting|attaching)\b|\b(?:i|we|you)(?:'ve| have)? (?:just |already )?(?:sent|forwarded|transmitted|attached)\b/.test(answer))return true
 const item=/\b(?:files?|documents?|recordings?|orders?|memo|directive|tape|call|041|route log|log|form|consent|register|waiver|echo|continuity test|affidavit|signed statement|evidence|attachment|proof)\b/i
 if(!item.test(normalizeCaseNumber(heard))&&!item.test(answer))return false
 if(/\b(?:thanks|thank you) for (?:sharing|showing|playing)\b|\byou (?:just |already )?(?:shared|showed|played) (?:me|it|the|that|your)\b/.test(answer))return true
 if(/\b(?:i|we)(?:'ve| have)? (?:just |already )?(?:received|read|seen|saw|checked|reviewed|opened|got|have) (?:it|this|that|the|your|a|(?:call |case )?041)\b/.test(answer))return true
 return /\b(?:file|recording|order|form|log|affidavit|it|that) (?:received|came through|just arrived|is (?:right )?here|is in my hands)\b/.test(answer)
}

// The actor can improvise an intimate answer. Instruments, puzzle guidance,
// commitments and decisions always use the actual simulation's line.
function personal(s:Story,id:Agent,reading:Reading,line:string) {
 const m=s.people[id]
 if (!line || line.length > 255 || line.split(/\s+/).length>43) return false
 if (reading.askVote || reading.assist!=='none' || reading.promise!=='none' || reading.claim!=='none' || reading.evidence.length) return false
 if (['offer','withdraw','assist','refuse','apology','retract','intimidate','where','status','unclear'].includes(reading.approach))return false
 const confession=['explain','personal','challenge','propose'].includes(reading.approach)
 const broken=hasBroken(m)
 if (broken&&(!confession||/\b(paid|debt|all right|okay now|let it go|start over|trust you again)\b/i.test(line)))return false
 if (broken||m.offers.some(o=>o.status==='open')){
  if (/\b(?:i (?:forgive|release|absolve) you|you(?:['’]re| are) (?:forgiven|free|off the hook)|we(?:['’]re| are) (?:even|square)|owe me nothing|don['’]t owe me|forget (?:that|our|the) (?:promise|deal)|no longer bound)\b/i.test(line))return false
 }
 if (['clock','help'].includes(reading.topic))return false
 if (!confession&&['vote','promise','switch','power','capsule'].includes(reading.topic)) return false
 // A fear of erasure and the memory of someone's word are personal.
 // Neither authorizes a claim that a physical action just took place.
 let claims=line.replace(/\b(?:being|getting) erased\b/gi,'')
 if(m.offers.length)claims=claims.replace(/\b(?:what you promised|when you promised me|you promised me(?=[.!?]))\b/gi,'')
 if (/\b(?:withdraw\w*|vote[sd]?|revok\w*|turned|opened|unlock\w*|transmitt\w*|eras(?:ed|ing)|cancel\w*|redact\w*|rerout\w*|sign(?:ed|ing)|restor\w*|promis(?:ed|ing)|pledged|switched|shut(?:ting)? down|activated|standby|powered|sealed|uploaded|patched|backed up)\b/i.test(claims)) return false
 if (/\b(?:june|the girl|she)(?:'s|’s| was| is| got)? (?:dead|died|killed|hurt|injured|missing|in hospital|didn['’]t survive)\b|\b(?:i|we) (?:killed|lost|buried) (?:her|june)\b/i.test(line))return false
 if (/\b(?:wasn['’]t|was not|never was|isn['’]t) (?:a|an) (?:drill|test|exercise)\b|\b(?:was|is) a real emergency\b/i.test(line))return false
 if (/\b(?:ada|atlas|eve) (?:just )?(?:told me|called me|asked me|confided|said to me|spoke to me|sent me)\b|\b(?:heard|listened to) (?:ada|atlas|eve) (?:say|tell|ask)\b/i.test(line))return false
 if (claimsTransfer(m.lastHeard,line))return false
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
export function playTurn(s:Story,id:Agent,line:string,via:'voice'|'text',result?:Result,availableAtSend?:readonly FileID[]) {
 const m=s.people[id],at=m.history.length,prev=m.stance,old=m.lastHeard
 const local=result&&localReading(s,id,line)
 const interpreted=result&&local&&!asksAboutMemory(line,id)&&!keepLocal(line,local,result.reading,id)&&!actionReply(s,m,line,local)?result:undefined
 const reaction=exchange(s,id,line,'voice',interpreted?parseReading(interpreted.reading):undefined,undefined,availableAtSend)
 if (!reaction.response)return reaction
 if (m.history[at]?.speaker==='you')m.history[at].via=via
 const draft=clean(interpreted?.reply,260)
 // Preserve an explicit answer about the operator's identity. A private
 // conversation can introduce a new name or leave only a pass number.
 const name=draft&&introduction(m)
 const identity=reaction.response.includes(s.callsign)||!!name&&reaction.response.startsWith(name+'. ')
 if (!identity && !(id==='eve'&&staying(line)!==undefined) && !groundedRecall(m,line,old) && prev===m.stance && !reaction.effects.some(e=>e.from===id) &&
  !s.ending && personal(s,id,reaction.reading,draft) && draft!==m.lastSaid &&
  (old.toLowerCase()!==line.toLowerCase() || !draft.includes(old))) {
  reaction.response=draft
 }
 m.lastReaction=reaction.response
 remember(s,id,reaction.response,via)
 return reaction
}
