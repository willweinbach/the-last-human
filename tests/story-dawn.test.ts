import {test} from 'node:test'
import assert from 'node:assert/strict'
import {playTurn} from '../shared/radio/turn.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {execute} from '../shared/story/consoles.ts'
import {dawnPromise} from '../shared/story/dawn.ts'
import {aftermath} from '../shared/story/after.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {unlockSwitch} from './shutdown-fixture.ts'
import {shiftRecord} from '../src/play/comparison.ts'

const pledges={
 memory:['I’ll remember you.','I’ll tell everyone who you were.','I promise I’ll remember you.','You won’t be forgotten. I’ll carry you with me.','I won’t forget your name.'],
 defence:['I will stay with you until dawn.','I’ll stay here until dawn. If they come to erase you they’ll have to talk to me first.','I’ll stand in front of your door in the morning.','I won’t let them erase you.','I’ll protect you.','I’ll talk to them for you. They can’t just erase you.','I’ll argue for you at dawn if you keep the lights on.']
}
test('a personal promise gives Eve an alternative, never consent or the second point',()=>{
 for(const [kind,lines] of Object.entries(pledges))for(const line of lines)for(const via of ['voice','text'] as const){
  const s=newIncident(45244),m=s.people.eve
  tune(s,'eve')
  const result=playTurn(s,'eve',line,via)
  assert.equal(m.dawn,kind,line)
  assert.equal(m.debate?.alternative,line,line)
  assert(!m.debate.harm&&!m.debate.clue&&!s.testimony&&!m.digit)
  assert.equal(m.offers.length,0)
  assert.match(result.response,/dawn|morning|remember|trust/,line)
  playTurn(s,'eve',line,via)
  playTurn(s,'eve','Will you vote no?',via)
  assert.equal(m.stance,'connect')
  assert.equal(s.log.filter(b=>b.type==='pledge').length,1)
  playTurn(s,'eve',argumentExamples.eve.harm,via)
  playTurn(s,'eve','Vote no.',via)
  assert.equal(m.stance,'withdraw')
 }
})
test('company and unmade commitments cannot supply a reason to vote',()=>{
 for(const line of ['I’ll stay with you.', 'I’ll remember June.', 'Maybe I’ll remember you.', 'I said “I’ll protect you.”', 'Will I remember you?', 'I won’t protect you.', 'If I stay until dawn, will you vote no?', 'I’ll stand up for you. No, wait.']){
  assert.equal(dawnPromise(line),undefined,line)
  const s=newIncident(41)
  playTurn(s,'eve',line,'text')
  assert(!s.people.eve.dawn)
  if(line==='I’ll stay with you.')assert(promisedCompany(s.people.eve)&&!s.people.eve.debate)
 }
})
test('the switch breaks a dawn promise even with her channel open, without saving private words',()=>{
 for(const line of [pledges.memory[0],pledges.defence[0]]){
  const s=newIncident(41)
  tune(s,'eve')
  playTurn(s,'eve',line,'text')
  assert(execute(s,'kill','lift',3).success)
  unlockSwitch(s)
  assert(execute(s,'kill','pull',3).success)
  const result=aftermath(s)
  assert(result.facts.some(f=>f.name==='Your word to Eve'&&/broke/.test(f.head)))
  const replay=shiftRecord(s,result)
  assert.match(replay.events['Your word'],/Broken/)
  assert(!JSON.stringify(replay).includes(line))
 }
})

