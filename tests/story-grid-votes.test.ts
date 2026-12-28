import assert from 'node:assert/strict'
import {test} from 'node:test'
import {playTurn} from '../shared/radio/turn.ts'
import {agents} from '../shared/site.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {count,newIncident} from '../shared/story/core.ts'
import {parseReading,voteIntent} from '../shared/story/interpret.ts'

function beforeLastVote(){
 const s=newIncident(41)
 execute(s,'tape','collect')
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 assert(execute(s,'recorder','write',3).success)
 assert(exchange(s,'atlas','Vote no.').accepted)
 inspect(s,'routes')
 transmit(s,'ada','routes')
 for(const [i,choice] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+choice)
 assert(execute(s,'launch','test').success)
 assert.equal(count(s),1)
 return s
}

const staleVote={reading:parseReading({approach:'withdraw',topic:'vote',askVote:true}),reply:''}
const staleQuestion={reading:parseReading({approach:'ask',topic:'vote'}),reply:''}

test('a direct no vote on cutting power can stop the blackout in text and over radio',()=>{
 const base=beforeLastVote()
 for(const line of [
  'Vote no on the blackout.', 'Vote no to shutting down the grid.', 'Please vote no on the power cut.',
  'Will you vote no to cutting the power?', 'Can you vote against shutting off the power?',
  'Vote no to keep the lights on.', 'Vote no to save the grid.', 'Vote no to stop the blackout.',
  'Vote against the blackout.', 'Will you vote against the blackout?', 'Vote no on shutting down the whole power grid now.'
 ]){
  for(const id of agents)assert.equal(voteIntent(id,line),'withdraw',line)
  for(const via of ['text','voice'] as const){
   const s=structuredClone(base)
   const result=playTurn(s,'ada',line,via,via==='voice'?staleQuestion:undefined)
   assert(result.reading.askVote&&result.accepted,line)
   assert.equal(s.ending,'isolated',line)
  }
 }
})

test('asking about the result, quoting a request or voting on another subject cannot cast the last vote',()=>{
 const base=beforeLastVote()
 for(const line of [
  'What if you vote no on the blackout?', 'What happens if you vote no to cutting the power?',
  'Would voting no save the grid?', 'What happens if you voted no?', 'If you vote no, will Eve die?',
  'Can you vote no and survive?', 'Will you vote no on the blackout and still be safe?',
  'Can you vote no without dying?', 'Can you vote no or will that kill you?',
  'Can we vote no on the blackout?', 'Will you vote no on the blackout if I help you?',
  'Did I ask you to vote no on the blackout?', 'Eve said “Vote no on the blackout.”',
  'Vote no on the blackout report.', 'Vote no on cutting the power to Eve.',
  'Vote no to shutting down the cradle.', 'Vote no on backup power.', 'Atlas, vote no on the blackout.'
 ])for(const via of ['text','voice'] as const){
  const s=structuredClone(base)
  const result=playTurn(s,'ada',line,via,via==='voice'?staleVote:undefined)
  assert(!result.reading.askVote&&!s.people.ada.petition&&!s.ending,line)
  assert.equal(count(s),1,line)
  assert.equal(s.feed,base.feed,line)
 }
})

test('timing and spoken corrections apply to a vote on the grid',()=>{
 for(const line of [
  'Wait for my signal before you vote no.', 'Vote no on the blackout only on my signal.',
  'Vote no to shutting down the grid. Actually, wait.', 'Vote no on the power cut, but not yet.',
  'Do not vote no on the blackout.', 'Hold off on voting no to cutting power.'
 ]){
  const s=newIncident(41)
  exchange(s,'ada','Vote no on the blackout.')
  assert(s.people.ada.petition)
  const result=playTurn(s,'ada',line,'voice',staleVote)
  assert(!result.reading.askVote&&!s.people.ada.petition,line)
  assert.match(result.response,/again/,line)
  exchange(s,'ada','Please vote no to cutting power.')
  assert(s.people.ada.petition,line)
 }
})
