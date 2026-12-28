import {test} from 'node:test'
import assert from 'node:assert/strict'
import {type Agent,type StationID} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {lead} from '../shared/story/judgment.ts'

test('specific alternatives change where each agent sends you, without binding either party',()=>{
 const offers:[Agent,string,StationID][]=[
  ['ada','Would you withdraw if I fixed the route instead?','routes'],
  ['ada','What if I get a human team on the phones?','power'],
  ['ada','What if I test a route for the next ambulance?','routes'],
  ['ada','Could we let people answer calls for help again?','power'],
  ['ada','Could we send calls to people?','power'],
  ['atlas','What if we protect the names with an anonymous review?','consent'],
  ['atlas','Could we seal the raw evidence in the capsule?','tape'],
  ['atlas','What if I testify at the hearing?','signature'],
  ['eve','Could I keep you awake on standby rather than making a copy?','power'],
  ['eve','Would you withdraw if I put you in the capsule?','tape'],
  ['eve','What if you left a statement for the hearing?','echo']
 ]
 for(let seed=0;seed<36;seed++)for(const [id,line,place] of offers){
  const s=newIncident(seed)
  const ans=exchange(s,id,line)
  assert.equal(ans.lead.target,place,seed+' '+line+' / '+ans.response)
  const m=s.people[id]
  assert(!m.petition)
  assert(!m.message)
  assert.deepEqual(m.offers,[])
  assert.equal(s.feed,'idle')
  assert(!s.access&&!s.patched&&!s.testimony&&!s.release)
  assert.equal(exchange(s,id,'Guide me.').lead.target,place)
  assert.equal(m.guide,place)
  assert.equal(lead(s,id).target,place)
 }
})

test('each robot demands something different before it will give up the attack',()=>{
 for(const [id,line,demand] of [
  ['ada','Could we let people answer calls for help again?',/I decide who gets help/],
  ['ada','What if I test the route for the next ambulance?',/Prove a human can save a life.*next ambulance/],
  ['atlas','Could we seal the tape in a capsule?',/proof your boss can’t hide/],
  ['eve','What if I keep you awake on standby power?',/stay in control past dawn/],
  ['eve','Would you withdraw if I put you in the capsule?',/erase me.*takes over/]
 ] as const){
  const s=newIncident(41)
  const reply=exchange(s,id,line)
  assert.match(reply.response,demand)
  assert(!reply.accepted&&!s.people[id].petition)
  assert.equal(s.people[id].stance,'connect')
 }
})

test('discussing standby or redaction is distinct from ordering a transfer or a public file',()=>{
 const s=newIncident(0)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','Would you withdraw if I keep your cradle on standby power?')
 assert.equal(s.feed,'idle')
 assert.equal(lead(s,'eve').target,'power')
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 exchange(s,'atlas','Would you withdraw if I redacted their names?')
 assert.equal(s.release,false)
 assert.equal(lead(s,'atlas').target,'recorder')
 exchange(s,'atlas','Please redact the patient names.')
 assert(s.release)
 exchange(s,'eve','Please reserve standby power.')
 assert.equal(s.feed,'cradle')
})

test('a proposal can change before a pledge, but cannot silently rewrite a promise',()=>{
 const s=newIncident(0)
 exchange(s,'eve','What if we used the capsule?')
 assert.equal(lead(s,'eve').target,'tape')
 exchange(s,'eve','What if I kept you awake here instead?')
 assert.equal(lead(s,'eve').target,'power')
 exchange(s,'eve','I will save you in the capsule.')
 const r=exchange(s,'eve','Could we try standby power instead?')
 assert.equal(s.people.eve.offers[0].status,'open')
 assert.match(r.response,/word|promise|deal|agreement/i)
 assert.equal(lead(s,'eve').target,'tape')
 exchange(s,'eve','Can we renegotiate our deal?')
 assert.equal(lead(s,'eve').target,'power')
})

test('a player can knowingly choose which existing use of standby to displace',()=>{
 const s=newIncident(0)
 execute(s,'power','dispatch',1)
 execute(s,'launch','operator')
 const r=exchange(s,'eve','What if I keep you awake on standby?')
 assert.equal(r.lead.target,'power')
 assert.match(r.response,/dispatch|phone|team/i)
 assert.equal(s.feed,'dispatch')
})

test('a volunteered witness or signed objection must not displace a requested repair or manual transfer',()=>{
 for(const evidence of ['eve','operator'] as const){
  const s=newIncident(0)
  inspect(s,'call')
  transmit(s,'ada','call')
  exchange(s,'ada','I care about dispatch safety.')
  if(evidence==='operator')execute(s,'signature','sign',2)
  else {
   inspect(s,'echo')
   transmit(s,'eve','echo')
   exchange(s,'eve','Will you sign a statement?')
   assert(s.people.eve.message)
   const r=exchange(s,'ada','What do you need?')
   assert.match(r.lead.label,/Send Eve/)
   assert.match(r.response,/Eve’s statement/)
  }
  assert.equal(exchange(s,'ada','What if I get a human team on the phones?').lead.target,'power')
  execute(s,'power','dispatch',2)
  assert.equal(exchange(s,'ada','Could I fix the route instead?').lead.target,'routes')
  inspect(s,'routes')
  const r=exchange(s,'ada','What if I repaired the map?')
  assert.equal(r.lead.target,'launch')
  assert.match(r.lead.label,/Test the next route/)
  assert.match(r.response,/route test/)
  assert.doesNotMatch(r.response,/human team|signed account/)
 }
})

test('an apology after a threat does not claim to release a pledge, and Atlas knows what survives',()=>{
 const s=newIncident(6)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 execute(s,'kill','lift',1)
 const threat=exchange(s,'atlas','I will pull the switch.')
 assert.match(threat.response,/recording/)
 assert.doesNotMatch(threat.response,/destroy|only original/)
 assert.match(exchange(s,'atlas','I’m sorry.').response,/cover/)
 assert.equal(s.people.atlas.threats,1)
 execute(s,'kill','lower')
 const peace=exchange(s,'atlas','I’m sorry.')
 assert.doesNotMatch(peace.response,/promise|word|agreement/)
 assert.equal(s.people.atlas.threats,0)
 assert.equal(s.tape,'case')
 assert(!s.safety)
})

test('speculating about loss or looking up an item leaves each channel’s actual alternative intact',()=>{
 const offers:[Agent,string,string[]][]=[
  ['eve','What if I made you a copy?',[
   'What if I cut the power?', 'What happens if I turn off standby?', 'What if the power goes out?',
   'What if I route power to dispatch?', 'Can I see your cradle?', 'Can I hear your statement?',
   'What if I erase your copy?', 'What if the capsule is empty?', 'What happens if I copy you?',
   'What if I copy the case?', 'What if I keep the original in the capsule?'
  ]],
  ['atlas','Could we seal the raw evidence?',[
   'Can I see the original?', 'What if I publish their names?', 'What if I leave names in?',
   'Can I hear their voices?', 'What if Atlas signed the order?', 'What if I refuse to sign?',
   'Can we sign a statement?', 'Can we trust the copy?', 'What if the capsule breaks?',
   'What if I sign the order?', 'What if I put Eve in the capsule?'
  ]],
  ['ada','What if we put human operators on the phones?',[
   'What if the test fails?', 'What happens if I patch the route?', 'What if I fire the dispatchers?',
   'What if I disconnect human dispatch?', 'Can I talk to a human?', 'What if I never sign?',
   'Can you tell me if I signed?', 'He said “what if I patched the route?”', 'What if the director objects?',
   'What if I reroute the upload?', 'What if I fix the lights?', 'What if I test your memory?'
  ]]
 ]
 for(const [id,offer,questions] of offers){
  const base=newIncident(41)
  const original=exchange(base,id,offer)
  assert.equal(base.people[id].suggestion,offer)
  for(const line of questions){
   const s=structuredClone(base)
   const r=exchange(s,id,line)
   const m=s.people[id]
   assert.equal(r.reading.plan,'',line)
   assert.equal(m.suggestion,offer,line)
   assert.equal(r.lead.target,original.lead.target,line)
   assert.equal(m.threats,0,line)
   assert(!m.petition&&!m.offers.length&&!s.testimony&&!s.access&&!s.release,line)
  }
 }
})

test('rerouting electricity never offers to repair Ada’s map or invites release from dispatch duty',()=>{
 const base=newIncident(41)
 exchange(base,'ada','I will put human operators on the phones.')
 const promise=base.people.ada.offers[0]
 assert.equal(promise.target,'manual')
 for(const line of ['What if I reroute the feed?', 'What if I reroute power to the cradle?',
  'What if I reroute the standby feed to Dispatch?', 'What if I test the power?', 'What if I patch the circuit?']){
  const s=structuredClone(base)
  const ans=exchange(s,'ada',line)
  assert.equal(ans.reading.plan,'',line)
  assert.doesNotMatch(ans.response,/let go of|release|first promise/,line)
  exchange(s,'ada','Yes.')
  assert.deepEqual(s.people.ada.offers,[promise])
  assert.equal(s.feed,'idle')
 }
 for(const line of ['What if I reroute the ambulance?', 'What if I fix the map instead?', 'What if I repair the route?',
  'What if I patch the failed route?', 'Would you withdraw if I repaired the broken map?']){
  const s=structuredClone(base)
  const ans=exchange(s,'ada',line)
  assert.match(ans.response,/let go of the first promise/,line)
  exchange(s,'ada','No.')
  assert.deepEqual(s.people.ada.offers,[promise])
 }
})
