import {unlockSwitch} from './shutdown-fixture.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {type StationID} from '../shared/site.ts'
import {newIncident,hasBroken} from '../shared/story/core.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {buttons,execute,inspect} from '../shared/story/consoles.ts'
import {aftermath} from '../shared/story/after.ts'
import {advance} from '../shared/story/clock.ts'
import {type Story} from '../shared/story/protocol.ts'

function use(s:Story,station:StationID,action:string){
 inspect(s,station)
 const act=execute(s,station,action,3)
 assert(act.success,act.message)
}

test('a breach costs the route now, an apology keeps the new offer, restoring trust earns the route back',()=>{
 const s=newIncident(41)
 const eve=s.people.eve
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','Open the east hatch.')
 exchange(s,'eve','I will save you in the capsule.')
 exchange(s,'eve','Guide me.')
 assert(eve.open&&eve.guide)
 advance(s,12)
 use(s,'tape','collect')
 const seal=buttons(s,'recorder').find(c=>c.id==='write')!
 assert.match(seal.explanation,/Eve/)
 assert.match(seal.explanation,/promis|word/i)
 assert(!execute(s,'recorder','write',.5).success)
 assert(!hasBroken(eve))
 use(s,'recorder','write')
 assert(!eve.open)
 assert.equal(eve.guide,undefined)
 assert.equal(s.gates.east,'eve')
 assert.equal(eve.offers[0].status,'broken')
 assert.equal(s.log.filter(b=>b.signal==='broken'&&b.type==='call').length,1)
 advance(s,25)
 exchange(s,'eve','I will keep you awake on standby.')
 exchange(s,'eve','I am sorry, I broke my promise.')
 assert.deepEqual(eve.offers.map(o=>[o.target,o.status]),[['copy','released'],['power','open']])
 use(s,'power','cradle')
 use(s,'cradle','bridge')
 const reply=exchange(s,'eve','Withdraw your vote.')
 assert(reply.accepted,reply.response)
 assert(eve.open)
 assert.equal(eve.offers[1].status,'honored')
})

test('an impossible offer gets an honest refusal without fabricating a broken promise',()=>{
 const s=newIncident(15)
 use(s,'tape','collect')
 use(s,'recorder','write')
 const trust=s.people.eve.trust
 const reply=exchange(s,'eve','I will copy you to the capsule.')
 assert.match(reply.response,/capsule|full|case/i)
 assert.deepEqual(s.people.eve.offers,[])
 assert(!s.log.some(b=>b.signal==='broken'))
 assert(s.people.eve.trust>=trust)
})

test('the speaker remembers who got the power even on a promise about another system',()=>{
 const s=newIncident(31)
 use(s,'power','dispatch')
 use(s,'launch','operator')
 exchange(s,'atlas','I promise to keep human dispatch running.')
 assert.equal(s.people.atlas.offers[0].target,'manual')
 use(s,'power','cradle')
 use(s,'power','dispatch')
 const quote=s.log.find(b=>b.from==='atlas'&&b.signal==='restored')!
 assert.match(quote.text,/phones work again/i)
 assert.doesNotMatch(quote.text,/record is safe/i)
})

function testimony(s:Story){
 inspect(s,'echo')
 transmit(s,'eve','echo')
 exchange(s,'eve','You have a choice. I promise to remember you.')
 use(s,'cradle','ask')
 assert(s.testimony)
}
function shutdown(s:Story){
 use(s,'kill','lift')
 unlockSwitch(s)
 use(s,'kill','pull')
 return aftermath(s)
}

test('a shutdown preserves the printed objection but destroys an unprotected statement',()=>{
 const s=newIncident(41)
 use(s,'signature','sign')
 for(const bit of [1,4,16])use(s,'recorder','field-'+bit)
 use(s,'recorder','filter')
 testimony(s)
 const ep=shutdown(s)
 assert(ep.facts.some(f=>f.source==='atlas'&&/signed|printed/i.test(f.story)))
 assert(ep.facts.some(f=>f.source==='eve'&&/lost|erased|destroyed|gone/i.test(f.story)))
 assert(!ep.bonds.some(b=>/Kept/.test(b)))
})

test('Eve can put a statement beside an earlier sealed original without rewriting it',()=>{
 const s=newIncident(17)
 use(s,'tape','collect')
 use(s,'recorder','write')
 advance(s,90)
 testimony(s)
 const ep=shutdown(s)
 assert.equal(s.tape,'case')
 assert(ep.facts.some(f=>f.source==='eve'&&/statement|account|words/i.test(f.story)))
 assert(ep.bonds.some(b=>/Kept/.test(b)))
})

test('a shutdown question cannot create or release a promise, vote or threat',()=>{
 for(const live of [false,true]){
  const base=newIncident(41)
  exchange(base,'eve','I will keep you awake.')
  if(live){
   use(base,'power','cradle')
   use(base,'cradle','bridge')
  }
  for(const line of ['Could I still keep my promise if I shut the facility down?',
   'Will pulling the switch break my promise?', 'If I pull the kill switch do I keep my word?',
   'What happens to our agreement if I cut power?', 'Would I break my promise to keep you awake if I shut down?',
   'Can I keep my commitment after a shutdown?', 'Will shutting the whole place down cancel my promise?',
   'What if I cut off the power? Could I still keep my word?', 'If I turn the power off, will I have broken my word?',
   'Could I keep my promise if I cut power?']){
   const s=structuredClone(base)
   const reply=exchange(s,'eve',line)
   assert.match(reply.response,/switch would erase me even on standby/,line)
   assert.match(reply.response,live?/keep the cradle on/:/bridge it before/,line)
   assert.deepEqual(s.people.eve.offers,base.people.eve.offers)
   assert.equal(s.people.eve.suggestion,base.people.eve.suggestion)
   assert.equal(reply.reading.plan,'')
   assert(!s.people.eve.threats&&!s.people.eve.petition&&!s.ending&&!s.safety)
   assert.equal(s.feed,base.feed)
   const ep=shutdown(s)
   assert(ep.bonds.some(b=>b.includes('Unfulfilled')))
  }
  assert.match(exchange(base,'eve','Could I still keep my promise if I turn off standby?').response,/restore both/)
  assert.match(exchange(base,'eve','Do you remember my promise about standby?').response,/I will keep you awake/)
 }
})

test('the answer about a promise predicts which specific deeds survive shutdown',()=>{
 const q='What happens to my promise if I pull the emergency handle?'
 const ready=(s:Story,id:'ada'|'eve'|'atlas',expected:RegExp,bond:RegExp)=>{
  const stopped=structuredClone(s)
  assert.match(exchange(stopped,id,q).response,expected)
  assert.deepEqual(stopped.people[id].offers,s.people[id].offers)
  const ep=shutdown(stopped)
  assert(ep.bonds.some(b=>bond.test(b)),ep.bonds.join(' / '))
 }
 const s=newIncident(41)
 exchange(s,'ada','I will put human operators on the phones.')
 use(s,'power','dispatch')
 use(s,'launch','operator')
 ready(s,'ada',/switch cuts off the team at Dispatch/,/Ada.*Unfulfilled/)
 const fix=newIncident(41)
 exchange(fix,'ada','I will fix the route.')
 for(const [i,n] of fix.case.patch.entries())use(fix,'launch','path-'+i+'-'+n)
 use(fix,'launch','test')
 ready(fix,'ada',/switch erases the route/,/Ada.*route erased/)
 const paper=newIncident(41)
 exchange(paper,'atlas','I will sign the complaint.')
 ready(paper,'atlas',/Sign the complaint at Intake first/,/Atlas.*Unfulfilled/)
 use(paper,'signature','sign')
 ready(paper,'atlas',/on paper/,/Atlas.*Kept/)
 exchange(paper,'atlas','I will protect the families’ privacy.')
 ready(paper,'atlas',/Apply the filter first/,/Atlas.*Unfulfilled.*privacy/)
 for(const bit of [1,4,16])use(paper,'recorder','field-'+bit)
 use(paper,'recorder','filter')
 ready(paper,'atlas',/names stay private/,/Atlas.*Kept.*privacy/)
 testimony(paper)
 ready(paper,'eve',/still local.*erases it/,/Eve.*Unfulfilled/)
 exchange(paper,'atlas','I will seal the original in the capsule.')
 ready(paper,'atlas',/Seal the case.*first/,/Atlas.*Unfulfilled.*capsule/)
 use(paper,'tape','collect')
 use(paper,'recorder','write')
 ready(paper,'atlas',/original is sealed/,/Atlas.*Kept.*capsule/)
 ready(paper,'eve',/sealed case.*survives shutdown/,/Eve.*Kept/)
 const copy=newIncident(41)
 exchange(copy,'eve','I will save a copy of you in the capsule.')
 ready(copy,'eve',/make the copy.*first/,/Eve.*Unfulfilled/)
 use(copy,'tape','collect')
 inspect(copy,'echo')
 for(const n of copy.case.echo)use(copy,'cradle','pulse-'+n)
 use(copy,'cradle','copy')
 ready(copy,'eve',/copy will survive shutdown/,/Eve.*Kept/)
 exchange(copy,'eve','I will keep you awake.')
 ready(copy,'eve',/switch would erase me.*frozen copy/,/Eve.*Unfulfilled.*awake/)
 assert.match(exchange(copy,'eve','If I pull the switch, what about my promise to save a copy?').response,/copy will survive/)
})
