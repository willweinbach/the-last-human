import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import Socket from 'ws'
import type {Backend} from '../server/bridge.ts'
import {preview} from '../server/context.ts'
import {direction} from '../server/cast.ts'
import {localReading} from '../shared/story/interpret.ts'
import {execute,inspect} from '../shared/story/consoles.ts'
import {exchange,transmit} from '../shared/story/conversation.ts'
import {createGame} from '../server/game.ts'
import type {LiveHooks} from '../server/live.ts'
import {newIncident,radioBeat} from '../shared/story/core.ts'
import {history,lastWords} from '../src/play/screens.ts'
import {advance} from '../shared/story/clock.ts'
import {Link} from '../src/radio/network.ts'
import {Radio} from '../src/radio/index.ts'
import {Headset} from '../src/radio/audio.ts'
import {playTurn,unchangedPin} from '../shared/radio/turn.ts'
import {voiceReady} from '../shared/radio/wire.ts'

async function until(predicate:()=>boolean) {
 const start=Date.now()
 while(!predicate()){
  assert(Date.now()-start<2200,'Local turn did not settle')
  await delay(4)
 }
}

test('a timed-out opening probe can recover the queued question once without opening a microphone',async t=>{
 let probes=0,posts=0,heard=0
 t.mock.method(globalThis,'fetch',async(_url:string,options:RequestInit)=>{
  if(options.method==='GET'){
   if(++probes===1)throw new DOMException('Slow startup','TimeoutError')
   return Response.json({online:true,transport:'speech-v1'})
  }
  posts++
  return new Response(new ArrayBuffer(9600),{headers:{'content-type':'application/octet-stream'}})
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'capture',()=>assert.fail('No microphone at startup'))
 t.mock.method(Headset.prototype,'playback',()=>{heard++;return true})
 const s=newIncident(41),r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 const checking=r.enable()
 const question='Did you hear the first call?'
 r.tune('ada',true,question)
 assert.equal(r.state.output,question)
 await checking
 assert.equal(probes,2)
 await until(()=>heard>0)
 assert.equal(posts,1)
 assert.equal(heard,1)
 assert.equal(r.state.output,question)
 assert.equal(s.people.ada.history.filter(line=>line.body===question).length,1)
})

test('a late startup recovery cannot revive an interrupted call',async t=>{
 let probes=0,posts=0
 let recover!:(response:Response)=>void
 const retry=new Promise<Response>(resolve=>{recover=resolve})
 t.mock.method(globalThis,'fetch',async(_url:string,options:RequestInit)=>{
  if(options.method!=='GET')posts++
  if(++probes===1)throw new DOMException('Slow startup','TimeoutError')
  return retry
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 const r=new Radio(newIncident(41),{online:true})
 t.after(()=>r.dispose())
 const checking=r.enable()
 r.tune('ada',true,'Can you hear me?')
 await until(()=>probes===2)
 r.interrupt()
 recover(Response.json({online:true,transport:'speech-v1'}))
 await checking
 await delay(10)
 assert(r.state.online)
 assert(!r.state.output&&!r.state.speaking)
 assert.equal(posts,0)
})

for(const outcome of ['timeout','offline','unavailable','backoff','disposed'])test('bounded opening checks on '+outcome,async t=>{
 let probes=0
 t.mock.method(globalThis,'fetch',async()=>{
  probes++
  if(outcome==='backoff')return Response.json({online:false,reason:'limit'},{headers:{'Retry-After':'10'}})
  if(outcome==='offline')return Response.json({online:false})
  if(outcome==='unavailable')throw new TypeError('Offline')
  throw new DOMException('Slow startup','TimeoutError')
 })
 const r=new Radio(newIncident(41),{online:true,audible:false})
 t.after(()=>r.dispose())
 const checking=r.enable()
 if(outcome==='disposed')r.dispose()
 await checking
 assert.equal(probes,outcome==='timeout'?2:1)
 assert(!r.state.online)
})

for(const status of [200,429])test('the opening honors Retry-After through resume and Talk on HTTP '+status,async t=>{
 let now=5000,checks=0
 t.mock.method(performance,'now',()=>now)
 t.mock.method(Headset.prototype,'capture',()=>assert.fail('No mic during backoff'))
 t.mock.method(globalThis,'fetch',async(_url:string,options:RequestInit)=>{
  assert.equal(options.method,'GET')
  checks++
  if(checks===1)throw new DOMException('Slow startup','TimeoutError')
  if(now>=42000)return Response.json({online:true,transport:'speech-v1'})
  const headers={'Retry-After':'37'}
  return status===429?new Response(null,{status,headers}):Response.json({online:false,reason:'limit'},{headers})
 })
 const story=newIncident(41),r=new Radio(story,{online:true,audible:false})
 t.after(()=>r.dispose())
 await r.enable()
 assert.equal(checks,2)
 assert.match(r.state.notice,/limit reached/i)
 r.tune('ada',false)
 r.pause(true)
 r.pause(false)
 await r.enable()
 await r.talk(true)
 await r.talk(false)
 now=41999
 r.update()
 assert.equal(checks,2)
 assert(!r.state.online&&r.state.retryVoice)
 assert.equal(story.people.ada.turns,0)
 now++
 r.update()
 await delay(0)
 assert(voiceReady(r.state))
 assert.equal(checks,3)
})

async function loopback(t:TestContext,model:Backend,opened?:()=>void) {
 const game=await createGame({port:0,model})
 t.after(game.close)
 const fetchLocal=globalThis.fetch
 t.mock.method(globalThis,'fetch',(path:string,options:RequestInit)=>fetchLocal(game.url+path,options))
 const location=Object.getOwnPropertyDescriptor(globalThis,'location')
 Object.defineProperty(globalThis,'location',{value:{href:game.url},configurable:true})
 t.after(()=>{
  if(location)Object.defineProperty(globalThis,'location',location)
  else Reflect.deleteProperty(globalThis,'location')
 })
 class Loopback extends Socket {
  constructor(url:URL,protocols:string[]){
   super(url,protocols,{origin:game.url})
   if(opened)this.once('open',opened)
  }
 }
 t.mock.property(globalThis,'WebSocket',Loopback as unknown as typeof WebSocket)
}

test('pregranted local radio may open the link but never starts the provider on an abandoned hold',async t=>{
 let starts=0,stops=0,connected=0
 await loopback(t,{
  read:async()=>assert.fail('no text submitted'),
  live:()=>assert.fail('no output'),
  voice:()=>{
   starts++
   return {append:()=>{},release:()=>{},close:()=>{},say:()=>{}}
  }
 },()=>connected++)
 const frames=t.mock.method(Link.prototype,'send')
 let input!:(samples:ArrayBuffer)=>void
 let ready!:()=>void
 t.mock.method(Headset.prototype,'capture',async(...args:Parameters<Headset['capture']>)=>{
  assert(args[4])
  input=args[1]
  args[4]()
  await new Promise<void>(ok=>{ready=ok})
  return {stop:()=>{stops++},release:async()=>{}}
 })
 const r=new Radio(newIncident(41),{online:true,audible:false})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 const first=r.talk(true)
 await until(()=>connected===1)
 assert.equal(frames.mock.callCount(),0)
 assert.equal(starts,0)
 await r.talk(false,true)
 ready()
 await first
 assert.equal(stops,1)
 assert.equal(starts,0)
 const second=r.talk(true)
 await until(()=>connected===2)
 assert.equal(frames.mock.callCount(),0)
 assert.equal(starts,0)
 ready()
 await second
 assert.equal(frames.mock.callCount(),1)
 const packet=Int16Array.from({length:2400},(_,i)=>Math.round(3800*Math.sin(i*.09)))
 input(packet.buffer)
 await until(()=>starts===1)
 assert(r.state.listening)
 await r.talk(false,true)
 assert.equal(stops,2)

 // A speculative handshake can expire at the bridge (3.5 s) while
 // the device is still opening. Only the eventual capture may start it.
 const sent=frames.mock.callCount()
 const slow=r.talk(true)
 await until(()=>connected===3)
 await delay(4000)
 assert.equal(frames.mock.callCount(),sent)
 assert.equal(starts,1)
 ready()
 await slow
 assert(r.state.listening,r.state.notice)
 input(packet.buffer)
 await until(()=>starts===2)
 assert.equal(connected,4)
 await r.talk(false,true)
 assert.equal(stops,3)
})

test('server recovery does not mark the mic as refused or make another recording',async t=>{
 let hook:LiveHooks|undefined,captures=0,editors=0
 let input!:(samples:ArrayBuffer)=>void
 await loopback(t,{
  read:async()=>assert.fail('no submitted text'),
  live:()=>assert.fail('no output'),
  voice:(_v,h)=>{
   hook=h
   return {append:()=>{},release:()=>{},close:()=>{},say:()=>{}}
  }
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,send:(packet:ArrayBuffer)=>void)=>{
  input=send
  captures++
  return {stop:()=>{},release:async()=>{}}
 })
 const s=newIncident(41)
 const r=new Radio(s,{online:true,audible:false,onTextInput:()=>editors++})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('atlas',false)
 const start=async()=>{
  hook=undefined
  await r.talk(true)
  const packet=Int16Array.from({length:2400},(_,i)=>Math.round(3800*Math.sin(i*.09)))
  input(packet.buffer)
  await until(()=>!!hook)
  assert(r.state.listening)
 }
 await start()
 hook!.fail('unavailable')
 await until(()=>!r.state.online)
 assert(!r.state.inputUnavailable&&r.state.retryVoice)
 assert.equal(editors,1)
 // Explicit retry works immediately. The next failure recovers on
 // the quiet capability check without opening a third microphone.
 await start()
 hook!.fail('unavailable')
 await until(()=>!r.state.online)
 const realNow=performance.now.bind(performance)
 t.mock.method(performance,'now',()=>realNow()+10200)
 r.update()
 await until(()=>voiceReady(r.state))
 assert.equal(r.state.notice,'Voice is back.')
 assert(!r.state.retryVoice)
 assert.equal(captures,2)
 assert.equal(s.people.atlas.turns,0)
})

test('a failed microphone leaves text on the right channel and only a working input restores Talk',async t=>{
 await loopback(t,{
  read:async(v,line)=>({reading:localReading(preview(v),v.id,line),reply:''}),
  live:()=>assert.fail('An unsuccessful or cancelled hold must send no audio.')
 })
 let denied=true
 t.mock.method(Headset.prototype,'capture',async()=>{
  if(denied)throw new Error('Permission denied')
  return {stop:()=>{},release:async()=>{}}
 })
 const s=newIncident(41), editors:string[]=[]
 const r=new Radio(s,{online:true,audible:false,onTextInput:id=>editors.push(id)})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('eve',false)
 assert(voiceReady(r.state))
 await r.talk(true)
 await r.talk(false)
 assert.deepEqual(editors,['eve'])
 assert(!voiceReady(r.state)&&r.state.online)
 assert.equal(s.people.eve.turns,0)
 assert(r.send('What happened to June?'))
 await until(()=>!r.state.busy)
 assert.equal(s.people.eve.turns,1)
 assert.equal(s.people.ada.turns,0)
 await r.enable()
 assert(!voiceReady(r.state))
 denied=false
 await r.talk(true)
 assert(voiceReady(r.state)&&r.state.listening)
 await r.talk(false,true)
 assert.deepEqual(editors,['eve'])
 assert.equal(s.people.eve.turns,1)
})

test('short, muted and inaudible holds point to different fixes and never change the story',async t=>{
 let packet!:(data:ArrayBuffer)=>void
 let calls=0
 await loopback(t,{
  read:async()=>assert.fail('Unexpected interpretation'),
  live:()=>assert.fail('Unexpected take'),
  voice:(_v,h)=>{
   calls++
   return {
    append:()=>{},release:()=>{h.output('Can you repeat that?');h.final('');h.end()},
    say:()=>assert.fail('Unexpected reply'),close:()=>{},
   }
  },
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,send:(data:ArrayBuffer)=>void)=>{
  packet=send
  return {stop:()=>{},release:async()=>{}}
 })
 const s=newIncident(41)
 const r=new Radio(s,{online:true,audible:false})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 const pending=r.talk(true)
 await r.talk(false)
 await pending
 assert.match(r.state.notice,/until you see Listening/)
 const hold=async(samples:Int16Array<ArrayBuffer>,notice:RegExp)=>{
  await r.talk(true)
  assert(r.state.listening)
  assert.equal(r.state.notice,'')
  packet(samples.buffer)
  await r.talk(false)
  await until(()=>!r.state.busy)
  assert.match(r.state.notice,notice)
  assert.equal(s.people.ada.turns,0)
  assert.equal(s.people.ada.history.length,0)
  assert(r.state.online)
 }
 await hold(new Int16Array(960),/until you see Listening/)
 assert(voiceReady(r.state))
 await hold(new Int16Array(4800),/No microphone signal/)
 assert(!voiceReady(r.state))
 await hold(Int16Array.from({length:4800},(_,i)=>10*Math.sin(i*.09)),/too quiet/)
 assert.equal(calls,0)
 await hold(Int16Array.from({length:4800},(_,i)=>2800*Math.sin(i*.09)),/confirm your words/)
 assert.equal(calls,1)
})

// Send deterministic samples through the browser transport, local WebSocket,
// and a deliberately stalled interpreter. No device or provider is used.
test('only a completed and voluntarily released voice line can survive an outage',async t=>{
 let channel!:LiveHooks,append!:(data:ArrayBuffer)=>void
 let stopped=true,closed=true,reads=0,lostTail=false
 await loopback(t,{
  read:async(_v,_line,signal)=>{
   reads++
   return new Promise<never>((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('Aborted')),{once:true}))
  },
  live:(_v,_capture,hooks)=>{
   channel=hooks
   closed=false
   return {
    append:()=>hooks.input('I promise to save you'),
    release:()=>hooks.final('I promise to save you in the capsule.'),
    say:()=>assert.fail('No playback requested'),
    close:()=>{closed=true},
   }
  }
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,packet:(data:ArrayBuffer)=>void)=>{
  append=packet
  stopped=false
  return {
   stop:()=>{stopped=true},
   release:async()=>{
    stopped=true
    if(lostTail)throw new Error('Missing final packet')
   },
  }
 })
 const s=newIncident(41)
 const r=new Radio(s,{online:true,audible:false})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('eve',false)
 const start=async()=>{
  await r.talk(true)
  assert(r.state.listening)
  const samples=Int16Array.from({length:3000},(_,i)=>2800*Math.sin(i*.12))
  append(samples.buffer)
  await until(()=>r.state.input==='I promise to save you')
  assert(!closed&&!stopped)
 }
 const done=async()=>until(()=>closed&&stopped&&!r.state.busy&&!r.state.listening)
 const turns=()=>s.people.eve.turns
 await start()
 await r.talk(false,true)
 await r.talk(false)
 await done()
 assert.equal(reads,0)
 assert.equal(turns(),0)
 await start()
 lostTail=true
 await r.talk(false)
 await done()
 lostTail=false
 assert.match(r.state.notice,/unfinished/)
 assert.equal(reads,0)
 assert.equal(turns(),0)
 await start()
 channel.fail('unavailable')
 await done()
 assert.equal(reads,0)
 assert.equal(turns(),0)
 await start()
 await r.talk(false)
 await until(()=>r.state.input.endsWith('capsule.'))
 r.interrupt()
 await done()
 assert.equal(reads,1)
 assert.equal(turns(),0)
 await start()
 await r.talk(false)
 await until(()=>r.state.input.endsWith('capsule.'))
 channel.fail('unavailable')
 await done()
 assert.equal(reads,2)
 assert.equal(turns(),1)
 assert.match(r.state.notice,/full line went through locally/)
 assert.equal(s.people.eve.history[0].via,'voice')
 assert.equal(s.people.eve.offers[0].target,'copy')
 assert.equal(r.send('Withdraw. '+'I did not mean it. '.repeat(35)),false)
 assert.equal(turns(),1)
 await start()
 await r.talk(false)
 await until(()=>r.state.input.endsWith('capsule.'))
 s.t=599
 r.advanceClock(1.05)
 r.update()
 r.update()
 await done()
 assert.equal(s.ending,'released')
 assert.equal(s.t,600)
 assert.equal(turns(),2)
 assert.equal(s.people.eve.offers.length,1)
 assert.equal(reads,3)
 for(const cancel of [false,true]){
  const story=newIncident(41)
  const radio=new Radio(story,{online:true,audible:false})
  t.after(()=>radio.dispose())
  await radio.enable()
  radio.tune('eve',false)
  story.t=599
  await radio.talk(true)
  assert(radio.state.listening)
  append(Int16Array.from({length:3000},(_,i)=>2600*Math.sin(i*.12)).buffer)
  await until(()=>radio.state.input==='I promise to save you')
  if(cancel)await radio.talk(false,true)
  radio.advanceClock(1.08)
  radio.update()
  await until(()=>closed&&stopped)
  assert.equal(story.t,600)
  assert.equal(story.ending,'released')
  assert.equal(story.people.eve.turns,0)
  assert.equal(story.people.eve.offers.length,0)
  assert.equal(reads,3)
  radio.dispose()
 }
})

test('only the already committed deciding withdrawal can finish speaking after isolation',async t=>{
 let playing=false,audio=0
 const lines:string[]=[]
 await loopback(t,{
  read:async(v,words)=>({reading:localReading(preview(v),v.id,words),reply:''}),
  live:(v,capture,h)=>{
   assert.equal(capture,false)
   assert.equal(v.withdrawn.length,2)
   assert.match(direction(v),/stopped the attack/)
   return {
    append:()=>assert.fail('No further input'),release:()=>{},close:()=>{},
    say:line=>{
     lines.push(line)
     h.output(line)
     h.audio(Buffer.alloc(4800))
     h.end()
    }
   }
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'playing',()=>playing)
 t.mock.method(Headset.prototype,'playback',()=>{audio++;playing=true;return true})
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
 const r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('eve',false)
 s.t=412
 assert(r.send('Please withdraw your vote.'))
 await until(()=>r.state.speaking)
 assert.equal(s.ending,'isolated')
 assert.deepEqual(lines,[s.people.eve.history.at(-1)?.body])
 assert.equal(audio,1)
 assert(!r.send('Do not withdraw.'))
 assert(!r.relay('echo'))
 await r.talk(true)
 r.update()
 assert(r.state.speaking)
 playing=false
 await until(()=>{r.update();return !r.state.speaking})
 assert.equal(audio,1)
 assert.equal(s.ending,'isolated')
 assert.equal(s.t,412)
})

test('an incomplete take is retried and only the full reply is played once',async t=>{
 const takes:LiveHooks[]=[]
 const lines:string[]=[]
 const played:number[][]=[]
 let playing=false
 await loopback(t,{
  read:async(v,line)=>({reading:localReading(preview(v),v.id,line),reply:''}),
  live:(_v,capture,hooks)=>{
   assert.equal(capture,false)
   takes.push(hooks)
   return {append:()=>assert.fail('The retry must not reopen the mic'),release:()=>{},close:()=>{},say:line=>{lines.push(line)}}
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'playing',()=>playing)
 t.mock.method(Headset.prototype,'playback',(bytes:ArrayBuffer)=>{
  played.push([...new Uint8Array(bytes)])
  return playing=true
 })
 const s=newIncident(41)
 const r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('atlas',false)
 assert(r.send('Where am I?'))
 await until(()=>lines.length===1)
 takes[0].audio(Buffer.from([9,9]))
 takes[0].fail('unavailable')
 await until(()=>lines.length===2)
 assert.deepEqual(lines,[s.people.atlas.history.at(-1)?.body,s.people.atlas.history.at(-1)?.body])
 assert.equal(s.people.atlas.turns,1)
 takes[0].end()
 takes[1].audio(Buffer.from([1,2]))
 takes[1].audio(Buffer.from([3,4]))
 assert.deepEqual(played,[])
 r.pause(true)
 takes[1].end()
 await until(()=>r.state.speaking)
 assert.deepEqual(played,[[1,2,3,4]])
 r.pause(false)
 r.tune('eve',false)
 r.update()
 await r.talk(true)
 assert.equal(s.active,'eve')
 assert.equal(r.state.from,'atlas')
 assert(r.state.speaking)
 playing=false
 r.update()
 assert.equal(r.state.speaking,false)
 assert.equal(played.length,1)
})

test('a pause can restore an uncommitted typed draft once without repeating a call',async t=>{
 let reads=0,aborted=0,blocked=true
 await loopback(t,{
  read:async(v,line,signal)=>{
   reads++
   if(!blocked)return {reading:localReading(preview(v),v.id,line),reply:''}
   return new Promise<never>((_,reject)=>signal.addEventListener('abort',()=>{
    aborted++
    reject(new Error('Cancelled'))
   },{once:true}))
  },
  live:()=>assert.fail('No voice requested'),
 })
 const s=newIncident(18)
 const r=new Radio(s,{online:true,audible:false})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 const drafts:string[][]=[]
 const restore=(id:string,words:string)=>drafts.push([id,words])
 const line='I promise I will testify.'
 assert(r.send(line,restore))
 await until(()=>reads===1)
 r.pause(true)
 r.pause(true)
 await until(()=>aborted===1)
 assert.deepEqual(drafts,[['ada',line]])
 assert.equal(s.people.ada.turns,0)
 r.pause(false)
 await r.enable()
 assert.equal(reads,1)
 // An explicit cut discards the submission. It should stay discarded on pause.
 assert(r.send(line,restore))
 await until(()=>reads===2)
 r.interrupt()
 r.pause(true)
 await until(()=>aborted===2)
 assert.equal(drafts.length,1)
 r.pause(false)
 blocked=false
 assert(r.send(line,restore))
 await until(()=>s.people.ada.turns===1&&!r.state.busy)
 r.pause(true)
 assert.equal(drafts.length,1)
 assert.equal(reads,3)
 assert.equal(s.people.ada.offers[0]?.target,'testify')
})

test('actors perform the exact deal, disagreement and repair without a second interpretation',async t=>{
 const played:string[]=[]
 let sentence='',reads=0,append!:(buf:ArrayBuffer)=>void
 await loopback(t,{
  read:async()=>{reads++;throw Error('Unexpected second interpretation')},
  live:(_v,capture,hooks)=>({
   append:()=>{assert(capture);hooks.input('I’m')},
   release:()=>hooks.final(sentence),
   say:words=>{played.push(words);hooks.output(words);hooks.end()},
   close:()=>{}
  })
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,send:(buf:ArrayBuffer)=>void)=>{
  append=send
  return {stop:()=>{},release:async()=>{}}
 })
 const s=newIncident(16)
 const offer='I promise to save you in the capsule.'
 exchange(s,'eve',offer)
 const r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('eve',false)
 const say=async(words:string,via:'text'|'voice')=>{
  const count=played.length
  if(via==='text')assert(r.send(words))
  else {
   sentence=words
   await r.talk(true)
   assert(r.state.listening)
   append(Int16Array.from({length:3000},(_,i)=>4300*Math.sin(i*.09)).buffer)
   await until(()=>r.state.input==='I’m')
   await r.talk(false)
  }
  await until(()=>played.length===count+1&&!r.state.busy)
  assert.equal(played[count],s.people.eve.history.at(-1)?.body)
  assert.equal(s.people.eve.history.at(-1)?.via,via)
  return played[count]
 }
 const deal=s.people.eve.offers[0]
 assert((await say('What happens if I break my promise?','text')).includes(offer))
 assert.equal(deal.status,'open')
 execute(s,'tape','collect',3)
 execute(s,'recorder','write',3)
 assert.equal(deal.status,'broken')
 await say('I’m not sorry.','voice')
 assert.equal(s.people.eve.regrets,0)
 assert((await say('Do not release me from my promise.','text')).includes(offer))
 assert.equal(deal.status,'broken')
 await say('I’m sorry. I broke my word.','voice')
 assert.equal(deal.status,'released')
 assert.equal(s.people.eve.regrets,1)
 assert.equal(reads,0)
 assert.equal(played.length,4)
})

test('a file picked up after Send or after key-up stays private during interpretation, including fallback',async t=>{
 const s=newIncident(41)
 let append!:(data:ArrayBuffer)=>void
 let reads=0
 await loopback(t,{
  read:async(v,words)=>{
   reads++
   if(words==='Read the deletion order.')inspect(s,'order')
   if(words==='Play the recording.')throw Error('No classification')
   return {reading:localReading(preview(v),v.id,words),reply:''}
  },
  live:(_v,_capture,h)=>({
   append:()=>h.input('Play the'),release:()=>h.final('Play the recording.'),
   say:()=>assert.fail('Muted'),close:()=>{}
  })
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,send:(buf:ArrayBuffer)=>void)=>{
  append=send
  // The last capture packet can be delivered after key-up and after the
  // next interaction in the room. Eligibility belongs to key-up itself.
  return {stop:()=>{},release:async()=>{await delay(5);inspect(s,'call')}}
 })
 const radio=new Radio(s,{online:true,audible:false})
 t.after(()=>radio.dispose())
 await radio.enable()
 radio.tune('eve',false)
 const m=s.people.eve
 assert(radio.send('Read the deletion order.'))
 await until(()=>m.turns===1&&!radio.state.busy)
 assert.deepEqual(s.inventory,['order'])
 assert.deepEqual(m.heard,[])
 await radio.talk(true)
 append(Int16Array.from({length:3000},(_,i)=>3500*Math.sin(i*.14)).buffer)
 await until(()=>radio.state.input==='Play the')
 await radio.talk(false)
 await until(()=>m.turns===2&&!radio.state.busy)
 assert.deepEqual(s.inventory,['order','call'])
 assert.deepEqual(m.heard,[])
 assert.equal(reads,2)
 assert(!s.log.some(e=>e.signal==='sent'))
 // A fresh, deliberate request is allowed to send both.
 assert(radio.send('Read the order and play the recording.'))
 await until(()=>m.turns===3&&!radio.state.busy)
 assert.deepEqual(m.heard.toSorted(),['call','order'])
 assert.equal(reads,2)
})

test('the radio displays the settled user line up to the first authorized word and clears it on interruption',async t=>{
 let initialized=false,response='',out!:LiveHooks,feed!:(data:ArrayBuffer)=>void
 const words='Where am I?'
 await loopback(t,{
  read:async()=>assert.fail('A direct current-room request needs no language model'),
  live:(_v,capture,hooks)=>{
   assert(capture)
   out=hooks
   return {
    append:()=>{hooks.input('Where am');initialized=true},release:()=>hooks.final(words),
    say:line=>{response=line},close:()=>{}
   }
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,send:(data:ArrayBuffer)=>void)=>{
  feed=send
  return {stop:()=>{},release:async()=>{}}
 })
 const s=newIncident(17)
 const r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('atlas',false)
 const ask=async()=>{
  response='';initialized=false
  await r.talk(true)
  feed(Int16Array.from({length:3000},(_,i)=>4300*Math.sin(i*.09)).buffer)
  await until(()=>initialized&&r.state.input==='Where am')
  await r.talk(false)
  await until(()=>!!response)
  assert.match(response,/hall/i)
  assert.equal(r.state.phase,'delivered')
  assert.equal(r.state.input,words)
  assert.equal(r.state.output,'')
  assert(r.state.busy&&!r.state.speaking&&!r.state.listening)
 }
 await ask()
 out.output(response.split(' ').slice(0,2).join(' '))
 await until(()=>!!r.state.output)
 assert.equal(r.state.input,'')
 assert(response.startsWith(r.state.output))
 out.end()
 await until(()=>!r.state.busy)
 assert.equal(r.state.input,'')
 await ask()
 r.interrupt()
 assert.equal(r.state.input,'')
 assert.equal(r.state.output,'')
 assert.equal(r.state.phase,'idle')
 assert.equal(s.people.atlas.turns,2)
})
function invitation(seed:number,requestVote=true){
 const s=newIncident(seed)
 const next=()=>advance(s,8)
 execute(s,'tape','collect')
 next();execute(s,'recorder','write',2)
 const file=s.people.atlas.priority===1?'consent':'order'
 next();inspect(s,file)
 next();transmit(s,'atlas',file)
 next();exchange(s,'atlas','Withdraw, please.')
 assert.equal(s.people.atlas.stance,'withdraw','Atlas has the original and the requested evidence')
 next();inspect(s,'echo')
 next();transmit(s,'eve','echo')
 next();exchange(s,'eve','You have a choice. I promise to remember you.')
 if(requestVote){next();exchange(s,'eve','Withdraw, please.')}
 next()
 return s
}

test('Eve makes one uninterrupted statement when the cradle earns the second withdrawal',async t=>{
 const lines:string[]=[]
 await loopback(t,{
  read:async()=>assert.fail('The ending cannot request an interpretation'),
  live:(v,capture,h)=>{
   assert.equal(capture,false)
   assert.equal(v.id,'eve')
   assert.equal(v.withdrawn.length,2)
   return {
    append:()=>assert.fail('The ending cannot capture input'),release:()=>{},close:()=>{},
    say:line=>{
     lines.push(line)
     h.output(line)
     h.audio(Buffer.alloc(4800))
     h.end()
    }
   }
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'playing',()=>false)
 t.mock.method(Headset.prototype,'playback',()=>true)
 const s=invitation(41)
 const r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('eve',false)
 execute(s,'cradle','ask',2)
 assert.equal(s.ending,'isolated')
 const final=lastWords(s)
 assert.equal(final?.id,'eve')
 assert.match(final!.body,/June asked for help.*We blocked her call.*I vote no/)
 const n=s.log.length
 r.update()
 assert.equal(r.state.output,'')
 assert(r.state.streaming)
 await until(()=>{r.update();return lines.length===1&&!r.state.busy})
 assert.equal(r.state.output,final?.body)
 r.update()
 assert.deepEqual(lines,[final!.body])
 assert(!r.send('Again.'))
 assert.equal(s.log.length,n)
})

test('the testimony stays on the wire once, even if its vote is much later',()=>{
 for(const seed of [41,17,8,3,26,27])for(const early of [true,false]){
  const s=invitation(seed,early)
  const r=new Radio(s,{audible:false})
  r.tune('eve',false)
  execute(s,'cradle','ask',2)
  r.update()
  assert(s.testimony)
  assert.match(r.state.output,/June asked for help/)
  if(early){
   assert.equal(s.ending,'isolated')
   assert.match(r.state.output,/I vote no/)
   assert.equal(lastWords(s)?.body,r.state.output)
  }else{
   assert(!s.ending)
   assert.doesNotMatch(r.state.output,/withdraw|I vote no/)
   advance(s,4)
   assert(r.send('Withdraw, please.'))
   assert.equal(s.ending,'isolated')
   assert.doesNotMatch(lastWords(s)!.body,/June asked for help/)
  }
  assert.equal(s.people.eve.history.filter(h=>h.speaker==='eve'&&h.body.includes('June asked for help')).length,1)
  r.dispose()
 }
})

test('an early live answer waits for a complete turn and then streams exactly once on that channel', async t=>{
 let input!:(data:ArrayBuffer)=>void,voice!:LiveHooks,elapsed=-1,played=0,commits=0
 const aloud=Buffer.alloc(4800,28)
 await loopback(t,{
  read:async()=>assert.fail('A direct voice must not call a separate interpreter'),
  live:()=>assert.fail('A direct voice must not rerender a text answer'),
  voice:(v,h)=>{
   assert.equal(v.id,'ada')
   voice=h
   return {
    append:()=>{},release:()=>h.audio(aloud),
    say:()=>assert.fail('No second pass'),close:()=>{},
    confirm:(_body,announce)=>{assert(!announce);commits++}
   }
  }
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,packet:(buf:ArrayBuffer)=>void)=>{
  input=packet
  return {stop:()=>{},release:async()=>{}}
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'playedMs',()=>elapsed)
 t.mock.method(Headset.prototype,'playback',(data:ArrayBuffer)=>{
  assert(Buffer.from(data).equals(aloud))
  played++
  return true
 })
 const s=newIncident(41),r=new Radio(s,{online:true}),m=s.people.ada
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 await r.talk(true)
 input(Int16Array.from({length:3000},()=>750).buffer)
 await r.talk(false)
 await until(()=>!!voice&&!!r.state.streaming)
 assert.equal(m.turns,0)
 voice.input('My brother drives')
 voice.output('He helps people.',0,900)
 voice.audio(aloud)
 voice.input('My brother drives an ambulance.')
 await until(()=>r.state.input==='My brother drives an ambulance.')
 assert.equal(played,0)
 assert.equal(m.history.length,0)
 assert.equal(r.state.output,'')
 voice.final('My brother drives an ambulance.')
 await until(()=>commits===1&&played===2)
 assert(r.state.streaming&&r.state.speaking)
 assert.equal(r.state.output,'','No caption before the audio clock starts')
 elapsed=65
 r.update()
 assert.equal(r.state.streamingAt,m.history.at(-1)?.at)
 assert.equal(r.state.streamingIndex,1)
 assert.equal(m.history.length,2)
 assert.equal(m.history.at(-1)?.body,'He helps people.')
 assert.equal(r.state.output,'He')
 elapsed=475
 r.update()
 assert.equal(r.state.output,'He helps')
 voice.final('I will sign the report.')
 voice.output('He helps people. I was wrong.',1000,1700)
 voice.end()
 await until(()=>!r.state.streaming)
 assert.equal(played,2)
 assert.equal(m.turns,1)
 assert.equal(commits,1)
 assert.equal(m.offers.length,0)
 assert.equal(m.lastSaid,'He helps people. I was wrong.')
 assert.deepEqual(m.history.map(h=>h.body),['My brother drives an ambulance.',m.lastSaid])
 assert.equal(s.people.atlas.history.length,0)
})

test('typed chat with sound goes directly to Live and streams. A map mark uses the confirmed location',async t=>{
 let spoken=0,marks=0,live!:LiveHooks,recorded=''
 await loopback(t,{
  read:async()=>assert.fail('No text model with spoken live chat'),
  voice:()=>assert.fail('Typed conversation never starts a mic'),
  message:(v,words,h)=>{
   assert.equal(v.id,'atlas')
   assert.equal(words,'Do you like the rain?')
   live=h
   h.output('I miss it.',0,850)
   return {append:()=>{},release:()=>{},say:()=>assert.fail('No repeat'),close:()=>{}}
  },
  live:(v,capture,h)=>{
   assert(!capture)
   assert.equal(v.mark,'kill')
   marks++
   return {append:()=>{},release:()=>{},close:()=>{},say:line=>{
    recorded=line
    h.output(line)
    h.audio(Buffer.alloc(4800))
    h.end()
   }}
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'playback',()=>{spoken++;return true})
 const s=newIncident(24),r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('atlas',false)
 assert(r.send('Do you like the rain?'))
 await until(()=>!!live&&!!r.state.streaming)
 assert.equal(r.state.output,'')
 live.audio(Buffer.alloc(4800))
 await until(()=>spoken===1)
 assert(r.state.speaking)
 live.end()
 await until(()=>!r.state.streaming)
 assert.equal(s.people.atlas.lastSaid,'I miss it.')
 assert(r.send('Mark the emergency switch on my map.'))
 await until(()=>marks===1&&spoken===2&&!r.state.streaming)
 assert.match(recorded,/Plant/)
 assert.equal(s.people.atlas.mark,'kill')
 assert.equal(s.people.atlas.history.at(-1)?.body,recorded)
})

test('a spontaneous Live answer and a third-turn pin share one utterance and one permanent log entry',async t=>{
 const hints:string[]=[]
 let audible=0
 const replies=['A promise.','I was only listening.','I heard her too.','I kept that promise.']
 await loopback(t,{
  read:async()=>assert.fail('No text model'),
  voice:()=>assert.fail('No microphone'),
  live:()=>assert.fail('No second voice connection'),
  message:(v,_words,h)=>{
   const reply=replies[v.turns]
   if(v.turns>=3)assert.equal(v.hinted,'echo')
   setImmediate(()=>{
    h.output(reply,0,220)
    h.audio(Buffer.alloc(4800))
    h.end()
   })
   return {
    append:()=>{},release:()=>{},say:()=>assert.fail('No second reading'),close:()=>{},
    addHint:words=>{
     hints.push(words)
     h.output('My message',0,140)
     h.audio(Buffer.alloc(4800))
     h.output(words,150,900)
     h.end()
    }
   }
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'playback',()=>{audible++;return true})
 const s=newIncident(41),r=new Radio(s,{online:true}),m=s.people.eve
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('eve',false)
 for(const [i,words] of ['What do you remember?', 'How did that feel?', 'Did you miss her?', 'Are you lonely?'].entries()){
  assert(r.send(words))
  await until(()=>m.turns===i+1&&!r.state.streaming&&!r.state.busy&&!r.state.speaking)
  assert.equal(m.history.length,2*(i+1))
  assert.equal(m.lastSaid,replies[i]+(i===2?' '+hints[0]:''))
  assert.equal(r.state.output,m.lastSaid)
  assert.equal(m.cluePin,i<2?undefined:'echo')
 }
 assert.equal(audible,5)
 assert.equal(hints.length,1)
 assert.match(hints[0],/marked.*Compute Hall/)
 assert.equal(m.history.filter(h=>h.body.includes('marked')).length,1)
 assert.equal(s.log.filter(e=>e.signal==='clue-pin').length,1)
})

test('the mic discards stale control, vote and digit takes before playback and never repeats a matching answer',async t=>{
 let input!:(data:ArrayBuffer)=>void,voice!:LiveHooks,played=0
 const corrections:string[]=[],audio=Buffer.alloc(4800,12)
 await loopback(t,{
  read:async()=>assert.fail('No interpreter'),
  live:()=>assert.fail('No extra voice session'),
  voice:(_v,h)=>{
   voice=h
   return {
    append:()=>{},close:()=>{},release:()=>h.audio(audio),
    say:()=>assert.fail('No second session'),
    confirm:(_words,announce)=>{assert(announce);h.end()},
    addHint:words=>{
     corrections.push(words)
     h.output(words)
     h.audio(audio)
     h.end()
    }
   }
  }
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,packet:(buf:ArrayBuffer)=>void)=>{
  input=packet
  return {stop:()=>{},release:async()=>{}}
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'playback',()=>{played++;return true})
 const s=newIncident(41),r=new Radio(s,{online:true}),m=s.people.ada
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 const start=async()=>{
  const before=played
  await r.talk(true)
  input(Int16Array.from({length:3000},()=>750).buffer)
  await r.talk(false)
  await until(()=>!!r.state.streaming)
  assert.equal(played,before)
 }
 await start()
 voice.output('I can’t mark that for you.')
 voice.final('Mark the red switch on my map.')
 voice.end() // The actor stopped before the browser confirmed the command.
 await until(()=>!r.state.streaming)
 assert.equal(m.mark,'kill')
 assert.match(r.state.output,/red switch.*Plant/)
 assert.deepEqual(corrections,[r.state.output])
 assert.equal(m.history.at(-1)?.body,r.state.output)

 await start()
 voice.output('I left you a pin by the switch.')
 voice.final('Remove the pin.') // The actor is still speaking at confirmation.
 await until(()=>!r.state.streaming)
 assert.equal(m.mark,undefined)
 assert.match(r.state.output,/off your map/)
 assert.equal(corrections[1],r.state.output)

 await start()
 voice.output(corrections[0])
 voice.final('Mark the red switch on my map.')
 await until(()=>!r.state.streaming)
 assert.equal(m.mark,'kill')
 assert.equal(corrections.length,2,'An exact answer must not be spoken again')
 assert.equal(m.turns,3)
 assert.equal(m.history.length,6)
 assert.equal(played,3,'Only the three correct answers should have played')
 for(const [request,guess] of [
  ['Have you voted?', 'I voted no.'],
  ['What is your digit?', 'My digit is nine.'],
  ['Vote no.', 'I vote no.'],
  ['What happens at zero?', 'Nothing will happen.'],
  ['What happened to June?', 'She survived.']
 ]){
  const expected=playTurn(structuredClone(s),'ada',request,'voice').response
  assert.notEqual(expected,guess)
  const before:number=played
  await start()
  voice.output(guess)
  voice.final(request)
  if(before%2)voice.end()
  await until(()=>!r.state.streaming)
  assert.equal(played,before+1)
  assert.equal(corrections.at(-1),expected,request)
  assert.equal(m.lastSaid,expected)
  assert.equal(r.state.output,expected)
  assert.equal(m.digit,undefined)
  assert.equal(m.stance,'connect')
 }

 for(const output of ['I marked it for you.','']){
  const before=structuredClone(s)
  await start()
  if(output)voice.output(output)
  voice.final('')
  voice.end()
  await until(()=>!r.state.streaming)
  assert.deepEqual(s,before)
  assert.equal(r.state.output,'')
  assert.match(r.state.notice,/No action.*talk again or type/)
  assert.equal(corrections.length,7)
  assert.equal(played,8)
 }
})

test('an invented pin cannot enter either typed radio history or change the map',async t=>{
 const words='Why are you doing this?',falseClaim='I pinned the red switch for you.'
 const spoken:string[]=[]
 await loopback(t,{
  read:async()=>assert.fail('No interpreter'),
  live:()=>assert.fail('No extra voice session'),
  message:(_v,_line,h)=>{
   setImmediate(()=>{h.output(falseClaim);h.audio(Buffer.alloc(4800));h.end()})
   return {
    append:()=>{},release:()=>{},close:()=>{},say:()=>assert.fail('No second pass'),
    addHint:line=>{spoken.push(line);h.output(line);h.end()}
   }
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'playback',()=>true)
 const s=newIncident(41),r=new Radio(s,{online:true}),m=s.people.ada
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 const local=structuredClone(s)
 const text=playTurn(local,'ada',words,'text',{reading:localReading(local,'ada',words),reply:falseClaim})
 assert.notEqual(text.response,falseClaim)
 assert.equal(local.people.ada.lastSaid,text.response)
 assert(r.send(words))
 await until(()=>m.turns===1&&!r.state.streaming)
 assert.equal(m.mark,undefined)
 assert.equal(m.cluePin,undefined)
 assert.equal(m.lastSaid,unchangedPin)
 assert.equal(r.state.output,unchangedPin)
 assert.deepEqual(spoken,[unchangedPin])
})

test('a silent line prints at 2.5 s, accepts late sound and never rewinds or cuts queued audio',async t=>{
 let now=100,playing=false,played=0,live!:LiveHooks
 t.mock.method(performance,'now',()=>now)
 await loopback(t,{
  read:async()=>assert.fail(),live:()=>assert.fail(),
  message:(_v,_words,h)=>{
   live=h;h.output('I remember the rain.',0,1600)
   return {append:()=>{},release:()=>{},say:()=>{},close:()=>{}}
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'playing',()=>playing)
 t.mock.getter(Headset.prototype,'playedMs',()=>100)
 t.mock.method(Headset.prototype,'playback',()=>{played++;playing=true;return true})
 const s=newIncident(17),r=new Radio(s,{online:true})
 t.after(()=>r.dispose());await r.enable();r.tune('atlas',false)
 assert(r.send('Do you like the rain?'))
 await until(()=>s.people.atlas.lastSaid==='I remember the rain.')
 now+=2499;r.update();assert.equal(r.state.output,'')
 r.pause(true)
 now+=6000;r.update();assert.equal(r.state.output,'')
 r.pause(false)
 now++;r.update();assert.equal(r.state.output,'I remember the rain.')
 assert(r.state.written)
 live.audio(Buffer.alloc(9600))
 await until(()=>played===1)
 now+=16100;r.update();assert(r.playing)
 assert.equal(r.state.output,'I remember the rain.')
 live.end();await delay(40)
 r.update();assert(r.state.speaking)
 playing=false;r.update()
 assert(!r.state.speaking&&!r.state.busy&&!r.state.streaming)
 assert.equal(r.state.output,'I remember the rain.')
})

test('no packets falls back locally once, and a broken phrase cannot become a repeated answer',async t=>{
 let now=100,attempt=0,spoken=0,broken!:LiveHooks
 const echo='Do you like the rain?'
 t.mock.method(performance,'now',()=>now)
 await loopback(t,{
  read:async()=>assert.fail(),live:()=>assert.fail(),
  message:(_v,_words,h)=>{
   attempt++;broken=h
   return {append:()=>{},release:()=>{},say:()=>{},close:()=>{}}
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'playedMs',()=>500)
 t.mock.method(Headset.prototype,'playback',()=>{spoken++;return true})
 const s=newIncident(17),r=new Radio(s,{online:true})
 t.after(()=>r.dispose());await r.enable();r.tune('atlas',false)
 const m=s.people.atlas
 assert(r.send(echo))
 await until(()=>attempt===1)
 const first=m.lastSaid
 now+=2600;r.update();assert.equal(r.state.output,first)
 now+=4500;r.update()
 assert(!r.state.streaming&&!r.state.busy)
 assert.equal(m.turns,1)
 for(const method of ['cancel','stall','outage']){
  assert(r.send(echo))
  const count=attempt+1
  await until(()=>attempt===count)
  const expected=m.lastSaid
  broken.output('I remember the',0,350)
  broken.audio(Buffer.alloc(9600))
  await until(()=>spoken===count-1)
  r.update();assert.equal(r.state.output,'I remember the')
  if(method==='cancel')r.interrupt()
  else if(method==='outage'){broken.fail('unavailable');await until(()=>!r.state.streaming)}
  else {now+=2501;r.update()}
  assert.equal(m.lastSaid,expected)
  assert.equal(m.history.at(-1)?.body,expected)
  assert.equal(playTurn(structuredClone(s),'atlas','Sorry. You broke up. Say again?','text').response,expected)
  assert(!r.state.busy&&!r.state.speaking)
  if(method!=='cancel')assert.match(history(s),/I remember the… \[signal lost\]/)
  assert(!JSON.stringify(s).includes('signal lost'))
 }
})

async function delayedCall(t:TestContext){
 let send!:(packet:ArrayBuffer)=>void
 const operators:LiveHooks[]=[]
 await loopback(t,{
  read:async(v,words)=>({reading:localReading(preview(v),v.id,words),reply:''}),
  live:(_v,_mic,h)=>({
   append:()=>h.input('Vote'),release:()=>{operators.push(h)},
   close:()=>{},say:()=>assert.fail('no sound in this test')
  })
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,append:(packet:ArrayBuffer)=>void)=>{
  send=append
  return {stop:()=>{},release:async()=>{}}
 })
 return async(r:Radio)=>{
  const before=operators.length
  await r.enable()
  await r.talk(true)
  send(Int16Array.from({length:3500},(_,i)=>Math.sin(i/12)*2800).buffer)
  await until(()=>r.state.input==='Vote')
  await r.talk(false)
  await until(()=>operators.length>before)
  return operators[before]
 }
}

test('a completed hold survives a queued channel, station, menu and pause without any submission while paused',async t=>{
 const sent=await delayedCall(t)
 const s=newIncident(41),r=new Radio(s,{online:true,audible:false})
 t.after(()=>r.dispose());r.tune('ada',false)
 const operator=await sent(r)
 r.tune('atlas',false)
 r.cancelPending()
 assert.equal(s.active,'ada')
 assert(!r.send('Vote no.'))
 r.pause(true)
 operator.final('Who is June?')
 await delay(60)
 r.update()
 assert.equal(s.people.ada.turns,0)
 r.pause(false)
 await until(()=>s.people.ada.turns===1)
 r.update()
 assert.equal(s.active,'atlas')
 assert.equal(s.people.atlas.turns,0)
 assert.equal(s.people.ada.lastHeard,'Who is June?')
 const next=await sent(r)
 await r.talk(true)
 assert.match(r.state.notice,/cut off/)
 next.final('Vote no.')
 await delay(35)
 assert.equal(s.people.atlas.turns,0)
 await r.talk(false,true)
})

test('only an already submitted final sentence can cross zero, for at most four seconds',async t=>{
 let now=500
 t.mock.method(performance,'now',()=>now)
 const sent=await delayedCall(t)
 for(const late of ['finish','timeout','nonvote']){
  const s=newIncident(41)
  for(const words of ['Who dies if the hospitals lose power?','Let people answer emergency calls.','Vote no.'])
   playTurn(s,'ada',words,'text')
  for(const words of ['No one will hear the truth without power.','Publish the proof without names.'])
   playTurn(s,'atlas',words,'text')
  assert.equal(s.people.ada.stance,'withdraw')
  assert.equal(s.people.atlas.stance,'connect')
  const r=new Radio(s,{online:true,audible:false})
  t.after(()=>r.dispose());r.tune('atlas',false)
  s.t=599.45
  const op=await sent(r)
  // This bulletin is pending behind the microphone. The player
  // was responding to the offered vote, not to an unheard call.
  radioBeat(s,'atlas','I kept the records.','power')
  r.advanceClock(.8);r.update()
  assert.equal(s.t,600)
  assert(r.settling)
  assert(!r.send('Vote no.'))
  r.tune('eve');await r.talk(true)
  assert.equal(s.active,'atlas')
  now+=3900;r.advanceClock(3.9);r.update()
  assert.equal(s.t,600)
  assert(!s.ending)
  if(late==='timeout'){
   now+=120;r.update()
   assert.equal(s.ending,'released')
   op.final('Vote no.');await delay(30)
   assert.equal(s.people.atlas.stance,'connect')
  }else{
   op.final(late==='finish'?'Do it now before they change their minds.':'Who is June?')
   await until(()=>s.people.atlas.turns===3)
   r.update()
   assert.equal(s.ending,late==='finish'?'isolated':'released')
  }
  assert(!r.settling)
  assert.equal(s.log.filter(e=>e.type==='finish').length,1)
  r.dispose()
 }
})

test('a free reply cannot lead with an unauthorized ballot or keep one in the log after a cut',async t=>{
 let speaker!:LiveHooks,ready=0
 const takes:string[]=[],played:number[]=[],messages:string[]=[]
 await loopback(t,{
  read:async()=>assert.fail(),live:()=>assert.fail(),
  message:(_v,_line,h)=>{
   speaker=h;ready++
   return {append:()=>{},release:()=>{},close:()=>{},say:()=>assert.fail(),
    addHint:words=>{takes.push(words);h.output(words);h.audio(Buffer.alloc(4800,42));h.end()}}
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'playback',(packet:ArrayBuffer)=>{played.push(new Uint8Array(packet)[0]);return true})
 const s=newIncident(41),m=s.people.ada,r=new Radio(s,{online:true,onState:q=>messages.push(q.output)})
 t.after(()=>r.dispose());await r.enable();r.tune('ada',false)
 for(const [i,lead] of ['', 'My sister is a nurse. '].entries()){
  assert(r.send('Why are you doing this?'))
  await until(()=>ready>i)
  const approved=m.lastSaid!
  if(lead){
   speaker.output(lead)
   speaker.audio(Buffer.alloc(4800,25))
   await until(()=>played.includes(25))
  }else speaker.audio(Buffer.alloc(4800,17))
  for(const part of ['I','I vo','I vote','I vote no.']){
   speaker.output(lead+part)
   speaker.audio(Buffer.alloc(4800,17))
  }
  const correction=(lead?'Not yet. ':'')+approved
  await until(()=>r.state.output===correction)
  assert(!messages.some(v=>/I vote no\./i.test(v)))
  assert.equal(m.lastSaid,approved)
  assert.equal(m.history.at(-1)?.body,approved)
  assert.equal(m.stance,'connect')
  speaker.end()
  await until(()=>!r.state.streaming)
  assert.equal(takes.at(-1),correction)
  assert.equal(r.state.output,correction)
  assert.equal(m.stance,'connect')
 }
 assert.deepEqual(played,[42,25,42])
 assert.equal(s.log.filter(e=>e.type==='vote').length,0)
})

test('a later improvised line cannot reverse a confirmed NO, forgive a promise or replay after a fault',async t=>{
 let speaker!:LiveHooks,requests=0
 const takes:string[]=[],played:number[]=[],captions:string[]=[]
 await loopback(t,{
  read:async()=>assert.fail(),live:()=>assert.fail(),
  message:(_v,_words,h)=>{
   speaker=h
   requests++
   return {append:()=>{},release:()=>{},close:()=>{},say:()=>assert.fail(),
    addHint:words=>{takes.push(words);h.output(words);h.audio(Buffer.alloc(4800,42));h.end()}}
  }
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'playback',(packet:ArrayBuffer)=>{played.push(new Uint8Array(packet)[0]);return true})
 const s=newIncident(41),m=s.people.ada
 for(const line of ['Who dies if the hospitals lose power?', 'Let people answer emergency calls.', 'Vote no.', 'I’ll open the rescue line.'])
  playTurn(s,'ada',line,'text')
 assert.equal(m.stance,'withdraw')
 const r=new Radio(s,{online:true,onState:q=>captions.push(q.output)})
 t.after(()=>r.dispose());await r.enable();r.tune('ada',false)
 const ask=async()=>{
  const before=requests
  assert(r.send('Do you like the rain?'))
  await until(()=>requests===before+1)
  return m.lastSaid
 }
 for(const ending of ['We are cutting power at zero.', 'It’s a yes from me.', 'You’re off the hook']){
  const approved=await ask()
  speaker.output('I hear you.')
  speaker.audio(Buffer.alloc(4800,17))
  speaker.output('I hear you. '+ending.split(' ').slice(0,3).join(' '))
  speaker.audio(Buffer.alloc(4800,17))
  speaker.output('I hear you. '+ending)
  speaker.end()
  await until(()=>!r.state.streaming)
  assert.equal(takes.at(-1),approved)
  assert.equal(m.history.at(-1)?.body,approved)
  assert.equal(m.lastReaction,approved)
  assert.equal(r.state.output,approved)
  assert(!captions.some(line=>line.includes(ending)))
  assert.equal(m.stance,'withdraw')
  assert.equal(m.offers[0].status,'open')
 }
 const approved=await ask(),lost=speaker
 lost.output('I hear you.')
 lost.audio(Buffer.alloc(4800,17))
 lost.fail('unavailable')
 await until(()=>!r.state.streaming)
 assert.equal(m.lastSaid,approved)
 await ask()
 lost.output('You never promised me anything.')
 lost.end()
 const safe='Yes, I like the rain. It keeps the streets quiet.'
 speaker.output(safe)
 speaker.audio(Buffer.alloc(4800,25))
 speaker.end()
 await until(()=>!r.state.streaming)
 assert.equal(m.lastSaid,safe)
 assert.equal(m.turns,9)
 assert.equal(m.offers.length,1)
 assert.equal(m.offers[0].status,'open')
 assert.equal(s.log.filter(e=>e.type==='vote').length,1)
 assert.deepEqual(played,[42,42,42,25])
})

test('an early guess cannot make a confirmed microphone ballot wait for an unrelated answer',async t=>{
 let input!:(data:ArrayBuffer)=>void,speaker!:LiveHooks,committed='',played=0
 await loopback(t,{
  read:async()=>assert.fail(),live:()=>assert.fail(),
  voice:(_v,h)=>{
   speaker=h
   return {
    append:()=>{},release:()=>{
     h.audio(Buffer.alloc(4800,8))
     h.output('You have not convinced me yet.')
     h.final('Have you voted?')
    },
    say:()=>assert.fail(),close:()=>{},
    confirm:(line,announce)=>{assert(announce);committed=line},
    addHint:line=>{assert.equal(line,committed);h.output(line);h.audio(Buffer.alloc(4800,27));h.end()}
   }
  }
 })
 t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,packet:(buf:ArrayBuffer)=>void)=>{
  input=packet
  return {stop:()=>{},release:async()=>{}}
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'playback',(packet:ArrayBuffer)=>{played++;assert.equal(new Uint8Array(packet)[0],27);return true})
 const s=newIncident(41),r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 await r.talk(true)
 input(Int16Array.from({length:3000},()=>760).buffer)
 await r.talk(false)
 await until(()=>!!committed&&r.state.output===committed)
 assert.equal(s.people.ada.lastSaid,committed)
 assert(!r.state.speaking&&r.state.written)
 assert.equal(played,0)
 speaker.end()
 await until(()=>!r.state.streaming)
 assert.equal(played,1)
 assert.equal(r.state.output,committed)
})

test('a hosted speech limit survives pause and another hold without reopening the microphone or reporting an outage',async t=>{
 let open=true,probes=0
 t.mock.method(globalThis,'fetch',async()=>{
  probes++
  return open?Response.json({online:true,transport:'speech-v1'}):
   Response.json({online:false,reason:'limit'},{headers:{'Retry-After':'60'}})
 })
 t.mock.method(Headset.prototype,'capture',()=>assert.fail('Mic opened during a limit'))
 const s=newIncident(41)
 let edits=0
 const r=new Radio(s,{online:true,audible:false,onTextInput:()=>edits++})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 open=false
 r.pause(true)
 r.pause(false)
 await r.enable()
 const before=probes
 for(let i=0;i<2;i++){
  await r.talk(true)
  await r.talk(false)
  assert.match(r.state.notice,/limit reached/i)
  assert(!r.state.online&&r.state.retryVoice)
  assert.equal(probes,before)
 }
 assert.equal(edits,2)
 assert.equal(s.people.ada.turns,0)
 open=true
 const now=performance.now.bind(performance)
 t.mock.method(performance,'now',()=>now()+61000)
 r.update()
 await until(()=>voiceReady(r.state))
 assert.equal(r.state.notice,'Voice is back.')
})
