import test from 'node:test'
import assert from 'node:assert/strict'
import {directRequest} from '../server/direct.ts'
import {localReading} from '../shared/story/interpret.ts'
import {newIncident} from '../shared/story/core.ts'
import type {Agent} from '../shared/site.ts'

function direct(id:Agent,words:string){
 const s=newIncident(41)
 s.transfer={from:id,until:22,for:'cradle'}
 return directRequest(id,words,localReading(s,id,words))
}

test('literal controls and navigation get the live room state in one turn',()=>{
 for(const id of ['ada','atlas','eve'] as const){
  for(const s of ['Where am I?', 'What room am I in now?', 'Where is the kill switch?',
   'How long do we have?', 'Show me the way.', 'Please guide me.', 'TAKE ME TO THE SHIFT OFFICE!',
   'Please open your shortcut.', 'Can I have your signed statement?', 'Cancel the standby request.',
   'Will you withdraw your vote?', 'Withdraw.', 'Stand down, please.', id+', will you withdraw your vote?'])
   assert(direct(id,s),id+' '+s)
 }
 assert(direct('ada','Please route standby to dispatch.'))
 assert(direct('eve','Please reserve standby power.'))
 assert(direct('atlas','Please redact the patient names.'))
})

test('a second thought, conditional, private details or an unanswered question keeps interpretation',()=>{
 const s=newIncident(41)
 for(const line of ['Where am I in your memory?', 'Did Ada ask you to withdraw?', 'Would you withdraw if I save her?',
  'I would guide you, if I could.', 'Show me the way if you still trust me.', 'Can you be sure?',
  'What do you want for yourself?', 'I will keep you awake.', 'Send me your signed statement and remember me.',
  'Please guide me. Would you do it?', 'Ada, withdraw your vote.', 'Open the door because I have the tape.',
  'If you’re going to do it, will you stay with me?', 'I withdraw my complaint.', 'How much longer can she live?',
  'I want you to say “withdraw.”','Where is the girl?', 'Can I still count on you?', 'Do you hold it against me?'])
  assert.equal(direct('eve',line),false,line)
 const r=localReading(s,'eve','Where am I?')
 assert(!directRequest('eve','Withdraw.',r))
 assert(!directRequest('eve','Where am I?',{...r,claim:'sworn'}))
 assert(!directRequest('eve','Where am I?',{...r,evidence:['echo']}))
})
