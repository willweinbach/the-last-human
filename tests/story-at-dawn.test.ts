import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playTurn} from '../shared/radio/turn.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {aftermath} from '../shared/story/after.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {shiftRecord} from '../src/play/comparison.ts'
import {agents} from '../shared/site.ts'

test('a personal commitment leads to the real power decision, without moving the feed or authorizing action',()=>{
 for(const via of ['text','voice'] as const)for(const word of [
   'Vote no and I’ll defend you at dawn.', 'I’m not gonna forget you.',
   'I’ll ask Kestrel not to wipe you.', 'Tomorrow I will speak up for you.'
 ]){
  const s=newIncident(12);tune(s,'eve')
  const reply=(line:string)=>playTurn(s,'eve',line,via).response
  reply(word)
  assert(s.people.eve.dawn,word)
  assert(s.people.eve.debate?.alternative)
  const first=reply('How do I do that?'),next=reply('What do you need from me?')
  assert.match(first,/Plant.*standby power.*bridge.*Compute Hall/)
  assert.match(next,/standby power.*Plant.*bridge.*Compute Hall.*Dispatch/)
  assert(!s.people.eve.hinted)
  assert.notEqual(first,next)
  assert.match(reply('Can you mark that on my map?'),/pin.*backup power.*Plant/i)
  assert.equal(s.people.eve.mark,'power')
  assert.equal(s.feed,'idle')
  assert(!s.testimony&&!s.transfer&&!s.bridged)
  assert(execute(s,'power','dispatch',2).success)
  assert(execute(s,'launch','operator',2).success)
  assert.match(reply('How do I keep my word?'),/night team will lose/)
  assert(execute(s,'power','cradle',2).success)
  assert.match(reply('What do you need from me?'),/bridge.*Compute Hall/)
  assert(execute(s,'cradle','bridge',2).success)
  assert.match(reply('How do I do that?'),/already have|already voted/)
 }
})

test('the report distinguishes being there for Eve, speaking for her, taking a copy, and leaving',()=>{
 const stories=new Set<string>()
 for(const [path,check] of [['bridge',/kept Eve awake/],['signed',/signed report/],['copy',/copy in your pocket/],['left',/weren’t/]] as const){
  const s=newIncident(41)
  const promise='I’ll stand guard at your door when they come.'
  playTurn(s,'eve',promise,'text')
  assert.equal(s.people.eve.dawn,'defence')
  if(path==='bridge'){
   assert(execute(s,'power','cradle',2).success)
   assert(execute(s,'cradle','bridge',2).success)
  }else if(path==='signed'){
   inspect(s,'signature')
   assert(execute(s,'signature','sign',2).success)
  }else if(path==='copy'){
   assert(execute(s,'tape','collect',3).success)
   for(const k of s.case.echo)assert(execute(s,'cradle','pulse-'+k,2).success)
   assert(execute(s,'cradle','copy',3).success)
  }
  for(const id of ['ada','atlas'] as const){
   for(const line of [argumentExamples[id].harm,argumentExamples[id].alternative,'Please vote no.'])
    playTurn(s,id,line,'text')
  }
  assert.equal(s.ending,'isolated')
  const a=aftermath(s),outcome=a.facts.find(f=>f.name==='Your word to Eve')
  assert(outcome)
  assert.match(outcome.story,check)
  assert(a.bonds.includes(outcome.story))
  assert(!JSON.stringify(shiftRecord(s,a)).includes(promise))
  stories.add(outcome.story)
 }
 assert.equal(stories.size,4)
})

test('warnings posed as questions have to name a consequence, private doubts alone are not offers',()=>{
 for(const [id,line] of [['ada','What if another child calls and nobody answers?'],
  ['ada','Who gave you the right to decide who lives?'],
  ['eve','Do you want your last memory to be people dying?'],
  ['atlas','What if your boss just blames the blackout on you?']] as const){
  const s=newIncident(23)
  playTurn(s,id,line,'text')
  assert(s.people[id].debate?.harm,line)
  assert.equal(s.people[id].offers.length,0)
 }
 for(const id of agents)for(const q of ['What if I leave the building?', 'Can I choose who to call first?',
  'What happens to the copy when we go?', 'I’ll tell them you’re dangerous.',
  'I would protect you if I could.', 'I won’t tell them not to erase you.', 'I’ll be gone by dawn.']){
  const s=newIncident(23)
  playTurn(s,id,q,'text')
  assert(!s.people[id].dawn&&!s.people[id].debate,id+' '+q)
 }
})

