import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import Socket from 'ws'
import {liveServer} from '../hosting/socket.mjs'
import {service} from '../hosting/service.mjs'
import {people,agents} from '../shared/site.ts'
import {newIncident,radioBeat} from '../shared/story/core.ts'
import {scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {phrases} from '../shared/radio/phrases.ts'
import {protocol} from '../shared/radio/wire.ts'
import {HostedLink} from '../src/radio/hosted.ts'
import {capability} from '../src/radio/network.ts'

const origin='https://game.example',ip='192.0.2.111'
const sound=ms=>Int16Array.from({length:24*ms},(_,i)=>Math.round(4700*Math.sin(i*.09))).buffer
const spoken='I remember the call.'
async function setup(t,early=false){
 const secret=randomBytes(48).toString('hex')
 let now=Date.now(),cookie='',calls=0
 const starts=[],requests=[],closed=[],lines=new Set([spoken])
 const clock=()=>now
 const engine={ready:true,listen:async()=>{calls++;return 'Yes.'},sentence:()=>spoken,prepared:()=>Buffer.from(sound(300))}
 const serviceRequest=service({origin,secret,live:true,engine,clock})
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
    confirm(){h.output(spoken);h.audio(Buffer.from(sound(250)));h.end()},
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
 const srv=liveServer({origin,secret,model,clock,lines})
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
 t.mock.property(globalThis,'WebSocket',class extends Socket{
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
 return {grant,open,starts,requests,closed,lines,serviceRequest,advance:ms=>now+=ms,freeCalls:()=>calls}
}

test('website tickets require a live same-origin session, a bounded hold and one actor',async t=>{
 const a=await setup(t)
 const turn={actor:'ada',kind:'voice',bytes:48000}
 assert.equal((await a.grant(turn)).status,401)
 const info=await capability(false)
 assert(info.live&&info.hosted&&!info.token)
 for(const edit of [{bytes:0},{bytes:4801},{bytes:1152002},{actor:'arbitrary'},{kind:'cue'},{model:'override'}])
  assert.equal((await a.grant({...turn,...edit})).status,400)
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
  },()=>assert.fail('No device speech'),()=>assert.fail('Unexpected limit'),true)
  const count=a.requests.length
  link.send({type:'voice',audible:true,scene:scene(s,actor),duplex:true})
  link.send(sound(4100))
  assert.equal(a.requests.length,count)
  link.send({type:'release',scene:scene(s,actor)})
  await done.promise
  assert.equal(a.requests.length,count+1)
  assert.deepEqual(JSON.parse(a.requests.at(-1).body),{kind:'voice',actor,bytes:4100*48})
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
 },()=>assert.fail(),()=>assert.fail(),true)
 link.send({type:'text',audible:true,scene:scene(s,'atlas'),duplex:true,words:'Who are you?'})
 await done.promise
 assert.deepEqual(a.starts.at(-1),{id:'atlas',line:'Who are you?'})
 assert.equal(a.starts.length,2)
 link.close()
})

test('a dropped hold opens no Live session and repeated grants are throttled',async t=>{
 const a=await setup(t)
 await capability(false)
 const link=new HostedLink(()=>assert.fail(),()=>assert.fail(),()=>assert.fail(),true)
 link.send({type:'voice',scene:scene(newIncident(1),'eve'),audible:true,duplex:true})
 link.send(sound(1000))
 link.close()
 assert.equal(a.requests.length,1)
 const grant=()=>a.grant({actor:'eve',kind:'text',bytes:0})
 for(let i=0;i<20;i++)assert.equal((await grant()).status,200)
 assert.equal((await grant()).status,429)
 assert.deepEqual(a.starts,[])
})

test('replays and long shifts keep using Live past the old duration and turn limits',async t=>{
 const a=await setup(t)
 await capability(false)
 const turn={actor:'ada',kind:'voice',bytes:24*48000}
 for(let i=0;i<200;i++){
  a.advance(4000)
  assert.equal((await a.grant(turn)).status,200)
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
 },()=>assert.fail(),()=>assert.fail(),true)
 const s=newIncident(42)
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(sound(750))
 link.send({type:'release',scene:scene(s,'ada')})
 await done.promise
 assert.equal(a.starts.length,1)
 assert.equal(a.freeCalls(),0)
 link.close()
})

test('64 players sharing a network can all speak at once with independent sessions',{timeout:8000},async t=>{
 const a=await setup(t)
 const headers={origin,'x-vercel-forwarded-for':ip,'sec-fetch-site':'same-origin','x-kestrel-radio':protocol}
 const url=origin+'/api/radio'
 const players=await Promise.all(Array.from({length:64},async(_,i)=>{
  const actor=agents[i%agents.length],s=newIncident(i+1)
  const init=await a.serviceRequest(new Request(url,{headers}))
  const cookie=init.headers.get('set-cookie').split(';')[0]
  const grant=await a.serviceRequest(new Request(url,{method:'POST',headers:{...headers,cookie,
   'x-kestrel-live':'1','content-type':'application/json'},body:JSON.stringify({actor,kind:'voice',bytes:48000})}))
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
  ws.send(sound(1000))
  await once(ws,'close')
  assert(response&&bytes>0)
 }))
 assert.equal(a.starts.length,64)
 assert.equal(a.closed.length,64)
})

for(const early of [false,true])test('hosted decisions use a clean Live reading without replaying the operator, early audio '+early,{timeout:3000},async t=>{
 const a=await setup(t,early)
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
 },()=>assert.fail('Unexpected fallback'),()=>assert.fail(),true)
 link.send({type:'voice',scene:scene(s,'ada'),audible:true,duplex:true})
 link.send(sound(560))
 link.send({type:'release',scene:scene(s,'ada')})
 await done.promise
 link.close()
 assert.deepEqual(a.starts,[{id:'ada',input:560*48},{id:'ada',capturing:false}])
 assert.equal(a.requests.filter(r=>r.body).length,1)
 assert.equal(a.freeCalls(),0)
 assert.equal(events.filter(e=>e.type==='result').length,1)
 assert.deepEqual(events.filter(e=>e.type==='output').map(e=>e.words),[expected])
 assert.deepEqual(events.filter(e=>e instanceof ArrayBuffer).map(e=>e.byteLength),[220*48])
 assert.equal(s.people.ada.turns,1)
})
