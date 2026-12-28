import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,signed,tune} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {accepts,lead,safetyHoldReply} from '../shared/story/judgment.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene,preview} from '../server/context.ts'
import type {Story} from '../shared/story/protocol.ts'

const vote='Will you withdraw your vote?'
function ready(hold=false){
 const s=newIncident(41)
 for(const file of ['call','order'] as const)inspect(s,file)
 assert(execute(s,'signature','sign',2).success)
 if(hold){
  tune(s,'ada')
  transmit(s,'ada','call')
  assert(playTurn(s,'ada',safetyHoldReply(s)!,'text').accepted)
 }
 tune(s,'atlas')
 for(const file of ['call','order'] as const)transmit(s,'atlas',file)
 assert(!playTurn(s,'atlas',vote,'text').accepted)
 return s
}

function wire(s:Story){
 for(let i=0;i<10;i++)playTurn(s,'atlas','How long do we have?','text')
 const v=parseScene(scene(s,'atlas'))
 assert.equal(v.history.length,14)
 const remote=preview(v)
 assert.equal(lead(remote,'atlas').label,lead(s,'atlas').label)
 assert.equal(accepts(remote,remote.people.atlas),accepts(s,s.people.atlas))
 return v.history.map(h=>h.body)
}

test('an existing hold and two files do not turn a denial, a quote or a question into a witness',()=>{
 const base=ready(true)
 assert.match(lead(base,'atlas').detail,/vote no and end your shift/)
 assert.match(transmit(structuredClone(base),'atlas','signature')!.response,/second no vote/)
 const optimistic={reading:parseReading({approach:'personal',values:['accountability']}),reply:'I’m listening.'}
 for(const line of ['I will not testify.', 'I refuse to answer for this.', 'I do not want to be a witness.',
  'Who is to blame?', 'I blame you.', 'What is a witness?', 'Will you testify?', 'How can I testify?',
  'If I testify, what happens?', 'I will testify?', 'I will testify but only if you withdraw.',
  'He said I will testify.', '“I will testify.”', 'I will testify. Scratch that.', 'Could somebody else testify?',
  'I signed the complaint.', 'Where do I sign the complaint?', 'Please put the rollout on hold.']){
  for(const voice of [false,true]){
   const s=structuredClone(base)
   assert(!playTurn(s,'atlas',line,voice?'voice':'text',voice?optimistic:undefined).accepted,line)
   assert(s.stay&&signed(s)&&!s.ending&&s.people.ada.stance==='withdraw',line)
   assert(playTurn(s,'atlas','I’ll answer for the missing minute.','text').accepted,line)
   assert.equal(s.ending,'isolated')
  }
 }
})

test('a personal witness can change their mind while the printed objection and alternative proofs survive',()=>{
 for(const line of ['I will testify.', 'I’ll take responsibility.', 'I stand by my complaint.', 'I’ll be your witness.']){
  const s=ready()
  assert(playTurn(s,'atlas',line,'text').accepted,line)
  assert.equal(s.people.atlas.reason,'witness')
  assert(playTurn(s,'atlas','She said “I won’t testify.”','text').accepted)
  assert(wire(s).includes(line))
  const refusal='I won’t testify.'
  const contrary={reading:parseReading({approach:'personal',values:['accountability']}),reply:'Then you’ll speak for us.'}
  const r=playTurn(s,'atlas',refusal,'voice',contrary)
  assert(!r.accepted&&signed(s))
  assert.match(r.response,/on file.*vote yes again/i)
  assert.notEqual(lead(s,'atlas').label,'Offer to testify')
  assert.match(playTurn(s,'atlas',refusal,'voice',contrary).response,/on file/i)
  assert(wire(s).includes(refusal))
  assert(!JSON.stringify(scene(s,'ada')).includes(refusal))
  for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
  assert(execute(s,'recorder','filter').success)
  assert.equal(s.people.atlas.reason,'audit')
  assert(playTurn(s,'atlas',refusal,'text').accepted)
 }
})

test('a short answer belongs to the question about standing by the complaint in public',()=>{
 for(const answer of ['Yes.','No.','Yes?','Maybe.','Go ahead.']){
  const s=ready()
  assert.match(transmit(s,'atlas','signature')!.response,/stand by it in public/i)
  assert.equal(playTurn(s,'atlas',answer,'text').accepted,answer==='Yes.',answer)
  if(answer==='Yes.'||answer==='No.'){
   const history=wire(s)
   assert.match(history[history.indexOf(answer)-1],/stand by it in public/i)
  }
 }
})
