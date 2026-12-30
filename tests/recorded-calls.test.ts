import {test,type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {setImmediate as tick} from 'node:timers/promises'
import {agents} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {hospitalGreeting,initialLine} from '../shared/story/conversation.ts'
import {callQuestion,contactQuestion} from '../shared/story/followup.ts'
import {Arrival} from '../src/radio/arrival.ts'
import {Headset} from '../src/radio/audio.ts'
import {calls,recordedCall} from '../src/radio/calls.ts'
import {Radio} from '../src/radio/index.ts'

test('only a complete scripted line from the right actor can select a game recording',()=>{
 const assets=new Set<string>()
 for(const id of agents){
  for(const [line,name] of calls[id]){
   assert.match(name,new RegExp('^'+id+'-[a-z]+-[0-9]+$'))
   const url=recordedCall(id,line)!
   assert(url.pathname.endsWith('/calls/'+name+'.mp3'))
   const bytes=readFileSync(url)
   assert(bytes.length>4096&&bytes[0]===255&&(bytes[1]&224)===224)
   assert(!assets.has(name+'.mp3'))
   assets.add(name+'.mp3')
  }
 }
 assert.deepEqual(new Set(readdirSync('src/radio/calls')),assets)
 assert(recordedCall('ada',hospitalGreeting))
 assert.equal(recordedCall('atlas',hospitalGreeting),undefined)
 assert.equal(recordedCall('ada',hospitalGreeting+' Where is June?'),undefined)
 assert.equal(recordedCall('eve','../../somebody-else.mp3'),undefined)
})

test('every opening variant and scheduled call on unattended shifts has a matching take',()=>{
 assert(recordedCall('ada',callQuestion))
 for(const id of ['atlas','eve'] as const)assert(recordedCall(id,contactQuestion))
 const spoken=new Set<string>()
 for(let seed=0;seed<250;seed++){
  const s=newIncident(seed)
  const opening=new Arrival(s)
  for(const id of agents)assert(recordedCall(id,initialLine(s,id)))
  assert(recordedCall('ada',opening.greeting('ada')))
  tune(s,'ada')
  advance(s,599)
  for(const e of s.log){
   if(e.type!=='call')continue
   assert(e.from&&recordedCall(e.from,e.text),e.from+' '+e.text)
   spoken.add(e.from)
  }
 }
 assert.deepEqual(spoken,new Set(agents))
})

function deferred<T>(){
 let resolve!:(value:T)=>void
 const promise=new Promise<T>(done=>{resolve=done})
 return {promise,resolve}
}

function setup(t:TestContext,ready=()=>true,enable=async()=>true){
 const story=newIncident(41)
 const radio=new Radio(story,{online:true})
 t.after(()=>radio.dispose())
 t.mock.method(Headset.prototype,'enable',enable)
 t.mock.getter(Headset.prototype,'ready',ready)
 t.mock.getter(Headset.prototype,'canDecode',ready)
 t.mock.method(Headset.prototype,'capture',()=>assert.fail('A recording must not open the microphone'))
 return {story,radio}
}

for(const outcome of ['play','interrupt','blocked'])test('a slow audio resume respects Retry-After and the queued recording · '+outcome,async t=>{
 let ready=true,probes=0
 const resume=deferred<boolean>()
 const {radio}=setup(t,()=>ready,async()=>ready||resume.promise)
 const clips:string[]=[]
 t.mock.method(Headset.prototype,'playCall',async(url:URL)=>{clips.push(url.pathname);return true})
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{
  assert.equal(init.method,'GET')
  probes++
  return new Response(null,{status:429,headers:{'Retry-After':'60'}})
 })
 await radio.enable()
 assert(radio.state.retryVoice&&!radio.state.online)
 radio.pause(true)
 ready=false
 radio.pause(false)
 const checking=radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 assert.equal(radio.state.output,hospitalGreeting)
 assert.equal(clips.length,0)
 if(outcome==='interrupt')radio.interrupt()
 ready=outcome!=='blocked'
 resume.resolve(ready)
 await checking
 await tick()
 assert.deepEqual(clips,outcome==='play'?[recordedCall('ada',hospitalGreeting)!.pathname]:[])
 if(outcome==='blocked')assert(radio.state.written&&!radio.state.busy)
 assert.equal(probes,1)
 assert(radio.state.retryVoice&&!radio.state.online)
})

test('preparing the selected greeting respects mute, credentials and the actual script',async t=>{
 const {radio,story}=setup(t)
 const get=t.mock.method(globalThis,'fetch',async(_url:URL,_init:RequestInit)=>new Response(new Uint8Array([1])))
 radio.setAudible(false)
 radio.prepareGreeting('ada',hospitalGreeting)
 radio.setAudible(true)
 radio.prepareGreeting('eve',hospitalGreeting)
 assert.equal(get.mock.callCount(),0)
 radio.prepareGreeting('ada',hospitalGreeting)
 assert.equal(get.mock.callCount(),1)
 const [url,init]=get.mock.calls[0].arguments
 assert(url instanceof URL&&init)
 assert.equal(url.href,recordedCall('ada',hospitalGreeting)!.href)
 assert.equal(init.credentials,'omit')
 assert.equal(init.mode,'same-origin')
 assert.equal(init.redirect,'error')
 assert.equal(init.priority,'high')
 assert.equal(story.people.ada.history.length,0)
 assert(!radio.state.listening&&!radio.state.speaking&&!radio.state.output)
 radio.setVolume(0)
 assert(init.signal?.aborted)
 radio.prepareGreeting('ada',hospitalGreeting)
 assert.equal(get.mock.callCount(),1)
})

test('Ada can speak while live availability is pending without a ticket or a duplicate on recovery',async t=>{
 const {story,radio}=setup(t)
 const pending=deferred<Response>()
 const requests:string[]=[]
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{requests.push(init?.method??'GET');return pending.promise})
 const played:URL[]=[]
 t.mock.method(Headset.prototype,'playCall',async(url:URL)=>{played.push(url);return true})
 t.mock.getter(Headset.prototype,'playing',()=>true)
 const checking=radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 await tick()
 assert(radio.state.speaking)
 assert.deepEqual(played,[recordedCall('ada',hospitalGreeting)])
 assert.equal(radio.state.output,hospitalGreeting)
 radio.pause(true)
 pending.resolve(Response.json({online:true,transport:'speech-v1',live:'gpt-live-1.2'}))
 await checking
 radio.pause(false)
 radio.update()
 assert.equal(played.length,1)
 assert.deepEqual(requests,['GET'])
 assert.equal(story.people.ada.history.length,1)
 assert.equal(radio.state.output,hospitalGreeting)
})

test('a canceled download cannot speak over the new channel or retry its ticket',async t=>{
 const {story,radio}=setup(t)
 const requests:string[]=[]
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{
  requests.push(init?.method??'GET')
  return Response.json({online:true,transport:'speech-v1',live:'gpt-live-1.2'})
 })
 const pending=deferred<boolean>(),signals:AbortSignal[]=[]
 t.mock.method(Headset.prototype,'playCall',async(_url:URL,signal:AbortSignal)=>{
  signals.push(signal)
  return signals.length===1?pending.promise:true
 })
 await radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 radio.tune('atlas')
 pending.resolve(false)
 await tick()
 assert.equal(signals.length,2)
 assert(signals[0].aborted&&!signals[1].aborted)
 assert.equal(radio.state.from,'atlas')
 assert.equal(radio.state.output,story.people.atlas.history.at(-1)?.body)
 assert.equal(story.people.ada.history.length,1)
 assert.deepEqual(requests,['GET'])
 radio.setVolume(0)
 assert(signals[1].aborted)
 assert(!radio.state.speaking)
 radio.tune('eve')
 assert.equal(signals.length,2)
 assert.equal(radio.state.from,'eve')
})

for(const action of ['talk','cancel','type','retune'])test('a missing greeting stays interruptible while the hosted ticket is pending · '+action,async t=>{
 const story=newIncident(41)
 const radio=new Radio(story,{online:true,localText:true})
 t.after(()=>radio.dispose())
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'canDecode',()=>true)
 const speaking=action==='talk'||action==='cancel'
 let packet!:(samples:ArrayBuffer)=>void
 const capture=t.mock.method(Headset.prototype,'capture',async(_signal:AbortSignal,send:typeof packet)=>{
  packet=send
  return {stop(){},async release(){}}
 })
 const clips=t.mock.method(Headset.prototype,'playCall',async(url:URL)=>url.pathname.includes('atlas-'))
 const ticket=deferred<Response>(),voiceTicket=deferred<Response>(),posts:RequestInit[]=[]
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{
  if(init.method==='GET')return Response.json({online:true,transport:'speech-v1',live:'gpt-live-1.2'})
  posts.push(init)
  return posts.length===1?ticket.promise:voiceTicket.promise
 })
 await radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 await tick()
 assert.equal(posts.length,1)
 assert.equal(JSON.parse(String(posts[0].body)).kind,'cue')
 assert.equal(capture.mock.callCount(),0)
 radio.tune('ada')
 assert.equal(posts[0].signal?.aborted,false)
 if(speaking){
  await radio.talk(true)
  assert(radio.state.listening)
  packet(new Int16Array(4800).fill(1024).buffer)
 }else if(action==='type'){
  assert(radio.send('Yes.'))
  assert.equal(story.people.ada.turns,1)
 }else radio.tune('atlas')
 assert.equal(posts[0].signal?.aborted,true)
 ticket.resolve(new Response(null,{status:429}))
 await tick()
 assert.equal(posts.length,speaking?2:1)
 assert.equal(capture.mock.callCount(),speaking?1:0)
 assert(radio.state.online)
 assert.equal(story.people.ada.history.filter(h=>h.body===hospitalGreeting).length,1)
 assert.equal(clips.mock.callCount(),action==='retune'?2:1)
 if(action==='retune')assert.equal(radio.state.from,'atlas')
 if(speaking){
  // Ignore the canceled greeting's refusal, but honor the same refusal
  // on the new streaming voice grant once released (or abort on cancel).
  assert(radio.state.listening)
  if(action==='talk'){
   voiceTicket.resolve(new Response(null,{status:429}))
   await radio.talk(false,false)
   await tick()
   assert.equal(posts.length,2)
   assert.deepEqual(JSON.parse(String(posts[1].body)),{actor:'ada',kind:'voice',bytes:0})
   assert(!radio.state.online&&radio.state.retryVoice)
   await radio.talk(true)
   assert.equal(capture.mock.callCount(),1)
  }else{
   await radio.talk(false,true)
   voiceTicket.resolve(new Response(null,{status:429}))
   await tick()
   assert.equal(posts[1].signal?.aborted,true)
   assert(radio.state.online)
  }
 }
})

test('a missing clip tries the approved recording once and finishes with the exact caption if absent',async t=>{
 const {radio}=setup(t)
 const requests:string[]=[]
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{
  requests.push(init?.method??'GET')
  return init?.method==='POST'?new Response(null,{status:204}):Response.json({online:true,transport:'speech-v1'})
 })
 t.mock.method(Headset.prototype,'playCall',async()=>false)
 await radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 for(let i=0;i<20&&radio.state.busy;i++)await tick()
 assert.deepEqual(requests,['GET','POST'])
 assert.equal(radio.state.output,hospitalGreeting)
 assert(radio.state.written&&!radio.state.busy&&!radio.state.speaking)
})

test('an offline service keeps the recorded cue, typed interruption and history available',async t=>{
 const {story,radio}=setup(t)
 const requests:string[]=[]
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{requests.push(init?.method??'GET');return Response.json({online:false})})
 const clips=t.mock.method(Headset.prototype,'playCall',async()=>true)
 await radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 await tick()
 assert.equal(clips.mock.callCount(),1)
 assert(radio.state.speaking&&!radio.state.online)
 assert(radio.send('Yes.'))
 assert.equal(story.people.ada.history[0].body,hospitalGreeting)
 assert.equal(story.people.ada.history[1].body,'Yes.')
 assert.equal(story.people.ada.turns,1)
 assert.deepEqual(requests,['GET'])
})

test('a lost output device leaves a recorded call readable even with the service offline',async t=>{
 let ready=true
 const {radio}=setup(t,()=>ready)
 t.mock.method(globalThis,'fetch',async()=>Response.json({online:false}))
 const starts=t.mock.method(Headset.prototype,'playCall',async()=>true)
 await radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 await tick()
 assert(radio.state.speaking)
 ready=false
 radio.update()
 assert(radio.state.written&&!radio.state.speaking)
 assert.equal(radio.state.output,hospitalGreeting)
 assert.match(radio.state.notice,/playback unavailable/i)
 ready=true
 radio.update()
 assert.equal(starts.mock.callCount(),1)
})

test('interrupting a clip during browser decoding prevents a late start',async t=>{
 const ctx=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
 const decoding=deferred<AudioBuffer>()
 const began=deferred<void>()
 let starts=0
 Object.defineProperty(globalThis,'AudioContext',{configurable:true,value:class {
  state='running'
  async close(){}
  decodeAudioData(){began.resolve();return decoding.promise}
  createBiquadFilter(){starts++;throw Error('Unexpected playback')}
 }})
 t.after(()=>{if(ctx)Object.defineProperty(globalThis,'AudioContext',ctx);else Reflect.deleteProperty(globalThis,'AudioContext')})
 const audio=new Headset()
 t.after(()=>audio.dispose())
 assert(await audio.enable())
 const stop=new AbortController()
 const requests:RequestInit[]=[]
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{requests.push(init!);return new Response(new ArrayBuffer(512))})
 const result=audio.playCall(recordedCall('eve',contactQuestion)!,stop.signal)
 await began.promise
 stop.abort()
 assert.equal(await result,false)
 decoding.resolve({duration:4} as AudioBuffer)
 await tick()
 assert.equal(starts,0)
 assert.equal(requests[0].credentials,'omit')
 assert.equal(requests[0].mode,'same-origin')
 assert.equal(requests[0].redirect,'error')
})

test('a failed take during the initial probe waits for service and never requests that file twice',async t=>{
 const {radio}=setup(t)
 const pending=deferred<Response>()
 const posts:string[]=[]
 t.mock.method(globalThis,'fetch',async(_url:URL|string,init:RequestInit)=>{
  if(init.method==='GET')return pending.promise
  posts.push(init.method!)
  return new Response(new ArrayBuffer(9600),{headers:{'content-type':'application/octet-stream'}})
 })
 const takes=t.mock.method(Headset.prototype,'playCall',async()=>false)
 const sound=t.mock.method(Headset.prototype,'playback',()=>true)
 const checking=radio.enable()
 radio.tune('ada',true,hospitalGreeting)
 await tick()
 assert.equal(takes.mock.callCount(),1)
 assert.equal(posts.length,0)
 pending.resolve(Response.json({online:true,transport:'speech-v1'}))
 await checking
 for(let i=0;i<20&&!sound.mock.callCount();i++)await tick()
 assert.equal(takes.mock.callCount(),1)
 assert.deepEqual(posts,['POST'])
 assert.equal(sound.mock.callCount(),1)
 assert.equal(radio.state.output,hospitalGreeting)
})
