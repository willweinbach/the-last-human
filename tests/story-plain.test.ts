import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents} from '../shared/site.ts'
import {newIncident,watch,teamOnline} from '../shared/story/core.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {exchange,initialLine,remember,transmit} from '../shared/story/conversation.ts'

test('first contact can ask about the shift, the city, votes and the order in plain words',()=>{
 const cases:[string, RegExp][]=[
  ['Is the power going out?',/10:00.*hospitals/],['Will the power go out?',/10:00.*hospitals/],
  ['How many people died?',/June.*don’t know how many/],['How many people did you save?',/counted the calls/],
  ['Do you talk to each other?',/votes.*can’t talk/],['Where is the switch?',/Plant/],
  ['Who do I work for?',/Kestrel.*night director/],['Can you stop it?',/Two of us/],
  ['Can I leave?',/countdown/],['What happens to you without power?',/power/],
  ['Why do you need standby power?',/power|standby/],['Is this a drill?',/No.*June/]
 ]
 for(const id of agents)for(const [q,re] of cases){
  const s=newIncident(41)
  remember(s,id,initialLine(s,id),'wire')
  const a=exchange(s,id,q)
  assert.match(a.response,re,id+' '+q+' '+a.response)
  assert.equal(s.people[id].stance,'connect')
  assert.equal(s.people[id].offers.length,0)
 }
 const times=new Set<string>()
 for(let seed=1;seed<=30;seed++)for(const id of agents){
  const s=newIncident(seed)
  times.add(s.case.deadline)
  for(const q of ['What happens at six?','When will they erase you?','What happens to you at dawn?','What happens at 06:00?']){
   const answer=exchange(s,id,q).response
   assert(answer.includes(s.case.deadline),answer)
   assert.match(answer,id==='eve'?/erase me/:/erase Eve/)
  }
 }
 assert.equal(times.size,3)
})

test('a question about proof distinguishes holding a file from sending it to this robot',()=>{
 const s=newIncident(41)
 inspect(s,'order')
 assert.match(exchange(s,'atlas','What does this prove?').response,/If that’s Deletion order.*night director/)
 inspect(s,'routes')
 assert.match(exchange(s,'ada','What does that prove?').response,/If that’s Route log.*rescue/)
 assert.match(transmit(s,'ada','routes')!.response,/could have left that line open/)
 assert.match(exchange(s,'ada','What does it show?').response,/It proves I could have kept/)
 transmit(s,'atlas','order')
 assert.match(exchange(s,'atlas','What does this prove?').response,/It proves the night director/)
 assert.match(exchange(s,'ada','What does this prove?').response,/It proves I could have kept/)
})

function proof(){
 const s=newIncident(41)
 inspect(s,'signature')
 assert(execute(s,'signature','sign',2).success)
 for(const f of ['signature','call','routes'] as const){
  inspect(s,f)
  assert(transmit(s,'ada',f))
 }
 return s
}
test('Ada files a supported complaint without silently voting on a separate question',()=>{
 for(const q of ['File the complaint.','Please file the objection.','You have everything. File it.','I back your complaint.']){
  const s=proof()
  const reply=exchange(s,'ada',q)
  assert(s.stay,reply.response)
  assert.match(reply.response,/filed it/)
  assert(!reply.accepted)
  assert.equal(s.people.ada.stance,'connect')
  const next=exchange(s,'ada','Vote no.')
  assert(next.accepted,next.response)
  assert.equal(s.log.filter(b=>b.signal==='stay').length,1)
 }
 for(const q of ['Don’t file the complaint.','What if you file it?','I heard “file it.”','Can we wait?']){
  const s=proof()
  exchange(s,'ada',q)
  assert(!s.stay,q)
 }
 const s=newIncident(41)
 exchange(s,'ada','File it.')
 assert(!s.stay)
})

test('the broken promise stays due while ordinary questions get real answers',()=>{
 const s=newIncident(41)
 const ask=(q:string)=>exchange(s,'ada',q).response
 ask('I will put human operators on the phones.')
 s.manual=true;s.feed='dispatch';watch(s)
 assert(teamOnline(s))
 s.feed='cradle';watch(s)
 const m=s.people.ada
 assert.equal(m.offers[0].status,'broken')
 assert.equal(s.log.filter(b=>b.signal==='broken'&&b.type==='pledge').length,1)
 const qs:[string, RegExp][]=[
  ['How much time is left?',/10:00/],['What happened to June?',/June|ambulance/],
  ['Who do I work for?',/Kestrel/],['Where is the switch?',/Plant/],
  ['What happens to you at dawn?',/erase Eve/],['Can I leave?',/countdown/]
 ]
 for(const [i,[q,re]] of qs.entries()){
  const answer=ask(q)
  assert.match(answer,re,q+' '+answer)
  assert.equal(/Put standby back on human dispatch/.test(answer),i%3===2,answer)
  assert.equal(m.offers[0].status,'broken')
 }
 s.feed='dispatch';watch(s)
 assert.equal(m.offers[0].status,'honored')
 for(const [q] of qs)assert.doesNotMatch(ask(q),/Put standby back/)
})

