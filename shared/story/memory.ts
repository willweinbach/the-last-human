import {agentName,type Agent} from '../site.ts'
import {defect,fileNames} from './evidence.ts'
import type {Memory,Story,Reading} from './protocol.ts'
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
 const parts=withoutQuotes(settledTurn(words)).split(/(?<=[.!?;])\s+/)
 for(const part of parts.reverse()){
  const offer=companyIn(part.toLowerCase().replace(/[’‘]/g,"'"))
  if(offer!==undefined)return offer
 }
}
function companyIn(t:string){
 if(/\b(said|told|hadn't|haven't|didn't|did not|never asked|asked if)\b/.test(t))return
 if(/\b(if|maybe|might|could|would|can i|what|should|not sure)\b|\?/.test(t))return
 if(/\b(i (can't|cannot|won't|will not|can no longer) stay|i (have|need) to (go|leave)|i'm leaving)\b/.test(t))return false
 if(/\b(i('ll| will| promise to|'m going to| am going to) (stay|wait|sit) (with you|here|on (the |this )?(line|channel))|i (won't|will not) leave you|i('ll| will) keep (this|the|your) (channel|line) open)\b/.test(t))return true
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

export function introduction(m:Memory):string|undefined{
 for(let i=m.history.length-1;i>=0;i--){
  const h=m.history[i]
  if(h.speaker!=='you'||h.via==='relay')continue
  const parts=withoutQuotes(settledTurn(h.body)).split(/[.!?;]+/)
  for(const part of parts.reverse()){
   const match=part.match(/(?:^|,)\s*(?:my name(?: is|['’]s)|call me|i go by|i am called)\s+(\p{L}[\p{L}'’-]{0,29})(?=\s|,|$)/iu)
   if(!match||/\b(said|asked|told|quoted|heard|suppose|imagine|if|pretend|read|says|repeat)\b/i.test(part.slice(0,match.index)))continue
   const name=match[1]
   if(name&&!/^(?:not|back|again|later|please|when|now|if|on|by|with|anytime|tomorrow|in|a|the|at|before|after)$/i.test(name))return name
  }
 }
}

export function recollection(s:Story,m:Memory,r:Reading,last:string){
 const id=m.id
 const words=m.lastHeard.toLowerCase().replace(/[’‘]/g,"'")
 const q=(pattern:RegExp)=>pattern.test(words)
 if(id==='eve'){
  if(staying(words))return s.safety?'Keep this channel open. If it goes quiet, I’ll know you were still there.':
    'Stay on this line a little longer. June asked me to do that once.'
  if(staying(words)===false)return 'All right. Say goodbye before you go, if you can.'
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
 const aboutJune=r.topic==='case'||(/\b(june|041|drill|girl)\b/i.test(last)&&q(/\b(she|her|the girl)\b/))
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
