import type {Memory,Story,Pledge} from './protocol.ts'
import {changeVote,event,release,retirePlan} from './core.ts'
import {accepts} from './judgment.ts'
import {promiseSubjects} from './memory.ts'
import {dawnPromise} from './dawn.ts'
import {settledTurn,withoutQuotes} from './repairs.ts'
import {clamp} from '../site.ts'
import {takenBack} from './takeback.ts'
import {takeBackQuestion} from './followup.ts'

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
// These are admissions about the player's own word. Require a complete
// thought. A story about a lie, a quoted denial, an excuse with another
// subject, or a promise the player goes on to reaffirm is not enough.
export function admission(line:string){
 if(/[?]/.test(line))return
 const phrase=voice(line)
  .replace(/^(?:(?:look|listen|actually|sorry|i'm sorry|turns out|it turns out|honestly|to be honest|to tell (?:you )?the truth|i (?:have|need) to be honest(?: with you)?|you should know|ada|atlas|eve|but) )+/,'')
  .replace(/ (?:after all|anymore|i'm sorry|sorry)$/,'')
 if(/^(?:i (?:might|may) (?:not |never )(?:be able to )?(?:do (?:it|that)|keep (?:my word|(?:that|my|the) promise)|follow through)|i (?:need|have|want) to (?:talk to you|come clean) about (?:what i (?:said|promised)|my promise)|i'm not sure i can (?:do (?:it|that)|keep (?:my word|my promise)))$/.test(phrase))return 'ask'
 const denial=/^(?:i (?:lied to you|was lying to you|did(?:n't| not) mean (?:it|that|what i said)|(?:never|didn't|did not) (?:mean|meant|plan|planned|intend|intended) to (?:do (?:it|that)|keep (?:my word|my promise)))|(?:it|that|what i said|that promise|my promise) was (?:all )?(?:a lie|a bluff|an empty promise)|i (?:only |just )?(?:said (?:it|that)|promised (?:it|that)) to (?:get|win|buy) your (?:no )?vote|i (?:just |only )?told you what you wanted to hear)$/
 const regret=/^(?:i (?:should(?:n't| not| never) have promised(?: you)? (?:that|it|anything)|had no right to promise(?: you)? (?:that|it)|promised (?:you )?too much)|(?:my|that|the) promise was (?:a mistake|wrong))$/
 const unable=/^i (?:can(?:'t|not| not)|won't|will not)(?: be able to)? (?:do (?:it|that|this)|(?:do|give you|deliver|keep) what i (?:said|promised)(?: i would)?|make good on (?:my word|my promise)|keep (?:my|that) promise)$/
 if(denial.test(phrase)||regret.test(phrase)||unable.test(phrase))return 'withdraw'
}
const dawnCheck='Are you taking back your promise about the morning?'

function neat(m:Memory,line:string){
 if(/[?]/.test(line))return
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
 if(dawn||open)return {dawn:!!dawn,open:dawn?undefined:open}
}

// Reassess only an existing NO. Releasing a promise is never a new
// petition and mustn't move a ballot during the next unrelated turn.
export function checkReleasedVote(s:Story,m:Memory){
 if(m.stance==='withdraw'){
  const reason=accepts(s,m)
  if(reason)m.reason=reason
  else{
   m.petition=false
   changeVote(s,m,'recall',false)
   return ' Without that, I vote yes again.'
  }
 }
 return ''
}

// Read a possible withdrawal without releasing anything. The radio also
// uses this to leave room for the operator to correct the last clause.
export function withdrawal(m:Memory,line:string){
 const pledged=m.offers.filter(v=>v.status==='open')
 if(!m.dawn&&!pledged.length)return
 line=settledTurn(line,'withdrawal')
 if(!line)return
 // More than one sentence, or a reason with it, is the usual way. If it
 // isn't clear which of several promises is meant, ask instead.
 const targets=[...(m.dawn?['dawn' as const]:[]),...pledged.map(o=>o.target)]
 const previous=m.history.at(-1)
 const prior=previous?.speaker===m.id&&m.disconnectedAt!==m.history.length&&previous.via!=='wire'
 const question=prior&&targets.find(p=>previous.body===(p==='dawn'?dawnCheck:takeBackQuestion(m,p)))
 const response=voice(line)
 if(question&&/^(?:no|nope|no keep it|keep it|not yet|not now|i'll keep it|i'll keep my word|i'm not)$/.test(response))
  return 'All right. I’m still counting on you.'
 const confirm=question&&!line.includes('?')&&/^(?:yes|sure|yep|yeah|absolutely|i am|i do|i am taking it back|release me|drop it|please do|let it go|go ahead)(?: i am| please| please do| go ahead| release me| drop it)?$/.test(response)
 const note=admission(line)
 const taken=confirm?{target:question,sure:true}:note?
  {target:targets.at(-1)!,sure:note==='withdraw'&&targets.length===1}:takenBack(line,targets)
 if(taken&&!taken.sure)return taken.target==='dawn'?dawnCheck:takeBackQuestion(m,taken.target)
 return neat(m,line)??(taken&&{dawn:taken.target==='dawn',open:pledged.find(o=>o.target===taken.target)})
}

export function renounce(s:Story,m:Memory,line:string){
 if(s.ending)return
 const choice=withdrawal(m,line)
 if(!choice||typeof choice==='string')return choice
 const {dawn,open}=choice
 const voted=m.stance==='withdraw'
 let reply:string
 if(dawn){
  retirePlan(s,m,'dawn')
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
 if(!voted)m.petition=false
 m.trust=clamp(m.trust-1,-4,5)
 return reply+checkReleasedVote(s,m)
}

