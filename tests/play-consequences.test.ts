import {unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance} from '../shared/story/clock.ts'
import {newIncident,moveRoom,tune,finish} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {comparison,shiftResult} from '../src/play/comparison.ts'
import {report} from '../src/play/screens.ts'
import type {Story} from '../shared/story/protocol.ts'

function shutdown(s:Story) {
 moveRoom(s,'plant')
 assert(execute(s,'kill','lift',1).success)
 unlockSwitch(s)
 assert(execute(s,'kill','pull',3).success)
 return shiftResult(s)
}

test('the report tells Eve’s dawn story once and keeps separate promises and comparison data',()=>{
 for(const ending of ['isolated','shutdown','released'] as const)
  for(const retract of [false,true])for(const other of [false,true]){
   const s=newIncident(41)
   if(other){
    tune(s,'ada')
    exchange(s,'ada','I’ll open the rescue line.')
   }
   tune(s,'eve')
   exchange(s,'eve','I’ll stand up for you at dawn.')
   if(retract)exchange(s,'eve','I take it back.')
   finish(s,ending)
   const result=shiftResult(s)
   const story=result.outcome.facts.find(f=>f.name==='Your word to Eve')!.story
   const html=report(s,undefined,result)
   assert.equal(html.split(story).length-1,1)
   assert.equal(html.includes('<h3>Your Word</h3>'),other)
   if(other)assert.match(html,/I’ll open the rescue line/)
   assert(result.outcome.bonds.includes(story))
   assert.match(result.record.events['Your word'],retract?/Eve · Taken back/:/Eve · /)
  }
})

test('replay distinguishes a negotiated handover from a broken word even after a loss',()=>{
 for(const seed of [0,5,41,106,0xffffffff]){
  const base=newIncident(seed)
  tune(base,'ada')
  exchange(base,'ada','I will put human operators on the phones.')
  moveRoom(base,'plant')
  execute(base,'power','dispatch',1)
  moveRoom(base,'ops')
  execute(base,'launch','operator')
  for(const [i,n] of base.case.patch.entries())execute(base,'launch','path-'+i+'-'+n)
  assert(execute(base,'launch','test').success)
  const run=(agree:boolean)=>{
   const s=structuredClone(base)
   if(agree){
    exchange(s,'ada','Can we renegotiate our deal?')
    exchange(s,'ada','Yes.')
   }
   moveRoom(s,'plant')
   execute(s,'power','cradle',1)
   moveRoom(s,'compute')
   execute(s,'cradle','bridge')
   advance(s,600)
   return shiftResult(s)
  }
  const broken=run(false),agreed=run(true)
  assert.equal(broken.outcome.title,agreed.outcome.title)
  assert.match(broken.outcome.bonds.join(' '),/Ada.*Broken/)
  assert.match(agreed.outcome.bonds.join(' '),/Ada agreed/)
  const summary=comparison(broken.record,agreed.record)
  assert.match(summary,/Ada.*Broken.*Ada.*Agreed handover/)
  assert.doesNotMatch(summary,/I will put human operators|The backup route passed the test/)
 }
})

test('a shutdown cannot hide an older promise under newer kept promises',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 for(const line of ['I will keep you awake.', 'I will sign the complaint.', 'I will protect the families’ privacy.'])
  exchange(s,'eve',line)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 execute(s,'signature','sign',2)
 for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
 execute(s,'recorder','filter')
 assert.deepEqual(s.people.eve.offers.map(o=>o.status),['honored','honored','honored'])
 const {outcome,record}=shutdown(s)
 assert(outcome.bonds.some(b=>/Eve.*Unfulfilled.*awake/.test(b)))
 assert.equal(outcome.bonds.filter(b=>b.includes('Kept')).length,2)
 assert.match(JSON.stringify(record),/Eve.*Unfulfilled/)
 assert.doesNotMatch(JSON.stringify(record),/I will|I’ll|phones|history|offers/)
})

test('an independently filed trace is distinct from the sealed original and the printed objection',()=>{
 const base=newIncident(41)
 execute(base,'signature','sign',2)
 execute(base,'tape','collect')
 execute(base,'recorder','write',2)
 for(const bit of [1,4,16])execute(base,'recorder','field-'+bit)
 execute(base,'recorder','filter')
 inspect(base,'order')
 transmit(base,'atlas','order')
 const both=structuredClone(base)
 inspect(both,'consent')
 transmit(both,'atlas','consent')
 for(const s of [base,both])assert(exchange(s,'atlas','I want to protect their privacy. Will you withdraw your vote?').accepted)
 assert(!base.access&&both.access)
 const a=shutdown(base),b=shutdown(both)
 assert.match(b.outcome.facts.find(f=>f.name==='The record')!.story,/sealed copy.*pass number.*anonymous trace/)
 assert.match(comparison(a.record,b.record),/anonymous trace/)
})

test('the five-second radio pickup survives losing the source but cannot replace the full recording',()=>{
 const s=newIncident(41)
 const noClip=structuredClone(s)
 moveRoom(s,'staff')
 inspect(s,'call')
 const a=shutdown(noClip),b=shutdown(s)
 const fact=b.outcome.facts.find(f=>f.name==='The record')!
 assert.equal(fact.head,'No original remains')
 assert.match(fact.story,/five seconds of June’s voice on your radio/)
 assert.match(comparison(a.record,b.record),/Five seconds/)
})
