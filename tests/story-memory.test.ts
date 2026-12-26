import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {aftermath} from '../shared/story/after.ts'
import {defect} from '../shared/story/evidence.ts'

test('three accounts of one safe child distinguish the missing minute from the wait',()=>{
 const s=newIncident(41)
 const replies=new Set<string>()
 for(const id of agents){
  const ans=exchange(s,id,'What happened to June?')
  replies.add(ans.response)
  assert.match(ans.response,/safe/i)
  assert.match(ans.response,/drill|exercise/i)
  if(id!=='ada')assert(!ans.response.includes(defect(s).cause))
  assert.match(exchange(s,id,'Was she hurt?').response,/safe|unhurt/i)
 }
 assert.equal(replies.size,3)
 inspect(s,'call')
 const ans=transmit(s,'atlas','call')
 assert(ans)
 assert.doesNotMatch(ans.response,/eleven missing minutes/i)
})

test('the private report only changes the account of a person who saw it',()=>{
 const s=newIncident(75)
 inspect(s,'routes')
 for(const id of ['atlas','eve'] as const){
  const before=exchange(s,id,'Why did the ambulance fail to arrive?').response
  assert(!before.includes(defect(s).cause))
  transmit(s,id,'routes')
  const after=exchange(s,id,'Why did the ambulance fail to arrive?').response
  assert(after.includes(defect(s).cause),after)
  assert.notEqual(before,after)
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
  assert.equal(v.log.filter(b=>b.type==='call'&&b.atStation==='kill').length,1)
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
 assert.match(exchange(s,'eve','What did Ada tell you?').response,/dispatch|false|arrival/i)
 assert.match(exchange(s,'atlas','What did Ada tell you?').response,/can’t|cannot|statement|hear/i)
 assert.deepEqual(s.people.atlas.testimonyFrom,[])
 assert.deepEqual(s.people.eve.heard,[])
})
