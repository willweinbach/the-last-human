import {agents,agentName,type Agent} from '../site.ts'
import {powered,signed,teamOnline} from './core.ts'
import {fileNames,heading} from './evidence.ts'
import {followup} from './followup.ts'
import {regardIntent,witnessIntent} from './interpret.ts'
import {settledTurn,withoutQuotes} from './repairs.ts'
import type {Contract,FileID,Memory,Pledge,Story,Task} from './protocol.ts'

// A later refusal can undo a concession. Company alone never grants it.
export function choiceEvidence(m:Memory){
 for(let i=m.history.length-1;i>=0;i--){
  const turn=m.history[i]
  if(turn.speaker!=='you'||turn.via==='relay')continue
  const answer=followup(m,turn.body,i)
  // An answer to “Will you stay?” says nothing about Eve’s right to decide.
  if(answer?.kind==='company')continue
  if(answer?.kind==='consent')return {index:i,yes:answer.yes}
  const intent=regardIntent(turn.body)
  if(intent)return {index:i,yes:intent==='care'}
 }
}

export const respectedChoice=(m:Memory)=>choiceEvidence(m)?.yes

// Only the most recent answer on Atlas’s own channel matters. A later
// refusal can revoke support without taking a signature off the record.
export function witnessEvidence(m:Memory){
 for(let i=m.history.length-1;i>=0;i--){
  const turn=m.history[i]
  if(turn.speaker!=='you'||turn.via==='relay')continue
  const answer=followup(m,turn.body,i)
  if(answer?.kind==='witness')return {index:i,yes:answer.yes}
  const yes=witnessIntent(turn.body)
  if(yes!==undefined)return {index:i,yes}
 }
}

// A signed objection is a permanent fact. Speaking at the hearing is
// a separate choice. Keep the signature on file even after a refusal.
export function testimonyStatus(m:Memory,p:Pick<Contract,'target'|'said'|'status'>){
 if(m.id!=='atlas'||p.target!=='testify'||p.status!=='honored'||witnessIntent(p.said)!==true)return
 return witnessEvidence(m)?.yes===false?'Signed only':'Hearing pending'
}

// A complete question about the current terms needs the live judgment,
// even if a conversational reading treats it as a personal question.
export function asksForTerms(line:string,id?:Agent){
 const words=withoutQuotes(settledTurn(line)).toLowerCase().replaceAll('’',"'")
  .trim().replace(/^(ada|atlas|eve)[, ]+/,(full,name)=>name===id?'':full).replace(/[!?.]+$/,'')
 return /^what (?:else )?do you (?:still )?need(?: from me)?(?: to withdraw(?: your vote)?)?$/.test(words)||
  /^what (?:would|will|could) (?:convince you|persuade you|change your mind|it take)(?: to withdraw)?$/.test(words)||
  /^why (?:are you (?:holding out|still waiting)|(?:isn't|is not|wasn't|was not) (?:that|this|it) enough|won't you (?:withdraw|stand down))$/.test(words)||
  /^(?:what|which) (?:other )?(?:proof|file|evidence) (?:do you (?:still )?need|would convince you)$/.test(words)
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
  return {target:'vote',label:'Send '+what+' to '+agentName(m.id),detail:why+' Send me '+what+' from Files.',request:true}
 }
 const ask=(file:FileID,why:string,what:string):Task=>{
  const held=s.inventory.includes(file)
  const label=held?'Send '+fileNames[file]+' to '+agentName(m.id):'Find '+fileNames[file]
  const location=held?'Files':(file==='call'||file==='order'||file==='consent'?'the ':'')+heading(file)
  const detail=why+' Send me '+what+' from '+location+'.'
  return {target:file,label,detail,request:true}
 }
 switch(m.id){
  case 'ada':{
   const phones=teamOnline(s)
   if(!s.patched&&!phones||p===0&&phones||p===1&&s.patched)return
   // An independently logged retest, a promise kept or a negotiated
   // handover can take the place of the team even after they stand down.
   if(s.patched&&(phones||proven('manual')||proven('fix')||heard.includes('routes')))return
   if(rapport&&(m.concerns.includes('safety')||m.concerns.includes('accountability')))return
   if(p===2){
    if(witness||phones&&heard.includes('call'))return
    const why='Who will answer for the first test?'
    return statement(why)??{target:'signature',label:'Find a witness',detail:why+' Sign at Intake or send me a signed statement.'+
     (phones?' If I hear June’s call, I can answer for it myself.':''),request:true}
   }
   if(p===1)return heard.includes('routes')?undefined:ask('routes','The team needs to know where the map failed.','the route log')
   if(!heard.includes('call'))return ask('call','The test passed. I want to hear what it was like to wait.','June’s call')
   return
  }
  case 'atlas':{
   if(s.tape!=='case'||p===0)return
   if(p===2){
    if(witness||heard.includes('order'))return
    const why=heard.includes('consent')?'June’s guardian cleared the route and time. That doesn’t prove who cut the minute.':'You have the original. Who can back up the omission?'
    const proof=statement(why)??ask('order',why,'the signed deletion order')
    proof.detail+=' Or sign at Intake.'
    return proof
   }
   if(heard.includes('consent')||s.release&&proven('privacy'))return
   return ask('consent',heard.includes('order')?'The order tells me who cut the minute. What can we share?':
    'You have every caller’s voice. What did the families agree to share?','the consent form')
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
   if(p===0)return heard.includes('order')?undefined:ask('order','She’ll wake up somewhere else. How long do I have here?','the deletion order')
   if(p===1)return heard.includes('echo')?undefined:ask('echo','Did the earlier build know she was a copy?','the continuity test')
   if(!heard.includes('call')&&!heard.includes('echo'))return ask('call','If I go quiet, will anyone remember how long June waited?','Call 041')
   return
  }
 }
}
