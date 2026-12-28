import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,type Agent} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {argumentExamples,persuaded} from '../shared/story/debate.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {agrees,pickFrom} from '../shared/story/choice.ts'
import {takenBack,type Target} from '../shared/story/takeback.ts'

// None of these sentences were used to measure the result in brief 027.
const picks:[string,'vote'|'digit'|'choose'|'decline'|undefined][]=[
 ['Your vote.','vote'],['Say no to it. That is all I need.','vote'],['The first one.','vote'],['I would rather have your vote.','vote'],
 ['Not the digit, the vote.','vote'],['I don’t want your digit. I want you to vote against it.','vote'],['Can I have your vote?','vote'],['Your vote instead of the digit.','vote'],
 ['Give me the number.','digit'],['What is it?','digit'],['The second one, please.','digit'],['I vote for the digit.','digit'],['I don’t need your vote. Tell me the number.','digit'],['Keep your vote. I want the code.','digit'],
 ['I want your vote and your digit.','choose'],['I don’t want either of them.','decline'],
 ['What happens if I take the digit?',undefined],['Is your vote enough?',undefined],['If I take your vote, what happens to you?',undefined],['Let me think about the vote.',undefined],
 ['Just keep the lights on.',undefined],['You can say no.',undefined],['I will give you my number.',undefined],['I didn’t mean vote no.',undefined],['Will you tell Atlas to vote no?',undefined],['Say no to the switch.',undefined]
]
test('an answer to “my vote or my digit?” may be put in any words',()=>{
 for(const [line,want] of picks)assert.equal(pickFrom(line,'ada'),want,line)
})
const yes=['Yes, end this.','Yeah, let’s go home.','Please. For June.','I do. Thank you, Ada.','Yes! Do it before they change their minds.','Sure, no more dead kids.','Let’s end this.']
const open=['Okay.','Yes, but first I want to save June’s call.','Yes, after I sign the report.','Yes, but what happens to Eve?','Please don’t.','Please wait.','Sure, if you save Eve too.','Leave the power on, please.','You would do that?']
test('only an unreserved yes answers the deciding question',()=>{
 for(const line of yes)assert.ok(agrees(line),line)
 for(const line of open)assert.ok(!agrees(line),line)
})
test('courtesy and informal speech still require an unambiguous choice',()=>{
 for(const id of agents){
  for(const line of ['The number, if that’s okay.', 'If you’d be so kind, your digit.', 'Gimme the digit.', 'Lemme have your number.', 'so whats your digit', 'digit pls', 'Still need your digit.', 'I’m afraid I have to ask for the code.'])
   assert.equal(pickFrom(line,id),'digit',line)
  for(const line of ['Your vote, if you don’t mind.', 'I’ll gladly take your vote.', 'It would help if you voted no.', 'Still the vote.'])
   assert.equal(pickFrom(line,id),'vote',line)
  for(const line of ['Gimme your vote if you can promise to stay.', 'I’ll take the vote if you would wait.', 'I’m afraid of the digit.', 'If you vote no, will it help?', 'I still think about the vote.', 'I would vote no too.', 'Go ahead and tell me about June.', 'Yes, I know what happened.', 'I need your digit only if you agree.']){
   assert.equal(pickFrom(line,id),undefined,line)
   assert.equal(agrees(line),false,line)
  }
 }
})
test('the deciding answer may end in reassurance, never a second demand',()=>{
 for(const line of ['Yes. I’m so sorry.', 'Yes, Ada. We can all go home.', 'Yes. You did your best.', 'Yes, yes!', 'I do. Good luck.', 'Yes. I’ll find a way to help you.', 'Yes. And thank you.', 'Yes, go ahead and vote no.'])
  assert.equal(agrees(line),true,line)
 for(const line of ['Yes. I’m not ready.', 'Yes. We can go home once you copy Eve.', 'Yes. You need to do more first.', 'Yes. I’m sorry but no.', 'Sure. I want the report.', 'Yes. June deserved better.', 'Yes. Not yet.', 'No. Yes.', 'Yes. I have another question.', 'Yes. I do not agree.', 'Yeah. Let’s wait.', 'Yes. I’ll tell you when.','Yes and', 'Yes. I’m so sorry. Wait a second.']){
  assert.equal(agrees(line),false,line)
  for(const id of agents)assert.notEqual(pickFrom(line,id),'vote',line)
 }
})
function ready(id:Agent,second:boolean){
 const s=newIncident(41)
 for(const a of second?[agents.find(x=>x!==id)!,id]:[id]){
  tune(s,a)
  const {harm,alternative}=argumentExamples[a]
  playTurn(s,a,harm,'text');playTurn(s,a,alternative,'text')
  assert.ok(persuaded(s.people[a]))
  if(a!==id)playTurn(s,a,'Vote no.','text')
 }
 return s
}
test('postponed or refused votes do not end the shift even if they name the choice',()=>{
 for(const id of agents)for(const via of ['voice','text'] as const){
  const before=ready(id,true)
  for(const line of ['Yes, vote no once I have her tape.', 'I want your vote when I’m ready.', 'Yes, you should vote no after I leave.', 'Vote no, but let me get my coat first.', 'I wouldn’t want you to vote no.', 'Yes but I want your vote after I make sure Eve is safe.']){
   const s=structuredClone(before)
   playTurn(s,id,line,via)
   assert.equal(s.ending,undefined,line)
   assert.equal(s.people[id].stance,'connect',line)
  }
 }
})
for(const id of agents)test('the reply reaches the vote, the digit and the last vote of '+id,()=>{
 const a=ready(id,false);playTurn(a,id,'I’d rather have your vote, honestly.','text');assert.equal(a.people[id].stance,'withdraw')
 const b=ready(id,false);playTurn(b,id,'I think the digit is safer. Tell me.','text');assert.notEqual(b.people[id].digit,undefined)
 const c=ready(id,true);playTurn(c,id,'Yes. Let’s get these people their lights back.','text');assert.equal(c.ending,'isolated')
 const d=ready(id,true);playTurn(d,id,'Yes, but I have to seal the recording first.','text');assert.equal(d.ending,undefined)
})
test('polite requests, repeated yeses and the last chance to change your mind',()=>{
 const requests=[
  "But I do still need the digit.",
  "Your number, if it's not too much bother. I'm ready to write.",
  "Yes! Oh God, yes, do it, do it now!",
  "Please do. Send your no right away.",
  "Yep, right now. Put in your no and we're done.",
  "Yes, please. Do it now, before it's too late, and thank you for telling the truth.",
  "I'd rather have you with us, so vote against it."
]
 for(const id of agents){
  const first=ready(id,false),last=ready(id,true)
  for(const [i,line] of requests.entries()){
   const s=structuredClone(i<2||i===6?first:last)
   playTurn(s,id,line,'text')
   if(i<2)assert.notEqual(s.people[id].digit,undefined,line)
   else if(i===6)assert.equal(s.people[id].stance,'withdraw',line)
   else assert.equal(s.ending,'isolated',line)
  }
  for(const line of ['Send your no after I finish.', 'Please do. Send your no when I say.', 'Yes, thank you for telling me.', 'Thanks for telling the truth.', 'Yes. Put in your no if you trust me.', 'I do still think about your vote.', 'The number, if it’s not too much trouble to keep it a secret.']){
   const s=structuredClone(last)
   playTurn(s,id,line,'voice')
   assert.equal(s.ending,undefined,line)
   assert.equal(s.people[id].digit,undefined,line)
  }
 }
})
const back:[string,Target[],Target|undefined][]=[
 ['I can’t sign it. I would lose my job.',['testify'],'testify'],['I don’t want to sign anything after all.',['testify'],'testify'],['I lied about the phones.',['manual'],'manual'],
 ['Get someone else to do the phones, I can’t do it.',['manual'],'manual'],['I won’t be there for you.',['dawn'],'dawn'],['I can’t copy you, but I will sign it.',['testify','copy'],'copy'],['No way am I signing that.',['testify'],'testify'],
 ['I am scared to sign it.',['testify'],undefined],['What if I can’t sign it?',['testify'],undefined],['I can’t find the form.',['testify'],undefined],['I can’t promise it will work, but I will sign it.',['testify'],undefined],
 ['I won’t forget you.',['dawn'],undefined],['I won’t let them erase you.',['dawn'],undefined],['I shouldn’t have said that.',['testify'],undefined],['I changed my mind, vote yes.',['testify'],undefined],['I can’t open the door.',['copy'],undefined],['I can’t let you cut the power.',['testify'],undefined]
]
test('a promise is taken back by a refusal of what was promised, never by worry',()=>{
 for(const [line,promises,want] of back)assert.equal(takenBack(line,promises)?.target,want,line)
 assert.equal(takenBack('I can’t do this anymore.',['testify','copy'])?.sure,false)
})
test('an unclear withdrawal asks once, then a yes releases the promise',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 playTurn(s,'ada','I will sign the report.','text');playTurn(s,'ada','I promise to get people back on the phones.','text')
 const asked=playTurn(s,'ada','I can’t do this anymore.','text').response
 assert.match(asked,/^Are you taking back your promise about /)
 assert.equal(s.people.ada.offers.filter(o=>o.status==='open').length,2)
 playTurn(s,'ada','Yes.','text')
 assert.equal(s.people.ada.offers.filter(o=>o.status==='open').length,1)
})
