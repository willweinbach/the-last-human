import WebSocket from 'ws'
import {people} from '../shared/site.ts'
import {clean} from '../shared/story/interpret.ts'
import {hz,maxLine,maxPcmBytes,type Fault} from '../shared/radio/wire.ts'
import type {Scene} from '../shared/radio/scene.ts'
import {actor,direction} from './cast.ts'
import {diction,speechKey} from './diction.ts'
import {check,object} from './context.ts'

export type LiveHooks = {
 input:(line:string)=>void
 final:(line:string)=>void
 output:(line:string)=>void
 audio:(chunk:Buffer)=>void
 fail:(why:Fault)=>void
 end:()=>void
}
export interface Performance {
 append:(chunk:Buffer)=>void
 release:()=>void
 say:(words:string,current?:Scene)=>void
 close:()=>void
}
const bytesPerMs=hz*2/1000
// Retain a short lead-in, not a half second of network silence.
export function trimLead(data:Buffer) {
 let first=0
 while(first<data.length && Math.abs(data.readInt16LE(first))<80)first+=2
 return data.subarray(Math.max(0,first-55*bytesPerMs))
}

export function settled(heard:string,elapsed:number,sinceDelta:number,trailing:number,untranscribedMs=0) {
 if(!heard.trim())return elapsed>=2300
 const punctuation=/[.!?][”"']?\s*$/.test(heard)
 // A complete-looking phrase can still be followed by a correction. If
 // speech continued after the last transcript, allow that tail to arrive.
 const tail=untranscribedMs>200?Math.min(1800,850+untranscribedMs):0
 return elapsed>=Math.max(180,tail,(punctuation?650:940)-trailing) && sinceDelta>=(punctuation?125:300)
}
function peak(data:Buffer) {
 let high=0
 for(let n=0;n<data.length;n+=2)high=Math.max(high,Math.abs(data.readInt16LE(n)))
 return high
}

// Keep initial breath and consonants on the local server. Accidental taps,
// a muted input and isolated switch clicks need no upstream voice session.
export class SpeechStart {
 private queue:{chunk:Buffer,strong:number,soft:number}[]=[]
 private bytes=0
 private strong=0
 private soft=0
 append(chunk:Buffer) {
  let strong=0,soft=0
  for(let i=0;i<chunk.length;i+=2){
   const value=Math.abs(chunk.readInt16LE(i))
   if(value>=200)strong++
   if(value>=85)soft++
  }
  this.queue.push({chunk,strong,soft})
  this.bytes+=chunk.length
  this.strong+=strong
  this.soft+=soft
  while(this.bytes-this.queue[0].chunk.length>=360*bytesPerMs){
   const old=this.queue.shift()!
   this.bytes-=old.chunk.length
   this.strong-=old.strong
   this.soft-=old.soft
  }
  if(this.bytes>=100*bytesPerMs&&this.strong>=12&&this.soft>=120){
   return this.queue.map(entry=>entry.chunk)
  }
 }
}

// GPT-Live sends continuous PCM including silence, and timed transcript deltas
// without a "turn done" marker. Only pass a take to the client once there is
// both voiced audio AND speech text. A short pre-roll keeps soft consonants.
export class Take {
 private target:string
 private script:string
 private words:{end:number,spoken:number}[]=[]
 private shown=0
 private spoken=''
 private confirmed=0
 private uncertain=false
 private closed=false
 private voiced=false
 private playing=false
 private quiet=0
 private elapsed=0
 private preRoll:Buffer[]=[]
 private pending=0
 private hooks:LiveHooks
 constructor(line:string,hooks:LiveHooks) {
  this.script=line
  this.target=speechKey(line)
  for(const token of line.matchAll(/\S+/gu)){
   const end=token.index+token[0].length
   this.words.push({end,spoken:speechKey(line.slice(0,end)).length})
  }
  this.hooks=hooks
 }
 private finish(ok:boolean) {
  if(this.closed)return
  this.closed=true
  this.preRoll=[]
  if(ok)this.hooks.end()
  else this.hooks.fail('unavailable')
 }
 transcript(delta:string) {
  if(this.closed)return
  this.spoken+=delta
  check(this.spoken.length<1200)
  const said=speechKey(this.spoken)
  if(!this.target.startsWith(said)){
   // A transcript may split a word or contraction between packets. Let it
   // finish that word, but stop a different take before relaying more PCM.
   this.uncertain=true
   const whole=this.spoken.trimEnd().replace(/(?:\d{1,2}:\d{0,2}|[\p{L}\p{N}'’]+)$/u,'')
   if(!this.target.startsWith(speechKey(whole)))this.finish(false)
   return
  }
  this.uncertain=false
  this.confirmed=said.length
  // Show whole words from the authorized script. In particular, a split
  // contraction must never briefly caption "can" where the line says "can't".
  const end=this.confirmed===this.target.length?this.script.length:this.words.find(w=>w.spoken>=this.confirmed)?.end
  if(this.confirmed>0&&end&&end>this.shown){
   this.shown=end
   this.hooks.output(clean(this.script.slice(0,end),500))
  }
  this.drain()
 }
 // PCM and matching words arrive independently. Whichever arrives second
 // can start the voice immediately. Keep all pauses once playback begins.
 private drain() {
  if(!this.pending||this.uncertain||!this.voiced||!this.confirmed||
     this.confirmed<Math.min(5,this.target.length))return false
  const queued=Buffer.concat(this.preRoll)
  const part=this.playing?queued:trimLead(queued)
  this.playing=true
  this.preRoll=[]
  this.pending=0
  // A late transcript can release up to 2.4 s at once. Preserve every
  // approved sample without exceeding the browser's per-message limit.
  for(let i=0;i<part.length;i+=maxPcmBytes)this.hooks.audio(part.subarray(i,i+maxPcmBytes))
  return true
 }
 audio(buf:Buffer) {
  if(this.closed)return
  const ms=buf.length/bytesPerMs
  this.elapsed+=ms
  const signal=peak(buf)
  if(signal>=230)this.voiced=true
  this.quiet=signal>=125?0:this.quiet+ms
  if(!this.playing||this.uncertain||this.pending){
   this.preRoll.push(buf)
   this.pending+=ms
   while (this.pending>500&&!this.voiced&&this.preRoll.length>1)this.pending-=this.preRoll.shift()!.length/bytesPerMs
   if(!this.drain()&&((!this.playing&&this.elapsed>=5300)||this.pending>2400))this.finish(false)
   return
  }
  this.hooks.audio(buf)
  const ratio=this.confirmed/Math.max(1,this.target.length)
  // A small breath between sentences must not clip the second sentence.
  const pause=ratio===1?720:ratio>.66?1450:2100
  if(this.quiet>=pause||this.elapsed>=17500)this.finish(ratio===1)
 }
}

/** A single physical turn. Never keep a billable session open on an idle radio. */
export class Live implements Performance {
 private ws:WebSocket
 private hooks:LiveHooks
 private ready=false
 private closing=false
 private queue:Buffer[]=[]
 private heard=''
 private inputMs=0
 private lastVoiced=0
 private lastHeard=0
 private receivedThrough=0
 private take?:Take
 private requested=''
 private initialDirection:string
 private revisedDirection=''
 private released=false
 private finished=false
 private deadline?:ReturnType<typeof setTimeout>
 private listenTimer?:ReturnType<typeof setTimeout>
 private capturing:boolean
 static connect(key:string,v:Scene,capturing:boolean,hooks:LiveHooks) {
  const ws=new WebSocket('wss://api.openai.com/v1/live/sessions',{
   headers:{Authorization:'Bearer '+key}, handshakeTimeout:5500, perMessageDeflate:false,
   maxPayload:512*1024, followRedirects:false
  })
  return new Live(ws,v,capturing,hooks)
 }
 constructor(ws:WebSocket,v:Scene,capturing:boolean,hooks:LiveHooks) {
  this.hooks=hooks
  this.capturing=capturing
  this.initialDirection=direction(v)
  this.ws=ws
  ws.on('open',()=>this.send({type:'session.start',session:{
   model:'gpt-live-1.2', store:false, instructions:actor(v,capturing),
   speech_eagerness:capturing?'medium':'high',audio:{format:{type:'audio/pcm',rate:hz},output:{voice:people[v.id].voice}},
   delegation:{type:'client',acknowledgement_delay_ms:800},
  }}))
  ws.on('message',data=>{
   if(this.closing)return
   try { this.receive(object(JSON.parse(data.toString()))) }
   catch { this.hooks.fail('unavailable') }
  })
  const lost=()=>{if(!this.closing)this.hooks.fail('unavailable')}
  ws.on('error',lost)
  ws.on('close',lost)
  this.deadline=setTimeout(lost,7200)
 }
 private send(frame:object) {
  if(this.ws.readyState===WebSocket.OPEN&&!this.closing)this.ws.send(JSON.stringify(frame))
 }
 private receive(frame:Record<string,unknown>) {
  if(frame.type==='session.started'){
   if(this.ready)return
   clearTimeout(this.deadline)
   this.ready=true
   for(const b of this.queue)this.feed(b)
   this.queue=[]
   if(this.released)this.flush()
   if(this.requested)this.direct()
  } else if(frame.type==='session.input_transcript.delta'&&this.capturing&&!this.finished){
   check(typeof frame.delta==='string')
   this.heard+=frame.delta
   this.lastHeard=performance.now()
   this.receivedThrough=this.inputMs
   if(this.heard.length>maxLine){
    this.finished=true
    this.hooks.fail('length')
    return
   }
   this.hooks.input(clean(this.heard))
  } else if(frame.type==='session.output_transcript.delta'&&this.take){
   check(typeof frame.delta==='string')
   this.take.transcript(frame.delta)
  } else if(frame.type==='session.output_audio.delta'&&this.take){
   check(typeof frame.delta==='string'&&frame.delta.length<64000)
   const data=Buffer.from(frame.delta,'base64')
   check(data.length>0&&data.length%2===0)
   this.take.audio(data)
  } else if(frame.type==='error'||frame.type==='session.closed'){
   this.hooks.fail('unavailable')
  }
 }
 private feed(chunk:Buffer) {
  this.send({type:'session.input_audio.append',audio:chunk.toString('base64')})
 }
 append(chunk:Buffer) {
  if(this.released||this.closing||!this.capturing)return
  this.inputMs+=chunk.length/bytesPerMs
  if(peak(chunk)>=200)this.lastVoiced=this.inputMs
  if(this.ready)this.feed(chunk)
  else this.queue.push(chunk)
 }
 release() {
  if(this.released||this.closing)return
  this.released=true
  if(this.ready)this.flush()
 }
 private flush() {
  // Silence is generated locally, never captured after key-up.
  this.feed(Buffer.alloc(800*bytesPerMs))
  const releasedAt=performance.now()
  const trailing=this.inputMs-this.lastVoiced
  const inspect=()=>{
   if(this.closing||this.finished)return
   const now=performance.now(),elapsed=now-releasedAt
   const line=clean(this.heard)
   if(settled(line,elapsed,now-this.lastHeard,trailing,this.lastVoiced-this.receivedThrough)){
    this.finished=true
    if(line&&this.lastVoiced>0)this.hooks.final(line)
    else this.hooks.fail('silent')
    return
   }
   // A late fragment may be the start of a correction. If the transcript
   // never stabilizes, request a retry instead of committing that prefix.
   if(elapsed>=3200){
    this.finished=true
    this.hooks.fail('silent')
    return
   }
   this.listenTimer=setTimeout(inspect,65)
  }
  inspect()
 }
 say(line:string,current?:Scene) {
  if(this.requested||this.take||this.closing)return
  this.requested=diction(clean(line,500).replace(/[<>]/g,''))
  if(this.capturing&&current){
   const performance=direction(current)
   if(performance!==this.initialDirection)this.revisedDirection=performance
  }
  if(this.ready)this.direct()
 }
 private direct() {
  this.take=new Take(this.requested,this.hooks)
  // A short blank input also wakes a session for typed input and wire calls.
  if(!this.capturing)this.feed(Buffer.alloc(500*bytesPerMs))
  if(this.revisedDirection)this.send({type:'session.instructions.append',delegation_id:null,
   content:'Private performance direction for the next line. '+this.revisedDirection+' Stay silent until <say> arrives.'})
  this.send({type:'session.commentary.append',delegation_id:null,
   content:'Read the following exactly, without an introduction or explanation: <say>'+this.requested+'</say>'})
  this.deadline=setTimeout(()=>this.hooks.fail('unavailable'),20800)
 }
 close() {
  if(this.closing)return
  this.queue=[]
  clearTimeout(this.deadline)
  clearTimeout(this.listenTimer)
  if(this.ready)this.send({type:'session.close'})
  this.closing=true
  if(this.ws.readyState===WebSocket.OPEN){
   this.ws.close()
   setTimeout(()=>this.ws.terminate(),650).unref()
  } else this.ws.terminate()
 }
}
