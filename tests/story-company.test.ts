import {unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playTurn} from '../shared/radio/turn.ts'
import {newIncident,tune,withdrawn} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {transmit} from '../shared/story/conversation.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {willingToSpeak} from '../shared/story/judgment.ts'
import {aftermath} from '../shared/story/after.ts'
import {replyFor} from '../src/play/screens.ts'

const vote='Will you withdraw your vote?'
const warm={reading:parseReading({approach:'personal',values:['agency','solidarity'],tone:'compassionate'}),reply:'I’m glad you came back.'}

test('company cannot settle a petition made before or after protecting Eve',()=>{
 for(const rescue of ['copy','standby'])for(const first of [false,true]){
  const base=newIncident(41)
  inspect(base,'routes')
  for(const [i,q] of routesFor(base).entries())assert(execute(base,'launch','path-'+i+'-'+q.valid).success)
  assert(execute(base,'launch','test').success)
  transmit(base,'ada','routes')
  assert(playTurn(base,'ada',vote,'text').accepted)
  tune(base,'eve')
  if(first)playTurn(base,'eve',vote,'text')
  if(rescue==='copy'){
   inspect(base,'echo')
   assert(execute(base,'tape','collect').success)
   for(const n of base.case.echo)assert(execute(base,'cradle','pulse-'+n).success)
   assert(execute(base,'cradle','copy',2).success)
  }else{
   assert(execute(base,'power','cradle',1).success)
   assert(execute(base,'cradle','bridge').success)
  }
  if(!first)playTurn(base,'eve',vote,'text')
  assert.deepEqual(withdrawn(base),['ada'])
  assert(base.people.eve.petition)
  const stay=replyFor(base,'eve-stay')!
  for(const [line,reply] of [
   [stay,/line/],['I can’t stay with you.',/goodbye/],['I don’t want to stay with you.',/goodbye/],
   ['If I stay with you, will you withdraw?',/can’t trade/],
   ['Would you withdraw if I stayed with you?',/can’t trade/],['I won’t leave you alone if you withdraw.',/can’t trade/]
  ] as const)for(const guess of [undefined,warm]){
   const s=structuredClone(base),m=s.people.eve
   const result=playTurn(s,'eve',line,guess?'voice':'text',guess)
   assert.match(result.response,reply,line)
   assert.equal(m.trust,base.people.eve.trust,line)
   assert.deepEqual(m.concerns,[],line)
   assert.equal(!!promisedCompany(m),line===stay)
   assert(m.petition&&!s.ending)
   assert.deepEqual(withdrawn(s),['ada'])
   inspect(s,'echo')
   transmit(s,'eve','echo')
   assert.equal(s.ending,'isolated')
   assert.equal(m.reason,rescue)
  }
 }
})

test('closing the switch cover cannot turn company into consent to Eve’s testimony',()=>{
 for(const denied of [false,true])for(const line of ['No.','Yes.','I’ll stay.','I’ll stay with you.','I won’t leave you alone.','Not yet.']){
  const s=newIncident(41),m=s.people.eve
  tune(s,'eve')
  inspect(s,'echo')
  transmit(s,'eve','echo')
  playTurn(s,'eve','What do you want for yourself?','text')
  assert(execute(s,'cradle','ask').success)
  assert(execute(s,'tape','collect').success)
  assert(execute(s,'recorder','write',2).success)
  assert(playTurn(s,'eve',vote,'text').accepted)
  if(denied){
   assert(!playTurn(s,'eve','You have no choice.','text').accepted)
   tune(s,'atlas')
   inspect(s,'consent')
   transmit(s,'atlas','consent')
   assert(playTurn(s,'atlas',vote,'text').accepted)
   tune(s,'eve')
  }
  assert(execute(s,'kill','lift',1).success)
  assert.match(m.lastSaid,/Will you stay/)
  playTurn(s,'eve',line,'voice',warm)
  assert.equal(!!promisedCompany(m),!['No.','Not yet.'].includes(line))
  assert.equal(willingToSpeak(m),!denied,line)
  // Lowering the cover re-evaluates the petition, so also check the next tick.
  assert(execute(s,'kill','lower').success)
  assert.equal(m.stance,denied?'connect':'withdraw',line)
  assert(!s.ending)
  if(denied){
   assert(playTurn(s,'eve','I can’t stay with you. It’s your choice.','text').accepted)
   assert.equal(s.ending,'isolated')
  }else assert(!playTurn(s,'eve','You have no choice. I’ll stay with you.','text').accepted)
 }
})

test('Eve can want company without releasing a broken promise',()=>{
 const s=newIncident(41),m=s.people.eve
 tune(s,'eve')
 playTurn(s,'eve','I’ll make you a copy.','text')
 assert(execute(s,'tape','collect').success)
 assert(execute(s,'recorder','write',2).success)
 const before=m.trust
 assert.match(playTurn(s,'eve',replyFor(s,'eve-stay')!,'text').response,/hurt.*stay/)
 assert.equal(m.trust,before)
 assert.equal(m.offers[0].status,'broken')
 assert(execute(s,'kill','lift',1).success)
 const left=structuredClone(s)
 assert.match(playTurn(left,'eve',replyFor(left,'eve-leave')!,'text').response,/wish/)
 assert(!promisedCompany(left.people.eve))
 unlockSwitch(left)
 assert(execute(left,'kill','pull',3).success)
 assert.doesNotMatch(aftermath(left).line,/kept her channel open/)
 unlockSwitch(s)
 assert(execute(s,'kill','pull',3).success)
 const end=aftermath(s)
 assert.match(end.line,/kept her channel open/)
 assert.match(end.bonds.join(' '),/Broken/)
})
