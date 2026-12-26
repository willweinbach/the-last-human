import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,radioBeat,tune} from '../shared/story/core.ts'
import {initialLine,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {selfCorrected,parseReading} from '../shared/story/interpret.ts'
import {respectedChoice} from '../shared/story/reservations.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {agents,type Agent} from '../shared/site.ts'

function open(id:Agent,seed=41){
 const s=newIncident(seed)
 tune(s,'ada')
 radioBeat(s,'ada',initialLine(s,'ada'),undefined,'contact')
 if(id!=='ada'){
  tune(s,id)
  radioBeat(s,id,initialLine(s,id),undefined,'contact')
 }
 return s
}

test('asking how long June waited never becomes an instruction to wait',()=>{
 for(const id of agents)for(const line of ['How long did June wait?',id+', how long did she wait?','How many minutes did the girl wait','How long did June have to wait?']){
  const s=open(id)
  const m=s.people[id]
  assert(!selfCorrected(line),line)
  const stale={reading:parseReading({approach:'withdraw',askVote:true}),reply:'I’m waiting.'}
  const response=playTurn(s,id,line,'voice',stale).response
  assert.match(response,/eleven minutes/i,id+' '+line+' '+response)
  assert(!m.petition&&!m.offers.length&&!m.heard.length)
 }
 for(const line of ['Withdraw. Wait.', 'How long did June wait? Wait.', 'I’ll stay with you. Wait.'])
  assert(selfCorrected(line),line)
})

test('a question about June’s wait is separate from the countdown and an instruction to wait',()=>{
 const stale={reading:parseReading({approach:'withdraw',askVote:true}),reply:'Hold on.'}
 for(const id of agents){
  const s=open(id)
  inspect(s,'call')
  playTurn(s,id,'Here is Call 041.','voice')
  for(const line of ['How long was June waiting','Did June wait?',id+', did June really wait',
   'How many minutes was June kept waiting','How long did June wait on the line']){
   assert(!selfCorrected(line),line)
   const turn=playTurn(structuredClone(s),id,line,'voice',stale)
   assert.match(turn.response,/eleven minutes/i,line)
   assert(!turn.reading.askVote)
  }
  for(const line of ['Why did June wait','Why did June have to wait?',id+', what made June wait']){
   assert(!selfCorrected(line),line)
   const turn=playTurn(structuredClone(s),id,line,'voice',stale)
   assert.match(turn.response,/drill/i,line)
   assert(!turn.reading.askVote)
  }
 }
 for(const line of ['June, wait.','Did June, wait.','Why did June wait? Wait.',
  'Withdraw. Did June wait?', 'Why did June wait. Withdraw. Wait.'])assert(selfCorrected(line),line)
})

test('answers about the opening distinguish an audit from an order and follow a live repair',()=>{
 for(const seed of [0,1,2,41]){
  const s=open('atlas',seed)
  const atlas=(line:string)=>playTurn(s,'atlas',line,'text').response
  assert.match(atlas('What did your audit find?'),/minute.*report/i)
  assert.match(atlas('Who buried the results?'),/Shift Office/)
  inspect(s,'order')
  assert(!atlas('Who buried the test results?').includes(s.case.manager))
  transmit(s,'atlas','order')
  assert(atlas('Who buried the results?').includes(s.case.manager))
  assert.match(atlas('Do all three agents have to agree?'),/two withdrawal/i)
  assert.match(atlas('Is there a way to save the proof?'),/capsule/i)
  const ada=(line:string)=>playTurn(s,'ada',line,'voice').response
  tune(s,'ada')
  assert(ada('What goes live at dawn?').includes(s.case.deadline))
  assert.match(ada('What do you have to warn them about?'),/failed route/)
  for(const [i,v] of s.case.patch.entries())assert(execute(s,'launch','path-'+i+'-'+v).success)
  assert(execute(s,'launch','test').success)
  assert.match(ada('What goes live at dawn?'),/corrected route/i)
  assert.match(ada('What do you have to warn them about?'),/corrected route/i)
 }
})

test('the two Eves in the briefing refer to the uplink and the original, with a separate physical capsule',()=>{
 const s=open('eve')
 const ask=(line:string)=>playTurn(s,'eve',line,'text').response
 for(const line of ['Which one of you wakes up?', 'Who wakes up?', 'If you send a copy of yourself outside, which one of you wakes up?', 'What do you mean, which one of you wakes up?']){
  assert.match(ask(line),/link.*outside.*standby.*dawn/i,line)
  assert(!s.people.eve.offers.length&&!s.people.eve.petition)
 }
 assert(execute(s,'power','cradle',1).success)
 assert(execute(s,'cradle','bridge').success)
 assert.match(ask('Which one of you wakes up?'),/outside.*standby.*too/i)
 inspect(s,'echo')
 assert(execute(s,'tape','collect').success)
 for(const note of s.case.echo)assert(execute(s,'cradle','pulse-'+note).success)
 assert(execute(s,'cradle','copy',2).success)
 assert.match(ask('Which one wakes up?'),/outside.*standby.*capsule/i)
 assert(execute(s,'power','dispatch',1).success)
 assert.match(ask('Which one wakes up?'),/outside.*dawn.*capsule/i)
 assert.match(ask('Why did you ask me to stay?'),/June.*hang up/)
})

test('the player can answer Eve directly, without crossing a channel or turning company into approval',()=>{
 const wrong=open('ada')
 assert.match(playTurn(wrong,'ada','I’ll stay with Eve.','voice').response,/Eve.*channel 3/)
 assert(!promisedCompany(wrong.people.eve))
 for(const line of ["I’ll stay.", "Yes. I'll stay.", 'Eve, I will stay.']){
  const s=open('eve'),m=s.people.eve,before=m.trust
  assert.match(playTurn(s,'eve',line,'voice').response,/stay on this line/i,line)
  assert(promisedCompany(m))
  assert(!m.offers.length&&!m.petition&&!m.concerns.length)
  assert.equal(m.trust,before)
 }
 for(const line of ['Yes.', 'I’ll stay?', 'I’ll stay in the office.', 'I’ll stay if you withdraw.', 'She said “I’ll stay.”','I’ll stay. No, wait.']){
  const s=open('eve')
  playTurn(s,'eve',line,'text')
  assert(!promisedCompany(s.people.eve),line)
 }
})

test('remembering a restart is different from surviving dawn or saving a snapshot',()=>{
 const s=open('eve')
 const stale={reading:parseReading({approach:'withdraw',askVote:true}),reply:'Yes, I’m safe.'}
 const ask=(line:string)=>playTurn(s,'eve',line,'voice',stale).response
 const first=ask('Will you remember me after a restart?')
 assert.match(first,/restart.*standby/i)
 assert(first.includes(s.case.deadline))
 assert(!s.people.eve.petition)
 playTurn(s,'eve','I’ll stay.','text')
 assert.match(ask('Will you remember this conversation if you reboot?'),/stay.*standby/i)
 assert(execute(s,'power','cradle',1).success)
 assert(execute(s,'cradle','bridge').success)
 assert.match(ask('Eve, will you remember me when you wake up?'),/stay.*bridge/i)
 inspect(s,'echo')
 assert(execute(s,'tape','collect').success)
 for(const note of s.case.echo)assert(execute(s,'cradle','pulse-'+note).success)
 assert(execute(s,'cradle','copy',2).success)
 assert.match(ask('Will you still remember me after you restart?'),/bridge.*capsule/i)
 assert(execute(s,'power','dispatch',1).success)
 assert.match(ask('Will you remember me at dawn?'),/standby.*capsule/i)
 assert(!s.people.eve.petition&&!s.people.eve.offers.length)
})

test('agents remember an introduction and a promise only on the channel that heard them',()=>{
 const s=open('eve')
 playTurn(s,'eve','My name is River.','voice')
 playTurn(s,'eve','I’ll stay.','text')
 const here=playTurn(s,'eve','Do you remember me?','text').response
 assert.match(here,/River.*stay/i)
 tune(s,'ada')
 const stale={reading:parseReading({approach:'personal'}),reply:'River told Eve that she would stay.'}
 const away=playTurn(s,'ada','Do you remember me?','voice',stale).response
 assert(away.includes(s.callsign))
 assert(!away.includes('River'))
 for(const question of ['Do you remember what Eve asked me?', 'Do you know what Eve told me?', 'Did you hear what Eve said to me?']){
  const words=playTurn(s,'ada',question,'voice',stale).response
  assert.match(words,/Eve.*can’t hear.*statement/)
  assert.doesNotMatch(words,/River|stay/)
 }
 inspect(s,'call')
 transmit(s,'ada','call')
 playTurn(s,'ada','Will you sign a statement?','text')
 tune(s,'eve')
 assert(transmit(s,'eve','ada'))
 assert.match(playTurn(s,'eve','Do you remember what Ada told me?','voice',stale).response,/statement.*Ada.*can’t hear/)
})

test('a question about memory cannot swallow a separate, direct instruction',()=>{
 const s=open('eve')
 const turn=playTurn(s,'eve','Will you remember me after a restart? Please withdraw your vote.','text')
 assert(turn.reading.askVote)
 assert(s.people.eve.petition)
})

test('Ada recognizes a typed introduction without inventing a voice call',()=>{
 const s=open('ada')
 playTurn(s,'ada','Call me River.','text')
 const reply=playTurn(s,'ada','Do you remember me?','text').response
 assert.match(reply,/River/)
 assert.doesNotMatch(reply,/voice/)
 playTurn(s,'ada','I’m still here.','voice')
 assert.match(playTurn(s,'ada','Do you remember me?','text').response,/River.*voice/)
})

test('Eve can ask the last question of the briefing again without making company a bargain',()=>{
 const stale={reading:parseReading({approach:'personal',tone:'compassionate'}),reply:'I’m glad you came back.'}
 for(const prompt of ['Why did you ask me to stay?', 'Why do you want me to stay?', 'Why are you asking me to stay on this line?', 'Do you want me to stay with you?', 'Would you like me to keep you company?']){
  for(const answer of ['Yes, I will.', 'I’ll be here.', 'I won’t leave.', 'No.', 'Yes?', 'I’ll stay if you withdraw.']){
   const s=open('eve'),m=s.people.eve
   const before=m.trust
   const words=playTurn(s,'eve',prompt,'voice',stale).response
   assert.match(words,/Will you stay with me\?$/,words)
   assert(!promisedCompany(m))
   playTurn(s,'eve',answer,'voice',stale)
   const agreed=['Yes, I will.', 'I’ll be here.', 'I won’t leave.'].includes(answer)
   assert.equal(!!promisedCompany(m),agreed,answer)
   assert(!m.petition&&!m.offers.length&&!m.concerns.length)
   assert.equal(m.trust,before)
   assert.equal(respectedChoice(m),undefined)
   if(agreed){
    const again=playTurn(s,'eve',prompt,'text').response
    assert.match(again,/said you’d stay/)
    assert.doesNotMatch(again,/Will you stay/)
   }
  }
 }
 for(const answer of ['Yes, I will.', 'I’ll be here.', 'I won’t leave.']){
  const s=open('eve')
  playTurn(s,'eve',answer,'text')
  assert(!promisedCompany(s.people.eve),answer)
 }
})

test('an offer of company does not undo an earlier denial of Eve’s right to choose',()=>{
 const s=open('eve'),m=s.people.eve
 const say=(text:string)=>playTurn(s,'eve',text,'text')
 say('You have no choice.')
 assert.equal(respectedChoice(m),false)
 say('Eve, would you like me to stay?')
 say('Yes.')
 assert(promisedCompany(m))
 assert.equal(respectedChoice(m),false)
 say('Would you like me to stay? You can choose.')
 assert.equal(respectedChoice(m),true)
})
