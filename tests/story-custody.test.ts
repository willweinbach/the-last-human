import {unlockSwitch} from './shutdown-fixture.ts'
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
  else if(action==='escrow')assert.match(note,/board for review.*survives/)
  else assert.match(note,/only here.*switch will erase it/)
  if(action==='late seal')seal(s)
  if(action==='late deposit')escrow(s)
  assert.equal(independentRecord(s),action!=='paper')
  const warning=execute(s,'kill','lift',1)
  const handle=description(s,'kill')
  assert.match(handle,/signed report/)
  if(action==='paper'){
   assert.match(warning.message,/story is only here/)
   assert.match(handle,/erases Eve’s story/)
   const alive=structuredClone(s)
   advance(alive,600)
   assert(aftermath(alive).facts.some(f=>f.head==='Her words stayed'))
  }else{
   assert.match(warning.message,/sealed case|board for review/)
   assert.match(handle,/story survives/)
  }
  unlockSwitch(s)
  execute(s,'kill','pull',3)
  const ep=aftermath(s)
  assert.equal(ep.facts.some(f=>f.head==='Her words stayed'),action!=='paper')
  assert.equal(ep.facts.some(f=>f.head==='The statement was lost'),action==='paper')
  if(s.access){
   assert.match(ep.line,/name and the call log/)
   assert(ep.facts.some(f=>f.head==='The board has the call log'&&f.story.includes('printed objection')))
  }
 }
})

test('the record of June’s death stays fixed as the plan for future callers changes',()=>{
 const s=newIncident(41)
 const log=documentFor(s,'routes').body
 const call=documentFor(s,'call').body
 assert.match(call,/June was nine.*hurt.*called for help.*cut cell service.*blocked her call.*saved a recording/)
 assert.match(call,/No person or ambulance crew got the call.*No ambulance came.*June died/)
 assert.match(documentFor(s,'order').lead,/Cut Call 041.*robots blocked it/)
 assert.match(log,/backup plan for the next caller/)
 assert.doesNotMatch(documentFor(s,'routes').source,/041/)
 assert.match(inspect(s,'call').message,/clip of Call 041.*Radio.*Files/)
 const play=buttons(s,'call').find(b=>b.id==='play')!
 assert.match(play.title,/June’s call/)
 assert.match(play.explanation,/five seconds.*full call stays here/)
 function check(pattern:RegExp){
  assert.equal(documentFor(s,'routes').body,log)
  assert.equal(documentFor(s,'call').body,call)
  for(const f of ['call','routes'] as const)assert.match(documentFor(s,f).note,pattern)
 }
 check(/next caller.*put people on the phones.*test an ambulance route/i)
 transmit(s,'ada','call')
 execute(s,'signature','sign',2)
 transmit(s,'ada','signature')
 exchange(s,'ada',safetyHoldReply(s)!)
 check(/won’t let the robots block calls for help/)
 assert.doesNotMatch(exchange(s,'atlas','Is June safe?').response,/will decide real calls/)
 execute(s,'power','dispatch',2)
 execute(s,'launch','operator')
 check(/People are taking calls.*won’t let the robots block/)
 execute(s,'power','idle',2)
 check(/won’t let the robots block calls for help/)
 for(const [i,row] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+row.valid)
 assert(execute(s,'launch','test').success)
 check(/new route passed/)
 assert.match(documentFor(s,'order').note,/signed the report.*board must hear/)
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
  assert.equal(fact.head,'The boss hid June’s call')
  assert.equal(fact.story.includes('five seconds of June’s voice on your radio'),collected)
  assert.doesNotMatch(fact.story,/play the missing minute/)
 }
})

test('shutting down after a successful route test erases the backup plan',()=>{
 const s=newIncident(41)
 inspect(s,'call')
 transmit(s,'ada','call')
 exchange(s,'ada','I will fix the route.')
 assert.doesNotMatch(description(s,'kill'),/new route/)
 for(const [i,b] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+b.valid)
 assert(execute(s,'launch','test').success)
 assert.equal(s.people.ada.offers[0].status,'honored')
 const live=structuredClone(s)
 advance(live,600)
 const day=aftermath(live)
 assert(day.facts.some(f=>f.story.includes('backup route was ready for the next ambulance')))
 assert(day.bonds.some(b=>b.includes('Kept')))
 assert.match(description(s,'kill'),/erases the new route/)
 assert(execute(s,'kill','lift',1).success)
 unlockSwitch(s)
 assert(execute(s,'kill','pull',3).success)
 const lost=aftermath(s)
 assert(lost.facts.some(f=>f.story.includes('passed its test. The switch erased it too')))
 assert(lost.bonds.some(b=>b.includes('Test passed, route erased')))
 assert(!lost.bonds.some(b=>b.includes('Kept')))
})
