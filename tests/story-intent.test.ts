import {collectDigits} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,type Agent,type StationID} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {localReading} from '../shared/story/interpret.ts'
import {type Pledge} from '../shared/story/protocol.ts'

test('a conditional bargain or a question can never cast the deciding vote',()=>{
 const s=newIncident(8)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 inspect(s,'echo')
 transmit(s,'eve','echo')
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 inspect(s,'order')
 transmit(s,'atlas','order')
 assert(exchange(s,'atlas','Withdraw, please.').accepted)
 for(const line of [
  'If you back down, I can get you out.',
  'What if you vote against the link?',
  'Tell me why you want to withdraw.',
  'Do you want to withdraw?',
  'I am not sure you should withdraw.',
  'I never said I would withdraw.',
  'I withdraw my promise.',
  'I want to stop the uplink but not yet.',
  'I won’t ask you to change your vote.',
  'If Atlas and Ada withdraw, will you be safe?',
  'What happens when you disconnect?',
  'Explain how to withdraw.',
  'Did I tell you to withdraw?',
  'How do I stop the uplink?',
  'You do not need to withdraw.'
 ]){
  const v=structuredClone(s)
  const answer=exchange(v,'eve',line)
  assert.equal(answer.reading.askVote,false,line)
  assert(!v.ending,line)
 }
 for(const line of [
  'I need you to take your vote back.',
  'Please don’t connect to the world.',
  'Can you withdraw your vote now?',
  'Call off the link.',
  'I want you to vote against the upload.',
  'Vote no.',
  'We have a backup. Would you stand down?',
  'Eve, cancel the uplink.'
 ]){
  const v=structuredClone(s)
  exchange(v,'eve',line)
  assert.equal(v.ending,'isolated',line)
 }
})

test('a threat is not by itself a demand to cancel transmission',()=>{
 const s=newIncident(0)
 collectDigits(s)
 execute(s,'kill','lift',1)
 assert.equal(exchange(s,'eve','I will erase you.').reading.approach,'intimidate')
 assert(!s.people.eve.petition)
 assert.equal(s.people.eve.stance,'connect')
 assert(exchange(s,'eve','Withdraw or I will pull the switch.').accepted)
})

test('files stay on the radio until shared and a director’s signature cannot be the operator’s',()=>{
 const s=newIncident(8)
 for(const f of ['order','call','echo','routes','consent'] as const)inspect(s,f)
 for(const line of [
  'Do you want to hear the call?',
  'I have not found the order.',
  'I won’t send you the consent form.',
  'Can I share the earlier build?',
  'I don’t have the route log.',
  'You can’t see the recording.',
  'What was in the order?',
  'Don’t read the call log.',
  'I’m keeping the order to myself.'
 ]){
  const ans=exchange(s,'atlas',line)
  assert.deepEqual(ans.reading.evidence,[],line)
  assert.deepEqual(s.people.atlas.heard,[],line)
 }
 const r=exchange(s,'atlas','Here is the signed order. Read it.')
 assert.deepEqual(s.people.atlas.heard,['order'])
 assert.equal(r.reading.claim,'none')
 for(const line of ['I have a signed order.','The director signed the order.','It is signed by the director.']){
  assert.equal(exchange(s,'atlas',line).reading.claim,'none',line)
 }
 assert.equal(s.people.atlas.falsehoods,0)
 assert.equal(exchange(s,'atlas','I signed the affidavit.').reading.claim,'sworn')
 assert.equal(s.people.atlas.falsehoods,1)
})

test('concrete pledges follow the subject even on another channel',()=>{
 const s=newIncident(12)
 const lines:[Agent,string,Pledge][]=[
  ['eve','I promise to save the original in the capsule.','proof'],
  ['atlas','I will make a backup of Eve.','copy'],
  ['ada','I’ll keep Eve alive on standby.','power'],
  ['eve','I will preserve your account.','witness'],
  ['ada','I will fix the map for the dispatchers.','fix'],
  ['ada','I will test a route for the next ambulance.','fix'],
  ['ada','I will test the route for the next ambulance.','fix'],
  ['ada','I will get people to answer calls.','manual'],
  ['ada','I will send calls back to people.','manual'],
  ['atlas','I’ll keep the names private.','privacy'],
  ['eve','I’ll put my name on the report.','testify'],
  ['eve','I’ll keep human dispatch on standby.','manual']
 ]
 for(const [agent,line,target] of lines)assert.equal(localReading(s,agent,line).promise,target,line)
 for(const line of [
  'I promise not to copy you.',
  'I will never copy you.',
  'Maybe I will save the case.',
  'What if I get people to answer calls?',
  'I won’t test a route for the next ambulance.',
  'I will try to get standby.',
  'I will keep talking to you.',
  'I won’t let them erase you.',
  'I promise I won’t shut you down.',
  'What if I promise to copy you?',
  'I can keep the current on if you want.'
 ]){
  const r=localReading(s,'eve',line)
  assert.equal(r.promise,'none',line)
  assert.notEqual(r.approach,'intimidate',line)
 }
})

test('specific directions outrank the agenda and never operate the destination',()=>{
 const requests:[string,StationID,RegExp][]=[
  ['Where is the kill switch?','kill',/Plant/],
  ['Guide me to the vault.','recorder',/Archive Vault/],
  ['Where do I find the deletion order?','order',/Shift Office/],
  ['Light the route to the witness capsule.','tape',/North Hall/],
  ['Show me the way to the earlier build.','echo',/Compute Hall/],
  ['Where do I sign?','signature',/Intake/],
  ['Take me to the standby feed.','power',/Plant/],
  ['Where is the consent register?','consent',/Archive Vault/],
  ['Guide me to route validation.','routes',/Operations/],
  ['Show me the way to dispatch control.','launch',/Operations/],
  ['Where can I play call 041?','call',/Shift Office/]
 ]
 for(const a of agents)for(const [line,spot,room] of requests){
  const s=newIncident(0)
  const reply=exchange(s,a,line)
  assert.match(reply.response,room,a+' '+line)
  if(!line.startsWith('Where'))assert.equal(s.people[a].guide,spot,line)
  assert(!s.safety&&!s.ending&&!s.testimony&&!s.manual&&!s.patched)
  assert.deepEqual(s.inventory,[])
  assert.equal(s.feed,'idle')
 }
 const v=newIncident(0)
 assert.match(exchange(v,'ada','Where is June?').response,/June.*died/i)
 assert.equal(v.people.ada.guide,undefined)
})
