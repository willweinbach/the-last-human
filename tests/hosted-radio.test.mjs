import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {service} from '../hosting/service.mjs'
import {samples,speechEngine,clipKey} from '../hosting/engine.mjs'
import {phraseId} from '../shared/radio/phrases.ts'
import {HostedLink} from '../src/radio/hosted.ts'

const origin='https://game.example',endpoint=origin+'/api/radio'
const secret=randomBytes(36).toString('hex')
const protocol='kestrel.radio.1'
const phrase='I hear you.',key=await phraseId(phrase)
const say=JSON.stringify({actor:'ada',keys:[key]})
function wave(ms=400){
 const a=Buffer.alloc(ms*48)
 for(let n=0;n<ms*24;n++)a.writeInt16LE(Math.round(14000*Math.sin(n*.073)*Math.sin(n*.00039)),n*2)
 return a
}
function fixture(overrides={},options={}){
 let now=1800000000000,cookie
 const calls=[]
 const engine={ready:true,sentence:id=>id===key?phrase:undefined,
  speak:(actor,words)=>{calls.push([actor,words]);return Buffer.alloc(5000)},
  listen:data=>{calls.push(data.length);return '041'},...overrides}
 const handle=service({engine,origin,secret,clock:()=>now,...options})
 const request=async(body,headers={},url=endpoint,signal)=>{
  const response=await handle(new Request(url,{method:body===undefined?'GET':'POST',body,headers:{
   'x-kestrel-radio':protocol,'sec-fetch-site':'same-origin',origin,
   'x-vercel-forwarded-for':'192.0.2.10',
   ...(cookie?{cookie}:{}),
   'content-type':typeof body==='string'?'application/json':'application/octet-stream',...headers},signal}))
  cookie=response.headers.get('set-cookie')?.split(';')[0]??cookie
  return response
 }
 return {request,calls,get cookie(){return cookie},advance:ms=>{now+=ms}}
}

test('radio binds its short-lived cookie to the official site and address, with no credential in the response',async()=>{
 const {request,advance}=fixture()
 assert.equal((await request(say)).status,401)
 assert.equal((await request(undefined,{origin:'https://outside.example'})).status,403)
 assert.equal((await request(undefined,{},endpoint+'?text=hi')).status,403)
 assert.equal((await request(undefined,{},'https://outside.example/api/radio')).status,403)
 const issue=await request()
 assert.deepEqual(await issue.json(),{online:true,transport:'speech-v1'})
 assert.match(issue.headers.get('cache-control'),/no-store/)
 assert.match(issue.headers.get('set-cookie'),/^__Host-kestrel=.*Max-Age=900; Path=\/; Secure; HttpOnly; SameSite=Strict$/)
 assert.equal((await request(say,{'sec-fetch-site':'cross-site'})).status,403)
 assert.equal((await request(say,{origin:''})).status,403)
 assert.equal((await request(say,{'x-kestrel-radio':'wrong'})).status,403)
 assert.equal((await request(say,{'x-vercel-forwarded-for':'192.0.2.11'})).status,401)
 assert.equal((await request(say,{cookie:'__Host-kestrel=invalid'})).status,401)
 assert.equal((await request(say)).status,200)
 advance(900001)
 assert.equal((await request(say)).status,401)
 assert.equal((await request()).status,200)
 assert.equal((await request(say)).status,200)
 for(const f of [fixture({ready:false}),fixture({},{secret:undefined})]){
  assert.deepEqual(await (await f.request()).json(),{online:false})
  assert.equal((await f.request(say)).status,503)
 }
})

for(const [ms,lead] of [[310,120],[400,120],[500,120],[510,80],[650,80],[1200,80]]){
 test(`an immediate ${ms} ms reply gets ${lead} ms of decoder lead without extending capture`,()=>{
  const voice=wave(ms)
  const before=Buffer.from(voice)
  const after=gap=>samples(Buffer.concat([Buffer.alloc(gap*48),voice]))
  const padded=after(lead)
  assert.equal(padded.length,(ms+lead)*16)
  for(let gap=0;gap<lead;gap+=10)assert.deepEqual(after(gap),padded)
  assert.deepEqual(voice,before)
  assert.deepEqual(after(500),after(250))
 })
}

test('a one-word reply keeps its own lead after a pause and the original trailing samples',()=>{
 const packet=Buffer.concat([Buffer.alloc(50*48),wave(310),Buffer.alloc(430*48)])
 const before=Buffer.from(packet)
 const short=samples(packet)
 assert.equal(short.length,(120+310+250)*16)
 assert.deepEqual(short,samples(Buffer.concat([Buffer.alloc(70*48),packet])))
 assert.deepEqual(packet,before)
})

// Exercise the real windowing and HTTP path without downloading the native model.
// Moonshine Tiny can return empty text, without throwing, above about 9.2 s.
function recognizer(t,decode){
 const dir=mkdtempSync(join(tmpdir(),'kestrel-windows-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 writeFileSync(join(dir,'lines.json'),'{}')
 const {listen}=speechEngine(dir,{OfflineRecognizer:{createAsync:async()=>({
  createStream:()=>({acceptWaveform({samples,sampleRate}){
   assert.equal(sampleRate,16000)
   this.audio=samples
  }}),
  decodeAsync:async stream=>({text:stream.audio.length>9*16000?'':await decode(stream.audio)})
 })}})
 return listen
}

test('long fallback holds preserve every sample in order, including a final correction',async t=>{
 const parts=[]
 const listen=recognizer(t,audio=>{
  parts.push(audio)
  return audio.some(x=>x<-.6)?' No. ':' Yes. '
 })
 const {request}=fixture({listen})
 await request()
 for(const ms of [9300,10000,14400,24000]){
  parts.length=0
  const pcm=wave(ms)
  // A quiet break in the search range, then a distinct sound in the last word.
  pcm.fill(0,6900*48,7100*48)
  for(let i=pcm.length-300;i<pcm.length-240;i+=2)pcm.writeInt16LE(-32000,i)
  const response=await request(pcm)
  assert.equal(response.status,200,ms+' ms')
  assert(parts.length>=2&&parts.length<=4)
  assert.deepEqual(await response.json(),{words:'Yes. '.repeat(parts.length-1)+'No.'})
  const input=samples(pcm)
  let offset=0
  for(const part of parts){
   const body=part.subarray(1280,-1280)
   assert.deepEqual(body,input.subarray(offset,offset+body.length))
   offset+=body.length
  }
  assert.equal(offset,input.length)
  assert(Math.abs(parts[0].length/16000-7.24)<.12,'split inside the break')
 }
})

test('a long pause cannot become an extra statement between two short answers',async t=>{
 let count=0
 const {request}=fixture({listen:recognizer(t,audio=>{
  count++
  assert(audio.length<3*16000)
  return 'Yes. No.'
 })})
 await request()
 const gap=Buffer.alloc(22000*48)
 for(let i=0;i<gap.length;i+=2)gap.writeInt16LE(i%4?12:-12,i)
 const response=await request(Buffer.concat([wave(600),gap,wave(600)]))
 assert.deepEqual(await response.json(),{words:'Yes. No.'})
 assert.equal(count,1)
 assert.equal((await request(gap)).status,422)
 assert.equal(count,1)
})

// Deterministic broadband hiss and correlated fan noise at a known RMS.
function room(ms,db,kind='rumble'){
 const pcm=Buffer.alloc(ms*48)
 let seed=101,level=0,total=0
 const data=new Float32Array(ms*24)
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  const next=seed/2147483648-1
  level+=.032*(next-level)
  data[i]=kind==='hiss'?next:level
  total+=data[i]**2
 }
 const gain=32768*10**(db/20)*Math.sqrt(data.length/total)
 for(let i=0;i<data.length;i++)pcm.writeInt16LE(Math.round(data[i]*gain),2*i)
 return pcm
}
function addSpeech(pcm,at,volume=1){
 const sound=wave(600),from=at*48
 for(let i=0;i<sound.length;i+=2)pcm.writeInt16LE(
  pcm.readInt16LE(from+i)+Math.round(sound.readInt16LE(i)*volume),from+i)
 return pcm
}

test('rumble or hiss before and after speech never gets a separate recognition window',async t=>{
 for(const kind of ['rumble','hiss'])for(const db of [-60,-50,-40]){
  let count=0
  const {request}=fixture({listen:recognizer(t,audio=>{
   count++
   assert(audio.length<2*16000)
   return 'Never mind.'
  })})
  await request()
  for(const [ms,at] of [[4000,900],[14500,0],[14500,8000],[24000,23400]]){
   const pcm=room(ms,db,kind)
   const silent=await request(pcm)
   assert.equal(silent.status,422)
   assert.deepEqual(await silent.json(),{reason:'silent'})
   const spoken=await request(addSpeech(pcm,at))
   assert.deepEqual(await spoken.json(),{words:'Never mind.'})
  }
  assert.equal(count,4)
 }
})

test('a microphone gating to zero does not turn an isolated noisy interval into speech',()=>{
 const interval=room(10000,-50)
 const gap=Buffer.alloc(7000*48)
 const gated=()=>samples(Buffer.concat([gap,interval,gap]))
 assert.equal(gated(),undefined)
 addSpeech(interval,8000,.1)
 const heard=gated()
 assert(heard?.length>16000*.6&&heard.length<2*16000)
})

test('a last quiet correction after a long noisy pause gets its own level without extending the hold',()=>{
 const pcm=room(24000,-60)
 addSpeech(pcm,0)
 addSpeech(pcm,23400,.03)
 const original=Buffer.from(pcm)
 const heard=samples(pcm)
 assert(heard?.length>16000&&heard.length<2.1*16000)
 assert(heard.subarray(-8000).some(x=>Math.abs(x)>.25))
 assert.deepEqual(pcm,original)
})

test('dense speech cannot raise the noise floor over the final quiet correction',()=>{
 for(const [kind,db] of [['hiss',-60],['rumble',-50]]){
  const pcm=room(8650,db,kind)
  for(let at=0;at<7800;at+=600)addSpeech(pcm,at)
  // A 150 ms breath followed by the last phrase, 20 dB softer.
  addSpeech(pcm,7950,.1)
  const heard=samples(pcm)
  assert(heard&&heard.length>=8.5*16000)
  const tail=heard.subarray(-3200)
  assert(tail.some(x=>Math.abs(x)>.04))
  assert(tail.every(x=>Math.abs(x)<.12))
 }
})

test('changes in a fan or room level alone do not create a turn',()=>{
 for(const [before,after] of [[-60,-40],[-40,-60],[-50,-40],[-40,-50]]){
  const pcm=Buffer.concat([room(6100,before),room(6400,after)])
  assert.equal(samples(pcm)?.length,undefined)
  addSpeech(pcm,8500)
  const heard=samples(pcm)
  assert(heard&&heard.length>16000*.6&&heard.length<16000*1.5)
 }
})

test('empty or partly decoded holds commit nothing and leave the next turn available',async t=>{
 for(const [first,last,reason] of [['Vote no.','','incomplete'],['','Wait, no.','incomplete'],['','...','silent']]){
  const results=[first,last,'Never mind.']
  const {request}=fixture({listen:recognizer(t,()=>results.shift())})
  await request()
  const failed=await request(wave(11000))
  assert.equal(failed.status,422)
  assert.deepEqual(await failed.json(),{reason})
  assert.deepEqual(await (await request(wave())).json(),{words:'Never mind.'})
  assert.equal(results.length,0)
 }
 const {request}=fixture({listen:recognizer(t,()=>{throw Error('Decoder unavailable')})})
 await request()
 assert.equal((await request(wave())).status,503)
})

test('oversized transcripts fail as a whole without trimming the last word or reporting silence',async()=>{
 const {request}=fixture({listen:()=> 'Yes. '.repeat(100)+'No.'})
 await request()
 const response=await request(wave(24000))
 assert.equal(response.status,413)
 assert.deepEqual(await response.json(),{reason:'length'})
})

test('an aborted hold releases the shared decoder after the active piece, before any more work',async t=>{
 const started=Promise.withResolvers(),release=Promise.withResolvers()
 let jobs=0
 const {request}=fixture({listen:recognizer(t,async()=>{
  if(++jobs===1){started.resolve();await release.promise}
  return 'No.'
 })})
 await request()
 const stop=new AbortController()
 const pending=request(wave(24000),{},endpoint,stop.signal)
 await Promise.race([started.promise,pending.then(()=>assert.fail('No recognition started'))])
 stop.abort()
 assert.equal((await pending).status,503)
 const next=request(wave())
 release.resolve()
 assert.deepEqual(await (await next).json(),{words:'No.'})
 assert.equal(jobs,2)
})

test('no arbitrary text synthesis, voices, malformed audio or unbounded requests',async()=>{
 const {request,calls}=fixture()
 await request()
 for(const bad of ['{',JSON.stringify({actor:'other',keys:[key]}),JSON.stringify({actor:'ada',text:phrase}),JSON.stringify({actor:'ada',keys:[key],extra:1}),JSON.stringify({actor:'ada',keys:Array(11).fill(key)})])
  assert.equal((await request(bad)).status,400)
 assert.equal((await request(say.replace(key,'0'.repeat(32)))).status,204)
 assert.equal((await request('a'.repeat(1025))).status,413)
 assert.equal((await request(Buffer.alloc(24*48000+2))).status,413)
 assert.equal((await request(wave(),{'content-type':'audio/wav'})).status,415)
 assert.equal((await request(Buffer.alloc(6001))).status,400)
 assert.equal((await request(Buffer.alloc(48000))).status,422)
 assert.equal(samples(Buffer.alloc(48000,9)),undefined)
 const tone=Buffer.alloc(48000)
 for(let i=235;i<21681;i++)tone.writeInt16LE(Math.round(3000*Math.sin(i*Math.PI/40)),i*2)
 assert.equal((await request(tone)).status,422)
 assert.deepEqual(calls,[])
 const audio=wave()
 assert.deepEqual(await (await request(audio)).json(),{words:'041'})
 assert.equal(calls[0],(400+120)*16)
 const response=await request(say)
 assert.equal(response.headers.get('content-type'),'application/octet-stream')
 assert.equal((await response.arrayBuffer()).byteLength,5000)
 assert.deepEqual(calls[1],['ada',phrase])
})

test('speech remains available across instances and long games, rapid bursts back off briefly',async()=>{
 const a=fixture()
 const b=fixture()
 await a.request()
 const fullHold=Buffer.alloc(24000*48)
 for(let i=0;i<26;i++){a.advance(24000);assert.equal((await a.request(fullHold)).status,422)}
 const probe=await b.request(undefined,{cookie:a.cookie})
 assert.equal((await probe.json()).online,true)
 a.advance(10001)
 for(let i=0;i<20;i++)assert.equal((await a.request(say)).status,200)
 const limited=await a.request(say)
 assert.equal(limited.status,429)
 assert.equal(limited.headers.get('retry-after'),'10')
 assert.equal((await (await a.request()).json()).online,false)
 a.advance(10001)
 assert.equal((await (await a.request()).json()).online,true)
 assert.equal((await a.request(say)).status,200)
})

test('missing backup files cannot reset Live burst counters between requests',async()=>{
 let attempts=0
 const a=fixture({}, {engine:undefined,live:true,loadEngine:()=>{attempts++;return {ready:false}}})
 const ticket=()=>a.request(JSON.stringify({kind:'voice',actor:'ada',bytes:24000}),{'x-kestrel-live':'1'})
 assert.equal((await (await a.request()).json()).live,'gpt-live-1.2')
 for(let i=0;i<20;i++)assert.equal((await ticket()).status,200)
 assert.equal((await ticket()).status,429)
 a.advance(10001)
 assert.equal((await ticket()).status,200)
 assert.equal(attempts,0)
 assert.equal((await a.request(say)).status,503)
 assert.equal(attempts,1)
 assert.equal((await ticket()).status,200)
})

test('Live startup and tickets leave the backup engine cold until an admitted fallback',async()=>{
 let loads=0
 const {request}=fixture({}, {engine:undefined,live:true,loadEngine:()=>{
  loads++
  return {ready:true,listen:async()=> 'Yes.'}
 }})
 assert.equal((await request(wave())).status,401)
 assert.equal((await (await request()).json()).live,'gpt-live-1.2')
 const turn=JSON.stringify({kind:'voice',actor:'atlas',bytes:48000})
 assert.equal((await request(turn,{'x-kestrel-live':'1'})).status,200)
 assert.equal(loads,0)
 for(let n=0;n<2;n++)assert.deepEqual(await (await request(wave())).json(),{words:'Yes.'})
 assert.equal(loads,1)
})

test('simultaneous calls serialize on each model, abort promptly and cannot queue indefinitely',async()=>{
 let high=0,active=0
 const a=fixture({async speak(){
  high=Math.max(high,++active)
  await new Promise(resolve=>setImmediate(resolve))
  active--
  return Buffer.alloc(100)
 }})
 await a.request()
 const statuses=await Promise.all(Array.from({length:5},()=>a.request(say)))
 assert.deepEqual(statuses.map(r=>r.status),[200,200,200,200,200])
 assert.equal(high,1)
 const b=fixture({speak:()=>new Promise(()=>{})},{queueMs:30,jobMs:100})
 await b.request()
 const stuck=b.request(say)
 const waiting=b.request(say)
 const stop=new AbortController()
 const cancelled=b.request(say,{},endpoint,stop.signal)
 stop.abort()
 assert.equal((await cancelled).status,400)
 assert.equal((await waiting).status,503)
 assert.equal((await stuck).status,503)
 assert.equal((await (await b.request()).json()).online,true)
 assert.equal((await b.request(wave())).status,200)
 assert.equal((await b.request(say)).status,503)
})

test('held audio stays private until release, an expired ticket renews once, typed words never go to speech',async t=>{
 const sent=[],events=[]
 const original=globalThis.fetch
 t.after(()=>{globalThis.fetch=original})
 globalThis.fetch=async(path,init)=>{
  assert.equal(path,'/api/radio')
  assert.equal(init.credentials,'same-origin')
  if(init.method==='POST')assert.equal(init.referrerPolicy,'strict-origin')
  sent.push(init)
  if(sent.length===1)return new Response(null,{status:401})
  if(init.method==='GET')return Response.json({online:true,transport:'speech-v1'})
  if(typeof init.body==='string')return new Response(Buffer.alloc(5000),{headers:{'content-type':'application/octet-stream'}})
  return Response.json({words:'Yes.'})
 }
 const cancelled=new HostedLink(()=>assert.fail(),()=>assert.fail())
 cancelled.send({type:'voice',audible:true})
 cancelled.send(new ArrayBuffer(10000))
 cancelled.close()
 cancelled.send({type:'release'})
 assert.equal(sent.length,0)
 const done=Promise.withResolvers()
 const link=new HostedLink(msg=>{events.push(msg);if(msg.type==='done')done.resolve()},()=>done.reject(new Error('Unexpected rate limit')))
 link.send({type:'voice',audible:true})
 link.send(new ArrayBuffer(12000))
 assert.equal(sent.length,0)
 link.send({type:'release'})
 link.send({type:'release'})
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(sent.map(r=>r.method),['POST','GET','POST'])
 assert.deepEqual(events,[{type:'stream'},{type:'result',words:'Yes.'}])
 link.send({type:'confirm',scene:{id:'ada',history:[{speaker:'you',body:'private'},{speaker:'ada',body:phrase}]}})
 await done.promise
 assert.equal(sent.at(-1).body,say)
 assert.equal(events[2].byteLength,5000)
 assert.equal(events.at(-1).type,'done')
 link.close()
 const typed=new HostedLink(msg=>events.push(msg),()=>assert.fail())
 typed.send({type:'text',words:'My name is private.',audible:false})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(sent.length,4)
 typed.close()
})


test('an overrun quarantines only the affected native queue, including during a late completion',async()=>{
 const pending=Promise.withResolvers()
 let delayed=true
 const a=fixture({
  speak:()=>delayed?pending.promise:Buffer.alloc(6000),
  prepared:actor=>actor==='atlas'?Buffer.alloc(5000):undefined
 },{jobMs:25})
 await a.request()
 assert.equal((await a.request(say)).status,503)
 assert.equal((await a.request(wave())).status,200)
 assert.equal((await a.request(say.replace('ada','atlas'))).status,200)
 assert.equal((await a.request(say)).status,503)
 delayed=false
 pending.resolve(Buffer.alloc(1000))
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal((await a.request(say)).status,200)
 const recognition=Promise.withResolvers()
 const b=fixture({listen:()=>recognition.promise},{jobMs:25})
 await b.request()
 assert.equal((await b.request(wave())).status,503)
 const held=await b.request()
 assert.equal((await held.json()).online,false)
 assert.equal(held.headers.get('retry-after'),'10')
 recognition.resolve('Ready')
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal((await (await b.request()).json()).online,true)
})

test('recognizer loading is shared with the first hold, leaves recordings playable and retries failures',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'kestrel-asr-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 writeFileSync(join(dir,'lines.json'),'{}')
 mkdirSync(join(dir,'clips'))
 const opener=wave()
 writeFileSync(join(dir,'clips',clipKey('ada',phrase)+'.pcm'),opener)
 const pending=Promise.withResolvers()
 let builds=0,turns=0
 const engine=speechEngine(dir,{OfflineRecognizer:{createAsync:async()=>{
  if(++builds===1)throw Error('Cold start failed')
  return pending.promise
 }}})
 await assert.rejects(engine.warm(),/Cold start failed/)
 const warm=engine.warm()
 const mic=engine.listen(samples(wave()))
 assert.deepEqual(await engine.prepared('ada',phrase),opener)
 assert.equal(builds,2)
 assert.equal(turns,0)
 pending.resolve({
  createStream:()=>({acceptWaveform:({sampleRate})=>assert.equal(sampleRate,16000)}),
  decodeAsync:async()=>{turns++;return {text:' Yes. '}}
 })
 await warm
 assert.equal(await mic,'Yes.')
 await engine.warm()
 assert.equal(builds,2)
 assert.equal(turns,1)
})

test('only an admitted probe schedules one recognizer warm-up, without blocking playback or disabling retries',async()=>{
 const jobs=[],pending=Promise.withResolvers()
 let warming=0,heard=0
 const a=fixture({warm:async()=>{warming++;await pending.promise},listen:async()=>{heard++;return 'Yes.'}},
  {defer:job=>jobs.push(job)})
 await a.request(undefined,{origin:'https://other.example'})
 await a.request(undefined,{'x-kestrel-radio':'unknown'})
 assert.equal(jobs.length,0)
 assert.equal((await a.request()).status,200)
 await a.request()
 assert.equal(jobs.length,1)
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(warming,1)
 assert.equal((await a.request(say)).status,200)
 const mic=a.request(wave())
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(heard,0)
 pending.reject(Error('Model not ready yet'))
 await jobs[0]
 assert.deepEqual(await (await mic).json(),{words:'Yes.'})
 assert.equal(heard,1)
 assert.equal((await (await a.request()).json()).online,true)
})

test('replayed actor recordings respect interrupts and missing recordings finish silently',async t=>{
 let requests=0
 t.mock.method(globalThis,'fetch',async(_url,init)=>{
  requests++
  assert.equal(typeof init.body,'string')
  const {actor}=JSON.parse(init.body)
  if(actor==='eve')return new Response(null,{status:204})
  return new Response(Buffer.alloc(512000,actor==='ada'?2:3),{headers:{'content-type':'application/octet-stream'}})
 })
 const line='The clock is running.'
 const cue=async(actor,words=line,cancel=false)=>{
  const events=[],end=Promise.withResolvers()
  const link=new HostedLink(msg=>{
   if(msg instanceof ArrayBuffer)events.push(new Uint8Array(msg)[0])
   else if(msg.type==='done')end.resolve()
  },()=>assert.fail('Unexpected rate limit'))
  link.send({type:'cue',audible:true,scene:{id:actor},words})
  if(cancel){
   link.close()
   await new Promise(resolve=>setImmediate(resolve))
  }else await end.promise
  link.close()
  return events
 }
 assert.deepEqual(await cue('ada'),[2])
 assert.deepEqual(await cue('ada',line,true),[])
 assert.deepEqual(await cue('ada'),[2])
 assert.equal(requests,1)
 assert.deepEqual(await cue('atlas'),[3])
 assert.deepEqual(await cue('eve'),[])
 assert.deepEqual(await cue('eve'),[])
 assert.equal(requests,4)
 for(let i=0;i<18;i++)await cue('ada','Line '+i+'.')
 await cue('ada')
 assert.equal(requests,23,'the old recording was evicted at the byte limit')
})
