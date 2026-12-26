import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {exchange,initialLine,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {aftermath} from '../shared/story/after.ts'
import type {Agent} from '../shared/site.ts'
import type {Story} from '../shared/story/protocol.ts'

// A familiar answer may clarify a wish, never permission for a device,
// an uplink vote, a formal contract or a document transfer.
const stale=parseReading({approach:'withdraw',askVote:true,assist:'redact',promise:'copy',evidence:['order'],claim:'sworn'})
function answer(s:Story,id:Agent,line:string,expected:RegExp){
 const m=s.people[id]
 const before=[m.stance,m.petition,m.trust,m.falsehoods,m.heard.length,m.offers.length,s.feed,s.release,s.tape,s.testimony]
 const reply=exchange(s,id,line,'text',stale)
 assert.match(reply.response,expected,line+' → '+reply.response)
 assert.equal(reply.reading.approach,'status')
 assert.deepEqual(reply.effects,[])
 assert.deepEqual([m.stance,m.petition,m.trust,m.falsehoods,m.heard.length,m.offers.length,s.feed,s.release,s.tape,s.testimony],before)
 return reply
}
test('opening questions give short replies a referent, then yield the next turn',()=>{
 for(const [id,priority,line,expect] of [
  ['eve',1,'Yes, go ahead.',/capsule/],['eve',2,'I will.',/choose the words/],
  ['atlas',0,'No. What does it prove?',/Nothing/],['atlas',1,'None of them.',/route and the time/]
 ] as const){
  const s=newIncident(41)
  s.people[id].priority=priority
  radioBeat(s,id,initialLine(s,id))
  answer(s,id,line,expect)
  if(priority===1&&id==='eve')assert.equal(answer(s,id,'A copy.',/blank capsule/).lead.target,'tape')
 }
})
test('Eve hears a choice, a correction and no selection on another channel',()=>{
 const s=newIncident(41)
 exchange(s,'eve','You matter to me.')
 assert.notEqual(exchange(s,'ada','A copy.').reading.approach,'status')
 assert.equal(answer(s,'eve','Keep you here.',/standby/).lead.target,'power')
 assert.equal(answer(s,'eve','No, a copy.',/blank capsule/).lead.target,'tape')
 assert.equal(answer(s,'eve','Actually, keep you here.',/standby/).lead.target,'power')
 exchange(s,'eve','What is your name?')
 assert.notEqual(exchange(s,'eve','A copy.').reading.approach,'status')
})
test('Eve remembers company at shutdown and accepts an explicit change of mind',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 execute(s,'kill','lift',1)
 answer(s,'eve','Of course.',/channel open/)
 assert.equal(promisedCompany(s.people.eve)?.body,'Of course.')
 const changed=structuredClone(s)
 exchange(changed,'eve','I have to leave.')
 assert(!promisedCompany(changed.people.eve))
 execute(s,'kill','pull',5)
 assert.match(aftermath(s).line,/kept her channel open/)
})
test('file requests, signature and route followups acknowledge exactly what was shared',()=>{
 for(const [id,line,expected] of [['atlas','Yes.',/Files/],['ada','Yes, but only after I read it again.',/until you send it/]] as const){
  const s=newIncident(41)
  inspect(s,'order')
  exchange(s,id,'Did you read the order?')
  answer(s,id,line,expected)
  assert.deepEqual(s.people[id].heard,[])
 }
 const s=newIncident(41)
 execute(s,'signature','sign',3)
 transmit(s,'atlas','signature')
 answer(s,'atlas','Yes, I am.',/who objected/)
 inspect(s,'routes')
 transmit(s,'ada','routes')
 assert.equal(answer(s,'ada','How do I fix it?',/crew, crossing and entrance/).lead.target,'launch')
})
test('Atlas keeps a refusal through timeout and honors an explicit reversal',()=>{
 for(const seed of [0,1,5,12,41]){
  const s=newIncident(seed)
  exchange(s,'atlas','How do I protect the privacy of the families?')
  inspect(s,'consent')
  transmit(s,'atlas','consent')
  for(const yes of ['Yes, please.','Yes, please do that.','Yes, keep only the route and the time.']){
   const yesCase=structuredClone(s)
   answer(yesCase,'atlas',yes,/Time and route/)
   advance(yesCase,600)
   assert(yesCase.release)
  }
  for(const no of ['No, wait.','Not yet.','Please do not redact the names.','Do not change the public file yet.']){
   const declined=structuredClone(s)
   if(no.startsWith('No'))answer(declined,'atlas',no,/leave the public file alone/)
   else assert.match(exchange(declined,'atlas',no,'text',parseReading({assist:'redact'})).response,/leave the public file alone/)
   const changed=structuredClone(declined)
   advance(declined,600)
   assert(!declined.release,no)
   exchange(changed,'atlas','Please redact the names.')
   assert(changed.release)
  }
 }
})

test('a counteroffer can release only its named promise, leaving a hypothetical alternative unbound',()=>{
 for(const [id,first,offer,second,alternate] of [
  ['ada','I will fix the unsafe route.','Could we have people on the phones instead?','I will put human operators on the phones.','What if I sign the complaint instead?'],
  ['atlas','I will protect the families’ privacy.','How about a sealed original instead?','I will seal the original in the capsule.','Could I testify instead?'],
  ['eve','I will keep you awake.','What if I make a copy instead?','I will save a copy of you in the capsule.','Could I record your statement instead?']
 ] as const)for(const n of [1,2]){
  const base=newIncident(41)
  exchange(base,id,first)
  if(n===2)exchange(base,id,second)
  const proposal=exchange(base,id,n===1?offer:alternate)
  assert.match(proposal.response,/first promise, about/)
  assert.equal(base.people[id].offers.length,n)
  for(const line of ['Yes.','Yes, please.','No.','Not yet.','Can we renegotiate our deal?'])for(const reading of [undefined,stale]){
   const s=structuredClone(base)
   const reply=exchange(s,id,line,'text',reading)
   const agree=/^(Yes|Can)/.test(line)
   const expected=base.people[id].offers.map((o,i)=>[o.target,i===0&&agree?'released':'open'])
   assert.deepEqual(s.people[id].offers.map(o=>[o.target,o.status]),expected,id+' '+line)
   assert.equal(reply.effects.length,agree?1:0)
   assert.match(reply.response,agree?/let that promise go/:/still counting/)
   assert(!s.people[id].petition&&!s.release&&!s.testimony&&s.feed==='idle')
  }
 }
})
test('a fulfilled promise cannot shift a pending release onto the next open promise',()=>{
 const s=newIncident(41)
 exchange(s,'eve','I will keep you awake.')
 exchange(s,'eve','I will save a copy of you in the capsule.')
 exchange(s,'eve','Could I record your statement instead?')
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 const reply=exchange(s,'eve','Yes.')
 assert.deepEqual(s.people.eve.offers.map(o=>o.status),['honored','open'])
 assert(!reply.effects.length)
 assert.match(reply.response,/no longer open/)
})
