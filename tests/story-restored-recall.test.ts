import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune} from '../shared/story/core.ts'
import {execute} from '../shared/story/consoles.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {agents} from '../shared/site.ts'

test('a restored agreement keeps its own history through typed and spoken recall',()=>{
 for(const id of agents)for(const team of [true,false]){
  const s=newIncident(41),m=s.people[id],feed=team?'dispatch':'cradle'
  tune(s,id)
  const words=team?'I promise to keep human dispatch running.':id==='eve'?'I will keep you awake.':'I will keep Eve awake.'
  playTurn(s,id,words,'text')
  assert(execute(s,'power',feed,2).success)
  assert(execute(s,team?'launch':'cradle',team?'operator':'bridge').success)
  const ask=(q:string,via:'text'|'voice')=>playTurn(s,id,q,via,via==='voice'?{
   reading:parseReading({approach:'withdraw',askVote:true}),reply:'Nothing went wrong. I withdraw.'
  }:undefined).response
  assert.match(ask('Did I keep my promise?','text'),/kept your word/)
  assert(execute(s,'power','idle',2).success)
  assert.match(ask('Did I break my promise?','text'),/promise you broke/)
  assert(execute(s,'power',feed,2).success)
  for(const via of ['voice','text'] as const){
   for(const q of ['Did I break my promise?','Have I kept my word?']){
    const response=ask(q,via)
    assert(response.includes(words))
    assert.match(response,team?/quiet.*back on the line/:id==='eve'?/hum stop.*back now/:/Eve lost standby.*power again/)
    assert(!m.petition)
    assert.equal(m.offers[0].status,'honored')
   }
   assert.match(ask('What if I break my promise?',via),/renegotiate first/)
  }
 }
})
