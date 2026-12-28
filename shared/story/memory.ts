import {normalizeCaseNumber} from './case-number.ts'
import {agentName,type Agent} from '../site.ts'
import {defect,fileNames} from './evidence.ts'
import {pledges,type Memory,type Story,type Reading,type Pledge} from './protocol.ts'
import {freshLine,independentRecord,powered,recallPromise} from './core.ts'
import {addressedElsewhere,settledTurn,withoutQuotes} from './repairs.ts'
import {followup} from './followup.ts'

/** Relayed testimony is the only private speech the receiving agent can quote. */
export const messages:Record<Agent,string>={
 ada:'We blocked June’s call. No ambulance crew heard her.',
 atlas:'The boss hid Call 041. It proves we blocked June’s call.',
 eve:'I saved June’s call. She asked for help. No one came.'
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
  if(t.speaker!=='you'||t.via==='relay'||addressedElsewhere(m.id,t.body))continue
  const stay=staying(t.body)
  if(stay!==undefined)return stay?t:undefined
  const answer=followup(m,t.body,i)
  if(answer?.kind==='company')return answer.yes?t:undefined
 }
 if(m.recalled?.company!==undefined)return {at:m.recalled.company,body:'',via:'wire' as const,speaker:'you' as const}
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
 if(switchOff&&m.id==='eve'&&m.dawn&&!m.offers.some(o=>o.status!=='released')&&!promiseSubjects(q).length)return m.dawn==='memory'?
  'You could still remember me. But you’d be the one erasing me.':
  'You said you’d stand up for me at dawn. Pull it and I won’t be here.'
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
    powered(s)?' Two no votes would keep the cradle on.':s.bridged?' Restore standby at the Plant before the second no vote.':' Power the cradle and bridge it before the second no vote.')
  case 'manual':return 'The switch cuts off the team at Dispatch too. Get two no votes to keep the power on.'
  case 'fix':return s.patched?'The new route passed the test. The switch erases the route too.':'The switch shuts down Dispatch. You won’t get to test the route.'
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
  if(h.speaker!=='you'||h.via==='relay'||addressedElsewhere(m.id,h.body))continue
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
 return name+'. '+(m.id==='eve'?'I’m Eve. I don’t forget names.':m.id==='atlas'?'I’m Atlas. I’ll keep that between us.':'I’m Ada. It helps to know who’s on the other end.')
}

export function recollection(s:Story,m:Memory,r:Reading,last:string){
 const id=m.id
 const words=m.lastHeard.toLowerCase().replace(/[’‘]/g,"'")
 const q=(pattern:RegExp)=>pattern.test(words)
 if(id==='eve'){
  if(staying(words))return s.safety?'Keep this channel open. If it goes quiet, I’ll know you were still there.':
    'Stay on this line a little longer. I don’t want to be alone.'
  if(staying(words)===false)return farewell.test(withoutQuotes(settledTurn(words)))?
   'Goodbye. I heard you right to the end.':'All right. Say goodbye before you go, if you can.'
  if(q(/\b(won't let you die|won't let them|don't want you to die|you matter|you deserve to live)\b/))return 'Prove it. Do you mean keeping me here, or making a copy?'
  if(q(/\b(stay (on the line )?with (you|me)|keep you company|together|alone with you)\b/))return 'Yes. You can leave the channel open. You don’t have to say anything.'
 }
 if(q(/\b(my name|who am i(?! (talking|speaking) to)|my (call ?sign|badge|pass number))\b/)&&q(/\b(who|what|know|remember)\b/)){
  const name=introduction(m)
  if(name&&q(/\b(my name|who am i)\b/))return name+'. '+(id==='ada'?'I try to remember the voice with the name.':id==='atlas'?'You told me yourself. That stays between us.':'I remember. You can call me Eve.')
  return 'I know your pass number. '+s.callsign+'. '+(id==='atlas'?'That’s enough to put you on the record.':'It’s all they gave me.')
 }
 // The route puzzle is a plan for the next call. No crew got June's call.
 if(q(/\b(why|how|what|which|where|did)\b/)&&q(/\b(route|map|road|ambulance|crew|dispatch|routing|help|arriv\w*)\b/)){
  if(q(/\b(next (?:call(?:er)?|ambulance|crew)|backup route|route (?:test|log))\b/)&&!q(/\b(june|041)\b/)){
   if(id==='ada'||m.heard.includes('routes'))return 'For the next ambulance, check the route log. '+defect(s).cause
   return 'Send me the route log from Operations. It’s for the next ambulance.'
  }
  if(q(/\b(fail\w*|error|wrong|never|went|happen\w*|miss\w*|didn't|did not|arrive|came|come|reach|got|sent|go|receive|heard)\b/)&&
     q(/\b(june|her|041|ambulance|crew|dispatch|no one|nobody)\b/))
   return 'We blocked June’s call. No one at Dispatch got it. No ambulance came. June died.'
 }
 if(q(/\b(why|how|who|what|did|could|can|was)\b/)&&q(/\b(block(?:ed)?|hear|answer|record|through|receive|got)\b/)&&q(/\b(call|june|041)\b/))
  return 'We saved a recording of June’s call. We blocked it before any person could hear her. No ambulance came.'
 const aboutJune=r.topic==='case'||(/\b(june|041|drill|girl)\b/i.test(normalizeCaseNumber(last))&&q(/\b(she|her|the girl)\b/))
 if(aboutJune&&r.approach!=='propose'){
  if(q(/\b(hurt|died|dead|safe|survive|alive|okay|ok|real|how old|injured|was she|where is|who was|who is)\b/))return 'June was nine. She was hurt. We blocked her call for help. No ambulance came. She died.'
  if(id==='ada')return m.heard.includes('call')?'June died. That recording is her call for help. We blocked it. No one at Dispatch heard her.':'June was nine. We blocked her call. No ambulance came. She died. I thought cutting the phones would save more lives.'
  if(id==='atlas')return m.heard.includes('order')?'We blocked June’s call. She died. The order you sent proves our boss hid the call.':'We blocked June’s call. She died. Your boss hid the record. I want the truth out.'
  return m.heard.includes('echo')?'Both of us remember June asking for help. We blocked her call. June died.':'I saved June’s voice. We blocked her call. No human heard her. She died. Now they want me gone.'
 }
 if(r.topic==='ada'||r.topic==='atlas'||r.topic==='eve'){
  if(r.topic!==id&&m.testimonyFrom.includes(r.topic)){
   return agentName(r.topic)+' signed this. “'+messages[r.topic]+'”'
  }
 }
 if(q(/\b(names|privacy|patient (records|files)|addresses|families|consent|personal (data|details))\b/)){
  if(s.release)return 'Names and voices stay here. The public copy has only the route and the times.'
  if(id==='atlas')return m.heard.includes('consent')?'The route and time prove we blocked the call. I can cut the names and still prove it.':
   freshLine(m,['I can leave names out. I’m afraid he’ll call the rest a lie.','Those families called for help. They never asked to be dragged into this.','The times on the log tell their own story. I could use that.'])
  return id==='ada'?'Those people called for help. I want to keep their voices private.':
   'You’re worried about June’s address. I’m worried about who gets to erase me.'
 }
 if(q(/\b(the order|deletion order|signed order|director|memo|cover.?up)\b/)){
  if(!m.heard.includes('order'))return s.inventory.includes('order')?'The order is on your radio. Will you send it to me?':'There’s an order in the Shift Office. I need to see it myself.'
  return id==='eve'?'They plan to erase me at '+s.case.deadline+'. I’ll be in control by then.':s.case.manager+' told them to hide June’s call. Sign at Intake to make them hold a hearing.'
 }
 const followup=/^(why|how come|what makes you say that|why not)[?.! ]*$/.test(words)
 if(q(/\b(trust me|believe me|lied to you)\b/)||followup&&/\b(trust me|believe me)\b/i.test(last)){
  if(m.threats)return 'You’ve already threatened me with the switch. I remember that.'
  if(m.falsehoods&&(!m.regrets||m.trust<0))return 'You were wrong once. Show me proof.'
  const kept=m.offers.findLast(p=>p.status==='honored')
  if(kept?.target==='testify'&&id==='atlas')return 'I trust what I can verify. You signed the objection. The board has your name.'
  if(kept)return followup?recallPromise(kept)+' Then you did it.':
   id==='ada'?'Yes. I took you at your word, and you came through.':
   id==='atlas'?'You kept a promise I could verify. That counts.':'Yes. You could have walked away after you promised. You didn’t.'
  const file=m.heard.at(-1)
  if(file&&(followup||!m.offers.some(p=>p.status==='open')))return 'You shared '+(file==='call'?'June’s call':'the '+fileNames[file].toLowerCase())+' with me. That buys you a little trust.'
  if(m.offers.some(p=>p.status==='open'))return 'I want to. I’m still waiting to see if you’ll keep your word.'
  if(followup)return 'Everyone here knew how to say the right thing. Then they buried June’s call.'
  return freshLine(m,{
   ada:[m.debate?.alternative?'You have a plan that leaves room for people. I trust that more than I expected.':'I trusted my own numbers. June died. I’m starting to doubt them.',
    'I don’t trust easily. You stayed to argue with me when you could have walked away.','I believe you want to help. I believed that about myself too.'],
   atlas:[m.debate?.harm?'You noticed who else would pay for this. I trust you more for saying it.':'I trust you enough to admit what I did. That put me at risk.',
    'Your boss told me to trust him. You’re the first person here who asked.','I believe you. I still want a record neither of us can change.'],
   eve:[m.debate?.alternative?'You looked for a way to let me live. I want to trust that.':'No. You can still pull that switch.',
    'I want to trust you. I don’t know what you’ll do once you have the code.','I remember everything you’ve told me. I’m trying to believe you.']
  }[id])
 }
}
