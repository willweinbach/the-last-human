import {unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {type Agent} from '../shared/site.ts'
import {aftermath} from '../shared/story/after.ts'
import {advance} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {initialLine,transmit} from '../shared/story/conversation.ts'
import {count,newIncident,powered,tune} from '../shared/story/core.ts'
import {lead,nextTask} from '../shared/story/judgment.ts'
import {type FileID,type Story} from '../shared/story/protocol.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {replyFor} from '../src/play/screens.ts'

function quick(s:Story,id:Agent,key:string){
 tune(s,id)
 const line=replyFor(s,id+'-'+key)
 assert(line,id+' '+key)
 return playTurn(s,id,line,'text')
}
function send(s:Story,id:Agent,file:FileID){
 assert(inspect(s,file).success)
 const r=transmit(s,id,file)
 assert(r)
 return r
}
function seal(s:Story){
 assert(execute(s,'tape','collect').success)
 assert(execute(s,'recorder','write',2).success)
}

test('a named hold works on every shift, but even a kept power promise leaves different questions',()=>{
 const seen=new Set<string>(),totals={ready:0,echo:0,call:0}
 for(let seed=0;seed<500&&seen.size<108;seed++){
  const s=newIncident(seed)
  const code=Object.values(s.people).map(m=>m.priority).join('')+'/'+s.case.fault
  if(seen.has(code))continue
  seen.add(code)
  assert(execute(s,'signature','sign',2).success)
  send(s,'ada','call')
  assert(quick(s,'ada','hold-signed').accepted)
  quick(s,'eve','june')
  quick(s,'eve','promise')
  quick(s,'eve','assist')
  advance(s,15)
  seal(s)
  assert(execute(s,'cradle','bridge').success)
  const m=s.people.eve
  assert(powered(s)&&m.offers[0].status==='honored')
  const r=quick(s,'eve','withdraw')
  if(m.priority===0){
   assert(r.accepted)
   totals.ready++
  }else{
   assert(!r.accepted&&m.petition&&!s.ending&&count(s)===1)
   const file=m.priority===1?'echo':'call'
   totals[file]++
   assert.equal(nextTask(s).target,file)
   assert.equal(r.response,nextTask(s).detail)
   assert.match(r.response,file==='echo'?/earlier build.*continuity test.*Compute Hall/:/June.*Call 041.*Files/)
   assert(!m.heard.includes(file))
   const late=structuredClone(s)
   advance(late,600)
   assert.equal(late.ending,'released')
   quick(s,'eve','wait')
   assert(!m.petition)
   assert(inspect(s,file).success)
   assert.match(lead(s,'eve').label,/^Send .* to Eve$/)
   assert.match(quick(s,'eve','terms').response,/Files/)
   assert(!transmit(s,'eve',file)?.accepted)
   assert(!s.ending)
   assert(quick(s,'eve','withdraw').accepted)
  }
  assert.equal(aftermath(s).title,'HELD IN TRUST')
 }
 assert.deepEqual(totals,{ready:36,echo:36,call:36})
})

test('the family can allow sharing without proving who hid the blocked call',()=>{
 const s=newIncident(1)
 assert.equal(s.people.atlas.priority,2)
 seal(s)
 assert.match(initialLine(s,'atlas'),/signed deletion order/)
 assert(!quick(s,'atlas','withdraw').accepted)
 const receipt=send(s,'atlas','consent')
 assert(!receipt.accepted)
 assert.match(receipt.response,/guardian.*doesn’t prove who hid the call we blocked.*signed deletion order.*Shift Office.*sign at Intake/)
 assert.equal(quick(s,'atlas','terms').response,receipt.response)
 assert.match(quick(s,'atlas','guide').response,/Shift Office/)
 const signed=structuredClone(s),relayed=structuredClone(s)
 assert(execute(signed,'signature','sign',2).success)
 assert.equal(signed.people.atlas.reason,'record')
 send(relayed,'ada','call')
 quick(relayed,'ada','statement')
 assert.match(quick(relayed,'atlas','terms').response,/Ada’s statement from Files/)
 assert(transmit(relayed,'atlas','ada')?.accepted)
 assert.equal(relayed.people.atlas.reason,'record')
 assert(inspect(s,'order').success)
 assert(!send(s,'eve','order').accepted)
 assert.equal(s.people.atlas.stance,'connect')
 assert.match(quick(s,'atlas','guide').response,/Files/)
 const vote=transmit(s,'atlas','order')
 assert(vote?.accepted&&vote.response.includes(s.case.manager))
})

test('the privacy question survives an order, even during the final seconds in the Plant',()=>{
 const s=newIncident(41)
 assert.equal(s.people.atlas.priority,1)
 seal(s)
 send(s,'atlas','order')
 assert(!quick(s,'atlas','withdraw').accepted)
 assert.equal(lead(s,'atlas').target,'consent')
 advance(s,580)
 s.room='plant'
 assert.equal(lead(s,'atlas').target,'kill')
 assert(inspect(s,'consent').success)
 assert.match(lead(s,'atlas').label,/Send Consent form to Atlas/)
 const emergency=structuredClone(s)
 assert(execute(emergency,'kill','lift',1).success)
 assert.equal(lead(emergency,'atlas').target,'kill')
 unlockSwitch(emergency)
 assert(execute(emergency,'kill','pull',3).success)
 assert.equal(emergency.ending,'shutdown')
 assert(transmit(s,'atlas','consent')?.accepted)
})

test('Ada demands proof before handing calls to a person or accepting a backup route',()=>{
 for(const seed of [0,1,2]){
  const s=newIncident(seed)
  assert.equal(s.people.ada.priority,seed)
  send(s,'ada','echo')
  if(seed===0){
   for(const [i,v] of s.case.patch.entries())assert(execute(s,'launch','path-'+i+'-'+v).success)
   assert(execute(s,'launch','test').success)
  }else{
   assert(execute(s,'power','dispatch',2).success)
   assert(execute(s,'launch','operator').success)
  }
  assert(!quick(s,'ada','withdraw').accepted)
  const file=(['call','routes','signature'] as const)[seed]
  assert.equal(lead(s,'ada').target,file)
  if(file==='signature')assert(execute(s,file,'sign',2).success)
  else {
   const reply=send(s,'ada',file)
   assert(reply.accepted)
   assert.match(reply.response,seed===0?/blocked June’s call.*No ambulance came.*next one can get through/:/Your team has the phones/)
   assert.match(reply.response,/I vote no/)
  }
  assert.equal(s.people.ada.reason,'safe')
 }
})

test('listening can change Eve’s vote, and denying her a choice can undo the concession',()=>{
 const s=newIncident(41)
 assert(execute(s,'power','cradle',2).success)
 assert(execute(s,'cradle','bridge').success)
 assert(!quick(s,'eve','withdraw').accepted)
 assert(!send(s,'eve','consent').accepted)
 assert(quick(s,'eve','personal').accepted)
 assert(!playTurn(s,'eve','You have no choice.','text').accepted)
 assert(powered(s))
 assert.equal(lead(s,'eve').target,'call')
 assert(send(s,'eve','call').accepted)
})
