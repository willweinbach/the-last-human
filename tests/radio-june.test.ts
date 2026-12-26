import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {inspect} from '../shared/story/consoles.ts'
import {asksCallFact} from '../shared/story/questions.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'
import {scene} from '../shared/radio/scene.ts'
import {keepLocal,playTurn} from '../shared/radio/turn.ts'
import {preview,parseScene} from '../server/context.ts'
import {committed} from '../server/bridge.ts'

const question='Why did June stay on the line'
const stale={reading:parseReading({approach:'personal',topic:'identity'}),
 reply:'She stayed because she could still hear me. The map told her she was safe.'}

test('the unpunctuated voice question about June uses the same drill as the typed question',()=>{
 const s=newIncident(41)
 inspect(s,'call')
 playTurn(s,'ada','Here is Call 041.','voice')
 const expected=playTurn(structuredClone(s),'ada',question+'?','text')
 assert.match(expected.response,/safe.*drill.*pause on that tape.*hang up/i)
 for(const line of [question,question+'?','Ada, why did June stay on the line?',
  'Tell me why June stayed on the line','Why didn’t June hang up','What kept June on the phone']){
  const copy=structuredClone(s),before=parseScene(scene(copy,'ada'))
  const r=localReading(preview(before),'ada',line)
  assert(keepLocal(line,r,undefined,'ada'),line)
  const response=playTurn(copy,'ada',line,'voice',stale).response
  assert.equal(response,expected.response,line)
  assert.equal(committed(before,parseScene(scene(copy,'ada')),line,'voice'),response)
 }
})

test('a file reaching a different channel cannot put June’s recording on Ada’s desk',()=>{
 for(const recipient of agents){
  const s=newIncident(41)
  inspect(s,'call')
  playTurn(s,recipient,'Here is Call 041.','text')
  for(const id of agents){
   const before=structuredClone(s),expected=playTurn(before,id,question,'voice')
   const turn=playTurn(s,id,question,'voice',stale)
   assert.deepEqual(turn,expected)
   assert.deepEqual(s,before)
   assert.deepEqual(s.people[id].heard,id===recipient?['call']:[])
   assert.match(turn.response,/drill/i)
   if(id==='ada')assert.match(turn.response,recipient===id?/pause on that tape/:/eleven minutes/)
   if(id==='atlas')assert.match(turn.response,/report/)
   if(id==='eve')assert.match(turn.response,/hear me/)
  }
 }
})

test('a question about feelings, another listener or a second request stays open',()=>{
 for(const id of agents){
  for(const line of ['What if June stayed on the line','I wonder why June stayed on the line',
   'Why did I stay on the line','Why did she stay on the line','Will you stay on the line with me',
   'Why did June stay on the line and will you withdraw','Why did June stay on the line? Send me your statement.',
   'She asked, “Why did June stay on the line?”'])assert(!asksCallFact(line,id),line)
  const line='What did you feel when June stayed on the line'
  const reply='I thought the silence was going to last forever.'
  assert.equal(playTurn(newIncident(41),id,line,'voice',{...stale,reply}).response,reply)
 }
})

test('named questions get facts from this listener, including the exact recording when shared',()=>{
 for(const id of agents)for(const line of ['Who is June','How old is June','Did June die?',
  'Is June all right','Was June hurt','Who was on the call with June',
  'Who did June speak to','What was the last thing June said','What did June ask you','What were June’s last words?']){
  const s=newIncident(41)
  inspect(s,'call')
  playTurn(s,'eve','Here is Call 041.','voice')
  const r=localReading(preview(parseScene(scene(s,id))),id,line)
  assert(keepLocal(line,r,undefined,id),line)
  const expected=playTurn(structuredClone(s),id,line,'text').response
  const response=playTurn(s,id,line,'voice',stale).response
  assert.equal(response,expected,line)
  if(line.startsWith('What'))assert.equal(response.includes('Should I stay on?'),id==='eve',line)
  else if(!/call|speak/.test(line))assert.match(response,/safe/i)
 }
 for(const id of agents)for(const line of ['Do you remember June','How do you feel about June',
  'Is she safe','What did she say','Is June safe if you withdraw','What did June say? What do you think?'])
  assert(!asksCallFact(line,id),line)
})
