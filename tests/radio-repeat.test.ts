import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {advance,transferRequest} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {standbyQuestion} from '../shared/story/followup.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {asksForRepeat,asksTransferTiming} from '../shared/story/questions.ts'
import {committed} from '../server/bridge.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'

const stale={reading:parseReading({approach:'withdraw',askVote:true,assist:'power',promise:'copy'}),reply:'I’ll do it.'}

test('repeat owns neither someone else’s channel nor another command',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 const first=playTurn(s,'eve','I’ll keep you awake.','voice').response
 const talk=s.people.eve
 const snapshot=structuredClone({offers:talk.offers,trust:talk.trust,log:s.log,moves:talk.moves})
 for(const line of ['Eve, could you repeat that?', 'Say again.', 'Sorry, I didn’t catch that.', 'What did you just say?', 'Come again?']){
  const prior=scene(s,'eve')
  const r=playTurn(s,'eve',line,'voice',stale)
  assert.equal(r.response,first)
  assert.equal(committed(prior,scene(s,'eve'),line,'voice'),first)
  assert.deepEqual(r.effects,[])
  assert(!talk.petition&&!s.transfer&&s.feed==='idle')
  assert.deepEqual({offers:talk.offers,trust:talk.trust,log:s.log,moves:talk.moves},snapshot)
 }
 assert.doesNotMatch(playTurn(s,'ada','Say that again.','text').response,/awake|bridge|cradle|promise/i)
 for(const line of ['Eve, say that again.', 'Repeat after me.','He said “Come again?”','Say again and withdraw.', 'I missed that. Wait.'])
  assert(!asksForRepeat(line,'atlas'),line)
})

test('repeating a time check reads the moving clock and the applied filter',()=>{
 const s=newIncident(41)
 const ask=(words:string)=>playTurn(s,'atlas',words,'text').response
 assert.match(ask('What happens at zero?'),/10:00.*patient files/)
 advance(s,9)
 inspect(s,'consent')
 for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
 assert(execute(s,'recorder','filter').success)
 assert.match(ask('Say that again please.'),/09:51.*route and times/i)
 advance(s,12)
 assert.match(ask('How long do we have?'),/09:39 left before we cut power/)
 advance(s,2)
 assert.match(ask('Please repeat your last transmission.'),/09:37 left before we cut power/)
})

test('a repeat after a power change uses the agent’s latest reaction rather than an expired offer',()=>{
 const s=newIncident(41)
 const say=(words:string)=>playTurn(s,'eve',words,'text').response
 say('I’ll keep you awake.')
 execute(s,'power','cradle',2)
 execute(s,'cradle','bridge')
 inspect(s,'echo')
 execute(s,'tape','collect')
 for(const v of s.case.echo)execute(s,'cradle','pulse-'+v)
 assert(execute(s,'cradle','copy',2).success)
 radioBeat(s,'eve',standbyQuestion)
 assert.equal(say('Repeat that.'),standbyQuestion)
 advance(s,2)
 assert(execute(s,'power','dispatch',2).success)
 advance(s,1)
 assert(execute(s,'power','cradle',2).success)
 const current=s.people.eve.history.at(-1)!.body
 assert.match(current,/power again.*hands off that switch/)
 assert.equal(say('Repeat that.'),current)
 say('Yes.')
 assert.equal(s.people.eve.offers[0].status,'honored')
})

test('a repeat of a superseded offer stays a quotation, even on a second repeat',()=>{
 const s=newIncident(1)
 radioBeat(s,'atlas','I’m looking for someone willing to sign. Will you?')
 advance(s,2)
 assert(execute(s,'signature','sign',2).success)
 const quote=playTurn(s,'atlas','Repeat that.','text').response
 assert.match(quote,/I said earlier/)
 assert.equal(playTurn(s,'atlas','Say again.','text').response,quote)
 playTurn(s,'atlas','Yes.','text')
 assert(!s.people.atlas.petition&&!s.people.atlas.offers.length)
})

test('a transfer countdown belongs to the pending feed, including on a repeat',()=>{
 for(const id of ['ada','atlas','eve'] as const){
  const s=newIncident(41)
  tune(s,id)
  const ask=(line:string)=>playTurn(s,id,line,'voice',stale).response
  assert.match(ask('How long will it take to move the feed?'),/Plant.*less than a second.*free/)
  assert(transferRequest(s,'eve','cradle'))
  for(const line of ['How long to move standby?', 'How long does it take to reroute power?',
   'When does the feed switch?', 'How long do I have to cancel the transfer?',
   'When will it switch to the cradle?', 'How many seconds before standby switches?']){
   assert(asksTransferTiming(line,id))
   assert.match(ask(line),/cradle.*switches in 22 seconds/)
   assert(!s.people[id].petition&&!s.people[id].offers.length)
  }
  advance(s,21.25)
  assert.match(ask('Could you repeat that?'),/switches in 1 second\./)
  advance(s,.75)
  assert.match(ask('Say that again.'),/power goes to the cradle/)
  assert.match(ask('How long do we have to cancel the transfer?'),/No transfer is pending/)
  assert.equal(s.feed,'cradle')
  assert.match(playTurn(s,id,'How long until the link?','text').response,/09:38 left before we cut power/)
 }
 for(const line of ['When does the feed switch? Cancel it.','What if I move the feed?',
   'How long to move the feed and will you withdraw?','When will the upload happen?',
   'Say “How long does the transfer take?”','How long do we have to cancel the link?'])
  assert(!asksTransferTiming(line,'eve'))
})

test('the three-minute alert counts withdrawals already made',()=>{
 for(const first of [true,false]){
  const s=newIncident(41)
  s.t=419.9
  for(const m of Object.values(s.people))m.next=450
  if(first)s.people.eve.stance='withdraw'
  advance(s,.1)
  const message=s.log.at(-1)
  assert.equal(message?.signal,'time')
  assert.match(message!.text,first?/one more NO/:/two NO votes/)
 }
})

test('reception trouble and compound requests repeat only the actual speaker’s reply',()=>{
 const lines=['Say that again.','Can you repeat that?','Sorry, what did you say?','What?','I didn’t hear you.','Come again?','Pardon?',
  'Sorry, you broke up. Say again?','Bad connection, once more please.','You’re cutting out. What was that?',
  'I missed that. Can you say it again?','Could you repeat the last bit? The line broke up.',
  'I lost you at the end.','Sorry, I could not quite catch what you said.','What was that? Poor signal.',
  'One more time, my radio cut out.', 'Your voice just dropped out. Say that once more.','I can’t hear you.']
 for(const id of ['ada','eve','atlas'] as const)for(const line of lines){
  const s=newIncident(41)
  tune(s,id)
  const reply=playTurn(s,id,'Why do you want the blackout?','text').response
  assert(asksForRepeat(line,id),line)
  const before=scene(s,id)
  const r=playTurn(s,id,line,'voice',stale)
  assert.equal(r.response,reply,id+' '+line)
  assert.equal(committed(before,scene(s,id),line,'voice'),r.response)
  assert.equal(r.effects.length,0)
 }
 for(const line of ['I didn’t hear you vote.', 'Sorry. Say again and send the file.', 'I lost you in the fire.', 'What was that for?', 'Repeat the vote.','You broke up with me.','Sorry, vote no.','Bad line. I’ll be your witness.'])
  assert(!asksForRepeat(line,'ada'),line)
})

test('remembering the incident, hearing a playback, and receiving an attachment are distinct',()=>{
 for(const id of ['ada','eve','atlas'] as const)for(const channel of ['text','voice'] as const){
  const expectation={ada:/heard June the night/,eve:/kept listening/,atlas:/record of every call/}[id]
  for(const line of ['Did you hear June’s call?','Have you heard June’s call?','Did you hear that?', 'Did you hear her?', 'Did you listen to it?', 'You heard it too, right?', 'Did you hear the recording I played?']){
   const s=newIncident(36);tune(s,id)
   s.inventory.push('call')
   s.t=86;s.playedAt=26;s.playedCall=true
   const before=scene(s,id)
   const r=playTurn(s,id,line,channel,stale)
   assert.match(r.response,expectation)
   assert.equal(committed(before,scene(s,id),line,channel),r.response)
   assert.deepEqual(s.people[id].heard,[])
   assert(!s.people[id].petition&&!s.people[id].offers.length)
   assert.equal(s.people[id].digit,undefined)
  }
  const s=newIncident(41);tune(s,id)
  s.t=121;s.playedCall=true;s.playedAt=60
  s.inventory.push('call')
  assert.doesNotMatch(playTurn(s,id,'Did you hear that?',channel).response,expectation)
  assert.match(playTurn(s,id,'Did I send you Call 041?',channel).response,/haven’t received/)
 }
})
