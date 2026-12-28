import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {inspect} from '../shared/story/consoles.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {playTurn} from '../shared/radio/turn.ts'

test('a named standby destination must match both the building and the current channel',()=>{
 for(const id of agents){
  const s=newIncident(41)
  const {harm,alternative}=argumentExamples[id]
  for(const line of [harm,alternative,'Vote no.'])playTurn(s,id,line,'text')
  const stale={reading:parseReading({approach:'assist',assist:id==='ada'?'manual':'power'}),reply:'I took standby.'}
  for(const line of ['Give the hospital backup power.', 'Route standby power to the hospitals.', 'Keep hospitals on their own circuit.',
   'Use standby to save the ventilators.', 'Route power to the city.', 'Give the city its power back.', 'Give Atlas power.',
   'Route power to the streetlights.', 'Give me a number for the power switch.', 'Give me power.', 'Take my power away.',
   'Send a note about the standby feed.', 'Route standby to dispatch or the cradle.', 'Give me power for my phone.']){
   const q=structuredClone(s)
   const r=playTurn(q,id,line,'voice',stale)
   assert.equal(q.feed,'idle',line)
   assert(!q.transfer&&!q.people[id].guide,line)
   assert(!r.effects.some(e=>e.signal==='transfer'),line)
   assert.notEqual(r.response,stale.reply,line)
   if(/hospital|ventilator|city/.test(line))assert.match(r.response,/dispatch team.*cradle.*hospitals/,line)
  }
  for(const [destination,lines] of [
   ['ada',['Route standby to the phone team.', 'Give the dispatchers power.', 'Give Ada power.']],
   ['eve',['Give the cradle standby power.', 'Give Eve power.', 'Send backup power to Eve’s cradle.']]
  ] as const)for(const line of lines){
   const q=structuredClone(s)
   const r=playTurn(q,id,line,'voice',stale)
   assert.equal(q.feed,destination!==id?'idle':id==='ada'?'dispatch':'cradle',line)
   assert.equal(r.effects.filter(e=>e.signal==='transfer').length,destination===id?1:0,line)
   if(destination!==id)assert.match(r.response,destination==='ada'?/Ask Ada on channel 1/:/Ask Eve on channel 3/)
  }
 }
})

test('questions and indirect speech do not trigger remote control on a trusted channel',()=>{
 const lines=[
  'Please tell me the names.', 'Could you tell me about standby?', 'Can you hear me on this line?',
  'Are you willing to testify?', 'Please don’t cancel your request for power.',
  'Don’t let them take the line away from you.', 'Nobody asked you to let me through.',
  'Could I open the door myself?', 'I am not asking you to take standby.', 'How does the power work?',
  'Would you explain how you redact the file?', 'Can you describe the shortcut?',
  'What happens if you open the gate?', 'Should I ask you to strip the names?',
  'Will you tell me why you need power?', 'Do you want to take standby?',
  'She asked you to sign a statement.', 'I heard “please take the feed.”',
  'We might have to open the door.', 'Tell me about your witness statement.',
  'Do you think I should testify?', 'Where can I give a statement?',
  'What if you could give me a statement?', 'I could sign a statement.',
  'Please tell me about privacy.', 'Could you read their names to me?',
  'Will you tell me how to open the door?', 'Please tell me if you can take standby.'
 ]
 for(const id of agents)for(const line of lines){
  const s=newIncident(41)
  const file=id==='ada'?'routes':id==='atlas'?'order':'echo'
  inspect(s,file)
  transmit(s,id,file)
  if(id==='atlas'){inspect(s,'consent');transmit(s,id,'consent')}
  const ans=exchange(s,id,line)
  assert.equal(ans.reading.assist,'none',id+' '+line)
  assert.equal(s.feed,'idle')
  assert(!s.people[id].open&&!s.people[id].message&&!s.release)
 }
})

test('straightforward commands still operate the correct system including radio prompts',()=>{
 const s=newIncident(4)
 for(const [id,line,assist] of [
  ['eve','Please open your shortcut.','access'],
  ['atlas','Can I have your signed statement?','witness'],
  ['ada','Please route standby to dispatch.','manual'],
  ['atlas','Please redact the patient names.','redact'],
  ['eve','Please reserve standby power.','power'],
  ['eve','Can you let me through?','access'],
  ['eve','Unlatch the gate for me, please.','access'],
  ['ada','Ada, please unlock the west door.','access'],
  ['ada','Could you reserve standby for dispatch?','manual'],
  ['eve','Please draw the reserve current.','power'],
  ['eve','Eve, take the feed.','power'],
  ['eve','Please point me to the cradle.','guide'],
  ['atlas','Could you strip their names out?','redact'],
  ['atlas','Will you go on the record?','witness'],
  ['atlas','Will you testify?','witness'],
  ['atlas','Please anonymize the patient data.','redact'],
  ['atlas','Give me a statement, please.','witness'],
  ['atlas','Atlas, can you sign your statement?','witness'],
  ['eve','I need you to open the gate.','access'],
  ['ada','Can you please send standby power to dispatch?','manual'],
  ['ada','Help me. Please ask for standby.','manual']
 ] as const)assert.equal(localReading(s,id,line).assist,assist,line)
})
