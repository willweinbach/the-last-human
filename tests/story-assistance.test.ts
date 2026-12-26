import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {inspect} from '../shared/story/consoles.ts'
import {localReading} from '../shared/story/interpret.ts'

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
