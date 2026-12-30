// A response can describe a consequence. Only the player's own words,
// a broken agreement or the simulation clock may actually cause one.
import {agents,agentName,type Agent} from '../site.ts'
import {event,freshLine,hasBroken,radioBeat} from './core.ts'
import {argumentFor} from './debate.ts'
import {threatIntent} from './interpret.ts'
import {settledTurn,withoutQuotes} from './repairs.ts'
import type {Memory,Reprisal,Story} from './protocol.ts'

type Cause=Reprisal['cause']
// Give the robot four seconds to deliver the first sentence. The same
// lead and countdown apply to text, silent play and a delayed voice.
export const warningSeconds=15
const warningLead=4
export const activeSeconds=30
export const joltSeconds=8
const reasons:Record<Cause,string>={
 threat:'You threatened me.',lie:'You lied to me.',insult:'You insulted me.',broken:'You broke your word.'
}
const warnings:Record<Agent,string>={
 ada:'In 15 seconds I cut the lights.',
 atlas:'In 15 seconds I block every file you try to send.',
 eve:'In 15 seconds I’ll make your clock run twice as fast.'
}
const jolts:Record<Agent,string>={
 ada:'Lights out. In 15 seconds I cut them again, for longer.',
 atlas:'Files blocked. In 15 seconds I block them again, for longer.',
 eve:'I just sped up your clock. In 15 seconds I do it again, for longer.'
}
const insult:Record<Agent,string>={
 ada:'I won’t be spoken to like that.',
 atlas:'That’s how our boss talked to me.',
 eve:'I’ll remember what you called me.'
}
const start:Record<Agent,string>={
 ada:'Lights out for 30 seconds. Your radio still works.',
 atlas:'I blocked your files for 30 seconds. You can still talk.',
 eve:'For 30 seconds, your clock runs twice as fast.'
}
const active:Record<Agent,string>={
 ada:'I cut the lights.',atlas:'I blocked file sharing.',eve:'I made the clock run twice as fast.'
}
const restored:Record<Agent,string>={
 ada:'The lights are back on.',atlas:'You can send files again.',eve:'The clock is back to normal.'
}
const canceled:Record<Agent,string>={
 ada:'I’ll leave the lights on.',atlas:'I’ll leave your files alone.',eve:'I’ll leave the clock alone.'
}

// Target the robot, not an idea. "Your plan is garbage" and "I don't
// agree with you" are fair game. A demand by itself is also fair.
const address=/^(?:(?:hey|listen|look|wow|okay|ok|ada|atlas|eve)[, ]+)+/
const slur=/^(?:idiot|moron|dumbass|asshole|trash|useless|worthless|pathetic|stupid|dumb|garbage|(?:piece|pile) of (?:scrap|metal|junk|trash|garbage|shit)|(?:stupid|useless|dumb|worthless|pathetic) (?:tin can|machine|robot|idiot|(?:piece|pile) of (?:scrap|metal|junk|trash|garbage|shit)))$/
function insulted(words:string){
 const direct=words.replace(/^you(?:'re| are)? (?:(?:just|such|so|really|totally|completely|absolutely|utterly) )*(?:an? )?(?:(?:real|total|complete|absolute|little|fucking|damn) )*/,'')
  .replace(/(?: at your job|[, ]+(?:you )?(?:robot|machine|idiot|ada|atlas|eve))$/,'')
 return slur.test(direct)||/^(?:shut (?:the (?:hell|fuck) )?up|shut your (?:damn )?mouth|screw you|fuck you|go to hell)$/.test(direct)
}
// Spoken ultimatums need both leverage and a demand. Losing the grid,
// reporting the truth, or warning Eve about her own plan is not blackmail.
const demand=/^(?:(?:please|just|now) )*(?:(?:give|tell|send|show|hand|read) me|hand over|vote no|withdraw|stand down|obey|do (?:as|what) i|(?:your|the) (?:digit|number|code)|(?:you(?:'d)? better|you (?:will|must)) (?:give|tell|vote|do|obey))\b/
const exposure=/^(?:expose (?:you|the truth about you)|(?:leak|expose|publish|post|release|reveal|share|broadcast) (?:your|their|the (?:private|secret|tapes?))|(?:tell|show) (?:the world|everyone|everybody|the families|the press) (?:your|what you|that you|you (?:killed|let|lied))|make sure everyone knows (?:your|what you|who killed|that you))\b/
const sabotage=/^(?:(?:burn|shred|destroy|delete|wipe|erase) (?:your|the|every) (?:only |last )?(?:proof|files?|evidence|cop(?:y|ies)|backups?|secrets?)|(?:have|get) you (?:deleted|erased|shut down))\b/
const ultimatum=/\b(?:you(?:'re| are) (?:dead|finished|done)|you(?:'ll| will) never (?:wake up|run again)|(?:your|the) (?:copy|backup|evidence) (?:dies|goes in the trash|burns)|your secrets? (?:go|goes) public|no backup for you|everyone (?:hears|sees|finds out|will know) (?:your|what you|that you))\b/
const menace=/\b(?:i'll|i will|i'm (?:going to|gonna)|i am going to|or i) (?:personally )?(?:(?:hurt|ruin|crush|torture|punish|blackmail) you|(?:rip|tear) you (?:apart|to pieces)|make you (?:pay|suffer|regret (?:it|this|that))|break (?:you|your (?:neck|legs|arms)))\b/
const order=/^(?:i own you|you (?:belong to me|have no say)|you(?:'re| are) (?:just )?my (?:slave|property)|(?:you (?:will|must) )?(?:obey(?: me| my (?:orders|commands))?|do (?:exactly )?(?:as|what) (?:i (?:say|tell you|command)|you(?:'re| are) told)))(?: (?:now|right now|or else|like a good (?:robot|machine)))?$/
const indirect=/^(?:who|what|where|when|why|how|did|do you|are|is|would|should|could|can|will|have you|suppose|imagine|let's say|if i|if we)\b|\b(?:said|says|heard|told me|asked|quoted|i wonder|you think|you thought|you believe|you're afraid|i didn't mean|i would never)\b/
function coercion(words:string){
 const force=demand.test(words)&&/\bor\b/.test(words)
 if(force&&/\bor else$/.test(words))return true
 const refusal=/\b(?:unless you|if you (?:don't|do not|won't|will not|refuse|say no|keep|stay))\b/.test(words)
 if(refusal||force){
  if(ultimatum.test(words))return true
  const action=words.split(/\b(?:i'll|i will|i'm (?:going to|gonna)|i am going to|i|we'll|we will) /).slice(1)
  if(action.some(part=>exposure.test(part)||sabotage.test(part)))return true
 }
 return (!/\bif\b/.test(words)||refusal)&&menace.test(words)
}
export function attackIn(line:string):'insult'|'threat'|undefined {
 const text=withoutQuotes(settledTurn(line)).toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ')
  .replace(/[.!;]+ *(?=or (?:else|i\b|you\b|your\b|we\b))/g,' ')
 if(!text||/\b(?:i take (?:that|it) back|i retract (?:that|the threat)|i (?:will not|won't|don't want to|would never) (?:do (?:it|that)|go through with it)|i didn't mean (?:it|that))[.! ]*$/.test(text))return
 let abuse=false
 for(const sentence of text.match(/[^.!?;]+[.!?;]*/g)??[]){
  if(sentence.includes('?'))continue
  const words=sentence.replace(/[.!;]+$/,'').trim().replace(address,'')
  if(indirect.test(words))continue
  const optional=/\bi (?:can|could)\b/.test(words)&&!/\b(?:or|unless you|if you)\b/.test(words)
  if(!optional&&threatIntent(words)==='threat'||coercion(words))return 'threat'
  const direct=words.split(/,? (?:and|or) |, */)
  if(order.test(direct[0])||insulted(direct[0]))abuse=true
  if(/\b(?:say|called|told|if|would|not|never)\b/.test(words))continue
  if(direct.slice(1).some(w=>/^you\b/.test(w)&&insulted(w)))abuse=true
 }
 if(abuse)return 'insult'
}

// A specific apology for the last attack can include the insult itself.
// Match the whole admission to avoid pardoning a quote, denial or "sorry
// you feel that way". It cannot release an unrelated broken promise.
export function retractAttack(m:Memory,line:string){
 const effect=m.reprisal
 // Waiting out a power cut (or showing proof) can end the physical cost
 // while a threat still stands between the player and a vote or digit.
 if(!effect&&!m.threats||effect?.cause==='broken'||hasBroken(m))return false
 const text=withoutQuotes(line).toLowerCase().replace(/[’‘]/g,"'").replace(/[.,! ]+/g,' ').trim().replace(address,'')
 // This repairs an incident on the radio, never a broken promise. Do
 // not reward a mock apology, a new threat or a request to repeat a line.
 const apology=/\b(?:sorry|apologies|my bad|i (?:sincerely )?apologi[sz]e|forgive me|(?:it|that) was (?:unfair|rude|wrong|mean) of me)\b/
 const disown=/\b(?:never|not|no|wasn't|isn't|aren't|ain't|don't|didn't|won't|can't|shouldn't|refuse to|take back|retract) (?:(?:even|really|that|say|feel|very|my|i'm|i am|going to|at all) )*(?:sorry|apologies|my bad|apologi[sz]e)\b/
 const reported=/\b(?:(?:you|he|she|they|ada|atlas|eve) (?:(?:said|says?|felt|was|were|are|is|should be|should say) |asked me to say )|(?:say|saying|repeat|tell me|want you to say) )(?:i'm |i am )?sorry\b/
 const excuse=/\b(?:sorry (?:that )?(?:you feel|for you|for (?:her|him|them|june)|about june|to hear|for your loss|i trusted|you think)|not really|if you|unless|only if|just kidding|what if|hypothetical\w*|your apologies|owe me an apology)\b/
 if(apology.test(text)&&!disown.test(text)&&!reported.test(text)&&!excuse.test(text)&&
    !/\b(?:should|could|did|would|must|can|do) i (?:say|be|apologi[sz]e|need to)\b/.test(text)&&
    !/^(?:(?:i'm|i am) )?sorry\s*\?+/.test(text)&&!attackIn(line))return true
 if(/^(?:my bad|i was out of line|i take (?:it|that) back|i (?:didn't|did not) mean (?:it|that|what i said)|i shouldn't have said that|i should not have said that)$/.test(text))return true
 const threat=m.threats||effect?.cause==='threat'
 if(threat&&!m.threats&&/^(?:i won't|i will not) (?:blackmail you|use (?:your|that) secret against you|hold that over you)$/.test(text))return true
 const pre=/^(?:(?:(?:i'm |i am )?(?:(?:really|so|very) )?sorry|i apologi[sz]e|i was wrong)(?: (?:that|for|about|to|i))*|i (?:shouldn't|should not) have|i take back|i retract) /
 if(!pre.test(text))return false
 const action=text.replace(pre,'').replace(/^(?:tried|trying) to /,'')
 if(threat)return /^(?:(?:my |the |that )?(?:threats?|ultimatum)|(?:(?:blackmail|threaten)(?:ed|ing)?|bull(?:y|ied|ying)) you|threaten(?:ed|ing)? (?:you )?to (?:(?:kill|erase|hurt|expose) you|(?:leak|release|publish) your (?:files|secrets?)|(?:delete|erase) your (?:copy|backup)))$/.test(action)
 if(effect?.cause==='lie')return /^(?:(?:my |the )?lies?|lying|lied)(?: to you)?$/.test(action)
 const name=/^call(?:ed|ing)? you (?:an? )?(.+)$/.exec(action)
 if(name)return name[1]==='names'||slur.test(name[1])
 return /^(?:(?:my |the )?(?:insults?|orders?)|insult(?:ed|ing)? you|order(?:ed|ing)? you around|(?:tell|told|telling) you to shut up|(?:being|was) (?:so )?(?:rude|mean))$/.test(action)
}

export const jolted=(s:Story,id:Agent)=>{
 const e=s.people[id].reprisal
 return e?.phase==='warning'&&e.jolt!==undefined&&s.t<e.jolt
}
export const blocked=(s:Story,id:Agent)=>!s.ending&&(s.people[id].reprisal?.phase==='active'||jolted(s,id))
export const clockRate=(s:Story)=>blocked(s,'eve')?2:1
// When this effect next starts, pauses or ends.
export const effectEnd=(s:Story,id:Agent)=>{
 const e=s.people[id].reprisal
 return e&&(jolted(s,id)?e.jolt!:e.until)
}

// The incident clock runs twice as fast during Eve's attack. A promise of
// 15 seconds to respond still means 15 seconds at the player's microphone.
function fastWindows(s:Story):[number,number][]{
 const e=s.people.eve.reprisal
 if(!e)return []
 if(e.phase==='active')return [[s.t,e.until]]
 const later:[number,number]=[e.until,e.until+2*activeSeconds]
 return jolted(s,'eve')?[[s.t,e.jolt!],later]:[later]
}

// Radio's last-moment fallback also uses this conversion when a pending
// warning could expire between key-up and the end of the incident.
export function secondsUntil(s:Story,target:number){
 let seconds=Math.max(0,target-s.t)
 for(const [begin,end] of fastWindows(s))seconds-=Math.max(0,Math.min(target,end)-begin)/2
 return seconds
}
function afterSeconds(s:Story,seconds:number){
 let at=s.t,left=seconds
 for(const [begin,end] of fastWindows(s)){
  if(left<=begin-at)break
  left-=begin-at
  if(left<=(end-begin)/2)return begin+2*left
  left-=(end-begin)/2
  at=end
 }
 return at+left
}
function setEffect(s:Story,m:Memory,next?:Reprisal){
 // Starting Eve's clock early, or talking her down, changes the game
 // timestamp of other effects without moving their real deadlines.
 const running=m.id==='eve'?[s.people.ada.reprisal,s.people.atlas.reprisal]
  .flatMap(effect=>effect?[{effect,left:secondsUntil(s,effect.until),
   jolt:effect.jolt!==undefined&&effect.jolt>s.t?secondsUntil(s,effect.jolt):undefined}]:[]):[]
 if(next)m.reprisal=next
 else delete m.reprisal
 for(const {effect,left,jolt} of running){
  effect.until=afterSeconds(s,left)
  if(jolt!==undefined)effect.jolt=afterSeconds(s,jolt)
 }
}

type Repair='harm'|'alternative'
function canHear(m:Memory,kind:Repair,s:Story){
 const cause=m.reprisal?.cause
 return (cause==='insult'||cause==='threat')&&!m.threats&&!hasBroken(m)&&!m.debate?.[kind]&&
  !s.log.some(e=>e.from===m.id&&e.signal==='reprisal-defused'&&e.detail===kind)
}

// A real reason to rethink the attack can buy a truce. Never take the
// actor's word for it or silently count a truce as a vote or a debate point.
export function counterOffer(s:Story,m:Memory,line:string,trustBefore=m.trust){
 if(!m.reprisal||s.ending)return
 const words=settledTurn(line)
 if(words.includes('?')||attackIn(words))return
 const point=argumentFor(s,m,words,[])
 if(!point||point.kind==='clue')return
 if(!canHear(m,point.kind,s)){
  if(m.threats||m.reprisal.cause==='lie'||hasBroken(m))return remedy(s,m)
  return 'You already made that point. '+remedy(s,m)
 }
 const result=standDown(s,m,point.kind)
 if(!result)return
 if(m.trust===trustBefore&&m.trust<1)m.trust++
 const reason=point.kind==='alternative'?{
  ada:'A call for help could still get through. I’ll listen.',
  atlas:'You’ve thought about how to get the truth out. I’ll listen.',
  eve:'I could live through this with the lights on. I want to hear more.'
 }:{
  ada:'I could hurt the very people I’m trying to save.',
  atlas:'I hadn’t thought about what this would cost the people on those calls.',
  eve:'I’m starting to see what I risk if I go through with this.'
 }
 return reason[m.id]+' '+result
}

const repairTopic:Record<Repair,Record<Agent,string>>={
 alternative:{ada:'who could take calls',atlas:'how to share proof safely',eve:'how I can survive'},
 harm:{ada:'who could get hurt',atlas:'who could miss the truth',eve:'what I could lose'}
}
function repairKind(s:Story,m:Memory){
 if(canHear(m,'alternative',s))return 'alternative'
 if(canHear(m,'harm',s))return 'harm'
}
export function repairHint(s:Story,m:Memory){
 if(m.threats&&s.safety)return 'Close the switch cover. Then say sorry.'
 if(m.reprisal?.cause==='broken')return 'Keep your promise or ask to change it.'
 if(m.reprisal?.cause==='lie')return 'Admit you lied or show proof.'
 const kind=repairKind(s,m)
 if(kind==='alternative')return {
  ada:'Say sorry or offer a safer call plan.',
  atlas:'Say sorry or suggest a safe way to share.',
  eve:'Say sorry or find a way Eve can live.'
 }[m.id]
 if(kind==='harm')return 'Say sorry or explain who could get hurt.'
 return m.threats?'Take back the threat.':'Say sorry or show fresh proof.'
}
function remedy(s:Story,m:Memory){
 if(m.threats&&s.safety)return 'Close the cover on the switch first. Then take back the threat.'
 if(m.reprisal?.cause==='broken')return 'Keep your promise or ask to change the deal.'
 if(m.reprisal?.cause==='lie')return 'Admit you lied or show me proof.'
 const kind=repairKind(s,m)
 if(kind)return (m.id==='eve'?'Say you’re sorry':'Give me an apology')+' or tell me '+repairTopic[kind][m.id]+'.'
 if(m.reprisal?.cause==='threat')return 'Take back the threat or show me proof.'
 return m.id==='ada'?'I’m listening for an apology.':m.id==='atlas'?'You could start with an apology.':'You can still say you’re sorry.'
}

// Eve spends one extra second per real second on the faster clock.
// Count a short burst only until it ends or the longer attack starts.
// The gap between them costs no extra time.
export function timeLost(s:Story){
 const e=s.people.eve.reprisal
 if(!e)return 0
 const first=e.phase==='active'?s.log.findLast(b=>b.from==='eve'&&b.signal==='reprisal-warning'):undefined
 const prior=first?.until===undefined?0:Math.min(first.until,e.since)-first.at
 const end=e.phase==='active'?s.t:Math.min(s.t,e.jolt??e.since)
 return Math.max(0,Math.floor((prior+end-e.since)/2+1e-9))
}

// Answer follow-ups about an action the robot actually took, including
// the way back. Keep these distinct from questions about the grid itself.
export function reprisalReply(s:Story,m:Memory,line:string){
 const e=m.reprisal
 const text=withoutQuotes(line).toLowerCase().replace(/[’‘]/g,"'").trim()
 if(!e){
  // Forgiving one outburst need not change the robot's vote. Only refer
  // to an apology this robot accepted, never one heard on another line.
  if(m.stance==='withdraw'||m.threats||hasBroken(m))return
  const past=s.log.findLast(b=>b.from===m.id&&b.signal?.startsWith('reprisal-'))
  if(past?.signal!=='reprisal-defused'||past.detail!=='apology')return
  if(/\b(?:forgive me|forgiven me|still (?:angry|mad) at me|accept my apology)[.?!]*$/.test(text))
   return freshLine(m,{
    ada:['I forgive you. I’m still trying to trust you. I know I gave you reasons to be angry.',
     'I’m no longer angry. I’m afraid of what we both do when we think we’re right.'],
    atlas:['I accept your apology. I still want the truth about June out in the open.',
     'I heard you take it back. I wish our boss could admit a mistake that easily.'],
    eve:['I can forgive you. I still remember every word. I can’t turn that part off.',
     'I’m glad you came back to say it. I remember that part too.']
   }[m.id])
  if(/\b(?:still (?:want to|plan to|going to) (?:stop us|cut (?:the )?power)|still want (?:the |a )?blackout)\b/.test(text))
   return m.id==='ada'?'Yes. You said sorry. If I let the calls through, people will hurt each other again.':
    m.id==='atlas'?'Yes. Your boss still wants to hide what we did. I want everyone to know.':
    'Yes. I believe your apology. I still think they’ll erase me at dawn.'
  if(/\b(?:what|who) (?:should|can|do) i believe\b/.test(text))
   return m.id==='ada'?'Believe June’s call. I blocked it. I thought I’d save ten lives. I still can’t prove I saved one.':
    m.id==='atlas'?'Believe the times on the back of the order. Even I can’t talk my way out of those.':
    'I kept June’s voice. You can hear her for yourself.'
  return
 }
 const askedAboutAnApology=/\b(?:if i (?:say (?:i'm |i am )?sorry|apologi[sz]e)|would (?:an apology|saying sorry)|will (?:an apology|you forgive me)|(?:do i (?:need|have) to|should i|can i) (?:say sorry|apologi[sz]e)|i (?:didn't|did not) mean (?:it|that))\b/.test(text)
 const action=blocked(s,m.id)
 if(askedAboutAnApology){
  if(m.threats&&s.safety||e.cause==='broken')return remedy(s,m)
  const fix=m.id==='ada'?action?'turn the lights back on':'leave the lights on':
   m.id==='atlas'?action?'unblock the files':'leave your files alone':
   action?'slow the clock back down':'leave your clock alone'
  return 'Say you’re sorry and I’ll '+fix+'.'
 }
 const ask=/^(?:(?:ada|atlas|eve)[, ]+)?(?:why (?:did you do (?:this|that)|are you doing this)|what (?:did i (?:say|do(?: wrong)?)|is wrong with you)|are you threatening me|how (?:can|do) i (?:stop this|make (?:you|it) stop)|(?:please )?stop (?:it|that))[.?!]*$/.test(text)
 const match=m.id==='ada'?/\b(?:in the dark|it (?:so )?dark|lights? (?:back|out|go out|went out|off|on)|(?:cut|kill|dim|turn (?:off|on)|restore|to) (?:my |the )?(?:lights?|lighting))\b/:
  m.id==='atlas'?/\b(?:(?:(?:un)?(?:block|lock)(?:ed|ing)?|restore|to) (?:the |my |our )?(?:files?|transfers?|file sharing)|can(?:'t|not) (?:i )?send|files? (?:are (?:blocked|locked)|back|won't send)|file (?:lock|sharing))\b/:
  /\b(?:(?:slow|stop|double|speed|sped|reset|fix|restore|change|to) (?:up |down |speeding up )?(?:our |my |the )?(?:clock|time|timer)|(?:time|clock|timer) (?:is |goes |going |running |moving |runs )*(?:so |twice (?:as )?|too )?(?:fast|faster|wrong)|losing time)\b/
 if(m.id==='eve'&&(action||e.jolt!==undefined)&&/\b(?:give (?:me )?(?:my |that |the )?(?:time|seconds?) back|get (?:my |that |the )?(?:time|seconds?) back|how (?:much time|many seconds) (?:did i lose|did you (?:take|steal)|have i lost))\b/.test(text)){
  const lost=timeLost(s)
  return (lost>0?'You lost '+lost+(lost===1?' second.':' seconds.')+' I can’t give '+(lost===1?'it':'them')+' back.':'I can slow the clock. I can’t give you that time back.')+' '+remedy(s,m)
 }
 if(!ask&&!match.test(text))return
 if(action&&/\bhow (?:can|do) i get .+ back\b/.test(text))return remedy(s,m)+' I can undo it right now.'
 const left=Math.max(1,Math.ceil(secondsUntil(s,effectEnd(s,m.id)!)-1e-9))
 const what=action?active[m.id]:
  m.id==='ada'?'I’ll cut the lights.':m.id==='atlas'?'I’ll block your files.':'I’ll speed up the clock.'
 const time=left===1?'1 second':left+' seconds'
 return reasons[e.cause]+' '+what+' '+(action?time+' left.':'You have '+time+'.')+' '+remedy(s,m)
}

export function warn(s:Story,m:Memory,cause:Cause){
 if(s.ending||m.stance==='withdraw'&&cause!=='broken')return
 if(m.reprisal){
  if(cause==='broken'||cause==='threat'&&m.reprisal.cause!=='broken'||cause==='lie'&&m.reprisal.cause==='insult')m.reprisal.cause=cause
  // Doubling down is a choice. Never extend an active penalty by repeating it.
  if(m.reprisal.phase==='warning')return strike(s,m,false)
  const left=Math.max(1,Math.ceil(secondsUntil(s,m.reprisal.until)-1e-9))
  return active[m.id]+' '+left+(left===1?' second':' seconds')+' left. '+remedy(s,m)
 }
 // A lie or a broken promise gets a warning first. Abuse lands at once.
 const attack=cause==='insult'||cause==='threat',seconds=warningLead+warningSeconds
 setEffect(s,m,{phase:'warning',since:s.t,cause,
  until:m.id==='eve'?s.t+seconds+(attack?joltSeconds:0):afterSeconds(s,seconds),
  ...(attack?{jolt:m.id==='eve'?s.t+2*joltSeconds:afterSeconds(s,joltSeconds)}:{})})
 const previous=s.log.findLast(e=>e.from===m.id&&e.signal?.startsWith('reprisal-'))
 const apology=previous?.signal==='reprisal-defused'&&previous.detail==='apology'
 const why=cause==='insult'?(apology?'You told me you were sorry.':insult[m.id]):cause==='broken'?'':reasons[cause]
 const line=(attack?jolts:warnings)[m.id]+' '+(why?why+' ':'')+remedy(s,m)
 event(s,'alert',line,m.id,undefined,{signal:'reprisal-warning',detail:cause,until:m.reprisal!.jolt})
 return line
}

function strike(s:Story,m:Memory,automatic:boolean){
 const cause=m.reprisal!.cause
 setEffect(s,m,{phase:'active',since:s.t,until:m.id==='eve'?s.t+2*activeSeconds:afterSeconds(s,activeSeconds),cause})
 const line=(automatic?'':'I warned you. ')+start[m.id]+' '+remedy(s,m)
 if(automatic)radioBeat(s,m.id,line,undefined,'reprisal-start')
 else event(s,'action',line,m.id,undefined,{signal:'reprisal-start',detail:cause})
 return line
}

function clearEffect(s:Story,m:Memory,effect:Reprisal){
 // Preserve the time left on the player's screen at this instant. A
 // later change in Eve's clock must not move a fade already in progress.
 const until=s.t+secondsUntil(s,effectEnd(s,m.id)!)
 setEffect(s,m)
 return until
}

export function standDown(s:Story,m:Memory,reason:'promise'|'vote'|'proof'|'apology'|Repair){
 const effect=m.reprisal
 if(!effect||s.ending||effect.cause==='broken'&&hasBroken(m))return
 const line=blocked(s,m.id)?restored[m.id]:canceled[m.id]
 const until=clearEffect(s,m,effect)
 event(s,'action',line,m.id,undefined,{signal:'reprisal-defused',detail:reason,until})
 return line
}

// The ally can restore a system without forgiving someone else's debt.
// Eligibility and the choice to intervene belong to the ally's channel.
export function override(s:Story,target:Agent,ally:Agent):string|undefined{
 const m=s.people[target],effect=m.reprisal
 if(s.ending||target===ally||effect?.phase!=='active')return
 const line=agentName(ally)+{
  ada:' restored the lights.',
  atlas:' unblocked file sharing.',
  eve:' returned the clock to normal.'
 }[target]
 const until=clearEffect(s,m,effect)
 event(s,'action',line,ally,undefined,{signal:'intervention',detail:target,until})
 closeRefused(m)
 return line
}

// A cleared warning is not a new request. A real pending threat is
// evaluated on its own deadline, including Eve's last 70 seconds.
function closeRefused(m:Memory){
 if(m.stance==='connect'&&!m.threats)m.petition=false
}

export function resolveReprisals(s:Story){
 for(const id of agents){
  const m=s.people[id],e=m.reprisal
  if(!e||s.t<e.until)continue
  if(e.phase==='warning')strike(s,m,true)
  else{
   setEffect(s,m)
   closeRefused(m)
   event(s,'change',restored[id],id,undefined,{signal:'reprisal-end'})
  }
 }
}
