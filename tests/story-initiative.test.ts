import {collectDigits} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {advance,transferRequest} from '../shared/story/clock.ts'
import {exchange,transmit,initialLine} from '../shared/story/conversation.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {lead} from '../shared/story/judgment.ts'
import {leverageFor} from '../shared/story/evidence.ts'

test('autonomous calls leave space to answer and have a reason to return near the deadline',()=>{
 const first=new Set()
 for(let i=0;i<128;i++){
  const s=newIncident(i)
  advance(s,600)
  const calls=s.log.filter(b=>b.type==='call')
  const initial=calls[0]
  assert(initial.at>=20&&initial.at<=30,JSON.stringify(initial))
  first.add(initial.from)
  assert(calls.some(b=>b.at>=480&&b.at<=570))
  for(const {text} of calls)assert.doesNotMatch(text,/who (?:answers|picks up|sends) the next|tell me what|bring me|ask me to vote/i)
  for(let n=1;n<calls.length;n++){
   assert(calls[n].at-calls[n-1].at>=10,i+' '+JSON.stringify(calls))
  }
  assert(calls.length<=8,i+' '+JSON.stringify(calls))
  assert(Object.keys(s.gates).length>0)
 }
 assert.equal(first.size,3)
})

test('an intro and an active exchange take precedence over a routine interruption',()=>{
 const s=newIncident(0)
 tune(s,'ada')
 radioBeat(s,'ada',initialLine(s,'ada'),undefined,'contact')
 advance(s,20)
 exchange(s,'ada','What happened to June?')
 advance(s,10)
 assert.equal(s.log.filter(b=>b.type==='call').length,1)
})

test('late calls follow the player’s discovery and the clock reports the remaining digits',()=>{
 const s=newIncident(41)
 for(const [i,file] of (['call','order','echo'] as const).entries()){
  const {agent,line}=leverageFor(file)
  inspect(s,file)
  exchange(s,agent,line)
  if(i<2)exchange(s,agent,'Will you give me your digit?')
 }
 const all=structuredClone(s)
 advance(s,540)
 const appeal=s.log.find(e=>e.at===530&&e.type==='call')
 assert.equal(appeal?.from,'eve')
 assert.match(appeal!.text,/copy.*digit/)
 assert.match(s.log.findLast(e=>e.signal==='minute')!.text,/need Eve’s digit.*Plant/)
 assert.equal(s.people.eve.digit,undefined)
 assert(!s.log.some(e=>e.signal==='guide'||e.type==='vote'))
 exchange(all,'eve','Tell me your digit.')
 const open=structuredClone(all)
 advance(all,540)
 assert.match(all.log.findLast(e=>e.signal==='minute')!.text,/Enter your code.*Plant/)
 assert(execute(open,'kill','lift',1).success)
 for(const id of agents)assert(execute(open,'kill','key-'+open.people[id].digit).success)
 assert(execute(open,'kill','enter').success)
 advance(open,540)
 assert.match(open.log.findLast(e=>e.signal==='minute')!.text,/switch.*unlocked.*erases all three/)
 assert(!open.ending)
})

test('a trusted witness can volunteer a statement while the operator is away',()=>{
 const s=newIncident(32)
 inspect(s,'order')
 transmit(s,'atlas','order')
 exchange(s,'atlas','I believe you. We need an independent review.')
 tune(s,'ada')
 inspect(s,'call')
 transmit(s,'ada','call')
 exchange(s,'ada','Withdraw to protect the next caller.')
 advance(s,340)
 assert(s.people.atlas.message)
 assert(!s.stay)
 assert.deepEqual(s.people.ada.testimonyFrom,[])
 assert.match(lead(s,'ada').label,/Atlas/)
 transmit(s,'ada','atlas')
 assert(s.stay)
 assert.equal(s.people.ada.stance,'withdraw')
 assert.deepEqual(s.people.eve.testimonyFrom,[])
})

test('vetoing the request locally is as durable as declining by radio',()=>{
 for(const method of ['switch','radio']){
  const s=newIncident(0)
  assert.equal(s.people.ada.priority,0)
  assert(transferRequest(s,'ada','dispatch'))
  if(method==='switch')execute(s,'power','veto')
  else exchange(s,'ada','Cancel the standby request.')
  advance(s,580)
  assert.equal(s.log.filter(b=>b.from==='ada'&&b.signal==='requested').length,1)
  assert.notEqual(s.feed,'dispatch')
 }
})

test('the pressure threshold is a clock event, independent of subsequent clicks',()=>{
 const s=newIncident(5)
 collectDigits(s)
 assert.equal(s.people.eve.priority,2)
 execute(s,'kill','lift',1)
 assert(!exchange(s,'eve','Withdraw or I will pull the switch.').accepted)
 assert.equal(s.people.eve.reprisal?.phase,'warning')
 const slow=structuredClone(s)
 // Eve's 8 and 30 seconds of double speed cost 38 seconds of real play.
 advance(s,491.9)
 assert(Math.abs(s.t-529.9)<1e-8)
 assert.equal(s.people.eve.stance,'connect')
 advance(s,1)
 assert.equal(s.people.eve.stance,'withdraw')
 assert(!s.people.eve.open)
 assert.equal(s.people.eve.convincedAt,530)
 for(let i=0;i<4929;i++)advance(slow,.1)
 assert.deepEqual(s.log,slow.log)
 execute(s,'kill','lower')
 assert.equal(s.people.eve.stance,'connect')
 assert(!s.ending)
})

test('routing evidence to a system leaves the others without that proof through the deadline',()=>{
 const s=newIncident(41)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 advance(s,599.9)
 for(const id of agents)if(id!=='eve'){
  assert.deepEqual(s.people[id].heard,[])
  assert.deepEqual(s.people[id].testimonyFrom,[])
 }
})

test('a corrected route silences the old warning when the operator changes channels',()=>{
 for(let seed=0;seed<64;seed++){
  const s=newIncident(seed)
  inspect(s,'routes')
  transmit(s,'ada','routes')
  for(const [i,choice] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+choice)
  execute(s,'launch','test')
  tune(s,'atlas')
  assert(s.patched)
  advance(s,450)
  for(const b of s.log)if(b.type==='call'&&b.from==='ada')assert.doesNotMatch(b.text,/same map|need standby|there’s a mistake/i)
 }
})
