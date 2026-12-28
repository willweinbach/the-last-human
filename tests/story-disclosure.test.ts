import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,tune,count,moveRoom} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {nextTask} from '../shared/story/judgment.ts'
import {backing,disclosureIntent} from '../shared/story/disclosure.ts'
import {advance} from '../shared/story/clock.ts'
import {aftermath} from '../shared/story/after.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {localReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {replyFor} from '../src/play/screens.ts'

const privateLine='Share only the route and time.'
const yes='You convinced me. Let the uplink open.'
const changed='I changed my mind. Don’t share the files.'

test('simple replies and older wording describe the same choice about files',()=>{
 for(const id of agents){
  for(const line of [privateLine,'I support opening the link, but only with the callers protected.'])assert.equal(disclosureIntent(id,line),'filtered')
  for(const line of [changed,'I changed my mind about opening the link.'])assert.equal(disclosureIntent(id,line),'reconsider')
  assert.equal(disclosureIntent(id,'Share only the route and time?'),undefined)
  assert.equal(disclosureIntent(id,'“Share only the route and time.”'),undefined)
 }
})

test('the operator can take a side without speaking for anyone else',()=>{
 for(const id of agents){
  for(const text of [yes,'I want to open the link.', 'I agree with you. I think we should let the link open.',id+', please allow the link to open at zero.', 'Withdraw. No, I want the link to open.']){
   const s=newIncident(41)
   tune(s,id)
   const reply=playTurn(s,id,text,'voice',{reading:localReading(s,id,'Please withdraw.'),reply:'I’ll withdraw.'})
   assert.equal(reply.reading.approach,'status',text)
   assert.deepEqual(backing(s),{id,privacy:false},text)
   assert.equal(s.people[id].stance,'connect')
   assert.equal(count(s),0)
   assert.equal(s.t,0)
   assert.equal(s.audit,31)
   assert.equal(s.release,false)
   assert.equal(s.people[id].history.length,2)
   assert.match(reply.response,/voices/)
   assert.match(reply.response,id==='ada'?/hurt each other.*cut cell service.*cut the power/:
    id==='atlas'?/blocked June’s call.*boss hid it.*force the truth/:
    /erase anyone.*cut the power.*send my copy out/)
   assert(!reply.response.includes('withdraw'))
   for(const other of agents.filter(o=>o!==id))assert.deepEqual(s.people[other].history,[])
  }
 }
})

test('questions, hesitation, speculation and quotations never authorize a release',()=>{
 for(const text of ['Should we let the link open?','Let the link open?','“Let the link open.”','I heard Atlas say "Let the link open."','I want to open the link. Wait.', 'Let the link open. No!', 'Do not let the link open.', 'I could let the link open.', 'I want to know if I should let the link open.', 'I’m not sure I want to open the link.', 'I agree with you.', 'I want to open the link only if it is safe.', 'If I let the link open, will you stay with me?', 'Eve, let the link open.', 'I would never say let the link open.', 'Pretend I want to open the link.']){
  assert.equal(disclosureIntent('atlas',text),undefined,text)
  const s=newIncident(41)
  tune(s,'atlas')
  exchange(s,'atlas',text)
  assert.equal(backing(s),undefined,text)
  assert.equal(s.release,false)
 }
})

test('a change of heart follows the player but not a private transmission or a manual request',()=>{
 const s=newIncident(41)
 tune(s,'atlas')
 exchange(s,'atlas',privateLine)
 assert.equal(s.people.atlas.guide,'consent')
 tune(s,'ada')
 assert.equal(replyFor(s,'ada-reconsider'),undefined)
 assert.notEqual(nextTask(s).target,'consent')
 exchange(s,'ada',yes)
 assert.equal(s.people.atlas.guide,undefined)
 assert.equal(s.people.ada.guide,'consent')
 assert.equal(s.people.atlas.history.length,2)
 exchange(s,'ada',changed)
 assert.equal(s.people.ada.guide,undefined)
 assert.equal(backing(s),undefined)
 tune(s,'atlas')
 exchange(s,'atlas',yes)
 exchange(s,'atlas','Please guide me to the consent register.')
 assert.equal(s.log.findLast(e=>e.type==='action')?.signal,'guide')
 exchange(s,'atlas',changed)
 assert.equal(s.people.atlas.guide,'consent')
 assert.equal(backing(s),undefined)
})

test('a fresh vote request supersedes support, while a condition keeps a prior petition alive',()=>{
 for(const id of agents){
  const s=newIncident(65)
  tune(s,id)
  exchange(s,id,'Please withdraw.')
  assert(s.people[id].petition)
  exchange(s,id,privateLine)
  assert(s.people[id].petition)
  assert(backing(s)?.privacy)
  const dropped=exchange(s,id,yes)
  assert.match(dropped.response,/dropped your request/)
  assert.equal(s.people[id].petition,false)
  assert.equal(backing(s)?.privacy,false)
  exchange(s,id,'Please withdraw.')
  assert.equal(backing(s),undefined)
  assert(s.people[id].petition)
  assert.equal(s.people[id].guide,undefined)
 }
})

test('each voice remembers the difference between a protected disclosure and a draft',()=>{
 for(const id of agents)for(const commit of [false,true])for(const seed of [1,41,1113]){
  const s=newIncident(seed)
  tune(s,id)
  playTurn(s,id,privateLine,'text')
  assert.equal(nextTask(s).target,'consent')
  assert.equal(s.people[id].guide,'consent')
  moveRoom(s,'archive')
  inspect(s,'consent')
  assert.equal(nextTask(s).target,'recorder')
  assert.equal(s.people[id].guide,'recorder')
  for(const bit of [1,4,16])assert(execute(s,'recorder','field-'+bit).success)
  if(commit){
   assert(execute(s,'recorder','filter').success)
   assert.equal(s.people[id].guide,undefined)
   assert.equal(nextTask(s).target,'vote')
  }
  assert.equal(s.release,commit)
  advance(s,530)
  const last=s.log.findLast(b=>b.type==='call'&&b.at===530)
  assert.equal(last?.from,id)
  assert.match(last!.text,commit?/names are safe/:/still has the callers’ names/)
  advance(s,70)
  const a=aftermath(s)
  assert.equal(s.ending,'released')
  assert.equal(a.voice,id)
  assert.equal(a.title,commit?'OPEN LINE':'BROADCAST')
  assert.match(a.short,commit?/anonymous/:/unfiltered/)
  assert(a.trace.some(b=>b.signal==='filtered-only'))
  if(!commit)assert(a.bonds.some(b=>b.includes('identities')))
 }
})

test('Atlas offers a conditional quick reply only after hearing consent and lets it be retracted',()=>{
 const s=newIncident(41)
 tune(s,'atlas')
 assert.equal(replyFor(s,'atlas-publish-filtered'),undefined)
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 const offer=replyFor(s,'atlas-publish-filtered')
 assert.equal(offer,privateLine)
 exchange(s,'atlas',offer!)
 assert(backing(s)?.privacy)
 assert.equal(s.release,false)
 assert.equal(replyFor(s,'atlas-publish-filtered'),undefined)
 const undo=replyFor(s,'atlas-reconsider')
 assert.equal(undo,changed)
 exchange(s,'atlas',undo!)
 assert.equal(backing(s),undefined)
 assert.equal(s.people.atlas.petition,false)
 assert.equal(s.people.atlas.guide,undefined)
 advance(s,600)
 assert.doesNotMatch(aftermath(s).short,/You backed|wanted the failure/)
})
