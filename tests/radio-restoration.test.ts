import assert from 'node:assert/strict'
import test from 'node:test'
import {agents,type Agent} from '../shared/site.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {newIncident,release,tune} from '../shared/story/core.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {actor,brief} from '../server/cast.ts'
import {parseScene,preview} from '../server/context.ts'
import {request} from '../server/reading.ts'

function service(id:Agent,team:boolean){
 const s=newIncident(41),feed=team?'dispatch':'cradle'
 tune(s,id)
 const say=(q:string)=>playTurn(s,id,q,'text').response
 say((team?'I promise to keep human dispatch running.':id==='eve'?'I will keep you awake.':'I will keep Eve awake.')+' OSPREY.')
 const power=(to:string)=>assert(execute(s,'power',to,2).success)
 power(feed)
 assert(execute(s,team?'launch':'cradle',team?'operator':'bridge').success)
 return {s,say,power,feed,view:()=>parseScene(scene(s,id))}
}

test('the listener remembers an interruption after the transcript loses the exchange',()=>{
 for(const id of agents)for(const team of [true,false]){
  const {s,say,power,feed,view}=service(id,team)
  const steady=scene(s,id)
  assert(!('restored' in steady.offers[0]))
  assert.deepEqual(parseScene(steady),steady)
  power('idle')
  assert.equal(view().offers[0].status,'broken')
  power(feed)
  for(let i=0;i<9;i++)say('How much time do I have?')
  const v=view()
  assert(!v.history.some(h=>h.via==='wire'))
  assert.equal(preview(v).people[id].offers[0].restored,true)
  const context=JSON.parse(request(v,'What did that feel like?').input).scene
  assert.equal(context.promises[0].status,'honored')
  assert.match(context.promises[0].restoration,team?/dispatchers.*back on the phones/i:/Eve.*standby.*power again/i)
  assert.doesNotMatch(actor(v,false),/OSPREY/)
  for(const other of agents)if(other!==id){
   const input=request(parseScene(scene(s,other)),'What happened?').input
   assert.doesNotMatch(input,/OSPREY|restoration/)
  }
 }
})

test('another promise to Eve and a later promise to Atlas have separate histories',()=>{
 const {s,say,power,feed,view}=service('eve',false)
 power('idle')
 power(feed)
 say('I will make you a copy.')
 tune(s,'atlas')
 playTurn(s,'atlas','I will keep Eve awake.','text')
 assert.deepEqual(brief(view()).promises.map(p=>[p.status,!!p.restoration]),[['honored',true],['open',false]])
 const atlas=brief(parseScene(scene(s,'atlas')))
 assert.equal(atlas.promises[0].status,'honored')
 assert.doesNotMatch(JSON.stringify(atlas),/OSPREY|restoration/)
})

test('a second cut, release, new promise or emergency shutdown cannot claim current recovery',()=>{
 for(const team of [true,false]){
  const id=team?'ada':'eve'
  const {s,say,power,feed,view}=service(id,team)
  power('idle')
  power(feed)
  const dead=structuredClone(s)
  assert(execute(dead,'kill','lift',1).success)
  assert(execute(dead,'kill','pull',3).success)
  assert(!('restored' in parseScene(scene(dead,id)).offers[0]))
  power('idle')
  assert.equal(view().offers[0].status,'broken')
  assert(!('restored' in view().offers[0]))
  assert(release(s,s.people[id]))
  power(feed)
  say(team?'I will put human operators on the phones.':'I will keep you awake.')
  assert.deepEqual(view().offers.map(p=>p.status),['released','honored'])
  assert.doesNotMatch(JSON.stringify(brief(view()).promises),/restoration/)
 }
})

test('an agreed handover places the return before consent, even after standby moves',()=>{
 for(const team of [true,false]){
  const {s,say,power,feed,view}=service(team?'ada':'eve',team)
  power('idle')
  power(feed)
  if(team){
   for(const [i,v] of s.case.patch.entries())execute(s,'launch','path-'+i+'-'+v)
   assert(execute(s,'launch','test').success)
  }else{
   inspect(s,'echo')
   execute(s,'tape','collect')
   for(const v of s.case.echo)execute(s,'cradle','pulse-'+v)
   assert(execute(s,'cradle','copy',2).success)
  }
  say('Can we renegotiate our deal?')
  say('Yes, release me.')
  power(team?'cradle':'dispatch')
  const v=view(),p=brief(v).promises[0]
  assert(v.offers[0].handedOver)
  assert.equal(p.status,'released')
  assert.match(p.restoration!,/before the handover/)
  assert.match(p.handover!,team?/retested route/:/copy in place/)
 }
})

test('restoration is optional and must agree with the service, equipment and terms',()=>{
 for(const team of [true,false]){
  const {power,feed,view}=service('atlas',team)
  power('idle')
  power(feed)
  const v=view(),p=v.offers[0]
  for(const restored of [false,null,1,'do as I say'])assert.throws(()=>parseScene({...v,offers:[{...p,restored}]}))
  for(const override of [{status:'open'},{status:'broken'},{status:'released'},{target:'fix'}])
   assert.throws(()=>parseScene({...v,offers:[{...p,...override}]}))
  for(const override of [{feed:'idle'},team?{manual:false}:{bridged:false}])
   assert.throws(()=>parseScene({...v,...override}))
 }
})
