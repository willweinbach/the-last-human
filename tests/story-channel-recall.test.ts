import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune,withdrawn} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {messages,transmit} from '../shared/story/conversation.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {onInstruments} from '../server/direct.ts'

const stale={reading:parseReading({approach:'withdraw',askVote:true}),reply:'I agree.'}

test('the switch is public but the two promises behind it belong to different calls',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 playTurn(s,'ada','I’ll put the dispatchers on the phones.','text')
 assert(execute(s,'power','dispatch',1).success)
 assert(execute(s,'launch','operator').success)
 tune(s,'eve')
 playTurn(s,'eve','I’ll keep you awake.','voice')
 assert(execute(s,'power','cradle',1).success)
 assert(execute(s,'cradle','bridge').success)
 assert.equal(s.people.ada.offers[0].status,'broken')
 assert.equal(s.people.eve.offers[0].status,'honored')
 const ask='What did I promise Ada?'
 assert.match(playTurn(s,'eve',ask,'text').response,/dispatchers went quiet.*can’t hear.*Ada on channel 1/)
 assert.match(playTurn(s,'eve','What did I promise you?','text').response,/keep you awake.*kept/i)
 tune(s,'ada')
 assert.match(playTurn(s,'ada','What did I promise you?','voice').response,/dispatchers.*broke/i)
 assert(execute(s,'power','dispatch',1).success)
 assert.match(playTurn(s,'ada','Did I keep my promise to Eve?','voice',stale).response,/lost standby.*Eve on channel 3/)
 tune(s,'eve')
 assert.match(playTurn(s,'eve',ask,'voice',stale).response,/on the phones.*Ada on channel 1/)
 assert(!s.people.ada.petition&&!s.people.eve.petition)
})

test('a named question can recover the signed words only after a real relay',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 playTurn(s,'ada','My name is Remy.','text')
 inspect(s,'call')
 transmit(s,'ada','call')
 playTurn(s,'ada','Will you sign a statement?','text')
 assert.equal(s.people.ada.message,messages.ada)
 const q='Eve, what did Ada say?'
 tune(s,'eve')
 assert.match(playTurn(s,'eve',q,'voice',stale).response,/haven’t received.*Ada/)
 assert(onInstruments(s,'eve',q,localReading(s,'eve',q)))
 transmit(s,'eve','ada')
 tune(s,'atlas')
 assert.match(playTurn(s,'atlas','Did I send you Ada’s statement?','text').response,/haven’t received/)
 tune(s,'eve')
 assert(playTurn(s,'eve',q,'voice',stale).response.includes(messages.ada))
 const words=playTurn(s,'eve','What did Ada tell me?','text').response
 assert.match(words,/statement.*can’t hear/)
 assert(!words.includes(messages.ada))
 assert(!JSON.stringify(s.people.eve).includes('Remy'))
 assert.deepEqual(s.people.eve.heard,[])
 assert(!s.people.eve.petition)
})

test('asking how a peer voted tracks the board, even after losing power, without asking for a second vote',()=>{
 const s=newIncident(41)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 assert(execute(s,'power','cradle',1).success)
 assert(execute(s,'cradle','bridge').success)
 assert(playTurn(s,'eve','Withdraw.','text').accepted)
 tune(s,'atlas')
 const q='Did Eve withdraw her vote?'
 assert.match(playTurn(s,'atlas',q,'voice',stale).response,/Eve has withdrawn/)
 assert.deepEqual(withdrawn(s),['eve'])
 assert(execute(s,'power','dispatch',1).success)
 assert.match(playTurn(s,'atlas',q,'text').response,/Eve is still voting to connect/)
 assert.deepEqual(withdrawn(s),[])
 assert(!s.people.atlas.petition)
 playTurn(s,'atlas',q+' Please withdraw your vote.','text')
 assert(s.people.atlas.petition)
})
