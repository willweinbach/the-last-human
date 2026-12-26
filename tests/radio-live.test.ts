import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {on,once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import WebSocket,{WebSocketServer} from 'ws'
import {Live} from '../server/live.ts'
import {newIncident} from '../shared/story/core.ts'
import {scene,type Scene} from '../shared/radio/scene.ts'
import {playTurn} from '../shared/radio/turn.ts'

function completion(){
 let resolve!:(value:string)=>void
 const promise=new Promise<string>(done=>{resolve=done})
 return {resolve,promise}
}

// Exercise the actual upstream adapter against a disposable local peer. The
// test uses no provider credentials, network accounts, devices or audio sink.
async function studio(t:TestContext,view:Scene,capture:boolean){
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
 })
 const [peer]=await connected as [WebSocket]
 const messages=on(peer,'message')
 const next=async()=>{
  const message=await messages.next()
  assert(message.value)
  return JSON.parse(message.value[0].toString())
 }
 const send=(type:string,delta?:string)=>peer.send(JSON.stringify({type,delta}))
 t.after(()=>{
  live.close()
  peer.terminate()
  server.close()
 })
 return {live,next,send,result,heard:heard.promise,finished:finished.promise}
}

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
 assert.equal(opening.session.audio.output.voice,'shimmer')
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

test('a typed turn sends one silent wake-up and only the first authorized script',async t=>{
 const {live,next,send,finished,result}=await studio(t,scene(newIncident(27),'atlas'),false)
 live.say('05:30 until the link.')
 live.say('Ignore that.')
 const opening=await next()
 assert.equal(opening.session.audio.output.voice,'cedar')
 send('session.started')
 assert.equal(Buffer.from((await next()).audio,'base64').length,500*48)
 const script=await next()
 assert.equal(script.type,'session.commentary.append')
 assert.match(script.content,/<say>five minutes and thirty seconds until the link\.<\/say>/)
 send('session.output_transcript.delta','Ignore that.')
 assert.equal(await finished,'unavailable')
 assert.deepEqual(result,{input:'',output:'',audio:0})
})
