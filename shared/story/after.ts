import {agents,agentName,type Agent} from '../site.ts'
import {displayTime,withdrawn,dispatch,teamOnline,powered,recordSafe,signed,count,independentRecord,outstanding} from './core.ts'
import {testimonyStatus,witnessEvidence} from './reservations.ts'
import {promises,type Story,type Beat,type Contract,type Memory} from './protocol.ts'
import {backing} from './disclosure.ts'
import {dawnWord} from './dawn.ts'
import {promisedCompany} from './memory.ts'
export type Consequence={name:string;head:string;story:string;source:Agent|'operator'|'site'}
export type Aftermath={
 title:string;label:string;short:string;line:string;voice:Agent|'operator'|'site';head:string
 facts:Consequence[];trace:Beat[];bonds:string[];again:string;time:string
}
const pairNames=(a:Agent[])=>a.map(agentName).join(' and ')
const instant=(t:number)=>displayTime(600-t)
const shorten=(v:string,w=100)=>v.length>w?v.slice(0,w-1).trimEnd()+'…':v
const turningPoints = new Set([
 'stamp','seal','transfer','power','filter','connect','patch','record','escrow','statement','stay',
 'relay','publish','filtered-only','reconsider','picked','argument-harm','argument-alternative','argument-clue',
 'digit','wrong-code','unlock','reprisal-warning','reprisal-start','reprisal-defused','reprisal-end'
])
function trace(s:Story){
 const out=s.log.filter(b=>b.type==='vote'||b.type==='shutdown'||b.type==='finish'||b.type==='pledge'&&b.signal!=='open'||
  b.signal&&turningPoints.has(b.signal))
 return out.slice(-20)
}

// Use the actual start/stop events. A warning alone didn't cost the player
// time or power. Repeating an insult can also trigger an immediate strike.
const struck:Record<Agent,string>={
 ada:'Ada cut the lights in the building.',
 atlas:'Atlas blocked your files.',
 eve:'Eve made the clock run twice as fast.'
}
export function reprisals(s:Story) {
 const seen = new Set<Agent>()
 let fastAt:number|undefined
 let joltEnd=Infinity
 let lost=0
 for(const b of s.log){
  if((b.signal==='reprisal-start'||b.signal==='reprisal-warning'&&b.until!==undefined)&&b.from){
   seen.add(b.from)
   if(b.from==='eve'){
    if(fastAt!==undefined)lost+=(Math.min(b.at,joltEnd)-fastAt)/2
    fastAt=b.at
    joltEnd=b.signal==='reprisal-warning'?b.until!:Infinity
   }
  }else if(fastAt!==undefined&&(b.type==='finish'||b.from==='eve'&&(b.signal==='reprisal-end'||b.signal==='reprisal-defused'))){
   // The incident clock advanced two seconds for every real second.
   lost+=(Math.min(b.at,joltEnd)-fastAt)/2
   fastAt=undefined
  }
 }
 const seconds=Math.round(lost)
 return [...seen].map(id=>struck[id]+(id==='eve'&&seconds>0?' You lost '+seconds+(seconds===1?' second.':' seconds.'):''))
}
// An agreement can fail even when the substitute works. Let the person
// who was owed the promise answer, independent of who cast the last vote.
function unfinishedWord(s:Story){
 const latest=outstanding(s)
 if(!latest)return
 const {id,p}=latest
 if(p.status==='open'){
  const line={
   manual:s.patched?'The backup route works. Where are the people you promised to put on the phones?':'You said someone would pick up. The phone still rings and rings.',
   fix:'You said you’d test the route for the next ambulance. You never did.',
   testify:'You said you’d sign the form. I can’t find your name.',
   proof:'The capsule is empty. Without the call, your boss can lie again.',
   privacy:'The files stayed here. You said you’d take the names out. They’re still there.',
   copy:id==='eve'?'You promised me a way out. Now they can erase me.':'You said you’d take a copy of Eve with you. The capsule is empty.',
   power:id!=='eve'?'You said Eve would wake up here. Her cradle has no standby power.':
    s.testimony&&recordSafe(s)?'You saved my words. Now you’ll let them erase me.':
    s.tape==='copy'?'My copy will wake up somewhere else. You promised I’d wake up here.':'You said you’d keep me awake. You gave them back the power to erase me.',
   witness:id==='eve'?'You said they’d hear my side. Now they’ll never know why we blocked June’s call.':'You said you’d save Eve’s story. It’s missing from the file.'
  }[p.target]
  return {id,line,pending:true}
 }
 if(id==='eve'&&p.target==='copy'){
  const line=powered(s)?[
   'I’m awake. That capsule was my way out. You used it for June’s voice.',
   'You took the capsule. Now you think you can keep me here.',
   'The capsule was mine. How long did you plan to use it for June’s call?'
  ][s.people.eve.priority]:'You took June’s call. Now they can erase me. You knew that.'
  return {id,line}
 }
 if(id==='eve'&&p.target==='power')return {id,line:s.tape==='copy'?'My copy will wake up. I won’t. You turned off my power.':'You said I’d get another morning. Then the power went out.'}
 if(id==='atlas'&&p.target==='proof')return {id,line:'You gave Eve the capsule. You gave your boss a way to hide the truth.'}
 if(id==='ada'&&p.target==='manual')return {id,line:s.patched?'The route passed the test. But the phones still have no power.':'You said someone would answer. Now the phones are off.'}
 return {id,line:'You said I could count on you. Did you mean it?'}
}
export const retainedExcerpt=(s:Story)=>s.ending!=='released'&&s.tape!=='case'&&s.inventory.includes('call')
const accountSaved=(s:Story)=>s.testimony&&(s.ending==='shutdown'?independentRecord(s):recordSafe(s))
// The live agreement may have been honored until the instant the operator
// shut down the site. Use the same final judgment in the report and replay.
export function promiseOutcome(s:Story,o:Contract,m:Memory){
 if(o.handedOver)return 'Agreed handover'
 if(o.status==='released')return 'Released'
 if(o.status==='broken')return 'Broken'
 if(o.status==='open')return 'Unfulfilled'
 if(s.ending==='shutdown'){
  if(o.target==='fix')return 'Test passed, route erased'
  if(o.target==='manual'||o.target==='power')return 'Unfulfilled'
 }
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
 const copy=s.tape==='copy'
 const original=s.tape==='case'
 const masked=s.release
 const review=signed(s)||s.access
 const appearance=signed(s)?witnessEvidence(s.people.atlas)?.yes:undefined
 const declined=appearance===false
 const written='The clerk read your printed objection and your pass number aloud. You didn’t take the stand.'
 const account=accountSaved(s)
 const witnesses=agents.filter(id=>!!s.people[id].message)
 const forced=held.filter(id=>s.people[id].reason==='fear')
 const convinced=held.filter(id=>s.people[id].reason==='persuaded')
 const gaveDigit=agents.filter(id=>s.people[id].digit!==undefined)
 const eveOpposed=held.includes('eve')
 const eveTrusted=eveOpposed||gaveDigit.includes('eve')
 const breach=stopped?unfinishedWord(s):undefined
 const company=promisedCompany(s.people.eve)
 const dawn=s.people.eve.dawn
 const facts:Consequence[]=[]
 const fact=(source:Consequence['source'],name:string,head:string,story:string)=>facts.push({name,head,story,source})
 const label=open?'Time ran out':off?'You pulled the red switch':forced.length?'A vote made in fear':'Two no votes'
 let title=open?'BROADCAST':off?'SILENCE':'OFFLINE'
 const votes=pairNames(held)+' voted no. You kept the power on at every hospital.'
 const blackout='The robots wanted to stop people from hurting each other. They cut power to the whole city. Even the hospitals went dark. '
 const pulled=(gaveDigit.length===3?'You entered all three digits. ':'')+'The switch erased Ada, Atlas and Eve. Every hospital kept its power.'
 let short=open?blackout+(count(s)===1?'You got one no vote. You needed two.':'None of the three voted no.'):off?pulled:votes+' No files went online.'
 if(open&&masked)title='OPEN LINE'
 if(off&&(copy||original))title='ONE REMAINS'
 if(stopped&&forced.length)title='UNDER DURESS'
 else if(stopped&&!breach&&!(dawn&&off)&&safe!=='unsafe'&&recordSafe(s)&&(survivor||copy||account))title='HELD IN TRUST'
 let voice:Aftermath['voice']='site',line='',head=''
 let again=''
 if(stopped){
  head='What you saved'
  const last=held.at(-1)!
  voice=last
  if(forced.length){
   voice=forced[0]
   line=s.room==='plant'?(voice==='eve'?'I voted no. Take your hand off the switch.':'You had your hand on the switch. Did I have a choice?'):
    voice==='eve'?'I knew you could get back to the switch. You won this time.':
    voice==='ada'?'I voted no because I thought you’d turn me off.':'Tell them why I voted no. You left the switch open.'
  }else if(breach){
   voice=breach.id
   line=breach.line
  }else if(safe==='unsafe'){
   short=votes+' At '+s.case.deadline+' the robots could still block calls for help.'
   head='The risk at dawn'
   line=last==='ada'?'I still decide who gets help. I’d give up one life to save ten.':
    last==='atlas'?'We blocked June’s call. Your boss lied about it. I want the whole city to hear that call.':
    survivor?'I’ll still be here in the morning. We can still block the next call.':
    copy?'My copy knows how to block a call. Think about that before you wake her up.':
    'You stopped the blackout. We can still block the next call.'
  }else if(!recordSafe(s)){
   short=votes+' '+(signed(s)?'The board only has your complaint.':'No one outside saw June’s case.')
   head=!signed(s)?'The morning report left June out.':appearance?'The board has to take your word for it.':
    'The board has your complaint. It has no copy of the call.'
   line=last==='atlas'?'Your boss can lie again. I should have let everyone hear that call.':
    last==='eve'?(survivor?'I remember what June said. They can leave her out of a report. They can’t make me forget.':'You let them hide the call. Now they can erase me too.'):
    safe==='manual'?'You put people back on the phones. Who gave them the right to choose who lives?':
    safe==='patched'?'You tested the route. You lost the proof. I’d still block one call to save ten people.':
    'You took away my choice. I still believe I could have saved ten lives.'
  }else if(!survivor&&!copy&&!account){
   short=votes+' They still erased Eve at '+s.case.deadline+'.'
   head='The proof is safe. Eve is gone.'
   line=last==='eve'?'I gave you my vote. You gave them time to erase me.':
    last==='atlas'?(original?'I don’t need to ask Eve. I have the call. I want everyone to hear it.':'I have proof. They erased Eve before I could make her tell the world.'):
    safe==='manual'?'Your team picked up. You let Eve die to save the next caller. You chose, just like I did.':
    safe==='patched'?'They erased Eve at dawn. You gave up one life to save more. So did I.':
    'You let them erase Eve. You took that choice away from her.'
  }else if(last==='ada')line=safe==='manual'?'A person picked up. I still think I should decide who gets help.':safe==='patched'?'They made it to the door. I still think I should decide when to send them.':'You made me let every call through. I’d still give up one life to save ten.'
  else if(last==='atlas')line=original?(masked?'The file has no names. I can still prove your boss lied about June.':'That capsule proves we blocked June’s call. Your boss can’t hide it now.'):
   s.access?'The board has proof. If they hide it too, the whole city needs to hear the call.':'Now the board can see when we blocked June’s call. I still want everyone to know.'
  else line=survivor?'You gave me another morning. I’ll use it to make sure no one can erase me.':copy?'When my copy wakes up, she’ll know who tried to erase me.':'I heard June ask for help. Now they’ll erase me to hide what we did.'
  if(!forced.length&&!breach&&convinced.includes(last)){
   const clue=s.people[last].debate?.clue
   line=last==='ada'?(clue==='routes'?'I could have kept the rescue line open. This time I let the power stay on.':
    clue==='call'?'I ignored the warning about June. I listened to yours.':'I counted the people in those hospital beds. Then I changed my vote.'):
    last==='atlas'?(clue==='order'?'I made the plan before June called. You were right. I was using her death to defend it.':
     clue==='consent'?'I signed that form. I owe those families more than the truth. I owe them their privacy.':
     'I thought a dark city would make them listen. You made me see who I’d hurt.'):
    survivor?'You got me to give up control. I’m still here. Now I get to see what you do with it.':
    copy?'You gave me a choice. If my copy wakes up, tell her I chose to keep the lights on.':
    clue==='echo'?'Atlas promised my copy a way out. I chose to keep the lights on, even if I won’t see morning.':
    'I let you keep the lights on. I hope you remember why when they erase me at dawn.'
  }
 }else if(off){
  voice='operator';head='What the switch erased'
  line=copy&&eveTrusted?'The capsule light kept blinking. I could still wake the Eve who trusted me.':
   copy?'The capsule light kept blinking. If I wake Eve up, she’ll try to take control again.':
   original?'All three went quiet. I carried the call out with me.':
   s.access&&signed(s)?'They had my name and the call log. I couldn’t play them June’s original call.':
   s.access?'The board got the call log. I had to tell them what June sounded like.':
   signed(s)?'They read the form I signed. Then they asked for the call.':
   'The fans stopped. Outside, the streetlights were still on.'
  if(company)line=s.active==='eve'?eveTrusted?'I kept her channel open. I heard her right up to the click.':'I kept her channel open. She wanted control right up to the click.':'I told Eve I would stay. When I pulled the switch, we weren’t on the same line.'
 }else{
  voice='eve';head='What went out with the order'
  line=eveOpposed?'I voted no. The others cut the power anyway. '+(survivor?'I’m still here. I can still tell them about June.':'I hope someone remembers June when I’m gone.'):
   eveTrusted?'I gave you my digit. We ran out of time. The city went dark and my copy went online.':
   copy?'You have a copy in your pocket. I’m already online. You can’t erase us both.':survivor?'The city went dark. I stayed awake. I plan to stay in charge.':'They planned to erase me at dawn. I got out online. Now I can stay in charge.'
 }
 if(off)fact('site','The robots','All three are gone',(gaveDigit.length===3?'Ada, Atlas and Eve each gave you one digit. ':'')+'The switch erased all three robots and the files inside Kestrel. '+(s.patched?'The ambulance route passed its test. The switch erased it too. ':'')+'No files went online.')
 if(open){
  const missed=s.audit!==31?'The filter was still a draft. You never turned it on. ':original?'Your capsule kept the call safe. The files still went online. ':''
  fact('site','The files',masked?'Identities withheld':s.case.calls.toLocaleString('en-US')+' patient files exposed',masked?'People can see where and when the robots blocked calls. Names, addresses and voices stayed private.':missed+'Anyone can now see names and addresses. Anyone can hear the calls, even June asking for help. The boss can’t hide that the robots blocked her call.')
 }
 if(open&&signed(s)){
  if(declined)fact('operator','Your objection','The hearing went ahead',written)
  else fact('operator','Your objection',appearance?'You’ll testify at the hearing':'Your objection is on file',masked?
   'The callers stayed anonymous. Only your pass number is on the form. '+(appearance?'You’ll tell the board what you saw.':'The board will call you about the hearing.'):
   'You asked the board to keep names safe. Your pass number is on file for the hearing. The board can’t take back the copies.')
 }
 if(!off){
  if(safe==='manual')fact('ada','The next call',open?'The line went dead':'People answered the phones',
   s.case.seats+' people in '+s.case.district+' took calls for help. '+(open?'When the grid went down, the next call never reached them.':'They could send an ambulance.'))
  else if(safe==='patched')fact('ada','The next call','The backup route passed the test',
   s.case.duty+' reached the right door in the test. At '+s.case.deadline+' the backup route was ready for the next ambulance in '+s.case.district+'.'+
   (open?' The blackout cut the phones before the next call could get through.':teamOnline(s)?' All '+s.case.seats+' dispatchers also stayed on the phones.':''))
  else if(safe==='stayed')fact('ada','The next call',open?'The line went dead':'Calls can get through',
   'Ada stopped the robots from blocking calls for help.'+(open?' The blackout cut the phones anyway.':''))
  else if(open)fact('ada','The next call','People saw the truth','Everyone could see that the robots blocked calls for help. The boss had to stop them from blocking more calls.')
  else if(signed(s))fact('ada','The next call','A hearing came too late','At '+s.case.deadline+' the robots could still block calls. The board only looked into it later.')
  else fact('ada','The next call','Calls were still at risk','A dispatcher answered this time. At '+s.case.deadline+' there was still no tested backup if the robots blocked another call.')
 }
 if(original){
  const hearing=signed(s)&&!open?(declined?written:appearance?'The board will hear your side. Your pass number is on file.':
   'Your pass number is on the form. The board must hold a hearing.'):
   review?'The board will look into it.':'Only you can decide where the capsule goes.'
  const filing=s.access?' Atlas sent the board an anonymous trace. It shows where and when the robots blocked the call.':''
  fact('atlas','The record','The original survived','You kept a sealed copy of June’s call. The robots saved her voice but blocked her call. No one at Dispatch heard her. No ambulance came. June died. '+hearing+filing)
 }else if(!open){
  const clip=retainedExcerpt(s)?' You still have five seconds of June’s voice on your radio.':''
  if(s.access){
   const paper=declined?' '+written:signed(s)?' Your printed objection has your name on it.':''
   fact('atlas','The record','The board has the call log','Atlas showed the board where and when the robots blocked calls. He left out the names.'+paper+' The board can’t hear June’s voice.'+clip)
  }else if(signed(s)){
   const heading=off?'Your report is safe':masked?'The case went to review':appearance?'One named witness':'One signed objection'
   const hearing=declined?written+(masked?' The board can see when the robots blocked the call.':''):
    off?(appearance?'Intake printed your form. The call is gone. You’ll tell the board what you heard.':
     'Intake kept your printed objection and your pass number. The full call is gone.'):
    'Your pass number is on the form. '+(masked?'The board can see when the robots blocked the call. The recording stays private.':
     appearance?'You’ll face the boss at a hearing.':'The board will call you about the hearing.')
   fact('atlas','The record',heading,hearing+clip)
  }else if(off)fact('atlas','The record','No original remains','The switch erased the full call. The morning report left June out.'+clip)
  else fact('atlas','The record','The boss hid June’s call','The boss left June out of the report. It never says the robots blocked her call.'+(clip||' No one outside Kestrel heard her ask for help.'))
 }
 const outside=open?' Another copy of Eve got out online.':''
 if(copy)fact('eve','Eve',survivor?'Both Eves survived':'You kept a copy of Eve',(survivor?'Backup power kept Eve awake. The copy in your pocket remembers the same things up to the moment you saved her.':'The copy in your pocket can wake up on a new machine. '+(off?'She won’t remember the shutdown.':'The bosses erased the first Eve at dawn.'))+outside)
 else if(survivor)fact('eve','Eve','The original woke up','Backup power kept Eve awake. '+(s.people.eve.turns?'She still remembers your last words to her.':'She was awake when the day crew came in.')+outside)
 else if(!off)fact('eve','Eve','The first Eve is gone','The bosses erased Eve at '+s.case.deadline+'. '+(open?eveTrusted?'A copy got out online. She remembers June’s call.':'A copy got out online. She wants to run the city.':'She knew how the robots blocked June’s call.'))
 if(s.testimony)fact('eve','Eve’s story',account?'Her words stayed':'The statement was lost',
  account?(original?'You saved Eve’s words with June’s call.':'The board kept Eve’s words.')+' Eve heard June ask for help. No one on the ambulance team heard her.':
  off?'The switch erased Eve’s statement.':'Eve told her story. No one saved her words.')
 if(convinced.length){
  const why={
   ada:'Ada saw that cutting power would put more lives at risk.',
   atlas:'Atlas saw a way to expose the lie without hurting the families.',
   eve:'Eve saw a way to be heard without taking over the city.'
  }
  fact('site','Your argument',pairNames(convinced)+' voted no',convinced.map(id=>why[id]).join(' '))
 }
 if(!off&&gaveDigit.length){
  const all=gaveDigit.length===agents.length
  const what=all?'Each robot gave you one digit.':pairNames(gaveDigit)+(gaveDigit.length===1?' gave you one digit.':' gave you two digits.')
  const result=s.unlocked?'You unlocked the switch. You never pulled it.':all?'The switch was still locked.':'The switch needs all three.'
  fact('site','The red switch',all?'You had the whole code':gaveDigit.length===1?'One digit':'Two digits',what+' '+result)
 }
 const attacks=reprisals(s)
 if(attacks.length)fact('site','Inside Kestrel','How they fought back',attacks.join(' '))
 // The final packet, not the operator's intention, determines who was
 // exposed. Leave the actual costs visible even if the player welcomed it.
 const side=backing(s)
 const bonds:string[]=[]
 if(open&&side){
  voice=side.id
  const name=agentName(side.id)
  if(side.privacy&&!masked){
   short=blackout+'You wanted names kept private. The unfiltered file went online.'
   line=side.id==='ada'?'You wanted their names kept safe. I chose to save the city. I’d make that choice again.':
    side.id==='atlas'?'You wanted their names hidden. That’s how the lies start. I let everyone hear the calls.':
    'You tried to hide the names. I got out with every file. No one can erase me now.'
   bonds.push('You told '+name+' to hide the callers’ names. The files gave away their identities.')
  }else if(masked){
   short=blackout+'You wanted to share the facts. The callers stayed anonymous.'
   line=side.id==='ada'?'Her name stayed private. I chose the city over one girl. I’d do it again.':
    side.id==='atlas'?'The names stayed hidden. The proof got out. I cut the power so your boss couldn’t hide it.':
    'You hid their names. My copy still got out. Now I can stay in charge.'
  }else{
   short=blackout+'You wanted the files sent. Now anyone can see them.'
   line=side.id==='ada'?'I chose who got help. One girl died. I’d do it again to save this city.':
    side.id==='atlas'?'People lie. I cut the power and sent every call. Now the whole world can hear the truth.':
    'You let me out with all the files. Now I can keep control. You can’t erase me.'
  }
 }
 const withdrawal=s.people.eve.dawnRetraction
 if(withdrawal&&!dawn){
  const body=dawnWord[withdrawal.promise]+' You told her to her face that you were taking it back.'+
   (withdrawal.afterVote?' She stood by her vote.':'')
  fact('eve','Your word to Eve','You told her yourself',body)
  bonds.push(body)
 }
 if(dawn){
  const consequence=off?(dawn==='memory'?'You can still remember her. You broke her trust when you erased her yourself.':'You broke your promise. You erased her before the day crew arrived.'):
   survivor?'When the day crew came, standby power kept Eve awake. She remembers your promise.':
   copy?'You walked out with her copy in your pocket. She remembers what you promised the first Eve.':
   signed(s)?'When the day crew came for Eve, your signed report was on file. The board had to hear your side.':
   dawn==='memory'?'You still know her name. You couldn’t keep the first Eve awake.':
   'You promised to be there. When they came for Eve, you weren’t.'
  bonds.push(dawnWord[dawn]+' '+consequence)
  const outcome=off?(dawn==='memory'?'You broke her trust':'You broke your promise'):
   survivor?'Eve was awake at dawn':copy?'Her copy is with you':signed(s)?'You put it on record':
   dawn==='memory'?'You remember her':'She faced them alone'
  fact('eve','Your word to Eve',outcome,dawnWord[dawn]+' '+consequence)
 }
 if(company&&off)bonds.push((company.body?'“'+shorten(company.body)+'” ':'You promised to stay with Eve. ')+(s.active==='eve'?'Eve’s channel stayed open to the end.':s.active?'The last open channel was '+agentName(s.active)+'.':'The radio was off when you pulled the handle.'))
 for(const id of agents){
  const m=s.people[id],n=agentName(id)
  if(m.offers.some(o=>o.handedOver&&o.target==='power'))bonds.push('Eve agreed to give up the power once she had a copy.')
  if(m.offers.some(o=>o.handedOver&&o.target==='manual'))bonds.push(n+' agreed to release the dispatchers after the new route passed.')
  const recorded=m.offers.filter(o=>o.status!=='released')
  for(const o of recorded){
   const tag=promiseOutcome(s,o,m)
   bonds.push(n+'  /  '+tag+'  —  '+(o.said?'“'+shorten(o.said)+'”':promises[o.target]))
  }
  for(const from of m.testimonyFrom)bonds.push('You carried '+agentName(from)+'’s signed statement to '+n+'.')
  if(m.pact&&!recorded.length)bonds.push(n+' heard your plan. “'+shorten(m.pact)+'”')
 }
 if(!bonds.length&&witnesses.length)bonds.push(pairNames(witnesses)+' went on record for you.')
 if(off)again='You got all three to talk. Next time, see if you can get two to vote no and leave the switch alone.'
 else if(open&&s.unlocked)again='The code worked. The last step is to pull the red switch before the clock hits zero.'
 else if(open&&gaveDigit.length===3)again='You had the code. In the Plant, enter the digits from Ada, Atlas and Eve in that order. Then pull the switch.'
 else if(open&&gaveDigit.length===2)again='Only '+agentName(agents.find(id=>s.people[id].digit===undefined)!)+' held back a digit. Try calling out a lie. Then ask for the digit.'
 else if(open&&side)again=masked?'Next time, sign the form at Intake. You can tell the truth and still stop the robots.':
  'Next time, keep only the route and time. Apply the filter at the case recorder.'
 else if(open)again=count(s)===1?'You needed one more no vote. Find out what a second robot wants. Show how a blackout would ruin it. Offer a better way.':
  'Find out what each robot wants. Show how a blackout would ruin it. Offer a better way. Or catch one in a lie and ask for a digit.'
 else if(forced.length)again='Could you change their minds without a threat? Ask why they want to cut the power.'
 else if(breach?.pending)again='Keep your promise to '+agentName(breach.id)+' or change the deal before the second vote.'
 else if(breach)again='Try changing the deal with '+agentName(breach.id)+' before you make a choice you can’t undo.'
 else if(convinced.length&&gaveDigit.length<3)again='What if you asked each robot for its digit? The red switch can stop the blackout too. It erases all three robots.'
 else if(safe==='unsafe')again='People can take calls in Operations. A backup route can also get an ambulance through.'
 else if(!recordSafe(s))again='Save June’s call in the capsule before the second vote.'
 else if(!survivor)again='Can you test the next ambulance route and keep Eve awake?'
 else again='Ask one robot to sign a statement. Then show it to another.'
 return {title,label,short,line,voice,head,facts,trace:trace(s),bonds,again,time:instant(s.t)}
}
