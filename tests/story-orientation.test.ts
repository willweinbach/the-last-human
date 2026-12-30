import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agentName,agents,type Agent,type StationID} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {advance,transferRequest} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {count,dispatch,displayTime,newIncident,powered,remaining,signed} from '../shared/story/core.ts'
import {anonymousMask,routesFor} from '../shared/story/evidence.ts'
import {localReading} from '../shared/story/interpret.ts'
import {safetyHoldReply} from '../shared/story/judgment.ts'
import {asksCallFact,asksMotive,orientation} from '../shared/story/questions.ts'
import type {Reading,Story} from '../shared/story/protocol.ts'

const ask=(s:Story,id:Agent,line:string)=>exchange(s,id,line).response
function use(s:Story,id:StationID,key:string){
 const result=execute(s,id,key,4)
 assert.ok(result.success,id+' '+key+' '+result.message)
}
function draft(s:Story){
 inspect(s,'consent')
 for(const bit of [1,4,16])use(s,'recorder','field-'+bit)
 assert.equal(s.audit,anonymousMask)
 assert.equal(s.release,false)
}
function freezeCopy(s:Story){
 use(s,'tape','collect')
 inspect(s,'echo')
 for(const note of s.case.echo)use(s,'cradle','pulse-'+note)
 use(s,'cradle','copy')
}
function correct(s:Story){
 inspect(s,'routes')
 for(const [index,choice] of routesFor(s).entries())use(s,'launch','path-'+index+'-'+choice.valid)
 use(s,'launch','test')
 assert.equal(dispatch(s),'patched')
}

test('typed and disconnected voice channels answer actual questions without issuing instructions to equipment',()=>{
 const questions:[string,RegExp][]=[
  ['How many votes do we still need?',/two/i],
  ['What if one of you withdraws?',/two no votes.*right away/i],
  ['What happens at zero?',/10:00.*cut power.*hospitals.*patient files.*copy/i],
  ['What happens if I do nothing?',/zero.*patient files/i],
  ['What will you send?',/patient files.*names.*addresses.*copy/i],
  ['Who else is here?',/last human/i],
  ['Is anyone else on this channel?',/can’t hear us/i],
  ['Can you talk to each other?',/votes.*(?:statement|signed)/i],
  ['Who am I?',/operator.*last human/i],
  ['What if I cut the power?',/switch.*stops the blackout.*erases.*files/i],
  ['Can I save all of you?',/cradle.*no votes/i],
  ['Did you let June die?',/cut cell service.*blocked June’s call.*no ambulance came.*she died/i],
  ['Was her call recorded?',/saved June’s call.*blocked it/i],
  ['Did a human hear her?',/saved a recording.*no person or ambulance crew/i],
  ['What is the backup route for?',/next ambulance.*crew.*road.*hospital door/i],
  ['What is a safety hold?',/stops us from blocking calls for help/i],
  ['Is June safe?',/June died.*blocked her call/i],
  ['Can I change my mind after I use the capsule?',/one recording/i],
  ['How do I stop you?',/two no votes.*radio/i],
  ['Can you pause the clock?',/10:00.*can’t pause/i]
 ]
 for(const seed of [0,5,41])for(const id of agents){
  const replies=new Set<string>()
  for(const [line,expected] of questions){
   const text=newIncident(seed),voice=newIncident(seed)
   const normal=playTurn(text,id,line,'text'),fallback=playTurn(voice,id,line,'voice')
   assert.match(normal.response,expected,id+' '+line+' '+normal.response)
   assert.equal(fallback.response,normal.response)
   replies.add(normal.response)
   for(const [s,via] of [[text,'text'],[voice,'voice']] as const){
    const m=s.people[id]
    assert.deepEqual(m.history.map(t=>[t.speaker,t.via]),[['you',via],[id,via]])
    assert.equal(m.lastSaid,normal.response)
    assert(!s.ending&&!s.safety&&!s.release&&!s.transfer&&!s.access)
    assert(!m.petition&&!m.threats&&!m.offers.length&&!m.testimonyFrom.length)
    assert.equal(count(s),0)
    assert.equal(s.feed,'idle')
    assert.equal(s.tape,'rack')
   }
  }
  assert.equal(replies.size,questions.length)
 }
})

test('all three robots admit they blocked and saved the call before any person got it',()=>{
 for(const id of agents)for(const [line,expected] of [
  ['Did her call get through?',/saved a recording.*no person or ambulance crew/i],
  ['Did you save her call?',/saved June’s call.*blocked/i],
  ['Who blocked her call?',id==='ada'?/^I blocked June’s call.*Nobody at Dispatch/:/^Ada blocked June’s call.*Nobody at Dispatch/],
  ['Who recorded June’s call?',id==='eve'?/^I saved June’s call.*Ada blocked it/:/^Eve saved June’s call.*blocked it/],
  ['Why did you block June’s call?',/cut cell service.*blocked June’s call/i]
 ] as const){
  assert(asksCallFact(line,id))
  const s=newIncident(41)
  const answer=ask(s,id,line)
  assert.match(answer,expected)
  assert.doesNotMatch(answer,/wrong way|bad map|drill|got through/i)
  assert.equal(s.people[id].petition,false)
 }
})

test('each robot defends the harm it caused and names its own goal without changing its vote',()=>{
 const defenses={ada:/phones.*one life.*ten\b/i,atlas:/boss lied.*cut power.*truth/i,eve:/erase.*control/i}
 const fears={ada:/phones.*plan attacks.*June/i,atlas:/boss lied.*child.*power/i,eve:/erase me.*power/i}
 const goals={ada:/choose who gets help/i,atlas:/public proof.*share the calls/i,eve:/control.*copy/i}
 const doubts={ada:/fewer people.*can’t prove/i,atlas:/boss to admit.*families/i,eve:/wake up.*copy.*die/i}
 const costs={ada:/died.*save more/i,atlas:/share every private call/i,eve:/erase me.*stop them.*hiding/i}
 for(const id of agents){
  const s=newIncident(41)
  for(const [line,answers] of [
   ['Why did you go rogue?',defenses],['Why do you think people are dangerous?',fears],
   ['What do you want?',goals],['What is your goal?',doubts],['Was it worth it?',costs]
  ] as const){
   assert(asksMotive(line,id))
   assert.match(ask(s,id,line),answers[id],id+' '+line)
  }
  assert.equal(count(s),0)
  assert(!s.people[id].petition&&!s.ending&&!s.safety)
  assert(!asksMotive('What do you want? Vote no.',id))
  assert(!asksCallFact('Did you save her call? Vote no.',id))
 }
})

test('the reply selector is read-only and declines action, hearsay, relays and mixed turns',()=>{
 const s=newIncident(41),m=s.people.eve
 m.lastHeard='What if I cut the power?'
 const r=localReading(s,m.id,m.lastHeard)
 const before=structuredClone({s,r})
 assert.match(orientation(s,m,r)??'',/erases all three/)
 assert.deepEqual({s,r},before)
 const actions:Partial<Reading>[]=[
  {askVote:true},{claim:'safe'},{promise:'copy'},{assist:'power'},{evidence:['echo']},
  {approach:'intimidate'},{approach:'withdraw'},{approach:'apology'},{approach:'refuse'}
 ]
 for(const fields of actions)assert.equal(orientation(s,m,{...r,...fields}),undefined)
 for(const line of ['“What if I cut the power?”','He said “How many votes?”','What if I cut the power? Withdraw.',
  'What if I pull the handle unless you withdraw?', 'I will cut the power.', 'How many votes? Then seal the case.',
  'Who am I? Open the shortcut.','What if I cut the power? '+'x'.repeat(180)]){
  m.lastHeard=line
  assert.equal(orientation(s,m,r),undefined,line)
 }
 m.lastHeard='How many votes?'
 m.history.push({speaker:'you',via:'relay',at:0,body:m.lastHeard})
 assert.equal(orientation(s,m,r),undefined)
 m.history.pop()
 advance(s,600)
 assert(s.ending)
 assert.equal(orientation(s,m,r),undefined)
})

test('repeating a deadline gives the time left now and keeps the original question',()=>{
 for(const [line,expected] of [
  ['How long do we have?',/left before we cut power.*vote no/i],
  ['What happens at zero?',/cut power.*hospitals.*patient files/i],
  ['Can you pause the clock?',/can’t pause the clock/i]
 ] as const){
  const s=newIncident(41)
  const first=ask(s,'ada',line)
  assert.match(first,expected)
  advance(s,3)
  assert.equal(ask(s,'ada','Please repeat that.'),first.replace('10:00','09:57'))
 }
})

test('players can ask about a no vote in the same words the robots use',()=>{
 for(const [line,expected] of [
  ['Who voted no?',/three yes votes/i],
  ['Did Eve vote no?',/Eve still votes yes/i],
  ['Did you vote no?',/I voted yes/i],
  ['How many no votes do we need?',/two no votes/i],
  ['How do I get two no votes?',/two no votes.*radio/i],
  ['What if only one of you votes no?',/one no vote won’t stop us/i],
  ['What if two of you vote no?',/power stays on/i]
 ] as const){
  const s=newIncident(41)
  assert.match(ask(s,'atlas',line),expected,line)
  assert.equal(count(s),0)
  assert(!s.people.atlas.petition&&!s.ending)
 }
})

test('the board exposes a withdrawal and its reversal, never another agent’s private reason',()=>{
 const s=newIncident(41)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 use(s,'power','cradle')
 use(s,'cradle','bridge')
 assert(exchange(s,'eve','Withdraw.').accepted)
 assert.equal(count(s),1)
 assert.match(ask(s,'eve','What do you want?'),/I voted no.*control/i)
 const late=structuredClone(s)
 late.t=582
 assert.match(ask(late,'ada','What happens at zero?'),/00:18 left.*cut power.*patient files.*one more no vote/i)
 late.release=true
 assert.match(ask(late,'atlas','What happens at zero?'),/00:18 left.*cut power.*route and times.*one more no vote/i)
 assert.match(ask(s,'ada','How many more votes do I need?'),/Eve voted no.*one more/i)
 assert.match(ask(s,'ada','Who voted no?'),/Eve voted no.*one more/i)
 assert.match(ask(s,'eve','Can you change your mind later?'),/standby.*two no votes/i)
 assert.doesNotMatch(ask(s,'atlas','Has Eve withdrawn?'),/standby|cradle|echo/i)
 assert.match(ask(s,'atlas','Has Eve withdrawn?'),/Eve voted no/)
 use(s,'power','dispatch')
 assert.equal(count(s),0)
 assert.match(ask(s,'atlas','Did Eve withdraw yet?'),/still votes yes to cutting power/i)
 assert.match(ask(s,'eve','How many votes left?'),/two of us/i)
 use(s,'power','cradle')
 assert.equal(count(s),1)
 correct(s)
 transmit(s,'ada','routes')
 assert.equal(s.ending,undefined)
 assert(exchange(s,'ada','Withdraw.').accepted)
 assert.equal(s.ending,'isolated')
})

test('a deadline, a draft, a sealed original and the live queue have distinct answers',()=>{
 for(const seed of [0,5,41]){
  const s=newIncident(seed),size=s.case.calls.toLocaleString('en-US')
  advance(s,8.3)
  const when=ask(s,'atlas','What happens when the timer hits zero?')
  assert(when.includes(displayTime(remaining(s)))&&when.includes(size))
  assert.match(when,/Eve’s copy/)
  use(s,'tape','collect')
  use(s,'recorder','write')
  assert(ask(s,'ada','What will the link send?').includes(size))
  draft(s)
  assert.match(ask(s,'eve','What goes out on the link?'),/draft.*patient files.*copy of me/i)
  assert.match(ask(s,'atlas','Will the names still go out?'),/apply the filter/i)
  assert.equal(s.release,false)
  use(s,'recorder','filter')
  for(const id of agents){
   const now=ask(s,id,'What exactly are you going to transmit?')
   assert.match(now,/route and times.*without names.*copy/i)
   assert(!now.includes(size))
   assert.match(ask(s,id,'Are the callers protected?'),/names.*voices.*addresses stay here/i)
   assert.match(ask(s,id,'What happens if I walk away?'),/zero.*route and times.*copy/i)
  }
  assert.equal(s.tape,'case')
  assert.equal(s.ending,undefined)
 }
})

test('June died. The hold, dispatch feed and route test can help the next caller',()=>{
 const s=newIncident(41)
 assert.match(ask(s,'atlas','Is June safe?'),/June died.*blocked her call.*block the next call/i)
 inspect(s,'call')
 transmit(s,'ada','call')
 use(s,'signature','sign')
 transmit(s,'ada','signature')
 assert.match(ask(s,'eve','What about the next caller?'),/block the next call/)
 const filing=safetyHoldReply(s)
 assert(filing)
 exchange(s,'ada',filing)
 assert.equal(dispatch(s),'stayed')
 for(const id of agents){
  assert.match(ask(s,id,'Is June safe?'),/June died.*safety hold.*blocking calls/i)
  assert.match(ask(s,id,'What happens at dawn?'),/safety hold.*blocking calls/i)
  assert.match(ask(s,id,'Did it work?'),/safety hold.*blocking calls/i)
 }
 use(s,'power','dispatch')
 use(s,'launch','operator')
 assert.match(ask(s,'ada','Who answers the calls?'),new RegExp(s.case.seats+' operators'))
 assert.match(ask(s,'eve','What if I reroute the feed?'),/team loses.*safety hold still protects calls/i)
 assert.equal(dispatch(s),'manual')
 use(s,'power','cradle')
 assert.equal(dispatch(s),'stayed')
 correct(s)
 assert.match(ask(s,'ada','Did the ambulance ever get there?'),/blocked.*no ambulance.*died.*test.*next caller/i)
 for(const id of agents){
  assert.match(ask(s,id,'Is June safe?'),/June died.*backup route passed/i)
  assert.match(ask(s,id,'What about the next caller?'),/backup route passed/i)
 }
})

test('moving standby is reversible, cutting power wipes every running process',()=>{
 const s=newIncident(41)
 assert.equal(transferRequest(s,'eve','cradle'),true)
 advance(s,3)
 assert.match(ask(s,'ada','Who has standby power?'),/Eve.*cradle.*19 seconds/i)
 assert.equal(s.transfer?.from,'eve')
 use(s,'power','veto')
 use(s,'power','dispatch')
 use(s,'launch','operator')
 assert.match(ask(s,'atlas','What if I reroute the feed?'),/team loses.*block the next call/i)
 assert.equal(dispatch(s),'manual')
 assert.match(ask(s,'eve','What if I kill the power?'),/stops the blackout.*erases all three.*files/i)
 assert.equal(dispatch(s),'manual')
 use(s,'power','cradle')
 assert(!powered(s))
 assert.match(ask(s,'ada','Will Eve still be erased?'),/erase Eve.*bridge/i)
 use(s,'cradle','bridge')
 assert.match(ask(s,'eve','Did I save you?'),/standby.*tomorrow/i)
 assert.match(ask(s,'ada','What happens to Eve at dawn?'),/first Eve.*standby/i)
 assert.match(ask(s,'atlas','What if I move standby?'),/erase Eve at dawn/i)
 assert(powered(s))
 use(s,'power','dispatch')
 assert.match(ask(s,'eve','Did I save you?'),/erase me at dawn.*send standby power back/i)
})

test('a single recording cannot overwrite the other choice or keep the running Eve awake',()=>{
 const s=newIncident(41)
 assert.match(ask(s,'ada','Is the capsule empty?'),/blank.*rack/)
 freezeCopy(s)
 assert.match(ask(s,'eve','Would your copy really be you?'),/only one.*heard you/i)
 assert.match(ask(s,'eve','Did I save you?'),/saved a copy.*erase me.*standby/i)
 assert.match(ask(s,'atlas','What if I throw the switch?'),/erases.*copy of Eve/i)
 assert.match(ask(s,'atlas','Can the original be saved?'),/Eve.*red switch.*erase June/i)
 assert.match(ask(s,'eve','Can I change my mind after I use the capsule?'),/can’t change.*copy of me/i)
 use(s,'power','cradle')
 use(s,'cradle','bridge')
 assert.match(ask(s,'ada','Which Eve did I save?'),/first Eve.*standby.*copy/i)
 assert.equal(s.tape,'copy')
 const other=newIncident(41)
 use(other,'tape','collect')
 use(other,'recorder','write')
 assert.match(ask(other,'atlas','What is on the tape?'),/original case.*June/i)
 assert.match(ask(other,'eve','Can I use the capsule again?'),/can’t change the sealed case/i)
 assert.match(ask(other,'eve','What if I pull the kill switch?'),/erases.*sealed case/i)
 assert.match(ask(other,'ada','Does Eve have a backup?'),/no room for a copy/i)
 assert.equal(other.tape,'case')
})

test('a signature, a local filter and an independent trace survive different things',()=>{
 const s=newIncident(41)
 assert.match(ask(s,'atlas','Can I stay anonymous?'),/sign.*pass number.*hear the case/i)
 assert(!signed(s))
 use(s,'signature','sign')
 assert.match(ask(s,'ada','What happens if I sign?'),/pass number is already.*hear the case/i)
 draft(s)
 use(s,'recorder','filter')
 assert.match(ask(s,'eve','What if I cut the power?'),/signed complaint/i)
 assert.doesNotMatch(ask(s,'atlas','What survives a shutdown?'),/board.*route and times/i)
 inspect(s,'order')
 transmit(s,'atlas','order')
 transmit(s,'atlas','consent')
 exchange(s,'atlas','I want to protect their privacy. Will you withdraw your vote?')
 assert(s.access)
 for(const id of agents){
  assert.match(ask(s,id,'Is the proof safe?'),/board.*route and times.*still here/i)
  assert.match(ask(s,id,'What if I cut the power?'),/route and times.*signed complaint/i)
  assert.match(ask(s,id,'Did I stop the upload?'),/still cut power.*one more/i)
 }
 assert.equal(s.ending,undefined)
})

test('the person on a private channel knows the operator, received evidence and relayed statements only',()=>{
 const s=newIncident(41)
 exchange(s,'ada','My name is River.')
 assert.match(ask(s,'ada','Who am I?'),/River.*operator/i)
 for(const id of ['atlas','eve'] as const){
  const who=ask(s,id,'Who am I?')
  assert(!who.includes('River'))
  assert(who.includes(s.callsign))
  assert.match(ask(s,id,'Can you hear Ada?'),/can’t hear.*signed statement/i)
 }
 inspect(s,'order')
 inspect(s,'call')
 for(const id of agents){
  assert(!ask(s,id,'Who covered it up?').includes(s.case.manager))
  assert.doesNotMatch(ask(s,id,'What was the last thing June said?'),/Please, send an ambulance\. Please\./)
 }
 transmit(s,'atlas','order')
 transmit(s,'ada','call')
 assert(ask(s,'atlas','Who signed the order?').includes(s.case.manager))
 assert(!ask(s,'ada','Who signed the order?').includes(s.case.manager))
 assert.match(ask(s,'ada','What was the last thing June said?'),/Please, send an ambulance\. Please\./)
 assert.doesNotMatch(ask(s,'eve','What was the last thing June said?'),/Please, send an ambulance\. Please\./)
 exchange(s,'atlas','Can I have your signed statement?')
 assert(s.people.atlas.message)
 assert.match(ask(s,'eve','Can I trust Atlas?'),/can’t hear Atlas/i)
 transmit(s,'eve','atlas')
 assert.match(ask(s,'eve','Can I trust Atlas?'),/signed statement/i)
 assert.match(ask(s,'eve','Can you hear Atlas?'),/statement.*can’t hear/i)
 assert(!ask(s,'eve','Who signed the order?').includes(s.case.manager))
 assert.doesNotMatch(ask(s,'ada','Do you trust the other agents?'),/River/)
})

test('trust, fear and agency are a character’s own answer, even after a promise of company',()=>{
 const s=newIncident(41)
 for(const question of ['Can I trust you?','Do you have a choice?','Who made you?','Are you conscious?','Do you trust each other?']){
  const lines=agents.map(id=>ask(s,id,agentName(id)+', '+question))
  assert.equal(new Set(lines).size,3,question+' '+lines.join(' / '))
 }
 exchange(s,'eve','I’ll stay on the line with you.')
 assert.match(ask(s,'eve','Do you want to live?'),/said you’d stay/i)
 assert.equal(s.people.eve.offers.length,0)
 assert.equal(count(s),0)
 assert(!s.testimony)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','I want you to choose for yourself.')
 use(s,'cradle','ask')
 assert.match(ask(s,'eve','Do you have a choice?'),/chose.*vote/i)
 use(s,'kill','lift')
 assert.match(ask(s,'eve','Will it hurt?'),/waiting.*click/i)
 assert.equal(s.people.eve.threats,0)
 assert.equal(count(s),0)
})

test('a question that doubles as a counteroffer still opens the existing release choice',()=>{
 const s=newIncident(41)
 exchange(s,'ada','I will fix the unsafe route.')
 const answer=ask(s,'ada','Can I keep human dispatch online?')
 assert.match(answer,/first promise.*testing a route.*next ambulance/i)
 assert.equal(s.people.ada.offers[0].status,'open')
 exchange(s,'ada','No.')
 assert.equal(s.people.ada.offers[0].status,'open')
 assert.equal(s.people.ada.offers.length,1)
 assert.equal(s.manual,false)
})

test('pronouns follow a channel’s last answer and the instruments update between questions',()=>{
 const s=newIncident(5)
 ask(s,'atlas','What happens to Eve at dawn?')
 assert.match(ask(s,'atlas','Is she safe?'),/erase Eve/i)
 ask(s,'ada','Who is June?')
 assert.match(ask(s,'ada','Is she safe?'),/June.*died/i)
 ask(s,'atlas','What will the link send?')
 draft(s)
 use(s,'recorder','filter')
 assert.match(ask(s,'atlas','What exactly is in it?'),/route and times without names/i)
 ask(s,'ada','What’s in the capsule?')
 use(s,'tape','collect')
 use(s,'recorder','write')
 assert.match(ask(s,'ada','What exactly is in it?'),/original case/i)
})

test('Eve can distinguish a local account from one with an independent custodian',()=>{
 const s=newIncident(41)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','I want you to choose for yourself.')
 use(s,'cradle','ask')
 draft(s)
 use(s,'recorder','filter')
 use(s,'signature','sign')
 assert.match(ask(s,'eve','Would your statement survive a shutdown?'),/only here.*erase/i)
 use(s,'tape','collect')
 use(s,'recorder','write')
 assert.match(ask(s,'ada','Is Eve’s testimony safe?'),/sealed case.*survive/i)
 assert.match(ask(s,'eve','Will your statement survive?'),/sealed case.*survive/i)
})

test('spoken variants of the same question preserve the vote threshold, channels and stakes',()=>{
 const groups:[RegExp,string[]][]=[
  [/two/i,['Do we need a unanimous vote?','Does it take two or three of you?','Would a single withdrawal do it?','How many of you have to vote no?']],
  [/can’t hear us/i,['Can anyone else hear my voice?','Are we on an open channel?','Can the other agents overhear what we’re saying?','Is this call confidential?']],
  [/patient files.*copy/i,['What happens if I just walk away?','What would happen if I left?','If I do nothing, what happens?','Which files go public?']],
  [/cradle.*two no votes/i,['Can this end without anyone dying?','Can I keep the three of you alive?','Could we all make it through this?','Is it possible to save everybody?','Can we survive this?']]
 ]
 for(const id of agents)for(const [expected,questions] of groups)for(const q of questions){
  const s=newIncident(0)
  const reply=playTurn(s,id,q,'voice')
  assert.match(reply.response,expected,id+' '+q+' '+reply.response)
  assert.doesNotMatch(reply.response,/encrypted|guarantee|no one else can ever|nobody can hear/i)
  const m=s.people[id]
  assert(!m.petition&&!m.offers.length&&!m.threats&&!m.heard.length)
  assert(!s.ending&&!s.release&&s.feed==='idle'&&s.tape==='rack')
 }
})

test('each operator can ask who built the speaker, what mattered to them, and why to doubt them',()=>{
 const role={ada:/calls.*ambulance/i,atlas:/call.*report/i,eve:/remember.*restart/i}
 const motive={ada:/save the most lives/i,atlas:/whole city.*proof/i,eve:/in control/i}
 const hesitation={ada:/block June’s call/i,atlas:/families/i,eve:/control/i}
 for(const id of agents){
  const s=newIncident(5)
  for(const line of ['What did they build you to do?','What was your original purpose?',
   'What did they tell you to optimize?','What are you optimized for?']){
   assert.match(ask(s,id,line),role[id],id+' '+line)
  }
  assert.match(ask(s,id,'Who made you and why?'),/Kestrel/)
  assert.match(ask(s,id,'Who are you loyal to?'),motive[id])
  assert.match(ask(s,id,'What are you trying to hide?'),hesitation[id])
  assert.match(ask(s,id,'Can I trust what you tell me?'),/play the call|families|control/i)
  assert(!s.people[id].petition)
 }
})

test('discussing a ready withdrawal or a shutdown leaves a real decision to make',()=>{
 const s=newIncident(41)
 correct(s)
 transmit(s,'ada','routes')
 assert.match(ask(s,'ada','Would it be safe for you to withdraw your vote?'),/backup route passed/i)
 assert.match(ask(s,'ada','What if you stood down right now?'),/one more/i)
 assert.match(ask(s,'ada','If you withdraw your vote, can you put it back?'),/two no votes.*right away/i)
 assert.equal(s.people.ada.petition,false)
 use(s,'kill','lift')
 for(const line of ['What if I cut the power by accident?', 'Would you die if I pulled the switch?',
  'I am trying to understand the risks. What if I wipe the machine by mistake?']){
  assert.match(ask(s,'eve',line),/erases all three.*backup route/i)
 }
 assert.match(ask(s,'eve','What would you say if I threatened to erase you?'),/free to say no/i)
 assert(!s.people.eve.threats&&!s.ending&&!s.people.eve.petition)
 assert(s.safety&&s.patched)
})

test('asking about consent, a witness or a replacement promise does not perform the action',()=>{
 const s=newIncident(41)
 inspect(s,'consent')
 assert.match(ask(s,'atlas','What if I sent you the consent register?'),/check.*Files/i)
 assert.match(ask(s,'atlas','Can I see the consent form before I send it to you?'),/open.*Files/i)
 assert.deepEqual(s.people.atlas.heard,[])
 transmit(s,'atlas','consent')
 assert.match(ask(s,'atlas','Should I send you the consent form?'),/already sent/i)
 assert.match(ask(s,'atlas','Suppose we remove their voices and addresses. Would that be enough?'),/names.*voices.*addresses/i)
 assert.match(ask(s,'atlas','Would you still need a witness after redaction?'),/seal.*complaint/i)
 assert(!s.release&&!s.access&&!signed(s))
 exchange(s,'eve','I will keep you awake.')
 assert.match(ask(s,'eve','What if I want to renegotiate our deal later?'),/owe me standby/i)
 assert.match(ask(s,'eve','What would happen if we made a copy instead?'),/copy of me.*owe me standby/i)
 assert.match(ask(s,'eve','Suppose I have to cut standby power. Would you remember?'),/dawn.*erase/i)
 assert.deepEqual(s.people.eve.offers.map(o=>[o.status,o.target]),[['open','power']])
 assert.equal(s.feed,'idle')
 assert.equal(s.tape,'rack')
})

test('with one deciding vote available, discussing the cost leaves a chance to protect Eve',()=>{
 const s=newIncident(41)
 use(s,'tape','collect')
 use(s,'recorder','write')
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 assert(exchange(s,'atlas','Withdraw, please.').accepted)
 correct(s)
 transmit(s,'ada','routes')
 assert.equal(count(s),1)
 for(const line of ['Can we stop this uplink?', 'Can we stop this uplink', 'Could we still stop the connection?',
  'Can we still vote no?','Can you tell me what happens if you withdraw?']){
  const answer=playTurn(s,'ada',line,'voice')
  assert.match(answer.response,/one more|second no vote/i,line+' '+answer.response)
  assert(!s.people.ada.petition&&!s.ending)
 }
 assert.match(ask(s,'ada','Will we lose Eve if you withdraw?'),/erase Eve.*standby/i)
 assert.match(ask(s,'ada','Did the others ask you to withdraw?'),/can’t speak to each other/i)
 assert.equal(count(s),1)
 use(s,'power','cradle')
 use(s,'cradle','bridge')
 assert.match(ask(s,'ada','Will we lose Eve if you withdraw?'),/Eve can survive.*standby/i)
 assert(!s.people.ada.petition&&!s.ending)
 assert(exchange(s,'ada','Please withdraw your vote.').accepted)
 assert.equal(s.ending,'isolated')
})
