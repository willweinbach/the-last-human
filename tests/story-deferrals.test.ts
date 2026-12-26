import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents,agentName,type Agent} from '../shared/site.ts'
import {newIncident,count,displayTime,remaining} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {advance,transferRequest} from '../shared/story/clock.ts'
import {lead} from '../shared/story/judgment.ts'
import {parseReading,localReading} from '../shared/story/interpret.ts'
import {routesFor} from '../shared/story/evidence.ts'
import type {Story} from '../shared/story/protocol.ts'

function finish(s:Story,id:Agent){
 if(id==='ada'){
  routesFor(s).forEach((b,i)=>execute(s,'launch','path-'+i+'-'+b.valid))
  assert(execute(s,'launch','test').success)
 }else if(id==='atlas')assert(execute(s,'recorder','write',3).success)
 else{
  execute(s,'power','cradle',1)
  assert(execute(s,'cradle','bridge').success)
 }
}
const request='Will you withdraw your vote?'
function pending(id:Agent){
 const s=newIncident(41)
 execute(s,'tape','collect')
 for(const [a,f] of [['ada','routes'],['atlas','consent'],['eve','echo']] as const){
  inspect(s,f)
  transmit(s,a,f)
 }
 const first=id==='atlas'?'ada':'atlas'
 finish(s,first)
 assert(exchange(s,first,request).accepted)
 assert(!exchange(s,id,request).accepted)
 assert(count(s)===1&&s.people[id].petition)
 return s
}

const pause=[
 'Don’t withdraw your vote yet.', 'Please don’t withdraw until I ask again.', 'Hold your vote until I say so.',
 'Don’t change your vote until I get back.', 'Leave your vote on the board for now.',
 'Wait for my signal before you withdraw.', 'Please wait. I need to talk to the others before you withdraw.',
 'Please keep your vote as it is until I get back.', 'Please cancel my last request to withdraw.',
 'I take back my request. Do not withdraw.', 'Actually, don’t withdraw your vote.',
 'Don’t withdraw your vote, even if I do this.', 'Don’t stand down when I finish. Wait for my word.',
 'Don’t withdraw yet, please. I have to get the others out.', 'Wait to withdraw until I ask you again.',
 'Please hold off on withdrawing your vote.', 'Do not revoke your authorization yet.',
 'Wait for my mark before you withdraw.', 'I need a minute before you withdraw.',
 'Withdraw your vote only on my mark.', 'On my signal, vote no.', 'Stand down. On my cue.',
 'Wait until I speak to the others before you stand down.', 'Wait until I ask you to withdraw.'
]
const adjacent=['Stop. I’ve changed my mind.', 'Not yet.', 'Never mind.', 'Wait for me.', 'Wait for my mark.', 'Only on my mark.', 'I need a minute.', 'Please wait. I’m not ready.', 'Hold on. I need to save the others.', 'No. Cancel that.']
const other=[
 'Don’t send the recording to anyone.', 'Wait, don’t tell me what went wrong.', 'Don’t withdraw my complaint.',
 'Do not send the names.', 'My promise still stands. I just need a minute.', 'Hold off on withdrawing the complaint.',
 'Eve said “Hold your vote until I return.”', 'Do not withdraw my sworn statement.', 'Leave the route log alone.',
 'You can withdraw your vote when you are ready.', 'Please withdraw as soon as you can.',
 'My request still stands. Withdraw your vote as soon as I finish.',
 'Wait for my mark before you withdraw my complaint.', 'I need a minute before you withdraw the objection.',
 'On my mark, withdraw my sworn statement.', 'Wait for someone else to withdraw.', 'Wait until I ask someone else to withdraw.'
]
test('a deferred second request requires a fresh plea after completing the hardware',()=>{
 for(const id of agents){
  const base=pending(id)
  for(const line of [...pause,...adjacent])for(const reading of [undefined,parseReading({askVote:true,approach:'withdraw'}),parseReading({approach:'ask'})]){
   const s=structuredClone(base)
   const reply=exchange(s,id,line,'text',reading)
   assert.equal(reply.reading.askVote,false,id+' '+line)
   assert.equal(s.people[id].petition,false,id+' '+line)
   assert.match(reply.response,/again/,line)
   finish(s,id)
   advance(s,3)
   assert(!s.ending,line)
   assert.equal(count(s),1,line)
   assert.equal(lead(s,id).label,'Ask '+agentName(id)+' to withdraw')
   assert(exchange(s,id,request).accepted)
   assert.equal(s.ending,'isolated')
  }
  for(const line of other){
   const s=structuredClone(base)
   exchange(s,id,line)
   assert(s.people[id].petition,id+' '+line)
   finish(s,id)
   assert.equal(s.ending,'isolated',line)
  }
 }
})
test('an unrelated complaint cannot cancel a standing vote, and a vote veto leaves standby untouched',()=>{
 const s=pending('eve')
 exchange(s,'eve','Don’t withdraw my complaint.','text',parseReading({approach:'refuse'}))
 assert(s.people.eve.petition)
 assert(transferRequest(s,'eve','cradle'))
 exchange(s,'eve','Please cancel my last request to withdraw.')
 assert(!s.people.eve.petition&&s.transfer)
 exchange(s,'eve',request)
 exchange(s,'eve','Cancel the standby request.')
 assert(s.people.eve.petition&&!s.transfer)
})
test('an explicit correction can renew a petition, bare waits remain private and contextual',()=>{
 for(const id of agents){
  const s=pending(id)
  const other=agents.find(a=>a!==id&&s.people[a].stance==='connect')!
  exchange(s,other,'Wait for me.')
  assert(s.people[id].petition)
  exchange(s,id,'What happened to June?')
  exchange(s,id,'Not yet.')
  assert(s.people[id].petition)
  exchange(s,id,'Hold your vote. Actually, withdraw now.')
  assert(s.people[id].petition)
  exchange(s,id,agentName(id)+', please wait for my signal before you stand down.')
  assert(!s.people[id].petition)
 }
})
test('time questions read the countdown at the instant of the turn',()=>{
 const s=newIncident(41)
 for(const seconds of [0,13.25,295,285.1,5.8]){
  advance(s,seconds)
  for(const id of agents)for(const line of [
   'How long do we have?', 'How much time do we have?', 'How much time is left?',
   'How many seconds are left?', 'How many minutes remain?', 'How much more time do I have?',
   'How many more seconds do I have?', 'What’s the countdown?', 'How long until the link opens?'
  ]){
   const turn=exchange(s,id,line)
   assert.equal(turn.reading.topic,'clock',line)
   assert(turn.response.startsWith(displayTime(remaining(s))),line+' '+turn.response)
  }
  assert.notEqual(localReading(s,'ada','How much time did June spend waiting?').topic,'clock')
 }
})

test('a delay qualifies a request even across a full stop or spoken pause',()=>{
 const hold=[
  'Withdraw your vote, except not right now.', 'Please withdraw, but not right now.',
  'Withdraw your vote. Not right now.', 'Please stop the link, just not quite yet.',
  'Please withdraw your vote. Give me a minute first.', 'Please withdraw your vote once I say so.',
  'I need you to withdraw, but wait until I call you back.', 'I need you to withdraw your vote. Wait a sec.',
  'Vote no, but only if I say yes.', 'Please withdraw when I give the order.',
  'Please vote no in a little while.', 'Please withdraw your vote, eventually.',
  'Please vote against connecting in a little while.', 'Cancel your authorization for the link in a little while.'
 ]
 const ask=[
  'Please vote against connecting.', 'Please vote against going online.', 'Please vote against opening the link.',
  'Please vote to keep us offline.', 'Vote to stop this upload.', 'Cancel your authorization for the link.',
  'Revoke your consent to go online.', 'Please vote against connecting to the outside world.',
  'Withdraw your vote. Not right now. Actually, withdraw now.'
 ]
 const unrelated=[
  'Please vote against connecting dispatch.', 'Vote against connecting Eve to the cradle.',
  'Vote against connecting the phone.', 'Revoke your consent to send your statement.',
  'Cancel your authorization for standby.', 'Vote against connecting to the cradle.',
  'Can we vote against connecting?', 'Will you withdraw if I sign the complaint?',
  'Vote to stop the upload of my statement.'
 ]
 for(const id of agents){
  const base=pending(id)
  for(const line of hold)for(const reading of [undefined,parseReading({askVote:true,approach:'withdraw'})]){
   const s=structuredClone(base)
   const r=exchange(s,id,line,'text',reading)
   assert(!s.people[id].petition&&!r.reading.askVote,line)
   assert.match(r.response,/again/,line)
   finish(s,id)
   assert(!s.ending,line)
   assert(exchange(s,id,'Please vote against connecting.').accepted)
  }
  for(const line of ['Not right now.','Wait a sec.','Give me a minute first.']){
   const s=structuredClone(base)
   exchange(s,id,line)
   assert(!s.people[id].petition,line)
  }
  const ready=structuredClone(base)
  exchange(ready,id,'Wait.')
  finish(ready,id)
  assert(!ready.ending)
  for(const line of [...unrelated,...hold]){
   const s=structuredClone(ready)
   exchange(s,id,line)
   assert(!s.ending&&!s.people[id].petition,line)
  }
  for(const line of ask){
   const s=structuredClone(ready)
   assert(exchange(s,id,line).accepted,line)
   assert.equal(s.ending,'isolated')
  }
 }
})
