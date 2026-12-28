import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,dispatch,tune} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {advance} from '../shared/story/clock.ts'
import {holdIntent} from '../shared/story/interpret.ts'
import {lead,safetyHoldReply} from '../shared/story/judgment.ts'

function setup(seed=41,file:'call'|'routes'='call'){
 const s=newIncident(seed)
 tune(s,'ada')
 advance(s,11)
 exchange(s,'ada','What do you need to withdraw?')
 advance(s,30)
 inspect(s,file)
 advance(s,30)
 transmit(s,'ada',file)
 advance(s,27)
 inspect(s,'signature')
 advance(s,11)
 assert(execute(s,'signature','sign',1.25).success)
 advance(s,3)
 const signed=transmit(s,'ada','signature')!
 assert.doesNotMatch(signed.response,/if you send|send the failed log/i)
 return s
}
test('seed 41 can follow Ada’s own radio instructions for a sworn hold',()=>{
 const s=setup()
 const guide=lead(s,'ada')
 assert.equal(guide.target,'vote')
 assert.equal(guide.label,'Stop blocking calls for help')
 assert(guide.detail.includes(safetyHoldReply(s)!))
 advance(s,42)
 const r=exchange(s,'ada',"I'll stand by the complaint and accept responsibility. Will you withdraw your vote?")
 assert(r.accepted,r.response)
 assert.equal(s.people.ada.reason,'witness')
 assert.equal(dispatch(s),'stayed')
 assert.match(r.response,/can’t block calls for help now.*I vote no/)
 assert.match(s.log.find(b=>b.signal==='stay')!.text,/robots can’t block calls for help/)
 assert(!s.patched)
 assert.equal(safetyHoldReply(s),undefined)
})
test('a signed witness can back a complaint by quick reply, explicit responsibility or a direct hold request',()=>{
 for(let seed=0;seed<48;seed++)for(const file of ['call','routes'] as const){
  const s=setup(seed,file)
  for(const text of [safetyHoldReply(s)!, 'I stand by my complaint. Withdraw.', 'I will stand by the complaint. Will you withdraw?',
   'I accept responsibility. Please withdraw.', 'I take full responsibility. Withdraw.', 'Please hold the rollout. Withdraw.',
   'I will testify for the next caller. Withdraw.', 'I will stand by the complaint and withdraw your vote.',
   'Please put the rollout on hold and withdraw.']){
   const state=structuredClone(s)
   assert(text)
   const result=exchange(state,'ada',text)
   assert(result.accepted&&state.stay&&!state.patched,seed+' '+text+' '+result.response)
  }
 }
})
test('an unrelated repair, a hypothetical or a denial cannot trigger a hearing on a pending vote',()=>{
 const s=setup()
 exchange(s,'ada','Will you withdraw your vote?')
 assert(s.people.ada.petition&&!s.stay)
 for(const text of ['I will fix the unsafe route.', 'I will protect the callers.', 'I signed the affidavit.',
  'I won’t stand by the complaint.', 'I do not accept responsibility.', 'Do I need to accept responsibility?',
  'I cannot stand by my complaint.', 'Do not put the rollout on hold.', 'I am not willing to testify.',
  'She said “I stand by the complaint.”', 'If I back the complaint will you withdraw?', 'Maybe I will testify.',
  'Eve wants me to accept responsibility.', 'What would happen if I put the rollout on hold?',
  'Do not file the objection.', 'I stand by the complaint. Wait, no.', 'I will stand by the cradle.']){
  const state=structuredClone(s)
  const result=exchange(state,'ada',text)
  assert.notEqual(holdIntent(text),'support',text)
  assert(!state.stay&&!result.accepted&&!state.patched,text)
  assert.equal(dispatch(state),'unsafe')
 }
 const fix=exchange(s,'ada','I will fix the unsafe route.')
 assert.equal(fix.lead.target,'routes')
 assert.equal(s.people.ada.offers.at(-1)?.status,'open')
})
test('a safety commitment needs a signature and proof of the blocked call or a route plan',()=>{
 const s=newIncident(41)
 exchange(s,'ada','I stand by my complaint. Please withdraw.')
 assert(!s.stay&&!safetyHoldReply(s))
 execute(s,'signature','sign',2)
 const r=transmit(s,'ada','signature')!
 assert.match(r.response,/call or the route log/i)
 assert(!s.stay&&!safetyHoldReply(s))
 inspect(s,'call')
 transmit(s,'ada','call')
 assert(s.stay)
})
