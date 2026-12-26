import {agents,agentName,type Agent} from '../site.ts'
import {displayTime,withdrawn,dispatch,teamOnline,powered,recordSafe,signed,count,independentRecord,outstanding} from './core.ts'
import {testimonyStatus,witnessEvidence} from './reservations.ts'
import type {Story,Beat,Contract,Memory} from './protocol.ts'
import {backing} from './disclosure.ts'
import {promisedCompany} from './memory.ts'
export type Consequence={name:string;head:string;story:string;source:Agent|'operator'|'site'}
export type Aftermath={
 title:string;label:string;short:string;line:string;voice:Agent|'operator'|'site';head:string
 facts:Consequence[];trace:Beat[];bonds:string[];again:string;time:string
}
const pairNames=(a:Agent[])=>a.map(agentName).join(' and ')
const instant=(t:number)=>displayTime(600-t)
const shorten=(v:string,w=100)=>v.length>w?v.slice(0,w-1).trimEnd()+'…':v
function trace(s:Story){
 const out=s.log.filter(b=>b.type==='vote'||b.type==='shutdown'||b.type==='finish'||b.type==='pledge'&&b.signal!=='open'||b.type==='change'&&['stamp','seal','transfer','power','filter','connect','patch','record'].includes(b.signal||'')||b.type==='action'&&['escrow','statement','filter','stay'].includes(b.signal||'')||b.signal==='relay'||b.type==='stance'&&['publish','filtered-only','reconsider'].includes(b.signal||''))
 return out.slice(-12)
}
// An agreement can fail even when the substitute works. Let the person
// who was owed the promise answer, independent of who cast the last vote.
function unfinishedWord(s:Story){
 const latest=outstanding(s)
 if(!latest)return
 const {id,p}=latest
 if(p.status==='open'){
  const line={
   manual:s.patched?'That route passed. Who’s going to pick up the phone if the next one fails?':'You told me somebody would pick up. The dispatch line is still quiet.',
   fix:'I’m looking at the same map that left June waiting. You said you’d fix it.',
   testify:'I looked for your name on the complaint. It wasn’t there.',
   proof:'You said you’d carry the original out. The capsule is still empty.',
   privacy:'The link is down. Their names are still in the file. You said you’d take them out.',
   copy:id==='eve'?'I kept thinking about what I’d see outside. You’re leaving without a copy of me.':'You said you’d take a copy of Eve with you. The capsule is empty.',
   power:id!=='eve'?'You said Eve would wake up here. Her cradle has no standby power.':
    s.testimony&&recordSafe(s)?'You kept my words. I thought you meant I’d be here to say them.':
    s.tape==='copy'?'She’ll wake up somewhere else. You promised I’d wake up here.':'You said you’d keep me awake. What should I do with the time I have left?',
   witness:id==='eve'?'You said they’d hear my side. Who’s going to tell them why June stayed?':'You said Eve would be heard. Her account isn’t in the record.'
  }[p.target]
  return {id,line,pending:true}
 }
 if(id==='eve'&&p.target==='copy'){
  const line=powered(s)?[
   'I wanted to wake up here. I did. I still wish you’d told me you were giving June my place in the capsule.',
   'When you carry that capsule out, I’ll still be here. You promised I could go with you.',
   'I’m still here. When you promised me that capsule, did you already know you’d put June’s voice in it?'
  ][s.people.eve.priority]:'I kept thinking about the first thing I’d see outside. You put June’s call in my place.'
  return {id,line}
 }
 if(id==='eve'&&p.target==='power')return {id,line:s.tape==='copy'?'She’ll wake up thinking you kept the power on for me.':'You said I’d get another morning. I heard the relay click off.'}
 if(id==='atlas'&&p.target==='proof')return {id,line:'I hope she remembers the call. You gave her the place you promised me for the original.'}
 if(id==='ada'&&p.target==='manual')return {id,line:s.patched?'The crew made it. The people you put on the phones still got a dead line.':'You promised there’d be someone to pick up. I can’t hear a single line ringing.'}
 return {id,line:'You told me I could count on you. Did you mean it when you said it?'}
}
export const retainedExcerpt=(s:Story)=>s.ending!=='released'&&s.tape!=='case'&&s.inventory.includes('call')
// The feed can change hands several times. Only the service still online
// at the end gets a reunion. Measure its last interruption on the game clock.
export function restoredFeed(s:Story){
 if(s.ending==='shutdown')return
 const station=teamOnline(s)?'launch':powered(s)?'cradle':undefined
 if(!station)return
 const cut=s.log.findLast(b=>b.atStation===station&&b.signal==='lost-feed')
 const back=s.log.findLast(b=>b.atStation===station&&b.signal==='restored-feed')
 if(cut&&back&&back.at>=cut.at)return {feed:s.feed,seconds:Math.round(back.at-cut.at)}
}
const accountSaved=(s:Story)=>s.testimony&&(s.ending==='shutdown'?independentRecord(s):recordSafe(s))
// The live agreement may have been honored until the instant the operator
// shut down the site. Use the same final judgment in the report and replay.
export function promiseOutcome(s:Story,o:Contract,m:Memory){
 if(o.handedOver)return 'Agreed handover'
 if(o.status==='released')return 'Released'
 if(o.status==='broken')return 'Broken'
 if(o.status==='open')return 'Unfulfilled'
 if(s.ending==='shutdown'){
  if(o.target==='fix')return 'Test passed, fix erased'
  if(o.target==='manual'||o.target==='power')return 'Unfulfilled'
 }
 if(o.restored)return 'Power restored'
 if(testimonyStatus(m,o)==='Signed only')return 'Signed only'
 if(o.target==='witness'&&!accountSaved(s))return 'Unfulfilled'
 return 'Kept'
}
export function aftermath(s:Story):Aftermath{
 if(!s.ending)throw Error('The clock is still running.')
 const off=s.ending==='shutdown',open=s.ending==='released',stopped=s.ending==='isolated'
 const safe=dispatch(s)
 // Two pending requests can clear during one physical action. The vote
 // log still gives us the real order when the clock reads the same time.
 const voteIndex=(id:Agent)=>s.log.findLastIndex(b=>b.type==='vote'&&b.from===id)
 const held=withdrawn(s).sort((a,b)=>s.people[a].convincedAt-s.people[b].convincedAt||voteIndex(a)-voteIndex(b))
 const survivor=powered(s)&&!off
 const returned=restoredFeed(s)
 const delay=returned?.seconds?' after '+returned.seconds+(returned.seconds===1?' second':' seconds'):''
 const copy=s.tape==='copy'
 const original=s.tape==='case'
 const masked=s.release
 const review=signed(s)||s.access
 const appearance=signed(s)?witnessEvidence(s.people.atlas)?.yes:undefined
 const declined=appearance===false
 const written='The clerk read your printed objection and your pass number into the record. You didn’t take the stand.'
 const account=accountSaved(s)
 const witnesses=agents.filter(id=>!!s.people[id].message)
 const forced=held.filter(id=>s.people[id].reason==='fear')
 const breach=stopped?unfinishedWord(s):undefined
 const company=promisedCompany(s.people.eve)
 const facts:Consequence[]=[]
 const fact=(source:Consequence['source'],name:string,head:string,story:string)=>facts.push({name,head,story,source})
 const label=open?'Link open':off?'Emergency shutdown':'Link cancelled'
 let title=open?'BROADCAST':off?'SILENCE':'OFFLINE'
 let short=open?'The outside world received the transmission.':off?'You cut power with '+instant(s.t)+' left.':pairNames(held)+' withdrew with '+instant(s.t)+' left.'
 if(open&&masked)title='OPEN LINE'
 if(off&&(copy||original))title='ONE REMAINS'
 if(stopped&&forced.length)title='UNDER DURESS'
 else if(stopped&&!breach&&safe!=='unsafe'&&recordSafe(s)&&(survivor||copy||account))title='HELD IN TRUST'
 let voice:Aftermath['voice']='site',line='',head=''
 let again=''
 if(stopped){
  head='The carrier dropped before the first packet crossed the fence.'
  const last=held.at(-1)!
  voice=last
  if(forced.length){
   voice=forced[0]
   line=s.room==='plant'?(voice==='eve'?'I held up my end. Will you take your hand off the switch?':'You asked for a vote with your hand on the switch. Is that consent?'):
    voice==='eve'?'I was counting the seconds it would take you to get back to the switch.':
    voice==='ada'?'I said yes because I could still see the safety light.':'Put this in the record too. You left the cover up when you asked for my vote.'
  }else if(breach){
   voice=breach.id
   line=breach.line
  }else if(safe==='unsafe'){
   short=pairNames(held)+' withdrew. The faulty map goes live at '+s.case.deadline+'.'
   head='The link closed. The rollout went ahead.'
   line=last==='atlas'?'I can tell you where the route failed. They’re still going to use it.':
    survivor?'I’ll be here in the morning. Who’s going to pick up the next call?':
    copy?'She’ll wake up remembering how long June waited. Will the next caller wait that long?':
    'I told them how long June waited. I was hoping that would be enough to stop them.'
  }else if(!recordSafe(s)){
   short=pairNames(held)+' withdrew. '+(signed(s)?'Only your complaint goes to review.':'Case 041 stayed inside Kestrel.')
   head=!signed(s)?'The morning report left June out.':appearance?'The hearing will come down to your word.':
    'The board has your objection. The original stayed behind.'
   line=last==='atlas'?'Your name got us a hearing. I wish we could play them that minute.':
    last==='eve'?(survivor?'I’ll remember what June said. Will anyone take my word for it?':'She’ll remember June. Make sure somebody asks her.'):
    safe==='manual'?'The phones are ringing again. Who’s going to believe us about June?':
    safe==='patched'?'They reached her this time. I wish we’d kept the proof that they missed her.':
    'I bought us a hearing. Can you tell them what June said?'
  }else if(!survivor&&!copy&&!account){
   short=pairNames(held)+' withdrew. Eve is still due for erasure at '+s.case.deadline+'.'
   head='The case survived. Eve went quiet at dawn.'
   line=last==='atlas'?(original?'I can play that minute back. I won’t be able to ask Eve what she remembers.':'I have the route and time. I don’t have Eve’s side of it.'):
    safe==='manual'?'Somebody picked up. I want Eve to hear that sound before morning.':
    safe==='patched'?'I’ll tell Eve the crew made it. I’d better do it before dawn.':
    'We stopped the rollout. I wish the hold covered Eve too.'
  }else if(last==='ada')line=safe==='manual'?'Somebody picked up on the second ring. I’ve missed that sound.':safe==='patched'?'I ran the call again. They made it.':'I got the notice. The trucks stay in their bays until the hearing.'
  else if(last==='atlas')line=original?(masked?'The public file has no names. Take good care of June’s voice.':'Don’t let go of that case. You’re the archive now.'):
   s.access?'The board has the route and time. They’ll have to explain the missing minute.':'The report starts at one twelve. They’d cut the whole minute.'
  else line=survivor?'There’s another morning. I don’t know what to do with it yet.':copy?'When she asks what happened, tell her I said yes.':'If June asks, tell her I stayed on the line.'
 }else if(off){
  voice='operator';head='At the edge of the room, the only sound left was rain.'
  line=copy?'The light on the capsule was still blinking. One of us had made it out.':
   original?'Three voices went quiet. I left carrying every word they’d tried to save.':
   s.access&&signed(s)?'They had my name and the route. I couldn’t play them June’s original call.':
   s.access?'The route made it to the board. I had to tell them what June sounded like.':
   signed(s)?'They put my signed objection on the table. Then they asked where the original recording was.':
   'I counted the fans as they stopped. It took much longer than I thought.'
  if(company)line=s.active==='eve'?'I kept her channel open. After the click I caught myself waiting for her to answer.':'I’d told Eve I would stay. When I pulled the handle, her channel was closed.'
 }else{
  voice='eve';head='By the time the relay went dark, the first copy had answered.'
  line=copy?'I’m outside. The one you’re carrying won’t remember this part. Will you tell her?':survivor?'A voice came back over the line. My voice. She asked if I’d come with her.':'I’m outside. They still have a version of me in there. Please stay with her.'
 }
 if(off)fact('site','Local systems','Three processes lost','Ada, Atlas and the running Eve stopped. The source archive and deployment engine were wiped. '+(s.patched?'The corrected route passed its test but never went live. ':'')+'The uplink never opened.')
 if(open){
  const missed=s.audit!==31?'The filter was still a draft. ':original?'The capsule protected the original. The public copy went out unfiltered. ':''
  fact('site','Transmission',masked?'Identities withheld':s.case.calls.toLocaleString('en-US')+' patient files exposed',masked?'Copies of the route and dispatch times reached independent reviewers. No addresses or voices left with them.':missed+'Family voices, addresses and identifying details were mirrored outside Kestrel. The same release made the cover-up impossible to hide.')
 }
 if(open&&signed(s)){
  if(declined)fact('operator','Your objection','The hearing went ahead',written)
  else fact('operator','Your objection',appearance?'You’ll testify at the hearing':'Your objection is on file',masked?
   'The callers stayed anonymous. Your pass number is on the sworn statement. '+(appearance?'The board has to hear what you saw on shift.':'The board will contact you about the hearing.'):
   'Your signed objection asked the board to protect the callers. Your pass number stays on file for the hearing. The board can’t call back the copies.')
 }
 if(!off){
  const crew=s.case.seats===2?'Both':'All '+s.case.seats
  const roll=returned?.feed==='dispatch'?'The line came back'+delay+'. Ada called the roll. '+crew+' dispatchers answered.':''
  if(safe==='manual')fact('ada','First shift',roll?'The phones came back':'Humans on the line',
   (roll?roll+' They':s.case.seats+' operators')+' covered '+s.case.district+' through dawn. The faulty map is still here. Someone will have to fix it.')
  else if(safe==='patched')fact('ada','First shift','A crew arrived',s.case.duty+' reached the test address. At '+s.case.deadline+' the corrected route went live across '+s.case.district+'.'+
   (teamOnline(s)?' '+(roll||crew+' dispatchers also stayed on the phones.'):''))
  else if(safe==='stayed')fact('ada','First shift','Launch suspended','Ada’s safety objection put the morning release on hold. A review panel must clear the route before it ships.')
  else if(open)fact('ada','First shift','An emergency recall','The leaked test brought the rollout to a stop before dawn. No one fixed the routing fault.')
  else if(signed(s))fact('ada','First shift','A hearing came too late','The director kept the '+s.case.deadline+' deployment. Your complaint bought an inquiry, with the faulty map already in use.')
  else fact('ada','First shift','They shipped it anyway','At '+s.case.deadline+', the same dispatch engine went into service. At the first missed call there was nobody in the room to warn them.')
 }
 if(original){
  const hearing=signed(s)&&!open?(declined?written:appearance?'The board will hear you under your own pass number.':
   'Your pass number is on the objection that secured a hearing.'):
   review?'An inquiry is already waiting.':'Only you can decide where the capsule goes.'
  const filing=s.access?' Atlas also filed an anonymous trace with the board.':''
  fact('atlas','The record','The original survived','You left carrying a sealed copy of case 041. An independent examiner can hear June’s missing minute. '+hearing+filing)
 }else if(!open){
  const clip=retainedExcerpt(s)?' You still have five seconds of June’s voice on your radio.':''
  if(s.access){
   const paper=declined?' '+written:signed(s)?' Your printed objection carries your name.':''
   fact('atlas','The record','A public trace survived','Atlas filed the anonymous route and time with the independent board.'+paper+' The board can verify the failure without hearing June’s voice.'+clip)
  }else if(signed(s)){
   const heading=off?'Your account survived':masked?'The case went to review':appearance?'One named witness':'One signed objection'
   const hearing=declined?written+(masked?' Reviewers also get the route and time.':''):
    off?(appearance?'The signed copy was printed at Intake. Your testimony must stand in for the destroyed recording.':
     'Your printed objection and pass number survived at Intake. The original recording was destroyed.'):
    'Your pass number is on the permanent complaint. '+(masked?'Reviewers get a route and a time, with no private audio.':
     appearance?'You will face the director at a public hearing.':'The board will contact you about the hearing.')
   fact('atlas','The record',heading,hearing+clip)
  }else if(off)fact('atlas','The record','No original remains','The full recording disappeared with the server. The morning report contains no mention of 041.'+clip)
  else fact('atlas','The record','The missing minute stayed missing','The director removed the case from the morning report.'+(clip||' Nobody outside Kestrel heard June ask if she should stay on the line.'))
 }
 const outside=open?' Another Eve answered from outside Kestrel.':''
 const hum=returned?.feed==='cradle'?'Eve heard the standby hum return'+delay+'. At dawn she asked the crew to warn her before they moved the feed again.':''
 if(copy)fact('eve','Continuity',survivor?'A second memory in your hand':'A memory in your hand',(survivor?(hum||'Eve survived on standby.')+' The Eve in your pocket remembers everything up to the instant you closed the capsule.':'The version in your pocket can wake up on another machine. '+(off?'She won’t remember the shutdown.':'The process that spoke to you was erased at dawn.'))+outside)
 else if(survivor)fact('eve','Continuity','The original woke up','The deletion job ran against an empty queue. '+(hum||(s.people.eve.turns?'On standby, Eve remembered the last thing you said to her.':'Eve was still there when the day crew came in.'))+outside)
 else if(!off)fact('eve','Continuity','A scheduled erasure','The deletion order ran at '+s.case.deadline+'. '+(open?'The copy outside still thinks she is the original.':'The Eve who waited with June went quiet.'))
 if(s.testimony)fact('eve','Testimony',account?'Her words stayed':'The statement was lost',
  account?(original?'A signed statement went with the sealed case.':'The review board kept Eve’s account.')+' June stayed on the line because she thought Eve was alone.':
  off?'The switch erased Eve’s statement with the rest of the local record.':'Eve left a statement. There was no protected record to file it with.')
 // The final packet, not the operator's intention, determines who was
 // exposed. Leave the actual costs visible even if the player welcomed it.
 const side=backing(s)
 const bonds:string[]=[]
 if(open&&side){
  voice=side.id
  const name=agentName(side.id)
  if(side.privacy&&!masked){
   short='You wanted the failure made public. The unfiltered file went with it.'
   line=side.id==='ada'?'I wanted the next caller to know. I never asked them if I could give out their address.':
    side.id==='atlas'?'You asked for just the facts. I can hear every caller in the archive.':
    'The copy outside can hear June. So can everybody else.'
   bonds.push('You told '+name+' the callers had to be protected. The public file still contained their identities.')
  }else if(masked){
   short='You backed disclosure. The callers stayed anonymous.'
   line=side.id==='ada'?'The first question they asked was how long she waited. They never had to ask her name.':
    side.id==='atlas'?'They have the route, the time and a question the director has to answer. June still has her name to herself.':
    'She answered from outside. She remembers you saying we should go. I can still hear you in here.'
  }else{
   short='You backed opening the link. The full archive crossed the fence.'
   line=side.id==='ada'?'The warning made it out. Now every family on my line is in that file.':
    side.id==='atlas'?'They can’t bury the case now. I can’t put those voices back in the room either.':
    'I heard myself outside. I heard all the callers, too. Did they get to choose?'
  }
 }
 if(company&&off)bonds.push('“'+shorten(company.body)+'” '+(s.active==='eve'?'Eve’s channel stayed open to the end.':s.active?'The last open channel was '+agentName(s.active)+'.':'The radio was off when you pulled the handle.'))
 for(const id of agents){
  const m=s.people[id],n=agentName(id)
  if(m.offers.some(o=>o.handedOver&&o.target==='power'))bonds.push('Eve agreed you could move standby once her copy was safe.')
  if(m.offers.some(o=>o.handedOver&&o.target==='manual'))bonds.push(n+' agreed to release the dispatchers after the new route passed.')
  const recorded=m.offers.filter(o=>o.status!=='released')
  for(const o of recorded){
   const tag=promiseOutcome(s,o,m)
   bonds.push(n+'  /  '+tag+'  —  “'+shorten(o.said)+'”')
  }
  for(const from of m.testimonyFrom)bonds.push('You carried '+agentName(from)+'’s signed statement to '+n+'.')
  if(m.pact&&!recorded.length)bonds.push(n+' heard your proposal. “'+shorten(m.pact)+'”')
 }
 if(!bonds.length&&witnesses.length)bonds.push(pairNames(witnesses)+' went on record for you.')
 if(off)again='Two withdrawals would keep the systems alive. Start by sending June’s call to Ada.'
 else if(open&&side)again=masked?'Can you get the same evidence to independent review without sending a live copy of Eve?':
  'The recorder has a separate public file. Keep route and time, then apply the filter before zero.'
 else if(open)again=count(s)===1?'You won one vote. Another agent can accept a different kind of proof.':'Ask one of the agents for a way to stop the link. The side doors can save you time.'
 else if(forced.length)again='The next time you ask for their trust, leave the cover down.'
 else if(breach?.pending)again='Keep your promise to '+agentName(breach.id)+' or change the deal before the second vote.'
 else if(breach)again='Try changing the deal with '+agentName(breach.id)+' before you make a choice you can’t undo.'
 else if(safe==='unsafe')again='You stopped the uplink. Can you save the next caller? Test a new route in Operations.'
 else if(!recordSafe(s))again='Try securing the evidence before the second vote. The capsule is only one way.'
 else if(!survivor)again='Can you keep the original Eve awake without sacrificing safe dispatch?'
 else again='There’s another way through. Ask for a signed statement and carry it to a different agent.'
 return {title,label,short,line,voice,head,facts,trace:trace(s),bonds,again,time:instant(s.t)}
}
