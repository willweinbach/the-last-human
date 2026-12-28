import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playTurn} from '../shared/radio/turn.ts'
import {clarification} from '../shared/story/clarification.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {initialLine,transmit} from '../shared/story/conversation.ts'
import {moveRoom,newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {parseReading} from '../shared/story/interpret.ts'
import type {Agent} from '../shared/site.ts'

const stale={reading:parseReading({approach:'withdraw',askVote:true,assist:'redact',promise:'privacy',evidence:['consent']}),reply:'I have your permission.'}
function seal(seed:number){
 const s=newIncident(seed)
 assert(execute(s,'tape','collect').success)
 assert(execute(s,'recorder','write',2).success)
 tune(s,'atlas')
 assert(!playTurn(s,'atlas','Withdraw, please.','text').accepted)
 return s
}

test('the consent request follows the operator to the vault and into the private radio',()=>{
 for(const via of ['text','voice'] as const){
  const s=seal(2),m=s.people.atlas
  function ask(line:string,expect:RegExp){
   const before=structuredClone(s)
   const r=playTurn(s,'atlas',line,via,via==='voice'?stale:undefined)
   assert.equal(r.reading.approach,'status')
   assert.match(r.response,expect)
   assert.deepEqual(r.effects,[])
   const previous=before.people.atlas
   previous.turns++
   previous.lastHeard=line
   previous.lastSaid=previous.lastReaction=r.response
   previous.history.push({at:s.t,speaker:'you',via,body:line},{at:s.t,speaker:'atlas',via,body:r.response})
   assert.deepEqual(s,before)
  }
  ask('Why do you need that?',/permission to hear/i)
  ask('Where is it?',/Archive Vault.*open binder/i)
  moveRoom(s,'archive')
  ask('How do I send it?',/You’re in.*inspect.*send me the consent form from Files/i)
  inspect(s,'consent')
  ask('I already did that.',/hasn’t reached me.*Files.*this channel.*consent form/i)
  assert(m.petition&&m.stance==='connect'&&!m.heard.length)
  assert(transmit(s,'atlas','consent')?.accepted)
  assert.deepEqual(m.heard,['consent'])
  assert.equal(clarification(s,m,'Where is it?'),undefined)
 }
})

test('the alternative retains its own location without choosing it for the player',()=>{
 const s=seal(1)
 const ask=(line:string)=>playTurn(s,'atlas',line,'text').response
 assert.match(ask('Where can I find that?'),/printer/)
 assert.match(ask('What about the other one?'),/sign at Intake.*name.*hearing/i)
 assert.match(ask('Where’s that?'),/Intake.*signature pad/i)
 assert.deepEqual(s.inventory,[])
 assert(!s.people.atlas.guide&&s.people.atlas.stance==='connect')
 const guided=structuredClone(s)
 const guide=playTurn(guided,'atlas','Can you show me?','voice',stale)
 assert.match(guide.response,/lit the way.*signature pad/i)
 assert.equal(guided.people.atlas.guide,'signature')
 assert(!guided.release&&!guided.inventory.length)
 assert.match(ask('Show me the way to the printer in the Shift Office.'),/order.*printer/i)
 assert.equal(s.people.atlas.guide,'order')
 assert(execute(s,'signature','sign',2).success)
 assert.equal(s.people.atlas.stance,'withdraw')
})

test('a first-contact objection can be clarified on its own channel, never through a quote or unrelated reply',()=>{
 const s=newIncident(5)
 execute(s,'power','cradle',2)
 execute(s,'cradle','bridge')
 const id='eve',m=s.people[id]
 const ask=(line:string)=>playTurn(s,id,line,'text').response
 assert.equal(clarification(s,m,'Why?'),undefined)
 tune(s,id)
 radioBeat(s,id,initialLine(s,id),undefined,'contact')
 assert.equal(clarification(s,s.people.ada,'Where is it?'),undefined)
 for(const line of ['Ada, where is it?', '“Where is it?”', 'How do I send it? Wait.', 'Why? Can I have your signed statement?', 'Where is the switch?'])
  assert.equal(clarification(s,m,line),undefined,line)
 assert.match(ask('Eve, why?'),/June calling for help/)
 assert.match(ask('Is there another way?'),/earlier build.*other Eve/)
 assert.match(ask('How do I get there?'),/Compute Hall.*note taped/i)
 radioBeat(s,id,'Are you still there?')
 assert.equal(clarification(s,m,'Where is it?'),undefined)
 assert(!m.petition&&m.stance==='connect')
})

test('Ada distinguishes the next ambulance route from June’s call and sends nothing on a claim of completion',()=>{
 const s=newIncident(0)
 inspect(s,'routes')
 for(const [i,key] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+key)
 assert(execute(s,'launch','test').success)
 const id:Agent='ada'
 tune(s,id)
 const ask=(line:string)=>playTurn(s,id,line,'text').response
 assert.match(ask('Withdraw.'),/June’s call/)
 assert.match(ask('How can I help you?'),/two reels.*Call 041/i)
 assert.match(ask('What else can I do?'),/route log.*next ambulance/)
 assert.match(ask('I already did that.'),/hasn’t reached me.*Files.*route log/)
 assert.match(ask('Show me the way.'),/radio.*route log/)
 assert(!s.people.ada.guide)
 assert.deepEqual(s.people.ada.heard,[])
 assert(transmit(s,id,'routes')?.accepted)
})

test('where after a spoken objective gives a landmark without turning on the guide',()=>{
 for(const [seed,id,expected] of [
  [0,'ada',/Plant.*round dial/i],[1,'ada',/Operations.*street map/i],[2,'ada',/Shift Office.*two reels/i],
  [0,'atlas',/North Hall.*capsule.*opposite/i],[1,'atlas',/Intake.*signature pad/i],[2,'atlas',/Archive Vault.*open binder/i],
  [0,'eve',/North Hall.*capsule.*opposite/i],[4,'eve',/Plant.*round dial/i],[5,'eve',/Plant.*round dial/i]
 ] as const){
  const s=newIncident(seed),m=s.people[id]
  tune(s,id)
  radioBeat(s,id,initialLine(s,id),undefined,'contact')
  playTurn(s,id,'What do you need from me?','text')
  const r=playTurn(s,id,'Where is it?','voice',stale)
  assert.match(r.response,expected)
  assert.deepEqual(r.effects,[])
  assert(!m.petition&&!m.guide&&!m.offers.length&&!s.inventory.length)
  radioBeat(s,id,'Are you there?')
  assert.equal(clarification(s,m,'Where?'),undefined)
 }
})

test('the operator can report the first step after asking for directions, but the instruments decide what happened',()=>{
 for(const [seed,id,task,expected] of [
  [0,'ada','power',/Operations has standby.*human team/],[1,'ada','routes',/found the route log.*route test/i],
  [2,'ada','call',/have Call 041.*send it to me/i],[0,'atlas','tape',/blank capsule.*seal the original/i],
  [1,'atlas','signature',/name is on the objection/i],[2,'atlas','consent',/found the consent form.*recorder/i],
  [0,'eve','tape',/blank capsule.*earlier build/i],[4,'eve','power',/cradle has power.*Compute/i]
 ] as const){
  const s=newIncident(seed),m=s.people[id]
  tune(s,id)
  playTurn(s,id,'What do you need from me?','text')
  const falseStart=structuredClone(s)
  const wrong=playTurn(falseStart,id,'I already did that.','voice',stale)
  assert.match(wrong.response,/still waiting/)
  assert.deepEqual(wrong.effects,[])
  playTurn(s,id,'Where is it?','text')
  inspect(s,task)
  if(task==='power')execute(s,task,id==='ada'?'dispatch':'cradle',2)
  if(task==='signature')execute(s,task,'sign',2)
  if(task==='tape')execute(s,task,'collect')
  const reply=playTurn(s,id,'I already did that.','voice',stale)
  assert.match(reply.response,expected)
  assert.deepEqual(reply.effects,[])
  assert(!m.heard.length&&!m.petition&&!m.offers.length&&!s.release)
 }
})
