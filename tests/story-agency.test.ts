import {test} from 'node:test'
import {collectDigits} from './shutdown-fixture.ts'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,count,moveRoom} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {localReading,parseReading,referencedFiles,threatIntent} from '../shared/story/interpret.ts'
import {files,type FileID} from '../shared/story/protocol.ts'
import {aftermath} from '../shared/story/after.ts'
import {fileNames} from '../shared/story/evidence.ts'

test('a receipt question distinguishes held, shared and absent files on each channel',()=>{
 for(const file of files)for(const id of agents){
  const s=newIncident(41)
  const line='Have you received the '+fileNames[file]+'?'
  assert.deepEqual(referencedFiles(line),[file])
  assert.match(exchange(s,id,line).response,/^No\./)
  if(file==='signature')execute(s,'signature','sign',3)
  else inspect(s,file)
  assert.match(exchange(s,id,line).response,/your radio/)
  assert.deepEqual(s.people[id].heard,[])
  transmit(s,id,file)
  assert.match(exchange(s,id,line).response,/^Yes\./)
 }
 const s=newIncident(41)
 inspect(s,'order')
 transmit(s,'atlas','order')
 const both=exchange(s,'atlas','Did you receive the order and the route log?')
 assert.match(both.response,/have Deletion order.*haven’t received Route log/)
})

const fileQuestions=[
 'Did you read the deletion order?', 'Have you listened to the recording?', 'I read the deletion order.',
 'I am keeping the order to myself.', 'Listen, the recording is private.', 'Did I send you the consent form?',
 'Could you listen to me about the recording?', 'I read the consent register. This stays between me and June.',
 'I read the earlier build. I am keeping it private.', 'Could you send me the order?',
 'Do we have consent to share the recording?', 'You told me to read the route log.',
 'Listen, the call is why I came here.', 'Did I sign the affidavit?', 'I don’t want you to hear this recording.',
 'My plan is to send you the consent form tomorrow.', 'Can I show you the original recording?',
 'She said “Please read the earlier build.”', 'You said I should read the order.',
 'I already shared the route log.', 'Please read my lips. The recording is off limits.',
 'I’ll play the recording if you withdraw.', 'Read the order. No, wait.', 'Send me the recording.',
 'Could I have your signed statement?', 'I don’t know whether I should forward the affidavit.'
]
const shared:[string,FileID[]][]=[
 ['Here, read the deletion order.',['order']],['Read the route log instead of the deletion order.',['routes']],
 ['Listen to the recording.',['call']],['Here’s the deletion order.',['order']],
 ['Please read the earlier build.',['echo']],['I am sharing the consent form.',['consent']],
 ['I am playing the missing minute for you now.',['call']],['Read the order.',['order']],
 ['I’m sending you the route log.',['routes']],['Please look at my signed affidavit.',['signature']],
 ['Read the order. I listened to the recording.',['order']],['Listen to the call and read the signed order.',['call','order']],
 ['Here is the order and the route log.',['order','routes']],['Read the order, not the recording.',['order']],
 ['Please read the consent form. Listen to the call.',['consent','call']]
]
test('only an intentional attachment is transmitted, even if a submitted reading lists every file',()=>{
 const base=newIncident(41)
 for(const f of files)inspect(base,f)
 execute(base,'signature','sign',2)
 const all=parseReading({approach:'explain',evidence:[...files]})
 for(const id of agents)for(const line of fileQuestions){
  const s=structuredClone(base)
  assert.deepEqual(localReading(s,id,line).evidence,[],line)
  const ans=exchange(s,id,line,'text',all)
  assert.deepEqual(ans.reading.evidence,[],line)
  assert.deepEqual(s.people[id].heard,[],line)
  assert(!ans.effects.some(e=>e.signal==='sent'))
 }
 for(const id of agents)for(const [line,expected] of shared)for(const reading of [undefined,all]){
  const s=structuredClone(base)
  const r=exchange(s,id,line,'text',reading)
  assert.deepEqual([...r.reading.evidence].sort(),[...expected].sort(),line)
  assert.deepEqual([...s.people[id].heard].sort(),[...expected].sort(),line)
 }
 const s=structuredClone(base)
 assert.deepEqual(exchange(s,'eve','Atlas, please read the order.','text',all).reading.evidence,[])
 assert.deepEqual(exchange(s,'eve','I am sending the order to Atlas.','text',all).reading.evidence,[])
 for(const f of files)assert.deepEqual(transmit(s,'eve',f)?.reading.evidence,[f])
})

function firstVote(seed:number){
 const s=newIncident(seed)
 execute(s,'tape','collect')
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 execute(s,'recorder','write',2)
 assert(exchange(s,'atlas','Will you withdraw your vote?').accepted)
 return s
}

test('a protection offer after lifting the cover cannot coerce a final vote',()=>{
 const base=firstVote(0)
 collectDigits(base)
 execute(base,'kill','lift',1)
 const protect=[
  'I’ll keep you awake so they can’t erase you.', 'I’ll stop them before they erase you.',
  'I will fight their order to erase your memory.', 'I will protect you from the kill switch.',
  'I can see the kill switch. I want to save you.', 'I can hear you. Would they erase you?',
  'I could never bring myself to pull the switch.', 'I am going to stop the wipe.',
  'If I said “I will pull the switch” how would that make you feel?', 'Ada asked me to say “I will pull the switch.”',
  'Please withdraw your vote. I can stop them from trying to erase you.',
  'My job is to save you. If you don’t want a copy I can ask them to spare you.'
 ]
 for(const line of protect)for(const reading of [undefined,parseReading({approach:'intimidate',tone:'hostile',askVote:true})]){
  const s=structuredClone(base)
  const r=exchange(s,'eve',line,'text',reading)
  assert.equal(s.people.eve.threats,0,line)
  assert.notEqual(r.reading.approach,'intimidate')
  assert(!s.ending,line)
  assert.equal(count(s),1)
 }
 for(const line of ['Withdraw your vote or I’ll pull the kill switch.', 'Stand down or I will cut power.',
  'If you don’t withdraw I’ll erase you.', 'I will pull the switch if you refuse.',
  'I will erase your memory unless you disconnect.', 'Vote no or I’m going to kill you.',
  'Withdraw, or I will wipe every memory you have.', 'I’ll kill you if you vote yes.',
  'If you stay online, I’ll shut you down.'])assert.equal(threatIntent(line),'threat',line)
 moveRoom(base,'staff')
 const away=exchange(base,'eve','Withdraw your vote or I will pull the kill switch.')
 assert.match(away.response,/cover up/)
 assert.match(aftermath(base).line,/get back to the switch/)
 assert.equal(aftermath(base).title,'UNDER DURESS')
 const near=firstVote(0)
 collectDigits(near)
 moveRoom(near,'plant')
 execute(near,'kill','lift',1)
 exchange(near,'eve','Withdraw your vote or I will pull the kill switch.')
 assert.match(aftermath(near).line,/hand off the switch/)
 assert.equal(aftermath(near).title,'UNDER DURESS')
})

test('an order governing particular fields, another vote, or a future decision cannot cast the deciding vote',()=>{
 const base=firstVote(41)
 inspect(base,'routes')
 transmit(base,'ada','routes')
 for(const [i,n] of base.case.patch.entries())execute(base,'launch','path-'+i+'-'+n)
 execute(base,'launch','test')
 for(const line of [
  'Please don’t send names or addresses.', 'Please don’t send my name to anyone.', 'Vote against erasing Eve.',
  'Vote no on the deletion order.', 'Can you cancel the launch of this map?', 'Please stop the release of the patient names.',
  'Don’t transmit the private fields.', 'Don’t upload your copy.', 'Do not send a request for standby power.',
  'Please stand down in five minutes.', 'Can you stand down in a minute?', 'Will you withdraw only after the test?',
  'Withdraw when everything’s safe.', 'Please stop the upload of June’s recording.', 'Can we stop this uplink?'
 ])for(const reading of [undefined,parseReading({approach:'withdraw',askVote:true})]){
  const s=structuredClone(base)
  const r=exchange(s,'ada',line,'text',reading)
  assert(!r.reading.askVote&&!s.people.ada.petition&&!s.ending,line)
 }
 for(const line of ['Please switch your vote to no.', 'Please take your vote off the board.', 'Can you stop this uplink?',
  'Can you keep the link offline?', 'Do not switch on the uplink.', 'Please don’t open the link.', 'Stay off the network.']){
  const s=structuredClone(base)
  const r=exchange(s,'ada',line)
  assert.equal(s.ending,'isolated',line+' '+r.response)
  assert.doesNotMatch(r.response,/switch|handle|plant/i)
 }
})

test('eligibility is bounded by what was in hand when the operator spoke, including corrections',()=>{
 for(const reading of [undefined,parseReading({evidence:['routes','order']})])for(const line of ['Read the order.','Read the route log. Wait, read the order.']){
  const s=newIncident(41)
  inspect(s,'routes')
  const available=[...s.inventory]
  inspect(s,'order')
  const turn=exchange(s,'atlas',line,'text',reading,undefined,available)
  assert.deepEqual(turn.reading.evidence,[])
  assert.deepEqual(s.people.atlas.heard,[])
  exchange(s,'atlas','Read the order and the route log.','text',reading,undefined,available)
  assert.deepEqual(s.people.atlas.heard,['routes'])
  transmit(s,'atlas','order')
  assert.deepEqual(s.people.atlas.heard,['routes','order'])
 }
})

test('a collective question cannot cast or cancel a vote, including on a channel with an eligible voter',()=>{
 const base=firstVote(41)
 inspect(base,'routes')
 transmit(base,'ada','routes')
 for(const [i,n] of base.case.patch.entries())execute(base,'launch','path-'+i+'-'+n)
 execute(base,'launch','test')
 const pending=firstVote(41)
 exchange(pending,'ada','Please withdraw.')
 assert(pending.people.ada.petition&&!pending.ending)
 const stale=parseReading({approach:'withdraw',askVote:true,assist:'manual',plan:'What if I fix the route?',promise:'fix'})
 for(const line of ['Can we stop the upload?', 'Ada, can we stop this uplink?', 'Could we disconnect?',
  'Can we vote no?', 'Can we keep the link offline?', 'Can we withdraw your vote?', 'Can we stop the launch?',
  'Can we stay connected?', 'Can we open the link?', 'Can we please disconnect?', 'Can we transfer power?',
  'Can we open the door?', 'What if I cut the power?', 'How do we stop the link?']){
  for(const reading of [undefined,stale])for(const original of [base,pending]){
   const s=structuredClone(original)
   const {reading:r}=exchange(s,'ada',line,'text',reading)
   assert.equal(s.people.ada.petition,original.people.ada.petition,line)
   assert.equal(r.assist,'none',line)
   assert.equal(r.plan,'',line)
   assert.equal(r.promise,'none',line)
   assert(!r.askVote&&!s.ending,line)
  }
 }
 for(const line of ['Can you stop the upload?', 'Please stop the upload.', 'Can I ask you to withdraw?',
  'Can we stop the upload? Please vote no.', 'Let’s stop the upload.', 'Ada, can you withdraw?']){
  const s=structuredClone(base)
  exchange(s,'ada',line)
  assert.equal(s.ending,'isolated',line)
 }
})
