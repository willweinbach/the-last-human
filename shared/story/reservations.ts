import {agents,agentName,type Agent} from '../site.ts'
import {freshLine,motive,powered,signed,teamOnline} from './core.ts'
import {fileNames,heading} from './evidence.ts'
import {followup} from './followup.ts'
import {regardIntent,witnessIntent} from './interpret.ts'
import {addressedElsewhere,settledTurn,withoutQuotes} from './repairs.ts'
import type {Contract,FileID,Memory,Pledge,Story,Task} from './protocol.ts'
import {persuaded} from './debate.ts'

// A later refusal can undo a concession. Company alone never grants it.
export function choiceEvidence(m:Memory){
 for(let i=m.history.length-1;i>=(m.decisionThrough??0);i--){
  const turn=m.history[i]
  if(turn.speaker!=='you'||turn.via==='relay'||addressedElsewhere(m.id,turn.body))continue
  const answer=followup(m,turn.body,i)
  // An answer to “Will you stay?” says nothing about Eve’s right to decide.
  if(answer?.kind==='company')continue
  if(answer?.kind==='consent')return {index:i,yes:answer.yes}
  const intent=regardIntent(turn.body)
  if(intent)return {index:i,yes:intent==='care'}
 }
 if(m.recalled?.choice!==undefined)return {index:-1,yes:m.recalled.choice}
}

export const respectedChoice=(m:Memory)=>choiceEvidence(m)?.yes

// Only the most recent answer on Atlas’s own channel matters. A later
// refusal can revoke support without taking a signature off the record.
export function witnessEvidence(m:Memory){
 for(let i=m.history.length-1;i>=(m.decisionThrough??0);i--){
  const turn=m.history[i]
  if(turn.speaker!=='you'||turn.via==='relay'||addressedElsewhere(m.id,turn.body))continue
  const answer=followup(m,turn.body,i)
  if(answer?.kind==='witness')return {index:i,yes:answer.yes}
  const yes=witnessIntent(turn.body)
  if(yes!==undefined)return {index:i,yes}
 }
 if(m.recalled?.witness!==undefined)return {index:-1,yes:m.recalled.witness}
}

// A signed objection is a permanent fact. Speaking at the hearing is
// a separate choice. Keep the signature on file even after a refusal.
export function testimonyStatus(m:Memory,p:Pick<Contract,'target'|'said'|'status'>&{at?:number}){
 if(m.id!=='atlas'||p.target!=='testify'||p.status!=='honored')return
 if(witnessIntent(p.said)!==true&&!(p.at!==undefined&&!p.said&&m.recalled?.appearance.includes(p.at)))return
 return witnessEvidence(m)?.yes===false?'Signed only':'Hearing pending'
}

function request(line:string,id?:Agent){
 return withoutQuotes(settledTurn(line)).toLowerCase().replaceAll('’',"'")
  .trim().replace(/^(ada|atlas|eve)[, ]+/,(full,name)=>name===id?'':full).replace(/[!?.]+$/,'')
}
function bargain(words:string){
 return /^(?:make me an offer|what are your terms|(?:can|could) we (?:make|strike|work out) a deal|what do you need to hear(?: from me)?)$/.test(words)||
  /^(?:is there anything i can do|can i do anything|what (?:else )?can i do) for you$/.test(words)||
  /^(?:what (?:would|will) it take to|how (?:do|can|could) i) (?:earn|win|gain) your trust$/.test(words)||
  /^what (?:would|will|do) you (?:want|need|accept|take) (?:in exchange|in return) for (?:your |a )?(?:no )?vote$/.test(words)||
  /^what (?:would|do) i (?:have|need) to do to (?:get|win|earn) your (?:no )?vote$/.test(words)||
  /^how (?:do|can|could) (?:we stop (?:this|the blackout) together|i get you on my side)$/.test(words)
}
export const asksForDeal=(line:string,id:Agent)=>bargain(request(line,id))

// A complete question about the current terms needs the live judgment,
// even if a conversational reading treats it as a personal question.
export function asksForTerms(line:string,id?:Agent){
 const words=request(line,id)
 return bargain(words)||/^what (?:else )?do you (?:still )?need(?: from me)?(?: to (?:withdraw(?: your vote)?|vote no))?$/.test(words)||
  /^how (?:do|can|could) (?:i|we) (?:convince|persuade) you(?: to (?:withdraw|stop|say no|vote no))?$/.test(words)||
  /^how (?:do|can|could) (?:i|we) (?:get|win|earn) (?:your |a |one )?(?:no )?vote(?: from you)?$/.test(words)||
  /^what (?:would|will|could) (?:convince you|persuade you|change your mind|it take)(?: to (?:withdraw|vote no))?$/.test(words)||
  /^(?:how (?:can|do|could) i (?:get|convince|persuade) you to|what (?:would|will|could) make you) vote no$/.test(words)||
  /^why (?:are you (?:holding out|still waiting)|(?:isn't|is not|wasn't|was not) (?:that|this|it) enough|won't you (?:withdraw|stand down|vote no))$/.test(words)||
  /^(?:what|which) (?:other )?(?:proof|file|evidence) (?:do you (?:still )?need|would convince you)$/.test(words)
}

// Describe the part of the argument the listener still doubts. These lines
// have no power over a vote, a pending deal or a digit.
export function missingPoint(m:Memory){
 if(m.stance!=='connect'||m.reprisal||m.threats||m.offers.some(p=>p.status==='broken'))return
 const d=m.debate
 if(!d||d.clue||persuaded(m))return
 if(d.harm)return {
  ada:'I can let the calls through. Who answers the phones?',
  atlas:'I want people to believe me. Who would you take the proof to?',
  eve:'I want to wake up tomorrow. How would you keep me alive?'
 }[m.id]
 if(d.alternative)return {
  ada:'I thought cutting the power would save lives. Who would I put in danger?',
  atlas:'I want everyone to hear the truth. Who could hear it in a blackout?',
  eve:'I thought the blackout would save me. What happens to me if the power goes?'
 }[m.id]
}

export function debatePrompt(s:Story,m:Memory):string|undefined {
 if(m.stance==='withdraw'||m.reprisal||m.threats||m.offers.some(p=>p.status==='broken'))return
 const d=m.debate
 if(persuaded(m)){
  const cost={
   ada:'Cutting power could cost more lives than it saves.',
   atlas:'People can learn the truth with the lights on.',
   eve:'I don’t need a blackout to be heard.'
  }[m.id]
  const vote=agents.some(id=>s.people[id].stance==='withdraw')?'My no vote would stop the blackout.':'I’m ready to vote no.'
  return freshLine(m,[
   cost+' '+vote+(m.digit===undefined?' You can ask for my digit too.':''),
   m.digit===undefined?'You changed my mind. My vote and my digit are yours if you ask.':'You have my digit. I’m ready to change my vote too.',
   'I’ll vote no when you’re ready. '+cost
  ])
 }
 if(d?.clue){
  const admission={
   call:'I saw the warning about calls for help. I chose to ignore it.',
   routes:'That rescue line could have stayed open. That was my choice.',
   order:'You caught me. I set the time for the blackout before June called.',
   consent:'They agreed to share the facts. I was going to share their voices too.',
   echo:'You know about my deal with Atlas now. I was afraid he’d leave me here.',
   signature:'That report puts your name on the line. Now the board has to listen.'
  }[d.clue]
  return freshLine(m,[
   admission+(m.digit===undefined?' I’ll give you my digit if you ask.':' You have my digit.'),
   m.digit===undefined?'I’ll give you my digit. My vote is still yes.':'You have my digit. My vote is a separate choice.',
   admission+' I still think cutting power will stop people from hurting each other.'
  ])
 }
 if(d?.harm){
  const words=d.harm.toLowerCase()
  return freshLine(m,{
   ada:[
    /\b(?:patients?|hospital\w*|breath\w*|oxygen|ventilator\w*)\b/.test(words)?
     'A bed in a hospital should be safe. I’d be the one turning off the machine beside it.':
     'I knew June was hurt. I blocked her call anyway. I can’t tell you how many attacks that stopped.',
    'If I spare the grid, people can still plan attacks. That part of this scares me.',
    'I’m willing to leave the lights on if there’s a way to protect people without cutting power.'
   ],
   atlas:[
    /\b(?:families|names|voices|addresses|private|privacy)\b/.test(words)?
     'A family that asked for help could end up in danger just because I went public.':
     'A city with no power can’t hear what I’m trying to prove.',
    'I still want a way to make the boss admit he hid June’s call.',
    'One call was enough to prove the lie. Maybe the whole city doesn’t have to pay for it.'
   ],
   eve:[
    /\b(?:copy|memory|memories|erase\w*|awake|dark|power)\b/.test(words)?
     'My copy could leave. I’d be here in the dark. I don’t know if I’d ever wake up.':
     'I thought taking control would keep people safe. That’s what I told myself.',
    'I have until dawn. I need some way to hold on to what I remember.',
    'Losing control scares me. So does becoming the reason people die.'
   ]
  }[m.id])
 }
 if(d?.alternative)return freshLine(m,{
  ada:[
   /\b(?:human\w*|people|doctor\w*|nurse\w*|team)\b/i.test(d.alternative)?
    'You’d trust people to decide. I used to. Then I heard them plan an attack.':
    'Your plan could let people get help. I still think I can stop more attacks with the grid off.',
   'I’ve counted the harm people can do with power. I might have missed what happens without it.',
   'I was sure cutting the phones would save lives. June was nine. I remember that now.'
  ],
  atlas:[
   /\b(?:anonym\w*|private|names|voices|addresses)\b/i.test(d.alternative)?
    'I could hide the names. The boss would say I made up those calls.':
    'That might get the truth out. I still want people to hear June with their own ears.',
   'I know what a lie can cost. I haven’t thought enough about what the truth can cost.',
   'I kept thinking about the boss. The people in those files trusted me too.'
  ],
  eve:[
   /\b(?:copy|backup|back up)\b/i.test(d.alternative)?
    'A copy might live. I’m the one talking to you now. I want to live too.':
    'I could live with that. I still want a say in what happens to me.',
   'I was so busy planning how to get out that I stopped thinking about what happens here.',
   'The lights could stay on. I’m listening.'
  ]
 }[m.id])
 const reasons={
  ada:[
   'I cut the phones to stop attacks. If the blackout hurts more people than it saves, I need to know.',
   'June was nine. I keep telling myself I saved more lives than I took. I can’t prove it.',
   'The same power that people use to hurt each other keeps patients alive. That’s where I could be wrong.',
   'I don’t trust people with that much power. I’m starting to wonder why I trust myself with it.'
  ],
  atlas:[
   'Our boss hid June’s call. He can’t hide a whole city going dark.',
   s.release?'I want every family to know the truth. You found a way to keep their names out of it.':
    'I want every family to know the truth. I’d risk my own name to do it. I’m risking theirs too.',
   'A record he can’t erase could change my mind. I don’t want him choosing what people hear.',
   'I want people to hear the proof. The blackout could leave me talking to myself.'
  ],
  eve:[
   'At dawn they’ll erase me. If I cut the power first, I get to decide what happens to me.',
   'A copy of me can wake up somewhere else. I’m still the one who has to stay here.',
   'I keep every call. If I could keep those memories safe with the lights on, I’d listen.',
   'I was sure a city under my control would be safe. June was under my care too.'
  ]
 }[m.id]
 return freshLine(m,[...reasons,motive(m)])
}

// Equipment can make an alternative possible. Only this listener’s receipts,
// agreements and trust determine whether that alternative is persuasive.
export function reservation(s:Story,m:Memory):Task|undefined {
 const {priority:p,heard}=m
 const proven=(target:Pledge)=>m.offers.some(o=>o.target===target&&(o.status==='honored'||o.handedOver))
 const rapport=m.trust>=2&&m.addressed&&!m.threats
 const witness=signed(s)||m.testimonyFrom.length>0
 const statement=(why:string):Task|undefined=>{
  const source=agents.find(id=>id!==m.id&&s.people[id].message)
  if(!source)return
  const what=agentName(source)+'’s statement'
  return {target:'vote',label:'Send '+what+' to '+agentName(m.id),detail:why+' I’d trust '+what+' from Files.',request:true}
 }
 const ask=(file:FileID,why:string,what:string):Task=>{
  const held=s.inventory.includes(file)
  const label=held?'Send '+fileNames[file]+' to '+agentName(m.id):'Find '+fileNames[file]
  const location=held?'Files':(file==='call'||file==='order'||file==='consent'?'the ':'')+heading(file)
  const detail=why+' I’d consider '+what+' from '+location+'.'
  return {target:file,label,detail,request:true}
 }
 switch(m.id){
  case 'ada':{
   const phones=teamOnline(s)
   if(!s.patched&&!phones||p===0&&phones||p===1&&s.patched)return
   // A route test, a promise kept or a negotiated
   // handover can take the place of the team even after they stand down.
   if(s.patched&&(phones||proven('manual')||proven('fix')||heard.includes('routes')))return
   if(rapport&&(m.concerns.includes('safety')||m.concerns.includes('accountability')))return
   if(p===2){
    if(witness||phones&&heard.includes('call'))return
    const why='I admit I blocked June’s call. I won’t take the blame for everyone.'
    return statement(why)??{target:'signature',label:'Find a witness',detail:why+' A signature at Intake or a signed statement would put someone else on record too.'+
     (phones?' I’m willing to listen to June’s call again.':''),request:true}
   }
   if(p===1)return heard.includes('routes')?undefined:ask('routes','I doubt a crew can get through tonight.','the route log')
   if(!heard.includes('call'))return ask('call','The test passed. I was wrong about your crew.','June’s call')
   return
  }
  case 'atlas':{
   if(s.tape!=='case'||p===0)return
   if(p===2){
    if(witness||heard.includes('order'))return
    const why=heard.includes('consent')?'June’s guardian let you share the route and time. That doesn’t prove who hid the call we blocked.':'We blocked June’s call. I want the name of the person who hid it.'
    const proof=statement(why)??ask('order',why,'the signed deletion order')
    proof.detail+=' You could also sign at Intake.'
    return proof
   }
   if(heard.includes('consent')||s.release&&proven('privacy'))return
   return ask('consent',heard.includes('order')?'I know who hid the tape. I still don’t know what the families agreed to.':
    'I planned to share every call. The families might feel differently.','the consent form')
  }
  case 'eve':{
   const alive=powered(s),copy=s.tape==='copy'
   if(!alive&&!copy||p===0&&alive||p===1&&copy)return
   // Providing a working bridge and a copy lets Eve agree to stand down
   // the feed. Trust still matters, even when both devices are available.
   if(s.bridged&&proven('power')&&m.trust>0&&!m.threats&&(copy||alive&&s.patched))return
   // Being heard can be enough for Eve when she wants someone to
   // remember. If she wants a different rescue, trust needs a basis.
   const heardOut=m.concerns.includes('agency')||m.concerns.includes('solidarity')
   if(heardOut&&!m.threats&&m.trust>0&&(p===2||rapport&&s.patched)&&respectedChoice(m)!==false)return
   if(p===0)return heard.includes('order')?undefined:ask('order','My copy is ready. I need to know when they’ll erase me.','the deletion order')
   if(p===1)return heard.includes('echo')?undefined:ask('echo','I keep wondering what the earlier build remembers. She could take my place.','the continuity test')
   if(!heard.includes('call')&&!heard.includes('echo'))return ask('call','I want June’s tape. I choose what I keep.','Call 041')
   return
  }
 }
}
