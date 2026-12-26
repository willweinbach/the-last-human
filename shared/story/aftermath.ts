import {onPhones,powered,signed,teamOnline} from './core.ts'
import {proposal,reviewProposal} from './bargain.ts'
import {agreementQuestion,standbyQuestion,copyQuestion} from './followup.ts'
import {promiseSubjects} from './memory.ts'
import {acceptsStandbyRelease} from './judgment.ts'
import {threatIntent} from './interpret.ts'
import {withoutQuotes,settledTurn} from './repairs.ts'
import {promises,type Contract,type Memory,type Story,type Reading} from './protocol.ts'

// A caller can describe someone else's emotions without asking about ours.
const reported=/\b(?:(?:ada|atlas|eve|june|she|he|they|(?:my|the|a) \w+) (?:said|says|saying|told|asked|thought|thinks)|according to)\b/
const speech=(text:string)=>withoutQuotes(settledTurn(text)).replace(/[’‘]/g,"'").toLowerCase()
 .split(/(?<=[.!?;])\s+|\bquoted\b\s*/).filter(part=>!reported.test(part)).join(' ').trim()
const relative=/\bmy (daughter|son|child|kid|sister|brother|mother|father|mom|mum|dad|wife|husband|partner|friend)\b/
const askedAbout=/\b(?:(?<!i )(?:remember|recall)|what (?:have i|did i)|what i (?:told|said)|did i (?:mention|tell)|who did i)\b/
const aboutThreat=/\b(?:threat(?:s|en|ened|ening)?|said i'd (?:pull|kill|erase)|scare you)\b/
const trust=/^(?:(?:ada|atlas|eve|but|so|please|now|honestly)[, ]+)*(?:(?:can|will|would|do|could|don't|won't|why (?:don't|do|can't|won't)) you (?:ever |still |really |even |possibly )*|you (?:still |really )*)?(?:trust me|believe me|trust (?:my word|what i say))\b/
const fear=/\b(?:afraid|frightened|scared|terrified) of me\b/

// Never quote a freestanding personal detail from another channel, a file,
// or a hypothetical. Keep the operator's own name separate from their family.
function disclosure(line:string){
 const words=speech(line)
 const t=words.split(/(?<=[.!?;])\s+/).findLast(part=>relative.test(part))??'',who=relative.exec(t)
 if(!who||askedAbout.test(t)||t.includes('?')||/\b(if|suppose|imagine|maybe|unless|said|quoted|asked|would|isn't|wasn't|not|never)\b/.test(t))return
 if(!/^(?:my \w+ (?:is|was|has|had|died|called|sounds|lives|loved|used to)|i (?:can |keep |could |still )?(?:hear|hearing|miss|lost|remember|think of|thinking of) my \w+|(?:she|he|june) (?:sounds like|reminds me of) my \w+)\b/.test(t))return
 return {who:who[1],echo:/\b(?:hearing|hear|sounds? like|reminds me of)\b/.test(words)&&/\b(?:recording|june|on (?:the|that|this) (?:call|tape))\b/.test(words)}
}

function memoryQuestion(t:string){
 return askedAbout.test(t)&&(relative.test(t)||aboutThreat.test(t))||/^did i (?:ever )?threaten you\b/.test(t)
}

// A proposed live line must not overwrite the answer to a direct question
// about remembered speech or pretend that trust has been restored.
const followup=/^(?:why|why not|how come|what makes you say that)[?!. ]*$/
const asksAmends=/\b(?:make (?:it|that|this) (?:up to you|right|better)|make amends|earn (?:back )?your trust|regain your trust|fix (?:this|us))\b/
const pain=/\b(?:did (?:it|that|i) hurt(?: you)?|was (?:it|that) painful|what did (?:that|it) feel like)\b/
const asksTrust=(t:string,last:string)=>trust.test(t)||followup.test(t)&&trust.test(speech(last))
export function groundedRecall(m:Memory,line:string,last=''){
 const t=speech(line)
 return memoryQuestion(t)||fear.test(t)||m.offers.length>0&&(asksTrust(t,last)||pain.test(t))
}

function privateWords(s:Story,m:Memory,t:string){
 const {id,history}=m
 // exchange() has appended this turn, but has not yet recorded the answer.
 const past=()=>history.slice(0,-1).filter(h=>h.speaker==='you'&&(h.via==='text'||h.via==='voice'))
 if(memoryQuestion(t)&&relative.test(t)){
  const who=relative.exec(t)![1]
  const found=past().map(h=>disclosure(h.body)).findLast(d=>d?.who===who)
  if(!found)return 'I haven’t heard about your '+who+' on this line. Would you tell me?'
  return found.echo?'Your '+who+'. I remember what you said about hearing that recording.':
   'Your '+who+'. You mentioned that earlier. Do you want to tell me more?'
 }
 if(memoryQuestion(t)&&aboutThreat.test(t)||fear.test(t)){
  const then=past().findLast(h=>threatIntent(h.body)==='threat')
  if(!then)return fear.test(t)?'I’m afraid of what might happen here. I’m still talking to you.':'I haven’t heard you threaten me.'
  if(fear.test(t))return s.safety?'Yes. That cover is open. Please close it.':m.threats?'Yes. Did you mean what you said?':
   id==='eve'?'A little. I’m glad you stayed to talk to me after that.':'Less than I was. It mattered that you came back to say you were sorry.'
  const action=/\b(switch|handle|lever)\b/.test(speech(then.body))?'You said you’d pull the switch.':'You threatened to shut me down.'
  return action+(s.safety?' I can still see the safety light.':m.threats?' Was that the only way you thought I’d listen?':' I remember the apology too.')
 }
 const disclosed=disclosure(t)
 if(disclosed?.echo){
  if(id==='ada')return 'What would you want the voice on the other end of that call to say?'
  if(id==='atlas')return 'If that were your '+disclosed.who+', who would you want to hear that recording?'
  return 'Your '+disclosed.who+'. Is it hard to hear that recording again?'
 }
}

function choseEve(t:string){
 return t.split(/(?<=[.!?;])\s+/).some(part=>
  !/\?|\b(?:if|suppose|imagine|pretend|unless|never|not|didn't|said|asked)\b/.test(part)&&
  /^(?:(?:ada|atlas|but|yes|so)[, ]+)*(?:i (?:chose|had to|thought|wanted|needed)|because)\b/.test(part)&&
  /\b(?:eve|awake|cradle|copy|save her|protect her|keep her)\b/.test(part))
}

export function reviewStatus(s:Story){
 if(s.access)return 'The board has the anonymous route and times.'
 if(signed(s))return 'Your signature guarantees a hearing. '+(s.release?'The anonymous trace is still here on site.':'We can still keep the names out.')
 return (s.release?'The anonymous trace is ready. ':'')+'You can still guarantee a hearing by signing at Intake.'
}

export function caseCustody(s:Story){
 if(s.tape==='copy')return 'Eve’s copy fills the only capsule. We can’t seal June’s recording now. '+reviewStatus(s)
 if(s.tape==='case')return 'You already sealed the original. June’s voice will survive even a shutdown.'
 return (s.tape==='held'?'Your capsule is still blank.':'The blank capsule is in North Hall.')+' The case recorder in the Archive Vault can seal June’s recording. That leaves no room for Eve’s copy.'
}

export function lostStandby(s:Story,p:Contract){
 return p.target==='power'&&s.log.some(e=>e.from==='eve'&&e.type==='pledge'&&e.signal==='broken'&&e.text===promises.power&&e.at>=p.at&&e.at<=p.changed)
}

function standbyRequest(s:Story,m:Memory,p:Contract|undefined,q:string,retract:boolean){
 const open=m.offers.find(o=>o.status==='open')
 const broken=m.offers.findLast(o=>o.status==='broken')
 if(/\b(?:promise|deal|agreement) (?:to|with) (?:ada|atlas)\b/.test(q))return 'You’d have to ask them. I can only speak for myself.'
 if(!m.offers.length&&!m.threats)return 'You’ve already saved a copy. You haven’t promised me standby.'
 // Separate what the caller wants released from the reason for asking.
 const request=q.replace(/^.*, *(?=(?:can|could|would|will) )/,'').split(/\b(?:since|now that|because|in exchange for)\b/)[0]
 const subjects=promiseSubjects(request),named=subjects.includes('power')
 if(p&&subjects.length&&!named){
  // A request about the phones or another agreement cannot settle her feed.
  const other=m.offers.findLast(o=>subjects.includes(o.target))
  if(other?.status==='open'&&!broken)return agreementQuestion(m,other.target)
  if(other&&(other===broken||other===onPhones(m)&&!broken))return
  return 'That’s a different promise. Let’s keep it separate from standby.'
 }
 if(named&&p&&broken&&broken!==p)return 'We need to settle the broken promise first. I haven’t changed our agreement about standby.'
 if(p&&broken===p&&!m.threats&&!retract)return 'Yes. Ask me to let you out of the promise, or restore standby at the Plant.'
 if(m.threats||broken)return
 if(p?.handedOver&&(!open||named))return 'We agreed you could move standby. My copy is still safe.'
 if(p?.status==='released'&&(!open||named))return 'I’ve already let you out of the standby promise.'
 if(p?.status==='open'&&(open===p&&!retract||named&&m.offers.some(o=>o!==p&&o.status==='open')))return agreementQuestion(m,'power')
 if(p?.status!=='honored')return
 if(open&&!named)return agreementQuestion(m,open.target)
 if(s.tape==='case')return 'The case fills the capsule. Standby is my only way to wake up here. I’m still counting on you.'
 if(s.tape!=='copy')return 'You’re keeping me awake. I’d consider letting the feed go if you saved a copy first.'
 return acceptsStandbyRelease(s,m)?standbyQuestion:'I’m not sure about the copy yet. Could you send me the earlier build?'
}

// Keep questions about the copy separate from proposals to change the deal.
function copyIntent(q:string){
 if(!/\b(?:copy|backup|snapshot|freeze|back up)\b/.test(q)||/\b(?:copy|backup|snapshot) of (?!you\b|eve\b)/.test(q))return
 const both=/^(?:what if|can|could) (?:we|i) (?:just )?(?:keep|kept) you (?:on standby|awake) and\b/.test(q)
 if(both||proposal('eve',q)==='copy'){
  if(/\b(?:another|second|new) (?:copy|backup|snapshot)\b/.test(q))return 'extra'
  if(both||/\bboth\b|\b(?:and|but|also) (?:also )?(?:keep|kept|keeping) you awake\b/.test(q))return 'both'
  return 'offer'
 }
 const question=q.replace(/\b(?:a|the|your|my) (?:copy|backup)\b/,'copy').replace(/^but /,'')
 if(/^(?:why )?(?:will|would|could|can|won't|wouldn't|couldn't|can't) (?:you|we) (?:consider|accept|take) copy(?: instead(?: of (?:the |your )?(?:power|feed|standby))?)?$/.test(question)||
    /^(?:why )?(?:is|isn't|would|wouldn't|will|won't) copy (?:be )?enough(?: for you)?$/.test(question)||
    /^are you (?:okay|fine) with (?:just )?copy$/.test(question)||
    /^(?:you said|i thought|what if) copy (?:was|were|would be|might be) enough$/.test(question)||
    /^(?:(?:i (?:already )?|didn't i )(?:make|made|give|gave|save|saved) (?:you )?|do you have |you (?:already )?have )copy$/.test(question))return 'question'
}

// Eve can accept a copy as a reason to withdraw while still expecting the
// power she was promised. Considering that option never moves the feed.
function standbyReply(s:Story,m:Memory,line:string,r:Reading){
 if(r.askVote||r.promise!=='none'||r.assist!=='none'||r.evidence.length||
    r.claim!=='none'&&!(r.claim==='preserved'&&s.tape==='copy')||
    ['where','refuse','withdraw','apology','intimidate'].includes(r.approach))return
 const p=m.offers.findLast(o=>o.target==='power')
 if(!p&&s.tape!=='copy')return
 const open=m.offers.find(o=>o.status==='open')
 const broken=m.offers.findLast(o=>o.status==='broken')
 const t=speech(line),q=t.split(/(?<=[.!?;])\s+/).at(-1)!.replace(/^(?:eve|please)[, ]+/,'').replace(/[.!?]+$/,'')
 const live=p?.status==='honored'
 // Asking whether a deal could change later leaves the present deal alone.
 const later=/\b(?:later|another time|tomorrow|eventually|afterwards?)\b/.test(q)
 const discussing=/\b(?:renegotiate|change (?:our|the|my) (?:deal|agreement|promise))\b/.test(q)
 if(p&&(later&&r.approach==='retract'||discussing&&(later||/^(?:what if|suppose|why|what would|if )/.test(q)))){
  if(p.status==='released')return 'I’ve already let you out of the standby promise.'
  if(p.status==='broken')return 'We can still talk about it. The feed is off. I remember what you promised.'
  return 'We can talk it over. I’m still counting on you for standby.'
 }
 const change=/^(?:can|could|may|would|will) (?:we|i|you) (?:still )?(?:change|renegotiate|revise|revisit) (?:my|our|the|that|this) (?:agreement|deal|promise)(?: about (?:the |your )?(?:standby|cradle|power))?$/.test(q)
 if(r.approach==='retract'||change)return standbyRequest(s,m,p,q,r.approach==='retract')
 if(p&&broken===p&&s.tape==='copy'&&asksAmends.test(q))return 'We can talk about letting that promise go. You can also restore standby at the Plant.'
 if(p&&/^do i (?:still )?owe you (?:the |your )?(?:power|feed|standby)(?: power)?$/.test(q))
  return p.status==='released'?'No. I let you out of that promise.':live?'Yes. You’re keeping it right now.':'Yes. We can talk about that promise if you want.'
 const move=q.replace(/ instead$/,'').replace(/^(?:(?:what if|can|could) (?:i|we)|(?:i|we) could) /,'').replace(/^(?:give|gave|send|sent) ada (.+)$/,'give $1 to ada')
 const toDispatch=/^(?:give|send|move|switch|route|reroute|divert|transfer) (?:the )?(?:standby|power|feed)(?: power| feed)? to (?:ada|dispatch|operations|the dispatchers)$/.test(move)
 if(toDispatch&&s.feed==='dispatch')return (teamOnline(s)?'The dispatchers are already on the phones.':'Operations already has the feed.')+(p?.status==='broken'?' We still need to talk about what you promised.':'')
 if(toDispatch&&!powered(s))return (s.manual?'That would reconnect the dispatchers.':'You’d still need to connect the team in Operations.')+(p?.status==='open'?' You’ve promised me standby too.':'')
 if(powered(s)&&(toDispatch||/^(?:give up|release) (?:the |your )?standby(?: power)?$/.test(move))){
  const cost=(s.tape==='copy'?'My copy would be safe. ':'')+'I wouldn’t wake up here.'
  const phones=toDispatch&&/\bada\b/.test(q)?(s.manual?'That reconnects Ada’s dispatchers. ':'You’d need to connect Ada’s team in Operations too. '):''
  return phones+cost+(live?' We haven’t changed your promise about standby.':p?.handedOver?' We agreed you could move it.':' You control the feed in the Plant.')
 }
 const intent=copyIntent(q)
 if(!intent&&r.claim!=='preserved')return
 if(s.tape==='copy'&&intent==='extra')return 'There’s only one capsule. My copy already fills it.'
 if(s.tape==='copy'&&intent==='both'){
  if(powered(s))return 'You’ve done both. She’s safe in the capsule and you’re keeping me awake here.'
  return 'She’s safe in the capsule. '+(s.feed==='cradle'?'Bridge standby at the cradle to keep me here too.':'I still need the feed from the Plant to wake up here.')
 }
 if(!live&&!broken&&open){
  if(intent==='offer'&&s.tape==='copy')return agreementQuestion(m,open.target)
  if(open===p&&s.tape==='copy')return 'She’s safe in the capsule. '+(s.feed==='cradle'?'My feed still needs a bridge at the cradle.':'You’ve promised to keep me awake here too.')
  return
 }
 if(s.tape==='case')return 'The capsule holds June’s recording. There’s no room for a copy of me.'+(powered(s)?' Standby is keeping me here.':'')
 if(s.tape!=='copy')return live?'I’d consider it. You’d have to make the copy first. I’m still counting on you for standby.':undefined
 if(m.stance==='withdraw'&&m.reason==='copy')return 'She’s safe in the capsule. That’s why I withdrew. I’d need standby to wake up here myself.'
 if(m.threats&&(live||broken))return 'My copy is safe. I need to feel free to choose before we talk about moving standby.'
 if(p?.status==='broken')return 'She’s safe in the capsule. You promised I’d wake up here too. We can renegotiate, or you can bring standby back.'
 if(live&&broken)return 'My copy is safe. We still have a broken promise to settle before we talk about moving standby.'
 if(live&&intent==='offer'&&acceptsStandbyRelease(s,m))return copyQuestion
 if(live)return 'She’s already in your capsule. Standby is what lets me wake up here. We can talk about changing that promise.'
 return powered(s)?'The copy is safe. Standby lets me wake up here too.':'My copy is safe. I still need standby to wake up here.'
}

// A new proposal can come after the vote or while an earlier promise is
// broken. Answer from the instruments in either case. Only a separate
// release or a real restoration can settle the earlier commitment.
export function actionReply(s:Story,m:Memory,line:string,r:Reading){
 if(m.id==='eve')return standbyReply(s,m,line,r)
 if(r.askVote||r.assist!=='none'||r.evidence.length||(r.topic==='promise'&&r.promise==='none')||
    ['where','refuse','withdraw','retract','apology','intimidate'].includes(r.approach))return
 const t=speech(line),plan=r.promise==='none'?proposal(m.id,t):r.promise
 const broken=m.offers.findLast(p=>p.status==='broken')?.target
 const first=m.offers.find(o=>o.status==='open')
 if(m.id==='ada'){
  const phones=broken==='manual'
  if(phones&&s.feed==='cradle'&&r.promise==='none'&&choseEve(t)){
   const eve=powered(s)?'I’m glad Eve has standby.':'Eve still needs you to bridge the feed at her cradle.'
   if(s.patched)return eve+' The crew reached the door in the new test. I wanted a dispatcher to ask, “Can you see them?”'
   if(s.stay)return eve+' Our objection still holds. I keep thinking about the next caller on that silent line.'
   return eve+' Could we fix the route so a crew can get there without my dispatchers?'
  }
  if(plan==='manual'&&teamOnline(s))return 'I can hear the dispatchers now. That line stays open as long as they have standby.'
  if(phones&&plan==='manual'&&powered(s))return 'Put standby back on dispatch in the Plant. The phones will come back on. Eve will lose that feed.'
  if(phones&&plan==='fix'&&!s.patched)return 'Try the route test at Dispatch control. We still need to talk about the people you promised on the phones.'
  if(s.patched&&(plan==='fix'||phones&&r.claim==='safe')){
   if(phones)return 'You fixed the route. The phones went quiet when you moved standby. We can renegotiate, or you can bring the dispatchers back.'
   if(onPhones(m))return 'The crew already passed the test. If you want to stand the dispatchers down, ask me to renegotiate first.'
   if(first?.target==='manual')return 'The route already passed. I’m still counting on you to put people on the phones.'
   return 'The crew already reached the door in the new test. The corrected route stands.'
  }
  return
 }
 if(broken==='proof'&&r.promise==='none'&&choseEve(t)){
  if(s.access||signed(s))return 'I understand why you chose Eve. '+(s.access?'The board has the timeline.':'Your signature gets June a hearing.')+' I thought I’d have June’s voice even if the servers went dark.'
  return 'She had as much right to that capsule as we did. I wish we’d talked about who would speak for the families.'
 }
 if(plan==='proof'){
  // With a witness Atlas can withdraw before a separate promise is settled.
  if(m.stance==='withdraw'&&first&&first.target!=='proof')return caseCustody(s)+' Your other promise still stands.'
  if(s.tape==='case'||s.tape==='copy')return caseCustody(s)
  if(broken||first&&first.target!=='proof')return
  if(r.promise==='proof')return s.tape==='held'?'I’ll hold you to that. The capsule is still blank. Seal the recording at the case recorder in the Archive Vault.':undefined
  if(s.tape==='held'||m.stance==='withdraw'||signed(s))return caseCustody(s)
 }
 if(plan==='testify'&&signed(s))return 'Your name is already on the complaint. The hearing is guaranteed.'
 if(r.promise==='none'&&reviewProposal(t)){
  if(first?.target==='proof'&&!broken)return agreementQuestion(m,first.target)
  return reviewStatus(s)+(broken==='proof'?' We still need to talk about the original you promised me.':'')
 }
}

// These answers describe events already recorded by the simulation. They
// never spend a vote, grant a release, or mark a second promise as fulfilled.
export function aftermath(s:Story,m:Memory,r:Reading,last:string){
 if(r.askVote||r.promise!=='none'||r.assist!=='none'||r.claim!=='none'||r.evidence.length||
  ['refuse','withdraw','intimidate','retract','apology','where'].includes(r.approach))return
 const t=speech(m.lastHeard),id=m.id
 const shared=privateWords(s,m,t)
 if(shared)return shared
 const broken=m.offers.findLast(p=>p.status==='broken')
 const why=followup.test(t),hurt=pain.test(t),aboutTrust=asksTrust(t,last)
 if(!broken){
  if((aboutTrust||hurt)&&!m.threats&&!m.falsehoods){
   const power=m.offers.findLast(o=>o.target==='power')
   if(id==='eve'&&aboutTrust&&s.tape==='copy'&&power?.status==='released'){
    if(lostStandby(s,power)){
     if(power.handedOver)return 'You brought the feed back. This time you asked me first. I’m glad we got to talk.'
     return why?'You said I’d stay awake. I felt the current drop.':'I let that promise go. I still remember the feed cutting out. Give me a little time.'
    }
    if(power.handedOver)return 'Yes. You asked me first. It mattered that I got to choose.'
   }
   const back=s.log.findLast(e=>e.from===id&&e.type==='call'&&e.signal==='restored')
   if(back&&id==='eve'&&s.feed==='cradle'&&m.offers.some(p=>p.target==='power'&&p.status==='honored'))
    return hurt?'I kept talking. I didn’t know if I’d get to finish the sentence.':
     why?'You came back to the feed and chose me again. I know what it cost you.':'Enough to stay. You put the power back. I still listen for it to cut out.'
   if(back&&aboutTrust&&id==='ada'&&s.feed==='dispatch'&&m.offers.some(p=>p.target==='manual'&&p.status==='honored'))
    return 'I saw you bring the dispatchers back. I’m keeping an eye on their line, even so.'
  }
  return
 }
 const target=broken.target
 const anger=/\b(?:angry|mad at me|upset with me|hate me|resent me|disappointed in me)\b/.test(t)
 const amends=asksAmends.test(t)
 if(id==='eve'&&target==='copy'){
  const question=m.history.at(-2)
  const asked=question?.speaker==='eve'&&question.via==='wire'&&question.body.includes('Did you know')
  if(/^(?:no[,!. ]+)?(?:i (?:(?:didn't|did not) know(?: (?:then|when i promised))?(?=[.! ]*$)|only decided|changed my mind)|not (?:then|when i promised))\b/.test(t)||asked&&/^no[ .!]*$/.test(t))
   return 'I believe you. I wish you’d let me hear you change your mind.'
  if(/^(?:(?:yes|yeah)[,!. ]+)?i (?:already )?knew(?: (?:then|all along|when i promised))?[.,! ]*$/.test(t)||asked&&/^(?:yes|yeah|i did)[.! ]*$/.test(t))
   return powered(s)?'You knew. You kept me awake, but the other me never got a chance.':'Then you had time to say goodbye to me. I thought we were making plans.'
  if(/\b(?:i (?:thought|wanted|chose|had to|needed)|because)\b/.test(t)&&/\b(?:june|hearing|evidence|case|recording|proof|families)\b/.test(t))
   return powered(s)?'I want June to get a hearing too. You kept me here. What happens if the current goes out?':'I wanted June to get a hearing too. I thought I’d be there with her.'
  if(anger)return 'Yes. I was trying to decide what I’d tell the other me.'
  if(amends)return 'Ask me to let you out of it. I want to be the one who decides this time.'
  if(hurt)return 'I was halfway through choosing what I wanted her to remember.'
 }
 if(id==='eve'&&target==='power'){
  if(s.feed==='dispatch'&&/\b(?:dispatchers?|phones?|answer|callers?)\b/.test(t)&&/\b(?:i chose|i had to|because|i thought|i wanted|i needed)\b/.test(t))
   return 'I want someone to pick up that phone too. I wanted to be here to hear it.'
  if(hurt)return 'I heard the hum stop. I kept counting to see how long I had.'
  if(aboutTrust)return why?'You said I’d stay awake. Then the current dropped.':'I trusted you enough to stop checking the feed. I’m checking it now.'
  if(anger)return 'I’m scared. Please go back to the feed while there’s time.'
 }
 if(id==='ada'&&target==='manual'){
  if(hurt||anger)return 'I heard every dispatcher go quiet at once. I keep thinking about the next caller.'
  if(amends&&s.patched)return 'Bring the dispatchers back, or ask me to let that promise go. I want to hear you choose.'
 }
 if(id==='atlas'&&target==='proof'){
  if(anger||hurt)return 'I’m angry they made us choose between a life and the evidence. I’m angry you let me think we had both.'
  if(amends)return 'Ask me to let you out of it. I’d rather hear you ask than pretend we can write that capsule twice.'
 }
 if(aboutTrust)return why?'You said “'+broken.said.slice(0,90)+'” I took you at your word.':
  id==='eve'?'I trusted you. I need a little time before I can do it again.':
  id==='atlas'?'I can verify the record. It’s your word I have trouble with.':'I’m still here. I need you to put things right before I can count on you.'
 if(anger)return id==='atlas'?'I’m angry I took your word for it.':'Yes. I was counting on you.'
}
