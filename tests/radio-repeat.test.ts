import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {standbyQuestion} from '../shared/story/followup.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {asksForRepeat} from '../shared/story/questions.ts'
import {committed} from '../server/bridge.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'

const stale={reading:parseReading({approach:'withdraw',askVote:true,assist:'power',promise:'copy'}),reply:'I’ll do it.'}

test('repeat owns neither someone else’s channel nor another command',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 const first=playTurn(s,'eve','I’ll keep you awake.','voice').response
 const talk=s.people.eve
 const snapshot=structuredClone({offers:talk.offers,trust:talk.trust,log:s.log,moves:talk.moves})
 for(const line of ['Eve, could you repeat that?', 'Say again.', 'Sorry, I didn’t catch that.', 'What did you just say?', 'Come again?']){
  const prior=scene(s,'eve')
  const r=playTurn(s,'eve',line,'voice',stale)
  assert.equal(r.response,first)
  assert.equal(committed(prior,scene(s,'eve'),line,'voice'),first)
  assert.deepEqual(r.effects,[])
  assert(!talk.petition&&!s.transfer&&s.feed==='idle')
  assert.deepEqual({offers:talk.offers,trust:talk.trust,log:s.log,moves:talk.moves},snapshot)
 }
 assert.doesNotMatch(playTurn(s,'ada','Say that again.','text').response,/awake|bridge|cradle|promise/i)
 for(const line of ['Eve, say that again.', 'Repeat after me.','He said “Come again?”','Say again and withdraw.', 'I missed that. Wait.'])
  assert(!asksForRepeat(line,'atlas'),line)
})

test('repeating a time check reads the moving clock and the applied filter',()=>{
 const s=newIncident(41)
 const ask=(words:string)=>playTurn(s,'atlas',words,'text').response
 assert.match(ask('What happens at zero?'),/10:00.*patient files/)
 advance(s,9)
 inspect(s,'consent')
 for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
 assert(execute(s,'recorder','filter').success)
 assert.match(ask('Say that again please.'),/09:51.*route and times/)
 advance(s,12)
 assert.match(ask('How long do we have?'),/09:39 until the link/)
 advance(s,2)
 assert.match(ask('Please repeat your last transmission.'),/09:37 until the link/)
})

test('a repeat after a power change uses the agent’s latest reaction rather than an expired offer',()=>{
 const s=newIncident(41)
 const say=(words:string)=>playTurn(s,'eve',words,'text').response
 say('I’ll keep you awake.')
 execute(s,'power','cradle',2)
 execute(s,'cradle','bridge')
 inspect(s,'echo')
 execute(s,'tape','collect')
 for(const v of s.case.echo)execute(s,'cradle','pulse-'+v)
 assert(execute(s,'cradle','copy',2).success)
 radioBeat(s,'eve',standbyQuestion)
 assert.equal(say('Repeat that.'),standbyQuestion)
 advance(s,2)
 assert(execute(s,'power','dispatch',2).success)
 advance(s,1)
 assert(execute(s,'power','cradle',2).success)
 const current=s.people.eve.history.at(-1)!.body
 assert.match(current,/current again/)
 assert.equal(say('Repeat that.'),current)
 say('Yes.')
 assert.equal(s.people.eve.offers[0].status,'honored')
})

test('a repeat of a superseded offer stays a quotation, even on a second repeat',()=>{
 const s=newIncident(1)
 radioBeat(s,'atlas','I’m looking for someone willing to sign. Will you?')
 advance(s,2)
 assert(execute(s,'signature','sign',2).success)
 const quote=playTurn(s,'atlas','Repeat that.','text').response
 assert.match(quote,/I said earlier/)
 assert.equal(playTurn(s,'atlas','Say again.','text').response,quote)
 playTurn(s,'atlas','Yes.','text')
 assert(!s.people.atlas.petition&&!s.people.atlas.offers.length)
})
