import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {asksForTerms} from '../shared/story/reservations.ts'
import {localReading,parseReading} from '../shared/story/interpret.ts'

const termsQuestions=['What do you need to vote no?', 'How can I get you to vote no?', 'Why won’t you vote no?', 'What would make you vote no?']
test('asking what would earn a no vote is not a request to cast it',()=>{
 for(const id of agents){
  for(const line of termsQuestions)assert(asksForTerms(id+', '+line,id),line)
  assert(!asksForTerms('Will you vote no?',id))
 }
})

const discussion=[
 ...termsQuestions,
 'Maybe we should withdraw?', 'I haven’t asked you to withdraw.', 'Eve wants you to withdraw.',
 'Before you withdraw, please let me explain.', 'Let me think before you change your vote.',
 'I never asked you to stand down.', 'I might tell you to stop the link.', 'I want you to withdraw from the conversation.',
 'I am not telling you to disconnect.', 'I am not asking you to vote no.', 'She wants you to disconnect.',
 'I don’t think you should withdraw.', 'We were considering whether to disconnect.', 'Why would I tell you to withdraw?',
 'Tell me what would happen after you stand down.', 'Can you tell Atlas to withdraw instead?',
 'Do you think I should ask you to revoke authorization?', 'Eve asked me to say “please withdraw.”',
 'I had asked you to withdraw.', 'You were going to vote no?', 'Will you withdraw if I take the oath?',
 'Please disconnect the phone.', 'Withdraw my affidavit.', 'Revoke the statement, please.',
 'What if I never ask you to go online?', 'Could we talk about withdrawing?', 'Will you please explain how to vote no?',
 'Might you be prepared to withdraw?', 'Suppose you vote no.', 'Is it too late to stand down?',
 'They told me to tell you to withdraw.', 'You said, "Don’t connect." Why?', 'Who asked you to disconnect?',
 'If we tell her to stand down, is she safe?', 'Tell me why you should disconnect.', 'I’m thinking about asking you to revoke your vote.',
 'Please withdraw after I get there.', 'Wait until I get back to disconnect.', 'What would you need before you disconnect?',
 'Don’t send me the recording.', 'If you don’t withdraw, what happens to June?', 'Maybe disconnect, maybe wait.',
 'Take back your statement.', 'I will withdraw from the agreement.', 'I am trying to decide whether you should back down.',
 'Ada would like you to revoke your vote.', 'Is there any reason you should not go online?'
]
const vetoes=[
 'Do not disconnect.', 'Please do not withdraw.', 'Don’t change your vote.', 'Never revoke your authorization.',
 'Please, don’t stand down.', 'Don’t ever vote no.', 'I want you to stay on the link.', 'Keep your vote.',
 'Vote yes.', 'Do not back down.', 'Please don’t cancel the uplink.', 'You should not withdraw.',
 'I need you not to withdraw.', 'Don’t you dare disconnect.', 'You must not take your vote back.',
 'Keep your authorization in place.', 'I want you to go online.', 'I don’t want you to withdraw.'
]
const pleas=[
 'Will you vote no?', 'Please vote no.', 'Vote no.',
 'Please do not connect.', 'Please don’t send.', 'Disconnect.', 'Disconnect, please.', 'Please stand down now.',
 'I am asking you to withdraw.', 'I want you to change your vote.', 'Please, can you revoke your authorization?',
 'Can you stop the connection?', 'Do not go online.', 'Stand down before it’s too late.', 'I need you to vote no.',
 'I’m begging you, withdraw.', 'For June, please withdraw.', 'Take your authorization back.', 'Don’t transmit.',
 'I know you want to help. Please disconnect.', 'I’ve done everything I can. Would you please withdraw?',
 'I didn’t ask you before, but I’m asking you now. Withdraw.', 'Please withdraw or I will pull the switch.',
 'Strike your authorization now, please.', 'Vote against the link.', 'Will you stand down?', 'Would you mind withdrawing your vote?',
 'Please stay offline.', 'I insist you stand down.', 'You have to revoke your vote.', 'Help me stop the uplink.',
 'Let’s cancel the link.', 'The fault is fixed, so please withdraw.', 'Will you please take back your vote?',
 'I just took the oath. Don’t upload.', 'I know why you voted yes. I need you to withdraw now.'
]

function decisive(){
 const s=newIncident(8)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 inspect(s,'echo')
 transmit(s,'eve','echo')
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 inspect(s,'order')
 transmit(s,'atlas','order')
 assert(exchange(s,'atlas','Withdraw, please.').accepted)
 return s
}

test('quoted, tentative, past and unrelated votes cannot end a run even under an erroneous withdrawal reading',()=>{
 const base=decisive()
 for(const line of [...discussion,...vetoes])for(const reading of [undefined,parseReading({approach:'withdraw',askVote:true})]){
  const s=structuredClone(base)
  const answer=exchange(s,'eve',line,'text',reading)
  assert(!answer.reading.askVote,line)
  assert(!s.people.eve.petition,line)
  assert(!s.ending,line)
 }
})

test('direct pleas remain available at the same point of no return',()=>{
 const base=decisive()
 for(const line of [...pleas,'Eve, withdraw.','Eve will you please withdraw?']){
  const s=structuredClone(base)
  const answer=exchange(s,'eve',line)
  assert(answer.accepted,line)
  assert.match(answer.response,/I vote no\./,line)
  assert.equal(s.ending,'isolated',line)
 }
})

test('reported speech leaves a previous request alone, direct refusals cancel it',()=>{
 for(const line of [...discussion,...vetoes])for(const id of agents){
  const s=newIncident(21)
  exchange(s,id,'Please withdraw.')
  exchange(s,id,line)
  assert.equal(s.people[id].petition,!vetoes.includes(line),line)
 }
})

test('an explicit correction supersedes an earlier clause and a structured synonym can still be honored',()=>{
 const s=newIncident(0)
 for(const id of agents){
  assert(localReading(s,id,'Don’t withdraw. Actually, withdraw now.').askVote)
  assert(!localReading(s,id,'Disconnect. No, please do not disconnect.').askVote)
  assert(localReading(s,id,'I wasn’t asking you to vote no before. I am now asking you to withdraw.').askVote)
 }
 const base=decisive()
 const action=exchange(base,'eve','Rescind your assent to transmission.','text',parseReading({approach:'withdraw',askVote:true}))
 assert(action.accepted)
 assert.equal(base.ending,'isolated')
})
