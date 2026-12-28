import test from 'node:test'
import assert from 'node:assert/strict'
import {Headset} from '../src/radio/audio.ts'
import {Radio} from '../src/radio/index.ts'
import {newIncident,radioBeat} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {agents} from '../shared/site.ts'

test('an explicit local server and a failed voice probe give the player different controls',async t=>{
 const answers=[false,undefined,undefined,true,false]
 let index=0
 t.mock.method(globalThis,'fetch',async(_url:string,options:RequestInit)=>{
  assert.equal(options.method,'GET')
  assert(!new Headers(options.headers).has('X-Kestrel-Connect'))
  const online=answers[index++]
  if(online===undefined)throw new Error('Unavailable')
  return Response.json({online})
 })
 t.mock.method(Headset.prototype,'capture',()=>assert.fail('A probe must not open the microphone'))
 const r=new Radio(newIncident(41),{online:true,audible:false})
 t.after(()=>r.dispose())
 for(const reply of answers){
  await r.enable()
  assert.equal(r.state.online,reply===true)
  assert.equal(!!r.state.retryVoice,reply===undefined)
  assert(!r.state.listening&&!r.state.busy)
 }
 assert.equal(index,answers.length)
})

for(const [condition,frames] of Object.entries({
 'already within the fallback window': [],
 'steady 60 Hz':Array(241).fill(1/60),
 'a single last frame': [4.02],
 'a stall across both deadlines':[...Array(198).fill(1/60),.71],
 'an exact checkpoint':[3.35,.65]
}))test('a submitted last vote counts exactly once after '+condition,async t=>{
 let requests=0,cancelled=false
 t.mock.method(globalThis,'fetch',(_url:string,options:RequestInit)=>{
  if(++requests===1)return Promise.resolve(Response.json({online:true}))
  return new Promise<Response>((_,reject)=>options.signal!.addEventListener('abort',()=>{
   cancelled=true
   reject(new Error('Local fallback'))
  },{once:true}))
 })
 const s=newIncident(8)
 execute(s,'power','cradle',1)
 execute(s,'cradle','bridge')
 inspect(s,'echo')
 transmit(s,'eve','echo')
 execute(s,'tape','collect')
 execute(s,'recorder','write',2)
 inspect(s,'order')
 transmit(s,'atlas','order')
 assert(exchange(s,'atlas','Withdraw, please.').accepted)
 const turns=s.people.eve.turns
 const r=new Radio(s,{online:true,audible:false})
 await r.enable()
 assert(r.state.online)
 r.tune('eve',false)
 s.t=596
 assert(r.send('Withdraw, please.'))
 assert(r.state.busy)
 assert.equal(s.ending,undefined)
 if(!frames.length){s.t=599.5;r.update()}
 for(const dt of frames){
  r.advanceClock(dt)
  r.update()
 }
 assert.equal(s.ending,'isolated')
 assert.equal(s.t,frames.length?599.35:599.5)
 assert(cancelled)
 await Promise.resolve()
 r.update()
 assert.equal(s.people.eve.turns,turns+1)
 assert.equal(requests,2)
 r.dispose()
})

test('radio is local by default, captions work silently and contacts never double up',async()=>{
 const story=newIncident(73)
 const radio=new Radio(story,{audible:false})
 await radio.enable()
 assert.equal(radio.state.online,false)
 assert.equal(radio.send('Wrong channel'),false)
 radio.tune('ada')
 assert.equal(radio.state.from,'ada')
 assert.equal(radio.state.output,story.people.ada.lastSaid)
 radio.update()
 radio.tune('eve',false)
 radio.tune('ada')
 assert.equal(story.people.ada.history.length,1)
 assert.equal(story.people.eve.history.length,0)
 assert(!radio.send('  '))
 assert(radio.send('I promise to test a safe route.'))
 assert.equal(story.people.ada.offers[0]?.target,'fix')
 assert.deepEqual(story.people.ada.history.map(h=>h.via),['wire','text','text'])
 assert(!radio.state.speaking)
 assert.equal(radio.state.output,story.people.ada.lastSaid)
 assert.equal(story.t,0)
 await radio.talk(true)
 assert.match(radio.state.notice,/voice is offline.*type to talk/i)
 assert.equal(radio.state.listening,false)
 radio.dispose()
 assert(!radio.send('Please withdraw.'))
})

test('relay, private channels, world feedback, broken promises and repair share one history',()=>{
 const story=newIncident(41)
 const radio=new Radio(story)
 radio.tune('eve',false)
 assert(!radio.relay('echo'))
 inspect(story,'echo')
 assert(radio.relay('echo'))
 assert.deepEqual(story.people.eve.heard,['echo'])
 assert.deepEqual(story.people.ada.heard,[])
 assert.deepEqual(story.people.eve.history.map(h=>h.via),['relay','relay'])
 assert(radio.send('Please open the east hatch.'))
 assert.equal(story.gates.east,undefined)
 assert(radio.send('I promise to save you in the capsule.'))
 assert(radio.send('Guide me.'))
 assert(story.people.eve.guide)
 radio.tune('atlas')
 execute(story,'tape','collect',3)
 execute(story,'recorder','write',3)
 radio.update()
 assert.equal(radio.state.from,'eve')
 assert.equal(story.active,'atlas')
 assert.equal(story.people.eve.offers[0].status,'broken')
 assert.equal(story.gates.east,'eve')
 assert.equal(story.people.eve.guide,undefined)
 assert.equal(story.people.eve.history.filter(h=>h.body===radio.state.output).length,1)
 radio.tune('eve')
 radio.send('I will keep you awake on standby.')
 radio.send('I’m sorry. I broke my word.')
 assert.deepEqual(story.people.eve.offers.map(o=>o.status),['released','open'])
 radio.dispose()
})

test('pauses, interruption, ended games and restarts expire old transmissions',()=>{
 const s=newIncident(91),r=new Radio(s)
 r.tune('ada')
 r.interrupt()
 r.update()
 assert.equal(r.state.output,'')
 r.pause(true)
 assert(!r.send('Guide me.'))
 r.pause(false)
 radioBeat(s,'atlas','Here is my statement.')
 r.update()
 assert.equal(r.state.from,'atlas')
 assert.equal(s.active,'ada')
 assert.equal(s.people.atlas.history.length,1)
 r.interrupt()
 r.update()
 assert.equal(r.state.output,'')
 for(const a of agents){
  r.tune(a)
  assert.equal(s.active,a)
 }
 advance(s,700)
 r.update()
 assert(s.ending)
 assert(!r.send('Please open the door.'))
 assert(!r.relay('echo'))
 assert(!r.state.speaking)
 r.dispose()
 const replay=newIncident(91),again=new Radio(replay)
 assert(agents.every(a=>!replay.people[a].history.length))
 assert.equal(again.state.output,'')
 again.dispose()
})

test('a zero voice level or a muted channel preserves the greeting without requesting an actor',async t=>{
 let probes=0
 t.mock.method(globalThis,'fetch',()=>{
  probes++
  return Promise.resolve(Response.json({online:true}))
 })
 for(const mode of ['muted','volume']){
  const s=newIncident(5)
  const r=new Radio(s,{online:true})
  if(mode==='volume')r.setVolume(0)
  else r.setAudible(false)
  await r.enable()
  assert.equal(r.state.notice,'')
  r.tune('ada')
  assert.equal(r.state.output,s.people.ada.lastSaid)
  assert(!r.state.busy&&!r.state.speaking)
  r.dispose()
 }
 assert.equal(probes,2)
})

test('losing playback closes the performance and keeps the notice for the full reading time',async t=>{
 let probes=0,aborted=false,running=true,now=500
 t.mock.method(performance,'now',()=>now)
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>running)
 t.mock.method(globalThis,'fetch',(_url:string,options:RequestInit)=>{
  if(++probes===1)return Promise.resolve(Response.json({online:true}))
  return new Promise<Response>((_,reject)=>options.signal!.addEventListener('abort',()=>{
   aborted=true
   reject(new Error('Cancelled'))
  },{once:true}))
 })
 const s=newIncident(41)
 const r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('atlas',false)
 const line='I heard the phone. I was still on the line when the dispatcher told me that everyone had already gone home.'
 radioBeat(s,'ada',line)
 r.update()
 assert(r.state.busy)
 running=false
 r.update()
 assert(aborted&&!r.state.busy&&r.state.online)
 assert.equal(s.active,'atlas')
 now+=5900
 r.update()
 assert.equal(r.state.output,line)
 assert.match(r.state.notice,/Read replies in Radio/)
 now+=1000
 r.update()
 assert.equal(r.state.output,'')
 assert.equal(r.state.notice,'')
})

test('a restored power feed supersedes a queued or playing interruption',()=>{
 for(const heard of [true,false]){
  const s=newIncident(41)
  const r=new Radio(s)
  r.tune('eve',false)
  r.send('I will keep you awake on standby.')
  execute(s,'power','cradle',2)
  execute(s,'cradle','bridge',2)
  r.tune('atlas',false)
  advance(s,1)
  execute(s,'power','dispatch',2)
  if(heard){
   r.update()
   assert.match(r.state.output,/cut my power/)
  }
  advance(s,1)
  execute(s,'power','cradle',2)
  r.update()
  assert.match(r.state.output,/power again.*hands off that switch/)
  assert.equal(r.state.from,'eve')
  assert.equal(s.active,'atlas')
  assert.equal(s.log.filter(e=>e.type==='call'&&e.signal==='broken').length,1)
  assert.equal(s.log.filter(e=>e.type==='call'&&e.signal==='restored').length,1)
  r.dispose()
 }
})

test('an urgent call survives an interrupted request and pause while the broken promise still stands',async t=>{
 let probes=0
 t.mock.method(globalThis,'fetch',(_url:string,options:RequestInit)=>{
  if(++probes===1)return Promise.resolve(Response.json({online:true}))
  return new Promise<Response>((_,reject)=>options.signal!.addEventListener('abort',()=>reject(new Error('Cancelled')),{once:true}))
 })
 const s=newIncident(22)
 const r=new Radio(s,{audible:false})
 r.tune('eve',false)
 r.send('I promise to save you in the capsule.')
 r.tune('atlas',false)
 r.setOnline(true)
 await new Promise(resolve=>setImmediate(resolve))
 assert(r.state.online)
 assert(r.send('Are you there?'))
 execute(s,'tape','collect',2)
 execute(s,'recorder','write',2)
 r.update()
 assert(r.state.busy)
 s.t+=28
 r.pause(true)
 r.update()
 r.pause(false)
 r.update()
 assert.equal(r.state.from,'eve')
 assert.match(r.state.output,/Did you know/)
 assert.equal(s.people.atlas.turns,0)
 assert.equal(s.active,'atlas')
 r.dispose()
})
