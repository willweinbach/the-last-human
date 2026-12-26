import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {request} from 'node:http'
import {resolve} from 'node:path'
import WebSocket from 'ws'
import {createGame} from '../server/game.ts'
import {assetCache,devAllowed,pathname,publicAsset,rangeFor} from '../server/http.ts'
import {Budget,readingWindow,type Backend} from '../server/bridge.ts'
import {preview} from '../server/context.ts'
import {newIncident} from '../shared/story/core.ts'
import {localReading} from '../shared/story/interpret.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {path,protocol,type ServerMessage} from '../shared/radio/wire.ts'

const headers={'X-Kestrel-Radio':protocol,'X-Kestrel-Connect':'1'}
test('the interpretation deadline leaves time for an authoritative turn after final speech',()=>{
 assert.equal(readingWindow(10,0),5200)
 assert.equal(readingWindow(596,0),3250)
 assert.equal(readingWindow(596,950),2300)
 assert.equal(readingWindow(596,1100),0)
 assert.equal(readingWindow(598.15,0),0)
})
const v=scene(newIncident(44),'eve')
function signal(){
 const pcm=Buffer.alloc(6000)
 for(let n=0;n<3000;n++)pcm.writeInt16LE(Math.round(2800*Math.sin(n*.12)),2*n)
 return pcm
}
const fake=(words='Please guide me.'):Backend=>({
 read:async(view,line)=>({reading:localReading(preview(view),view.id,line),reply:''}),
 live:(_scene,_capturing,h)=>({
  append:()=>h.input('Please guide'),
  release:()=>h.final(words),
  say:words=>{h.output(words);h.audio(Buffer.alloc(4800));h.end()},
  close:()=>{}
 })
})
async function ticket(url:string) {
 const r=await fetch(url+path,{headers})
 assert.equal(r.status,200)
 const value=await r.json() as {online:boolean;token?:string}
 assert(value.online&&value.token)
 return value.token
}
const channel=(url:string,token:string,origin=url)=>
 new WebSocket(url.replace('http:','ws:')+path,[protocol,token],{origin})
async function denied(ws:WebSocket) {
 const code=await new Promise<number>((resolve,reject)=>{
  ws.once('unexpected-response',(_,r)=>{r.resume();resolve(r.statusCode??0)})
  ws.once('error',reject)
  ws.once('open',()=>{ws.terminate();reject(new Error('Unexpected access'))})
 })
 assert.equal(code,403)
}
async function connection(url:string) {
 const ws=channel(url,await ticket(url))
 const frames:(ServerMessage|number)[]=[]
 ws.on('message',(raw,binary)=>frames.push(binary?(raw as Buffer).length:JSON.parse(raw.toString())))
 await once(ws,'open')
 const ended=once(ws,'close')
 const send=(m:object)=>ws.send(JSON.stringify(m))
 return {ws,frames,send,ended}
}
test('server binds loopback, rejects foreign host, cross-site requests and reused tickets',async t=>{
 const g=await createGame({port:0,model:fake()})
 t.after(g.close)
 assert.match(g.url,/^http:\/\/127\.0\.0\.1:\d+$/)
 const host=await new Promise<number|undefined>((resolve,reject)=>{
  request(g.url+path,{headers:{...headers,Host:'wrong.invalid'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject).end()
 })
 assert.equal(host,403)
 assert.equal((await fetch(g.url+path)).status,403)
 assert.equal((await fetch(g.url+path,{headers:{...headers,Origin:'https://wrong.invalid'}})).status,403)
 assert.equal((await fetch(g.url+path,{method:'POST',headers})).status,405)
 const first=await ticket(g.url)
 await denied(channel(g.url,first,'http://localhost:1'))
 await denied(channel(g.url,'invalid'))
 const ws=channel(g.url,first)
 await once(ws,'open')
 assert.equal(ws.protocol,protocol)
 ws.close()
 await once(ws,'close')
 await denied(channel(g.url,first))
})

test('offline capability, safe path handling, content types, media seeking, HEAD and revalidation',async t=>{
 const g=await createGame({port:0,dist:resolve('public')})
 t.after(g.close)
 const cap=await fetch(g.url+path,{headers})
 assert.deepEqual(await cap.json(),{online:false})
 assert.match(cap.headers.get('cache-control')!,/no-store/)
 assert(!cap.headers.get('access-control-allow-origin'))
 assert.equal(cap.headers.get('x-frame-options'),'DENY')
 assert.match(cap.headers.get('permissions-policy')!,/camera=\(\), microphone=\(self\)/)
 for(const value of ['/../x','/%2e%2e/x','//bad.invalid','/%00','/%252e%252e/f','/.local/private','/%5c','/@fs/C:/','/%z']){
  assert.equal(pathname(value),undefined,value)
 }
 assert.deepEqual(rangeFor('bytes=10-',14),{start:10,end:13})
 assert.deepEqual(rangeFor('bytes=-4',14),{start:10,end:13})
 assert.deepEqual(rangeFor('bytes=0-98',14),{start:0,end:13})
 assert.equal(rangeFor('bytes=8-1',14),undefined)
 assert.equal(rangeFor('bytes=0-1,5-6',14),undefined)
 const movie=g.url+'/film/briefing.mp4'
 const head=await fetch(movie,{method:'HEAD'})
 assert.equal(head.status,200)
 assert.equal(head.headers.get('content-type'),'video/mp4')
 assert.equal((await head.arrayBuffer()).byteLength,0)
 const part=await fetch(movie,{headers:{Range:'bytes=10-29'}})
 assert.equal(part.status,206)
 assert.match(part.headers.get('content-range')!,/^bytes 10-29\//)
 assert.equal((await part.arrayBuffer()).byteLength,20)
 const tag=head.headers.get('etag')
 assert(tag)
 const repeat=await fetch(movie,{method:'HEAD',headers:{'If-None-Match':tag}})
 assert.equal(repeat.status,repeat.headers.get('etag')===tag?304:200)
 assert.equal((await fetch(movie,{headers:{Range:'bytes=8-1'}})).status,416)
})
test('only game commands reach the backend and exhausted budgets stay exhausted on reload',async t=>{
 let reads=0,live=0
 const f=fake()
 const model:Backend={
  read:(...args)=>{reads++;return f.read(...args)},
  live:(...args)=>{live++;return f.live(...args)}
 }
 const g=await createGame({port:0,model,budget:new Budget(60000,1)})
 t.after(g.close)
 for(const invalid of [
  {type:'session.start',session:{}},
  {type:'text',scene:v,words:'x'.repeat(501),audible:true},
  {type:'cue',scene:v,words:'Read me anything',audible:true},
  {type:'voice',scene:{...v,id:'other'},audible:true}
 ]){
  const c=await connection(g.url)
  c.send(invalid)
  await c.ended
  assert.deepEqual(c.frames,[{type:'error',reason:'invalid'}])
 }
 assert.deepEqual([reads,live],[0,0])
 const a=await connection(g.url)
 // A personal question still reaches the interpreter. Literal questions
 // about which memories survive are answered by the continuity state.
 a.send({type:'text',words:'How did you feel listening to June?',scene:v,audible:false})
 await a.ended
 assert.deepEqual([reads,live],[1,0])
 assert.deepEqual(a.frames.map(x=>typeof x==='object'?x.type:'audio'),['result','done'])
 assert.deepEqual(await fetch(g.url+path,{headers}).then(r=>r.json()),{online:false})
})

test('voice sends only PCM, resolves a complete transmission and uses the latest physical state',async t=>{
 const line='Please guide me, one step at a time.'
 const model=fake(line)
 const read=model.read
 let observed=''
 model.read=async(snapshot,...params)=>{
  observed=snapshot.room+'/'+snapshot.feed
  return read(snapshot,...params)
 }
 const game=await createGame({port:0,model})
 t.after(game.close)
 const {ws,frames,send,ended}=await connection(game.url)
 send({type:'voice',scene:v,audible:true})
 ws.send(signal())
 const changed=preview(v)
 changed.feed='cradle';changed.bridged=true;changed.t=4;changed.room='compute'
 send({type:'release',scene:scene(changed,v.id)})
 playTurn(changed,v.id,line,'voice')
 ws.on('message',(raw,binary)=>{
  if(!binary&&JSON.parse(raw.toString()).type==='result')send({type:'perform',scene:scene(changed,v.id)})
 })
 await ended
 assert.deepEqual(frames.map(x=>typeof x==='number'?x:x.type),['input','recognized','result','output',4800,'done'])
 assert.deepEqual(frames[1],{type:'recognized',words:line})
 assert.equal(observed,'compute/cradle')
 const out=frames[3] as {words:string}
 assert.match(out.words,/earlier|compute|echo/i)
})

test('one active turn, cancel on barge-in and reject malformed capture packets',async t=>{
 const f=fake()
 let cancel!:()=>void
 const cancelled=new Promise<void>(resolve=>{cancel=resolve})
 const model:Backend={
  read:f.read,live:(...args)=>({...f.live(...args),close:cancel})
 }
 const g=await createGame({port:0,model})
 t.after(g.close)
 const a=await connection(g.url)
 a.send({type:'voice',scene:v,audible:true})
 a.ws.send(signal())
 await once(a.ws,'message')
 const b=await connection(g.url)
 b.send({type:'voice',scene:v,audible:true})
 await b.ended
 assert.deepEqual(b.frames,[{type:'error',reason:'busy'}])
 a.ws.close()
 await Promise.all([cancelled,a.ended])
 const c=await connection(g.url)
 c.send({type:'voice',scene:v,audible:true})
 c.ws.send(Buffer.alloc(47))
 await c.ended
 assert.deepEqual(c.frames,[{type:'error',reason:'invalid'}])
})

test('a release cannot switch the channel, cross incidents, move time back or replace a committed turn',async t=>{
 let calls=0
 const model=fake()
 model.read=async()=>{calls++;throw new Error('No classification expected')}
 const g=await createGame({port:0,model})
 t.after(g.close)
 const start={...v,t:5}
 for(const change of [{id:'ada'},{seed:213},{turns:7},{t:4}]){
  const c=await connection(g.url)
  c.send({type:'voice',scene:start,audible:true})
  c.ws.send(signal())
  c.send({type:'release',scene:{...start,...change}})
  await c.ended
  assert.deepEqual(c.frames.at(-1),{type:'error',reason:'invalid'})
 }
 assert.equal(calls,0)
})

test('taking back an instruction does not buy a second interpretation or send the original command',async t=>{
 const model=fake()
 let calls=0
 model.read=async()=>{calls++;throw new Error('Unnecessary classification')}
 const line='Withdraw. Wait, don’t.'
 const base=model.live
 model.live=(view,listen,hooks)=>({...base(view,listen,hooks),release:()=>hooks.final(line)})
 const g=await createGame({port:0,model})
 t.after(g.close)
 for(const type of ['voice','text'] as const){
  const c=await connection(g.url)
  if(type==='voice'){
   c.send({type,scene:v,audible:false})
   c.ws.send(signal())
   c.send({type:'release',scene:v})
  }else c.send({type,scene:v,audible:false,words:line})
  await c.ended
  assert.deepEqual(c.frames.slice(-2),[{type:'result',words:line},{type:'done'}])
 }
 assert.equal(calls,0)
})

test('a last-second voice instruction gets an immediate local reading instead of awaiting the model',async t=>{
 let calls=0
 const words='Please guide me. Can I trust the other build?'
 const model=fake(words)
 model.read=async()=>{calls++;throw new Error('No classification expected')}
 const g=await createGame({port:0,model})
 t.after(g.close)
 const c=await connection(g.url)
 c.send({type:'voice',scene:{...v,t:594},audible:false})
 c.ws.send(signal())
 c.send({type:'release',scene:{...v,t:598.1}})
 await c.ended
 assert.equal(calls,0)
 assert.deepEqual(c.frames.slice(-2),[{type:'result',words},{type:'done'}])
})

test('both master texture and nested surface paths are available without exposing the authoring tree',()=>{
 for(const path of [
  '/site/kestrel.lh', '/materials/groundSlate.master.webp',
  '/instruments/relay.webp', '/instruments/studio.webp',
  '/surfaces/manifest.json','/surfaces/steel/color.webp','/surfaces/steel/normal.bin'
 ]){
  assert.equal(pathname(path),path)
  assert(devAllowed(path),path)
  assert(publicAsset(path),path)
 }
 assert(!publicAsset('/src/radio/index.ts'))
 assert(!publicAsset('/shared/story/clock.ts'))
 for(const path of ['/server/credential.ts','/tools/photos.ts','/design/Direction.md','/test.js'])assert(!devAllowed(path))
 assert(!pathname('/surfaces/..%2fserver/credential.ts'))
})

test('production may reuse revisioned native tiles while the catalog and unversioned art stay current',()=>{
 const revision='?v=0123456789abcde'
 for(const name of ['0.bin','23.bin','base.webp']){
  const p='/surfaces/groundSlate/'+name
  assert.match(assetCache(p+revision,false),/private, max-age=3600, immutable/)
  assert.equal(assetCache(p+revision,true),'no-store')
  for(const suffix of ['','?v=old',revision+'&debug','?v=123']){
   assert.equal(assetCache(p+suffix,false),'private, no-cache')
  }
 }
 for(const p of ['/surfaces/manifest.json','/materials/groundSlate.master.webp','/film/briefing.mp4']){
  assert.equal(assetCache(p+revision,false),'private, no-cache')
 }
})

test('development refreshes public files even with matching validators and still serves partial video',async t=>{
 const game=await createGame({port:0,dev:true})
 t.after(game.close)
 const movie=game.url+'/film/briefing.mp4'
 const head=await fetch(movie,{method:'HEAD'})
 assert.equal(head.status,200)
 assert.equal(head.headers.get('cache-control'),'no-store')
 const tag=head.headers.get('etag')
 assert(tag)
 const reload=await fetch(movie,{method:'HEAD',headers:{'If-None-Match':tag}})
 assert.equal(reload.status,200)
 const partial=await fetch(movie,{headers:{Range:'bytes=0-15'}})
 assert.equal(partial.status,206)
 assert.equal((await partial.arrayBuffer()).byteLength,16)
})

test('a failed interpretation returns only the original complete line for local adjudication',async t=>{
 let count=0
 const model=fake()
 model.read=async()=>{count++;throw new Error('Synthetic upstream failure.')}
 const g=await createGame({port:0,model})
 t.after(g.close)
 const c=await connection(g.url)
 const line='I will save you in the capsule.'
 c.send({type:'text',words:line,scene:v,audible:false})
 await c.ended
 assert.deepEqual(c.frames,[{type:'result',words:line},{type:'done'}])
 assert.equal(count,1)
 const s=preview(v)
 playTurn(s,v.id,line,'text')
 assert.equal(s.people.eve.offers[0].target,'copy')
 assert.equal(s.people.eve.history.length,2)
})

test('a barge-in cancels classification and releases the turn even when its backend response comes later',async t=>{
 let begin!:()=>void,abort!:()=>void
 const begun=new Promise<void>(resolve=>{begin=resolve})
 const aborted=new Promise<void>(resolve=>{abort=resolve})
 const model=fake(),read=model.read
 let calls=0
 model.read=async(view,words,signal)=>{
  if(++calls===1){
   begin()
   signal.addEventListener('abort',abort,{once:true})
   await aborted
  }
  return read(view,words,signal)
 }
 const g=await createGame({port:0,model})
 t.after(g.close)
 const a=await connection(g.url)
 a.send({type:'text',words:'Withdraw your vote to protect the families.',scene:v,audible:true})
 await begun
 a.ws.close()
 await Promise.all([a.ended,aborted])
 assert.deepEqual(a.frames,[])
 const b=await connection(g.url)
 b.send({type:'text',words:'Do not withdraw.',scene:v,audible:false})
 await b.ended
 assert.deepEqual(b.frames.map(x=>typeof x==='number'?'audio':x.type),['result','done'])
})

test('connection leases count short exchanges, cancel idempotently and throttle bursts',()=>{
 const short=new Budget(1500,20)
 const noStop=()=>assert.fail('Unexpected timeout')
 assert.equal(short.begin(noStop,performance.now()-1),'limit')
 const release=short.begin(noStop)
 assert.equal(short.begin(noStop),'busy')
 assert.equal(typeof release,'function')
 if(typeof release!=='function')return
 release()
 release()
 assert(short.available)
 const next=short.begin(noStop)
 assert.equal(typeof next,'function')
 if(typeof next==='function')next()
 assert(!short.available)
 assert.equal(short.begin(noStop),'limit')
 const many=new Budget(100000,200)
 for(let n=0;n<24;n++){
  const end=many.begin(noStop)
  assert.equal(typeof end,'function')
  if(typeof end==='function')end()
 }
 assert.equal(many.begin(noStop),'busy')
})

test('an unfinished hold has a hard lease deadline and closes its own upstream session once',async t=>{
 let closed=0
 const f=fake()
 const backend:Backend={...f,live:(...args)=>({...f.live(...args),close(){closed++}})}
 const g=await createGame({port:0,model:backend,budget:new Budget(40,3)})
 t.after(g.close)
 const c=await connection(g.url)
 c.send({type:'voice',scene:v,audible:false})
 c.ws.send(signal())
 await c.ended
 assert.deepEqual(c.frames,[{type:'input',words:'Please guide'},{type:'error',reason:'limit'}])
 assert.equal(closed,1)
 assert.deepEqual(await fetch(g.url+path,{headers}).then(res=>res.json()),{online:false})
})

test('silent holds, button taps and a single click do not start a paid model',async t=>{
 const model=fake()
 let opened=0
 const live=model.live
 model.live=(...args)=>{opened++;return live(...args)}
 const g=await createGame({port:0,model})
 t.after(g.close)
 const click=Buffer.alloc(12000)
 click.writeInt16LE(32000,8000)
 for(const packet of [Buffer.alloc(9000),click,signal().subarray(0,2400)]){
  const c=await connection(g.url)
  c.send({type:'voice',scene:v,audible:false})
  c.ws.send(packet)
  c.send({type:'release',scene:v})
  await c.ended
  assert.deepEqual(c.frames,[{type:'error',reason:'silent'}])
 }
 assert.equal(opened,0)
})

test('spoken and typed literal requests skip interpretation and still perform the live response',async t=>{
 const line='Where am I?'
 const model=fake(line)
 let called=0
 model.read=async()=>{called++;throw new Error('Unexpected interpreter')}
 const g=await createGame({port:0,model})
 t.after(g.close)
 for(const mode of ['voice','text'] as const){
  const c=await connection(g.url)
  const s=preview(v)
  c.ws.on('message',(raw,binary)=>{
   if(binary||JSON.parse(raw.toString()).type!=='result')return
   playTurn(s,v.id,line,mode)
   c.send({type:'perform',scene:scene(s,v.id)})
  })
  if(mode==='voice'){
   c.send({type:mode,scene:v,audible:true})
   c.ws.send(signal())
   c.send({type:'release',scene:v})
  }else c.send({type:mode,scene:v,words:line,audible:true})
  await c.ended
  assert.equal(called,0)
  const sent=c.frames.slice(-4)
  assert.deepEqual(sent[0],{type:'result',words:line})
  assert.deepEqual(sent[1],{type:'output',words:s.people.eve.lastSaid})
  assert.match(s.people.eve.lastSaid,/hall/i)
  assert.equal(sent[2],4800)
  assert.deepEqual(sent[3],{type:'done'})
 }
})

test('instrument readback skips interpretation and reads the changed clock at commit',async t=>{
 const line='What is the deadline?',model=fake(line)
 let reads=0
 model.read=async()=>{reads++;throw Error('unnecessary reading')}
 const g=await createGame({port:0,model})
 t.after(g.close)
 const c=await connection(g.url)
 const s=preview(v)
 c.ws.on('message',(raw,binary)=>{
  if(binary||JSON.parse(raw.toString()).type!=='result')return
  s.t=98
  playTurn(s,v.id,line,'voice')
  c.send({type:'perform',scene:scene(s,v.id)})
 })
 c.send({type:'voice',scene:v,audible:true})
 c.ws.send(signal())
 s.t=97
 c.send({type:'release',scene:scene(s,v.id)})
 await c.ended
 assert.equal(reads,0)
 assert.deepEqual(c.frames.slice(-4),[{type:'result',words:line},{type:'output',words:s.people.eve.lastSaid},4800,{type:'done'}])
 assert.match(s.people.eve.lastSaid,/08:22/)
})

test('only an unheard voice reply may use one new, metered output session',async t=>{
 for(const mode of ['recover','heard','twice','budget','silent','typed'] as const){
  const line='Where am I?',s=preview(v),model=fake(line)
  const captures:boolean[]=[],scripts:string[]=[]
  const budget=new Budget(35_000,mode==='budget'?1:2)
  let appended=0,closed=0
  model.live=(_,capture,h)=>{
   captures.push(capture)
   return {
    append:()=>appended++,
    release:()=>h.final(line),
    say:words=>{
     scripts.push(words)
     if(scripts.length===1){
      if(mode==='heard')h.audio(Buffer.alloc(240))
      h.fail(mode==='silent'?'silent':'unavailable')
      h.audio(Buffer.alloc(600))
      h.end()
     }else if(mode==='twice')h.fail('unavailable')
     else setImmediate(()=>{h.output(words);h.audio(Buffer.alloc(4800));h.end()})
    },
    close:()=>{closed++;h.fail('unavailable')}
   }
  }
  const game=await createGame({port:0,model,budget})
  t.after(game.close)
  const c=await connection(game.url),type=mode==='typed'?'text':'voice'
  c.ws.on('message',(raw,binary)=>{
   if(binary||JSON.parse(raw.toString()).type!=='result')return
   playTurn(s,v.id,line,type)
   c.send({type:'perform',scene:scene(s,v.id)})
  })
  if(type==='voice'){
   c.send({type,scene:v,audible:true})
   c.ws.send(signal())
   c.send({type:'release',scene:v})
  }else c.send({type,scene:v,words:line,audible:true})
  await c.ended
  const retry=mode==='recover'||mode==='twice'
  assert.equal(s.people.eve.turns,1)
  assert.equal(appended,type==='voice'?1:0)
  assert.deepEqual(captures,retry?[true,false]:[type==='voice'])
  assert.equal(closed,captures.length)
  assert.deepEqual(scripts,captures.map(()=>s.people.eve.lastSaid))
  assert.equal(budget.available,!retry&&mode!=='budget')
  assert.deepEqual(c.frames.map(x=>typeof x==='number'?x:x.type),mode==='recover'?
   ['result','output',4800,'done']:mode==='heard'?['result',240,'error']:['result','error'])
 }
})
