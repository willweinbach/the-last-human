import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {hospitalGreeting} from '../shared/story/conversation.ts'
import {callQuestion,contactQuestion} from '../shared/story/followup.ts'
import {consistentReply,playTurn} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene,preview} from '../server/context.ts'
import {parseReading} from '../shared/story/interpret.ts'

test('a first hello during the PA introduces June even if the film was skipped',()=>{
 for(let n=0;n<300;n++){
  const s=newIncident(n)
  s.introductoryRound=32;s.t=4;tune(s,'ada')
  const line=['Hello?','Hi Ada.','Who is this?','Can you hear me?','Hey, who are you?'][n%5]
  for(const before of [s,preview(parseScene(scene(s,'ada')))]){
   const reply=playTurn(before,'ada',line,n%2?'voice':'text')
   assert.equal(reply.response,hospitalGreeting,line)
   assert.notEqual(playTurn(before,'ada',line,'text').response,hospitalGreeting)
  }
 }
})

test('the memory of June is distinct from receiving her recording',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 s.inventory.push('call')
 const m=s.people.ada
 m.lastHeard='Did you hear June’s call?'
 assert(!consistentReply(s,'ada','Yes, you played it.'))
 s.playedCall=true
 radioBeat(s,'ada',callQuestion,undefined,'heard')
 for(const now of [s,preview(parseScene(scene(s,'ada')))]){
  now.people.ada.lastHeard=m.lastHeard
  assert(consistentReply(now,'ada','Yes, you played it.'))
  assert(!consistentReply(now,'ada','You played it. I received the call.'))
  const reply=playTurn(now,'ada','Did you hear June’s call?','text')
  assert.match(reply.response,/heard June.*played/i)
  assert.doesNotMatch(reply.response,/^No\b/)
  assert.deepEqual(now.people.ada.heard,[])
  assert.match(playTurn(now,'ada','Did I send you Call 041?','text').response,/haven’t received/)
 }
})

test('Ada remembers the last plea in the call she blocked',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 radioBeat(s,'ada',callQuestion,undefined,'heard')
 for(const now of [s,preview(parseScene(scene(s,'ada')))]){
  const line=playTurn(now,'ada','Why haven’t you listened to it again?','text')
  assert.match(line.response,/says please twice.*nobody answers/i)
 }
})

test('spontaneous questions are safe to answer with short replies and reported speech',()=>{
 const stale={reading:parseReading({approach:'withdraw',askVote:true,promise:'proof',evidence:['order']}),reply:'I vote no.'}
 for(const id of ['ada','atlas','eve'] as const){
  const s=newIncident(41)
  tune(s,id)
  radioBeat(s,id,id==='ada'?callQuestion:contactQuestion,undefined,id==='ada'?'heard':'motion')
  const lines=id==='ada'?
   ['Yes.','No.','I don’t know.','Maybe.','I would have sent the ambulance.','Why haven’t you listened?','Of course.','Yes, without thinking.']:
   ['I told her the truth.','I asked her to vote no.','That she was wrong.','That’s between her and me.','Nothing.','Why do you ask?']
  for(const line of lines)for(const via of ['text','voice'] as const){
   const state=structuredClone(s)
   const r=playTurn(state,id,line,via,stale)
   assert.equal(r.reading.approach,'status',id+' '+line+' → '+r.response)
   assert.deepEqual(r.effects,[])
   assert.doesNotMatch(r.response,/say that another way|lost you|didn.t catch|I vote no/i)
   const m=state.people[id]
   assert.equal(m.stance,'connect')
   assert.equal(m.digit,undefined)
   assert.deepEqual(m.offers,[])
   assert.deepEqual(m.heard,[])
  }
 }
})

