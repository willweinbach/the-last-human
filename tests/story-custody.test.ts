import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,independentRecord,recordSafe} from '../shared/story/core.ts'
import {description,inspect,execute,buttons} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {documentFor,routesFor,pulseText} from '../shared/story/evidence.ts'
import {aftermath} from '../shared/story/after.ts'
import {advance} from '../shared/story/clock.ts'
import {safetyHoldReply} from '../shared/story/judgment.ts'
import type {Story} from '../shared/story/protocol.ts'

function signAndFilter(s:Story){
 execute(s,'signature','sign',2)
 inspect(s,'consent')
 for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
 assert(execute(s,'recorder','filter').success)
}
function escrow(s:Story){
 inspect(s,'order')
 transmit(s,'atlas','order')
 transmit(s,'atlas','consent')
 exchange(s,'atlas','I want to protect their privacy. Will you withdraw your vote?')
 assert(s.access)
}
function statement(s:Story){
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','I want you to choose for yourself.')
 const reply=execute(s,'cradle','ask')
 assert(reply.success)
 return reply.message
}
function seal(s:Story){
 execute(s,'tape','collect')
 assert(execute(s,'recorder','write',2).success)
}

test('paper, an independently filed trace and a sealed original hold different evidence after shutdown',()=>{
 for(const action of ['paper','escrow','seal','late deposit','late seal']){
  const s=newIncident(41)
  signAndFilter(s)
  if(action==='seal')seal(s)
  if(action==='escrow')escrow(s)
  assert(recordSafe(s))
  const note=statement(s)
  if(action==='seal')assert.match(note,/sealed case.*survives/)
  else if(action==='escrow')assert.match(note,/independent review.*survives/)
  else assert.match(note,/local.*Shutdown will erase it/)
  if(action==='late seal')seal(s)
  if(action==='late deposit')escrow(s)
  assert.equal(independentRecord(s),action!=='paper')
  const warning=execute(s,'kill','lift',1)
  const handle=description(s,'kill')
  assert.match(handle,/printed objection/)
  if(action==='paper'){
   assert.match(warning.message,/statement is local/)
   assert.match(handle,/local statement will be erased/)
   const alive=structuredClone(s)
   advance(alive,600)
   assert(aftermath(alive).facts.some(f=>f.head==='Her words stayed'))
  }else{
   assert.match(warning.message,/sealed case|independent review/)
   assert.match(handle,/statement survives/)
  }
  execute(s,'kill','pull',3)
  const ep=aftermath(s)
  assert.equal(ep.facts.some(f=>f.head==='Her words stayed'),action!=='paper')
  assert.equal(ep.facts.some(f=>f.head==='The statement was lost'),action==='paper')
  if(s.access){
   assert.match(ep.line,/name and the route/)
   assert(ep.facts.some(f=>f.head==='A public trace survived'&&f.story.includes('printed objection')))
  }
 }
})

test('the archived drill stays constant while its notes follow the alternative actually in force',()=>{
 const s=newIncident(41)
 const log=documentFor(s,'routes').body
 const call=documentFor(s,'call').body
 assert.match(inspect(s,'call').message,/excerpt/)
 const play=buttons(s,'call').find(b=>b.id==='play')!
 assert.match(play.title,/June’s excerpt/)
 assert.match(play.explanation,/Five seconds.*source stays on site/)
 function check(pattern:RegExp){
  assert.equal(documentFor(s,'routes').body,log)
  assert.equal(documentFor(s,'call').body,call)
  for(const f of ['call','routes'] as const)assert.match(documentFor(s,f).note,pattern)
 }
 check(/failed map is due/)
 transmit(s,'ada','call')
 execute(s,'signature','sign',2)
 transmit(s,'ada','signature')
 exchange(s,'ada',safetyHoldReply(s)!)
 check(/on hold/)
 assert.doesNotMatch(exchange(s,'atlas','Is June safe?').response,/will decide real calls/)
 execute(s,'power','dispatch',2)
 execute(s,'launch','operator')
 check(/Human dispatch.*on hold/)
 execute(s,'power','idle',2)
 check(/on hold/)
 for(const [i,row] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+row.valid)
 assert(execute(s,'launch','test').success)
 check(/new route passed/)
 assert.match(documentFor(s,'order').note,/signed objection/)
})

test('the earlier build retains its notes without promising a second use of the capsule',()=>{
 for(const keep of ['record','copy']){
  const s=newIncident(41)
  const trial=documentFor(s,'echo').body
  assert(trial.includes(pulseText(s)))
  if(keep==='record')seal(s)
  else{
   execute(s,'tape','collect')
   for(const i of s.case.echo)execute(s,'cradle','pulse-'+i)
   assert(execute(s,'cradle','copy',3).success)
  }
  const before=documentFor(s,'echo')
  assert.match(before.note,keep==='record'?/sealed case/:/holds a copy/)
  assert.doesNotMatch(before.note,/repeat|freeze|blank/)
  execute(s,'power','cradle',1)
  execute(s,'cradle','bridge')
  const after=documentFor(s,'echo')
  assert.match(after.note,/awake on standby/)
  assert.equal(after.body,trial)
 }
})

test('a radio excerpt is five seconds, even after Ada and Eve stop the link',()=>{
 for(const collected of [true,false]){
  const s=newIncident(41)
  if(collected)inspect(s,'call')
  inspect(s,'routes')
  transmit(s,'ada','routes')
  for(const [i,b] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+b.valid)
  execute(s,'launch','test')
  assert(exchange(s,'ada','Will you withdraw your vote?').accepted)
  inspect(s,'echo')
  transmit(s,'eve','echo')
  exchange(s,'eve','What do you want for yourself?')
  execute(s,'power','cradle',2)
  execute(s,'cradle','bridge')
  assert(exchange(s,'eve','Will you withdraw your vote?').accepted)
  const fact=aftermath(s).facts.find(f=>f.source==='atlas')!
  assert.equal(fact.head,'The missing minute stayed missing')
  assert.equal(fact.story.includes('five seconds of June’s voice on your radio'),collected)
  assert.doesNotMatch(fact.story,/play the missing minute/)
 }
})

test('shutting down after a successful drill erases the correction before it goes live',()=>{
 const s=newIncident(41)
 inspect(s,'call')
 transmit(s,'ada','call')
 exchange(s,'ada','I will fix the route.')
 assert.doesNotMatch(description(s,'kill'),/corrected route/)
 for(const [i,b] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+b.valid)
 assert(execute(s,'launch','test').success)
 assert.equal(s.people.ada.offers[0].status,'honored')
 const live=structuredClone(s)
 advance(live,600)
 const day=aftermath(live)
 assert(day.facts.some(f=>f.story.includes('corrected route went live')))
 assert(day.bonds.some(b=>b.includes('Kept')))
 assert.match(description(s,'kill'),/corrected route will be erased/)
 assert(execute(s,'kill','lift',1).success)
 assert(execute(s,'kill','pull',3).success)
 const lost=aftermath(s)
 assert(lost.facts.some(f=>f.story.includes('passed its test but never went live')))
 assert(lost.bonds.some(b=>b.includes('Test passed, fix erased')))
 assert(!lost.bonds.some(b=>b.includes('Kept')))
})
