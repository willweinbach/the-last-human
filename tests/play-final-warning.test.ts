import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {aftermath} from '../shared/story/after.ts'
import {quick,replyFor,station,receiver} from '../src/play/screens.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {advance} from '../shared/story/clock.ts'

function setup(seed:number){
 const s=newIncident(seed)
 exchange(s,'atlas','I will protect the families’ privacy.')
 execute(s,'tape','collect')
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 if(s.people.atlas.priority===2){
  inspect(s,'order')
  transmit(s,'atlas','order')
 }
 execute(s,'recorder','write',2)
 assert(exchange(s,'atlas','Will you withdraw your vote?').accepted)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 tune(s,'ada')
 inspect(s,'routes')
 for(const [i,v] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+v)
 return s
}

const caution=/Keep names, addresses and voices private or make a new plan with Atlas/

test('a personal question can settle a standing request, but never a deferred one',()=>{
 const s=newIncident(41)
 function say(key:string) {
  const line=replyFor(s,key)!
  assert(line,key)
  return playTurn(s,s.active!,line,'text')
 }
 execute(s,'signature','sign',2)
 inspect(s,'call')
 transmit(s,'ada','call')
 tune(s,'ada')
 assert(say('ada-hold-signed').accepted)
 tune(s,'eve')
 say('eve-june')
 say('eve-promise')
 say('eve-assist')
 advance(s,15)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 execute(s,'cradle','bridge')
 assert(!say('eve-withdraw').accepted)
 const before=structuredClone(s)
 const button=(key:string)=>quick(s).split('data-go="say/'+key+'">')[1]!.split('</button>')[0]
 assert.match(button('eve-personal'),/Eve may vote no if you say this.*That ends the shift.*Wait for my signal/)
 assert.doesNotMatch(button('eve-wait'),/That ends the shift/)
 assert.deepEqual(s,before)
 const eager=structuredClone(s)
 playTurn(eager,'eve',replyFor(eager,'eve-personal')!,'text')
 assert.equal(eager.ending,'isolated')
 say('eve-wait')
 assert.doesNotMatch(button('eve-personal'),/That ends the shift/)
 say('eve-personal')
 assert(!s.ending)
})
test('the decisive test and one-tap vote both warn about the promise the report will name',()=>{
 for(const seed of [0,1,5,41,65,1113]){
  const s=setup(seed)
  transmit(s,'ada','routes')
  const direct=structuredClone(s)
  execute(direct,'launch','test')
  assert.match(quick(direct),caution)
  const line=replyFor(direct,'ada-withdraw')!
  assert.equal(line,'Will you vote no?')
  assert(exchange(direct,'ada',line).accepted)
  assert(!exchange(s,'ada',line).accepted)
  const before=structuredClone(s)
  assert.match(station(s,'launch'),caution)
  assert.deepEqual(s,before)
  assert(execute(s,'launch','test').success)
  for(const result of [s,direct]){
   assert.equal(result.ending,'isolated')
   assert.match(aftermath(result).bonds.join(' '),/Atlas.*Unfulfilled/)
  }
 }
})

test('the file warning clears when the same operator applies the privacy filter',()=>{
 const s=setup(0)
 execute(s,'launch','test')
 assert(!exchange(s,'ada','Will you withdraw your vote?').accepted)
 const before=structuredClone(s)
 assert.match(receiver(s,'files'),caution)
 assert.deepEqual(s,before)
 for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
 execute(s,'recorder','filter')
 assert.doesNotMatch(receiver(s,'files'),caution)
 assert.doesNotMatch(quick(s),caution)
 transmit(s,'ada','routes')
 assert.equal(s.ending,'isolated')
 assert.equal(aftermath(s).title,'HELD IN TRUST')
})
