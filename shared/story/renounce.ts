import type {Memory,Story,Pledge} from './protocol.ts'
import {event,release} from './core.ts'
import {promiseSubjects} from './memory.ts'
import {dawnPromise} from './dawn.ts'
import {withoutQuotes} from './repairs.ts'
import {clamp} from '../site.ts'

const voice=(s:string)=>withoutQuotes(s).toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9']+/g,' ').trim()
const sorry="(?:i'm |i am )?sorry"
const unrelated=/\b(?:threat|ultimatum|vote|the switch|the link|the order|my request|your digit|the code|go ahead|not yet|i'll|i will (?!not)|can you|do you|what if|you said|i said|they said|asked|suppose|maybe|if)\b/
const drop=/^(?:(?:i (?:lied|was lying|changed my mind|(?:take|am taking) (?:it|that|my (?:word|promise)|the promise) back|take back (?:my (?:word|promise)|the promise)|(?:withdraw|retract|cancel|break) (?:it|that|my (?:word|promise|offer)|the (?:promise|deal)))|i've changed my mind|never ?mind|forget (?:it|that|about it|my promise|what i (?:said|promised))|scratch that|you(?:'re| are) on your own|(?:our |the )?deal(?:'s| is) off|cancel (?:that|my promise|our deal)))$/
const refusal=/^(?:i (?:won'?t|will not|can'?t|cannot|can not|refuse to|am not going to|am not gonna)|i'm not (?:going to|gonna)|i (?:don't|do not) want to) ?(.*)$/
const generic=/^(?:(?:do|keep|honor|honour|promise|manage|go through with) (?:that|it|this|my promise|my word|the promise|our deal)|keep my end(?: of (?:it|the bargain))?|help you|be there(?: for you)?|anymore|after all)?$/
const personal=/\b(?:at dawn|tomorrow|morning|be there for you|stand up|speak up|speak for|argue for|protect you|defend you|remember you|remember your|stay with you)\b/
const denial:Record<Pledge,RegExp>={
 manual:/^(?:put|keep|bring|get|let|staff|call|use|run|hire|send|switch|restore|set up|power) .*\b(?:people|team|phones|dispatchers?|operators?|dispatch|crew)\b/,
 fix:/^(?:reopen|open|fix|patch|test|repair|check|validate|restore)(?: it| (?:the |a |that |your |my )*(?:rescue line|route|backup route|emergency line|map))?$/,
 testify:/^(?:sign|testify|stand as (?:a |your )?witness|put my name on)(?: it| (?:a |the |your |that )?(?:affidavit|report|complaint|form|statement|objection))?$/,
 proof:/^(?:seal|save|keep|take|protect|store) (?:it|the (?:case|proof|original|call|tape|recording))$/,
 privacy:/^(?:hide|mask|redact|protect|filter|keep) .*\b(?:voices|names|callers|private|addresses|report|files?)\b/,
 copy:/^(?:copy|back up|save|carry|take) (?:you|eve|your copy|the copy|the capsule|a copy of (?:you|eve))\b/,
 power:/^(?:give|send|keep|power|feed|leave|bridge) .*\b(?:cradle|awake|alive|power|standby|lights)\b/,
 witness:/^(?:preserve|keep|save|take|tell|carry|record) .*\b(?:statement|testimony|story|account|words)\b/
}

// Refusing a vote, declining an instruction or regretting a threat need
// not change a deal. Only an unambiguous complete turn can release one.
// A spoken withdrawal never changes a physical switch or a signed page.
export function renounce(s:Story,m:Memory,line:string){
 if(s.ending||(!m.dawn&&!m.offers.some(v=>v.status==='open'))||/[?]/.test(line))return
 const q=voice(line)
  .replace(/^(?:(?:ada|atlas|eve|please|actually|well|look|no|wait|on second thought|i mean|hey|um|uh) )+/,'')
  .replace(new RegExp('^(?:'+sorry+'|i lied|i changed my mind) (?:but )?(?=i |i\\x27m |you\\x27re )'),'')
  .replace(new RegExp(' (?:'+sorry+'|anymore|after all|now|again|either|okay)$'),'')
  .replace(new RegExp('^'+sorry+' (?:but )?'),'')
 if(!q||unrelated.test(q)||m.threats&&/^(?:i take (?:it|that) back|i lied|never ?mind)$/.test(q))return
 const action=refusal.exec(q)?.[1]
 if(!drop.test(q)&&action===undefined)return
 const subject=action===undefined||generic.test(action)?undefined:action
 const isDawn=subject&&personal.test(subject)
 const named=subject?promiseSubjects(subject):[]
 const open=m.offers.findLast(p=>p.status==='open'&&(!subject||
  denial[p.target].test(subject)&&(!named.length||named.includes(p.target))))
 const dawn=m.dawn&&(isDawn||!subject&&(!open||m.history.findLastIndex(h=>h.speaker==='you'&&!!dawnPromise(h.body))>
  m.history.findLastIndex(h=>h.speaker==='you'&&h.body===open.said)))
 if(!dawn&&!open)return
 const voted=m.stance==='withdraw'
 let reply:string
 if(dawn){
  m.dawnRetraction={promise:m.dawn!,afterVote:voted}
  delete m.dawn
  event(s,'pledge','You told Eve you were taking back your promise.',m.id,undefined,{signal:'released'})
  reply=voted?'I heard you. I already voted no. I won’t change it.':m.dawnRetraction.promise==='memory'?
   'I heard you. I won’t count on being remembered.':'I heard you. When they come for me, I’ll be on my own.'
 }else if(open){
  if(!release(s,m,line,open.target))return
  open.retracted=true
  reply={
   ada:'I heard you. I won’t count on that promise.',
   atlas:'I heard you. I’m striking that promise from the record.',
   eve:'I heard you. I wish I hadn’t counted on that.'
  }[m.id]
  if(m.offers.some(o=>o.status==='open'))reply+=' Our other agreement still stands.'
 }else return
 const argument=m.debate?.alternative
 if(argument&&(dawn?dawnPromise(argument):open?.said===argument)){
  delete m.debate!.alternative
  if(!m.debate!.harm&&!m.debate!.clue)delete m.debate
 }
 if(!voted)m.petition=false
 m.trust=clamp(m.trust-1,-4,5)
 return reply
}

