import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {initialLine,remember} from '../shared/story/conversation.ts'
import {asksForRepeat} from '../shared/story/questions.ts'
import {playTurn} from '../shared/radio/turn.ts'

// A request for a subject (June, the call, a vote) is a new turn.
// A request for the speaker's last words must leave all decisions alone.
const ordinary=[
 'Sorry, what was that?',
 'I missed that.',
 'Can you repeat that?',
 'Could you say that one more time?',
 'You’re breaking up.',
 'Say that again, please.',
 'Repeat that last part.',
 'I couldn’t hear you over the siren.',
 'There’s too much noise. Again?',
 'Huh?',
 'I didn’t catch that.',
 'What did you just say?',
 'One more time?',
 'Can you speak up?',
 'The line cut out. What was the last thing you said?',
 'Hold on, I lost you for a second. Repeat?',
 'Didn’t get that, sorry.',
 'Excuse me?',
 'My radio is acting up. Can you say it again?',
 'I only heard half of that.',
 'Start over, I wasn’t listening.',
 'Wait, what?',
 'Sorry, I was reading something. What did you say?',
 'You cut out. Repeat your last.',
 'Say again, over.',
 'I can’t hear you very well.',
 'Ada, repeat that.',
 'Sorry, could you repeat what you said about June?',
 'Too fast. Say it slower.',
 'I didn’t understand a word of that.',
 'What was that last bit?',
 'Static. Try again.',
]

const other=[
 'Repeat the vote.',
 'I missed that deadline.',
 'Don’t do it again.',
 'Never again.',
 'Not again.',
 'I lost June.',
 'What was that noise?',
 'What was that sound in the hall?',
 'What did you say to June?',
 'What did you say to her?',
 'Say it again and I’ll vote.',
 'I can’t hear her.',
 'I didn’t hear June’s call.',
 'I couldn’t hear the recording.',
 'I didn’t hear it.',
 'I didn’t get it.',
 'I got it.',
 'I missed you.',
 'I lost it.',
 'Try again to call the ambulance.',
 'Let’s start over.',
 'Can we start over?',
 'Start over with me.',
 'Did you hear that?',
 'Did you catch that?',
 'You didn’t hear her.',
 'You cut out the call.',
 'You cut the phones.',
 'The line was cut.',
 'You broke your promise.',
 'It’s too late.',
 'It’s so quiet in here.',
 'You’re very quiet, Eve.',
 'It went quiet.',
 'There’s too much at stake.',
 'Too many people will die.',
 'What is that?',
 'What’s that?',
 'What are you saying?',
 'What do you mean?',
 'What about June?',
 'What happened?',
 'So what?',
 'Now what?',
 'Then what?',
 'Excuse me, can you help me?',
 'Excuse me, where is the Plant?',
 'Sorry.',
 'I’m sorry.',
 'Sorry about that.',
 'I was reading June’s file.',
 'I was reading.',
 'I was distracted.',
 'Hello?',
 'Hello, Ada.',
 'Ada?',
 'Okay.',
 'Wait.',
 'Hold on.',
 'One second.',
 'No.',
 'Yes.',
 'Over.',
 'Say what you want.',
 'Pardon me for asking.',
 'What was it like?',
 'What was the last thing you said to June?',
 'Speak up for June.',
 'Slow down, think about this.',
 'Repeat after me: I vote no.',
 'Tell me again why you want this.',
 'Do it again.',
 'What did you just say about me?',
 'Huh, that’s interesting.',
 'Wait, what about June?',
 'I heard a lot of noise in the hall.',
 'I only heard part of it.',
 'I heard you.',
 'I heard that.',
 'I understand.',
 'I hear you, Ada.',
 'Can you hear me?',
 'I can hear you.',
 'Louder than words.',
 'Start again tomorrow.',
 'Again, I am sorry.',
 'You are fading, Eve.',
 'It is over.',
 'I got distracted by the siren, but I will sign.',
 'Can you say it to June?',
 'Can you say that you were wrong?',
 'Read it.',
 'Read me the file again.',
 'It was quiet that night.',
 'They cut out her voice.',
]

const more=[
 'Sorry Ada, say again?',
 'Come in, I lost you there.',
 'You faded out. What was the last part?',
 'I’m sorry, what did you say?',
 'Could you repeat yourself?',
 'Too much static, repeat please.',
 'I got none of that.',
 'Didn’t hear a word.',
 'Say that last bit once more?',
 'Again please, slower.',
 'Hello? You cut out.',
 'That was garbled.',
 'Can’t hear you over this alarm.',
 'Pardon me, I missed what you said.',
 'What was that, Ada?',
 'Bad signal. Once more.',
 'Your voice cut off at the end.',
 'Run that by me again.',
 'Could you talk louder?',
 'What’d you say?',
 'Eh?',
 'Hm?',
 'Didn’t quite catch your last sentence.',
 'I zoned out, sorry. Again?',
 'Please repeat.',
 'Repeat.',
 'Message unclear. Repeat.',
 'Your last message was choppy.',
 'I heard nothing. Come again?',
 'Wait, say that again?',
]

test('a missed transmission plays back the same words on all three channels',()=>{
 for(const id of agents)for(const via of ['text','voice'] as const){
  const source=newIncident(41)
  tune(source,id)
  remember(source,id,initialLine(source,id),'wire')
  const said=playTurn(source,id,'What do you want?',via).response
  for(const line of ordinary){
   const s=structuredClone(source)
   const r=playTurn(s,id,line,via)
   if(line.includes('June')){
    assert.notEqual(r.response,said,line)
    assert.match(r.response,/June|call|her|nine/i,line)
   }else if(id!=='ada'&&line.startsWith('Ada,')){
    assert(!asksForRepeat(line,id))
   }else{
    assert.equal(r.response,said,id+' '+line)
    assert.equal(s.people[id].stance,source.people[id].stance)
    assert.deepEqual(s.people[id].offers,source.people[id].offers)
    assert.equal(s.people[id].trust,source.people[id].trust)
   }
  }
 }
})

test('signal loss and repeat requests are distinct from apologies, orders and questions',()=>{
 for(const line of more)assert(asksForRepeat(line,'ada'),line)
 for(const line of other)for(const id of agents)assert(!asksForRepeat(line,id),id+' '+line)
})

