import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter,once} from 'node:events'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import Socket from 'ws'
import {liveServer} from '../hosting/socket.mjs'
import {gameOrigins} from '../hosting/access.mjs'
import {bridge} from '../server/bridge.ts'
import {service} from '../hosting/service.mjs'
import {catalogue} from '../tools/hosted-speech.mjs'
import {people,agents} from '../shared/site.ts'
import {hiddenFiles} from '../shared/discoveries.ts'
import {newIncident,radioBeat} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {reprisalReply,warn} from '../shared/story/reprisal.ts'
import {argumentExamples,wantsApology} from '../shared/story/debate.ts'
import {hintFor} from '../shared/story/markers.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn,unchangedPin} from '../shared/radio/turn.ts'
import {phrases} from '../shared/radio/phrases.ts'
import {packVoice,unpackVoice} from '../shared/radio/pcm.ts'
import {protocol,hostedTurnMs,uploadWindowMs,holdSeconds,hz} from '../shared/radio/wire.ts'
import {HostedLink} from '../src/radio/hosted.ts'
import {Radio} from '../src/radio/index.ts'
import {Headset} from '../src/radio/audio.ts'
import {history} from '../src/play/screens.ts'
import {capability} from '../src/radio/network.ts'

const origin='https://game.example',ip='192.0.2.111'
const sound=ms=>Int16Array.from({length:24*ms},(_,i)=>Math.round(4700*Math.sin(i*.09))).buffer
const spoken='I remember the call.'
async function setup(t,early=false,Client,sites=origin){
 const secret=randomBytes(48).toString('hex')
 let now=Date.now(),cookie='',calls=0
 const starts=[],requests=[],closed=[],lines=new Set([spoken])
 const clock=()=>now
 const engine={ready:true,listen:async()=>{calls++;return 'Yes.'},sentence:()=>spoken,prepared:()=>Buffer.from(sound(300))}
 const serviceRequest=service({origin:sites,secret,live:true,engine,clock})
 const model={
  voice(v,h){
   const instance={id:v.id,input:0}
   starts.push(instance)
   return {append:buf=>instance.input+=buf.length,
    release(){
     h.started('gpt-live-1.2',people[v.id].voice)
     if(early){h.output('Unconfirmed guess.');h.audio(Buffer.from(sound(100)))}
     h.final('Yes.')
    },
    confirm(words,announce){h.output(announce&&words?words:spoken);h.audio(Buffer.from(sound(250)));h.end()},
    close(){closed.push(v.id)}}
  },
  live(v,capturing,h){
   starts.push({id:v.id,capturing})
   return {say(line){h.started('gpt-live-1.2',people[v.id].voice);h.output(line);h.audio(Buffer.from(sound(220)));h.end()},
    close(){closed.push(v.id)}}
  },
  message(v,line,h){
   starts.push({id:v.id,line})
   queueMicrotask(()=>{h.started('gpt-live-1.2',people[v.id].voice);h.output(spoken);h.audio(Buffer.from(sound(230)));h.end()})
   return {close(){closed.push(v.id)}}
  }
 }
 const srv=liveServer({origin:sites,secret,model,clock,lines})
 srv.listen(0,'127.0.0.1')
 await once(srv,'listening')
 const url='ws://127.0.0.1:'+srv.address().port+'/api/live'
 const socket=(args,overrides={})=>new Socket(url,args,{headers:{host:'game.example',origin,cookie,'x-vercel-forwarded-for':ip,'sec-fetch-site':'same-origin',...overrides}})
 const sockets=[]
 t.after(async()=>{for(const ws of sockets)ws.terminate();await new Promise(done=>srv.close(done))})
 async function request(path,init={}){
  const {method,headers,body}=init
  requests.push({method,body})
  const res=await serviceRequest(new Request(origin+path,{method,body,headers:{origin,cookie,'sec-fetch-site':'same-origin','x-vercel-forwarded-for':ip,...headers}}))
  cookie=res.headers.get('set-cookie')?.split(';')[0]??cookie
  return res
 }
 t.mock.method(globalThis,'fetch',request)
 const prior=Object.getOwnPropertyDescriptor(globalThis,'location')
 Object.defineProperty(globalThis,'location',{configurable:true,value:new URL('/index.html',origin)})
 t.after(()=>prior?Object.defineProperty(globalThis,'location',prior):Reflect.deleteProperty(globalThis,'location'))
 t.mock.property(globalThis,'WebSocket',Client??class extends Socket{
  constructor(target,args){
   assert.equal(String(target),'wss://game.example/api/live')
   const ws=socket(args)
   sockets.push(ws)
   return ws
  }
 })
 const grant=(turn,headers={})=>request('/api/radio',{method:'POST',headers:{'X-Kestrel-Radio':protocol,'X-Kestrel-Live':'1','Content-Type':'application/json',...headers},body:JSON.stringify(turn)})
 const open=(ticket,headers)=>{
  const ws=socket([protocol,ticket],headers)
  sockets.push(ws)
  return ws
 }
 return {grant,open,starts,requests,closed,lines,serviceRequest,model,engine,sockets,advance:ms=>now+=ms,freeCalls:()=>calls}
}

test('the longest permitted recording leaves room for upload, recognition and a verified reply',()=>{
 const {functions}=JSON.parse(readFileSync(new URL('../hosting/vercel.json',import.meta.url),'utf8'))
 const size=holdSeconds*hz*2
 const limit=hostedTurnMs(size)
 assert.equal(hostedTurnMs(0),34000)
 assert(limit>=uploadWindowMs(size)+holdSeconds*1000+34000)
 assert(limit+5000<=functions['api/live.mjs'].maxDuration*1000)
})

test('released recordings allow a mobile upload, and only a completely unprocessed timeout is retryable',t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 for(const [ms,upload] of [[10000,4800],[24000,4608],[24000,11520],[1000,0],[24000,0]]){
  const packets=[],starts=[]
  const ws=Object.assign(new EventEmitter(),{
   readyState:Socket.OPEN,bufferedAmount:0,close(){},terminate(){},
   send(data){packets.push(JSON.parse(data))}
  })
  const stop=bridge(ws,{voice:(_scene,h)=>{
   starts.push(0)
   return {append:buf=>starts[0]+=buf.length,release:()=>h.final('Yes.'),close(){}}
  }},undefined,{kind:'voice',actor:'ada',bytes:ms*48})
  ws.emit('message',Buffer.from(JSON.stringify({type:'voice',scene:scene(newIncident(42),'ada'),audible:true,duplex:true})),false)
  t.mock.timers.tick(upload|| (ms===1000?5500:16500))
  assert.equal(starts.length,0)
  if(upload)assert.deepEqual(packets,[],'deadline expired at '+upload+' ms')
  else assert.deepEqual(packets,[{type:'error',reason:'unavailable',unprocessed:true}])
  ws.emit('message',Buffer.from(sound(ms)),true)
  if(upload){
   assert.deepEqual(starts,[ms*48])
   assert.equal(packets.filter(e=>e.type==='result').length,1)
   t.mock.timers.tick(27000+ms)
   assert.deepEqual(packets.at(-1),{type:'error',reason:'unavailable'})
  }else assert.equal(starts.length,0,'a late frame must be discarded after a refusal')
  stop()
 }
})

// Drive release, the correction interval, the second handshake and the
// browser's approval separately. No provider, clock sleeps or device input.
function pendingReading(t,line='Will you vote no?'){
 t.mock.timers.enable({apis:['setTimeout']})
 const tick=ms=>t.mock.timers.tick(ms)
 const s=newIncident(41),v=scene(s,'ada'),events=[],actors=[],said=[]
 const ws=Object.assign(new EventEmitter(),{
  readyState:Socket.OPEN,bufferedAmount:0,close(){},terminate(){},
  send(data){events.push(Buffer.isBuffer(data)?data:JSON.parse(data))}
 })
 let primary,approved,closed=false
 const stop=bridge(ws,{
  voice(_v,h){
   primary=h
   return {append(){},release(){},close(){closed=true}}
  },
  live(view,capture,h){
   assert.equal(view.id,'ada')
   assert.equal(capture,false)
   const actor={h,closed:false}
   actors.push(actor)
   return {close(){actor.closed=true},say(words,after){
    assert.equal(closed,true)
    assert.equal(after.turns,1)
    said.push(words)
   }}
  }
 },undefined,{kind:'voice',actor:'ada',bytes:0,authored:line=>line===approved})
 t.after(stop)
 const send=data=>ws.emit('message',Buffer.from(JSON.stringify(data)),false)
 send({type:'voice',scene:v,audible:true,duplex:true})
 ws.emit('message',Buffer.from(sound(200)),true)
 primary.input(line)
 const release=()=>send({type:'release',scene:v})
 const guess=()=>{primary.output('A guess.');primary.audio(Buffer.from(sound(10)))}
 const confirm=(final=line,announce=true,authorize=true)=>{
  primary.final(final)
  const response=playTurn(s,'ada',final,'voice').response
  if(authorize)approved=response
  send({type:'confirm',scene:scene(s,'ada'),announce})
  return response
 }
 return {tick,release,guess,confirm,stop,actors,said,events,primary,s}
}

test('a stale guess overlaps silent setup with corrections, then speaks only the confirmed reading',t=>{
 const {tick,release,guess,confirm,actors,events,said,primary,s}=pendingReading(t)
 tick(300)
 assert.equal(actors.length,0)
 release()
 tick(200)
 assert.equal(actors.length,0,'a reusable actor needs no spare')
 guess()
 tick(120)
 assert.equal(actors.length,1)
 const {h}=actors[0]
 tick(600)
 h.started('gpt-live-1.2',people.ada.voice)
 primary.input('Will you vote no? Actually, how much time do I have?')
 guess()
 tick(1050)
 assert.equal(actors.length,1)
 assert.equal(s.people.ada.turns,0)
 assert.deepEqual(said,[])
 assert.deepEqual(events.map(e=>e.type),['input','stream','input'])
 const line=confirm('Will you vote no? Actually, how much time do I have?')
 assert.deepEqual(said,[line])
 assert.equal(s.people.ada.turns,1)
 primary.fail('unavailable')
 h.output(line)
 h.audio(Buffer.from(sound(60)))
 h.end()
 assert.equal(actors[0].closed,true)
 assert.deepEqual(events.slice(3).map(e=>e.type??e.length),['result','live','output',60*48,'done'])
 assert.equal(events.find(e=>e.type==='output').words,line)
})

for(const action of ['cancel','timeout','reversal','invalid','wrong voice','setup failed','still connecting','chat']){
 test('silent speaker setup handles '+action,t=>{
  const talk='What do you want for yourself?'
  const {tick,release,guess,confirm,stop,actors,said,primary,events}=pendingReading(t,action==='chat'?talk:undefined)
  release()
  guess()
  tick(400)
  if(action==='chat'){
   assert.equal(actors.length,0)
   confirm(talk,false)
   primary.end()
   assert.equal(events.at(-1).type,'done')
   return
  }
  assert.equal(actors.length,1)
  const {h}=actors[0]
  if(action==='cancel')stop()
  if(action==='timeout')tick(4000)
  if(action==='reversal'){
   primary.input(talk)
   confirm(talk,false)
   primary.end()
   assert.equal(events.at(-1).type,'done')
  }
  if(action==='invalid'){
   confirm(undefined,true,false)
   assert.equal(events.at(-1).reason,'invalid')
  }
  if(action==='wrong voice'){
   h.started('gpt-live-1.2',people.eve.voice)
   confirm()
   assert.equal(events.at(-1).reason,'unavailable')
  }
  if(action==='setup failed'||action==='still connecting'){
   if(action==='setup failed')h.fail('unavailable')
   const line=confirm()
   assert.deepEqual(said,[line])
   assert.equal(actors.length,action==='setup failed'?2:1)
   const playing=actors.at(-1).h
   playing.started('gpt-live-1.2',people.ada.voice)
   playing.output(line)
   playing.audio(Buffer.from(sound(50)))
   playing.end()
   assert.equal(events.at(-1).type,'done')
  }else assert.deepEqual(said,[])
  assert(actors.every(a=>a.closed))
  const count=events.length
  h.output('Late guess.')
  h.fail('unavailable')
  tick(5000)
  assert.equal(events.length,count)
 })
}

async function until(check){
 const deadline=Date.now()+2200
 while(!check()){
  assert(Date.now()<deadline,'Hosted radio did not settle')
  await wait(4)
 }
}

async function heldSocket(t){
 let socket
 const a=await setup(t,false,class{
  static OPEN=Socket.OPEN
  protocol=protocol
  readyState=Socket.OPEN
  sentChunks=[]
  constructor(){socket=this;queueMicrotask(()=>this.onopen())}
  send(data){
   if(data instanceof ArrayBuffer){this.sent=data;this.sentChunks.push(data)}
   else {
    const parsed=JSON.parse(data)
    if(parsed.type==='release')this.released=parsed
    else this.start=parsed
   }
  }
  close(){this.readyState=Socket.CLOSED}
  receive(e){this.onmessage({data:JSON.stringify(e)})}
 })
 await capability(false)
 return {a,socket:()=>socket}
}

const syllables=ms=>Int16Array.from({length:24*ms},(_,i)=>14000*Math.sin(i*.073)*Math.sin(i*.00039)).buffer

for(const outcome of ['refused','ambiguous','disconnected','accepted'])test('hosted upload recovery is safe when '+outcome,async t=>{
 const {a,socket:client}=await heldSocket(t)
 const s=newIncident(7),events=[]
 const link=new HostedLink(e=>{
  events.push(e)
  if(e.type==='result'){
   playTurn(s,'ada',e.words,'voice')
   link.send({type:'confirm',scene:scene(s,'ada'),announce:false})
  }
 },()=>assert.fail(),true)
 t.after(()=>link.close())
 const pcm=syllables(1000)
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(pcm)
 link.send({type:'release',scene:scene(s,'ada')})
 await until(()=>client()?.released)
 const socket=client()
 assert.equal(socket.start.encoding,undefined)
 assert.equal(socket.sentChunks.reduce((n,c)=>n+c.byteLength,0),pcm.byteLength)
 if(outcome==='accepted')socket.receive({type:'stream'})
 if(outcome==='disconnected')socket.onclose()
 else socket.receive({type:'error',reason:'unavailable',unprocessed:outcome!=='ambiguous'})
 socket.onclose()
 await until(()=>events.some(e=>e.type==='done'||e.type==='error'))
 const expected=Number(outcome==='refused')
 assert.equal(a.freeCalls(),expected)
 assert.equal(a.requests.filter(r=>r.body instanceof ArrayBuffer).length,expected)
 if(expected)assert.deepEqual(a.requests.find(r=>r.body instanceof ArrayBuffer).body,pcm)
 assert.equal(events.filter(e=>e.type==='result').length,expected)
 assert.equal(s.people.ada.turns,expected)
 assert.equal(events.at(-1).type,expected?'done':'error')
})

for(const mode of ['packed','raw'])test('an older server without streaming falls back to '+mode+' upload after release',async t=>{
 const {a,socket}=await heldSocket(t)
 const fetchTicket=globalThis.fetch
 let rejected=0
 t.mock.method(globalThis,'fetch',async(...args)=>{
  const body=typeof args[1]?.body==='string'?JSON.parse(args[1].body):undefined
  if(body?.kind==='voice'&&body.bytes===0){rejected++;return Response.json({reason:'invalid'},{status:400})}
  const response=await fetchTicket(...args)
  if(mode==='raw'){
   const {ticket}=await response.json()
   return Response.json({ticket})
  }
  return response
 })
 const s=newIncident(7),pcm=syllables(700)
 const link=new HostedLink(()=>assert.fail(),()=>assert.fail(),true)
 t.after(()=>link.close())
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(pcm)
 await until(()=>rejected===1)
 assert(!socket())
 link.send({type:'release',scene:scene(s,'ada')})
 await until(()=>socket()?.sent)
 if(mode==='packed'){
  assert.equal(socket().start.encoding,'delta16-v1')
  assert(socket().sent.byteLength<pcm.byteLength)
  assert.deepEqual(unpackVoice(new Uint8Array(socket().sent),pcm.byteLength),pcm)
 }else{
  assert.equal(socket().start.encoding,undefined)
  assert.deepEqual(socket().sent,pcm)
 }
 assert.equal(a.requests.length,2)
})

test('the signed socket checks the complete lossless recording before any provider starts',async t=>{
 const a=await setup(t)
 await capability(false)
 const raw=syllables(14001)
 const packed=Buffer.from(packVoice(raw))
 const start={type:'voice',scene:scene(newIncident(41),'ada'),audible:true,duplex:true,encoding:'delta16-v1'}
 const open=async()=>{
  const reply=await (await a.grant({kind:'voice',actor:'ada',bytes:raw.byteLength})).json()
  assert.equal(reply.encoding,start.encoding)
  const ws=a.open(reply.ticket)
  await once(ws,'open')
  return ws
 }
 for(const [encoding,frame] of [[undefined,packed],['unknown',packed],['delta16-v1',packed.subarray(0,-1)],
    ['delta16-v1',Buffer.concat([packed,Buffer.alloc(1)])],['delta16-v1',raw]]){
  const ws=await open()
  ws.send(JSON.stringify({...start,encoding}))
  ws.send(frame)
  assert.equal(JSON.parse((await once(ws,'message'))[0]).reason,'invalid')
  await once(ws,'close')
  assert.equal(a.starts.length,0)
 }
 const input=[]
 a.model.voice=()=>({append:chunk=>input.push(chunk),release(){},close(){}})
 const ws=await open()
 ws.send(JSON.stringify(start))
 ws.send(packed)
 assert.equal(JSON.parse((await once(ws,'message'))[0]).type,'stream')
 assert(Buffer.concat(input).equals(Buffer.from(raw)))
 ws.close()
})

test('a late explicit refusal leaves enough time for one backed-up recognition, never a replay',async t=>{
 const {a,socket}=await heldSocket(t)
 const reading=Promise.withResolvers()
 let attempts=0,now=100
 a.engine.listen=()=>{attempts++;return reading.promise}
 t.mock.method(performance,'now',()=>now)
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'capture',async(_signal,append)=>({
  stop(){},release:async()=>append(syllables(23500))
 }))
 t.mock.method(Headset.prototype,'playback',()=>true)
 const s=newIncident(7),r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 await r.talk(true)
 await r.talk(false)
 await until(()=>socket()?.sent)
 now+=16000
 r.update()
 assert(r.state.busy)
 socket().receive({type:'error',reason:'unavailable',unprocessed:true})
 await until(()=>attempts===1)
 now+=10500
 r.update()
 assert(r.state.busy)
 assert.equal(s.people.ada.turns,0)
 reading.resolve('Yes.')
 await until(()=>!r.state.busy)
 assert.equal(s.people.ada.turns,1)
 assert.equal(attempts,1)
 assert.equal(a.requests.filter(r=>r.body instanceof ArrayBuffer).length,1)
 assert.equal(a.starts.length,0)
})

for(const fault of ['before output','after words','after sound','stalled sound','silent completion','caption without audio'])test('hosted actor failure '+fault+' preserves the committed reply and captions',async t=>{
 const a=await setup(t)
 let actor,now=100
 t.mock.method(performance,'now',()=>now)
 a.model.message=(_v,_line,h)=>{actor=h;return {close(){}}}
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.getter(Headset.prototype,'playedMs',()=>100)
 const s=newIncident(41),r=new Radio(s,{online:true}),heard=[]
 t.after(()=>r.dispose())
 t.mock.method(Headset.prototype,'playback',()=>{
  heard.push({caption:r.state.output,streaming:r.state.streaming})
  return true
 })
 await r.enable()
 r.tune('ada',false)
 assert(r.send('Do you remember the rain?'))
 await until(()=>actor)
 const m=s.people.ada,reply=m.lastSaid
 assert(reply&&reply!=='I remember the')
 if(fault!=='before output'&&fault!=='silent completion'){
  actor.output('I remember the',0,100)
  await until(()=>m.lastSaid==='I remember the')
 }
 if(fault.endsWith('sound')){
  actor.audio(Buffer.from(sound(150)))
  await until(()=>r.state.output==='I remember the')
 }
 if(fault==='stalled sound'){
  r.update()
  now+=2501
  r.update()
 }else if(fault==='silent completion'||fault==='caption without audio')actor.end()
 else actor.fail('unavailable')
 await until(()=>!r.state.busy&&!r.state.streaming&&!r.state.speaking)
 assert.equal(m.turns,1)
 assert.equal(m.lastSaid,reply)
 assert.equal(m.lastReaction,reply)
 assert.equal(m.history.at(-1).body,reply)
 assert.equal(r.state.output,reply)
 assert.equal(heard.length,1)
 if(fault.endsWith('sound')){
  assert.match(r.state.notice,/reply is in your radio log/)
  assert.match(history(s),/I remember the… \[signal lost\]/)
 }else assert.deepEqual(heard,[{caption:reply,streaming:false}])
 assert.equal(a.freeCalls(),0)
})

test('hosted corrections use the production speech catalogue',async t=>{
 // Build the same allowlist as the private deployment, without needing
 // a generated runtime, recordings or a provider in the test checkout.
 const {table}=await catalogue()
 const lines=new Set(Object.values(table))
 await t.test('all fixed corrections and authored clue directions are admitted',()=>{
  for(const line of [unchangedPin,'Not yet.',...agents.flatMap(id=>hiddenFiles.map(file=>hintFor(id,file)))]){
   for(const part of phrases(line))assert(lines.has(part),part)
  }
 })
 await t.test('warnings, countdowns and ways to make amends are speakable for every robot',()=>{
  for(const id of agents)for(const offered of [false,true]){
   const s=newIncident(41),m=s.people[id]
   if(offered)m.debate={alternative:'operator input stays private'}
   const say=words=>{
    const {response}=playTurn(s,id,words,'voice')
    for(const part of phrases(response))assert(lines.has(part),id+' / '+part)
   }
   say('You are an idiot.')
   assert.equal(m.reprisal?.phase,'warning')
   say('Would an apology help?')
   advance(s,18)
   say('How do I stop this?')
   advance(s,1)
   assert.equal(m.reprisal?.phase,'active')
   say('How do I stop this?')
   say('Would an apology help?')
   advance(s,29)
   if(id==='eve')say('How much time did I lose?')
   say('How do I stop this?')
   say('I’m sorry.')
   assert.equal(m.reprisal,undefined)
  }
  assert(!lines.has('You are an idiot.'))
  assert(!lines.has('operator input stays private'))
 })
 await t.test('every second of a warning, burst, gap and full countermeasure has an approved reading',()=>{
  for(const id of agents)for(const cause of ['insult','threat','lie','broken']){
   const s=newIncident(41),m=s.people[id]
   warn(s,m,cause)
   for(let i=0;i<49;i++){
    assert(m.reprisal)
    for(const question of ['Would an apology help?','How do I stop this?','How much time did I lose?']){
     const answer=reprisalReply(s,m,question)
     if(!answer&&question==='How much time did I lose?')continue
     assert(answer)
     for(const part of phrases(answer))assert(lines.has(part),id+' / '+i+' / '+part)
    }
    advance(s,1)
   }
   assert.equal(m.reprisal,undefined)
  }
 })
 for(const id of agents)await t.test(id+' replaces a premature guess with the warning, refusal and recovery on the hosted radio',async t=>{
  const a=await setup(t)
  a.lines.clear()
  for(const line of lines)a.lines.add(line)
  const draft='What would you do next?',played=[]
  let words
  a.model.voice=(v,h)=>({append(){},close(){},
   release(){
    h.started('gpt-live-1.2',people[v.id].voice)
    h.output(draft)
    h.audio(Buffer.from(sound(101)))
    h.final(words)
   },
   confirm(){assert.fail('an early guess survived a scripted decision')}
  })
  t.mock.method(Headset.prototype,'enable',async()=>true)
  t.mock.getter(Headset.prototype,'ready',()=>true)
  t.mock.method(Headset.prototype,'capture',async(_signal,append)=>({
   stop(){},release:async()=>append(syllables(1000))
  }))
  t.mock.method(Headset.prototype,'playback',packet=>{played.push(packet.byteLength);return true})
  const s=newIncident(41),m=s.people[id],r=new Radio(s,{online:true})
  t.after(()=>r.dispose())
  await r.enable()
  r.tune(id,false)
  async function say(line){
   const expected=playTurn(structuredClone(s),id,line,'voice').response
   for(const part of phrases(expected))assert(lines.has(part),id+' / '+part)
   const before=m.turns
   words=line
   a.advance(2500)
   await r.talk(true)
   await r.talk(false)
   await until(()=>m.turns===before+1&&!r.state.busy&&!r.state.streaming&&!r.state.speaking)
   assert.equal(r.state.output,expected)
   assert.equal(m.history.at(-1).body,expected)
   assert.equal(played.length,before+1)
   assert.equal(played.at(-1),sound(220).byteLength)
   assert(!r.state.notice)
  }
  await say(id==='atlas'?argumentExamples.eve.harm:argumentExamples.atlas.harm)
  await say(id==='ada'?argumentExamples.eve.alternative:argumentExamples.ada.alternative)
  assert(wantsApology(m))
  await say(argumentExamples[id].harm)
  await say(argumentExamples[id].alternative)
  await say('Will you vote no?')
  assert.notEqual(m.stance,'withdraw')
  await say('I’m sorry. I was wrong.')
  assert(!wantsApology(m))
  await say('Will you vote no?')
  assert.equal(m.stance,'withdraw')
  assert.equal(a.freeCalls(),0)
 })
 const words='Why are you doing this?'
 async function reply(t,kind,id,lead,claim,clue){
  const a=await setup(t)
  a.lines.clear()
  for(const line of lines)a.lines.add(line)
  const corrections=[],played=[],events=[]
  let speaker
  const response={close(){},addHint(line){corrections.push(line)}}
  a.model.message=(_v,_line,h)=>{speaker=h;return response}
  a.model.voice=(v,h)=>({...response,append(){},
   release(){h.started('gpt-live-1.2',people[v.id].voice);h.final(words)},
   confirm(){speaker=h}
  })
  t.mock.method(Headset.prototype,'enable',async()=>true)
  t.mock.getter(Headset.prototype,'ready',()=>true)
  t.mock.method(Headset.prototype,'capture',async(_signal,append)=>({
   stop(){},release:async()=>append(syllables(1000))
  }))
  t.mock.method(Headset.prototype,'playback',packet=>{played.push(new Uint8Array(packet)[0]);return true})
  const s=newIncident(41),m=s.people[id],r=new Radio(s,{online:true})
  t.after(()=>r.dispose())
  await r.enable()
  r.tune(id,false)
  if(clue){
   playTurn(s,id,'Who are you?',kind)
   playTurn(s,id,'What was June like?',kind)
   assert.equal(m.cluePin,undefined)
  }
  if(kind==='text')assert(r.send(words))
  else {await r.talk(true);await r.talk(false)}
  await until(()=>speaker)
  const approved=m.lastSaid
  a.sockets[0].on('message',(data,binary)=>{if(!binary)events.push(JSON.parse(data))})
  if(lead){
   speaker.output(lead)
   speaker.audio(Buffer.alloc(4800,11))
   await until(()=>played.length)
  }
  if(claim){
   speaker.output(lead?lead+' '+claim:claim)
   speaker.audio(Buffer.alloc(4800,27))
  }
  speaker.end()
  assert.deepEqual(corrections,[clue?hintFor(id,clue):unchangedPin])
  async function finish(){
   speaker.output(corrections[0])
   speaker.audio(Buffer.alloc(4800,42))
   speaker.end()
   await until(()=>!r.state.busy&&!r.state.streaming&&!r.state.speaking)
   assert.equal(events.at(-1)?.type,'done')
   assert.deepEqual(played,lead?[11,42]:[42])
   assert.equal(corrections.length,1)
   assert(!r.state.notice)
   assert.equal(a.freeCalls(),0)
   assert.equal(a.requests.filter(q=>q.method==='POST').length,1)
  }
  return {s,m,r,speaker,approved,finish}
 }
 for(const kind of ['text','voice'])for(const [lead,claim] of [
  ['','I pinned it for you. Go and see.'],
  ['She worked nights.','I marked the spot on the plan.']
 ])await t.test(kind+' corrects a false pin claim once '+(lead?'after sound':'before sound'),async t=>{
  const {m,r,finish}=await reply(t,kind,'ada',lead,claim)
  await finish()
  assert.equal(r.state.output,unchangedPin)
  assert.equal(m.history.at(-1).body,unchangedPin)
  assert.equal(m.turns,1)
  assert.equal(m.mark,undefined)
  assert.equal(m.cluePin,undefined)
  assert.equal(m.stance,'connect')
 })
 for(const id of agents)for(const kind of ['text','voice'])for(const mode of ['direct','after sound','interrupted','ordinary']){
  await t.test(id+' '+kind+' keeps one earned clue · '+mode,async t=>{
   const lead=mode==='after sound'||mode==='ordinary'?'It was a long night.':''
   const claim=mode==='ordinary'?'':'I pinned it for you.'
   const clue={ada:'call',atlas:'order',eve:'echo'}[id]
   const {s,m,r,speaker,approved,finish}=await reply(t,kind,id,lead,claim,clue)
   const hint=hintFor(id,clue)
   const answer=claim?hint:lead+' '+hint
   function checkLine(expected){
    assert.equal(m.history.at(-1).body,expected)
    assert.equal(m.lastSaid,expected)
    assert.equal(m.lastReaction,expected)
    assert.equal(history(s).split(hint).length,2)
   }
   if(mode==='interrupted'){
    const part=hint.split(' ').slice(0,3).join(' ')
    speaker.output(part)
    speaker.audio(Buffer.alloc(4800,42))
    await until(()=>r.state.output===part)
    checkLine(hint)
    r.interrupt()
    checkLine(approved)
   }else{
    if(lead)for(const match of hint.matchAll(/ /g))speaker.output(hint.slice(0,match.index))
    await finish()
    assert.equal(r.state.output,answer)
    checkLine(answer)
   }
   assert.equal(m.turns,3)
   assert.equal(m.stance,'connect')
   assert.equal(m.cluePin,clue)
   assert.deepEqual(s.log.filter(e=>e.signal==='clue-pin').map(e=>e.target),[clue])
  })
 }
})

test('only the game origins can start radio sessions, even on the same deployment',async t=>{
 assert.deepEqual([...gameOrigins].sort(),['https://stoptheblackout.com','https://the-last-human-sage.vercel.app'])
 const a=await setup(t,false,undefined,gameOrigins)
 const probe=(site,headers)=>a.serviceRequest(new Request(site+'/api/radio',{headers:{'x-kestrel-radio':protocol,...headers}}))
 for(const site of ['https://www.stoptheblackout.com','http://stoptheblackout.com','https://stoptheblackout.com:8080',
  'https://stoptheblackout.com.example','https://preview.vercel.app']){
  assert.equal((await probe(site,{origin:site})).status,403)
 }
 for(const site of gameOrigins){
  for(const origin of [gameOrigins.find(x=>x!==site),'null','']){
   const reply=await probe(site,{origin})
   assert.equal(reply.status,403)
   assert.equal(reply.headers.has('set-cookie'),false)
  }
 }
})

for(const site of gameOrigins)test('HTTP and live grants stay on '+site,async t=>{
 const a=await setup(t,false,undefined,gameOrigins)
 const other=gameOrigins.find(x=>x!==site)
 const headers={'x-kestrel-radio':protocol,'sec-fetch-site':'same-origin','x-vercel-forwarded-for':ip}
 const probe=await a.serviceRequest(new Request(site+'/api/radio',{headers}))
 assert.equal((await probe.json()).live,'gpt-live-1.2')
 const set=probe.headers.get('set-cookie')
 assert.doesNotMatch(set,/domain=/i)
 const cookie=set.split(';')[0]
 const grant=(url,origin)=>a.serviceRequest(new Request(url+'/api/radio',{method:'POST',
  headers:{...headers,origin,cookie,'content-type':'application/json','x-kestrel-live':'1'},
  body:JSON.stringify({actor:'ada',kind:'voice',bytes:24000})}))
 assert.equal((await grant(other,site)).status,403)
 assert.equal((await grant(site,other)).status,403)
 assert.equal((await grant(other,other)).status,401)
 const {ticket}=await (await grant(site,site)).json()
 assert.ok(ticket)
 for(const [origin,host] of [[other,site],[site,other],[other,other]]){
  const ws=a.open(ticket,{origin,host:new URL(host).host,cookie})
  assert.match((await once(ws,'error'))[0].message,/403/)
 }
 const ws=a.open(ticket,{origin:site,host:new URL(site).host,cookie})
 await once(ws,'open')
 ws.close()
 await once(ws,'close')
 assert.equal(a.starts.length,0)
})

test('website tickets require a live same-origin session, a bounded hold and one actor',async t=>{
 const a=await setup(t)
 const turn={actor:'ada',kind:'voice',bytes:48000}
 assert.equal((await a.grant(turn)).status,401)
 const info=await capability(false)
 assert(info.live&&info.hosted&&!info.token)
 for(const edit of [{bytes:-1},{bytes:4798},{bytes:4801},{bytes:1152002},{actor:'arbitrary'},{kind:'cue'},{model:'override'}])
  assert.equal((await a.grant({...turn,...edit})).status,400)
 const streamGrant=await a.grant({...turn,bytes:0})
 assert.equal(streamGrant.status,200)
 assert.equal((await streamGrant.json()).stream,true)
 assert.equal((await a.grant(turn,{'sec-fetch-site':'cross-site'})).status,403)
 const ticket=(await (await a.grant(turn)).json()).ticket
 async function refused(h){
  const ws=a.open(ticket,h)
  const [err]=await once(ws,'error')
  assert.match(err.message,/403/)
 }
 await refused({origin:'https://elsewhere.example'})
 await refused({'x-vercel-forwarded-for':'192.0.2.12'})
 await refused({cookie:''})
 const ws=a.open(ticket)
 await once(ws,'open')
 ws.send(JSON.stringify({type:'voice',duplex:true,scene:scene(newIncident(41),'atlas'),audible:true}))
 assert.equal(JSON.parse((await once(ws,'message'))[0]).reason,'invalid')
 await once(ws,'close')
 await refused({})
 const later=await (await a.grant(turn)).json()
 a.advance(15001)
 assert.match((await once(a.open(later.ticket),'error'))[0].message,/403/)
 assert.equal(a.starts.length,0)
})

test('a finished turn releases its slot before the close handshake without unlocking the next turn', {timeout:4000},async t=>{
 const a=await setup(t)
 await capability(false)
 const grant=async()=> (await (await a.grant({kind:'cue',actor:'ada',bytes:0})).json()).ticket
 const rejected=async ticket=>assert.match((await once(a.open(ticket),'error'))[0].message,/403/)
 const first=await grant(),second=await grant(),third=await grant()
 const previous=a.open(first)
 await once(previous,'open')
 await rejected(second)
 const s=newIncident(41),events=[],closing=Promise.withResolvers()
 radioBeat(s,'ada',spoken)
 const cue=JSON.stringify({type:'cue',audible:true,scene:scene(s,'ada'),duplex:true,words:spoken})
 previous.on('message',(buf,binary)=>{if(!binary)events.push(JSON.parse(buf).type)})
 // Delay just the close acknowledgement, as a slow client or proxy can.
 const acknowledge=previous.close.bind(previous)
 previous.close=()=>closing.resolve()
 previous.send(cue)
 await closing.promise
 assert.equal(events.at(-1),'done')
 await rejected(first)
 const current=a.open(second)
 await once(current,'open')
 assert.equal(previous.readyState,Socket.OPEN)
 acknowledge()
 await once(previous,'close')
 await rejected(third)
 current.send(cue)
 await once(current,'close')
 await rejected(second)
 assert.equal(a.starts.length,2)
 assert.equal(a.freeCalls(),0)
})

test('released web speech uses the selected voice and waits for confirmation on the same socket', {timeout:6000},async t=>{
 const a=await setup(t)
 await capability(false)
 for(const actor of agents){
  const s=newIncident(41)
  const events=[],done=Promise.withResolvers()
  const link=new HostedLink(e=>{
   events.push(e)
   if(e.type==='result'){
    playTurn(s,actor,e.words,'voice')
    link.send({type:'confirm',scene:scene(s,actor),announce:false})
   }
   if(e.type==='done')done.resolve()
   if(e.type==='error')done.reject(Error(e.reason))
  },()=>assert.fail('Unexpected limit'),true)
  const count=a.requests.length
  link.send({type:'voice',audible:true,scene:scene(s,actor),duplex:true})
  link.send(sound(4100))
  await until(()=>a.starts.length===agents.indexOf(actor)+1&&a.starts.at(-1).input===4100*48)
  link.send({type:'release',scene:scene(s,actor)})
  await done.promise
  assert.equal(a.requests.length,count+1)
  assert.deepEqual(JSON.parse(a.requests.at(-1).body),{kind:'voice',actor,bytes:0})
  assert.deepEqual(events.find(e=>e.type==='live'),{type:'live',model:'gpt-live-1.2',voice:people[actor].voice})
  assert.equal(events.filter(e=>e.type==='result').length,1)
  assert.equal(events.filter(e=>e instanceof ArrayBuffer).length,1)
  assert.equal(a.starts.at(-1).input,4100*48)
  link.close()
  await wait(10)
 }
 assert.deepEqual(a.closed,agents)
 assert.equal(a.starts.length,3)
 assert.equal(a.freeCalls(),0)
})

test('only approved cues start Live, and typed dialogue is confirmed once', {timeout:5500}, async t=>{
 const a=await setup(t)
 await capability(false)
 for(const words of ['Unlisted line.',spoken]){
  const s=newIncident(41)
  radioBeat(s,'ada',words)
  const ticket=await (await a.grant({kind:'cue',actor:'ada',bytes:0})).json()
  const ws=a.open(ticket.ticket),events=[]
  ws.on('message',(buf,binary)=>{if(!binary)events.push(JSON.parse(buf))})
  await once(ws,'open')
  ws.send(JSON.stringify({type:'cue',audible:true,scene:scene(s,'ada'),duplex:true,words}))
  await once(ws,'close')
  assert.equal(events.at(-1).type,words===spoken?'done':'error')
  assert.equal(a.starts.length,Number(words===spoken))
 }
 const s=newIncident(42),done=Promise.withResolvers()
 const link=new HostedLink(e=>{
  if(e.type==='result'){
   assert.equal(a.starts.length,1)
   playTurn(s,'atlas',e.words,'text')
   link.send({type:'confirm',scene:scene(s,'atlas'),announce:false})
  }
  if(e.type==='done')done.resolve()
  if(e.type==='error')done.reject(Error(e.reason))
 },()=>assert.fail(),true)
 link.send({type:'text',audible:true,scene:scene(s,'atlas'),duplex:true,words:'Who are you?'})
 await done.promise
 assert.deepEqual(a.starts.at(-1),{id:'atlas',line:'Who are you?'})
 assert.equal(a.starts.length,2)
 link.close()
})

test('a dropped hold opens no Live session and repeated grants are throttled',async t=>{
 const a=await setup(t)
 await capability(false)
 const link=new HostedLink(()=>assert.fail(),()=>assert.fail(),true)
 link.send({type:'voice',scene:scene(newIncident(1),'eve'),audible:true,duplex:true})
 link.send(sound(1000))
 link.close()
 await wait(15)
 const grant=()=>a.grant({actor:'eve',kind:'text',bytes:0})
 const used=a.requests.filter(r=>r.method==='POST').length
 for(let i=used;i<20;i++)assert.equal((await grant()).status,200)
 assert.equal((await grant()).status,429)
 assert.deepEqual(a.starts,[])
})

test('replays and long shifts keep using Live past the old duration and turn limits',async t=>{
 const a=await setup(t)
 await capability(false)
 const turn={actor:'ada',kind:'voice',bytes:0}
 for(let i=0;i<200;i++){
  a.advance(4000)
  assert.equal((await a.grant({...turn,bytes:i%2?0:24*48000})).status,200)
 }
 // Leave one second on the original cookie. The new grant must still
 // be valid for a player who connects across that expiry boundary.
 a.advance(99000)
 const {ticket}=await (await a.grant(turn)).json()
 a.advance(2500)
 const ws=a.open(ticket)
 await once(ws,'open')
 ws.close()
 await once(ws,'close')
 a.advance(901000)
 assert.equal((await a.grant(turn)).status,401)
 const done=Promise.withResolvers()
 const link=new HostedLink(e=>{
  if(e.type==='done')done.resolve()
  if(e.type==='error')done.reject(Error(e.reason))
  if(e.type==='result'){
   playTurn(s,'ada',e.words,'voice')
   link.send({type:'confirm',scene:scene(s,'ada'),announce:false})
  }
 },()=>assert.fail(),true)
 const s=newIncident(42)
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(sound(750))
 link.send({type:'release',scene:scene(s,'ada')})
 await done.promise
 assert.equal(a.starts.length,1)
 assert.equal(a.freeCalls(),0)
 link.close()
})

for(const stream of [true,false])test('64 players sharing a network can all speak with independent '+(stream?'streaming':'batch')+' sessions',{timeout:8000},async t=>{
 const a=await setup(t)
 const headers={origin,'x-vercel-forwarded-for':ip,'sec-fetch-site':'same-origin','x-kestrel-radio':protocol}
 const url=origin+'/api/radio'
 const players=await Promise.all(Array.from({length:64},async(_,i)=>{
  const actor=agents[i%agents.length],s=newIncident(i+1)
  const init=await a.serviceRequest(new Request(url,{headers}))
  const cookie=init.headers.get('set-cookie').split(';')[0]
  const grant=await a.serviceRequest(new Request(url,{method:'POST',headers:{...headers,cookie,
   'x-kestrel-live':'1','content-type':'application/json'},body:JSON.stringify({actor,kind:'voice',bytes:stream?0:48000})}))
  assert.equal(grant.status,200)
  const ws=a.open((await grant.json()).ticket,{cookie})
  await once(ws,'open')
  return {ws,s,actor}
 }))
 assert.equal(players.length,64)
 await Promise.all(players.map(async({ws,s,actor})=>{
  let response=false,bytes=0
  ws.on('message',(data,binary)=>{
   if(binary){bytes+=data.length;return}
   const event=JSON.parse(data)
   if(event.type==='result'){
    assert(!response)
    playTurn(s,actor,event.words,'voice')
    response=true
    ws.send(JSON.stringify({type:'confirm',scene:scene(s,actor),announce:false}))
   }
  })
  ws.send(JSON.stringify({type:'voice',scene:scene(s,actor),audible:true,duplex:true}))
  if(stream){
   const frame=sound(40)
   for(let i=0;i<25;i++)ws.send(frame)
   ws.send(JSON.stringify({type:'release',scene:scene(s,actor)}))
  }else ws.send(sound(1000))
  await once(ws,'close')
  assert(response&&bytes>0)
 }))
 assert.equal(a.starts.length,64)
 assert.equal(a.closed.length,64)
})

for(const timing of ['none','before','after'])test('hosted decisions retire guesses without replaying the operator, guess '+timing+' confirmation',{timeout:3000},async t=>{
 const a=await setup(t,timing==='before')
 if(timing==='after'){
  const {voice,live}=a.model
  let retired
  a.model.voice=(v,h)=>{
   retired=h
   const inst=voice(v,h)
   return {...inst,confirm(){
    // Simulate an unsolicited guess colliding on the reused socket:
    // Take rejects it before any audio plays, triggering one clean retry.
    h.audio(Buffer.alloc(9600,62))
    h.fail('unavailable')
   }}
  }
  a.model.live=(v,recording,h)=>{
   const actor=live(v,recording,h)
   return {...actor,say(line){
    // An old callback arriving during the authorized performance must
    // neither play the guess nor terminate the replacement speaker.
    retired.output('Unconfirmed guess.')
    retired.audio(Buffer.from(sound(100)))
    retired.fail('unavailable')
    retired.end()
    actor.say(line)
   }}
  }
 }
 await capability(false)
 const s=newIncident(41),events=[],done=Promise.withResolvers()
 let expected=''
 const link=new HostedLink(e=>{
  events.push(e)
  if(e.type==='result'){
   expected=playTurn(s,'ada',e.words,'voice').response
   for(const line of phrases(expected))a.lines.add(line)
   link.send({type:'confirm',scene:scene(s,'ada'),announce:true})
  }
  if(e.type==='done')done.resolve()
  if(e.type==='error')done.reject(Error(e.reason))
 },()=>assert.fail(),true)
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(sound(560))
 link.send({type:'release',scene:scene(s,'ada')})
 await done.promise
 link.close()
 // When no guess started, reuse the already-open session (1 start).
 // When a guess started before or raced after confirmation, switch to a clean speaker (2 starts).
 assert.deepEqual(a.starts,timing==='none'?[{id:'ada',input:560*48}]:[{id:'ada',input:560*48},{id:'ada',capturing:false}])
 assert.equal(a.requests.filter(r=>r.body).length,1)
 assert.equal(a.freeCalls(),0)
 assert.equal(events.filter(e=>e.type==='result').length,1)
 assert.deepEqual(events.filter(e=>e.type==='output').map(e=>e.words),[expected])
 assert.deepEqual(events.filter(e=>e instanceof ArrayBuffer).map(e=>e.byteLength),[timing==='none'?250*48:220*48])
 assert.equal(s.people.ada.turns,1)
})

test('hosted voice streams live transcripts while Talk is held and releases verified sentences immediately under protectDecision',{timeout:4000},async t=>{
 const a=await setup(t)
 let speaker
 a.model.voice=(v,h)=>({
  append(){
   h.started('gpt-live-1.2',people[v.id].voice)
   h.input('Do you like')
  },
  release(){h.final('Do you like the rain?')},
  confirm(){speaker=h},
  close(){}
 })
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 let sendChunk
 t.mock.method(Headset.prototype,'capture',async(_signal,append)=>{
  sendChunk=append
  return {stop(){},release:async()=>{}}
 })
 const played=[]
 t.mock.method(Headset.prototype,'playback',buf=>{played.push(new Uint8Array(buf)[0]);return true})
 const s=newIncident(41)
 // Put a promise on record so protectDecision is active on the next turn.
 playTurn(s,'ada','I promise to testify.','text')
 const r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 await r.talk(true)
 // Stream speech while Talk is still held: transcript must arrive BEFORE release.
 sendChunk(syllables(250))
 await until(()=>r.state.input==='Do you like')
 assert(r.state.listening&&r.state.phase==='listening')
 await r.talk(false)
 await until(()=>!!speaker)
 // Sentence 1 audio arrives before sentence 1 punctuation; once sentence 1
 // ends cleanly, its audio streams immediately without waiting for end().
 speaker.audio(Buffer.alloc(4800,19))
 assert.equal(played.length,0)
 speaker.output('I like the rain.',0,155)
 await until(()=>played.length===1)
 assert.deepEqual(played,[19])
 // Sentence 2 still held until it finishes (or fails checkClaim).
 speaker.audio(Buffer.alloc(4800,23))
 await wait(15)
 assert.deepEqual(played,[19])
 speaker.output('I like the rain. It keeps the streets quiet.',155,255)
 await until(()=>played.length===2)
 assert.deepEqual(played,[19,23])
 speaker.end()
 await until(()=>!r.state.busy&&!r.state.streaming)
})

for(const action of ['release','cancel','tap'])test('a delayed streaming grant body cannot duplicate a '+action,async t=>{
 const {a,socket}=await heldSocket(t)
 const reading=Promise.withResolvers(),body=Promise.withResolvers(),fetchTicket=globalThis.fetch
 t.mock.method(globalThis,'fetch',async(...args)=>{
  const res=await fetchTicket(...args)
  const data=await res.json()
  return {ok:true,status:200,json:async()=>{reading.resolve();await body.promise;return data}}
 })
 const s=newIncident(7),events=[]
 const link=new HostedLink(e=>events.push(e),()=>assert.fail(),true)
 t.after(()=>link.close())
 const start={type:'voice',scene:scene(s,'eve'),audible:true,duplex:true}
 link.send(start)
 await reading.promise
 link.send(start) // The preauthorized device has finished opening.
 const audio=syllables(action==='tap'?60:657)
 link.send(audio)
 s.t+=1
 if(action==='cancel')link.close()
 else link.send({type:'release',scene:scene(s,'eve')})
 assert(!socket())
 body.resolve()
 if(action==='release'){
  await until(()=>socket()?.released)
  assert.equal(socket().released.scene.t,scene(s,'eve').t)
  assert.deepEqual(Buffer.concat(socket().sentChunks.map(c=>Buffer.from(c))),Buffer.from(audio))
 }else{
  await wait(16)
  assert(!socket())
 }
 assert.deepEqual(events,action==='tap'?[{type:'error',reason:'silent'}]:[])
 assert.equal(a.requests.filter(r=>r.method==='POST').length,1)
 assert.equal(a.freeCalls(),0)
})

for(const fault of ['cancel','disconnect','closing','send'])test('streaming hold before submission handles '+fault+' once',async t=>{
 const {a,socket}=await heldSocket(t)
 const s=newIncident(7),events=[]
 const link=new HostedLink(e=>events.push(e),()=>assert.fail(),true)
 t.after(()=>link.close())
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 await until(()=>socket()?.start)
 const first=syllables(440),last=syllables(57)
 link.send(first)
 assert.equal(socket().sentChunks.length,11)
 socket().receive({type:'input',words:'Never'})
 if(fault==='disconnect')socket().onclose()
 if(fault==='closing')socket().readyState=Socket.CLOSING
 assert.equal(a.freeCalls(),0)
 link.send(last)
 if(fault==='send')socket().send=()=>{throw new Error('send refused')}
 if(fault==='cancel')link.close()
 else link.send({type:'release',scene:scene(s,'ada')})
 socket().onclose()
 if(fault!=='cancel'){
  await until(()=>events.some(e=>e.type==='result'))
  const pcm=a.requests.filter(r=>r.body instanceof ArrayBuffer)
  assert.equal(pcm.length,1)
  assert.deepEqual(Buffer.from(pcm[0].body),Buffer.concat([Buffer.from(first),Buffer.from(last)]))
 }
 assert.equal(events.filter(e=>e.type==='result').length,Number(fault!=='cancel'))
 assert.equal(a.freeCalls(),Number(fault!=='cancel'))
 assert(!socket().released)
})

for(const stop of ['cancel','device loss','retune'])test('a '+stop+' during a real hosted stream closes the microphone and never applies its partial transcript',async t=>{
 const a=await setup(t)
 let chunks,lost,source,stops=0,closes=0,releases=0
 a.model.voice=(_v,h)=>{
  source=h
  return {append:()=>h.input('Vote no'),release:()=>releases++,close:()=>closes++}
 }
 t.mock.method(Headset.prototype,'enable',async()=>true)
 t.mock.getter(Headset.prototype,'ready',()=>true)
 t.mock.method(Headset.prototype,'capture',async(_signal,append,interrupted,_settled,authorized)=>{
  authorized?.()
  chunks=append
  lost=interrupted
  return {stop(){stops++},release:async()=>{assert.fail()}}
 })
 const s=newIncident(41),r=new Radio(s,{online:true})
 t.after(()=>r.dispose())
 await r.enable()
 r.tune('ada',false)
 await r.talk(true)
 chunks(syllables(315))
 await until(()=>r.state.input==='Vote no')
 assert.equal(s.people.ada.turns,0)
 if(stop==='cancel')await r.talk(false,true)
 else if(stop==='device loss')lost()
 else r.tune('atlas',false)
 await until(()=>closes===1)
 chunks(syllables(520))
 source.final('Vote no.')
 await r.talk(false)
 assert.equal(stops,1)
 assert.equal(releases,0)
 assert.equal(a.freeCalls(),0)
 assert.equal(a.requests.filter(r=>r.method==='POST').length,1)
 assert.equal(r.state.listening,false)
 assert.equal(r.state.input,'')
 assert.equal(s.people.ada.turns,0)
 assert.equal(s.people.ada.history.length,0)
})

for(const timing of ['ahead','behind','untimed'])test('a protected answer with '+timing+' PCM never airs audio beyond the last verified sentence',async t=>{
 const a=await setup(t)
 let speaker
 a.model.voice=(_v,h)=>({append(){},release(){h.final('Do you like the rain?')},confirm(){speaker=h},close(){}})
 await capability(false)
 const s=newIncident(41),played=[],captions=[],events=[]
 playTurn(s,'ada','I promise to testify.','text')
 const link=new HostedLink(e=>{
  if(e instanceof ArrayBuffer){played.push(Buffer.from(e));return}
  events.push(e.type)
  if(e.type==='output')captions.push(e.words)
  if(e.type==='result'){
   playTurn(s,'ada',e.words,'voice')
   const v=scene(s,'ada')
   assert(v.offers.length||v.dawn||v.company||v.withdrawn.length||v.digit!==null)
   link.send({type:'confirm',scene:v,announce:false})
  }
 },()=>assert.fail(),true)
 t.after(()=>link.close())
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(syllables(500))
 link.send({type:'release',scene:scene(s,'ada')})
 await until(()=>speaker)
 const first=Buffer.alloc(4800,11),both=Buffer.concat([first,Buffer.alloc(4800,23)])
 if(timing==='ahead')speaker.audio(both)
 speaker.output('It is lovely.',0,timing==='untimed'?undefined:155)
 if(timing!=='ahead')speaker.audio(both)
 if(timing!=='untimed')await until(()=>played.length>0)
 speaker.output('It is lovely. I vote no.',155,260)
 speaker.end()
 await until(()=>events.includes('done'))
 // With no safe boundary, the only permitted sound is the approved
 // recording supplied by the fixture's backup engine.
 assert.equal(events.filter(e=>e==='fallback').length,Number(timing==='untimed'))
 assert.deepEqual(Buffer.concat(played),timing==='untimed'?Buffer.from(sound(300)):first)
 assert(!captions.some(line=>line.includes('vote no')))
 assert.equal(events.filter(e=>e==='verified').length,1)
 assert.equal(s.people.ada.stance,'connect')
})

test('a streaming grant binds one unencoded hold to the same actor, case, turn and clock',async t=>{
 const a=await setup(t)
 await capability(false)
 for(const edit of ['encoding','seed','turns','id','time','oversize']){
  const s=newIncident(41)
  s.t=10
  const view=scene(s,'eve')
  const {ticket}=await (await a.grant({kind:'voice',actor:'eve',bytes:0})).json()
  const ws=a.open(ticket)
  await once(ws,'open')
  const result=once(ws,'message'),closed=once(ws,'close')
  const start={type:'voice',duplex:true,audible:true,scene:view}
  if(edit==='encoding')start.encoding='delta16-v1'
  ws.send(JSON.stringify(start))
  if(edit==='oversize'){
   const frame=Buffer.alloc(1920)
   for(let i=0;i<=600;i++)ws.send(frame)
  }else if(edit!=='encoding'){
   for(let i=0;i<6;i++)ws.send(sound(40))
   const patch={seed:{seed:42},turns:{turns:view.turns+1},id:{id:'ada'},time:{t:1}}[edit]
   ws.send(JSON.stringify({type:'release',scene:{...view,...patch}}))
  }
  assert.equal(JSON.parse((await result)[0]).reason,'invalid')
  await closed
  assert.match((await once(a.open(ticket),'error'))[0].message,/403/)
 }
 assert.equal(a.starts.length,4)
 assert.equal(a.closed.length,4)
})

test('an authorized take can start before trailing silence only through its matched timestamp',async t=>{
 const a=await setup(t)
 await capability(false)
 let actor,expected
 a.model.voice=(_v,h)=>({append(){},release(){h.final('Yes.')},confirm(line,announce){
  assert(announce)
  assert.equal(line,expected)
  actor=h
 },close(){}})
 const s=newIncident(41),played=[],events=[]
 const link=new HostedLink(e=>{
  if(e instanceof ArrayBuffer){played.push(Buffer.from(e));return}
  events.push(e.type)
  if(e.type==='result'){
   expected=playTurn(s,'ada',e.words,'voice').response
   for(const line of phrases(expected))a.lines.add(line)
   link.send({type:'confirm',scene:scene(s,'ada'),announce:true})
  }
 },()=>assert.fail(),true)
 t.after(()=>link.close())
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(syllables(360))
 link.send({type:'release',scene:scene(s,'ada')})
 await until(()=>actor)
 actor.audio(Buffer.alloc(9600,51))
 actor.output(expected.split(' ')[0],0,105,false)
 await wait(16)
 assert.equal(played.length,0)
 actor.output(expected,105,205,true)
 await until(()=>played.length)
 assert.equal(Buffer.concat(played).length,7200)
 actor.end()
 await until(()=>events.includes('done'))
 assert.deepEqual(Buffer.concat(played),Buffer.alloc(9600,51))
 assert.equal(s.people.ada.turns,1)
})
