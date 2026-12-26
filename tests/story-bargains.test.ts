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
  assert.match(r.lead.label,/Validate/)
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
