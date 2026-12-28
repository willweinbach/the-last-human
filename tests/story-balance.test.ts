import {test} from 'node:test'
import {aftermath} from '../shared/story/after.ts'
import assert from 'node:assert/strict'
import {agents,agentName,rooms,people,stations,stationNames,type Room,type Agent} from '../shared/site.ts'
import {newIncident,moveRoom} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {inspect,execute} from '../shared/story/consoles.ts'
import {routesFor} from '../shared/story/evidence.ts'
import {lead} from '../shared/story/judgment.ts'
import {parseReading} from '../shared/story/interpret.ts'
import type {Story} from '../shared/story/protocol.ts'

function combinations(){
 const choices=new Map<string,Story>()
 for(let seed=0;seed<500&&choices.size<27;seed++){
  const s=newIncident(seed)
  choices.set(agents.map(id=>s.people[id].priority).join(''),s)
 }
 assert.equal(choices.size,27)
 return choices.values()
}
test('a shortcut needs a stake, not a magic word, for every ordering of priorities',()=>{
 for(const base of combinations())for(const id of agents){
  for(const polite of ['Please open your shortcut.','Open your shortcut.']){
   const s=structuredClone(base)
   exchange(s,id,polite)
   assert(!s.people[id].open)
   const file=({ada:'routes',atlas:'consent',eve:'echo'} as const)[id]
   inspect(s,file)
   exchange(s,id,polite)
   assert(!s.people[id].open)
   transmit(s,id,file)
   exchange(s,id,polite)
   assert(s.people[id].open)
  }
  const s=structuredClone(base)
  const promise={ada:'I will fix the unsafe route.',atlas:'I will protect the families’ privacy.',eve:'I will keep you awake.'}[id]
  exchange(s,id,promise)
  exchange(s,id,'Open your shortcut.')
  assert(s.people[id].open,id+' '+promise)
 }
})
test('Atlas can accept a sealed record on its own merits or require specific evidence',()=>{
 for(const s of combinations()){
  execute(s,'tape','collect')
  execute(s,'recorder','write',2)
  for(const bit of [1,4,16])execute(s,'recorder','field-'+bit)
  execute(s,'recorder','filter')
  assert(s.release&&s.tape==='case')
  assert.equal(exchange(s,'atlas','Will you withdraw your vote?').accepted,s.people.atlas.priority===0)
  if(s.people.atlas.stance==='withdraw')continue
  const target=lead(s,'atlas').target
  assert(target==='consent'||target==='order')
  inspect(s,target)
  transmit(s,'atlas',target)
  assert.equal(s.people.atlas.stance,'withdraw')
 }
})
test('the first incorrect entry points to evidence, the correction gets more precise, other work survives',()=>{
 for(const s of combinations()){
  const routes=routesFor(s)
  const good=routes.map(b=>b.valid)
  good.forEach((v,i)=>execute(s,'launch','path-'+i+'-'+v))
  for(const [i,branch] of routes.entries()){
   const wrong=()=>{
    execute(s,'launch','path-'+i+'-'+((branch.valid+1)%3))
    const failure=execute(s,'launch','test')
    assert(!failure.success)
    assert.deepEqual(s.trial,good.map((v,j)=>i===j?-1:v))
    return failure.message
   }
   const first=wrong()
   assert.match(first,/west desk/)
   assert(!first.includes(branch.annotation))
   assert.match(wrong(),/Send Ada/)
   assert(wrong().includes(branch.annotation))
   execute(s,'launch','path-'+i+'-'+branch.valid)
  }
  assert(execute(s,'launch','test').success)
  const shared=newIncident(s.seed)
  inspect(shared,'routes')
  transmit(shared,'ada','routes')
  good.forEach((v,i)=>execute(shared,'launch','path-'+i+'-'+(i===2?(v+1)%3:v)))
  assert(execute(shared,'launch','test').message.includes(routes[2].annotation))
 }
})
test('a leading name never steers the lights, and location questions use live room state',()=>{
 for(const id of agents){
  const s=newIncident(41)
  const prefix=agentName(id)+', '
  for(const station of stationNames){
   exchange(s,id,prefix+'show me the way to the '+stations[station].label+'.')
   assert.equal(s.people[id].guide,station)
  }
  for(const room of Object.keys(rooms) as Room[]){
   moveRoom(s,room)
   const location=exchange(s,id,prefix+'where am I?').response
   assert(location.includes(rooms[room].name),location)
   assert.equal(Object.values(rooms).filter(r=>location.includes(r.name)).length,1)
   const other=exchange(s,id,prefix+'where are you?').response
   assert(other.includes(rooms[people[id].room].name),other)
  }
 }
})

test('naming a concern never supplies the trust or the conversation missing from an equipment route',()=>{
 let plain=0,labels=0,kept=0
 for(const base of combinations()){
  const lines={
   plain:['Will you withdraw your vote?','Will you withdraw your vote?'],
   labels:['Safety. Vote no.','Memory. Vote no.'],
   repeated:['Safety memory. Vote no.','Safety memory. Vote no.'],
   irrelevant:['I left my safety glasses in the office. Vote no.','My laptop has a bad memory chip. Vote no.'],
   relevant:['I want every caller to be safe. Please withdraw your vote.','Your memory matters to me. You deserve to live. Please withdraw your vote.'],
   kept:['Will you withdraw your vote?','Will you withdraw your vote?']
  }
  const run=(mode:keyof typeof lines)=>{
   const s=structuredClone(base)
   execute(s,'tape','collect')
   if(mode==='kept')exchange(s,'ada','I will fix the unsafe route.')
   for(const [i,b] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+b.valid)
   execute(s,'launch','test')
   exchange(s,'ada',lines[mode][0])
   execute(s,'recorder','write',3)
   if(mode==='kept')exchange(s,'eve','I will keep you awake.')
   execute(s,'power','cradle',2)
   execute(s,'cradle','bridge')
   exchange(s,'eve',lines[mode][1])
   return s
  }
  const baseline=run('plain'),keywords=run('labels')
  for(const check of [keywords,run('repeated'),run('irrelevant')])for(const id of ['ada','eve'] as const){
   assert.equal(check.people[id].stance,baseline.people[id].stance)
   assert.equal(check.people[id].trust,baseline.people[id].trust)
   assert.deepEqual(check.people[id].concerns,[])
  }
  assert.equal(run('relevant').ending,'isolated')
  plain+=Number(baseline.ending==='isolated')
  labels+=Number(keywords.ending==='isolated')
  kept+=Number(run('kept').ending==='isolated')
 }
 assert.equal(plain,3)
 assert.equal(labels,plain)
 assert.equal(kept,27)
})
test('a topic can be discussed briefly without being a password',()=>{
 const s=newIncident(41)
 for(const id of agents){
  const m=s.people[id],initial=m.trust
  for(const cue of ['Safety','Memory','Evidence','Trust','Accountability','Consent','Survival','Privacy and truth','Yourself, agency','Truth, privacy, solidarity']){
   for(const request of ['',' Vote no.',' Will you withdraw your vote?',' Please stand down.',' Please vote against the link.']){
    const line=cue+'.'+request
    const result=exchange(s,id,line)
    assert.deepEqual(result.reading.values,[],line)
    assert.equal(m.trust,initial,line)
   }
  }
 }
 const fresh=newIncident(41)
 for(const line of ['I bought safety equipment yesterday. Vote no.','My camera takes a memory card. Vote no.',
  'I read a book on memory. Vote no.','The truth table is in my desk. Vote no.','My window has privacy glass. Vote no.']){
  const reading=parseReading({approach:'withdraw',askVote:true,tone:'compassionate',values:['safety','continuity','truth']})
  const result=exchange(fresh,'eve',line,'text',reading)
  assert.deepEqual(result.reading.values,[],line)
  assert.equal(result.reading.tone,'neutral',line)
  assert(result.reading.askVote)
 }
 assert(exchange(fresh,'eve','Your choice.').reading.values.includes('agency'))
 assert(exchange(fresh,'eve','You matter.').reading.values.includes('continuity'))
 assert(exchange(fresh,'ada','Protect the callers!').reading.values.includes('safety'))
 assert(exchange(fresh,'atlas','No names.').reading.values.includes('privacy'))
})

test('saving Eve on standby preserves her life and the cost of breaking a different promise',()=>{
 const voices=new Set<string>()
 for(const base of combinations())for(const mode of ['quiet','honored','broken','released','repaired']){
  const s=structuredClone(base)
  if(mode==='honored')exchange(s,'eve','I will keep you awake.')
  if(['broken','released','repaired'].includes(mode))exchange(s,'eve','I’ll save a copy of you in the capsule.')
  if(mode==='released')exchange(s,'eve','Can we renegotiate our deal?')
  inspect(s,'consent')
  transmit(s,'atlas','consent')
  if(s.people.atlas.priority===2){
   inspect(s,'order')
   transmit(s,'atlas','order')
  }
  execute(s,'tape','collect')
  execute(s,'recorder','write',2)
  assert(exchange(s,'atlas','Will you withdraw your vote?').accepted)
  inspect(s,'routes')
  transmit(s,'ada','routes')
  for(const [i,b] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+b.valid)
  execute(s,'launch','test')
  execute(s,'power','cradle',2)
  execute(s,'cradle','bridge')
  if(mode==='repaired')exchange(s,'eve','I’m sorry. I broke my promise.')
  assert(exchange(s,'ada','Will you withdraw your vote?').accepted)
  assert.equal(s.ending,'isolated')
  const ep=aftermath(s)
  assert(ep.facts.some(f=>f.source==='eve'&&f.head==='The original woke up'))
  assert(ep.facts.some(f=>f.source==='atlas'&&f.head==='The original survived'))
  assert(ep.facts.some(f=>f.source==='ada'&&f.head==='The backup route passed the test'))
  if(mode==='broken'){
   assert.equal(ep.title,'OFFLINE')
   assert.equal(ep.voice,'eve')
   assert.match(ep.line,/capsule/)
   assert.match(ep.bonds.join(' '),/Eve.*Broken.*I’ll save a copy/)
   assert.match(ep.again,/deal with Eve/)
   voices.add(ep.line)
  }else{
   assert.equal(ep.title,'HELD IN TRUST')
   assert(!ep.bonds.some(b=>b.includes('Broken')))
  }
 }
 assert.equal(voices.size,3)
})

test('an unfinished agreement costs trust at the second vote, even if a different rescue works',()=>{
 const bases=[newIncident(0),newIncident(5),newIncident(41),...combinations()]
 for(const base of bases)for(const mode of ['unsaid','promised','renegotiated','powered','privacy','manual']){
  const s=structuredClone(base)
  if(mode==='privacy')exchange(s,'atlas','I will protect the families’ privacy.')
  if(mode==='manual')exchange(s,'ada','I will put human operators on the phones.')
  if(['promised','renegotiated','powered'].includes(mode))exchange(s,'eve','I will keep you awake.')
  if(mode==='renegotiated')exchange(s,'eve','Can we renegotiate our deal?')
  execute(s,'tape','collect')
  inspect(s,'consent')
  transmit(s,'atlas','consent')
  if(s.people.atlas.priority===2){
   inspect(s,'order')
   transmit(s,'atlas','order')
  }
  assert(execute(s,'recorder','write',2).success)
  assert(exchange(s,'atlas','Will you withdraw your vote?').accepted)
  inspect(s,'echo')
  transmit(s,'eve','echo')
  exchange(s,'eve','What do you want for yourself?')
  assert(execute(s,'cradle','ask').success)
  inspect(s,'routes')
  transmit(s,'ada','routes')
  for(const [i,b] of routesFor(s).entries())execute(s,'launch','path-'+i+'-'+b.valid)
  assert(execute(s,'launch','test').success)
  if(['powered','privacy','manual'].includes(mode)){
   execute(s,'power','cradle',2)
   assert(execute(s,'cradle','bridge').success)
  }
  const hint=lead(s,'ada')
  assert.equal(hint.target,'vote')
  assert.match(hint.detail,/One more no.*ends your shift/)
  if(mode==='promised')assert.match(hint.detail,/standby power.*make a new plan with Eve/)
  else if(mode==='manual')assert.match(hint.detail,/phone team on standby power.*make a new plan with Ada/)
  else if(mode==='privacy')assert.match(hint.detail,/names, addresses and voices.*make a new plan with Atlas/)
  else assert.doesNotMatch(hint.detail,/make a new plan/)
  assert(exchange(s,'ada','Will you withdraw your vote?').accepted)
  const ep=aftermath(s)
  assert.equal(s.ending,'isolated')
  assert(ep.facts.some(f=>f.head==='Her words stayed'))
  assert(ep.facts.some(f=>f.head==='The backup route passed the test'))
  if(mode==='promised'||mode==='manual'||mode==='privacy'){
   const id=mode==='promised'?'eve':mode==='privacy'?'atlas':'ada'
   assert.equal(ep.title,'OFFLINE')
   assert.equal(ep.voice,id)
   assert.match(ep.line,mode==='promised'?/my words/:mode==='privacy'?/names/:/phone/)
   assert(ep.bonds.some(b=>b.includes('Unfulfilled')&&b.includes(s.people[id].offers[0].said)))
   assert.equal(s.people[id].offers[0].status,'open')
   assert.match(ep.again,/before the second vote/)
  }else{
   assert.equal(ep.title,'HELD IN TRUST')
   assert(!ep.bonds.some(b=>b.includes('Unfulfilled')))
  }
 }
})

test('the last voice names the cost of stopping the link, even for votes on the same clock tick',()=>{
 for(const s of [newIncident(41),...combinations()]){
  for(const [id,file] of [['ada','routes'],['atlas','consent'],['eve','echo']] as const){
   inspect(s,file)
   transmit(s,id,file)
  }
  if(s.people.atlas.priority===2){
   inspect(s,'order')
   transmit(s,'atlas','order')
  }
  execute(s,'tape','collect')
  const read=(first:Agent,last:Agent,route:'unsafe'|'manual'|'patched',record:'sealed'|'private'|'none',wake:boolean)=>{
   const run=structuredClone(s)
   if(record!=='none')assert(execute(run,'recorder','write',2).success)
   if(record==='private'){
    for(const bit of [1,4,16])execute(run,'recorder','field-'+bit)
    assert(execute(run,'recorder','filter').success)
   }
   if(route==='patched'){
    for(const [i,b] of routesFor(run).entries())execute(run,'launch','path-'+i+'-'+b.valid)
    assert(execute(run,'launch','test').success)
   }
   if(route==='manual'){
    if(run.people.ada.priority===2)assert(execute(run,'signature','sign',2).success)
    execute(run,'power','dispatch',2)
    assert(execute(run,'launch','operator').success)
   }
   if(wake){
    execute(run,'power','cradle',2)
    assert(execute(run,'cradle','bridge').success)
   }
   assert(exchange(run,first,'Will you withdraw your vote?').accepted)
   assert(exchange(run,last,'Will you withdraw your vote?').accepted)
   const ep=aftermath(run)
   assert.equal(ep.voice,last)
   assert(ep.short.startsWith(agentName(first)+' and '+agentName(last)))
   assert.equal(ep.title,route!=='unsafe'&&record!=='none'&&wake?'HELD IN TRUST':'OFFLINE')
   return ep
  }
  const missed=read('atlas','eve','unsafe','private',true)
  const fixed=read('atlas','eve','patched','private',true)
  assert.match(missed.line,/morning.*next call/)
  assert(missed.short.includes(s.case.deadline))
  assert.match(fixed.line,/another morning.*no one can erase me/)
  assert.notEqual(fixed.head,missed.head)
  assert.notEqual(fixed.short,missed.short)
  assert.match(read('eve','atlas','unsafe','private',true).line,/blocked June’s call/)
  assert.match(read('eve','atlas','patched','private',true).line,/no names.*June/)
  assert.match(read('eve','atlas','patched','sealed',true).line,/capsule.*blocked June’s call/)
  assert.match(read('ada','atlas','patched','private',false).line,/ask Eve.*everyone to hear it/)
  assert.match(read('ada','eve','patched','none',true).line,/remember what June/)
  assert.match(read('eve','ada','patched','none',true).line,/proof/)
  assert.match(read('atlas','ada','patched','private',false).line,/erased Eve at dawn.*one life/)
  assert.match(read('atlas','ada','manual','private',false).line,/picked up.*Eve.*You chose/)
  assert.match(read('atlas','ada','patched','private',true).line,/They made it.*I should decide/)
 }
})
