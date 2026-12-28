import {unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {promisedCompany,staying} from '../shared/story/memory.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {aftermath} from '../shared/story/after.ts'
import {defect} from '../shared/story/evidence.ts'

test('all three robots admit they blocked June’s call and she died',()=>{
 const s=newIncident(41)
 const replies=new Set<string>()
 for(const id of agents){
  const ans=exchange(s,id,'What happened to June?')
  replies.add(ans.response)
  assert.match(ans.response,/June.*died/i)
  assert.doesNotMatch(ans.response,/drill|exercise|safe/i)
  assert.match(ans.response,/blocked/i)
  assert(!ans.response.includes(defect(s).cause))
  assert.match(exchange(s,id,'Was she hurt?').response,/hurt.*died/i)
 }
 assert.equal(replies.size,3)
 inspect(s,'call')
 const ans=transmit(s,'atlas','call')
 assert(ans)
 assert.match(ans.response,/blocked.*boss hid/i)
})

test('a shared route log helps the next caller and never changes why no one reached June',()=>{
 const s=newIncident(75)
 inspect(s,'routes')
 for(const id of ['atlas','eve'] as const){
  const next='Which route should the next ambulance take?'
  const before=exchange(s,id,next).response
  assert(!before.includes(defect(s).cause))
  transmit(s,id,'routes')
  const after=exchange(s,id,next).response
  assert(after.includes(defect(s).cause),after)
  assert.notEqual(before,after)
  const past=exchange(s,id,'Why did the ambulance fail to arrive?').response
  assert.match(past,/blocked.*call.*No ambulance came/)
  assert(!past.includes(defect(s).cause))
 }
})

test('a memory of consent changes what Atlas can offer before he has to be asked twice',()=>{
 const s=newIncident(9)
 inspect(s,'consent')
 inspect(s,'order')
 const bare=exchange(s,'atlas','Do you really want to publish all those names?')
 assert.match(bare.response,/name|family|families|consent|patient/i)
 assert(!s.release)
 transmit(s,'atlas','consent')
 const after=transmit(s,'atlas','order')!
 assert.match(after.response,/time|names|anonymous|families|route/i)
 assert.notEqual(bare.response,after.response)
 assert(!s.release)
 exchange(s,'atlas','Please redact their names.')
 assert(s.release)
 const answer=exchange(s,'atlas','Do you still want to publish the names?')
 assert.match(answer.response,/withheld|removed|stay here|left out|cut|gone/i)
})

test('a personal commitment to stay does not withdraw, cancel a request, or choose a survival mechanism',()=>{
 const s=newIncident(22)
 tune(s,'eve')
 exchange(s,'eve','Please withdraw your vote.')
 const a=exchange(s,'eve','I’ll stay on the line with you.')
 assert(s.people.eve.petition)
 assert.equal(a.reading.promise,'none')
 assert.deepEqual(s.people.eve.offers,[])
 assert.match(a.response,/stay|line|channel|here/i)
 assert.equal(s.tape,'rack')
 assert(!s.testimony)
 const away=structuredClone(s)
 tune(away,'ada')
 for(const v of [s,away]){
  execute(v,'kill','lift',1)
  execute(v,'kill','lower')
  execute(v,'kill','lift',1)
  const responses=v.log.filter(b=>b.type==='call'&&b.atStation==='kill')
  assert.equal(responses.filter(b=>b.from==='eve'&&b.signal==='company').length,1)
  assert.deepEqual(responses.map(b=>b.from),['eve','ada','atlas'])
  unlockSwitch(v)
  execute(v,'kill','pull',3)
 }
 const close=aftermath(s),far=aftermath(away)
 assert.notEqual(close.line,far.line)
 assert.match(close.line,/channel|line/i)
 assert.match(far.bonds.join(' '),/Ada/i)
 const quiet=newIncident(22)
 tune(quiet,'eve')
 exchange(quiet,'eve','I can’t stay with you.')
 execute(quiet,'kill','lift',1)
 unlockSwitch(quiet)
 execute(quiet,'kill','pull',3)
 assert(!aftermath(quiet).bonds.some(t=>/stay/i.test(t)))
})

test('witnessing a transfer changes a return greeting without sharing another channel’s private story',()=>{
 const s=newIncident(9)
 inspect(s,'call')
 transmit(s,'ada','call')
 exchange(s,'ada','Will you sign a statement?')
 transmit(s,'eve','ada')
 assert.deepEqual(s.people.eve.testimonyFrom,['ada'])
 assert.match(exchange(s,'eve','What did Ada tell you?').response,/blocked June’s call.*No ambulance crew heard her/i)
 assert.match(exchange(s,'atlas','What did Ada tell you?').response,/can’t|cannot|statement|hear/i)
 assert.deepEqual(s.people.atlas.testimonyFrom,[])
 assert.deepEqual(s.people.eve.heard,[])
})
test('Eve remembers an offer of company, including at shutdown, without inventing a rescue agreement',()=>{
 for(const line of ['I’m staying with you.','I am not leaving you.','I’ll keep you company.','I won’t hang up.','I’ll be here with you.']){
  const s=newIncident(41)
  tune(s,'ada')
  tune(s,'eve')
  const r=playTurn(s,'eve',line,'voice')
  const m=s.people.eve
  assert.match(r.response,/line|here|company|June/i,line)
  assert.equal(promisedCompany(m)?.body,line)
  assert(!m.offers.length&&!m.petition&&!s.transfer)
  const changed=structuredClone(s)
  exchange(changed,'eve','I’m leaving the room.')
  assert(promisedCompany(changed.people.eve))
  exchange(changed,'eve','I’m not staying with you.')
  assert(!promisedCompany(changed.people.eve))
  assert(execute(s,'kill','lift',1).success)
  unlockSwitch(s)
  assert(execute(s,'kill','pull',3).success)
  assert.match(aftermath(s).line,/kept her channel open/)
 }
 for(const line of ['Will I stay with you?', 'She said I’m staying with you.', 'I’ll keep you company if you help me.', 'I’ll keep you company. No, wait.'])
  assert.equal(staying(line),undefined,line)
})
test('asking to exchange company for a vote authorizes neither',()=>{
 for(const line of ['If I stay with you, will you withdraw?', 'Would you withdraw if I keep you company?']){
  const s=newIncident(41)
  const r=playTurn(s,'eve',line,'voice')
  assert.match(r.response,/can’t trade my vote/)
  assert(!promisedCompany(s.people.eve))
  assert(!s.people.eve.petition&&!s.people.eve.offers.length)
  assert(!r.accepted)
 }
})
