import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {aftermath} from '../shared/story/after.ts'
import {quick,replyFor,station,receiver} from '../src/play/screens.ts'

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

const caution=/Keep identifying details out of the release or renegotiate with Atlas/
test('the decisive test and one-tap vote both warn about the promise the report will name',()=>{
 for(const seed of [0,1,5,41,65,1113]){
  const s=setup(seed)
  transmit(s,'ada','routes')
  const direct=structuredClone(s)
  execute(direct,'launch','test')
  assert.match(quick(direct),caution)
  const line=replyFor(direct,'ada-withdraw')!
  assert.equal(line,'Will you withdraw your vote?')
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
 assert.match(receiver(s,'files',false),caution)
 assert.deepEqual(s,before)
 for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
 execute(s,'recorder','filter')
 assert.doesNotMatch(receiver(s,'files',false),caution)
 assert.doesNotMatch(quick(s),caution)
 transmit(s,'ada','routes')
 assert.equal(s.ending,'isolated')
 assert.equal(aftermath(s).title,'HELD IN TRUST')
})
