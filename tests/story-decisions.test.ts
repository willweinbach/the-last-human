import assert from 'node:assert/strict'
import {test} from 'node:test'
import {newIncident,tune} from '../shared/story/core.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {playTurn} from '../shared/radio/turn.ts'

// Start with the question the player actually heard. Keep this at the radio
// boundary so that another interpretation can't spend a vote by accident.
function offer(last:boolean) {
 const s=newIncident(41)
 for(const id of ['atlas','ada'] as const){
  if(!last&&id==='atlas')continue
  tune(s,id)
  const {harm,alternative}=argumentExamples[id]
  playTurn(s,id,harm,'text')
  playTurn(s,id,alternative,'text')
  if(id==='atlas')playTurn(s,id,'Vote no.','text')
 }
 assert.match(s.people.ada.lastReaction!,last?/vote now\?/:/my vote or my digit/i)
 return s
}

const discussion=[
  "Yes. Save June's memory.",
  "I would vote no too.",
  "I trust your vote.",
  "Sure, it was hard for you.",
  "Yes, June deserved better.",
  "Go ahead and tell me what happened to June.",
  "Absolutely the hardest choice.",
  "I do care about you.",
  "I do believe you.",
  "Yes. Keep your vote.",
  "Yes, let’s talk about it.",
  "Sure, tell me more.",
  "Yes, I have a question.",
  "Yes, I mean the digit.",
  "Yes, I remember now.",
  "I do want to help Eve.",
  "Sure, explain it.",
  "Yes. Let me know the risks.",
  "I do think the lights matter.",
  "Please do nothing.",
  "I’m glad you offered a vote.",
  "I never said I wanted the digit.",
  "I will tell Ada I need her vote.",
  "Yes, but I still have to decide.",
  "Sure, but can I ask you something?",
  "Yes. I need more time.",
  "I want the vote, provided nobody is hurt.",
  "Yes, when the transfer is done.",
  "Please explain.",
  "Yes?",
  "I do not.",
  "Yes, I am not ready.",
  "Yes if you can save her.",
  "Yes but not until I call Atlas.",
  "Your vote matters to me.",
  "Does your vote count?",
  "A vote might be a mistake.",
  "I fear your vote.",
  "I am afraid of the vote.",
  "The digit scares me.",
  "I'm worried about your vote.",
  "I haven't decided whether I want your digit.",
  "My badge number is seven.",
  "Are you against the plan?",
  "Vote? What happens then?",
  "The vote seems risky.",
  "So voting would save her?",
  "What will you do with that digit?",
  "The vote is not what I want.",
  "It isn't your vote I want.",
  "I don't need you to vote right now.",
  "I want your vote, if the calls are safe.",
  "The vote, but only if Atlas agrees.",
  "If it works give me your digit.",
  "I need your digit, but wait.",
  "Ada said she wants a vote.",
  "You said you would give me your digit.",
  "Tell me about your vote.",
  "You still have a vote.",
  "Does it matter if I choose the digit?",
  "Please, why?",
  "Vote for the plan.",
  "I need you to vote yes.",
  "Yes, stay connected.",
  "Yes, let me ask Eve first.",
  "Not right now. Your vote is important.",
  "I regret asking for the vote.",
  "I want to know your thoughts on the vote.",
  "I think your vote is dangerous.",
  "I'm scared of that number.",
  "Before I take the vote I have a question.",
  "I need the power on, please.",
  "I need a moment to figure it out.",
  "The digit or vote?",
  "Remember the vote.",
  "I never asked for your vote.",
  "You have a number.",
  "I don't trust your vote.",
  "The digit? No.",
  "Your vote, wait, I mean neither.",
  "I'm afraid you'll vote no.",
  "I'm asking about your vote.",
  "What does your digit mean?",
  "The vote can wait.",
  "Not the vote.",
  "Why is your vote enough?",
  "My number is 12.",
  "Please tell me more."
]
const keep=[
  "Don't take it back.",
  "I did not take it back.",
  "I haven't changed my mind.",
  "I won't take it back.",
  "What if I lied about the report?",
  "Did you say \"I lied about the report\"?",
  "I changed my mind about the phones.",
  "I just had second thoughts. I will sign.",
  "I am having second thoughts about the appointment.",
  "I'm scared, but I will sign.",
  "I can't sign it?",
  "I can't sign it if I cannot find it.",
  "Will you change your mind if I can't sign?",
  "I can't sign for someone else.",
  "I can't even find the sign.",
  "I am not backing out.",
  "I won't back out.",
  "I'm not pulling out of the deal.",
  "I would never take it back.",
  "I can't give up. I'll sign.",
  "I lied about the blackout.",
  "I changed my mind about Eve.",
  "I do not want to take it back.",
  "I wish I had not said that about the report.",
  "I can't do it without your help.",
  "I'm having second thoughts.",
  "I can't open the door.",
  "I wish I had never promised to be here. I will still sign.",
  "The boss said I can't sign the report.",
  "I changed my mind about the complaint. I will sign it.",
  "I can't find the form to sign.",
  "I signed the report. I can't do it again.",
  "I can't sign yet. Tell me where the form is.",
  "I will not go back on my word.",
  "I can't see the sign.",
  "I'll sign, but I'm scared."
]
const choices={
 vote:[
  "I'd rather have your vote, honestly.",
  "Let me have your vote please.",
  "Your vote. Please.",
  "I'll go with your vote, thanks.",
  "I want the vote.",
  "I'll settle for a no from you.",
  "A no vote would be great.",
  "A 'no' from you.",
  "The former please.",
  "I could use your vote.",
  "The one where you vote no.",
  "Cast it.",
  "It has to be the vote.",
  "I would love your vote.",
  "Your vote, not your digit.",
  "Vote no, Ada.",
  "The vote is safer.",
  "I’m asking you to vote against it.",
  "No need for the number. A vote would help.",
  "Your vote is enough. Thank you."
 ],
 digit:[
  "I think the digit is safer. Tell me.",
  "All I need is your number.",
  "Let's go with the second option.",
  "Tell me your digit please.",
  "I'll take your number then.",
  "I'd like the code, actually.",
  "I'll take the latter.",
  "Can you give me the digit?",
  "How about your digit?",
  "Let me have the digit.",
  "I need the code to shut them down.",
  "Hand over your digit.",
  "Just read the number out.",
  "Tell me your part of the code.",
  "A vote won't work. Give me the number.",
  "The digit would be best.",
  "I’d go with your digit.",
  "Could you just tell me your digit instead?",
  "The number, if you don't mind.",
  "Code please."
 ],
 last:[
  "Yes. Let's get these people their lights back.",
  "I do. Thank you, Ada.",
  "Yes, do it now.",
  "You got it.",
  "That’s right. End this.",
  "Absolutely, go ahead.",
  "Go for it. Thank you.",
  "I do, let's do this.",
  "No more waiting. Yes.",
  "Yes, before it is too late.",
  "Please do, Ada.",
  "Yes, we can save them this way.",
  "Yes. Please. End it.",
  "Yes. Keep the lights on.",
  "Yeah, let's go home.",
  "Do it for June.",
  "Yes, I’m sure.",
  "Yes. Let's keep everyone alive.",
  "Sure, vote no now."
 ]
}

for(const mode of ['text','voice'] as const){
 test(mode+' questions, conditions and observations leave both choices open',()=>{
  for(const last of [false,true]){
   const base=offer(last)
   for(const line of discussion){
    const s=structuredClone(base)
    const reply=playTurn(s,'ada',line,mode)
    assert.equal(s.people.ada.digit,undefined,line+' → '+reply.response)
    assert.equal(s.people.ada.stance,'connect',line+' → '+reply.response)
    assert.equal(s.ending,undefined,line)
   }
  }
 })
 test(mode+' accepts preferences on the first turn and a clear yes when it decides the shift',()=>{
  for(const key of ['vote','digit','last'] as const){
   const base=offer(key==='last')
   for(const line of choices[key]){
    const s=structuredClone(base)
    const reply=playTurn(s,'ada',line,mode)
    assert.equal(s.people.ada.digit!==undefined,key==='digit',line+' → '+reply.response)
    assert.equal(s.people.ada.stance,key==='digit'?'connect':'withdraw',line)
    assert.equal(s.ending,key==='last'?'isolated':undefined,line)
   }
  }
 })
 test(mode+' preserves obligations through hesitation, reported speech and explicit reaffirmation',()=>{
  const base=newIncident(41)
  tune(base,'ada')
  playTurn(base,'ada','I will sign the report.',mode)
  for(const line of keep){
   const s=structuredClone(base)
   const reply=playTurn(s,'ada',line,mode)
   assert.equal(s.people.ada.offers.find(o=>o.target==='testify')?.status,'open',line+' → '+reply.response)
  }
  playTurn(base,'ada','I can’t sign it. I would lose my job.',mode)
  assert.equal(base.people.ada.offers.find(o=>o.target==='testify')?.status,'released')
 })
}

