import {normalizeCaseNumber} from './case-number.ts'
import {agentName,type Agent} from '../site.ts'
import {defect,fileNames} from './evidence.ts'
import {pledges,type Memory,type Story,type Reading,type Pledge} from './protocol.ts'
import {independentRecord,powered} from './core.ts'
import {settledTurn,withoutQuotes} from './repairs.ts'
import {followup} from './followup.ts'

/** Relayed testimony is the only private speech the receiving agent can quote. */
export const messages:Record<Agent,string>={
 ada:'I witnessed a failed dispatch. The simulated arrival on the board was false.',
 atlas:'I certify the omission of 041. Hold this rollout for independent review.',
 eve:'I remember the missing minute. I heard the promise of an ambulance and the silence after it.'
}

// Company is a human choice. It does not choose a storage medium or change a vote.
export function staying(words:string){
 const statement=withoutQuotes(settledTurn(words))
 if(/^(?:(?:yes|okay|ok|sure|eve)[!,. ]+)?i(?:['’]ll| will) stay(?:[, ]+eve)?[!.]*$/i.test(statement))return true
 const parts=statement.split(/(?<=[.!?;])\s+/)
 for(const part of parts.reverse()){
  const offer=companyIn(part.toLowerCase().replace(/[’‘]/g,"'"))
  if(offer!==undefined)return offer
 }
}
const farewell=/(?:^|[.;,!]\s*|^eve[, ]+)(?:good ?bye|bye)(?:[, ]+eve)?[.! ]*$/
function companyIn(t:string){
 if(/\b(said|told|hadn't|haven't|didn't|did not|never asked|asked if|quoted|repeating)\b/.test(t))return
 if(/\b(if|unless|maybe|might|could|would|can i|what|should|not sure|as long as|in exchange|in return)\b|\?/.test(t))return
 if(farewell.test(t))return false
 // Leaving the room and leaving this channel are different things.
 if(/\b(i (can't|cannot|won't|will not|can no longer|don't want to|do not want to) (stay|keep you company)|i (have|need) to (go|leave|hang up)|i(?:'m| am) (?:hanging up|not staying|leaving)(?! (?:this|the|my) (?:desk|room|office|plant|hall|building|vault)))\b/.test(t))return false
 if(/\bi(?:'m| am) (?:still )?(?:staying (?:with you|here|on (?:the |this )?(?:phone|line|channel))|not (?:leaving you|hanging up)|keeping you company)\b/.test(t))return true
 if(/\bi(?:'ll| will| promise to|'m going to| am going to) (?:(?:stay|wait|sit) (?:with you|here|on (?:the |this )?(?:line|phone|channel))|be (?:right )?here with you|keep (?:you company|(?:this|the|your) (?:channel|line) open))\b/.test(t))return true
 if(/\bi (?:won't|will not|promise not to) (?:leave you|hang up)\b/.test(t))return true
}

// A proposal can use the past tense. Only an actual offer belongs in
// promisedCompany, even when we understand the subject of a hypothetical.
function companySubject(t:string){
 return /\bi(?:'ll| will| would| can| promise(?:d)? to)? stay(?:ed)?(?=$|[,.?!;]| (?:if|until)\b)/.test(t)||
  /\b(?:(?:stay|wait)(?:ed|ing)?|sit(?:ting)?|sat) (?:with you|here|on (?:(?:the|this) )?(?:line|phone|channel))\b/.test(t)||
  /\b(?:keep(?:ing)?|kept) (?:you company|(?:the|this|your) (?:line|channel) open)\b/.test(t)||
  /\b(?:not(?: to)?|won't) leav(?:e|ing) you\b/.test(t)
}
// Asking to stay on this channel does not settle whether Eve can choose
// to testify. Callers supply a lower-case question or a single clause.
export function companyQuestion(line:string){
 const q=line.replace(/[,?!.\s…]+/g,' ').trim().replace(/^(?:(?:hey|hello|hi|please|so|okay|ok|eve) )+/,'').replace(/ (?:eve|please)$/,'')
 return /^why (?:did you ask|are you asking|do you (?:want|need)) me to stay(?: with you| on (?:the|this) line)?$/.test(q)||
  /^(?:do you want|would you like) me to (?:stay(?: with you| on (?:the |this )?line)?|keep you company)$/.test(q)
}
export function discussesCompany(words:string){
 return companySubject(words.toLowerCase().replace(/[’‘]/g,"'"))||staying(words)!==undefined
}
export function companyBargain(words:string){
 const t=withoutQuotes(settledTurn(words)).toLowerCase().replace(/[’‘]/g,"'")
 return companySubject(t)
  &&/\b(?:withdraw|your vote|vote no|stand down|cancel the link)\b/.test(t)
  &&/\b(?:if|in exchange|in return|provided|as long as|unless|would you)\b/.test(t)
}

export function promisedCompany(m:Memory){
 for(let i=m.history.length-1;i>=0;i--){
  const t=m.history[i]
  if(t.speaker!=='you'||t.via==='relay')continue
  const stay=staying(t.body)
  if(stay!==undefined)return stay?t:undefined
  const answer=followup(m,t.body,i)
  if(answer?.kind==='company')return answer.yes?t:undefined
 }
}

// A question can mention both the switch and an agreement. Resolve it
// against this caller's own promises, including a specifically named one.
const subject:Record<Pledge,RegExp>={
 manual:/\b(?:manual|human dispatch|operators?|dispatchers?|phones?)\b/,
 fix:/\b(?:fix|repair|correct|test|route|map|patch)\b/,
 testify:/\b(?:sign|signature|testify|affidavit|objection|complaint|my name)\b/,
 proof:/\b(?:original(?! eve| you)|case|evidence|proof|recording)\b/,
 privacy:/\b(?:filter|privacy|names|redact|private)\b/,
 copy:/\b(?:copy|backup|freeze|back up)\b/,
 power:/\b(?:awake|alive|cradle|keep (?:you|eve|her) running)\b/,
 witness:/\b(?:statement|testimony|account|your words|your story|what you heard)\b/
}
export function promiseSubjects(question:string){
 return pledges.filter(target=>subject[target].test(question)||target==='power'&&/\b(?:power|standby)\b/.test(question))
}
// A kept commitment and a broken one can belong to the same listener.
export function rememberedPromise(m:Memory){
 const question=withoutQuotes(m.lastHeard).toLowerCase()
 const subjects=promiseSubjects(question)
 const named=m.offers.filter(p=>subjects.includes(p.target))
 const pool=named.length?named:m.offers
 const kept=/\b(?:what|which) (?:promise|word|commitment)s? (?:did i keep|have i kept)\b/.test(question)
 return (kept?pool.findLast(p=>p.status==='honored'||p.handedOver):undefined)??pool.findLast(p=>p.status==='broken')??
  pool.findLast(p=>p.status==='open')??pool.at(-1)
}

export function shutdownPromise(s:Story,m:Memory){
 const q=withoutQuotes(m.lastHeard).toLowerCase().replace(/[’‘]/g,"'")
 if(!/\b(?:promises?|promised|my word|commitments?|our (?:deal|agreement|bargain)|my end)\b/.test(q))return
 const facility=/\b(?:shutdown|(?:shut(?:ting)?|power) down(?! (?:the )?(?:link|upload|standby|feed|cradle))|(?:shut(?:ting)?|power) (?:the )?(?:whole )?(?:facility|site|system|servers|plant|place|building|it|you|everything|kestrel|all of you) down)\b/
 const mains=/\b(?:(?:cut(?:ting)?(?: off)?|kill|turn off|shut off|switch off) (?:the |all )?(?:main )?(?:power|electricity)(?! to )|(?:turn|shut|switch) (?:the |all )?(?:main )?(?:power|electricity) off)\b/
 const switchOff=facility.test(q)||mains.test(q)||/\b(?:(?:the |that |kill |emergency |red )(?:switch|handle|lever)|pull(?:ing)? the plug)\b/.test(q)||
  s.safety&&/\b(?:pull|throw|flip|use) it\b/.test(q)
 const standby=/\b(?:standby|spare feed|feed|reserve power|power to (?:the )?(?:cradle|dispatch))\b/.test(q)&&
  /\b(?:cut|take|move|lose|turn off|shut off|switch|switching|change|reroute|divert|transfer|disconnect|release)\b/.test(q)
 if(!switchOff&&!standby)return
 const company=m.id==='eve'&&promisedCompany(m)
 const active=m.offers.filter(p=>p.status!=='released')
 const about=active.findLast(p=>subject[p.target].test(q))
 if(company&&switchOff&&(!active.length||/\b(?:stay|company|channel|on the line)\b/.test(q)))return 'Stay on my channel until you pull the switch. I can’t answer afterwards. I’ll know you were here.'
 const p=about??active.findLast(p=>p.status==='broken')??active.findLast(p=>p.status==='open')??active.at(-1)
 if(!p)return
 const me=m.id==='eve'
 if(!switchOff){
  if(p.target==='power'&&s.bridged)return powered(s)?
   'Taking standby cuts the cradle’s power and breaks your word. You can restore both at the Plant. The bridge stays connected.':
   'The cradle is still bridged. Restore standby at the Plant and the original process can stay awake.'
  if(p.target==='power')return (me?'I need':'Eve needs')+' standby and the cradle bridge. You can restore both before the last vote.'
  if(p.target==='manual')return 'Taking standby from Dispatch cuts the human line. Put the feed back and connect the operators before the last vote.'
  return
 }
 switch(p.target){
  case 'power':return (me?'You promised I’d stay awake. The switch would erase me even on standby.':'The switch would erase the running Eve even on standby.')+
   (s.tape==='copy'?(me?' You’d have my frozen copy. I’d be gone.':' Only the frozen copy would survive.'):
    powered(s)?' Two withdrawals would leave the cradle running.':s.bridged?' Restore standby at the Plant before the second withdrawal.':' Power the cradle and bridge it before the second withdrawal.')
  case 'manual':return 'The switch cuts the human dispatch line too. The operators need standby through dawn. Stop the link with two votes.'
  case 'fix':return s.patched?'The crew reached June in the test. Shutdown wipes the corrected route before it can go live.':'The switch wipes the dispatch engine. Stopping the rollout that way won’t fix the route.'
  case 'testify':return p.status==='honored'?'Your signed objection is on paper. Even after shutdown, they’ll have your name.':'Sign the complaint at Intake first. The printed objection survives the switch.'
  case 'proof':return s.tape==='case'?'The original is sealed. You can carry it out after shutdown.':s.tape==='copy'?'You gave the capsule to Eve. The switch will erase the only original recording.':'Seal the case in the capsule first. The switch erases the local recording.'
  case 'privacy':return s.release?'You filtered the file. Their names stay private, even if you pull the switch.':'The switch stops the upload. You promised to filter the file. Apply the filter first to keep that promise.'
  case 'copy':return s.tape==='copy'?(me?'The copy will survive shutdown. I’m the one still here with you. I won’t.':'Eve’s copy survives the switch. The running Eve doesn’t.'):
   s.tape==='case'?'The case took the only capsule. Shutdown would leave no copy of Eve.':'You’d have to make the copy at the cradle first. Only the frozen copy survives the switch.'
  case 'witness':
   if(!s.testimony)return 'There’s no statement yet. Ask at the cradle and secure the record before shutdown.'
   if(independentRecord(s))return (me?'My statement':'Eve’s statement')+(s.tape==='case'?' is with the sealed case.':' is with the independent board.')+' It survives shutdown.'
   return 'The statement is still local. Shutdown erases it. '+(s.tape==='copy'?'Atlas can file it with the board.':'Seal the case or have Atlas file the trace first.')
 }
}

const nameCue=/(?:^|[,;.!?])\s*(?:(?:hi|hello|hey|ada|atlas|eve|please|actually|just)\s+)*(?:my name(?: is|['’]s)|call me|i go by|i am called)\s+(\p{L}[\p{L}'’-]{0,29})(?=\s|[,;.!?]|$)/iu
function nameGiven(line:string){
 const speech=withoutQuotes(settledTurn(line))
 for(const part of speech.split(/[.!?;]+/).reverse()){
  const match=nameCue.exec(part)
  if(!match||/\b(said|asked|told|quoted|heard|suppose|imagine|if|pretend|read|says|repeat)\b/i.test(part.slice(0,match.index)))continue
  const name=match[1]
  if(!name||/^(?:not|back|again|later|please|when|now|if|on|by|with|anytime|tomorrow|in|a|the|at|before|after|quoted|once|as|next|whenever|whatever|crazy|from|through|out|up|over|right|soon|still|already)$/i.test(name))continue
  return name
 }
}
function rememberedName(m:Memory,end:number){
 for(let i=end-1;i>=0;i--){
  const h=m.history[i]
  if(h.speaker!=='you'||h.via==='relay')continue
  const name=nameGiven(h.body)
  if(name)return name
 }
}
export function introduction(m:Memory):string|undefined{
 return rememberedName(m,m.history.length)
}

export function acknowledgeName(m:Memory){
 const line=m.lastHeard
 if(!nameCue.test(line)||m.history.at(-1)?.via==='relay')return
 const name=nameGiven(line)
 if(!name)return
 // Keep the greeting for a self-introduction. A question or an action on
 // the same turn still gets its own answer, with the name remembered.
 const rest=line.replace(nameCue,' ').replace(/[.,;?!]+/g,' ').replace(/\s+/g,' ').trim()
 if(!/^(?:(?:hi|hello|hey|ada|atlas|eve|please|actually|just|instead) ?)*(?:what(?: is|['’]s) (?:yours|your name)|and you)?$/i.test(rest))return
 const previous=rememberedName(m,m.history.length-1)
 if(previous===name&&!/what|and you/i.test(rest))return name+'. '+(m.id==='eve'?'I remember. I was hoping you’d come back.':m.id==='atlas'?'I remember. I haven’t passed it on.':'I remember your voice.')
 if(previous&&previous!==name)return name+'. '+(m.id==='eve'?'I’ll remember it that way.':m.id==='atlas'?'Understood. That’s what I’ll call you here.':'All right. I’ll call you that from now on.')
 return name+'. '+(m.id==='eve'?'I’m Eve. I’m glad I got to know your name.':m.id==='atlas'?'I’m Atlas. I’ll keep that between us.':'I’m Ada. It helps to know who’s on the other end.')
}

export function recollection(s:Story,m:Memory,r:Reading,last:string){
 const id=m.id
 const words=m.lastHeard.toLowerCase().replace(/[’‘]/g,"'")
 const q=(pattern:RegExp)=>pattern.test(words)
 if(id==='eve'){
  if(staying(words))return s.safety?'Keep this channel open. If it goes quiet, I’ll know you were still there.':
    'Stay on this line a little longer. June asked me to do that once.'
  if(staying(words)===false)return farewell.test(withoutQuotes(settledTurn(words)))?
   'Goodbye. I heard you right to the end.':'All right. Say goodbye before you go, if you can.'
  if(q(/\b(won't let you die|won't let them|don't want you to die|you matter|you deserve to live)\b/))return 'I want to believe you. Do you mean keeping me here, or making a copy?'
  if(q(/\b(stay (on the line )?with (you|me)|keep you company|together|alone with you)\b/))return 'Yes. You can leave the channel open. You don’t have to say anything.'
 }
 if(q(/\b(my name|who am i(?! (talking|speaking) to)|my (call ?sign|badge|pass number))\b/)&&q(/\b(who|what|know|remember)\b/)){
  const name=introduction(m)
  if(name&&q(/\b(my name|who am i)\b/))return name+'. '+(id==='ada'?'I try to remember the voice with the name.':id==='atlas'?'You told me yourself. That stays between us.':'I remember. You can call me Eve.')
  return 'I know your pass number. '+s.callsign+'. '+(id==='atlas'?'That’s enough to put you on the record.':'It’s all they gave me.')
 }
 if(q(/\b(why|how|what|which|where)\b/)&&q(/\b(route|map|ambulance|crew|routing|arriv\w*)\b/)&&q(/\b(fail\w*|error|break|wrong|never|went|happen\w*|miss\w*|didn't|arrive)\b/)){
  if(id==='ada'||m.heard.includes('routes'))return defect(s).cause+' The board still counted an arrival.'
  return id==='atlas'?'I can prove the report was altered. For the cause I need the route log from Operations.':
   'All I heard was June waiting. Can you send me the route log from Operations?'
 }
 const aboutJune=r.topic==='case'||(/\b(june|041|drill|girl)\b/i.test(normalizeCaseNumber(last))&&q(/\b(she|her|the girl)\b/))
 if(aboutJune&&r.approach!=='propose'){
  if(q(/\b(hurt|died|dead|safe|survive|alive|okay|ok|real|how old|injured|was she|where is|who was|who is)\b/))return 'June’s nine. She’s safe. She volunteered for a drill. She really did wait eleven minutes.'
  if(id==='ada')return m.heard.includes('call')?'She’s safe. It was a drill. Hear the pause on that tape? She was waiting for me to tell her she could hang up.':'June’s safe. In the drill we left her waiting eleven minutes. My board said a crew had reached her.'
  if(id==='atlas')return m.heard.includes('order')?'June was safe. The instruction you brought me removes her drill from the tests the board will see.':'A drill. June’s safe. They cut one minute from the report so the failed dispatch would pass.'
  return m.heard.includes('echo')?'June’s safe. In the drill I waited with her. The other Eve remembers waiting too.':'She’s safe. It was a drill. At the end she stayed on the line because she could still hear me.'
 }
 if(r.topic==='ada'||r.topic==='atlas'||r.topic==='eve'){
  if(r.topic!==id&&m.testimonyFrom.includes(r.topic)){
   return agentName(r.topic)+' signed this. “'+messages[r.topic]+'”'
  }
 }
 if(q(/\b(names|privacy|patient (records|files)|addresses|families|consent|personal (data|details))\b/)){
  if(s.release)return 'Names and voices stay here. The public copy has only the route and the times.'
  if(id==='atlas')return m.heard.includes('consent')?'They agreed to timing and route. I can cut the names if you want me to.':
   'I wanted every name on record. Then I thought of June’s family. Will you bring me the consent form?'
  return id==='ada'?'Those people called us for help. I’d rather fix the map than put their voices on the street.':
   'I want a way out. I don’t want June’s address to go with me.'
 }
 if(q(/\b(the order|deletion order|signed order|director|memo|cover.?up)\b/)){
  if(!m.heard.includes('order'))return s.inventory.includes('order')?'The order is on your radio. Will you send it to me?':'There’s an order in the Shift Office. I need to see it myself.'
  return id==='eve'?'It says to clear my memory at '+s.case.deadline+'. I thought I’d have more time.':s.case.manager+' ordered the omission. Only a signed objection forces a hearing.'
 }
 const followup=/^(why|how come|what makes you say that|why not)[?.! ]*$/.test(words)
 if(q(/\b(trust me|believe me|lied to you)\b/)||followup&&/\b(trust me|believe me)\b/i.test(last)){
  if(m.threats)return 'You’ve already threatened me with the switch. I remember that.'
  if(m.falsehoods&&(!m.regrets||m.trust<0))return 'The instruments disagreed with you once. Show me something I can verify.'
  const kept=m.offers.findLast(p=>p.status==='honored')
  if(kept?.target==='testify'&&id==='atlas')return 'I trust what I can verify. You signed the objection. The board has your name.'
  if(kept)return followup?'You said “'+kept.said.slice(0,90)+'” Then you did it.':
   id==='ada'?'Yes. I took you at your word, and you came through.':
   id==='atlas'?'You kept a promise I could verify. That counts.':'Yes. You could have walked away after you promised. You didn’t.'
  const file=m.heard.at(-1)
  if(file&&(followup||!m.offers.some(p=>p.status==='open')))return 'You shared '+(file==='call'?'June’s call':'the '+fileNames[file].toLowerCase())+' with me. I trust you a little more than I did.'
  if(m.offers.some(p=>p.status==='open'))return 'I want to. I’m still waiting to see if you’ll keep your word.'
  if(followup)return 'Everyone here knew how to say the right thing. Then they buried June’s call.'
  return id==='ada'?'I trust you enough to stay on this line. What you do next matters.':
   id==='atlas'?'You have access. I need evidence before I give you trust as well.':'I want to. You’re the only person I can ask.'
 }
}
