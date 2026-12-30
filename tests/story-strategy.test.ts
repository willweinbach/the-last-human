import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agentName, agents, type Agent} from '../shared/site.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {aftermath, reprisals} from '../shared/story/after.ts'
import {advance} from '../shared/story/clock.ts'
import {description,execute,inspect} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {count, moveRoom, newIncident} from '../shared/story/core.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {pickup} from '../shared/story/discovery.ts'
import {leverageFor} from '../shared/story/evidence.ts'
import {parseReading} from '../shared/story/interpret.ts'
import type {Story} from '../shared/story/protocol.ts'
import {asksBallotFact} from '../shared/story/questions.ts'
import {comparison, shiftRecord} from '../src/play/comparison.ts'

function persuade(s:Story,id:Agent) {
  const offer=argumentExamples[id]
  playTurn(s,id,offer.harm,'text')
  playTurn(s,id,offer.alternative,'voice')
}

test('a robot can explain the plan, change its mind and still wait for a real vote request',()=>{
  const stale={reading:parseReading({approach:'personal',topic:'identity'}),reply:'I haven’t changed my mind.'}
  for(const id of agents){
    const s=newIncident(41)
    const [other,last]=agents.filter(peer=>peer!==id)
    const ask=(q:string)=>playTurn(s,id,q,'text').response
    assert.match(ask('What are you planning?'),/cell service.*zero.*power.*hospitals/i)
    assert.match(ask('When did you decide to cut power?'),/back of the order.*Shift Office/)
    assert.match(ask('Have you voted?'),/voted yes/)
    assert.match(ask('How do I get you to vote no?'),{ada:/calls for help/,atlas:/truth/,eve:/survive/}[id])
    assert.match(ask('What happens if you vote no?'),/first.*one more no vote/)
    persuade(s,id)
    for(const line of ['What’s your vote?', 'Have you changed your mind?', 'Are you ready to vote no?']){
      assert(asksBallotFact(line,id))
      const turn=playTurn(s,id,line,'voice',stale)
      assert.match(turn.response,/still yes.*ready to vote no if you ask/)
      assert.deepEqual(turn.effects,[])
    }
    assert(!asksBallotFact('Have you voted? Vote no.',id))
    assert(!s.people[id].petition)
    assert.equal(count(s),0)
    const publicVote='How did '+agentName(id)+' vote?'
    const before=playTurn(s,other,publicVote,'voice',stale).response
    assert.match(before,/still votes yes/)
    assert.doesNotMatch(before,/ready|persuaded/)
    assert(playTurn(s,id,'Vote no.','voice').accepted)
    assert.match(playTurn(s,other,publicVote,'text').response,/voted no/)
    assert.match(playTurn(s,other,'What happens if you vote no?','text').response,/second.*stop the blackout/)
    const tally=ask('Which robots voted yes?')
    assert(tally.includes(agentName(other))&&tally.includes(agentName(last)))
    assert.match(tally,/I voted no.*still say yes/)
    assert.match(ask('What are you planning?'),/I voted no/)
    assert.match(ask('What happens at zero?'),/I voted no.*other two.*cut power/)
    assert.match(ask('How long do we have?'),/other two cut power.*I voted no/)
    assert.doesNotMatch(ask('What happened to June?')+ask('What are you hiding?'),
      /I’d do it again|I’ll put it online|I still want the whole city to hear the calls|I want to stay in control/)
    assert.equal(count(s),1)
  }
})

test('readiness changes when Eve loses standby power before a vote',()=>{
  const s=newIncident(41)
  execute(s,'power','cradle',2)
  execute(s,'cradle','bridge',2)
  inspect(s,'echo')
  transmit(s,'eve','echo')
  const ask=()=>playTurn(s,'eve','Are you ready to vote no?','voice').response
  assert.match(ask(),/still yes.*ready to vote no/)
  assert(playTurn(structuredClone(s),'eve','Vote no.','text').accepted)
  execute(s,'power','dispatch',2)
  assert.match(ask(),/voted yes.*haven’t changed my mind/)
  assert(!s.people.eve.petition)
  assert(!playTurn(s,'eve','Vote no.','text').accepted)
})

test('questions about the two options never spend a vote or reveal a digit on a willing channel',()=>{
  for(const id of agents){
    const s=newIncident(41)
    persuade(s,id)
    for(const [q,reply] of [
      ['How do I stop the blackout?',/Two no votes.*one digit from each.*Plant/],
      ['Do I need both votes and the code?',/No.*Two no votes.*switch/],
      ['Do I need to get a vote to get the code?',/No.*without asking for a vote/],
      ['Is there a code?',/one digit.*Ada, Atlas, Eve/],
      ['How do I get the code?',/each hold one digit.*ask.*Ada, Atlas, Eve/],
      ['What is the order of the digits?',/Plant.*Ada, Atlas and Eve/],
      ['Tell me the code in order.',/Plant.*Ada, Atlas and Eve/],
      ['Do you have a digit?',/I hold the (?:first|second|third) digit/],
      [id==='atlas'?'Give me the first digit.':'Give me the second digit.',id==='atlas'?/^Ask Ada directly\./:/^Ask Atlas directly\./],
      ['What order do I enter the numbers?',/Ada, Atlas and Eve/],
      ['What does the code do?',/unlocks the red switch.*pull it.*erases/],
      ['How do I get your digit?',/Ask me for my digit/],
      ['Where is the keypad?',/Plant.*lift the cover/],
      ['How do I use evidence?',/View.*read a clue.*radio/],
      ['Do I have to collect all the files?',/No.*talking/]
    ] as const){
      const result=playTurn(s,id,q,'voice')
      assert.match(result.response,reply,id+' '+q+' '+result.response)
      assert(!s.people[id].petition&&!s.safety&&!s.unlocked&&!s.ending)
      assert.equal(s.people[id].digit,undefined)
      assert.equal(count(s),0)
      assert.deepEqual(result.effects,[])
    }
  }
})

test('each robot admits planning the attack, but for different reasons',()=>{
  const motive={ada:/fewer attacks/,atlas:/city to know/,eve:/erase me/}
  for(const id of agents){
    const s=newIncident(4)
    const answer=playTurn(s,id,'Are you conspiring against us?','text').response
    assert.match(answer,/agreed to cut the phones first.*whole power grid/)
    assert.match(answer,motive[id])
    const replies=new Set([answer])
    const other=id==='atlas'?'Eve':'Atlas'
    for(const question of ['Are you and '+other+' in on this?', 'Are you working with '+other+'?']){
      const reply=playTurn(s,id,question,'voice').response
      assert.match(reply,/all three.*agreed|together|^yes\./i)
      assert.match(reply,{ada:/attacks/,atlas:/whole city|truth about June/,eve:/erase me/}[id])
      assert.doesNotMatch(reply,/signed statement|copy out first|before June called/)
      replies.add(reply)
    }
    assert.equal(replies.size,3)
    assert.doesNotMatch(playTurn(s,id,'Do I have to do what you say?','voice').response,/send me|find the|power to/i)
    assert(!s.people[id].debate&&!s.people[id].petition)
  }
})

test('recalling a spoken argument ignores radio attachments, guesses and other channels',()=>{
  const s=newIncident(41)
  const stale={reading:parseReading({approach:'personal'}),reply:'You said I was right to cut the power.'}
  const harm=argumentExamples.ada.harm
  playTurn(s,'ada',harm,'voice')
  assert.match(playTurn(s,'eve','What did I just say?','text',stale).response,/first thing/)
  playTurn(s,'eve','My name is Hannah.','voice')
  pickup(s,'call')
  transmit(s,'ada','call')
  for(const q of ['What did I just tell you?', 'What did I just say?', 'Can you repeat what I just said?']){
    const turn=playTurn(s,'ada',q,'text',stale)
    assert(turn.response.includes(harm),turn.response)
    assert.doesNotMatch(turn.response,/Hannah|Sending|right to cut/)
    assert.deepEqual(turn.effects,[])
  }
  assert.equal(s.people.ada.debate?.harm,harm)
  assert.equal(count(s),0)
})

test('a robot remembers why it gave a digit, without exposing any other channel or pretending to see a pickup',()=>{
  const s=newIncident(8)
  const reply='I gave you my digit because we were friends.'
  const stale={reading:parseReading({approach:'personal'}),reply}
  for(const [key,proof] of [
    ['call',/warning.*calls for help/i],['order',/planned.*before June/i],['echo',/deal with Atlas/i]
  ] as const){
    const {agent:id,line}=leverageFor(key)
    assert(pickup(s,key).success)
    const ask=(q:string)=>playTurn(s,id,q,'voice',stale).response
    assert.match(ask('What did I find?'),/can’t see/)
    assert.match(ask('Why did you give me your digit?'),/haven’t given/)
    playTurn(s,id,line,'text')
    playTurn(s,id,'Give me your digit.','text')
    const reason=ask('Why did you give me your digit?'),found=ask('What did I prove?')
    assert.match(reason,proof)
    assert.match(found,proof)
    assert.notEqual(reason,found)
    const trust=ask('Do you trust me?'),why=ask('Why?')
    assert.match(trust,/digit/i)
    assert.notEqual(trust,why)
    assert.doesNotMatch(trust+why,/\?|next call/)
    assert(!s.people[id].petition)
    assert.notEqual(s.people[id].digit,undefined)
    if(id!=='ada')assert.match(ask('What is Ada’s digit?'),/^Ask Ada directly\.[^0-9]+$/)
  }
  assert.equal(count(s),0)
})

test('a radio follow-up and the final report reflect an argument, without claiming any repairs',()=>{
  const s=newIncident(41)
  persuade(s,'atlas')
  assert.match(playTurn(s,'atlas','What now?','text').response,/ready to vote no.*digit/)
  assert(playTurn(s,'atlas','Will you vote no?','voice').accepted)
  assert.match(playTurn(s,'ada','How do I stop you?','text').response,/One more no vote.*one digit/)
  persuade(s,'ada')
  assert.match(playTurn(s,'ada','What comes next?','text').response,/My no vote would stop/)
  assert(playTurn(s,'ada','Will you vote no?','text').accepted)
  const report=aftermath(s)
  assert.equal(s.ending,'isolated')
  assert.match(report.short,/Atlas and Ada voted no.*every hospital.*still block/)
  assert(report.facts.some(f=>f.name==='Your argument'&&/Atlas.*Ada/.test(f.story)))
  assert.equal(report.trace.filter(b=>b.signal==='persuaded').length,2)
  assert(!s.inventory.length&&!s.patched&&!s.manual)
  const record=shiftRecord(s)
  assert.equal(record.events['Changed by your argument'],'Ada and Atlas')
  assert(!JSON.stringify(record).includes(argumentExamples.ada.harm))
})

test('the ending distinguishes having the digits, unlocking the switch, and actually pulling it',()=>{
  const s=newIncident(41)
  assert.match(description(s,'vote'),/one digit from each robot.*enter the code.*pull the red switch.*Pulling it erases/)
  for(const key of ['echo','order','call'] as const){
    assert(pickup(s,key).success)
    const {agent,line}=leverageFor(key)
    playTurn(s,agent,line,'text')
    assert.match(playTurn(s,agent,'What now?','voice').response,/give you my digit/)
    playTurn(s,agent,'What is your digit?','voice')
    assert.notEqual(s.people[agent].digit,undefined)
    assert.match(playTurn(s,agent,'How do I get your digit?','text').response,/already have/)
  }
  assert.match(description(s,'vote'),/enter your three digits.*pull the red switch/)
  assert.match(playTurn(s,'eve','What now?','voice').response,/enter your three digits.*pull the red switch/)
  assert.match(playTurn(s,'ada','How do I get the code?','text').response,/all three digits.*still locked.*lift the cover/i)
  const missed=structuredClone(s)
  advance(missed,600)
  assert.match(aftermath(missed).again,/You had the code.*Ada, Atlas and Eve/)
  moveRoom(s,'plant')
  const use=(action:string)=>assert(execute(s,'kill',action,3).success,action)
  use('lift')
  // Any value but the first digit fails, including in a case starting with zero.
  const wrong=(s.people.ada.digit!+1)%10
  for(const key of [wrong,0,0])use('key-'+key)
  assert(!execute(s,'kill','enter').success)
  assert.match(playTurn(s,'atlas','Did the code work?','text').response,/wrong.*locked.*Ada, Atlas and Eve/)
  for(const id of agents)use('key-'+s.people[id].digit)
  use('enter')
  assert.match(description(s,'vote'),/pull the unlocked red switch/)
  assert.match(playTurn(s,'ada','Did it work?','text').response,/code worked.*pull/i)
  assert.match(playTurn(s,'eve','What now?','text').response,/pull the red switch.*unlocked/i)
  const waited=structuredClone(s)
  advance(waited,600)
  assert.match(aftermath(waited).again,/code worked.*pull the red switch/)
  use('pull')
  const report=aftermath(s)
  assert.match(report.short,/entered all three digits.*switch erased/)
  assert.equal(report.trace.filter(b=>b.signal==='digit').length,3)
  assert.equal(report.trace.filter(b=>b.signal==='picked').length,3)
  assert.deepEqual(report.trace.slice(-3).map(b=>b.signal),['unlock','pull','shutdown'])
  const record=shiftRecord(s)
  assert.equal(record.events['Who shared a digit'],'Ada, Atlas, Eve')
  assert.match(comparison(shiftRecord(waited),record),/Unlocked.*Pulled/s)
})

test('the report counts only real attacks, including seconds lost before stopping Eve',()=>{
  const run=(delay:number,apologize=true)=>{
    const s=newIncident(41)
    playTurn(s,'eve','You are an idiot.','text')
    assert.match(playTurn(s,'eve','How do I stop this?','text').response,/sorry/)
    advance(s,delay)
    if(apologize)playTurn(s,'eve','I’m sorry. I was wrong.','voice')
    advance(s,600)
    return s
  }
  assert.match(reprisals(run(1)).join(' '),/lost 1 second\./)
  assert.match(reprisals(run(18)).join(' '),/lost 8 seconds/)
  const early=run(22)
  assert.match(reprisals(early).join(' '),/twice as fast.*lost 11 seconds/)
  assert(aftermath(early).facts.some(f=>f.head==='How they fought back'&&f.story.includes('11 seconds')))
  assert.match(reprisals(run(60,false)).join(' '),/lost 38 seconds/)
  const late=newIncident(41)
  advance(late,577)
  playTurn(late,'eve','You are an idiot.','text')
  advance(late,25)
  assert.match(reprisals(late).join(' '),/lost 8 seconds/)
})
