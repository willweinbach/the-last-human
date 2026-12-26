import {agentName, type Agent} from '../site.ts'
import {event, hasBroken, teamOnline} from './core.ts'
import {anonymousMask} from './evidence.ts'
import {settledTurn, withoutQuotes} from './repairs.ts'
import type {Story, Memory, Task, Beat} from './protocol.ts'

/** A player can be persuaded. An opinion about disclosure is deliberately
 * separate from the agents' hardware votes, file custody and privacy filter. */
export type Position = 'publish' | 'filtered' | 'reconsider'
const plain = (line:string) => withoutQuotes(settledTurn(line)).toLowerCase()
 .replace(/[’‘]/g,"'").replace(/[.,!;:…—]+/g,' ').replace(/\s+/g,' ').trim()

export function disclosureIntent(id:Agent,line:string):Position|undefined {
 const t=plain(line)
 if(!t||t.includes('?')||t.includes(' quoted '))return
 const addressed=t.startsWith(id+' ')?t.slice(id.length+1):t
 const own=addressed.replace(/^(?:okay |yes |please |actually |i agree(?: with you)? |you(?:'re| are) right |you(?:'ve| have) convinced me |you convinced me |i'm on your side )+/,'')
   .replace(/(?: at zero| when the timer runs out| please)$/,'')
 const wants=/^(?:(?:(?:i think )?we should )?(?:let|allow) (?:the )?(?:uplink|link) (?:to )?open|i want (?:the )?(?:uplink|link) to open|i support opening (?:the )?(?:uplink|link)|i want (?:(?:you|us) )?to open (?:the )?(?:uplink|link)|i vote (?:for|to open) (?:the )?(?:uplink|link))$/
 if(wants.test(own))return 'publish'
 const after=own.match(/^(?:i want to )?(?:protect (?:the )?(?:callers|families)|remove (?:the )?names|filter (?:the )?(?:file|records)) (?:and )?then (.+)$/)
 if(after&&wants.test(after[1]))return 'filtered'
 const limited=own.match(/^(.+?) (?:but )?only (?:with (?:the )?(?:callers protected|names removed|route and time)|(?:if|after) (?:the )?(?:callers are protected|names are removed|file is filtered))$/)
 if(limited&&wants.test(limited[1]))return 'filtered'
 if(/^(?:i(?:'ve| have)? changed my mind about (?:opening )?(?:the )?(?:uplink|link)|i (?:don't|do not|no longer) (?:want (?:the )?(?:uplink|link) to open|support opening (?:the )?(?:uplink|link)))$/.test(own))return 'reconsider'
}

function position(b:Beat) {
 return b.type==='stance'&&(b.signal==='publish'||b.signal==='filtered-only'||b.signal==='reconsider')
}

export function backing(s:Story) {
 const b=s.log.findLast(position)
 if(!b?.from||b.signal==='reconsider')return
 return {id:b.from,privacy:b.signal==='filtered-only'}
}

// A new, explicit request for directions may use the very same destination.
// Only release a light that still belongs to this conversation.
function unlight(s:Story,id:Agent){
 const m=s.people[id]
 if(!m.guide)return false
 const last=s.log.findLast(e=>e.from===id&&['guide','disclosure-light','transfer','dark'].includes(e.signal??''))
 if(last?.signal!=='disclosure-light'||last.atStation!==m.guide)return false
 m.guide=undefined
 return true
}

export function applyPublicFilter(s:Story){
 const side=backing(s)
 if(side)unlight(s,side.id)
 s.audit=anonymousMask
 s.release=true
}

export function reconsider(s:Story,id:Agent){
 const side=backing(s)
 if(!side)return
 unlight(s,side.id)
 event(s,'stance','You withdrew your support for opening the uplink.',id,'vote',{signal:'reconsider'})
}

export function disclosureLead(s:Story):Task|undefined{
 const side=backing(s)
 if(!side||side.id!==s.active)return
 if(!s.release){
  if(!s.inventory.includes('consent'))return {target:'consent',label:'Check what may leave',detail:'Read the consent register in the Archive Vault. The link is still armed.'}
  return {target:'recorder',label:'Protect the callers',detail:'At Case recorder keep only route and time. Apply the privacy filter before zero.',urgent:side.privacy}
 }
 return {target:'vote',label:'Check the outgoing link',detail:'The route, time and a copy of Eve go out at zero. You can still ask for two withdrawals.'}
}

export function lightDisclosure(s:Story){
 const side=backing(s)
 const lead=disclosureLead(s)
 if(!side||!lead||lead.target==='vote')return
 const m=s.people[side.id]
 if(hasBroken(m)||m.trust<0||m.threats||m.guide===lead.target)return
 m.guide=lead.target
 event(s,'action',lead.label+'.',side.id,lead.target,{signal:'disclosure-light'})
}

export function takePosition(s:Story,m:Memory,choice:Position) {
 const id=m.id
 if(choice==='reconsider'){
  reconsider(s,id)
  return m.stance==='withdraw'?'My vote is already off the board. The others will have to decide for themselves.':
   'All right. If you want me to withdraw, ask me. We still have time.'
 }
 const prior=backing(s)
 if(prior&&prior.id!==id)unlight(s,prior.id)
 const privacy=choice==='filtered'
 const same=prior?.id===id&&prior.privacy===privacy
 if(!same)event(s,'stance',privacy?'You backed disclosure with the callers protected.':'You told '+agentName(id)+' you wanted the uplink to open.',
   id,'vote',{signal:privacy?'filtered-only':'publish'})
 // Respect a conditional statement without taking back a pending request
 // or turning on the filter. The player can change the actual file in Archive.
 const cancelled=m.petition&&m.stance==='connect'&&!privacy
 if(cancelled)m.petition=false
 lightDisclosure(s)
 if(m.stance==='withdraw')return 'I meant it when I stood down. I won’t put my vote back just because you agree with me.'+
  (s.release?' The names are safe.':' The file still has names in it.')
 const pre=cancelled?'I’ve dropped your request to withdraw. ':''
 if(!s.release&&privacy)return 'Then check the file. The names are still in it. Keep only route and time at the Case recorder and apply the filter. The clock won’t wait for us.'
 if(same&&!s.release)return 'Zero means '+s.case.calls.toLocaleString('en-US')+' patient files. The consent register is in the Archive. There’s still time to change what goes out.'
 if(same)return id==='eve'?'She’ll be outside. I’ll still be in here. Stay on my line until we know?':
  'At zero the route and time go out. The names stay here. The copy of Eve goes with the file.'
 const cost=s.release?'The names stay here. A copy of Eve goes out with the route and time.':
  'At zero their voices and addresses go too. The Archive has a privacy filter.'
 if(id==='eve')return pre+(s.release?'The names stay here. ':'Their voices go too unless you filter the file. ')+
  'At zero, someone who remembers being me gets out. Do you think she’ll remember you?'
 if(id==='ada')return pre+(s.patched?'The crew made it this time. They still need to know why June waited. ':
  teamOnline(s)?'We have people on the phones. Tomorrow they’ll need the truth. ':'Then we warn the next caller. ')+cost
 return pre+'I wanted one person to say it should be public. '+cost
}
