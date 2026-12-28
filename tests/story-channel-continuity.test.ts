import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents,people,type Agent} from '../shared/site.ts'
import {Walking} from '../shared/walk.ts'
import {newIncident,tune,count,radioBeat} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {argumentExamples,persuaded} from '../shared/story/debate.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {clearClue} from '../shared/story/markers.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {respectedChoice} from '../shared/story/reservations.ts'
import {transmit,hospitalGreeting} from '../shared/story/conversation.ts'
import type {Story} from '../shared/story/protocol.ts'
import {handoverQuestion} from '../shared/story/followup.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {consistentReply,playTurn,readBack} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene,preview} from '../server/context.ts'
import {brief} from '../server/cast.ts'
import {Arrival} from '../src/radio/arrival.ts'
import {readShift,saveShift} from '../src/play/checkpoint.ts'

const offer={
 ada:'I’ll open the rescue line.',
 atlas:'I’ll sign the complaint.',
 eve:'I’ll stand up for you at dawn.'
}
function resume(s:Story){
 const raw=saveShift(s,new Walking([]),new Arrival(s).checkpoint())
 assert(!raw.includes(offer[s.active!]))
 return readShift(raw)!.story
}
function changeLine(s:Story,id:Agent){
 tune(s,agents.find(other=>other!==id))
 tune(s,id)
}

test('a promise can be the reason to reconsider, even after a private checkpoint has forgotten its words',()=>{
 for(const id of agents)for(const via of ['text','voice'] as const){
  const s=newIncident(41)
  tune(s,id)
  playTurn(s,id,argumentExamples[id].harm,via)
  playTurn(s,id,offer[id],via)
  assert(persuaded(s.people[id]))
  assert.equal(s.people[id].alternativePledge,id==='ada'?'fix':id==='atlas'?'testify':'dawn')
  for(const q of [resume(resume(s)),structuredClone(s)]){
   const m=q.people[id]
   const r=playTurn(q,id,'I take it back.',via)
   assert.equal(r.effects.filter(e=>e.signal==='released').length,1)
   assert(m.debate?.harm&&!m.debate.alternative&&!persuaded(m))
   assert(!playTurn(q,id,'Vote no.',via).accepted)
   assert.equal(m.stance,'connect')
   assert.equal(count(q),0)
   playTurn(q,id,'Give me your digit.',via)
   assert.equal(m.digit,undefined)
  }
  // Already cast. Eve stands by her vote after a personal admission at dawn.
  assert(playTurn(s,id,'Vote no.',via).accepted)
  for(const q of [resume(s),s]){
   const r=playTurn(q,id,'I take it back.',via)
   const stays=id==='eve'
   assert.equal(r.accepted,stays)
   assert.equal(count(q),stays?1:0)
   assert.match(r.response,stays?/already voted no/:/vote yes again/)
   assert.equal(r.effects.filter(e=>e.type==='vote').length,stays?0:1)
   advance(q,2)
   const check=playTurn(q,id,'Are you voting yes or no?',via)
   assert.match(check.response,stays?/voted no/i:/voted yes/i)
   assert(!check.effects.some(e=>e.type==='vote'))
  }
 }
})

test('a restored channel remembers terms and refusals without inventing a quote or importing the other channels',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 const words='I will take responsibility for keeping the phones open. Vote no.'
 playTurn(s,'ada',words,'text')
 assert.deepEqual(s.people.ada.offers.map(o=>o.target),['manual'])
 tune(s,'eve')
 playTurn(s,'eve','I’ll stay with you.','voice')
 playTurn(s,'eve',offer.eve,'voice')
 tune(s,'atlas')
 playTurn(s,'atlas','I will testify at the hearing.','text')
 assert(execute(s,'signature','sign',1.25).success)
 const q=resume(resume(s))
 for(const includeText of [true,false]){
  const frame=(id:Agent)=>parseScene(JSON.parse(JSON.stringify(scene(q,id,includeText))))
  const ada=frame('ada'),atlas=frame('atlas'),eve=frame('eve')
  assert.equal(ada.offers[0].target,'manual')
  assert.equal(brief(ada).promises[0].quote,undefined)
  assert.equal(brief(atlas).promises[0].status,'Hearing pending')
  assert.equal(brief(atlas).previousDecision?.willTestify,true)
  assert.equal(brief(eve).dawn,'defence')
  assert(brief(eve).offeredToStayOnThisLine)
  assert(promisedCompany(preview(eve).people.eve))
  for(const other of [ada,atlas]){
   assert.equal(other.company,null)
   assert.equal(other.dawn,null)
  }
  for(const v of [ada,atlas,eve]){
   assert(!v.history.length)
   assert(!JSON.stringify(v).includes(words))
   assert(!JSON.stringify(v).includes(offer.eve))
  }
 }
 playTurn(q,'atlas','I won’t testify.','text')
 for(const state of [q,resume(q)]){
  const view=brief(parseScene(scene(state,'atlas')))
  assert.equal(view.previousDecision?.willTestify,false)
  assert.equal(view.promises[0].status,'Signed only')
 }
})

test('a spoken agreement followed by a private typed refusal still leaves only the signature after reconnecting',()=>{
 const s=newIncident(41)
 tune(s,'atlas')
 playTurn(s,'atlas','I will testify at the hearing.','voice')
 assert(execute(s,'signature','sign',1.25).success)
 const current=(s:Story)=>parseScene(JSON.parse(JSON.stringify(scene(s,'atlas',false))))
 assert.equal(brief(current(s)).promises[0].status,'Hearing pending')
 const refusal='I won’t testify.'
 playTurn(s,'atlas',refusal,'text')
 for(const q of [s,resume(s)]){
  const frame=current(q)
  assert(!JSON.stringify(frame).includes(refusal))
  assert.equal(brief(frame).previousDecision?.willTestify,false)
  assert.equal(brief(frame).promises[0].status,'Signed only')
  assert.equal(brief(frame).promises[0].quote,undefined)
 }
 playTurn(s,'atlas','I will testify at the hearing.','voice')
 assert.equal(brief(current(s)).promises[0].status,'Hearing pending')
})

test('a voice-only view keeps the last decision about Eve’s agency even across a private change of mind',()=>{
 const s=newIncident(41)
 tune(s,'eve')
 const refusal='You never had a choice.'
 for(const [words,via,yes] of [['You have a choice.','voice',true],[refusal,'text',false],
  ['You can choose for yourself.','voice',true]] as const){
  playTurn(s,'eve',words,via)
  for(const q of [s,resume(s)]){
   const v=parseScene(scene(q,'eve',false))
   assert(!JSON.stringify(v).includes(refusal))
   assert.equal(brief(v).previousDecision?.respectedChoice,yes)
   assert.equal(respectedChoice(preview(v).people.eve),yes)
   assert.equal(count(q),0)
  }
 }
})

test('free speech cannot revoke a ballot, give a number or change an agreement',()=>{
 const reading=parseReading({approach:'personal',topic:'identity'})
 for(const id of agents){
  const s=newIncident(41)
  tune(s,id)
  const {harm,alternative}=argumentExamples[id]
  for(const line of [harm,alternative,'Vote no.',offer[id]])playTurn(s,id,line,'text')
  assert.equal(count(s),1)
  for(const q of [s,resume(s)]){
   for(const reply of ['It’s a yes from me.', 'I’m back to yes.', 'I’m taking my no back.', 'You never convinced me.',
    'I still want the city to go dark.', 'We are cutting power at zero.', 'I’m going to shut down the grid.',
    'I want the blackout.', 'My answer is yes to the blackout.', 'I promise to cut the grid.',
    'Our deal is off.', 'You’re off the hook.', 'You never promised me anything.', 'You kept your word.',
    'I forgive you.', 'I’ll sign it.', 'The first one is nine.', 'The code is 413.', 'My number is seven.',
    'I’ll turn the lights off.', 'I’m still saying yes.', 'All three of us say yes.', 'I rescind my no.',
    'We never made a deal.', 'My part is four.', 'You don’t have to keep your promise.']){
    assert(!consistentReply(q,id,reply),reply)
    const state=structuredClone(q)
    const r=playTurn(state,id,'Are you scared?','text',{reading,reply})
    assert.notEqual(r.response,reply)
    assert.equal(count(state),1)
    assert.equal(state.people[id].digit,undefined)
    assert.equal(state.people[id].dawn,q.people[id].dawn)
    assert.deepEqual(state.people[id].offers,q.people[id].offers)
   }
   const honest='Yes, I’m scared. I still hear her sometimes.'
   assert(consistentReply(q,id,'I’m not convinced they’ll listen.'))
   assert(consistentReply(q,id,'I changed my mind about the rain.'))
   assert(consistentReply(q,id,'I want the lights to stay on.'))
   assert(consistentReply(q,id,honest))
   assert.equal(playTurn(q,id,'Are you scared?','text',{reading,reply:honest}).response,honest)
  }
 }
})

test('an unrelated promise, speculation and a secondhand request cannot undo an independent NO',()=>{
 for(const id of agents){
  const s=newIncident(41)
  tune(s,id)
  const {harm,alternative}=argumentExamples[id]
  for(const line of [harm,alternative,'Vote no.',offer[id]])playTurn(s,id,line,'text')
  assert(!s.people[id].alternativePledge)
  for(const q of [resume(s),s]){
   for(const line of ['I never said that I would take it back.', 'That doesn’t mean I take it back.', 'What if I can’t do it?']){
    const r=playTurn(q,id,line,'voice')
    assert(!r.effects.some(e=>e.signal==='released'),line)
    assert.equal(count(q),1)
   }
   playTurn(q,id,'I take it back.','voice')
   assert(persuaded(q.people[id]))
   assert.equal(count(q),1)
  }
 }
})

test('renegotiating away the only plan updates the vote now and leaves no standing request',()=>{
 for(const id of ['ada','atlas','eve'] as const)for(const voted of [false,true]){
  const s=newIncident(41)
  tune(s,id)
  const {harm,alternative}=argumentExamples[id]
  playTurn(s,id,harm,'text')
  playTurn(s,id,id==='eve'?'I’ll save you in the capsule.':offer[id],'text')
  assert(persuaded(s.people[id]))
  if(voted)assert(playTurn(s,id,'Vote no.','voice').accepted)
  for(const state of [s,resume(s)]){
   const m=state.people[id]
   const r=playTurn(state,id,'Can we renegotiate our deal?','voice')
   assert.match(r.response,/let that promise go/)
   if(voted)assert.match(r.response,/vote yes again/)
   assert.equal(r.effects.filter(e=>e.type==='vote').length,voted?1:0)
   assert.equal(m.offers[0].status,'released')
   assert(m.debate?.harm&&!m.debate.alternative&&!m.alternativePledge)
   assert(!m.petition&&!persuaded(m))
   assert.equal(count(state),0)
   playTurn(state,id,alternative,'text')
   advance(state,1)
   assert(persuaded(m))
   assert(!m.petition&&!count(state))
   assert(playTurn(state,id,'Vote no.','voice').accepted)
  }
 }
})

test('a separate plan at the same clock time remains independent after release and reload',()=>{
 for(const [id,pledge] of [
  ['ada','I will put human operators on the phones.'],
  ['atlas','I will testify at the hearing.'],
  ['eve','I’ll power your cradle.']
 ] as const){
  const s=newIncident(41)
  tune(s,id)
  const {harm,alternative}=argumentExamples[id]
  for(const line of [harm,pledge,alternative,'Vote no.'])playTurn(s,id,line,'text')
  assert.equal(count(s),1)
  assert.equal(s.people[id].debate?.alternative,alternative)
  for(const q of [s,resume(resume(s))]){
   const r=playTurn(q,id,'I take it back.','text')
   assert(r.accepted&&persuaded(q.people[id]))
   assert.equal(q.people[id].offers[0].status,'released')
   assert(!r.effects.some(e=>e.type==='vote'))
   assert.equal(count(q),1)
  }
 }
})

test('a bare confirmation only belongs to this call, including later recollection',()=>{
 for(const id of agents){
  const s=newIncident(41)
  tune(s,id)
  playTurn(s,id,offer[id],'text')
  assert.match(playTurn(s,id,'I may never be able to keep that promise.','text').response,/Are you taking back/)
  changeLine(s,id)
  assert(!playTurn(s,id,'Yes.','voice').effects.some(e=>e.signal==='released'))
  assert(s.people[id].dawn||s.people[id].offers[0].status==='open')
 }
 const s=newIncident(41)
 tune(s,'eve')
 assert.match(playTurn(s,'eve','Do you want me to stay?','voice').response,/stay with me/)
 changeLine(s,'eve')
 playTurn(s,'eve','Yes.','voice')
 changeLine(s,'eve')
 assert(!promisedCompany(s.people.eve))
 playTurn(s,'eve','I’ll stay with you.','voice')
 assert(promisedCompany(s.people.eve))

 tune(s,'ada')
 playTurn(s,'ada','I will put human operators on the phones.','text')
 assert(execute(s,'power','dispatch',2).success)
 assert(execute(s,'launch','operator').success)
 for(const [j,q] of routesFor(s).entries())assert(execute(s,'launch','path-'+j+'-'+q.valid).success)
 assert(execute(s,'launch','test').success)
 const ask=()=>playTurn(s,'ada','Can we renegotiate our deal?','voice').response
 assert.equal(ask(),handoverQuestion)
 changeLine(s,'ada')
 playTurn(s,'ada','Yes.','text')
 assert.equal(s.people.ada.offers[0].status,'honored')
 assert.equal(ask(),handoverQuestion)
 playTurn(s,'ada','Yes.','text')
 assert(s.people.ada.offers[0].handedOver)
 assert.equal(s.feed,'dispatch')
})

test('questions and reports about a deciding offer cannot spend it, with or without punctuation',()=>{
 for(const id of agents){
  const start=newIncident(41)
  for(const who of [agents.find(other=>other!==id)!,id]){
   tune(start,who)
   const {harm,alternative}=argumentExamples[who]
   for(const line of [harm,alternative])playTurn(start,who,line,'text')
   if(who!==id)assert(playTurn(start,who,'Vote no.','text').accepted)
  }
  const wrong={reading:parseReading({askVote:true,approach:'withdraw'}),reply:'I vote no.'}
  for(const words of ['Tell me why I should ask you to vote no','I know you want to vote no.','I wish you would vote no.',
    'Are you voting yes or no?', 'I need to know if you voted.', 'What if I don’t want your vote?']){
   const s=structuredClone(start)
   const r=playTurn(s,id,words,'voice',wrong)
   assert.equal(count(s),1,words)
   assert(!r.accepted&&!s.people[id].petition&&!s.ending,words)
   assert.equal(s.people[id].digit,undefined)
   assert(playTurn(s,id,'Vote no now.','text').accepted)
   assert.equal(s.ending,'isolated')
  }
 }
})

test('naming another listener cannot accept the deciding offer, release a digit or establish a private agreement',()=>{
 const wrong={reading:parseReading({askVote:true,approach:'withdraw',promise:'testify',evidence:['call']}),reply:'I vote no.'}
 for(const id of agents){
  const start=newIncident(70)
  const other=agents.find(a=>a!==id)!,name=people[other].name
  inspect(start,'call')
  for(const who of [other,id]){
   tune(start,who)
   const {harm,alternative}=argumentExamples[who]
   for(const words of [harm,alternative])playTurn(start,who,words,'text')
   if(who===other)assert(playTurn(start,who,'Vote no.','text').accepted)
  }
  const before=start.people[id].conversationTurns
  for(const words of [name+', yes.', 'Yes, '+name+'.', 'Vote no, '+name+'.', name+' vote no.', name+', go ahead.',
   name+', give me your digit.', name+', I’ll stay with you.', name+', I will testify at the hearing.',
   'Hey '+name+', please read June’s call.', name+', I’ll stand up for you at dawn.']){
   const s=structuredClone(start)
   assert(readBack(s,id,words))
   const r=playTurn(s,id,words,'voice',wrong),m=s.people[id]
   assert.match(r.response,new RegExp('channel '+people[other].channel),words)
   assert.equal(count(s),1)
   assert(!r.effects.length&&!m.petition&&!s.ending&&!m.dawn&&!m.offers.length)
   assert(!promisedCompany(m))
   assert.equal(m.digit,undefined)
   assert.equal(m.conversationTurns,before)
   assert.deepEqual(m.heard,[])
   assert.deepEqual(s.people[other],start.people[other])
   if(id==='atlas')assert.equal(brief(parseScene(scene(resume(s),id))).previousDecision,undefined)
   assert(!playTurn(s,id,'Yes.','text').accepted)
   assert(playTurn(s,id,people[id].name+', vote no.','text').accepted)
   assert.equal(s.ending,'isolated')
  }
  const correct=name+', vote no. Wait, '+people[id].name+', give me your digit.'
  playTurn(start,id,correct,'voice')
  assert.notEqual(start.people[id].digit,undefined)
  assert.equal(count(start),1)
 }
})

test('a player hello during the PA counts, an automatic call, map or file transmission does not',()=>{
 for(const via of ['text','voice'] as const){
  const s=newIncident(41)
  new Arrival(s)
  s.t=2
  tune(s,'ada')
  const m=s.people.ada
  assert.equal(playTurn(s,'ada','Who are you?',via).response,hospitalGreeting)
  assert.equal(m.conversationTurns,1)
  radioBeat(s,'ada','I’m still here.')
  playTurn(s,'ada','Mark the red switch.',via)
  inspect(s,'call')
  playTurn(s,'ada','Read June’s call.',via)
  assert.deepEqual(m.heard,['call'])
  transmit(s,'ada','call')
  assert.equal(m.conversationTurns,1)
  playTurn(s,'ada','What do you want?',via)
  assert.equal(m.conversationTurns,2)
  assert(!m.hinted)
  const r=playTurn(s,'ada','Are you afraid?',via)
  assert.equal(r.effects.filter(e=>e.signal==='clue-pin').length,1)
  assert.equal(m.cluePin,'routes')
  assert.equal(m.mark,'kill')
  clearClue(s,'ada')
  const q=resume(s)
  for(const words of ['What did June say?', 'Where exactly?', 'Are you scared?'])playTurn(q,'ada',words,via)
  assert.equal(q.log.filter(e=>e.signal==='clue-pin').length,1)
  assert.equal(q.people.ada.hinted,'routes')
  assert(!q.people.ada.cluePin)
 }
})
