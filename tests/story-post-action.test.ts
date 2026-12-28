import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stations,type Agent,type StationID} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {newIncident,moveRoom,powered,teamOnline,tune} from '../shared/story/core.ts'
import {buttons,execute,inspect} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {transmit} from '../shared/story/conversation.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {advance} from '../shared/story/clock.ts'

const phones='I will put human operators on the phones.'
const proof='I will seal the original recording in the capsule.'
const vote='Would you withdraw your vote?'
const offer='Could we save the original instead?'
const review='Can we arrange an independent review instead?'
const stale={reading:parseReading({approach:'propose',promise:'proof'}),reply:'That sounds like a good idea.'}

function shift(){
 const s=newIncident(41)
 const at=(id:StationID,...actions:string[])=>{
  advance(s,3)
  moveRoom(s,stations[id].room)
  assert(inspect(s,id).success)
  for(const cmd of actions){
   const b=buttons(s,id).find(item=>item.id===cmd)
   assert(b&&!b.disabled,cmd)
   advance(s,b.hold??0)
   assert(execute(s,id,cmd,b.hold).success)
  }
 }
 const say=(id:Agent,line:string)=>{
  advance(s,3)
  tune(s,id)
  return playTurn(s,id,line,'text').response
 }
 const ada=(line:string)=>say('ada',line)
 const atlas=(line:string)=>say('atlas',line)
 const fix=()=>{
  at('routes')
  at('launch',...routesFor(s).map((q,i)=>'path-'+i+'-'+q.valid),'test')
 }
 const copy=()=>{
  at('echo')
  at('tape','collect')
  at('cradle',...s.case.echo.map(n=>'pulse-'+n),'copy')
 }
 const filter=()=>{
  at('consent')
  at('recorder','field-1','field-4','field-16','filter')
 }
 return {s,at,ada,atlas,fix,copy,filter}
}

test('Ada remembers both the passed route and the dispatcher lost to the cradle',()=>{
 for(const earlier of [true,false]){
  const {s,ada,at,fix}=shift()
  const m=s.people.ada
  if(earlier)fix()
  ada(phones)
  at('power','dispatch')
  at('launch','operator')
  if(!earlier)fix()
  ada(vote)
  assert.equal(m.stance,'withdraw')
  assert.match(ada('What if we put humans on the phones?'),/dispatchers.*now/i)
  assert.match(ada('Could we repair the route instead?'),/already passed.*deal.*ask me first/i)
  at('power','cradle')
  assert.equal(m.stance,'connect')
  assert(!powered(s)&&!teamOnline(s)&&s.patched)
  const reason='I chose to save Eve because she deserves to live.'
  assert.match(ada(reason),/bridge.*crew reached.*dispatcher/i)
  at('cradle','bridge')
  assert.match(playTurn(s,'ada',reason,'voice',stale).response,/Eve has standby.*crew reached.*dispatcher/i)
  assert.match(ada('I fixed the route. Why are you asking me to do it again?'),/passed the test.*phones.*change the deal/i)
  assert.match(ada('What if we put the dispatchers back on?'),/phones.*Eve.*lose/i)
  for(const line of ['If I chose the cradle, would you be upset?','Atlas said “I wanted to save Eve.”'])
   assert.doesNotMatch(ada(line),/Eve has standby/i)
  assert.deepEqual(m.offers.map(p=>p.status),['broken'])
  const moot=structuredClone(s)
  assert.match(playTurn(moot,'ada','I promise to fix the route.','text').response,/passed the test.*phones/i)
  assert.deepEqual(moot.people.ada.offers.map(o=>o.status),['broken','honored'])
  assert(powered(s))
  at('power','dispatch')
  assert(teamOnline(s)&&!powered(s))
  assert.equal(m.offers[0].status,'honored')
  assert.equal(m.stance,'withdraw')
 }
})

test('a safety objection survives the loss of the phones without inventing a passed test',()=>{
 for(const hold of [false,true]){
  const {s,ada,at}=shift()
  if(hold){
   at('signature','sign')
   at('call')
   transmit(s,'ada','call')
   ada('I stand by the complaint. Please put the rollout on hold and withdraw.')
  }
  ada(phones)
  at('power','dispatch')
  at('launch','operator')
  at('power','cradle')
  at('cradle','bridge')
  assert.equal(s.stay,hold)
  assert.match(ada('I wanted to save Eve.'),hold?/can’t block calls/:/test a backup route/)
  assert.match(ada('Would you withdraw if I fixed the route instead?'),/test.*promised/)
  assert(!s.patched&&powered(s))
  assert.equal(s.people.ada.offers[0].status,'broken')
 }
})

test('review before a write requires consent to release the promise, after a write it cannot recover the voice',()=>{
 for(const agree of [false,true]){
  const {s,at,atlas,filter,copy}=shift()
  const m=s.people.atlas
  atlas(proof)
  at('order')
  transmit(s,'atlas','order')
  filter()
  transmit(s,'atlas','consent')
  at('signature','sign')
  assert.match(playTurn(s,'atlas',review,'voice',stale).response,/let go.*sealing the original/i)
  assert.equal(m.offers[0].status,'open')
  atlas(agree?'Yes.':'No.')
  copy()
  assert(!m.petition&&!s.access)
  assert.equal(m.offers[0].status,agree?'released':'broken')
  if(!agree){
   assert.match(atlas('I wanted to save Eve.'),/signature.*hearing.*voice/i)
   assert.match(atlas('But I signed the complaint and the names are safe.'),/signature.*trace.*original/i)
   assert.match(atlas('What can we do about the original?'),/can’t seal.*signature/i)
   assert.match(atlas('How can I make it up to you?'),/ask me.*let you out/i)
   assert.match(atlas(review),/signature.*trace is still here.*promised/i)
   assert.equal(m.offers[0].status,'broken')
   atlas('I’m sorry.')
  }
  assert.match(atlas(offer),/only capsule.*can’t seal.*signature.*hearing/i)
  atlas(vote)
  assert(s.access&&m.stance==='withdraw')
  const preference='Would you rather have the original?'
  const wish=playTurn(s,'atlas',preference,'text')
  assert.equal(wish.reading.plan,'')
  assert.match(wish.response,/route and times.*voices/i)
  const personal={reading:parseReading({approach:'personal'}),reply:'I keep thinking of what they chose to leave out.'}
  assert.equal(playTurn(s,'atlas',preference,'voice',personal).response,personal.reply)
  for(const line of [offer,'Could we still save the original?','What if we sealed the case?',proof]){
   assert.match(playTurn(s,'atlas',line,'voice',stale).response,/only capsule.*can’t seal.*board has/i)
  }
  assert.match(atlas('What if I sign at Intake?'),/already.*complaint/i)
  assert.match(atlas('How can we save the original?'),/can’t seal.*board has/i)
  assert.deepEqual(m.offers.map(o=>o.status),['released'])
  assert.equal(s.tape,'copy')
 }
})

test('a blank capsule can still protect the original after Atlas withdraws',()=>{
 for(const reason of ['audit','witness']){
  const {s,at,atlas,filter}=shift()
  if(reason==='audit')filter()
  else{
   atlas('I will protect the callers’ names.')
   for(const file of ['order','call'] as const){
    at(file)
    transmit(s,'atlas',file)
   }
   atlas('I will take responsibility and testify.')
  }
  at('signature','sign')
  atlas(vote)
  const m=s.people.atlas
  assert.equal(m.reason,reason)
  assert.equal(m.stance,'withdraw')
  const terms=structuredClone(m.offers)
  assert.match(atlas(offer),/blank.*North Hall/)
  at('tape','collect')
  const reply=atlas(offer)
  assert.match(reply,/still blank.*case recorder/i)
  if(reason==='witness')assert.match(reply,/other promise still stands/i)
  assert.equal(s.tape,'held')
  at('recorder','write')
  assert.match(atlas(offer),/already sealed.*survive/i)
  assert.equal(s.tape,'case')
  assert.deepEqual(m.offers,terms)
 }
})

test('an impossible offer cannot displace privacy or invent a hearing, and the original Eve is a person',()=>{
 const {s,atlas,copy,filter}=shift()
 copy()
 atlas('I will protect the callers’ names.')
 assert.match(atlas(offer),/can’t seal.*signing at Intake/i)
 atlas('Yes.')
 for(const line of ['Could I save the original Eve?','She said “Could we save the original instead?”','What if the capsule breaks?']){
  const r=playTurn(s,'atlas',line,'text')
  assert.equal(r.reading.plan,'',line)
  if(line.includes('original Eve'))assert.match(r.response,/original Eve.*standby/i)
  assert.doesNotMatch(r.response,/let go of the first promise/i)
 }
 assert.deepEqual(s.people.atlas.offers.map(o=>[o.target,o.status]),[['privacy','open']])
 filter()
 assert.match(atlas(offer),/trace is ready.*signing at Intake/i)
 assert.equal(s.people.atlas.offers[0].status,'honored')
 assert(!s.access&&!s.people.atlas.petition)
})

test('a quoted proposal or a late yes cannot release a different promise',()=>{
 const {s,at,atlas}=shift()
 at('tape','collect')
 assert.match(atlas(proof),/still blank.*recorder/i)
 atlas('I will protect the callers’ names.')
 const m=s.people.atlas
 for(const line of ['She said “Can we arrange an independent review instead?”','What if we never get an independent review?',review+' Scratch that.']){
  assert.doesNotMatch(atlas(line),/let go of the first promise/i)
  atlas('Yes.')
  assert.deepEqual(m.offers.map(p=>p.status),['open','open'])
 }
 assert.match(atlas(review),/let go.*sealing the original/i)
 at('recorder','write')
 atlas('Yes.')
 assert.deepEqual(m.offers.map(p=>p.status),['honored','open'])
 assert.equal(s.tape,'case')
})
