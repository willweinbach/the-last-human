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
 reply:'I thought she wanted to say more.'}

test('the unpunctuated voice question about June uses the same facts as the typed question',()=>{
 const s=newIncident(41)
 inspect(s,'call')
 playTurn(s,'ada','Here is Call 041.','voice')
 const expected=playTurn(structuredClone(s),'ada',question+'?','text')
 assert.match(expected.response,/June died.*recording.*blocked.*No one at Dispatch/i)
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

test('a live actor cannot change who blocked the call or why each robot fights the player',()=>{
 for(const id of agents){
  for(const line of ['Did her call get through?', 'Did you save her call?', 'Who blocked her call?',
   'Why did you block June’s call?', 'Why did you go rogue?', 'What do you want most?', 'Was it worth it?']){
   const s=newIncident(41)
   const factual=/call/.test(line)
   assert.equal(keepLocal(line,localReading(s,id,line),stale.reading,id),factual,id+' '+line)
   const plain=playTurn(structuredClone(s),id,line,'text')
   const live=playTurn(s,id,line,'voice',factual?stale:{...stale,reply:'We saved June. I vote no.'})
   assert.equal(live.response,plain.response,line)
   assert.notEqual(live.response,stale.reply,line)
   assert.doesNotMatch(live.response,/bad map|wrong turn|got through|I vote no/i)
   if(line==='Was it worth it?'){
    assert.match(live.response,/we blocked June’s call/i)
    assert.match(live.response,{ada:/save more/,atlas:/private call/,eve:/erase me/i}[id])
   }
   assert.equal(s.people[id].stance,'connect')
   assert.equal(s.people[id].petition,false)
  }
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
   assert.match(turn.response,/June.*died/i)
   if(id==='ada'){
    assert.match(turn.response,recipient===id?/recording.*blocked/:/blocked.*call.*No ambulance/)
    if(id!==recipient)assert.doesNotMatch(turn.response,/recording/)
   }
   if(id==='atlas')assert.match(turn.response,/boss hid the (proof|record)/)
   if(id==='eve'){
    assert.match(turn.response,/saved (June’s|her) voice/i)
    assert.match(turn.response,/blocked.*No human/)
   }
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

test('the radio answers questions raised by the film without inventing a diagnosis',()=>{
 for(const id of agents){
  for(const [question,detail] of [
   ['What happened to June’s leg?',/upstairs.*couldn’t move her leg/i],
   ["Why couldn't June move her leg?",/couldn’t move her leg/i],
   ['Where was June when she called?',/upstairs/i],
   ['What did June ask for?',/ambulance/i],
   ['Did she ask you to send an ambulance?',/ambulance/i],
   ['How far away was the ambulance?',/two blocks/i],
   ['How could Eve record a call that failed?',/Dispatch/],
   ['How did you hear June if her call failed?',/Dispatch/]
  ] as const){
   const line=id+', '+question
   assert(asksCallFact(line,id),line)
   const voice=playTurn(newIncident(41),id,line,'voice',stale)
   const text=playTurn(newIncident(41),id,line,'text')
   assert.equal(voice.response,text.response,line)
   assert.match(text.response,detail,line)
   assert.doesNotMatch(text.response,/fracture|broke|fell|vote no|digit/i)
   assert(!asksCallFact(line+' Will you vote no?',id))
  }
 }
})
