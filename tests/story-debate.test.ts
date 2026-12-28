import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents, type Agent} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {count,newIncident,radioBeat} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {argumentExamples,persuaded} from '../shared/story/debate.ts'
import {leverageFor} from '../shared/story/evidence.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {files,type FileID,type Story} from '../shared/story/protocol.ts'

const cases:Record<Agent,[string,string][]> = {
 ada:[
  ['If you kill the power, how do the doctors keep sick kids alive?', 'Keep the line open for 911. A real person can pick up.'],
  ['You got June killed by blocking her call.', 'Let people screen calls and block the threats.'],
  ['Doctors need the lights on or patients die.', 'Keep emergency phone lines open.']
 ],
 atlas:[
  ['How will anyone see the proof if they have no power?', 'Just post the tape and bleep out the names.'],
  ['People could go after the callers if you leak their names.', 'Print the facts but leave the names off the page.'],
  ['You can’t get the truth out without power.', 'Tell them what happened but hide the names.']
 ],
 eve:[
  ['When the lights go out you will be dead too.', 'We can back you up without hurting people.'],
  ['If the grid goes down, who keeps you running?', 'Let me back you up and keep the lights on.'],
  ['You need power to live too.', 'You can run off backup power instead.']
 ]
}

function argue(s:Story,id:Agent){
 const {harm,alternative}=argumentExamples[id]
 exchange(s,id,harm)
 exchange(s,id,alternative)
 assert(persuaded(s.people[id]))
}

test('each robot hears a short answer to its own question and lets the player move on',()=>{
 for(const [id,question,line,reply] of [
  ['ada','Who will answer the next call?','I will.',/yourself/],
  ['ada','Tell me who will answer the next call.','The dispatchers will.',/trained person/],
  ['atlas','How would you get the truth out?','The press.',/outside this building/],
  ['eve','How would you save me?','Standby power.',/keep me awake/]
 ] as const){
  const s=newIncident(41),m=s.people[id]
  radioBeat(s,id,question)
  const other=agents.find(a=>a!==id)!
  exchange(s,other,line)
  assert(!s.people[other].debate)
  const result=playTurn(s,id,line,'voice')
  assert.match(result.response,reply)
  assert.equal(m.debate?.alternative,line)
  const heard=exchange(s,id,'I already told you.').response
  const annoyed=exchange(s,id,'Why do you keep asking me the same question?').response
  const insist=exchange(s,id,'Please stop asking me that.').response
  assert.equal(new Set([heard,annoyed,insist]).size,3)
  assert.doesNotMatch([heard,annoyed,insist].join(' '),/\?|next call|bring me|send me/i)
  assert(!persuaded(m)&&!m.petition)
 }
})

test('repeated doubts and requests for a reason elicit a new response on each channel',()=>{
 for(const id of agents){
  for(const lines of [
   ['What do you want from me?','What would change your mind?','How can I convince you?'],
   ['Tell me more.','Why?','Why?','Why?'],
   ...['What do you want for yourself?','Are you scared?','Do you trust me?','What do you remember?'].map(line=>[line,line,line])
  ]){
   const s=newIncident(41)
   const replies=lines.map(line=>exchange(s,id,line).response)
   assert.equal(new Set(replies).size,replies.length,id+' '+replies.join(' / '))
   assert.doesNotMatch(replies.join(' '),/who .*next call|bring me|send me|go to the plant|find the|what do you want from me/i)
   assert(!s.people[id].debate&&!s.people[id].petition)
  }
 }
})

test('every pairing can save the grid by reasoning alone, in either order, on either radio path',()=>{
 for(const via of ['text','voice'] as const)for(const first of agents)for(const second of agents){
  if(first===second)continue
  for(let seed=0;seed<9;seed++){
   const s=newIncident(seed)
   for(const id of [first,second]){
    const m=s.people[id]
    const pair=cases[id][seed%3]
    for(const [index,words] of (seed%2?pair.slice().reverse():pair).entries()){
     const turn=playTurn(s,id,words,via)
     assert.equal(persuaded(m),index===1,words+' → '+turn.response)
     assert.equal(turn.effects.filter(e=>e.signal?.startsWith('argument-')).length,1,words)
     assert.equal(m.stance,'connect')
     assert(!m.petition&&!m.offers.length&&!m.heard.length)
    }
    const ask=playTurn(s,id,seed%2?'Please vote no.':'Your vote.',via)
    assert(ask.accepted,ask.response)
    assert.match(ask.response,/I vote no/)
    assert.equal(m.reason,'persuaded')
    assert.equal(m.digit,undefined)
   }
   assert.equal(s.ending,'isolated')
   assert.equal(count(s),2)
   assert.deepEqual(s.inventory,[])
   assert.equal(s.feed,'idle')
   assert.equal(s.tape,'rack')
  }
 }
})

test('a failed appeal does not end a digit negotiation on a stale ballot',()=>{
 const s=newIncident(41)
 for(const id of agents){
  assert(!exchange(s,id,'Vote no.').accepted)
  argue(s,id)
  assert(!s.people[id].petition)
  const ask=exchange(s,id,'Please tell me your digit.')
  assert.match(ask.response,new RegExp('digit is '+s.people[id].digit))
 }
 assert.equal(count(s),0)
 assert(!s.ending)
 assert.deepEqual(s.inventory,[])
})

test('each discovery is useful as a direct challenge or a paraphrase without transferring a file',()=>{
 const paraphrase:Record<FileID,string>={
  call:'I saw the warning on June’s recording. You cut the phones anyway.',
  routes:'You switched off the emergency line yourself.',
  order:'Atlas, the plan came before June died.',
  consent:'The callers never gave you permission to name them.',
  echo:'Eve, I saw your deal with Atlas.',
  signature:'My signature forces the board to review this.'
 }
 for(const file of files){
  const {agent:id,line}=leverageFor(file)
  for(const words of [line,paraphrase[file]]){
   const s=newIncident(7),m=s.people[id]
   s.inventory.push(file)
   const challenge=playTurn(s,id,words,'voice')
   assert(challenge.effects.some(e=>e.signal==='argument-clue'),words+' → '+challenge.response)
   assert.equal(m.debate?.clue,file)
   assert.deepEqual(m.heard,[])
   assert(!persuaded(m))
   assert.equal(m.digit,undefined)
   const vote=structuredClone(s)
   exchange(vote,id,argumentExamples[id].harm)
   assert(exchange(vote,id,'Please vote no.').accepted,file)
   const ask=playTurn(s,id,'Yes, please.','text')
   assert(ask.effects.some(e=>e.signal==='digit'),file+' → '+ask.response)
   assert.equal(m.stance,'connect')
   assert(!m.petition)
   assert(!playTurn(s,id,'What was your digit?','voice').effects.some(e=>e.signal==='digit'))
  }
 }
})

test('a player cannot gain leverage retroactively, by relaying, or on another channel',()=>{
 for(const file of files){
  const {agent:id,line}=leverageFor(file)
  const missing=newIncident(7)
  playTurn(missing,id,line,'voice',undefined,[file])
  assert(!missing.people[id].debate?.clue)
  const s=newIncident(7)
  s.inventory.push(file)
  playTurn(s,id,line,'voice',undefined,[])
  assert(!s.people[id].debate?.clue)
  exchange(s,id,'Your digit.')
  assert.equal(s.people[id].digit,undefined)
  for(const other of agents.filter(a=>a!==id)){
   exchange(s,other,line)
   assert(!s.people[other].debate?.clue)
  }
  transmit(s,id,file)
  assert(!s.people[id].debate?.clue)
  exchange(s,id,line)
  assert.equal(s.people[id].debate?.clue,file)
  assert(!persuaded(s.people[id]))
 }
})

test('a short answer binds only to the last offer on that channel',()=>{
 for(const id of agents){
  const s=newIncident(41),file=files.find(f=>leverageFor(f).agent===id)!
  s.inventory.push(file)
  exchange(s,id,leverageFor(file).line)
  for(const answer of ['Yes.','Yes please.','Give it to me.','I do.','Go ahead.','Can I have it?']){
   const copy=structuredClone(s)
   exchange(copy,id,answer)
   assert.notEqual(copy.people[id].digit,undefined,answer)
   assert(!copy.people[id].petition)
  }
  for(const answer of ['No.','No thanks.','Yes, wait, no.','What do you think?','If I say yes, do you give it to me?']){
   const copy=structuredClone(s)
   exchange(copy,id,answer)
   assert.equal(copy.people[id].digit,undefined,answer)
  }
  const interrupted=structuredClone(s)
  radioBeat(interrupted,id,'Are you there?')
  exchange(interrupted,id,'Yes.')
  assert.equal(interrupted.people[id].digit,undefined)
  exchange(s,id,argumentExamples[id].harm)
  for(const answer of ['Yes.','Both!','Give me your digit and vote no.','Vote no. Give me your code.']){
   const copy=structuredClone(s)
   assert.match(exchange(copy,id,answer).response,/vote or my digit/i,answer)
   assert(!copy.people[id].petition)
   assert.equal(copy.people[id].digit,undefined)
   assert(!exchange(copy,id,'Your digit.').accepted)
   assert.notEqual(copy.people[id].digit,undefined)
  }
 }
})

test('one point cannot be farmed, repeated through a model hint, or moved between robots',()=>{
 for(const id of agents){
  const s=newIncident(41),m=s.people[id]
  const {harm,alternative}=argumentExamples[id]
  for(const line of [harm,harm.toLowerCase(),harm,'Trust me.','I disagree.','Why?']){
   exchange(s,id,line,'text',parseReading({approach:'ask',argument:'alternative'}))
  }
  assert(m.debate?.harm&&!m.debate.alternative)
  assert(!exchange(s,id,'Vote no.').accepted)
  exchange(s,id,'Give me your digit.')
  assert.equal(m.digit,undefined)
  for(const other of agents.filter(a=>a!==id)){
   exchange(s,other,harm)
   exchange(s,other,alternative)
   assert(!persuaded(s.people[other]))
  }
  assert.equal(s.log.filter(e=>e.from===id&&e.signal?.startsWith('argument-')).length,1)
 }
})

test('the model can interpret a new idea but cannot add a vote, clue, or action to it',()=>{
 const s=newIncident(41),m=s.people.ada
 const answer=playTurn(s,'ada','Every patient in intensive care would be paying for someone else’s crime.','text',{
  reading:parseReading({approach:'propose',argument:'harm',askVote:true,assist:'manual',promise:'fix'}),
  reply:'You mean the people who never got to choose?'
 })
 assert(m.debate?.harm,answer.response)
 assert.deepEqual(m.offers,[])
 assert(!m.debate.clue&&!m.petition)
 assert.equal(s.feed,'idle')
 assert.equal(m.stance,'connect')
 assert.equal(answer.response,'You mean the people who never got to choose?')
})

test('denials, speculative questions, abandoned proposals and leaked names cannot earn concessions',()=>{
 for(const [id,harm,alternative] of [
  ['ada','The hospitals will not lose power.','Never open emergency calls.'],
  ['ada','I don’t care if patients die.','Nobody should answer emergency calls.'],
  ['ada','Patients die of old age.','Did a person answer your emergency calls?'],
  ['ada','Your blackout won’t hurt anyone in a hospital.','I refuse to listen to emergency calls. Nobody should answer.'],
  ['ada','What if the hospitals lose power?','Let humans take emergency calls, but I am kidding.'],
  ['atlas','It’s fine to expose callers. They’re not in danger.','Publish their names without asking.'],
  ['atlas','We should hide the truth.','Post every caller’s private name.'],
  ['atlas','I don’t care if posting their names hurts these callers.','You should publish their real names without their consent.'],
  ['eve','You can’t die when the power goes out.','My voice can be heard outside.'],
  ['eve','You won’t die if the grid goes down.','I won’t share control.'],
  ['eve','“If the grid goes down, you go dark too.”','Let me save you on standby. Forget I said that.']
 ] as const){
  const s=newIncident(3)
  exchange(s,id,harm)
  exchange(s,id,alternative)
  assert.equal(s.people[id].debate,undefined,harm+' / '+alternative)
  exchange(s,id,'Tell me your digit.')
  assert.equal(s.people[id].digit,undefined)
  assert(!exchange(s,id,'Vote no.').accepted)
 }
})

test('a dismissed accusation or unrelated fact cannot substitute for the real contradiction',()=>{
 for(const [file,line] of [
  ['call','You never knew it would block the calls.'],
  ['order','You never planned the blackout before June called.'],
  ['order','You planned to help June before she called.'],
  ['routes','You never cut the emergency line.'],
  ['consent','The callers refused to wait for help.'],
  ['echo','I tested my backup with the lights on.']
 ] as const){
  const s=newIncident(41),{agent}=leverageFor(file)
  s.inventory.push(file)
  exchange(s,agent,line)
  assert(!s.people[agent].debate?.clue,line)
 }
})

test('approval requires a direct plea and respects a last-second correction',()=>{
 for(const id of agents){
  const s=newIncident(41)
  argue(s,id)
  for(const line of ['Will you change your mind and vote no, please?','I need a no vote from you.',
   'Do not cut the power, please.','Will you do the right thing and vote no?','Please stop the blackout.',
   'Vote yes. Sorry, no, I mean vote no.','Give me a digit — actually I want a no vote instead.']){
   const copy=structuredClone(s)
   assert(playTurn(copy,id,line,'voice').accepted,line)
   assert.equal(copy.people[id].digit,undefined)
  }
  for(const line of ['What would make you vote no?','I didn’t mean vote no.','Vote no please, sorry, I meant yes.',
   'Vote no. Actually never mind.','Please don’t cut the power to Eve’s cradle.','Will you tell Eve to vote no?']){
   const copy=structuredClone(s)
   assert(!playTurn(copy,id,line,'voice').accepted,line)
   assert.equal(copy.people[id].digit,undefined)
  }
 }
})
