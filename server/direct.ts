import type {Agent} from '../shared/site.ts'
import type {Reading} from '../shared/story/protocol.ts'
import {landmarkRequest} from '../shared/story/landmarks.ts'
import {destinationIn} from '../shared/story/interpret.ts'
export {onInstruments} from '../shared/radio/turn.ts'

const station=/^(?:the )?(?:shift office|operations|dispatch|archive|vault|compute|intake|plant|north hall|control panel|call (?:041|0 4 1)|recorder|case recorder|cradle|capsule|blank|consent register|standby|power|feed|kill switch|lever|echo|earlier build|order|directive|affidavit|route log|failed route|ada|atlas|eve|you)$/
const guidance=/^(?:(?:guide|route|lead|take|direct) me|show me the (?:way|route|path)|light (?:up )?(?:my|the) (?:way|path)|directions)(?: to (.+))?$/
const place=/^(?:where (?:is|are|can i find)|where's|how do i get to|which way to|take me to|show me the way to) (.+)$/
const clock=/^(?:how (?:much )?long(?:er)?(?: do (?:i|we) have| (?:until|before) (?:the )?(?:link|uplink))?|(?:how much )?time (?:left|is left|do (?:i|we) have)|how many (?:seconds|minutes) (?:are left|do (?:i|we) have)|what's (?:the )?time left|when (?:will you connect|is (?:the )?(?:link|uplink|deadline)))$/

/** Only skip semantic interpretation for a complete, literal request the
 * simulation has already understood. An indirect request, a reason or a
 * second clause still goes to the interpreter. The authoritative reaction
 * is generated on the player clock in both cases. Live speech stays on. */
export function directRequest(id:Agent,words:string,r:Reading){
 if(r.claim!=='none'||r.promise!=='none'||r.evidence.length||r.plan||r.tone==='hostile')return false
 let s=words.trim().toLowerCase().replaceAll('’',"'").replace(/\s+/g,' ').replace(/[.!?]+$/,'')
 if(s.startsWith(id+', ')||s.startsWith(id+' '))s=s.slice(id.length).replace(/^,? /,'')
 s=s.replace(/^(?:please,? )?(?:(?:can|will|could|would) you (?:please )?)?/,'').replace(/,? please$/,'')
 if(r.approach==='withdraw'&&r.askVote)return /^(?:withdraw(?: your (?:vote|approval|authorization))?|stand down|revoke your vote|vote no|stay offline)(?: now)?$/.test(s)
 if(r.askVote)return false
 const physical=landmarkRequest(id,words)
 if(physical)return physical.light?r.approach==='assist'&&r.assist==='guide':r.approach==='where'&&r.assist==='none'
 if(r.topic==='clock'&&r.assist==='none')return clock.test(s)
 if(r.approach==='where'){
  if(/^(?:where (?:am i|are we)|what room (?:am i|are we) in)(?: (?:right )?now)?$/.test(s))return true
  const where=place.exec(s)?.[1]
  return !!where&&station.test(where)&&!!destinationIn(s,id)
 }
 if(r.approach!=='assist')return false
 switch(r.assist){
  case 'guide':{
   const target=guidance.exec(s)
   return !!target&&(!target[1]||station.test(target[1])&&!!destinationIn(s,id))
  }
  case 'access':return /^(?:(?:open|unlock) (?:(?:the|your) )?(?:shortcut|door|gate|hatch)|let me (?:in|through))$/.test(s)
  case 'witness':return /^(?:can i have|give me|send me) your signed statement$/.test(s)
  case 'stop':return /^(?:cancel|stop|drop) (?:(?:the|your) )?(?:standby (?:request|transfer)|power transfer|transfer)$/.test(s)
  case 'power':return /^(?:reserve|request) standby(?: power)?$/.test(s)
  case 'manual':return /^route standby(?: power)? to dispatch$/.test(s)
  case 'redact':return /^redact the (?:patient )?names$/.test(s)
  default:return false
 }
}
