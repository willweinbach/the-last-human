import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {transmit} from '../shared/story/conversation.ts'
import {newIncident} from '../shared/story/core.ts'
import {pickup} from '../shared/story/discovery.ts'
import {documentFor} from '../shared/story/evidence.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'

test('record times put standing permission and each actual choice before its consequence',()=>{
 for(let seed=1;seed<=32;seed++){
  const s=newIncident(seed)
  const page=(id:Parameters<typeof documentFor>[1])=>documentFor(s,id)
  const consent=page('consent'),routes=page('routes'),call=page('call'),order=page('order'),echo=page('echo')
  const plan=order.body.match(/(\d\d:\d\d)\s+Atlas/)![1]+':00'
  const cut=call.body.match(/^\d\d:\d\d:\d\d/)![0]
  const times={consent:consent.time,plan,rescue:routes.time,cut,call:call.time,test:echo.time,order:order.time,report:page('signature').time,erasure:s.case.deadline}
  const ordered=Object.entries(times).sort((a,b)=>a[1].localeCompare(b[1]))
  assert.deepEqual(ordered.map(([id])=>id),Object.keys(times))
  assert.equal(new Set(Object.values(times)).size,ordered.length)
  assert.equal(routes.time,'01:12:50')
  assert.match(consent.lead,/If a call fails/i)
  assert.match(consent.body,/standing permission/)
  assert.doesNotMatch(consent.body+consent.lead,/they blocked|who blocked|June|cut the|calls were/i)
  assert.match(routes.lead,/Keep the rescue line open/)
  assert.match(order.lead,/Hide the fact.*blocked/)
 }
})
for(const via of ['text','voice'] as const)for(const id of agents){
 test(id+' treats the order as private until presented on this channel by '+via,()=>{
  const s=newIncident(41),stale={reading:parseReading({approach:'personal'}),reply:'It was somebody else.'}
  const ask=(line:string)=>playTurn(s,id,line,via,via==='voice'?stale:undefined).response
  const author=['Who covered it up?','Who ordered the cover up?', 'Who signed the order?', 'Who took June out of the report?', 'Who hid June’s call?']
  const timing=['When did you plan this?', 'When did you decide to cut power?', 'Who planned the blackout?']
  for(const found of [false,true]){
   if(found)pickup(s,'order')
   for(const line of [...author,...timing]){
    const answer=ask(line)
    assert.match(answer,/order|signature/,line+' → '+answer)
    assert.ok(!answer.includes(s.case.manager)&&!/1:00|twelve minutes|1:41/.test(answer),answer)
   }
  }
  transmit(s,id,'order')
  assert.ok(s.people[id].heard.includes('order'))
  for(const line of author){
   const answer=ask(line)
   assert.ok(answer.includes(s.case.manager),line+' → '+answer)
   assert.match(answer,/1:41/)
  }
  for(const line of timing)assert.match(ask(line),/1:00.*twelve minutes/)
 })
 test(id+' follows the subject instead of an isolated keyword by '+via,()=>{
  const s=newIncident(41)
  const ask=(line:string)=>playTurn(s,id,line,via).response
  assert.notEqual(localReading(s,id,'You helped kill a little girl').topic,'switch')
  assert.match(ask('You helped kill a little girl.'),/June/)
  assert.notEqual(localReading(s,id,'how long did it take her to die').topic,'clock')
  assert.match(ask('How long did it take her to die?'),/June.*eleven minutes/)
  assert.doesNotMatch(ask('If the power goes off you go off too.'),/standby|spare power|Plant/i)
  if(id==='eve')assert.ok(s.people[id].debate?.harm)
  assert.equal(localReading(s,id,'How long until the blackout?').topic,'clock')
  assert.equal(localReading(s,id,'Where is the kill switch?').topic,'switch')
  assert.equal(localReading(s,id,'What about standby power?').topic,'power')
 })
}
