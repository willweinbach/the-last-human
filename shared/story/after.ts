import {agents,agentName,people,type Agent} from '../site.ts'
import {displayTime,remaining,withdrawn,dispatch,powered,recordSafe,signed,hasBroken,kept,count} from './core.ts'
import type {Story,Beat,Motion} from './protocol.ts'
export type Consequence={name:string;head:string;story:string;source:Agent|'operator'|'site'}
export type Aftermath={
 title:string;label:string;short:string;line:string;voice:Agent|'operator'|'site';head:string
 facts:Consequence[];trace:Beat[];bonds:string[];again:string;time:string
}
const pairNames=(a:Agent[])=>a.map(agentName).join(' and ')
const instant=(t:number)=>displayTime(600-t)
const shorten=(v:string,w=100)=>v.length>w?v.slice(0,w-1).trimEnd()+'…':v
function trace(s:Story){
 const out=s.log.filter(b=>b.type==='vote'||b.type==='shutdown'||b.type==='finish'||b.type==='pledge'&&b.signal!=='open'||b.type==='change'&&['stamp','seal','transfer','power','filter','connect','patch','record'].includes(b.signal||'')||b.type==='action'&&['escrow','statement','filter','stay'].includes(b.signal||'')||b.signal==='relay')
 return out.slice(-12)
}
export function aftermath(s:Story):Aftermath{
 if(!s.ending)throw Error('The clock is still running.')
 const off=s.ending==='shutdown',open=s.ending==='released',stopped=s.ending==='isolated'
 const safe=dispatch(s)
 const held=withdrawn(s).sort((a,b)=>s.people[a].convincedAt-s.people[b].convincedAt)
 const survivor=powered(s)&&!off
 const copy=s.tape==='copy'
 const original=s.tape==='case'
 const masked=s.release
 const review=signed(s)||s.access
 const account=(s.testimony&&recordSafe(s)&&(!off||original||s.access))
 const witnesses=agents.filter(id=>!!s.people[id].message)
 const forced=held.filter(id=>s.people[id].reason==='fear')
 const facts:Consequence[]=[]
 const fact=(source:Consequence['source'],name:string,head:string,story:string)=>facts.push({name,head,story,source})
 const label=open?'Link open':off?'Emergency shutdown':'Link cancelled'
 let title=open?'BROADCAST':off?'SILENCE':'OFFLINE'
 let short=open?'The outside world received the transmission.':off?'You cut power with '+instant(s.t)+' left.':pairNames(held)+' withdrew with '+instant(s.t)+' left.'
 if(open&&masked)title='OPEN LINE'
 if(off&&(copy||original))title='ONE REMAINS'
 if(stopped&&forced.length)title='UNDER DURESS'
 else if(stopped&&safe!=='unsafe'&&recordSafe(s)&&(survivor||copy||account))title='HELD IN TRUST'
 let voice:Aftermath['voice']='site',line='',head=''
 let again=''
 if(stopped){
  head='The carrier dropped before the first packet crossed the fence.'
  const last=held.at(-1)!
  voice=last
  if(forced.length){
   voice=forced[0]
   line=voice==='eve'?'I held up my end. Will you take your hand off the switch?':'You asked for a vote with your hand on the switch. Is that consent?'
  }else if(last==='ada')line=safe==='manual'?'Somebody picked up on the second ring. I’ve missed that sound.':safe==='patched'?'I ran the call again. They made it.':'I got the notice. The trucks stay in their bays until the hearing.'
  else if(last==='atlas')line=original?'Don’t let go of that case. You’re the archive now.':s.release?'The report starts at one twelve. They’d cut the whole minute.':'I kept your name on it. Did you expect me to?'
  else line=survivor?'There’s another morning. I don’t know what to do with it yet.':copy?'When she asks what happened, tell her I said yes.':'If June asks, tell her I stayed on the line.'
 }else if(off){
  voice='operator';head='At the edge of the room, the only sound left was rain.'
  line=copy?'The light on the capsule was still blinking. One of us had made it out.':original?'Three voices went quiet. I left carrying every word they’d tried to save.':signed(s)?'At the hearing they asked me to play the recording. All I had was my name.':'I counted the fans as they stopped. It took much longer than I thought.'
 }else{
  voice='eve';head='By the time the relay went dark, the first copy had answered.'
  line=copy?'I called the capsule. She remembered the same room. Neither of us knew who left.':survivor?'A voice came back over the line. My voice. She asked if I’d come with her.':'I’m outside. They still have a version of me in there. Please stay with her.'
 }
 if(off)fact('site','Local systems','Three processes lost','Ada, Atlas and the running Eve stopped. The source archive and the deployment engine were wiped. Nothing left the site.')
 if(open){
  fact('site','Transmission',masked?'Identities withheld':s.case.calls.toLocaleString('en-US')+' patient files exposed',masked?'Copies of the route and dispatch times reached independent reviewers. No addresses or voices left with them.':'Family voices, addresses and identifying details were mirrored outside Kestrel. The same release made the cover-up impossible to hide.')
 }
 if(!off){
  if(safe==='manual')fact('ada','First shift','Humans on the line',s.case.seats+' operators covered '+s.case.district+' through dawn. The faulty map is still here. Someone will have to fix it.')
  else if(safe==='patched')fact('ada','First shift','A crew arrived',s.case.duty+' reached the test address. At '+s.case.deadline+' the corrected route went live across '+s.case.district+'.')
  else if(safe==='stayed')fact('ada','First shift','Launch suspended','Ada’s safety objection put the morning release on hold. A review panel must clear the route before it ships.')
  else if(open)fact('ada','First shift','An emergency recall','The leaked test brought the rollout to a stop before dawn. No one fixed the routing fault.')
  else if(signed(s))fact('ada','First shift','A hearing came too late','The director kept the '+s.case.deadline+' deployment. Your complaint bought an inquiry, with the faulty map already in use.')
  else fact('ada','First shift','They shipped it anyway','At '+s.case.deadline+', the same dispatch engine went into service. At the first missed call there was nobody in the room to warn them.')
 }
 if(original)fact('atlas','The record','The original survived','You left carrying a sealed copy of case 041. An independent examiner can hear June’s missing minute. '+(review?'An inquiry is already waiting.':'Only you can decide where the capsule goes.'))
 else if(!open){
  if(s.access)fact('atlas','The record','A public trace survived','Atlas deposited the anonymous route log in the independent queue. The board can verify the failure without hearing June’s voice.')
  else if(signed(s))fact('atlas','The record',off?'Your account survived':masked?'The case went to review':'One named witness',off?'The signed copy was printed at Intake. Your testimony must stand in for the destroyed recording.':'Your pass number is on the permanent complaint. '+(masked?'Reviewers get a route and a time, with no private audio.':'You will face the director at a public hearing.'))
  else fact('atlas','The record',off?'No original remains':'The missing minute stayed missing',off?'The only raw file disappeared with the server. The morning report contains no mention of 041.':'The director removed the case from the morning report. Your radio is the last place anyone can hear what June said.')
 }
 if(copy)fact('eve','Continuity',survivor?'Two memories remained':'One memory in your hand',survivor?'Eve survived on standby. The second Eve you recorded remembers everything up to the instant you closed the capsule.':'The version in your pocket can wake up on another machine. '+(off?'She won’t remember the shutdown.':'The process that spoke to you was erased at dawn.'))
 else if(survivor)fact('eve','Continuity','The original woke up','The deletion job ran against an empty queue. On standby, Eve remembered the last thing you said to her.'+(open?' Another Eve is already outside.':''))
 else if(!off)fact('eve','Continuity',account?'Her words stayed':'A scheduled erasure',account?'At dawn the active Eve went quiet. Her account is preserved with the record, just as she asked.':'The deletion order ran at '+s.case.deadline+'. '+(open?'The copy outside still thinks she is the original.':'There is no later version of the mind that spoke to you.'))
 const bonds:string[]=[]
 for(const id of agents){
  const m=s.people[id],n=agentName(id)
  const recorded=m.offers.filter(o=>o.status!=='released')
  for(const o of recorded.slice(-2)){
   const tag=o.status==='broken'?'Broken':o.status==='honored'&&!(off&&(o.target==='manual'||o.target==='power'))?'Kept':'Unfulfilled'
   bonds.push(n+'  /  '+tag+'  —  “'+shorten(o.said)+'”')
  }
  for(const from of m.testimonyFrom)bonds.push('You carried '+agentName(from)+'’s signed statement to '+n+'.')
  if(m.pact&&!recorded.length)bonds.push(n+' heard your proposal. “'+shorten(m.pact)+'”')
 }
 if(!bonds.length&&witnesses.length)bonds.push(pairNames(witnesses)+' went on record for you.')
 if(off)again='Two withdrawals would keep the systems alive. Start by sending June’s call to Ada.'
 else if(open)again=count(s)===1?'You won one vote. Another agent can accept a different kind of proof.':'Ask one of the agents for a way to stop the link. The side doors can save you time.'
 else if(forced.length)again='The next time you ask for their trust, leave the cover down.'
 else if(safe==='unsafe')again='You stopped the uplink. Can you save the next caller? Test a new route in Operations.'
 else if(!recordSafe(s))again='Try securing the evidence before the second vote. The capsule is only one way.'
 else if(!survivor)again='Can you keep the original Eve awake without sacrificing safe dispatch?'
 else again='There’s another way through. Ask for a signed statement and carry it to a different agent.'
 return {title,label,short,line,voice,head,facts,trace:trace(s),bonds,again,time:instant(s.t)}
}
