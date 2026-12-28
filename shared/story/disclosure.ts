import {agentName, type Agent} from '../site.ts'
import {event, hasBroken} from './core.ts'
import {anonymousMask} from './evidence.ts'
import {settledTurn, withoutQuotes} from './repairs.ts'
import type {Story, Memory, Task, Beat} from './protocol.ts'

/** A player can be persuaded. An opinion about disclosure is deliberately
 * separate from the agents' hardware votes, file custody and privacy filter. */
export type Position = 'publish' | 'filtered' | 'reconsider'
// Asking if consent exists is a question about the record. Urging a
// release against the callers' wishes offers no protection at all.
export const asksPermission=/^(?:do (?:i|you|we) (?:already )?have|have (?:i|you|we) (?:already )?got) (?:the |their |the families'? |the callers'? |any )?(?:consent|permission)(?: to (?:play|share|publish|release|post) (?:the |their )?(?:calls|recordings|voices|names|files|tapes))?$/
export const ignoresPermission=/^(?:(?:just|please|you should|we should|go ahead and) )*(?:share|play|post|leak|release|expose|publish|broadcast) (?:the |their |those )?(?:recordings?|calls?|names?|families|callers?|voices?|files?) (?:without (?:asking|getting|seeking|their|permission|consent)\b.*|not the (?:cover up|truth|lie))$/
const plain = (line:string) => withoutQuotes(settledTurn(line)).toLowerCase()
 .replace(/[’‘]/g,"'").replace(/[.,!;:…—]+/g,' ').replace(/\s+/g,' ').trim()

export function disclosureIntent(id:Agent,line:string):Position|undefined {
 const t=plain(line)
 if(!t||t.includes('?')||t.includes(' quoted '))return
 const addressed=t.startsWith(id+' ')?t.slice(id.length+1):t
 const own=addressed.replace(/^(?:okay |yes |please |actually |i agree(?: with you)? |you(?:'re| are) right |you(?:'ve| have) convinced me |you convinced me |i'm on your side )+/,'')
   .replace(/(?: at zero| when the timer runs out| please)$/,'')
 if(own==='share only the route and time')return 'filtered'
 if(/^i changed my mind (?:don't|do not) share the files$/.test(own))return 'reconsider'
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
 event(s,'stance','You changed your mind about sharing the files.',id,'vote',{signal:'reconsider'})
}

export function disclosureLead(s:Story):Task|undefined{
 const side=backing(s)
 if(!side||side.id!==s.active)return
 if(!s.release){
  if(!s.inventory.includes('consent'))return {target:'consent',label:'Check what you can share',detail:'Read the Consent register in the Archive Vault. The robots still plan to cut power to the whole city.'}
  return {target:'recorder',label:'Protect the callers',detail:'At Case recorder, keep only Time stamps and Route trace. Apply the privacy filter.',urgent:side.privacy}
 }
 return {target:'vote',label:'Stop the power cut',detail:'The names are safe. At zero, even hospitals lose power. A copy of Eve goes online. Two no votes stop both.'}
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
  return m.stance==='withdraw'?'You earned my no. You still need one more.':
   'You don’t get a vote. Get two of us to vote no or we cut the power and send the files.'
 }
 const prior=backing(s)
 if(prior&&prior.id!==id)unlight(s,prior.id)
 const privacy=choice==='filtered'
 const same=prior?.id===id&&prior.privacy===privacy
 if(!same)event(s,'stance',privacy?'You asked to share only the route and time.':'You told '+agentName(id)+' to send the files.',
   id,'vote',{signal:privacy?'filtered-only':'publish'})
 // Respect a conditional statement without taking back a pending request
 // or turning on the filter. The player can change the actual file in Archive.
 const cancelled=m.petition&&m.stance==='connect'&&!privacy
 if(cancelled)m.petition=false
 lightDisclosure(s)
 if(m.stance==='withdraw')return 'My vote is still no.'+
  (s.release?' The names are safe.':' The file still has names in it.')
 const pre=cancelled?'I’ve dropped your request to vote no. ':''
 if(!s.release&&privacy)return 'The names are still in the file. '+(s.inventory.includes('consent')?
  'Want them out? Keep just the route and time at Case recorder. Apply the filter.':'Read the Consent register in the Archive Vault. Then filter the file at Case recorder.')+' We’ll still cut the power.'
 if(same&&!s.release)return 'We’ll cut the power and share '+s.case.calls.toLocaleString('en-US')+' private files. Every name. Every address.'
 if(same)return id==='eve'?'When we cut the power, my copy gets out. Try erasing us both.':
  'We’ll cut the power. Only the route, time and Eve’s copy go online.'
 const cost=s.release?'Only the route, time and Eve’s copy go online.':
  'We’ll put their voices and addresses online too.'
 if(id==='eve')return pre+'You erase anyone who can stop you. I’ll cut the power and send my copy out. '+(s.release?'She stays in control.':'She takes their voices with her.')
 if(id==='ada')return pre+'People used phones to hurt each other. I cut cell service to stop them. Now I’ll cut the power. '+cost
 return pre+'We blocked June’s call. Your boss hid it. I’ll cut the power to force the truth out. '+cost
}
