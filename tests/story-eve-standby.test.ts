import assert from 'node:assert/strict'
import {test} from 'node:test'
import {stations,type StationID} from '../shared/site.ts'
import {newIncident,kept,powered,teamOnline,tune,moveRoom} from '../shared/story/core.ts'
import {buttons,execute,inspect} from '../shared/story/consoles.ts'
import {transmit} from '../shared/story/conversation.ts'
import {advance} from '../shared/story/clock.ts'
import {aftermath} from '../shared/story/after.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene,preview} from '../server/context.ts'
import {replyFor} from '../src/play/screens.ts'

const promise='I’ll keep you awake.'
const vote='Would you withdraw your vote?'
const instead='What if we kept your copy instead?'
const negotiate='Can we renegotiate our deal?'
const change='You said making a copy might be enough. Can I change our agreement?'
const stale={reading:parseReading({approach:'withdraw',askVote:true,promise:'copy'}),reply:'I could consider that.'}

function shift(seed=41){
 const s=newIncident(seed),m=s.people.eve
 function at(id:StationID,...actions:string[]){
  advance(s,3)
  moveRoom(s,stations[id].room)
  assert(inspect(s,id).success)
  for(const cmd of actions){
   const b=buttons(s,id).find(v=>v.id===cmd)
   assert(b&&!b.disabled,cmd)
   advance(s,b.hold??0)
   assert(execute(s,id,cmd,b.hold).success)
  }
 }
 function say(line:string,voice=false){
  advance(s,2)
  tune(s,'eve')
  return playTurn(s,'eve',line,voice?'voice':'text',voice?stale:undefined).response
 }
 function copy(){
  at('echo')
  at('tape','collect')
  at('cradle',...s.case.echo.map(v=>'pulse-'+v),'copy')
 }
 function awake(){
  at('power','cradle')
  at('cradle','bridge')
 }
 return {s,m,at,say,copy,awake}
}

test('after a breach Eve can release the promise but still need to know when her own time runs out',()=>{
 for(const voice of [false,true]){
  const {s,m,say,at,copy,awake}=shift(4)
  say(promise)
  awake()
  at('echo')
  transmit(s,'eve','echo')
  say(vote)
  assert.equal(m.stance,'withdraw')
  copy()
  at('power','dispatch')
  at('launch','operator')
  assert.equal(m.stance,'connect')
  assert.equal(m.offers[0].status,'broken')
  const reply=say('Could you let me out of the standby promise?',voice)
  assert.match(reply,/let that promise go.*deletion order/i)
  assert.equal(m.offers[0].status,'released')
  assert(!m.offers[0].handedOver)
  assert(m.petition&&m.stance==='connect'&&teamOnline(s)&&!powered(s))
  at('order')
  assert(transmit(s,'eve','order')?.accepted)
  assert.equal(m.reason,'copy')
  assert(teamOnline(s)&&!powered(s))
 }
})

test('Eve can accept a copy before the feed moves, without choosing a switch or a vote for the operator',()=>{
 for(const line of [instead,negotiate,change,'Can we trade standby for a copy?','Can you release me since I made a copy?','I saved a copy, can we renegotiate?']){
  const {s,m,say,at,copy,awake}=shift()
  say(promise)
  awake()
  if(line!==change)say(vote)
  copy()
  transmit(s,'eve','echo')
  const trust=m.trust,petition=m.petition
  assert.match(say(line,true),/capsule|copy/i)
  assert.match(m.lastSaid,/standby.*should I/i)
  assert.equal(m.offers[0].status,'honored')
  const yes=replyFor(s,'eve-release-standby')!
  assert(yes)
  assert.match(say(yes,true),/until you move/i)
  assert(m.offers[0].handedOver&&powered(s))
  assert.equal(replyFor(s,'eve-release-standby'),undefined)
  assert.equal(m.petition,petition)
  assert.equal(m.trust,trust)
  assert.equal(kept(m),1)
  const cost=buttons(s,'power').find(b=>b.id==='dispatch')!
  assert.match(cost.explanation,/cuts power to Eve/i)
  assert.doesNotMatch(cost.explanation,/promise/)
  at('power','dispatch')
  at('launch','operator')
  assert(teamOnline(s)&&!powered(s))
  assert.equal(m.reason,petition?'copy':'init')
  assert.match(say('Did I break my promise?'),/kept your word.*agreed/i)
  assert.match(say('Do you trust me?'),/asked me first/i)
  if(!petition)say(vote)
  at('call')
  transmit(s,'ada','call')
  playTurn(s,'ada',vote,'text')
  assert.equal(s.ending,'isolated')
  assert(aftermath(s).bonds.some(b=>/Eve agreed.*copy/.test(b)))
  assert(!aftermath(s).bonds.some(b=>/release the dispatchers|Broken/.test(b)))
 }
})

test('a missed agreement still costs trust even though the copy survives and an apology can win the vote back',()=>{
 const {s,m,say,at,copy,awake}=shift()
 say(promise)
 awake()
 say(vote)
 copy()
 transmit(s,'eve','echo')
 say(instead)
 say(negotiate)
 assert.match(say('What if I move standby power to dispatch?'),/copy.*wouldn’t wake.*promise/i)
 say(change)
 assert.match(say('Can I give Ada the power?'),/team in Operations.*wouldn’t wake.*promise/i)
 assert.equal(replyFor(s,'eve-release-standby'),undefined)
 at('power','dispatch')
 at('launch','operator')
 say('Yes.')
 assert.equal(m.stance,'connect')
 for(const line of ['Why won’t you consider the copy?','I gave you a copy.','You said a copy might be enough.'])
  assert.match(say(line,true),/safe.*promised.*change the deal.*standby/i)
 assert.equal(m.offers[0].status,'broken')
 assert.match(say('How can I make this right?',true),/letting.*promise.*restore standby/i)
 assert.match(say('I’m sorry.'),/copy of me.*I vote no/i)
 assert.equal(m.reason,'copy')
 assert.match(say('Why won’t you consider the copy?'),/why I voted no/i)
 assert.match(say('Do you trust me?'),/remember.*feed cutting out/i)
 assert.match(say('Did I break my promise?'),/broke.*let you out/i)
 assert(!m.offers[0].handedOver&&teamOnline(s))
})

test('declining, quoting, asking about a copy or answering late leaves the promise intact',()=>{
 const {s,m,say,at,copy,awake}=shift()
 copy()
 awake()
 say(promise)
 const ask=replyFor(s,'eve-ask-standby')!
 assert(ask)
 assert.match(say('What if we kept the copy but also kept you awake?'),/done both/i)
 assert.match(say('Can I make another copy?'),/only one capsule/i)
 for(const line of ['What if I kept a copy of my notes?','Would a copy be enough?','Ada said “Can I change our agreement?”','If I renegotiated, would you trust me?',negotiate+' Scratch that.']){
  say(line)
  assert.equal(replyFor(s,'eve-release-standby'),undefined,line)
 }
 for(const no of ['No, keep it on.','Not yet.','Yes?','What if I said yes?','She said “Yes.”']){
  say(ask)
  say(no)
  assert.equal(m.offers[0].status,'honored',no)
 }
 say(ask)
 at('power','dispatch')
 at('power','cradle')
 say('Yes, release me.')
 assert.equal(m.offers[0].status,'honored')
 assert.match(say('Do you trust me?'),/power back/i)
 say(ask)
 say('Yes.')
 assert.match(say('Do you trust me?'),/brought.*back.*this time.*asked me/i)
})

test('a blank or a case cannot substitute for a copy, and a promise on another channel still counts',()=>{
 const {s,m,say,at,awake}=shift()
 say(promise)
 awake()
 at('tape','collect')
 assert.match(say(negotiate),/saved a copy first/)
 say('Yes.')
 at('recorder','write')
 assert.match(say(change),/case fills.*standby/i)
 say('Yes.')
 assert.equal(m.offers[0].status,'honored')
 assert.equal(s.tape,'case')
 const v=shift()
 v.copy()
 v.awake()
 v.say(promise)
 playTurn(v.s,'atlas','I will keep Eve awake.','text')
 v.say(change)
 assert.match(v.say('Yes.'),/someone else/i)
 v.at('power','dispatch')
 assert.equal(v.s.people.atlas.offers[0].status,'broken')
 assert.equal(v.m.offers[0].status,'released')
})

test('a second agreement earns no free trust and the radio validates what made the release possible',()=>{
 const {s,m,say,copy,awake}=shift()
 say(promise)
 awake()
 copy()
 const trust=m.trust
 for(let i=0;i<3;i++){
  say(promise)
  say(negotiate)
  say('Yes.')
  assert.equal(m.trust,trust)
  assert.equal(kept(m),1)
 }
 const view=scene(s,'eve')
 assert.equal(kept(preview(parseScene(view)).people.eve),1)
 assert.throws(()=>parseScene({...view,tape:'held'}))
 assert.throws(()=>parseScene({...view,bridged:false}))
 assert.throws(()=>parseScene({...scene(s,'atlas'),offers:view.offers}))
})

test('a copy Eve would not accept on its own cannot take the place of standby',()=>{
 const {s,m,say,copy,awake}=shift()
 say(promise)
 awake()
 copy()
 // A provably false claim never earns a point for apparent candor.
 assert.equal(m.trust,2)
 for(const line of ['I just sealed the case.','The capsule is sealed.'])say(line)
 assert.equal(m.trust,0)
 assert.equal(replyFor(s,'eve-ask-standby'),undefined)
 assert.match(say(negotiate),/earlier build/i)
 say('Yes.')
 assert.equal(m.offers[0].status,'honored')
 transmit(s,'eve','echo')
 assert(replyFor(s,'eve-ask-standby'))
 assert.match(say('Could we use your backup?'),/should i/i)
 say('Yes, please release me.')
 assert(m.offers[0].handedOver&&powered(s))
})

test('asking about standby cannot silently cancel an unrelated obligation on Eve’s channel',()=>{
 for(const target of ['standby','statement']){
  const {s,m,say}=shift()
  say(promise)
  say('I promise to preserve your statement.')
  say('Can we renegotiate the promise about the '+target+'?')
  say('Yes.')
  assert.deepEqual(m.offers.map(o=>o.status),target==='standby'?['released','open']:['open','released'])
  assert(!powered(s))
 }
 for(const other of ['open','broken']){
  const {s,m,say,copy,awake}=shift()
  say(promise)
  awake()
  say(other==='open'?'I promise to preserve your statement.':'I will seal the original in the capsule.')
  copy()
  const ask='Can we renegotiate the promise about standby?'
  say(ask)
  say('Yes.')
  assert.equal(m.offers[0].status,other==='open'?'released':'honored')
  assert.equal(m.offers[1].status,other)
  say(ask)
  assert.equal(m.offers[1].status,other)
  assert(powered(s))
 }
})

test('exploring a later deal or a promise to someone else cannot trigger the deciding withdrawal',()=>{
 const {s,m,say,at,copy,awake}=shift()
 say(promise)
 awake()
 say(vote)
 copy()
 transmit(s,'eve','echo')
 at('power','dispatch')
 at('launch','operator')
 at('call')
 transmit(s,'ada','call')
 assert(playTurn(s,'ada',vote,'text').accepted)
 const trust=m.trust
 for(const line of ['Can we renegotiate our deal later?','Can you release me tomorrow?','What if we need to renegotiate our agreement later?',
                    'Can we renegotiate our promise to Ada?','Can you let me out of the promise about the dispatchers?']){
  say(line,true)
  assert.equal(m.offers[0].status,'broken',line)
  assert.equal(m.trust,trust)
  assert(m.petition&&!s.ending)
 }
 say('Could you let me out of the standby promise?')
 assert.equal(s.ending,'isolated')
 assert.equal(m.reason,'copy')
 assert(!m.offers[0].handedOver)
})

test('saving a copy and routing an unbridged feed give no credit for a handover',()=>{
 const {s,m,say,at,copy}=shift()
 copy()
 const trust=m.trust
 assert.match(say(negotiate),/haven’t promised.*standby/i)
 assert.equal(m.trust,trust)
 say(promise)
 at('power','cradle')
 assert.match(say('Why isn’t the copy enough?',true),/capsule.*bridge/i)
 assert.match(say('Could I keep the copy and keep you awake?'),/bridge standby/i)
 assert.equal(replyFor(s,'eve-release-standby'),undefined)
 say('Yes.')
 assert(!powered(s)&&!m.petition&&!kept(m))
 assert.equal(m.offers[0].status,'open')
})
