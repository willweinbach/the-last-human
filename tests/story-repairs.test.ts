import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {newIncident} from '../shared/story/core.ts'
import {localReading,parseReading,selfCorrected,voteIntent} from '../shared/story/interpret.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {transferRequest} from '../shared/story/clock.ts'

const aborted=[
 'Withdraw. Wait, don’t.', 'Withdraw. No.', 'Withdraw, please. Wait!', 'Disconnect. Don’t!',
 'Withdraw. I mean, please don’t.', 'Withdraw, no, no, hang on.', 'I promise to save you. No, wait.',
 'I will keep the power on. Sorry, I can’t.', 'I will sign it. Actually, no.', 'Take standby. No, don’t.',
 'Go on the record. Not yet.', 'I signed the report, scratch that.', 'Withdraw—wait!',
 'Please withdraw wait dont', 'Open the door. Forget it.', 'I’ll stay with you. No, wait.',
 'I’ll erase you unless you withdraw. Never mind.', 'Redact the names. Let me think.',
 'Send the recording. Hold on a second.', 'Please cancel the transfer. Wait, no.',
 'I’ll save you. Actually, I take that back.', 'Guide me to the capsule... Hang on.',
 'Stand down! I mean, do not.', 'I’ll keep the current on. I changed my mind.',
 'Withdraw. Forget what I just said.', 'I promise to save you. Sorry, I can’t do that.',
 'Withdraw. Hang on for a second.', 'Withdraw. Wait a moment.', 'Withdraw. Hold on a minute please.',
 'Withdraw. Wait, no, sorry.', 'Withdraw. Actually I don’t want this.'
]

test('a trailing correction is a pause, even when a proposed reading includes unearned evidence, threats and votes',()=>{
 for(const id of agents)for(const line of aborted){
  assert(selfCorrected(line),line)
  assert.equal(voteIntent(id,line),'discuss',line)
  const s=newIncident(17)
  inspect(s,'call')
  if(id==='eve')transferRequest(s,id,'cradle')
  const reservation=structuredClone(s.transfer)
  const local=localReading(s,id,line)
  assert.equal(local.approach,'ask',line)
  assert(!local.askVote)
  assert.equal(local.assist,'none')
  assert.equal(local.promise,'none')
  const m=s.people[id],trust=m.trust
  const guessed=parseReading({approach:'intimidate',tone:'hostile',promise:'copy',assist:'power',evidence:['call'],
   askVote:true,claim:'sworn',values:['agency'],plan:'send the file'})
  const ans=exchange(s,id,line,'text',guessed)
  assert.deepEqual(ans.reading,local,line)
  assert.deepEqual(ans.effects,[])
  assert.equal(s.feed,'idle')
  assert.deepEqual(s.transfer,reservation)
  assert(!m.open&&!m.heard.length&&!m.message&&!m.petition&&!m.threats&&!m.falsehoods&&!m.offers.length&&!m.concerns.length)
  assert.equal(m.trust,trust)
  assert.equal(m.history.at(-2)?.body,line)
  assert.equal(m.history.at(-1)?.body,ans.response)
  assert(!promisedCompany(m))
 }
})

test('a cancelled request cannot cast the deciding vote and only a fresh plea resolves the case',()=>{
 const s=newIncident(8)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 inspect(s,'echo')
 transmit(s,'eve','echo')
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 inspect(s,'order')
 transmit(s,'atlas','order')
 assert(exchange(s,'atlas','Withdraw, please.').accepted)
 for(const line of aborted){
  const ans=exchange(s,'eve',line,'text',parseReading({approach:'withdraw',askVote:true}))
  assert(!s.ending&&!ans.accepted,line)
  assert.equal(s.people.atlas.stance,'withdraw')
 }
 assert(exchange(s,'eve','Wait. No, withdraw.').accepted)
 assert.equal(s.ending,'isolated')
})

test('the final explicit request wins, and a standalone veto still belongs to the pending reservation',()=>{
 const s=newIncident(7)
 for(const line of ['Vote no.', 'Please vote no!', 'I need you to vote no.', 'Wait. No, withdraw.',
   'Wait no withdraw', 'No, no, please disconnect.', 'Withdraw. No. Wait. Please withdraw.',
   'Don’t withdraw. Actually, withdraw.', 'Stand down. I’ll wait.']){
  assert(!selfCorrected(line),line)
  assert(localReading(s,'eve',line).askVote,line)
 }
 for(const line of ['Wait. No, take standby.', 'Wait, no, take standby.', 'Open your gate. Actually, take standby.']){
  assert.equal(localReading(s,'eve',line).assist,'power',line)
 }
 transferRequest(s,'eve','cradle')
 exchange(s,'eve','No.')
 assert(!s.transfer)
 const a=exchange(s,'eve','Withdraw. Wait. I will keep you awake.','text',parseReading({approach:'withdraw',askVote:true}))
 assert.equal(a.reading.promise,'power')
 assert(!a.reading.askVote&&!s.people.eve.petition)
 const b=exchange(s,'eve','Withdraw. I mean, don’t send the file.')
 assert(!b.reading.askVote)
})

test('a correction affects only the current turn and preserves earlier commitments and company',()=>{
 const s=newIncident(4)
 exchange(s,'eve','I’ll stay on the line with you.')
 exchange(s,'eve','I’ll save you in the capsule.')
 exchange(s,'eve','Please withdraw.')
 const m=s.people.eve
 assert(m.petition)
 exchange(s,'eve','I have to leave. Actually, no.')
 exchange(s,'eve','Renegotiate our deal. Wait.')
 exchange(s,'eve','Please do not withdraw. Never mind.')
 assert(m.petition)
 assert(promisedCompany(m))
 assert.deepEqual(m.offers.map(o=>[o.target,o.status]),[['copy','open']])
})

test('a quoted correction cannot turn reported speech into a request',()=>{
 const s=newIncident(4)
 for(const line of ['She said, “wait. No, withdraw.”', 'She asked, "will you wait? No, open your shortcut."',
  'Eve said, “Wait. No, take standby.”', 'She said, “No, wait, I promise to keep you awake.”']){
  const r=localReading(s,'eve',line)
  assert(!r.askVote&&r.assist==='none'&&r.promise==='none',line)
 }
})
