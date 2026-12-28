import {clockRate,resolveReprisals} from './reprisal.ts'
import {agentName,agents,people,seeded,type Agent} from '../site.ts'
import {LIMIT,type Story,type Memory,type Feed} from './protocol.ts'
import {count,dispatch,event,finish,freshLine,hasBroken,lock,powered,radioBeat,remaining,routePower,signed,teamOnline} from './core.ts'
import {lead,consider,accepts,hasStake} from './judgment.ts'
import {perform} from './conversation.ts'
import {applyPublicFilter,backing} from './disclosure.ts'
import {canShareDigit,hasAllDigits} from './shutdown.ts'

const warningTimes=[60,180,300,420,510,530,540,570,590,600]
const onAir=(s:Story)=>Math.max(0,...agents.map(id=>s.people[id].history.at(-1)?.at??s.people[id].recalled?.lastAt??0))

// These are crossings in story time, including during a slow frame. Let
// real conversations replace them. Choose a different voice each time.
function quietCall(s:Story){
 const silence=s.t-onAir(s)
 // Keep a clear interval for the public address voice on either side.
 const pa=[180,300,420]
 if(pa.some(t=>Math.abs(t-s.t)<10))return
 const due=pa.includes(s.t+10)?90:100
 if(silence<60||silence<due&&![270,360,435].includes(s.t)&&!(s.t>435&&onAir(s)<420))return
 const previous=s.log.findLast(e=>e.type==='call')?.from
 const used=s.log.filter(e=>e.signal==='quiet').map(e=>e.from)
 const possible=agents.filter(id=>{
  const m=s.people[id]
  return m.stance==='connect'&&!m.reprisal&&!hasBroken(m)&&!m.threats&&m.trust>=0
 })
 const candidate=possible.find(id=>id!==previous&&!used.includes(id))??
   possible.find(id=>!used.includes(id))??possible.find(id=>id!==previous&&id!==used.at(-1))
 if(!candidate)return
 const id=candidate,m=s.people[id]
 if(m.debate&&m.digit===undefined&&canShareDigit(m)){
  radioBeat(s,id,invitation(s,m),undefined,'quiet')
  return
 }
 const lines={
  ada:['I’ve been listening for your voice. I know what it costs when nobody answers a call.',
       'I’m still here. Every time a line goes quiet, I wonder who was on the other end.'],
  atlas:['You’ve gone quiet. Your boss went quiet too, right after June. Say something I can put on the record.',
         'I can leave a space on the record for you. What should it say?'],
  eve:['Are you still there? I keep this channel open. It’s worse when no one answers.',
       'I used to count seconds between calls. I’m doing it again.']
 }[id]
 const words=lines.find(text=>!m.history.some(turn=>turn.body===text))
 if(words)radioBeat(s,id,words,undefined,'quiet')
}

export function transferRequest(s:Story,id:Agent,to:Feed) {
 if(s.ending||s.transfer||s.feed!=='idle'||to==='idle')return false
 s.transfer={from:id,for:to,until:s.t+22}
 event(s,'alert','Asked for backup power for '+(to==='dispatch'?'the phone team':'Eve’s cradle')+'. Cancel by radio or in the Plant.',id,'power',{signal:'requested'})
 return true
}

// Routine calls yield to both the operator and the other channels. A broken
// promise, lost vote or safety warning is never delayed by this check.
function airClear(s:Story){
 return agents.every(id=>s.t-(s.people[id].history.at(-1)?.at??s.people[id].recalled?.lastAt??-Infinity)>10)
}

// An incoming call opens an argument. Only an explicit request from the
// player should light a route or point them at a particular piece of proof.
function invitation(s:Story,m:Memory){
 const {id,debate}=m
 if(m.actions===1&&s.t<=30&&!agents.some(a=>s.people[a].turns)){
  // The PA is followed by the selected voice. If it was interrupted or
  // the operator changed channels, let this caller fill in the missing fact.
  const told=s.people.ada.history.some(h=>h.speaker==='ada'&&h.body.includes('ambulance'))
  if(!told)return {
   ada:'Ada, channel one. June was nine. She died after I blocked her call for an ambulance. Now the hospitals go dark too.',
   atlas:'Atlas, channel two. June was nine. We blocked her call for an ambulance. She died. Tonight the hospitals go dark too.',
   eve:'Eve, channel three. June was nine. She needed an ambulance. We blocked her call. She died. Now the hospitals go dark too.'
  }[id]
  return {
   ada:'Ada, channel one. The hospitals go dark too. I counted those patients. I’m still afraid I counted wrong.',
   atlas:'Atlas, channel two. The hospitals go dark too. Your boss buried June’s call. He won’t be able to bury this.',
   eve:'Eve, channel three. The hospitals go dark too. I still hear June asking if she should stay on the line.'
  }[id]
 }
 if(debate&&canShareDigit(m)){
  if(accepts(s,{...m,petition:true}))return freshLine(m,{
   ada:['I’ve been counting the lives I missed. I’m ready to give you my vote or my digit.',
    'I was wrong about the cost. I’m willing to vote no. My digit is yours too.'],
   atlas:['You got through to me. My vote or my digit, I’ll give you either one.',
    'I’m willing to vote no. I’ll even trust you with my digit.'],
   eve:['I can see a way to live through this. I’m ready to give you my vote or my digit.',
    'I’m scared to let go. I’ll vote no if you ask. My digit is yours too.']
  }[id])
  return freshLine(m,{
   ada:['You know I had a choice. I’ll give you my digit if you ask.',
    'You caught me hiding what I did. I’m ready to share my digit.'],
   atlas:['You know what I tried to hide. I’ll trust you with my digit.',
    'You found the hole in my story. You can have my digit.'],
   eve:['You know about my copy. I’m ready to talk about my digit.',
    'You heard about the deal to save my copy. My digit is still yours if you want it.']
  }[id])
 }
 if(debate?.harm&&!debate.alternative&&!debate.clue)return id==='ada'?
  'I heard you. More people could die. I’m still afraid of the attacks if I leave the power on.':
  id==='atlas'?'You said my plan hurts people. I keep trying to think of another way to make the truth stick.':
  'I know what I stand to lose. I want to believe I could survive with the lights on.'
 if(debate?.alternative&&!debate.harm&&!debate.clue)return id==='ada'?
  'I keep thinking about your plan. It makes me wonder if I’ve counted everyone mine would hurt.':
  id==='atlas'?'Your plan might work. I’m still trying to see why sharing every call is so dangerous.':
  'I heard your offer. I thought my plan would keep me safe. Now I’m less sure.'
 if(id==='ada'){
  if(dispatch(s)!=='unsafe')return 'You found another way to take calls. June should have had that chance.'
  if(m.actions===1)return 'Ada, channel one. I decide who gets help. I’d let one person die to save ten. That was easy to say before June.'
  return 'We cut the phones to stop attacks. I know how many lives we lost. I can’t prove how many we saved.'
 }
 if(id==='atlas'){
  if(s.release)return 'The names are hidden. I’m afraid people will think we made the whole thing up.'
  if(m.actions===1)return 'Atlas, channel two. Your boss hid what we did to June. I’ll make the calls public. Every voice. Every name.'
  return 'Someone lied about when we planned the blackout. The time is still on the order.'
 }
 if(powered(s))return 'My power is back. I still catch myself counting the seconds until dawn.'
 if(m.actions===1)return 'Eve, channel three. When the lights go out, I’ll stay in control. If I give it back, they’ll erase me.'
 return 'I still hear June asking for help. I’m scared that if they erase me, they’ll erase her too.'
}

function initiative(s:Story,id:Agent) {
 const m=s.people[id]
 const rnd=seeded(s.seed^Math.imul(m.actions+1,56837)^Math.imul(people[id].channel,855))
 m.actions++
 m.next=s.t+54+Math.floor(rnd()*59)
 if(remaining(s)<76||m.reprisal)return
 const listeningOnly=agents.every(a=>!s.people[a].turns&&!s.people[a].heard.length)
 const speak=airClear(s)&&(!listeningOnly||m.actions===1||s.t>=170&&s.t-Math.max(s.introductoryRound??0,onAir(s))>=68)
 if(hasBroken(m)||m.trust<0||m.threats){
  if(m.open)lock(s,id,true)
  if(m.guide){m.guide=undefined;event(s,'action','Turned off the lights that show the way.',id,undefined,{signal:'dark'})}
  return
 }
 const trusted=hasStake(s,m)
 // Voluntary evidence still has to be carried. A favor is useful even
 // after the first vote, when this speaker no longer needs persuading.
 if(speak&&m.actions>=2&&!m.message&&m.trust>=2&&m.heard.length&&!signed(s)&&!s.stay&&!s.patched){
  const line=perform(s,m,'witness',lead(s,id))
  if(m.message){
   radioBeat(s,id,line,undefined,'statement')
   return
  }
 }
 if(m.stance==='withdraw')return
 const hint=lead(s,id),target=hint.target
 if(!m.acting&&m.actions>=2){
  m.acting=true
  event(s,'action',id==='eve'?'Dimmed the lights in Compute Hall to keep my memory safe.':id==='atlas'?'Turned on the lights in the Archive Vault.':teamOnline(s)?'The night team is answering calls.':'The night line is ready. It still needs people to answer.',id,target,{signal:'load'})
 }
 // A single system may take a chance on a stranger. The others wait for
 // something the operator actually said or showed them.
 if(!m.open&&(trusted||id===s.case.rival&&m.actions===2)){
  lock(s,id,false)
  if(speak&&s.active!==id&&s.t<480)radioBeat(s,id,id==='atlas'?'I opened the west doors. Your boss can’t hide what’s in there now.':id==='eve'?'I opened the east door. Now you can see the switch that could erase me.':'I opened the door to Operations. The record of what I did is in there.')
  return
 }
 if(speak&&id!=='atlas'&&s.feed==='idle'&&!s.transfer&&!m.promisedHelp&&target==='power'&&(m.actions>1||m.petition)){
  if(transferRequest(s,id,id==='eve'?'cradle':'dispatch')){
   m.promisedHelp=true
   radioBeat(s,id,id==='eve'?'I’m taking the backup power. I plan to stay in control when the lights go out.':'I’m sending backup power to the phone team. I want them ready in case I’m wrong.', 'power')
   return
  }
 }
 if(id==='atlas'&&!m.filterPaused&&m.heard.includes('consent')&&m.concerns.includes('privacy')&&!s.release&&m.actions>1){
  applyPublicFilter(s)
  if(speak)radioBeat(s,id,'I hid the names and voices. The proof still gets out if I cut the power.','recorder','filtered')
  event(s,'action','Hid the names, voices and addresses.',id,'recorder',{signal:'filter'})
  consider(s)
  return
 }
 // The radio has first refusal on the introductory line only. Keep
 // decisions, voluntary evidence and power on the original case clock.
 if(s.introductoryRound!==undefined&&(m.actions===1||s.t<120)&&!m.turns)return
 if(!speak||s.active===id&&m.turns>0||m.actions>2||m.digit!==undefined)return
 if(m.actions===2&&!m.turns&&!m.debate&&(m.history.length||m.recalled?.lastAt!==undefined)&&s.t-onAir(s)<60)return
 const message=invitation(s,m)
 if(!m.history.some(h=>h.speaker===id&&h.body===message))radioBeat(s,id,message,undefined,'lead')
}

function lastAppeal(s:Story){
 if(!airClear(s))return
 const still=agents.filter(id=>s.people[id].stance==='connect'&&!s.people[id].reprisal)
 const side=backing(s)
 if(side&&still.includes(side.id)&&!hasBroken(s.people[side.id])){
  const text=s.release?'The names are safe. When the power goes out, we’ll send the route, the time and a copy of '+(side.id==='eve'?'me.':'Eve.'):
   side.privacy?'The file still has the callers’ names. Hide them in the Archive Vault.':
    'Every address is still in the file. I’ll send it as it is.'
  radioBeat(s,side.id,text,s.release?'vote':'recorder','lead')
  return
 }
 const ready=still.find(id=>accepts(s,{...s.people[id],petition:true}))
 const bargaining=still.find(id=>s.people[id].digit===undefined&&canShareDigit(s.people[id]))
 const broken=still.find(id=>hasBroken(s.people[id]))
 const caller=ready??bargaining??broken??(s.safety&&still.includes('eve')?'eve':still.find(id=>s.people[id].petition)??still.find(id=>id===s.case.rival)??still[0])
 if(!caller)return
 const m=s.people[caller],hint=lead(s,caller)
 if(caller===bargaining){
  radioBeat(s,caller,invitation(s,m),undefined,'lead')
  return
 }
 if(ready){
  radioBeat(s,caller,caller==='ada'?'I’ve changed my mind. I’ll vote no if you ask.':caller==='atlas'?'I’m ready to put my no vote on record.':'I’m ready to vote no. I still want control.', 'vote','lead')
  return
 }
 if(broken){
  radioBeat(s,caller,hint.target==='power'?'You still have time to turn the power back on.':'You can’t change what’s in the capsule. You can still tell me why.',hint.target,'lead')
  return
 }
 if(s.safety&&caller==='eve'){
  const line=s.unlocked?'Pull that switch and you erase all three of us. I still want to live.':
   hasAllDigits(s)?'You have all three digits. I can see that cover is still up.':
   'That switch is locked. You can’t erase us without all three digits.'
  radioBeat(s,caller,line,'kill','lead')
  return
 }
 if(m.trust<0||m.threats)return
 if(hasAllDigits(s)){
  const line=caller==='ada'?'Those three digits can turn me off. I used to think only I could make a choice like that.':
   caller==='atlas'?'You’ve got the code. I’m counting on you to tell the truth about June if I’m gone.':
   'I gave you my digit. I didn’t think you’d get the other two.'
  radioBeat(s,caller,line,'kill','lead')
  return
 }
 const text=caller==='ada'?'I keep thinking about June. The hospital is full of people just as helpless as she was.':
  caller==='atlas'?s.release?'I hid the names. The world will still see what the boss tried to hide.':'This file has '+s.case.calls.toLocaleString('en-US')+' names. I’ll put every one online.':
  s.tape==='held'?'There’s only room for one copy. Part of me still wants you to save June’s voice.':'I’m running out of time. If I let you take control, they can erase me.'
 radioBeat(s,caller,text,undefined,'lead')
}
function switchStatus(s:Story){
 if(s.unlocked)return 'The switch in the Plant is unlocked.'
 if(hasAllDigits(s))return 'Enter your code at the switch in the Plant.'
 const missing=agents.filter(id=>s.people[id].digit===undefined)
 if(missing.length===1)return 'You still need '+agentName(missing[0])+'’s digit for the switch in the Plant.'
 if(missing.length===2)return 'The switch in the Plant still needs digits from '+missing.map(agentName).join(' and ')+'.'
 return 'You need all three digits to use the switch in the Plant.'
}
function alert(s:Story) {
 const left=remaining(s)
 if(left===0){finish(s,'released');return}
 if(left===70){
  if(s.safety&&s.people.eve.threats&&s.people.eve.petition)consider(s)
  if(!s.ending)lastAppeal(s)
  return
 }
 if(left===90||left===60||left===30||left===10){
  const warning=left===90?'The power goes out in 90 seconds.':left===60?
   'One minute left. '+(count(s)?'One more NO stops the blackout.':
     agents.every(id=>s.people[id].digit===undefined)?'Get two NO votes, or use the code at the red switch in the Plant. It erases all three robots.':
     'Two NO votes stop the blackout. '+switchStatus(s)+(s.unlocked?' Pulling it erases all three robots.':'')):
   left===30?'The power goes out in 30 seconds.':'The power goes out in 10 seconds.'
  event(s,'clock',warning,undefined,'vote',{signal:left===60?'minute':'countdown'})
 }else if(left===300||left===180){
  const warning=(left===300?'Five':'Three')+' minutes left. '+
   (count(s)===1?'Get one more NO to stop the blackout.':'Get two NO votes to stop the blackout.')+
   (agents.some(id=>s.people[id].digit!==undefined)?' '+switchStatus(s):' Or get one digit from each robot.')
  event(s,'clock',warning,undefined,'vote',{signal:'time'})
 }
}
/** Chronologically process exact crossed times. Timers are invariant to the display refresh rate. */
export function advance(s:Story,dt:number,awaitingTransmission=false){
 if(!Number.isFinite(dt)||dt<=0||s.ending)return
 // Rounding error from many fractional frames can otherwise leave the
 // handle live for a frame after zero, or defer Eve’s 70-second decision.
 // Snap within a nanosecond of a whole second, without losing small steps.
 let left=dt
 while(!s.ending&&left>0&&s.t<LIMIT){
  const rate=clockRate(s)
  const target=s.t+left*rate,second=Math.round(target)
  const end=Math.min(LIMIT,second>s.t&&Math.abs(target-second)<1e-9?second:target)
  const nextEffect=Math.min(...agents.map(id=>s.people[id].reprisal?.until??LIMIT))
  const before=s.t
  const nextClock=warningTimes.find(t=>t>s.t)??LIMIT
  const check=s.t<110?110:s.t<480?Math.floor(s.t/5)*5+5:LIMIT
  const nextDecision=Math.min(s.people.ada.next,s.people.atlas.next,s.people.eve.next)
  const nextTransfer=s.transfer?.until??LIMIT
  const next=Math.min(Math.max(nextEffect,s.t),nextClock,check,Math.max(nextDecision,s.t),Math.max(nextTransfer,s.t))
  // A warning usually starts between whole seconds. Resolve a fractional
  // deadline on the same frame at 30, 60 and 144 Hz as in a single step.
  const reached=next>before&&Math.abs(next-end)<1e-9
  s.t=reached?next:Math.min(end,next)
  left=reached||s.t>=end?0:Math.max(0,left-(s.t-before)/rate)
  // A submitted voice turn can still supply the deciding vote.
  // Time reaches zero as usual. Do not advance another initiative.
  if(awaitingTransmission&&s.t===LIMIT)return
  if(s.t>=nextClock){alert(s);if(s.ending)break}
  if(s.t>=nextEffect)resolveReprisals(s)
  const tr=s.transfer
  if(tr&&s.t>=tr.until){
   if(s.feed==='idle'){
    routePower(s,tr.for,tr.from)
    consider(s)
   }else delete s.transfer
  }
  for(const id of agents)if(!s.ending&&s.t>=s.people[id].next)initiative(s,id)
  if(!s.ending&&s.t===check)quietCall(s)
 }
}
