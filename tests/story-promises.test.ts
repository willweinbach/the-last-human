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
 assert.match(quote.text,/dispatch|operator|calls/i)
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
