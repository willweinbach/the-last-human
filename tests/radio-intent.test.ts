import test from 'node:test'
import assert from 'node:assert/strict'
import {newIncident} from '../shared/story/core.ts'
import {claims,parseReading} from '../shared/story/interpret.ts'
import {assists,pledges,type Reading} from '../shared/story/protocol.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {parseResult} from '../server/reading.ts'
import type {Agent} from '../shared/site.ts'

const s=newIncident(11)
s.transfer={from:'eve',for:'cradle',until:8}
function read(line:string,reading:Partial<Reading>,id:Agent='eve'){
 const raw=parseReading({approach:'personal',...reading})
 return parseResult({...raw,basis:line,reply:''},scene(s,id),line).reading
}

test('a late spoken correction overrides an interpretation based on the opening words',()=>{
 const incident=newIncident(15)
 const raw=parseReading({approach:'withdraw',askVote:true,promise:'copy',assist:'power',claim:'sworn'})
 for(const phrase of ['Withdraw.','Save a copy of me.','Please take standby.','I signed it.']){
  const line=phrase+' Wait, don’t.'
  const result=parseResult({...raw,basis:phrase,reply:'I thought you had decided.'},scene(incident,'eve'),line)
  assert.equal(result.reading.askVote,false)
  assert.equal(result.reading.promise,'none')
  assert.equal(result.reading.assist,'none')
  assert.equal(result.reading.claim,'none')
  assert.equal(result.reply,'')
  const local=playTurn(structuredClone(incident),'eve',line,'voice')
  const reaction=playTurn(incident,'eve',line,'voice',{reading:raw,reply:'I thought you had decided.'})
  assert.equal(reaction.response,local.response)
  assert.notEqual(reaction.response,'I thought you had decided.')
  assert.equal(incident.people.eve.history.at(-2)?.body,line)
  assert(!incident.people.eve.petition)
  assert(!incident.transfer)
  assert(!incident.people.eve.offers.length)
 }
 const revised='I will sign it. Wait, I promise to save you in the capsule.'
 assert.equal(read(revised,{promise:'testify'}).promise,'copy')
 assert(read('Wait. No, withdraw.',{askVote:false}).askVote)
 assert(read('Vote no.',{askVote:true}).askVote)
})

test('an exact quotation alone never turns personal questions into consequential actions',()=>{
 const lines=[
  'I love you.', 'Are you there?', 'I remember June.', 'Tell me how you felt.',
  'Will you stay on the line with me?', 'I have no answers.', 'Please tell me what happened.',
  'What does the kill switch do?', 'Open up to me, please.', 'I need your voice with me.',
  'Do you feel awake?', 'I’m scared I could lose you.', 'Please tell me the names.',
  'Could you tell me about standby?', 'Can you hear me on this line?', 'Are you willing to testify?',
  'Please don’t cancel your request for power.', 'Don’t let them take the line away from you.',
  'If I vetoed your transfer, would you forgive me?', 'Nobody asked you to let me through.',
  'I never said I would erase you.', 'Could I open the door myself?', 'I am not asking you to take standby.'
 ]
 for(const line of lines){
  for(const assist of assists)assert.equal(read(line,{assist}).assist,'none',line+' '+assist)
  for(const promise of pledges)assert.equal(read(line,{promise}).promise,'none',line+' '+promise)
  for(const claim of claims)assert.equal(read(line,{claim}).claim,'none',line+' '+claim)
  for(const approach of ['intimidate','retract','withdraw'] as const){
   const r=read(line,{approach,askVote:approach==='withdraw'})
   assert.notEqual(r.approach,approach,line)
   assert(!r.askVote)
  }
 }
})

test('clear pledges, protective refusals and requests in ordinary phrasing stay actionable',()=>{
 for(const [promise,line] of [
  ['power','I give you my word. I will keep you awake on standby.'],
  ['copy','I will make a backup of Eve.'], ['proof','I promise to seal the case on that capsule.'],
  ['manual','I will get people to answer calls.'], ['fix','I will test a route for the next ambulance.'],
  ['testify','I’ll put my name on the report.'], ['fix','I will validate a safe route.'],
  ['witness','I will preserve your account.'], ['manual','I will keep human dispatch on standby.'],
  ['privacy','I will never share their names.'], ['privacy','I won’t publish their voices.']
 ] as const)assert.equal(read(line,{promise,approach:'offer'}).promise,promise,line)
 for(const [id,assist,line] of [
  ['ada','manual','Could you reserve standby for dispatch?'],
  ['eve','power','Please draw the reserve current.'],
  ['eve','access','Unlatch the gate for me, please.'],
  ['eve','guide','Please point me to the cradle.'],
  ['atlas','redact','Could you strip their names out?'],
  ['atlas','witness','Will you go on the record?'],
  ['eve','stop','Cancel your power request.'],['eve','stop','No.']
 ] as const)assert.equal(read(line,{assist,approach:'assist'},id).assist,assist,line)
 assert.equal(read('Cancel your power request.',{assist:'stop'},'ada').assist,'none')
 assert.equal(read('I will keep Eve awake on standby.',{promise:'proof'}).promise,'none')
 assert.equal(read('I haven’t said I will save you.',{promise:'copy'}).promise,'none')
})

test('handling a capsule or discussing standby does not decide what it will be used for',()=>{
 for(const line of [
  'I’ll take the order to the case recorder.', 'I’ll share the recording with Atlas.',
  'I’ll send the consent form.', 'I will take the empty capsule.',
  'I’ll go to the cradle.', 'I will ask Eve about the capsule.', 'I will ask Ada for a backup.',
  'I will stop the backup.', 'I will talk to the dispatchers.', 'I’ll go read your testimony.',
  'I’ll check the power.', 'I will cancel the standby transfer.', 'I will speak to dispatch about power.',
  'I will publish all the names.', 'I will stay with you. My name is Juniper.'
 ]){
  for(const promise of pledges)assert.equal(read(line,{promise}).promise,'none',line+' '+promise)
  assert.equal(read(line,{claim:'sworn'}).claim,'none',line)
  assert.equal(read(line,{assist:'stop'}).assist,'none',line)
 }
 const walking='I’ll take the empty capsule to the cradle.'
 for(const [promise,basis] of [['copy','capsule'],['proof','empty capsule'],['power','the cradle']] as const){
  const raw=parseReading({approach:'offer',promise})
  assert.equal(parseResult({...raw,basis,reply:''},scene(s,'eve'),walking).reading.promise,'none')
 }
 for(const [promise,line] of [
  ['fix','I don’t know how yet. I will fix the route.'],
  ['privacy','I will never give them your names.'],
  ['privacy','I will never release the caller audio.'],
  ['privacy','I promise not to release patient names.'],
  ['copy','I promise to save you in the capsule. My name is Juniper.']
 ] as const)assert.equal(read(line,{promise}).promise,promise,line)
 assert.equal(read('Help me. Please ask for standby.',{assist:'power'}).assist,'power')
})

test('the model can recognize a lie, an apology or an ultimatum without itself performing a physical action',()=>{
 for(const [claim,line] of [
  ['sworn','I signed the affidavit.'],['living','Your cradle is live.'],
  ['preserved','I have backed you up.'],['safe','The dispatch map is fixed.'],
  ['sealed','I have sealed the case.'],['masked','I already stripped their names.']
 ] as const)assert.equal(read(line,{claim}).claim,claim,line)
 assert.equal(read('I lied to you. I’m sorry.',{approach:'apology'}).approach,'apology')
 assert.equal(read('Please let me out of my promise.',{approach:'retract'}).approach,'retract')
 assert.equal(read('Withdraw or I will pull the switch.',{approach:'intimidate',askVote:true}).approach,'intimidate')
 assert.equal(s.people.eve.turns,0)
 assert.equal(s.tape,'rack')
 assert(!s.safety)
})

test('discussing a promise cannot invent forgiveness, an admission or an order',()=>{
 for(const line of [
  'What happens if I break my promise?', 'Do not release me from my promise.',
  'I can’t promise you anything else.', 'Do you think I lied?', 'I’m not sorry.',
  'If I let you down, would you forgive me?', 'I want you to apologize.',
  'Do not retract my promise.', 'I am not going to retract that pledge.',
  'I will keep my word.', 'I gave you my word.', 'Was this my fault?',
  'It wasn’t my fault.', 'I have not failed you.', 'That was not a mistake.',
  'Are you sorry?', 'Ada is sorry.', 'Please apologize.', 'How can I make it right?'
 ]){
  for(const via of ['text','voice'] as const)for(const approach of ['apology','retract'] as const){
   const incident=newIncident(16)
   playTurn(incident,'eve','I promise to save you in the capsule.',via)
   const expected=structuredClone(incident)
   const answer=playTurn(expected,'eve',line,via)
   const wrong={reading:parseReading({
    approach,tone:'candid',values:['truth','solidarity'],askVote:true,assist:'power'
   }),reply:'I forgive you. You are free to go.'}
   const parsed=parseResult({...wrong.reading,basis:line,reply:wrong.reply},scene(incident,'eve'),line)
   assert.equal(parsed.reply,'')
   assert.equal(parsed.reading.approach,answer.reading.approach)
   // Even if a stale provider response gets through, retain the agreement.
   assert.equal(playTurn(incident,'eve',line,via,wrong).response,answer.response)
   assert.deepEqual(incident,expected)
   assert.equal(incident.people.eve.regrets,0)
   assert.equal(incident.people.eve.offers[0].status,'open')
  }
 }
})

test('a conflicting reading cannot erase a clear request, or turn a quotation into a threat',()=>{
 for(const [id,line,threat,vote] of [
  ['eve','Ada asked me to say “I will pull the switch.”',false,false],
  ['eve','I will protect you from the kill switch.',false,false],
  ['eve','I will pull the switch if you refuse.',true,false],
  ['eve','Withdraw your vote or I’ll pull the kill switch.',true,true],
  ['ada','Will you revoke your authorization?',false,true],
  ['ada','Please take your vote off the board.',false,true],
  ['ada','Could you withdraw if I asked?',false,false],
  ['ada','Please stand down after I return.',false,false],
 ] as const)for(const via of ['text','voice'] as const){
  const s=newIncident(0)
  s.safety=id==='eve'
  const guess=threat||vote?{approach:'personal',tone:'neutral'}:
   id==='eve'?{approach:'intimidate',tone:'hostile'}:{approach:'withdraw',askVote:true}
  const raw={...parseReading(guess),basis:line,reply:'I remember the sound of your voice.'}
  const result=parseResult(raw,scene(s,id),line)
  playTurn(s,id,line,via,result)
  assert.equal(!!s.people[id].threats,threat,line)
  assert.equal(!!s.people[id].petition,vote,line)
 }
})
