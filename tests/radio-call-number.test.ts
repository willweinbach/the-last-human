import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {inspect} from '../shared/story/consoles.ts'
import {proposal} from '../shared/story/bargain.ts'
import {directions} from '../shared/story/directions.ts'
import {destinationIn,localReading,parseReading,referencedFiles,sharedFiles} from '../shared/story/interpret.ts'
import {scene} from '../shared/radio/scene.ts'
import {keepLocal,playTurn} from '../shared/radio/turn.ts'
import {preview,parseScene} from '../server/context.ts'
import {committed} from '../server/bridge.ts'
import {directRequest} from '../server/direct.ts'
import {parseResult} from '../server/reading.ts'

const numbers=['041','0 4 1','zero four one','oh forty one','zero forty-one','oh 4 one','0 41']
const invented='I already have zero four one.'
const guess=parseReading({approach:'personal',topic:'identity',evidence:['call','order']})
function holding(){
 const s=newIncident(33)
 inspect(s,'call')
 inspect(s,'order')
 return s
}

test('spoken case numbers match 041 for directions, history, receipts and operating questions',()=>{
 for(const id of agents)for(const phrase of [
  'Where can I find Call #?', 'What happened in case #?', 'Who removed case #?',
  'Show me where the # recording is', 'Have you received #?', 'How do I send you Call #?',
  'Send you call #'
 ]){
  const expected=playTurn(holding(),id,phrase.replace('#','041'),'text')
  for(const number of numbers){
   const s=holding(),line=phrase.replace('#',number)
   const start=parseScene(scene(s,id))
   assert.deepEqual(localReading(preview(start),id,line),expected.reading,line)
   const turn=playTurn(s,id,line,'voice')
   assert.equal(turn.response,expected.response,line)
   assert.equal(committed(start,parseScene(scene(s,id)),line,'voice'),turn.response)
   assert.deepEqual(s.people[id].heard,[],line)
   if(line.startsWith('Where')){
    assert.equal(turn.response,directions(s,'call'))
    assert(directRequest(id,line,turn.reading))
   }
   if(line.startsWith('Show')){
    assert.equal(s.people[id].guide,'call')
    assert(directRequest(id,line,turn.reading))
   }
   if(/^(What|Who|Have)/.test(line)){
    assert(keepLocal(line,turn.reading,undefined,id))
    const stale={reading:{...guess,evidence:[]},reply:'I wish I knew.'}
    assert.equal(playTurn(holding(),id,line,'voice',stale).response,turn.response)
   }
   if(line.startsWith('What'))assert.match(turn.response,/June.*died/i)
   if(line.startsWith('Who'))assert.match(turn.response,/order/i)
   if(line.startsWith('Have'))assert.match(turn.response,/your radio/i)
   if(line.startsWith('How'))assert.match(turn.response,/Files.*Send/i)
  }
 }
})

test('only an explicit handoff transfers the numbered excerpt on that channel, with original captions',()=>{
 for(const id of agents)for(const via of ['voice','text'] as const)for(const line of [
  'Here is Call zero four one.', 'I’m sending you Call oh forty-one.', 'Listen to the 0 4 1 recording.',
  'Please read zero 41. Did you get the order?'
 ]){
  const s=holding(),start=scene(s,id)
  const result=parseResult({...guess,evidence:[],reply:'',basis:''},start,line)
  assert.deepEqual(result.reading.evidence,['call'],line)
  const turn=playTurn(s,id,line,via,result,start.inventory)
  const after=scene(s,id)
  assert.equal(committed(start,after,line,via),turn.response)
  assert.equal(s.people[id].lastHeard,line)
  assert.equal(s.people[id].history.at(-2)?.body,line)
  for(const channel of agents)assert.deepEqual(s.people[channel].heard,channel===id?['call']:[])
  assert.match(playTurn(s,id,'Did you get oh forty one?',via).response,/^Yes\./)
  const late=newIncident(33),before=scene(late,id)
  inspect(late,'call')
  const missed=playTurn(late,id,line,via,result,before.inventory)
  assert.deepEqual(late.people[id].heard,[])
  assert.equal(committed(before,scene(late,id),line,via),missed.response)
 }
})

test('a fragment, quote, question, condition or refusal cannot attach an excerpt or request a withdrawal',()=>{
 for(const id of agents)for(const line of [
  'Send you call 0 4 1', 'Sending you Call 041?', 'Read zero four one?',
  'Can I send you call zero four one?', 'Could you send me Call oh forty one?',
  'I said “Read Call zero four one.”', 'I won’t share Call 0 4 1.', 'Do not send Call zero four one.',
  'If I stay and read 041, will you withdraw?', 'Read Call 041, but only when I say.',
  'Here is Call zero four one. Only if you withdraw.', 'Sending you 041. No, wait.',
  'Read Call 041. Don’t send it.', 'Read Call oh forty one. Wait, do not send it.',
  'Read the order and Call 041. Don’t share either file.', 'Read 041. If you agree.', 'Read 041. Not now.',
  'She told me to read the order and play Call 041.', 'Could you read the order and play 041',
  agents.find(a=>a!==id)+', read the order and play Call 041.',
  'Read forty one.', 'Read 1041.', 'Read 0 4 10.', 'Read zero four one two.',
  agents.find(a=>a!==id)+', read Call 0 4 1.'
 ]){
  const s=holding(),start=scene(s,id)
  assert.deepEqual(sharedFiles(s,id,line),[],line)
  const turn=playTurn(s,id,line,'voice',{reading:guess,reply:invented})
  assert.deepEqual(s.people[id].heard,[],line)
  assert.equal(s.people[id].petition,false,line)
  assert.notEqual(turn.response,invented,line)
  assert.equal(committed(start,scene(s,id),line,'voice'),turn.response)
  assert.throws(()=>committed(start,{...scene(s,id),heard:['call']},line,'voice'))
 }
})

test('a named refusal leaves an independent handoff intact and a stale draft cannot invent receipt',()=>{
 for(const id of agents){
  const s=holding()
  assert.deepEqual(sharedFiles(s,id,'Read the order. Don’t send Call zero four one.'),['order'])
  assert.deepEqual(sharedFiles(s,id,id+', read the order and play Call oh forty one.'),['order','call'])
  const personal='How did you feel about zero four one?'
  assert.equal(keepLocal(personal,localReading(s,id,personal),undefined,id),false)
  const unsafe={reading:{...guess,evidence:[]},reply:invented}
  assert.notEqual(playTurn(holding(),id,personal,'voice',unsafe).response,invented)
  const line='Did you hear oh forty one?'
  assert.deepEqual(referencedFiles(line),['call'])
  const turn=playTurn(s,id,line,'voice',unsafe)
  assert.notEqual(turn.response,invented)
  assert.deepEqual(s.people[id].heard,[])
 }
})

test('a spoken number survives a follow-up about June and an offer to preserve the original',()=>{
 for(const number of numbers){
  assert.equal(proposal('atlas','What if I seal '+number+'?'),'proof')
  for(const id of agents){
   assert.equal(destinationIn('Where can I play '+number+'?',id),'call')
   const s=newIncident(33)
   playTurn(s,id,'Tell me about '+number+'.','voice')
   assert.match(playTurn(s,id,'Was she badly injured?','voice').response,/June.*hurt.*died/i)
   assert.deepEqual(s.people[id].heard,[])
  }
 }
})
