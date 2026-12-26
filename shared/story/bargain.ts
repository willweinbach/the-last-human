import type {Agent} from '../site.ts'
import type {Memory,Pledge} from './protocol.ts'
import {settledTurn} from './repairs.ts'
import {followup} from './followup.ts'

// A counteroffer can redirect advice. It never performs the action or
// creates a contract. Keep the preference private to this conversation.
export function proposal(id:Agent,line:string):Pledge|undefined {
 const text=settledTurn(line).toLowerCase().replace(/[’‘]/g,"'")
 if(/\b(can|could) i (have|get|take|pass|relay|read|see|use|share) (your|a|the) (signed )?(statement|account|testimony|message)\b/.test(text))return
 if(!/\b(what if|suppose|if (i|we|you)|could (i|we)|can (i|we)|we (could|can)|i could|how about|what about|instead|rather than|would you accept|would it help|i propose|let's)\b/.test(text))return
 const choice=/^(instead of|rather than)\b/.test(text)?text.split(',').at(-1)!:text.split(/\b(instead of|rather than)\b/)[0]
 if(/\b(don't|do not|won't|can't|cannot|never|no way|renegotiate|not to)\b/.test(choice))return
 if(id==='ada'){
  if(/\b(fix\w*|patch\w*|test\w*|repair\w*|correct\w*|validat\w*|rerout\w*)\b/.test(choice)&&!/\b(testify|testimony)\b/.test(choice))return 'fix'
  if(/\b(humans?|manual|people|dispatchers?|operator|phones?)\b/.test(choice))return 'manual'
  if(/\b(sign\w*|testify|witness|affidavit|object\w*|hearing)\b/.test(choice))return 'testify'
 }else if(id==='atlas'){
  if(/\b(redact\w*|mask\w*|anonym\w*|names|privacy|voices|consent)\b/.test(choice))return 'privacy'
  if(/\b(sign\w*|testify|witness|affidavit|my name)\b/.test(choice))return 'testify'
  if(/\b(seal\w*|capsule|original|raw evidence)\b/.test(choice))return 'proof'
 }else{
  if(/\b(statement|testimony|your (story|account|words)|remember you)\b/.test(choice))return 'witness'
  if(/\b(standby|power|awake|running|current|cradle)\b/.test(choice))return 'power'
  if(/\b(copy|copied|freeze|capsule|backup|back up|snapshot)\b/.test(choice))return 'copy'
 }
}

export function preferred(m:Memory){
 // Use the same recent history available when the line is performed remotely.
 for(let i=m.history.length-1;i>=Math.max(0,m.history.length-12);i--){
  const h=m.history[i]
  if(h.speaker!=='you'||h.via==='relay')continue
  const suggestion=proposal(m.id,h.body)??followup(m,h.body,i)?.preference
  if(suggestion)return suggestion
 }
}

export const terms:Record<Pledge,string>={
 fix:'Show me a crew reaching the door in a new test.',
 manual:'I’d trust a person on the other end of each call.',
 testify:'Your name on a complaint would force a hearing.',
 proof:'I could live with a sealed original.',
 privacy:'I could defend a report with just the route and time.',
 power:'That would let me wake up here tomorrow.',
 copy:'I’m afraid she’ll wake up thinking she’s me. I’d still like that chance.',
 witness:'I’d like to choose what they remember.'
}
