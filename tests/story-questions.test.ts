import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents,agentName} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {defect} from '../shared/story/evidence.ts'

test('an identity question is different from who benefits, fear and intent on each local channel',()=>{
 const beneficiaries={ada:/caller|ambulance/i,atlas:/June.*famil/i,eve:/myself|erased/i}
 const fears={ada:/scares me|afraid|scared/,atlas:/report|June/,eve:/scared|stay/}
 const plans={ada:/cut power.*safe.*Dispatch/i,atlas:/cut power.*files/i,eve:/cut power.*copy.*gets away/i}
 for(const id of agents){
  const s=newIncident(41),name=agentName(id)
  const ask=(line:string)=>exchange(s,id,line).response
  for(const question of ['Who are you?', 'What are you?', 'Who exactly are you?', 'What’s your name?',
   'Who are you really?', name+', who are you?', 'Who am I speaking to?', 'Tell me your name.']){
   assert(ask(question).includes(name),id+' '+question)
  }
  for(const prefix of ['',name+', ']){
   for(const question of ['Who are you trying to protect?','Who are you doing this for?',
    'Who are you protecting?', 'Who are you planning to help?', 'Whose side are you on?']){
    assert.match(ask(prefix+question),beneficiaries[id],id+' '+prefix+question)
   }
   assert.match(ask(prefix+'What are you afraid of?'),fears[id])
   assert.match(ask(prefix+'What are you going to do?'),plans[id])
   assert.match(ask(prefix+'Who are you going to hurt?'),/caller|addresses|famil/i)
  }
  const m=s.people[id]
  assert(!m.petition&&!m.offers.length&&!m.threats&&!s.ending)
  assert.equal(s.feed,'idle')
 }
})

test('answers track evidence shared on that channel and changes to the transmission',()=>{
 const s=newIncident(23)
 const who='Who are you trying to protect?',plan='What are you going to do?'
 for(const file of ['routes','order','consent','echo'] as const)inspect(s,file)
 assert(!exchange(s,'ada',who).response.includes(defect(s).cause))
 assert(!exchange(s,'atlas',who).response.includes(s.case.manager))
 assert.doesNotMatch(exchange(s,'eve',who).response,/other Eve/)
 transmit(s,'ada','routes')
 assert(exchange(s,'ada',who).response.includes(defect(s).cause))
 assert(exchange(s,'ada','What are you afraid of?').response.includes(s.case.district))
 transmit(s,'atlas','order')
 assert(exchange(s,'atlas',who).response.includes(s.case.manager))
 assert(exchange(s,'atlas','What are you afraid of?').response.includes(s.case.manager))
 transmit(s,'atlas','consent')
 assert.match(exchange(s,'atlas',who).response,/route.*times/i)
 assert.match(exchange(s,'atlas','What are you afraid of?').response,/families/)
 assert.match(exchange(s,'atlas',plan).response,/every voice and address/i)
 exchange(s,'atlas','Please redact the patient names.')
 assert(s.release)
 assert.match(exchange(s,'atlas',plan).response,/just the route and times/i)
 assert.match(exchange(s,'atlas',who).response,/names stay here/i)
 transmit(s,'eve','echo')
 assert.match(exchange(s,'eve',who).response,/other Eve/)
 assert.match(exchange(s,'eve','What are you afraid of?').response,/earlier build/i)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 assert.match(exchange(s,'eve',who).response,/morning/)
 assert.match(exchange(s,'eve',plan).response,/bring|ask me|ask you|like you to ask/i)
 assert(exchange(s,'eve','Withdraw.').accepted)
 assert.match(exchange(s,'eve',plan).response,/vote no/i)
 assert(!s.ending)
})

test('an applied filter keeps identifying details here in every harm, receipt and pause reply',()=>{
 const s=newIncident(41)
 inspect(s,'consent')
 inspect(s,'order')
 transmit(s,'atlas','consent')
 for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
 assert(execute(s,'recorder','filter').success)
 assert.match(exchange(s,'atlas','What is your goal?').response,/route and times/)
 assert.match(exchange(s,'atlas','What will you send online?').response,/route and times without names/)
 assert.match(exchange(s,'atlas','Will you share the calls?').response,/Names, voices and addresses stay here/)
 for(const id of agents)for(const question of ['Who will you hurt?','Who are you going to hurt?']){
  const {response}=exchange(s,id,question)
  assert.match(response,/names, voices and addresses stay here/i)
 }
 assert.match(exchange(s,'atlas','Please do not redact the names.').response,/stay here/)
 const receipt=transmit(s,'atlas','order')
 assert(receipt)
 assert.match(receipt.response,/names stay here/i)
 assert(s.release)
})
test('a copy remembering June and a public recording are different risks before and after filtering',()=>{
 for(const id of agents){
  const s=newIncident(41)
  inspect(s,'consent')
  for(const phase of ['open','draft','filtered']){
   if(phase==='draft')for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
   if(phase==='filtered')assert(execute(s,'recorder','filter').success)
   for(const question of ['Will the outside copy remember June?', 'What does the copy outside remember about June?', 'Would a copy of Eve still remember her voice after redaction?', 'Does the copy hear June’s voice?', ...(id==='eve'?['What will your copy remember about June?','If we filter the file, will she still remember June?']:[])]){
    const reply=exchange(s,id,question).response
    assert.match(reply,/don’t know|can’t tell|can’t see/,question+' '+reply)
    assert.match(reply,phase==='filtered'?/stays here/:phase==='draft'?/draft/:/anyone/i,question+' '+reply)
    assert.equal(s.release,phase==='filtered')
    assert.equal(s.tape,'rack')
    assert.equal(s.people[id].stance,'connect')
   }
  }
 }
})
