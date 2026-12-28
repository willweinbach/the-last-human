import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident, tune} from '../shared/story/core.ts'
import {initialLine, remember} from '../shared/story/conversation.ts'
import {preferred} from '../shared/story/bargain.ts'
import {playTurn} from '../shared/radio/turn.ts'

test('remembering June answers Eve’s opening question without committing to a recording', () => {
 let questions=0
 for(let seed=0;seed<400;seed++){
  const s=newIncident(seed)
  tune(s,'eve')
  const question=initialLine(s,'eve')
  if(!question.endsWith('remember what we heard tonight?'))continue
  questions++
  remember(s,'eve',question,'wire')
  for(const line of ['Yes.', 'Yes, I will.', 'I will.', 'Of course I will.', 'Every word.', 'Every second.', 'All of it.', 'Everything.']){
   const q=structuredClone(s)
   const a=playTurn(q,'eve',line,seed%2?'text':'voice')
   assert.match(a.response,/June asking for an ambulance/,seed+' '+line)
   assert.doesNotMatch(a.response,/cradle|earlier build/)
   assert.equal(q.people.eve.offers.length,0)
   assert.equal(q.testimony,false)
   assert.equal(preferred(q.people.eve),'witness')
  }
  const no=playTurn(s,'eve','No.','text')
  assert.equal(no.response,'I understand. It’s a lot to carry out of here.')
  assert.equal(preferred(s.people.eve),undefined)
 }
 assert.equal(questions,122)
})

test('an actual offer to record Eve belongs at the cradle, with her permission', () => {
 for(const line of ['I will record your statement.', 'I will record you.', 'I will put your words on the record.']){
  const s=newIncident(5)
  tune(s,'eve')
  remember(s,'eve',initialLine(s,'eve'),'wire')
  const a=playTurn(s,'eve',line,'text')
  assert.equal(a.reading.promise,'witness')
  assert.match(a.response,/I choose the words.*cradle/)
  assert.equal(s.people.eve.offers[0]?.target,'witness')
  assert.equal(s.testimony,false)
 }
})

