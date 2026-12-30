import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Take,trimLead,settled,SpeechStart,type LiveHooks} from '../server/live.ts'
import {hz,maxPcmBytes} from '../shared/radio/wire.ts'
import {Headset,level} from '../src/radio/audio.ts'
import {diction,speechKey} from '../server/diction.ts'
import {displayTime} from '../shared/story/core.ts'

test('voice remains queued while resume is pending, including a second pause',async t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'AudioContext')
 let state='running'
 const wake:(()=>void)[]=[]
 class Clock {
  get state(){return state}
  async suspend(){state='suspended'}
  resume(){return new Promise<void>(ok=>wake.push(ok))}
  async close(){state='closed'}
 }
 Object.defineProperty(globalThis,'AudioContext',{configurable:true,value:Clock})
 t.after(()=>{
  if(original)Object.defineProperty(globalThis,'AudioContext',original)
  else Reflect.deleteProperty(globalThis,'AudioContext')
 })
 const h=new Headset()
 assert(await h.enable())
 h.holdLine(true)
 await Promise.resolve()
 assert(h.ready)
 h.holdLine(false)
 assert(h.ready)
 h.holdLine(true)
 wake.shift()!()
 await Promise.resolve()
 assert(h.ready)
 h.holdLine(false)
 assert(h.ready)
 state='running'
 wake.shift()!()
 await Promise.resolve()
 assert(h.ready)
 state='suspended'
 assert(!h.ready)
 h.dispose()
})

function fake(t:TestContext,target:object,key:string,value:unknown){
 const previous=Object.getOwnPropertyDescriptor(target,key)
 Object.defineProperty(target,key,{value,configurable:true})
 t.after(()=>{
  if(previous)Object.defineProperty(target,key,previous)
  else Reflect.deleteProperty(target,key)
 })
}

test('an unanswered prompt releases the hold, blocks a duplicate prompt and stops a late grant',async t=>{
 let requests=0,stops=0,grant!:()=>void
 fake(t,globalThis,'AudioContext',class extends EventTarget {
  audioWorklet={}
  state='running'
  async close(){}
 })
 fake(t,navigator,'mediaDevices',{getUserMedia:()=>{
  requests++
  return new Promise(resolve=>{
   grant=()=>resolve({getTracks:()=>[Object.assign(new EventTarget(),{stop:()=>{stops++}})]})
  })
 }})
 const device=new Headset()
 t.after(()=>device.dispose())
 const controller=new AbortController()
 const ignore=()=>{}
 const pending=device.capture(controller.signal,ignore,ignore)
 controller.abort()
 await assert.rejects(pending,/Cancelled/)
 assert(device.waitingForInput)
 await assert.rejects(device.capture(new AbortController().signal,ignore,ignore),/pending/)
 assert.equal(requests,1)
 grant()
 await Promise.resolve()
 assert(!device.waitingForInput)
 assert.equal(stops,1)

 // Permission may have been reset since the last grant. Even when a
 // system sheet eats the key-up, this hold must never become a recording.
 fake(t,navigator,'permissions',{query:async()=>({state:'prompt'})})
 const grants:boolean[]=[]
 const held=new AbortController()
 const swallowed=device.capture(held.signal,()=>assert.fail('Unreleased audio'),ignore,ok=>grants.push(ok))
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(requests,2)
 grant()
 await assert.rejects(swallowed,/Cancelled/)
 assert(!held.signal.aborted)
 assert(!device.waitingForInput)
 assert.equal(stops,2)
 assert.deepEqual(grants,[true])
})

function fakeCapture(t:TestContext,tap:()=>void,port={close(){}}){
 class Endpoint{
  frequency={}
  Q={}
  gain={}
  connect(next:Endpoint){return next}
  disconnect(){}
 }
 fake(t,globalThis,'AudioContext',class extends EventTarget {
  state='running'
  audioWorklet={addModule:async()=>{}}
  createMediaStreamSource(){return new Endpoint()}
  createBiquadFilter(){return new Endpoint()}
  createGain(){return new Endpoint()}
  async close(){}
 })
 fake(t,globalThis,'AudioWorkletNode',class extends Endpoint{
  constructor(){super();tap()}
  port=port
 })
}

for(const outcome of ['delayed','lost','aborted'])test('final microphone packet '+outcome+' · capture stops at key-up and a prefix is never submitted',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 let stops=0,requests=0,closed=0
 const port={
  postMessage(value:string){assert.equal(value,'release');requests++},
  close(){closed++},
  onmessage:(_event:{data:ArrayBuffer|string})=>{}
 }
 fakeCapture(t,()=>{},port)
 fake(t,navigator,'permissions',{query:async()=>({state:'granted'})})
 fake(t,navigator,'mediaDevices',{getUserMedia:async()=>{
  const track=Object.assign(new EventTarget(),{readyState:'live',muted:false,stop(){stops++;this.readyState='ended'}})
  return {getTracks:()=>[track]}
 }})
 const h=new Headset(),controller=new AbortController()
 t.after(()=>h.dispose())
 const packets:ArrayBuffer[]=[]
 const mic=await h.capture(controller.signal,b=>packets.push(b),()=>assert.fail('Unexpected loss'))
 const first=new ArrayBuffer(1920),last=new ArrayBuffer(78)
 port.onmessage({data:first})
 const pending=mic.release()
 assert.deepEqual([stops,requests],[1,1])
 t.mock.timers.tick(650)
 if(outcome==='delayed'){
  port.onmessage({data:last})
  port.onmessage({data:'released'})
  await pending
  assert.deepEqual(packets,[first,last])
 }else{
  if(outcome==='aborted')controller.abort()
  else t.mock.timers.tick(1600)
  await assert.rejects(pending,/Incomplete capture/)
  port.onmessage({data:last})
  port.onmessage({data:'released'})
  assert.deepEqual(packets,[first])
 }
 mic.stop()
 assert.deepEqual([stops,requests,closed],[1,1,1])
})

test('a persistent prompt state allows the next deliberate hold but never captures a fresh permission sheet',async t=>{
 let now=0,latency=40,grants=0,stops=0,taps=0
 t.mock.method(performance,'now',()=>now)
 fakeCapture(t,()=>taps++)
 fake(t,navigator,'permissions',{query:async()=>({state:'prompt'})})
 fake(t,navigator,'mediaDevices',{getUserMedia:async()=>{
  now+=latency
  const track=Object.assign(new EventTarget(),{readyState:'live',stop(){stops++;this.readyState='ended'}})
  return {getTracks:()=>[track]}
 }})
 const h=new Headset()
 t.after(()=>h.dispose())
 const hold=()=>h.capture(new AbortController().signal,()=>assert.fail('No audio'),()=>assert.fail('No interruption'),
  ok=>{assert(ok);grants++},()=>assert.fail('No preconnect without explicit permission'))
 await assert.rejects(hold(),/Cancelled/)
 assert.deepEqual({grants,stops,taps},{grants:1,stops:1,taps:0})
 const mic=await hold()
 assert.equal(stops,1)
 mic.stop()
 assert.deepEqual({grants,stops,taps},{grants:1,stops:2,taps:1})
 latency=720
 await assert.rejects(hold(),/Cancelled/)
 assert.deepEqual({grants,stops,taps},{grants:2,stops:3,taps:1})
 latency=45
 ;(await hold()).stop()
 assert.deepEqual({grants,stops,taps},{grants:2,stops:4,taps:2})
})

for(const state of ['prompt','unknown'])test('repeated ambiguous '+state+' holds return to typing and a verified retry still works',async t=>{
 let now=0,taps=0,stops=0
 const retry:boolean[]=[]
 fakeCapture(t,()=>taps++)
 t.mock.method(performance,'now',()=>now)
 fake(t,navigator,'permissions',state==='prompt'?{query:async()=>({state})}:undefined)
 fake(t,navigator,'mediaDevices',{getUserMedia:async()=>{
  now+=state==='prompt'?600:420
  const track=Object.assign(new EventTarget(),{enabled:true,readyState:'live',stop(){stops++;this.readyState='ended'}})
  return {getTracks:()=>[track]}
 }})
 const h=new Headset()
 t.after(()=>h.dispose())
 const hold=(held=false)=>h.capture(new AbortController().signal,()=>assert.fail('No audio'),()=>assert.fail('No loss'),
  ok=>retry.push(ok),undefined,async()=>held)
 for(let i=0;i<3;i++)await assert.rejects(hold(),/Cancelled/)
 assert.deepEqual({retry,stops,taps},{retry:[true,true,false],stops:3,taps:0})
 const mic=await hold(true)
 mic.stop()
 await assert.rejects(hold(),/Cancelled/)
 assert.deepEqual({retry,stops,taps},{retry:[true,true,false,true],stops:5,taps:1})
})

for(const state of ['prompt','unknown'])test('a slow '+state+' mic requires new hold evidence after the grant',async t=>{
 let now=0,taps=0,stops=0,grants=0
 let track!:{enabled:boolean;readyState:string}
 fakeCapture(t,()=>taps++)
 t.mock.method(performance,'now',()=>now)
 fake(t,navigator,'permissions',state==='prompt'?{query:async()=>({state})}:undefined)
 fake(t,navigator,'mediaDevices',{getUserMedia:async()=>{
  now+=600
  track=Object.assign(new EventTarget(),{enabled:true,readyState:'live',stop(){stops++;this.readyState='ended'}})
  return {getTracks:()=>[track]}
 }})
 const h=new Headset()
 t.after(()=>h.dispose())
 const hold=(confirm:()=>Promise<boolean>,controller=new AbortController())=>
  h.capture(controller.signal,()=>assert.fail('Unexpected packet'),()=>assert.fail('Input lost'),
   ok=>{assert(ok);grants++},()=>assert.fail('No preconnect'),confirm)
 // The original, physically held Talk action works immediately.
 const mic=await hold(async()=>{
  assert.equal(track.enabled,false)
  assert.equal(taps,0)
  return true
 })
 assert.equal(track.enabled,true)
 mic.stop()
 assert.deepEqual({stops,taps,grants},{stops:1,taps:1,grants:0})

 // A swallowed release has no proof. A later, cancelled confirmation
 // must stop synchronously even if a positive result arrives afterward.
 await assert.rejects(hold(async()=>false),/Cancelled/)
 assert.equal(track.enabled,false)
 assert.deepEqual({stops,taps,grants},{stops:2,taps:1,grants:1})
 const controller=new AbortController()
 await assert.rejects(hold(async()=>{
  controller.abort()
  assert.equal(track.readyState,'ended')
  return true
 },controller),/Cancelled/)
 assert.equal(track.enabled,false)
 assert.deepEqual({stops,taps},{stops:3,taps:1})
})

function resample(sampleRate:number,input:Float32Array) {
 const frames:Int16Array[]=[]
 let released=false
 type Processor={
  port:{onmessage:(event:{data:string})=>void}
  process:(channels:Float32Array[][])=>boolean
 }
 let Worklet!:new()=>Processor
 // Execute the shipped processor on synthetic rendering quanta. No browser,
 // microphone, media permissions, network or audio output are used.
 runInNewContext(readFileSync(new URL('../src/radio/capture.js',import.meta.url),'utf8'),{
  sampleRate,Int16Array,
  registerProcessor:(name:string,cls:new()=>Processor)=>{
   assert.equal(name,'kestrel-transmitter')
   Worklet=cls
  },
  AudioWorkletProcessor:class {
   port={postMessage(data:ArrayBuffer|string){
    if(data==='released')released=true
    else if(data instanceof ArrayBuffer)frames.push(new Int16Array(data))
   }}
  }
 })
 const worklet=new Worklet()
 for(let i=0;i<input.length;i+=128)assert(worklet.process([[input.subarray(i,i+128)]]))
 worklet.port.onmessage({data:'release'})
 assert(released)
 const count=frames.length
 assert.equal(worklet.process([[input.subarray(0,128)]]),false)
 assert.equal(frames.length,count)
 for(const frame of frames.slice(0,-1))assert.equal(frame.length,960)
 return frames.flatMap(a=>Array.from(a))
}

test('worklet preserves sample duration, amplitude and pitch across rendering rates and partial buffers',()=>{
 for(const rate of [16000,24000,44100,48000,88200,96000]){
  const size=Math.round(rate*.5173)
  const input=Float32Array.from({length:size},(_,i)=>.3*Math.sin(i*2*Math.PI*540/rate))
  const out=resample(rate,input)
  assert(Math.abs(out.length-hz*size/rate)<1.00001,String(rate))
  let crossings=0
  for(let i=1;i<out.length;i++)if(out[i-1]<=0&&out[i]>0)crossings++
  assert(Math.abs(crossings-540*size/rate)<1.1)
  const rms=Math.sqrt(out.reduce((a,b)=>a+b*b,0)/out.length)/32768
  assert(Math.abs(rms-.3/Math.SQRT2)<.002)
 }
})
test('PCM saturates instead of wrapping and meters never exceed the normalized range',()=>{
 assert.deepEqual(resample(hz,Float32Array.of(-1.6,-1,0,1,1.6)),[-32768,-32768,0,32767,32767])
 assert.equal(level(new ArrayBuffer(1920)),0)
 assert.equal(level(new Int16Array(960).fill(-32768).buffer),1)
 const val=level(new Int16Array(960).fill(3276).buffer)
 assert(val>.5&&val<.6)
})

test('input gain preserves normal speech, backs off for a loud syllable and resets per hold',()=>{
 const start=new SpeechStart()
 const tone=(volume:number)=>{
  const b=Buffer.alloc(6000)
  for(let i=0;i<3000;i++)b.writeInt16LE(Math.round(volume*Math.sin(.12*i)),i*2)
  return b
 }
 const soft=tone(410),loud=tone(30000)
 assert(start.append(soft))
 const boosted=start.prepare(soft)
 assert.notEqual(boosted,soft)
 assert(boosted.readInt16LE(26)>3000)
 assert.deepEqual(start.prepare(loud),loud)
 assert.deepEqual(start.prepare(soft),soft)
 const next=new SpeechStart()
 assert(next.append(loud))
 assert.equal(next.prepare(loud),loud)
})

test('hold-to-talk waits for final syllables and wakes sooner after trailing silence',()=>{
 assert(!settled('',2000,1500,1600))
 assert(!settled('',2500,1500,1600))
 assert(!settled(' … ',2500,1500,1600))
 assert(settled('',5300,1500,1600))
 assert(!settled('I will',580,500,0))
 assert(!settled('I will not.',750,25,0))
 assert(settled('I will not.',750,155,0))
 assert(settled('I will not.',240,210,740))
 assert(settled('I will not',1000,330,40))
 assert(!settled('Withdraw.',760,800,0,490))
 assert(settled('Withdraw. Wait, don’t.',905,200,0,0))
 assert(!settled('Withdraw. Wait,',2360,18,0))
 assert(!settled('Withdraw. Wait, don’t.',2430,33,0))
 assert(settled('Withdraw. Wait, don’t.',2600,200,0))
})

test('a voiced take retains soft consonants, respects a long breath and closes after the final word',()=>{
 let ended=0
 const played:Buffer[]=[],output:string[]=[]
 const heard:string[]=[]
 const hooks:LiveHooks={
  input:s=>heard.push(s),final:s=>heard.push(s),audio:b=>played.push(b),output:s=>output.push(s),
  fail:()=>assert.fail('unexpected interruption'),end:()=>{ended++}
 }
 const line='You came back. Will you stay with me?'
 const take=new Take(line,hooks)
 const silence=Buffer.alloc(4800)
 const audio=Buffer.alloc(4800)
 audio.writeInt16LE(90,720)
 audio.writeInt16LE(2434,3580)
 for(let i=0;i<8;i++)take.audio(silence)
 take.transcript('You came back.')
 assert.equal(played.length,0)
 take.audio(audio)
 assert.equal(played.length,1)
 assert.equal(played[0].readInt16LE(55*48),90)
 for(let i=0;i<13;i++)take.audio(silence)
 assert.equal(ended,0)
 take.transcript(' Will you stay with me?')
 take.audio(audio)
 for(let i=0;i<8;i++)take.audio(silence)
 assert.equal(ended,1)
 assert.equal(output.at(-1),line)
 assert.equal(heard.length,0)
 assert.equal(trimLead(audio).length,audio.length)
})

test('voiced PCM starts on the matching transcript packet even if the next audio packet is late',()=>{
 const played:Buffer[]=[],output:string[]=[]
 const ignore=()=>{}
 const take=new Take('Carry this to Eve.',{
  input:ignore,final:ignore,output:words=>output.push(words),
  audio:buf=>played.push(buf),fail:()=>assert.fail('unexpected interruption'),end:ignore
 })
 const voice=Buffer.alloc(4800)
 voice.writeInt16LE(890,80)
 take.audio(Buffer.alloc(4800))
 take.audio(voice)
 assert.equal(played.length,0)
 take.transcript('Car')
 assert.equal(played.length,0)
 take.transcript('ry')
 assert.equal(played.length,1)
 assert.equal(played[0].readInt16LE(55*48),890)
 assert.deepEqual(output,['Carry'])
 take.transcript(' this to Eve.')
 take.audio(voice)
 assert.equal(played.length,2)
 assert.deepEqual(played[1],voice)
})

test('a corrected split contraction releases its original pause once, after the match',()=>{
 const heard:Buffer[]=[]
 const ignore=()=>{}
 const take=new Take('We both will not go.',{
  input:ignore,final:ignore,output:ignore,audio:buf=>heard.push(buf),
  fail:()=>assert.fail('unexpected interruption'),end:ignore
 })
 const voice=Buffer.alloc(4800),pause=Buffer.alloc(9600)
 voice.writeInt16LE(2400,390)
 take.transcript('We both')
 take.audio(voice)
 take.transcript(' won')
 take.audio(pause)
 take.audio(voice)
 assert.equal(heard.length,1)
 take.transcript('’t')
 assert.deepEqual(heard,[voice,Buffer.concat([pause,voice])])
 take.transcript(' go.')
 take.audio(voice)
 assert.deepEqual(heard,[voice,Buffer.concat([pause,voice]),voice])
})

test('late approval preserves every sample within the browser PCM limit',()=>{
 for(const midLine of [false,true]){
  const frames:Buffer[]=[]
  const ignore=()=>{}
  const take=new Take('We both will not go.',{
   input:ignore,final:ignore,output:ignore,audio:buf=>frames.push(buf),
   fail:()=>assert.fail('unexpected interruption'),end:ignore
  })
  if(midLine){
   take.transcript('We both')
   take.audio(Buffer.alloc(4800,3))
   assert.equal(frames.length,1)
   frames.length=0
   take.transcript(' won')
  }
  const pending=Array.from({length:24},(_,n)=>Buffer.alloc(4800,n+1))
  for(const packet of pending)take.audio(packet)
  assert.equal(frames.length,0)
  take.transcript(midLine?'’t go.':'We both will not go.')
  assert(frames.every(b=>b.length<=maxPcmBytes&&b.length%2===0))
  assert.deepEqual(Buffer.concat(frames),Buffer.concat(pending))
 }
})

test('a silent or stalled voice cannot keep the radio busy indefinitely',()=>{
 let error=''
 const ignore=()=>{}
 const take=new Take('Eve here.',{input:ignore,final:ignore,output:ignore,audio:()=>assert.fail('silent PCM escaped'),fail:msg=>{error=msg},end:ignore})
 for(let i=0;i<53;i++)take.audio(Buffer.alloc(4800))
 assert.equal(error,'unavailable')
})

test('the actor can speak contractions and digits but a stray utterance cannot become the game reply',()=>{
 const quiet=Buffer.alloc(4800),voice=Buffer.alloc(4800)
 voice.writeInt16LE(410,760)
 function run(line:string){
  const counts={errors:0,done:0,audio:0,output:''}
  const ignore=()=>{}
  const take=new Take(line,{
   input:ignore,final:ignore,output:s=>counts.output=s,
   fail:()=>{counts.errors++},end:()=>{counts.done++},audio:()=>{counts.audio++}
  })
  return {counts,take}
 }
 const ok=run('I’ve replayed call 041. She can’t hear us.')
 for(const delta of ['I',' have',' replayed',' call',' zero',' four',' one.',' She',' cannot',' hear',' us.']){
  ok.take.transcript(delta)
  ok.take.audio(voice)
 }
 for(let n=0;n<10;n++)ok.take.audio(quiet)
 assert.equal(ok.counts.errors,0)
 assert.equal(ok.counts.done,1)
 assert.equal(ok.counts.output,'I’ve replayed call 041. She can’t hear us.')
 const named=diction('Renée. Your pass is K07 / 597. At 05:45 I go.')
 const identity=run(named)
 for(const char of 'Renee. Your pass is K07-597. At 05:45 I go.'){
  identity.take.transcript(char)
  identity.take.audio(voice)
 }
 for(let n=0;n<10;n++)identity.take.audio(quiet)
 assert.equal(identity.counts.errors,0)
 assert.equal(identity.counts.done,1)
 assert.equal(identity.counts.output,named)
 const wrong=run('I cannot release the file.')
 wrong.take.audio(voice)
 wrong.take.transcript('I')
 wrong.take.audio(voice)
 wrong.take.transcript(' can')
 assert.equal(wrong.counts.output,'I cannot')
 wrong.take.audio(voice)
 wrong.take.transcript(' release the file.')
 wrong.take.audio(voice)
 for(let n=0;n<10;n++)wrong.take.audio(quiet)
 assert.equal(wrong.counts.errors,1)
 assert.equal(wrong.counts.done,0)
 assert.equal(wrong.counts.audio,0)
 assert(!wrong.counts.output.includes('release'))
 const cut=run('If you are staying, please tell me before the line goes dead.')
 cut.take.transcript('If you are staying,')
 cut.take.audio(voice)
 for(let n=0;n<30;n++)cut.take.audio(quiet)
 assert.equal(cut.counts.done,0)
 assert.equal(cut.counts.errors,1)
})

test('voice distinguishes a duration, a rollout time and a leading zero in a call or operator number',()=>{
 const lines=new Set<string>()
 for(let n=0;n<=600;n++){
  const line=diction(displayTime(n)+' until the link.')
  assert(!/[0-9:]/.test(line))
  assert(!lines.has(line),line)
  lines.add(line)
 }
 assert.equal(diction('05:30 left before we cut power.'),'five minutes and thirty seconds left before we cut power.')
 assert.equal(diction('05:30 until the link.'),'five minutes and thirty seconds until the link.')
 assert.equal(diction('05:30 left. Erasure at 05:30.'),'five minutes and thirty seconds left. Erasure at five thirty.')
 assert.equal(diction('00:01 left.'),'one second left.')
 assert.equal(diction('00:01 until the link.'),'one second until the link.')
 assert.equal(diction('01:00 until the link.'),'one minute until the link.')
 assert.equal(diction('At 05:30 every caller counts.'),'At five thirty every caller counts.')
 assert.equal(diction('At 06:00.'),'At six o’clock.')
 assert.equal(diction('Call 041. Pass K07 / 143.'),'Call zero four one. Pass K zero seven, one four three.')
 assert.equal(diction('There are 2,751 names on this file.'),'There are two thousand seven hundred fifty-one names on this file.')
 assert.equal(speechKey('I won’t forget case 041.'),speechKey('I will not forget case oh four one.'))
 assert.equal(speechKey('José at 6:00'),speechKey('Jose at six o’clock'))
 assert.equal(speechKey('K oh seven 597'),speechKey('K zero seven five nine seven'))
 assert.notEqual(speechKey('K07 / 597'),speechKey('K07 / 598'))
 assert.notEqual(speechKey('At 05:30'),speechKey('At five forty-five'))
 assert.notEqual(speechKey('Renée'),speechKey('Renata'))
 assert.notEqual(speechKey('At 05:30'),speechKey('At five minutes and thirty seconds'))
 assert.notEqual(speechKey('We can still do it.'),speechKey('We cannot still do it.'))
})

test('a faint first word survives a later change in level',()=>{
 const start=new SpeechStart()
 const tone=(level:number)=>{
  const b=Buffer.alloc(1920)
  for(let i=0;i<960;i++)b.writeInt16LE(Math.round(level*Math.sin(Math.PI*i/40)),2*i)
  return b
 }
 const first=tone(36)
 assert.equal(start.append(first),undefined)
 for(let i=0;i<12;i++)assert.equal(start.append(tone(36)),undefined)
 const result=start.append(tone(104))
 assert(result)
 assert.equal(result[0],first)
})

test('speech activation keeps a soft onset and discards only sustained leading silence',()=>{
 const start=new SpeechStart()
 const packet=()=>Buffer.alloc(1920)
 for(let n=0;n<130;n++)assert.equal(start.append(packet()),undefined)
 const breath=packet()
 breath.writeInt16LE(-95,320)
 assert.equal(start.append(breath),undefined)
 const syllable=packet()
 for(let n=0;n<960;n++)syllable.writeInt16LE(Math.round(306*Math.sin(n*.03)),n*2)
 const result=start.append(syllable)
 assert(result)
 assert.equal(result.at(-2),breath)
 assert.equal(result.at(-1),syllable)
 assert(result.length>=8&&result.length<=10)
})

function playbackClock(t:TestContext) {
 let now=0,attempts=0
 const starts:number[]=[]
 const wires={connect(){return wires},disconnect(){},frequency:{value:0},Q:{value:0},
  gain:{value:1,setTargetAtTime(){},cancelScheduledValues(){}}}
 const clock={
  state:'running',currentTime:0,destination:{},sampleRate:48000,
  decodeAudioData:async()=>({duration:7.44}),
  createBiquadFilter:()=>wires,createGain:()=>wires,createAnalyser:()=>wires,
  createBuffer:(_:number,n:number,rate:number)=>({duration:n/rate,getChannelData:()=>new Float32Array(n)}),
  createBufferSource:()=>({connect(){},disconnect(){},start(at:number){starts.push(at)},stop(){}}),
  async resume(){attempts++},async close(){clock.state='closed'}
 }
 fake(t,globalThis,'AudioContext',class {constructor(){return clock}})
 t.mock.method(performance,'now',()=>now)
 const h=new Headset()
 t.after(()=>h.dispose())
 return {clock,h,starts,attempts:()=>attempts,at:(ms:number)=>{now=ms}}
}

for(const method of ['any','timeout'])test('shift entry still works without AbortSignal.'+method,t=>{
 const {h}=playbackClock(t)
 const get=t.mock.method(globalThis,'fetch',async()=>new Response())
 fake(t,AbortSignal,method,undefined)
 h.prepareCall(new URL('ada.mp3',import.meta.url))
 assert.equal(get.mock.callCount(),0)
})

test('the first call shares one download with loading and decodes only at the cue',async t=>{
 const {clock,h,starts}=playbackClock(t)
 const decode=t.mock.method(clock,'decodeAudioData')
 const url=new URL('ada.mp3',import.meta.url)
 const get=t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array([3,7])))
 h.prepareCall(url)
 h.prepareCall(url)
 assert(await h.enable())
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(get.mock.callCount(),1)
 assert.equal(decode.mock.callCount(),0)
 assert.equal(starts.length,0)
 assert(await h.playCall(url,new AbortController().signal))
 assert.equal(get.mock.callCount(),1)
 assert.equal(decode.mock.callCount(),1)
 assert.equal(starts.length,1)
})

for(const skip of [true,false])test('the film readies both takes without playback and reuses the chosen decode, skip='+skip,async t=>{
 const {clock,h,starts}=playbackClock(t)
 assert(await h.enable())
 const short=new URL('after.mp3',import.meta.url),full=new URL('first.mp3',import.meta.url)
 const requests:RequestInit[]=[]
 t.mock.method(globalThis,'fetch',async(url:URL,init:RequestInit)=>{
  requests.push(init)
  return new Response(new Uint8Array([url===short?1:2]))
 })
 const decoded:number[]=[]
 t.mock.method(clock,'decodeAudioData',async(data:ArrayBuffer)=>{
  decoded.push(new Uint8Array(data)[0])
  return {duration:3.4}
 })
 h.prepareCall(short,full)
 await h.readyCall(short)
 assert.deepEqual(decoded,[1])
 if(skip){
  h.prepareCall(full)
  assert(requests[0].signal?.aborted)
  await h.readyCall(full)
 }
 assert.equal(starts.length,0)
 assert(await h.playCall(skip?full:short,new AbortController().signal))
 assert.equal(starts.length,1)
 assert.deepEqual(requests.map(r=>r.priority),['high','low'])
 assert.deepEqual(decoded,skip?[1,2]:[1])
 assert(requests[skip?0:1].signal?.aborted)
})

for(const action of ['interrupt','retune','dispose'])test('an unfinished opening download cannot play after '+action,async t=>{
 const {h,starts}=playbackClock(t)
 assert(await h.enable())
 const ada=new URL('ada.mp3',import.meta.url),eve=new URL('eve.mp3',import.meta.url)
 let finish!:(response:Response)=>void
 const pending=new Promise<Response>(resolve=>{finish=resolve})
 const requests:RequestInit[]=[]
 t.mock.method(globalThis,'fetch',async(url:URL,init:RequestInit)=>{
  requests.push(init)
  return url===ada?pending:new Response(new Uint8Array([8]))
 })
 h.prepareCall(ada)
 const cut=new AbortController()
 if(action==='dispose')h.dispose()
 else if(action==='retune')assert(await h.playCall(eve,cut.signal))
 else{
  const playing=h.playCall(ada,cut.signal)
  cut.abort()
  assert.equal(await playing,false)
 }
 assert(requests[0].signal?.aborted)
 finish(new Response(new Uint8Array([7])))
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(requests.length,action==='retune'?2:1)
 assert.equal(starts.length,action==='retune'?1:0)
})

for(const code of ['offline','missing'])test('opening download fallback after '+code,async t=>{
 const {h,starts}=playbackClock(t)
 assert(await h.enable())
 const url=new URL('ada.mp3',import.meta.url)
 let n=0
 t.mock.method(globalThis,'fetch',async()=>{
  if(++n>1)return new Response(new Uint8Array([5]))
  if(code==='offline')throw new TypeError('Disconnected')
  return new Response(null,{status:404})
 })
 h.prepareCall(url)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(await h.playCall(url,new AbortController().signal),code==='offline')
 assert.equal(n,code==='offline'?2:1)
 assert.equal(starts.length,code==='offline'?1:0)
})

for(const loss of ['suspended','interrupted'])test('a brief '+loss+' output keeps the playhead and the next packet exactly once',async t=>{
 const {clock,h,starts,at,attempts}=playbackClock(t)
 assert(await h.enable())
 assert(h.playback(new ArrayBuffer(48000)))
 clock.currentTime=.25
 const heard=h.playedMs
 clock.state=loss
 assert(!h.ready,'the microphone must still require a running context')
 assert(h.playing)
 at(300)
 assert(h.playback(new ArrayBuffer(4800)))
 assert.equal(h.playedMs!.toFixed(4),heard!.toFixed(4))
 assert(h.playing)
 assert.equal(attempts(),1)
 clock.state='running'
 assert(h.playing)
 assert.equal(starts.length,2)
 assert.equal(starts[1],starts[0]+1)
 h.silence()
 assert(!h.playing)
})

test('a blocked or closed output does not accept late packets or auto-resume forever',async t=>{
 const {clock,h,at,attempts}=playbackClock(t)
 clock.state='suspended'
 assert(!await h.enable())
 assert(!h.playback(new ArrayBuffer(1920)))
 assert.equal(attempts(),1)
 clock.state='running'
 assert(await h.enable())
 assert(h.playback(new ArrayBuffer(1920)))
 clock.state='interrupted'
 assert(h.playing)
 at(1500)
 assert(!h.playing)
 assert(!h.playback(new ArrayBuffer(1920)))
 assert.equal(attempts(),2)
 clock.state='closed'
 assert(!h.playing)
 assert.equal(attempts(),2)
})

test('short live packets tolerate uneven delivery while complete clips start promptly',async t=>{
 const {clock,h,starts}=playbackClock(t)
 assert(await h.enable())
 for(const ms of [0,39,137,139,170,221,255,296]){
  clock.currentTime=ms/1000
  assert(h.playback(new ArrayBuffer(1920)))
 }
 assert(starts[0]<=.07)
 for(let i=1;i<starts.length;i++)assert(Math.abs(starts[i]-starts[i-1]-.04)<.00001,'gap at packet '+i)
 h.silence()
 clock.currentTime=1
 assert(h.playback(new ArrayBuffer(96000)))
 assert(starts.at(-1)!-clock.currentTime<.02)
})
