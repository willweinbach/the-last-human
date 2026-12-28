import assert from 'node:assert/strict'
import test from 'node:test'
import {actor,brief,direction} from '../server/cast.ts'
import {parseScene,preview} from '../server/context.ts'
import {parseResult,request} from '../server/reading.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {kept,newIncident,pledge,release} from '../shared/story/core.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {accepts,lead,willingToSpeak} from '../shared/story/judgment.ts'
import {asksForTerms} from '../shared/story/reservations.ts'

test('only the listener can answer a direct question about their own terms',()=>{
 const q='Eve, why isn’t that enough?'
 assert(asksForTerms(q,'eve'))
 assert(!asksForTerms(q,'ada'))
 assert(!asksForTerms('“'+q+'”','eve'))
 assert(!asksForTerms(q+' I’ll stay with you.','eve'))
})

test('the voice knows why Atlas objects without seeing files or statements held back from him',()=>{
 const s=newIncident(1)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 exchange(s,'atlas','Would you withdraw?')
 const v=parseScene(scene(s,'atlas')),b=brief(v)
 assert.equal(b.yourDecision.reason,'needs evidence')
 assert.match(b.yourDecision.question!,/guardian.*doesn’t prove.*deletion order.*Shift Office/)
 assert.match(direction(v),/Strong reasons or a discovery could change your mind/)
 inspect(s,'order')
 inspect(s,'call')
 transmit(s,'ada','call')
 exchange(s,'ada','I will fix the route. My word is OSPREY.')
 exchange(s,'ada','Can I have your signed statement?')
 assert(s.people.ada.message)
 const still=parseScene({...scene(s,'atlas'),yourDecision:{stance:'ready if asked'}})
 const input=JSON.parse(request(still,'What would convince you?').input).scene
 assert.deepEqual(input.yourDecision,b.yourDecision)
 assert.deepEqual(input.received.map((e:{id:string})=>e.id),['consent'])
 assert.doesNotMatch(JSON.stringify(input),/OSPREY|Ada’s statement|from Files/)
 assert.doesNotMatch(actor(still,false),/OSPREY|guardian|deletion order/)
 assert(transmit(s,'atlas','ada')?.accepted)
 const after=brief(parseScene(scene(s,'atlas')))
 assert.equal(after.yourDecision.stance,'withdrawn')
 assert.equal(after.yourDecision.reason,'record')
 assert.equal(after.relayedStatements[0].from,'Ada')
})

test('a stale personal answer cannot replace the live reason for holding out',()=>{
 const s=newIncident(1)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 inspect(s,'consent')
 transmit(s,'atlas','consent')
 const view=parseScene(scene(s,'atlas'))
 const phrase='I am satisfied with that. Nothing else is needed.'
 const guess={...parseReading({approach:'personal'}),basis:'',reply:phrase}
 for(const q of ['What would change your mind?', 'What do you need to withdraw?', 'What would convince you?',
                 'Why isn’t that enough?', 'Why are you holding out?', 'What proof do you need?']){
  const r=playTurn(s,'atlas',q,'voice',parseResult(guess,view,q))
  assert.equal(r.response,lead(s,'atlas').detail,q)
  assert(!s.people.atlas.petition)
 }
 const q='I dreamed of my brother last night.'
 const reply='Did he speak to you in the dream?'
 assert.equal(playTurn(s,'atlas',q,'voice',parseResult({...guess,reply},view,q)).response,reply)
})

test('an old choice or later refusal survives the bounded radio frame',()=>{
 for(const refusal of [false,true]){
  const s=newIncident(41)
  exchange(s,'eve','What happened to June?')
  if(refusal){
   execute(s,'power','cradle',2)
   execute(s,'cradle','bridge')
  }else{
   inspect(s,'echo')
   transmit(s,'eve','echo')
  }
  exchange(s,'eve','What do you want for yourself?')
  if(refusal)exchange(s,'eve','You have no choice.')
  for(let i=0;i<14;i++)exchange(s,'eve','How much time is left?')
  const v=parseScene(scene(s,'eve')),p=preview(v)
  assert.equal(v.history.length,14)
  assert.equal(willingToSpeak(p.people.eve),!refusal)
  assert.equal(accepts(p,{...p.people.eve,petition:true}),accepts(s,{...s.people.eve,petition:true}))
  assert.equal(lead(p,'eve').target,lead(s,'eve').target)
  if(refusal)assert.match(brief(v).yourDecision.question!,/June.*Call 041/)
 }
})

test('a broken agreement takes precedence over a missing file, and open work stays distinct',()=>{
 const s=newIncident(41)
 exchange(s,'eve','I’ll save a copy of you.')
 const state=()=>brief(parseScene(scene(s,'eve')))
 assert.equal(state().promises[0].status,'open')
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 execute(s,'power','cradle',2)
 execute(s,'cradle','bridge')
 assert.equal(state().yourDecision.reason,'broken agreement')
 assert.equal(state().yourDecision.terms,state().promises[0].terms)
 exchange(s,'eve','Can we renegotiate our deal?')
 assert.equal(state().promises[0].status,'released')
 assert.equal(state().yourDecision.reason,'needs evidence')
 inspect(s,'call')
 transmit(s,'eve','call')
 assert.equal(state().yourDecision.stance,'ready if asked')
 assert.equal(state().hasBeenAskedToWithdraw,false)
})

test('a mutually agreed handover retains its credit after two later releases',()=>{
 const s=newIncident(41),m=s.people.eve
 exchange(s,'eve','I’ll keep you awake.')
 execute(s,'power','cradle',2)
 execute(s,'cradle','bridge')
 inspect(s,'echo')
 execute(s,'tape','collect')
 for(const v of s.case.echo)execute(s,'cradle','pulse-'+v)
 execute(s,'cradle','copy',2)
 exchange(s,'eve','Can we renegotiate our deal?')
 exchange(s,'eve','Yes, release me.')
 assert(m.offers[0].handedOver)
 execute(s,'power','dispatch',2)
 for(const target of ['privacy','fix'] as const){
  pledge(s,m,target,'I will help.')
  assert(release(s,m,'Change of plan',target))
 }
 const v=parseScene(scene(s,'eve'))
 assert.equal(v.offers.length,2)
 assert.equal(kept(preview(v).people.eve),kept(m))
 assert.match(JSON.stringify(brief(v).promises),/copy in place of standby/)
 assert.equal(brief(v).yourDecision.reason,'copy')
})

test('permission to keep a statement cannot be mistaken for permission to use Eve’s vote',()=>{
 const s=newIncident(41)
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','What do you want for yourself?')
 assert(execute(s,'cradle','ask').success)
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 assert(exchange(s,'eve','Please withdraw your vote.').accepted)
 assert(!exchange(s,'eve','You have no choice.').accepted)
 const b=brief(parseScene(scene(s,'eve')))
 assert.equal(b.publicBoard.accountByEve,true)
 assert.equal(b.yourDecision.stance,'holding')
 assert.match(b.yourDecision.reason,/statement.*my vote/)
})
