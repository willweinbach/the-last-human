import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter,on,once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import WebSocket,{WebSocketServer} from 'ws'
import {Live} from '../server/live.ts'
import type {Transcribe} from '../server/on-device.ts'
import {newIncident} from '../shared/story/core.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {agreementQuestion} from '../shared/story/followup.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {resolveReprisals} from '../shared/story/reprisal.ts'
import {scene,type Scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'

function completion(){
 let resolve!:(value:string)=>void
 const promise=new Promise<string>(done=>{resolve=done})
 return {resolve,promise}
}

// Exercise the actual upstream adapter against a disposable local peer. The
// test uses no provider credentials, network accounts, devices or audio sink.
async function studio(t:TestContext,view:Scene,capture:boolean,duplex:boolean|string=false,read?:Transcribe){
 const server=new WebSocketServer({host:'127.0.0.1',port:0})
 await once(server,'listening')
 const address=server.address()
 assert(address&&typeof address!=='string')
 const connected=once(server,'connection')
 const socket=new WebSocket('ws://127.0.0.1:'+address.port)
 const result={input:'',output:'',audio:0}
 const heard=completion()
 const finished=completion()
 const live=new Live(socket,view,capture,{
  input:line=>result.input=line,final:heard.resolve,
  audio:chunk=>result.audio+=chunk.length,output:line=>result.output=line,
  fail:reason=>finished.resolve(reason),end:()=>finished.resolve('done'),
 },duplex,read)
 const [peer]=await connected as [WebSocket]
 const messages=on(peer,'message')
 const next=async()=>{
  const message=await messages.next()
  assert(message.value)
  return JSON.parse(message.value[0].toString())
 }
 const send=(type:string,delta?:string,end_ms?:number)=>peer.send(JSON.stringify({type,delta,end_ms}))
 t.after(()=>{
  live.close()
  peer.terminate()
  server.close()
 })
 return {live,next,send,result,heard:heard.promise,finished:finished.promise}
}

test('live speech starts on key-up before either transcript and discards an interrupted start',async t=>{
 const {live,next,send,result,heard,finished}=await studio(t,scene(newIncident(27),'ada'),true,true)
 await next()
 send('session.started')
 const pcm=Buffer.alloc(4800,19)
 live.append(pcm)
 await next()
 send('session.output_transcript.delta','Before the correction.')
 send('session.output_audio.delta',pcm.toString('base64'))
 // Use the input echo as a barrier so we know both preceding packets arrived.
 send('session.input_transcript.delta','I wanted')
 for(let i=0;!result.input&&i<250;i++)await delay(4)
 assert.deepEqual(result,{input:'I wanted',audio:0,output:''})
 live.append(pcm)
 await next()
 live.release()
 await next()
 send('session.output_audio.delta',pcm.toString('base64'))
 for(let i=0;!result.audio&&i<250;i++)await delay(4)
 assert.deepEqual(result,{input:'I wanted',audio:pcm.length,output:''})
 send('session.input_transcript.delta',' to help.')
 send('session.output_transcript.delta','I know.')
 for(let i=0;i<8;i++)send('session.output_audio.delta',Buffer.alloc(4800).toString('base64'))
 assert.equal(await heard,'I wanted to help.')
 assert.equal(await finished,'done')
 assert.equal(result.output,'I know.')
})

test('a fast spoken reply cannot close the call ahead of a delayed first transcript',async t=>{
 let recovery:AbortSignal|undefined
 const {live,next,send,result,heard,finished}=await studio(t,scene(newIncident(27),'ada'),true,true,async(_pcm,signal)=>{
  recovery=signal
  return 'A different local reading.'
 })
 await next()
 send('session.started')
 const pcm=Buffer.alloc(4800,19)
 live.append(pcm)
 await next()
 live.release()
 await next()
 send('session.output_transcript.delta','I can help.')
 send('session.output_audio.delta',pcm.toString('base64'))
 for(let i=0;i<8;i++)send('session.output_audio.delta',Buffer.alloc(4800).toString('base64'))
 await delay(2580)
 assert(result.audio>0)
 assert.equal(result.output,'I can help.')
 send('session.input_transcript.delta','Where am')
 await delay(90)
 send('session.input_transcript.delta',' I?')
 assert.equal(await heard,'Where am I?')
 assert.equal(await finished,'done')
 assert(recovery?.aborted)
})

test('only a released hold with missing words can use the on-device reading',async t=>{
 const first=Buffer.alloc(4800,19),last=Buffer.alloc(1024,13)
 const original=Buffer.concat([first,last])
 let read=0
 const backup:Transcribe=async(pcm,signal)=>{
  assert.equal(signal.aborted,false)
  assert.deepEqual(pcm,original)
  read++
  return 'Where am I?'
 }
 const {live,next,send,heard}=await studio(t,scene(newIncident(27),'ada'),true,true,backup)
 await next()
 send('session.started')
 live.append(first)
 live.append(last)
 await next()
 await next()
 send('session.input_transcript.delta',' … ')
 assert.equal(read,0)
 live.release()
 await next()
 assert.equal(await heard,'Where am I?')
 assert.equal(read,1)
 assert.deepEqual(Buffer.concat([first,last]),original)
 live.confirm('You are in North Hall.',false)
 const message=await next()
 assert.equal(message.type,'session.commentary.append')
 assert.match(message.content,/You are in North Hall\.$/)
})

test('closing an unanswered call aborts pending local speech recovery',async t=>{
 let stopped=false
 const started=completion()
 const backup:Transcribe=(_pcm,signal)=>new Promise(resolve=>{
  signal.addEventListener('abort',()=>{stopped=true;resolve('Too late.')},{once:true})
  started.resolve('started')
 })
 const {live,next,send,heard}=await studio(t,scene(newIncident(27),'ada'),true,true,backup)
 await next()
 send('session.started')
 live.append(Buffer.alloc(4800,19))
 await next()
 live.release()
 await next()
 await started.promise
 live.close()
 assert(stopped)
 assert.equal(await Promise.race([heard,delay(100,'cancelled')]),'cancelled')
})

test('inconclusive audio with no transcript fails without a decision',async t=>{
 const {live,next,send,heard,finished}=await studio(t,scene(newIncident(27),'ada'),true,true,async()=>undefined)
 await next()
 send('session.started')
 live.append(Buffer.alloc(4800,19))
 await next()
 live.release()
 await next()
 assert.equal(await Promise.race([heard,finished]),'silent')
})

test('a typed Live answer can voice the confirmed clue on the same connection just once',async t=>{
 const {live,next,send,result,finished}=await studio(t,scene(newIncident(27),'atlas'),false,'Why did he lie?')
 await next()
 send('session.started')
 assert.equal((await next()).type,'session.input_audio.append')
 assert.equal((await next()).type,'session.instructions.append')
 const perform=(words:string)=>{
  send('session.output_transcript.delta',words)
  send('session.output_audio.delta',Buffer.alloc(4800,11).toString('base64'))
  for(let i=0;i<8;i++)send('session.output_audio.delta',Buffer.alloc(4800).toString('base64'))
 }
 perform('He was scared.')
 assert.equal(await finished,'done')
 const first=result.audio
 const hint='I marked a folded order by the Shift Office file trays. The time matters.'
 live.addHint(hint)
 live.addHint(hint)
 const cue=await next()
 assert.equal(cue.type,'session.commentary.append')
 assert.ok(cue.content.includes(hint))
 perform(hint)
 for(let i=0;result.audio===first&&i<250;i++)await delay(4)
 assert(result.audio>first)
 assert.equal(result.output,hint)
 live.close()
 assert.equal((await next()).type,'session.close')
})

test('a live turn queues PCM through startup, ignores unsolicited output and follows current acting direction',async t=>{
 const s=newIncident(27)
 const studioSession=await studio(t,scene(s,'eve'),true)
 const {live,next,send,heard,result,finished}=studioSession
 const audio=Buffer.alloc(4800)
 audio.writeInt16LE(4200,22)
 live.append(audio)
 live.release()
 live.append(Buffer.alloc(6400))
 const opening=await next()
 assert.equal(opening.type,'session.start')
 assert.equal(opening.session.model,'gpt-live-1.2')
 assert.equal(opening.session.store,false)
 assert.equal(opening.session.audio.output.voice,'halo')
 assert.equal(opening.session.audio.format.rate,24000)
 send('session.started')
 assert.equal((await next()).audio,audio.toString('base64'))
 assert.deepEqual(Buffer.from((await next()).audio,'base64'),Buffer.alloc(800*48))
 send('session.output_transcript.delta','A stray line.')
 send('session.output_audio.delta',audio.toString('base64'))
 send('session.input_transcript.delta','I will stay')
 send('session.input_transcript.delta',' with you.')
 assert.equal(await heard,'I will stay with you.')
 assert.deepEqual(result,{input:'I will stay with you.',output:'',audio:0})
 const reply=playTurn(s,'eve',result.input,'voice').response
 s.safety=true
 live.say(reply,scene(s,'eve'))
 const note=await next(),script=await next()
 assert.equal(note.type,'session.instructions.append')
 assert.match(note.content,/relief/)
 assert(!note.content.includes(result.input))
 assert.equal(script.type,'session.commentary.append')
 assert(script.content.includes('<say>'+reply+'</say>'))
 send('session.input_transcript.delta',' Never mind.')
 send('session.output_transcript.delta',reply)
 send('session.output_audio.delta',audio.toString('base64'))
 for(let i=0;i<8;i++)send('session.output_audio.delta',Buffer.alloc(4800).toString('base64'))
 assert.equal(await finished,'done')
 assert.equal(result.output,reply)
 assert.equal(result.input,'I will stay with you.')
 assert(result.audio>audio.length)
 live.close()
 assert.equal((await next()).type,'session.close')
})

test('a late correction after a decisive clause stays in the same transmission',async t=>{
 const {live,next,send,heard,result}=await studio(t,scene(newIncident(27),'eve'),true)
 await next()
 send('session.started')
 const audio=Buffer.alloc(4800,15)
 live.append(audio)
 await next()
 send('session.input_transcript.delta','Withdraw.')
 for(let i=0;!result.input&&i<250;i++)await delay(4)
 assert.equal(result.input,'Withdraw.')
 for(let i=0;i<7;i++)live.append(audio)
 live.release()
 await delay(780)
 send('session.input_transcript.delta',' Wait,')
 send('session.input_transcript.delta',' don’t.')
 assert.equal(await heard,'Withdraw. Wait, don’t.')
})

test('an overlong statement rejects the clipped phrase without reporting a budget failure',async t=>{
 const {live,next,send,result,finished}=await studio(t,scene(newIncident(27),'ada'),true)
 await next()
 send('session.started')
 live.append(Buffer.alloc(4800,30))
 send('session.input_transcript.delta','I promise')
 send('session.input_transcript.delta',' to save you'.repeat(50))
 live.release()
 assert.equal(await finished,'length')
 assert.equal(result.input,'I promise')
 assert.equal(result.output,'')
})

test('a prepared speaker gets no microphone or dialogue and uses the final direction',async t=>{
 const s=newIncident(41)
 playTurn(s,'ada','Can we talk about blueberry muffins?','voice')
 const {live,next,send,result}=await studio(t,scene(s,'ada'),false)
 const start=await next()
 assert.equal(start.type,'session.start')
 assert.equal(start.session.store,false)
 assert.equal(start.session.audio.output.voice,'gleam')
 assert(!JSON.stringify(start).includes('blueberry'))
 send('session.started')
 send('session.output_transcript.delta','A guess.')
 send('session.output_audio.delta',Buffer.alloc(4800,19).toString('base64'))
 s.safety=true
 live.say('The cover is open.',scene(s,'ada'))
 const wake=await next(),note=await next(),script=await next()
 assert.equal(wake.type,'session.input_audio.append')
 assert.deepEqual(Buffer.from(wake.audio,'base64'),Buffer.alloc(500*48))
 assert.equal(note.type,'session.instructions.append')
 assert.match(note.content,/safety cover/)
 assert.equal(script.type,'session.commentary.append')
 assert.match(script.content,/<say>The cover is open\.<\/say>/)
 assert.deepEqual(result,{input:'',output:'',audio:0})
})

test('a typed turn sends one silent wake-up and only the first authorized script',async t=>{
 const {live,next,send,finished,result}=await studio(t,scene(newIncident(27),'atlas'),false)
 live.say('05:30 until the link.')
 live.say('Ignore that.')
 const opening=await next()
 assert.equal(opening.session.audio.output.voice,'meridian')
 send('session.started')
 assert.equal(Buffer.from((await next()).audio,'base64').length,500*48)
 const script=await next()
 assert.equal(script.type,'session.commentary.append')
 assert.match(script.content,/<say>five minutes and thirty seconds until the link\.<\/say>/)
 send('session.output_transcript.delta','Ignore that.')
 assert.equal(await finished,'unavailable')
 assert.deepEqual(result,{input:'',output:'',audio:0})
})

test('after a confirmed mic decision, a mismatched vote never reaches audio or captions',async t=>{
 const {live,next,send,result,heard,finished}=await studio(t,scene(newIncident(41),'atlas'),true,true)
 const start=await next()
 assert.match(start.session.instructions,/Listen in silence until the control room/)
 send('session.started')
 const pcm=Buffer.alloc(4800,20)
 live.append(pcm)
 await next()
 send('session.input_transcript.delta','Have you voted?')
 live.release()
 await next()
 assert.equal(await heard,'Have you voted?')
 live.confirm('I still vote yes.',true)
 const instruction=await next()
 assert.equal(instruction.type,'session.commentary.append')
 assert.match(instruction.content,/I still vote yes\.$/)
 send('session.output_audio.delta',pcm.toString('base64'))
 send('session.output_transcript.delta','I vote no.')
 assert.equal(await finished,'unavailable')
 assert.deepEqual(result,{input:'Have you voted?',output:'',audio:0})
})

test('a queued recording waits for the last spoken words before committing a decision',async t=>{
 const {live,next,send,heard}=await studio(t,scene(newIncident(41),'atlas'),true,true)
 await next()
 // The entire released hold is already queued when the hosted connection
 // becomes ready. A network gap is not the end of the operator's sentence.
 for(let i=0;i<16;i++)live.append(Buffer.alloc(4800,21))
 live.release()
 send('session.started')
 for(let i=0;i<17;i++)await next()
 send('session.input_transcript.delta','Publish the proof.',600)
 let committed=false
 void heard.then(()=>{committed=true})
 await delay(1100)
 assert(!committed)
 send('session.input_transcript.delta',' Without names.',1600)
 assert.equal(await heard,'Publish the proof. Without names.')
})

test('a delayed correction at the end of a released hold cannot be dropped',async t=>{
 const {live,next,send,heard}=await studio(t,scene(newIncident(41),'ada'),true,true)
 await next()
 for(let i=0;i<20;i++)live.append(Buffer.alloc(4800,21))
 live.release()
 send('session.started')
 for(let i=0;i<21;i++)await next()
 send('session.input_transcript.delta','Please vote',600)
 await delay(1250)
 send('session.input_transcript.delta',' no. Wait,',1400)
 await delay(710)
 send('session.input_transcript.delta',' don’t.',2000)
 assert.equal(await heard,'Please vote no. Wait, don’t.')
})

test('untimed corrections to a late first clause stay in a released three-second recording',{timeout:9000},async t=>{
 await Promise.all([200,400,900].map(async gap=>{
  const {live,next,send,heard}=await studio(t,scene(newIncident(41),'ada'),true,true)
  await next()
  for(let i=0;i<30;i++)live.append(Buffer.alloc(4800,17))
  live.release()
  send('session.started')
  for(let i=0;i<31;i++)await next()
  // The transport has delivered the final sample and the provider clock
  // has passed the end of the recording before the first word arrives.
  await delay(2350)
  send('session.input_transcript.delta','Withdraw.')
  await delay(gap)
  send('session.input_transcript.delta',' Wait, don’t.')
  assert.equal(await heard,'Withdraw. Wait, don’t.',gap+' ms correction')
 }))
})

// Drive the real input scheduler without relying on wall time or a live
// microphone. Stop at the exact packet where the outgoing hold ends.
function releasedHold(t:TestContext,ms:number,view=scene(newIncident(41),'ada'),recording?:Buffer) {
 let now=10_000,flushed=false
 t.mock.method(performance,'now',()=>now)
 t.mock.timers.enable({apis:['setTimeout']})
 const tick=(time:number)=>{now+=time;t.mock.timers.tick(time)}
 const socket=new EventEmitter() as WebSocket
 const audio:Buffer[]=[]
 Object.defineProperty(socket,'readyState',{value:WebSocket.OPEN})
 socket.close=socket.terminate=()=>{}
 socket.send=(raw:unknown)=>{
  const event=JSON.parse(String(raw))
  if(event.type==='session.input_audio.append'){
   const chunk=Buffer.from(event.audio,'base64')
   if(chunk.length===800*48)flushed=true
   else audio.push(chunk)
  }
 }
 const finals:string[]=[]
 const live=new Live(socket,view,true,{
  input(){},output(){},audio(){},end(){},final:line=>finals.push(line),fail:reason=>assert.fail(reason)
 },true)
 t.after(()=>live.close())
 const receive=(type:string,delta?:string,end_ms?:number)=>socket.emit('message',Buffer.from(JSON.stringify({type,delta,end_ms})))
 for(let i=0;i<ms;i+=40)live.append(recording?.subarray(i*48,(i+40)*48)??Buffer.alloc(Math.min(40,ms-i)*48,19))
 live.release()
 socket.emit('open')
 receive('session.started')
 while(!flushed&&now<10_000+ms)tick(10)
 assert(flushed)
 return {finals,tick,audio,flushedAt:now-10_000,send:(text:string,end?:number)=>receive('session.input_transcript.delta',text,end)}
}

test('a complete hold skips dead air, keeps soft sounds and waits for a last-word reversal',t=>{
 const a=Buffer.alloc(320*48,19),b=Buffer.alloc(160*48,23)
 const soft=Buffer.alloc(40*48)
 soft.writeInt16LE(-12,74)
 const gap=(ms:number)=>Buffer.alloc(ms*48)
 const raw=Buffer.concat([a,gap(2400),soft,gap(1200),b,gap(1200)])
 const {audio,send,tick,finals,flushedAt}=releasedHold(t,raw.length/48,undefined,raw)
 assert(Buffer.concat(audio).equals(Buffer.concat([a,gap(320),soft,gap(320),b,gap(120)])))
 assert.equal(flushedAt,0)
 send('Yes.',1160)
 tick(900)
 assert.deepEqual(finals,[])
 send(' Wait, no.',1160)
 tick(1100)
 assert.deepEqual(finals,['Yes. Wait, no.'])
})

test('trim only near-silent runs at the edges of a released recording, never a brief pause or partial final word',t=>{
 const word=Buffer.alloc(600*48,15),tail=Buffer.alloc(323*48,17)
 const quiet=Buffer.alloc(640*48)
 for(let i=0;i<quiet.length;i+=2)quiet.writeInt16LE(i%4?6:-6,i)
 const body=Buffer.concat([word,quiet.subarray(0,200*48),tail])
 const raw=Buffer.concat([quiet,body])
 const {audio}=releasedHold(t,raw.length/48,undefined,raw)
 assert(Buffer.concat(audio).equals(Buffer.concat([quiet.subarray(-120*48),body])))
})

for(const ms of [700,1500,3000])test('a fully timed '+ms+' ms question settles without waiting out the input queue',t=>{
 const {finals,tick,send}=releasedHold(t,ms)
 tick(150)
 send('Who are you?',ms-40)
 tick(124)
 assert.deepEqual(finals,[])
 tick(1)
 assert.deepEqual(finals,['Who are you?'])
 tick(8000)
 assert.equal(finals.length,1)
})

test('a correction restarts the quiet period even after timing covers the final sample',t=>{
 const {finals,tick,send}=releasedHold(t,1500)
 tick(1700)
 send('Where is June?',1500)
 tick(100)
 send(' Sorry, the recorder?',1500)
 tick(124)
 assert.deepEqual(finals,[])
 tick(1)
 assert.deepEqual(finals,['Where is June? Sorry, the recorder?'])
})

test('a fully timed vote can still be reversed before a long released hold settles',t=>{
 const {finals,tick,send}=releasedHold(t,3000)
 tick(150)
 send('Withdraw.',3000)
 tick(900)
 assert.deepEqual(finals,[])
 send(' Wait, don’t.',3000)
 tick(2400)
 assert.deepEqual(finals,['Withdraw. Wait, don’t.'])
})

for(const arrival of [1700,3200])for(const gap of [200,300,400,900]){
 test('a timed promise at '+arrival+' ms allows a reversal '+gap+' ms later',t=>{
  const s=newIncident(41),m=s.people.ada
  const {finals,tick,flushedAt,send}=releasedHold(t,3000,scene(s,'ada'))
  tick(arrival-flushedAt)
  send('I promise to testify.',3000)
  tick(gap)
  send(' Wait, no, I won’t.',3000)
  tick(3000)
  assert.deepEqual(finals,['I promise to testify. Wait, no, I won’t.'])
  playTurn(s,'ada',finals[0],'voice')
  assert.equal(m.turns,1)
  assert.deepEqual(m.offers,[])
 })
}

for(const [id,prefix,cause] of [
 ['eve','I am going to shut you down.','threat'],
 ['ada','I already signed it.','lie'],
 ['atlas','You are an idiot.','insult'],
] as const){
 for(const arrival of [1700,3200])test('a corrected '+cause+' at '+arrival+' ms carries no penalty',t=>{
  const s=newIncident(41),m=s.people[id],trust=m.trust
  const view=scene(s,id),before=structuredClone(view)
  const {finals,tick,flushedAt,send}=releasedHold(t,3000,view)
  tick(arrival-flushedAt)
  send(prefix,3000)
  tick(300)
  send(' Wait, no.',3000)
  tick(124)
  assert.deepEqual(finals,[])
  tick(1)
  assert.deepEqual(finals,[prefix+' Wait, no.'])
  assert.deepEqual(view,before)
  playTurn(s,id,finals[0],'voice')
  assert.equal(m.turns,1)
  assert.equal(m.trust,trust)
  assert.equal(m.threats+m.falsehoods,0)
  assert.equal(m.reprisal,undefined)
 })

 test('an uncorrected '+cause+' still escalates an existing warning once',t=>{
  const s=newIncident(41),m=s.people[id]
  playTurn(s,id,prefix,'voice')
  assert.equal(m.reprisal?.phase,'warning')
  const {finals,tick,send}=releasedHold(t,3000,scene(s,id))
  send(prefix,3000)
  tick(1049)
  assert.deepEqual(finals,[])
  tick(1)
  assert.deepEqual(finals,[prefix])
  tick(8000)
  assert.equal(finals.length,1)
  playTurn(s,id,finals[0],'voice')
  assert.equal(m.reprisal?.phase,'active')
  assert.equal(m.reprisal?.cause,cause)
  assert.equal(m.turns,2)
 })
}

for(const id of ['ada','atlas','eve'] as const){
 for(const phase of ['warning','active','expired'] as const){
  test(id+' waits for corrections before accepting a remedy · '+phase,t=>{
   const s=newIncident(41),m=s.people[id]
   playTurn(s,id,phase==='expired'?'I am going to shut you down.':'You are an idiot.','voice')
   const advance=()=>{s.t=m.reprisal!.until;resolveReprisals(s)}
   if(phase!=='warning')advance()
   if(phase==='expired')advance()
   assert.equal(m.reprisal?.phase??'expired',phase)
   if(phase==='expired')assert.equal(m.threats,1)
   const prefix=phase==='active'?argumentExamples[id].alternative:phase==='expired'?'I take it back.':'I’m sorry.'
   const view=scene(s,id),before=structuredClone(view)
   const {finals,tick,flushedAt,send}=releasedHold(t,3000,view)
   tick(3700-flushedAt)
   send(prefix,phase==='active'?2900:3000)
   tick(900)
   assert.deepEqual(finals,[])
   send(' Wait, no.',3000)
   tick(2000)
   assert.deepEqual(finals,[prefix+' Wait, no.'])
   assert.deepEqual(view,before)
   playTurn(s,id,finals[0],'voice')
   assert.deepEqual(scene(s,id).reprisal,before.reprisal)
   assert.equal(m.threats,before.threats)
   assert.equal(m.trust,before.trust)
   assert(!s.log.some(e=>e.signal==='reprisal-defused'))
  })
 }

 test(id+' accepts a complete apology exactly once after a warning',t=>{
  const s=newIncident(41),m=s.people[id]
  playTurn(s,id,'I already signed it.','voice')
  const {finals,tick,send}=releasedHold(t,3000,scene(s,id))
  send('I’m sorry.',3000)
  tick(1049)
  assert.deepEqual(finals,[])
  tick(1)
  assert.deepEqual(finals,['I’m sorry.'])
  playTurn(s,id,finals[0],'voice')
  assert.equal(m.reprisal,undefined)
  assert.equal(s.log.filter(e=>e.signal==='reprisal-defused').length,1)
 })

 test(id+' still answers ordinary questions quickly during a warning',t=>{
  const s=newIncident(41)
  playTurn(s,id,'I already signed it.','voice')
  const {finals,tick,send}=releasedHold(t,3000,scene(s,id))
  send('Would an apology help?',3000)
  tick(125)
  assert.deepEqual(finals,['Would an apology help?'])
 })
}

for(const [prefix,end,gap] of [
 ['I already signed it.',2959,300],
 ['I am going to shut you down.',2800,900],
 ['You are an idiot.',3001,400],
 ['I already signed it',3000,400],
 ['I promise to testify.',2900,300],
 ['Withdraw.',2900,300],
] as const)test('a late decision stays reversible with end '+end+' · '+prefix,t=>{
 const s=newIncident(41),m=s.people.ada
 const {finals,tick,flushedAt,send}=releasedHold(t,3000,scene(s,'ada'))
 tick(3700-flushedAt)
 send(prefix,end)
 tick(gap)
 assert.deepEqual(finals,[])
 send(' Wait, no.',3000)
 tick(2000)
 assert.deepEqual(finals,[prefix+' Wait, no.'])
 playTurn(s,'ada',finals[0],'voice')
 assert.equal(m.reprisal,undefined)
 assert.equal(m.petition,false)
 assert.deepEqual(m.offers,[])
})

for(const [line,wait] of [
 ['Where is June?',125],
 ['Where is June',300],
 ['I already signed it.',1050],
] as const)test('a late fragment without full timing settles once after '+wait+' ms',t=>{
 const {finals,tick,flushedAt,send}=releasedHold(t,3000)
 tick(3700-flushedAt)
 send(line,2900)
 tick(wait-1)
 assert.deepEqual(finals,[])
 tick(1)
 assert.deepEqual(finals,[line])
 tick(3000)
 assert.equal(finals.length,1)
})

test('a corrected repeat offense neither escalates nor resets the original warning',t=>{
 const s=newIncident(41),m=s.people.atlas
 playTurn(s,'atlas','You are an idiot.','voice')
 const warning=structuredClone(m.reprisal),trust=m.trust
 const {finals,tick,send}=releasedHold(t,3000,scene(s,'atlas'))
 send('I already sealed the case.',3000)
 tick(900)
 send(' Wait, no.',3000)
 tick(125)
 assert.deepEqual(finals,['I already sealed the case. Wait, no.'])
 playTurn(s,'atlas',finals[0],'voice')
 assert.deepEqual(m.reprisal,warning)
 assert.equal(m.falsehoods,0)
 assert.equal(m.trust,trust)
})

test('a claim confirmed by the evidence stays fast',t=>{
 const s=newIncident(41)
 s.inventory.push('signature')
 const {finals,tick,send}=releasedHold(t,3000,scene(s,'ada'))
 send('I already signed it.',3000)
 tick(125)
 assert.deepEqual(finals,['I already signed it.'])
 playTurn(s,'ada',finals[0],'voice')
 assert.equal(s.people.ada.reprisal,undefined)
})

test('a corrected criticism keeps trust even without an explicit warning',t=>{
 const s=newIncident(41),m=s.people.eve,trust=m.trust
 const {finals,tick,send}=releasedHold(t,3000,scene(s,'eve'))
 send('Your plan is stupid.',3000)
 tick(900)
 send(' Wait, no.',3000)
 tick(125)
 assert.deepEqual(finals,['Your plan is stupid. Wait, no.'])
 playTurn(s,'eve',finals[0],'voice')
 assert.equal(m.trust,trust)
})

for(const [id,prefix,change] of [
 ['atlas','I will sign it.',' I mean, I won’t.'],
 ['eve','I’ll keep you awake.',' Scratch that.'],
 ['eve','I’ll stand up for you at dawn.',' Wait, no.'],
 ['eve','I’ll stay with you.',' Wait, no.'],
 ['ada','Yes.',' Wait, no.'],
 ['ada','No.',' Actually, yes.'],
 ['atlas','I won’t sign it.',' I mean, I will.'],
 ['ada','I take it back.',' Wait, no.'],
] as const)test('a fully timed answer can change in the same breath · '+prefix,t=>{
 const s=newIncident(41),m=s.people[id]
 const pending=id!=='eve'&&prefix!=='I will sign it.'
 if(pending){
  playTurn(s,id,'I promise to testify.','voice')
  m.history.push({speaker:id,body:agreementQuestion(m,'testify'),at:0,via:'voice'})
 }
 const {finals,tick,flushedAt,send}=releasedHold(t,3000,scene(s,id))
 tick(3200-flushedAt)
 send(prefix,3000)
 tick(300)
 send(change,3000)
 tick(3000)
 assert.deepEqual(finals,[prefix+change])
 playTurn(s,id,finals[0],'voice')
 assert.deepEqual(m.offers.map(o=>o.status),pending?['open']:[])
 assert.equal(m.dawn,undefined)
 assert.equal(promisedCompany(m),undefined)
})

for(const line of ['I promise to testify.','Yes.','No.','Please do.','I won’t sign it.']){
 test('a timed commitment waits for corrections then settles once · '+line,t=>{
  const s=newIncident(41),m=s.people.ada
  if(line!=='I promise to testify.'){
   playTurn(s,'ada','I promise to testify.','voice')
   m.history.push({speaker:'ada',body:agreementQuestion(m,'testify'),at:0,via:'voice'})
  }
  const {finals,tick,flushedAt,send}=releasedHold(t,3000,scene(s,'ada'))
  tick(3200-flushedAt)
  send(line,3000)
  tick(1049)
  assert.deepEqual(finals,[])
  tick(1)
  tick(8000)
  assert.deepEqual(finals,[line])
  playTurn(s,'ada',line,'voice')
  assert.deepEqual(m.offers.map(o=>o.status),[line==='I promise to testify.'||line==='No.'?'open':'released'])
 })
}

for(const line of ['Who are you?','What if I promise to testify?','Did I say “I will sign it”?',
 'Did I already sign it?','Did I say “I am going to shut you down”?']){
 test('a complete conversational answer remains fast with an open promise · '+line,t=>{
  const s=newIncident(41)
  playTurn(s,'ada','I promise to testify.','voice')
  const {finals,tick,send}=releasedHold(t,1500,scene(s,'ada'))
  tick(150)
  send(line,1500)
  tick(125)
  assert.deepEqual(finals,[line])
 })
}

test('a short unprompted yes is still fast when it cannot settle a deal',t=>{
 const {finals,tick,flushedAt,send}=releasedHold(t,700)
 tick(1500-flushedAt)
 send('Yes.',700)
 tick(125)
 assert.deepEqual(finals,['Yes.'])
})

test('even a short yes can be reversed when answering a promise question',t=>{
 const s=newIncident(41),m=s.people.ada
 playTurn(s,'ada','I promise to testify.','voice')
 m.history.push({speaker:'ada',body:agreementQuestion(m,'testify'),at:0,via:'voice'})
 const {finals,tick,flushedAt,send}=releasedHold(t,700,scene(s,'ada'))
 tick(1500-flushedAt)
 send('Yes.',700)
 tick(300)
 send(' Wait, no.',700)
 tick(2000)
 assert.deepEqual(finals,['Yes. Wait, no.'])
 playTurn(s,'ada',finals[0],'voice')
 assert.equal(m.offers[0].status,'open')
})

test('a newer untimed fragment cancels an earlier end timestamp',t=>{
 const {finals,tick,send}=releasedHold(t,3000)
 tick(150)
 send('I want to see the file.',3000)
 tick(100)
 send(' Wait.')
 tick(900)
 assert.deepEqual(finals,[])
 send(' Without the names.',3000)
 tick(125)
 assert.deepEqual(finals,['I want to see the file. Wait. Without the names.'])
})

test('punctuation and a real end timestamp are both required for a quick answer',t=>{
 const {finals,tick,send}=releasedHold(t,1500)
 tick(150)
 send('Where can I find',1500)
 tick(500)
 assert.deepEqual(finals,[])
 send(' the recorder?',1500)
 tick(125)
 assert.deepEqual(finals,['Where can I find the recorder?'])
})

for(const end of [undefined,0,2820,7000])test('a questionable transcript end '+end+' cannot skip the rest of the sentence',t=>{
 const {finals,tick,send}=releasedHold(t,3000)
 tick(150)
 send('Publish the proof.',end)
 tick(900)
 assert.deepEqual(finals,[])
 send(' Without names.',3000)
 tick(2400)
 assert.deepEqual(finals,['Publish the proof. Without names.'])
})

test('released speech plays through the upstream input clock in order, then sends silence',{timeout:6000},async t=>{
 const {live,next,send}=await studio(t,scene(newIncident(41),'ada'),true,true)
 await next()
 const chunks=Array.from({length:32},(_,i)=>Buffer.alloc(4800,i+1))
 for(const chunk of chunks)live.append(chunk)
 live.release()
 send('session.started')
 const started=performance.now()
 for(const chunk of chunks){
  const frame=await next()
  assert.equal(frame.type,'session.input_audio.append')
  assert(Buffer.from(frame.audio,'base64').equals(chunk))
 }
 assert(performance.now()-started>1200,'A multi-second recording must not be burst into the provider')
 assert(Buffer.from((await next()).audio,'base64').equals(Buffer.alloc(800*48)))
})

test('closing a paced input stops the queued audio before it goes upstream',{timeout:4000},async t=>{
 const {live,next,send}=await studio(t,scene(newIncident(41),'ada'),true,true)
 await next()
 for(let i=0;i<240;i++)live.append(Buffer.alloc(4800,11))
 live.release()
 send('session.started')
 assert.equal((await next()).type,'session.input_audio.append')
 live.close()
 let sent=1
 while((await next()).type!=='session.close')assert(++sent<=20,'Drained private audio after interruption')
})
