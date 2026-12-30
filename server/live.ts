import WebSocket from 'ws'
import {people} from '../shared/site.ts'
import {claimIntent,clean,personalTone,promiseIntent,regretIntent,voteIntent} from '../shared/story/interpret.ts'
import {exchange} from '../shared/story/conversation.ts'
import {settledTurn} from '../shared/story/repairs.ts'
import {attackIn} from '../shared/story/reprisal.ts'
import {dawnPromise} from '../shared/story/dawn.ts'
import {followup} from '../shared/story/followup.ts'
import {staying} from '../shared/story/memory.ts'
import {withdrawal} from '../shared/story/renounce.ts'
import {hz,maxLine,maxPcmBytes,type Fault} from '../shared/radio/wire.ts'
import type {Scene} from '../shared/radio/scene.ts'
import {actor,direction,liveConversation} from './cast.ts'
import {diction,speechKey} from './diction.ts'
import {check,object,preview} from './context.ts'
import type {Transcribe} from './on-device.ts'

export type LiveHooks = {
 started?:(model:string,voice:string)=>void
 input:(line:string)=>void
 final:(line:string)=>void
 output:(line:string,atMs?:number,endMs?:number,scriptMatched?:boolean)=>void
 audio:(chunk:Buffer)=>void
 fail:(why:Fault)=>void
 end:()=>void
}
export interface Performance {
 append:(chunk:Buffer)=>void
 release:()=>void
 say:(words:string,current?:Scene)=>void
 confirm?:(words:string,announce:boolean)=>void
 addHint?:(words:string)=>void
 close:()=>void
}
const bytesPerMs=hz*2/1000
const silence=(ms:number)=>({type:'session.input_audio.append',audio:Buffer.alloc(ms*bytesPerMs).toString('base64')})
const typedWake=silence(500),endOfSpeech=silence(800)
function transcriptText(raw:string){
 return clean(raw.replace(/\s+([.,?!])/g,'$1').replace(/([.?!])(?=[A-Z])/g,'$1 '))
}

// Live reports intervals on the session clock. The Web Audio timeline
// starts at the first voiced sample, after we discard initial silence.
class CaptionClock {
 private origin?:number
 private hooks:LiveHooks
 constructor(hooks:LiveHooks){this.hooks=hooks}
 emit(line:string,start?:number,end?:number,scriptMatched?:boolean){
  if(start===undefined||!Number.isFinite(start)||start<0){this.hooks.output(line);return}
  this.origin??=start
  const at=Math.max(0,start-this.origin)
  this.hooks.output(line,at,end!==undefined&&Number.isFinite(end)&&end>start?end-this.origin:undefined,scriptMatched)
 }
}
// Retain a short lead-in, not a half second of network silence.
export function trimLead(data:Buffer) {
 let first=0
 while(first<data.length && Math.abs(data.readInt16LE(first))<80)first+=2
 return data.subarray(Math.max(0,first-55*bytesPerMs))
}

// Input transcription can lag the speaker, particularly on a cold connection.
// Leave room for a correction even if the first words arrive at the deadline.
const hasWords=(line:string)=>/[\p{L}\p{N}]/u.test(line)
const startRecoveryMs=2300
const acceptRecoveryMs=3200
const firstWordsMs=5200
const transcriptLimitMs=firstWordsMs+1300
const sentenceEnd=/[.!?][”"']?\s*$/
const sentenceQuietMs=125
const correctionQuietMs=1050
const shortAnswerMs=1200
const bareAnswer=/^(?:(?:ada|atlas|eve)[, ]+)?(?:yes|no|yeah|yep|nope|sure)(?:[, ]+(?:please|thanks|ada|atlas|eve))?[.!?]+$/i

// A timestamp can cover the entire recording before the recognizer
// finishes revising a decision. Never commit a tentative line to the game.
function needsCorrectionTime(v:Scene,line:string,voicedThrough:number){
 const vote=voteIntent(v.id,line)
 if(vote==='withdraw'||vote==='refuse')return true
 const prior=v.history.at(-1)
 const answering=prior?.speaker===v.id&&!prior.closed
 const terms=v.dawn||v.company||v.petition||v.offers.some(o=>o.status!=='released')
 // A brief, unprompted yes cannot accept anything. A longer recording
 // can still contain a second clause, even on the first call.
 if(bareAnswer.test(line)&&(voicedThrough>shortAnswerMs||terms||answering))return true
 if(promiseIntent(v.id,line)!=='none')return true
 if(v.id==='eve'&&(dawnPromise(line)||staying(line)!==undefined))return true
 // A claim may be true and an apparent threat may be quoted. With a
 // penalty pending, an apology or a counteroffer can also end it. Check
 // the actual change on a disposable scene before extending the wait.
 const words=settledTurn(line)
 if(v.reprisal||v.threats||attackIn(words)||claimIntent(words)!=='none'||personalTone(words).hostile){
  const s=preview(v),m=s.people[v.id]
  exchange(s,v.id,line,'voice')
  if(m.trust<v.trust||m.threats!==v.threats||m.falsehoods>v.falsehoods||
     m.reprisal?.phase!==v.reprisal?.phase)return true
 }
 if(!terms&&!answering)return false
 const m=preview(v).people[v.id]
 const answer=followup(m,line)
 if(answer&&['handover','release','company','witness','memory'].includes(answer.kind))return true
 if(withdrawal(m,line))return true
 if(!v.offers.length)return false
 const regret=regretIntent(line)
 return regret==='retract'||regret==='apology'
}

function settleDelay(heard:string,elapsed:number,sinceDelta:number,trailing:number,untranscribedMs=0) {
 if(!hasWords(heard))return firstWordsMs-elapsed
 const punctuation=sentenceEnd.test(heard)
 // A complete-looking phrase can still be followed by a correction. If
 // speech continued after the last transcript, allow that tail to arrive.
 const tail=untranscribedMs>200?Math.min(1800,850+untranscribedMs):0
 return Math.max(Math.max(180,tail,(punctuation?650:940)-trailing)-elapsed,(punctuation?sentenceQuietMs:300)-sinceDelta)
}
export function settled(heard:string,elapsed:number,sinceDelta:number,trailing:number,untranscribedMs=0) {
 return settleDelay(heard,elapsed,sinceDelta,trailing,untranscribedMs)<=0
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
 private gain=1
 // Measure 10 ms windows independently of WebSocket packet boundaries.
 // A quiet changing voice can be well below the usual peak threshold.
 private power:number[]=[]
 private samples=0
 private energy=0
 private difference=0
 private previous=0
 private low=0
 private high=0
 private measure(sample:number){
  this.energy+=sample*sample
  this.difference+=(sample-this.previous)**2
  this.previous=sample
  this.low=Math.min(this.low,sample)
  this.high=Math.max(this.high,sample)
  if(++this.samples<hz/100)return
  // Require both polarities and correlated, varying samples. A DC offset,
  // low mains hum and broadband hiss should not open a voice session.
  // Soft vowels can be asymmetric. Measure their full excursion rather
  // than requiring a loud peak on each side of zero.
  const voice=this.low<=-10&&this.high>=10&&this.high-this.low>=30&&this.energy>=this.samples*100&&
   this.difference>this.energy*.0015&&this.difference<this.energy*.55
  this.power.push(voice?this.energy:0)
  if(this.power.length>36)this.power.shift()
  this.samples=this.energy=this.difference=this.low=this.high=0
 }
 private quietVoice(){
  const voiced=this.power.filter(Boolean)
  return voiced.length>=5&&Math.max(...voiced)>2*Math.min(...voiced)
 }
 append(chunk:Buffer) {
  let strong=0,soft=0
  for(let i=0;i<chunk.length;i+=2){
   const sample=chunk.readInt16LE(i)
   this.measure(sample)
   const value=Math.abs(sample)
   if(value>=200)strong++
   if(value>=85)soft++
  }
  this.queue.push({chunk,strong,soft})
  this.bytes+=chunk.length
  this.strong+=strong
  this.soft+=soft
  // A quiet first word may need several more frames to prove that speech
  // has started. Retain it while the level changes, without buffering a
  // long silent hold or opening the upstream connection any earlier.
  const leadMs=this.power.some(Boolean)?720:360
  while(this.bytes-this.queue[0].chunk.length>=leadMs*bytesPerMs){
   const old=this.queue.shift()!
   this.bytes-=old.chunk.length
   this.strong-=old.strong
   this.soft-=old.soft
  }
  if(this.bytes>=100*bytesPerMs&&(this.strong>=12&&this.soft>=120||this.quietVoice())){
   const beginning=this.queue.map(entry=>entry.chunk)
   this.queue=[]
   const loudest=beginning.reduce((top,b)=>Math.max(top,peak(b)),1)
   if(loudest<2000)this.gain=Math.min(40,4000/loudest)
   return beginning
  }
 }
 // Use one gain for the lead-in and the rest of a quiet turn. Back off if
 // the device's own automatic gain catches up. Never wrap signed samples.
 prepare(chunk:Buffer){
  if(this.gain===1)return chunk
  this.gain=Math.min(this.gain,Math.max(1,24000/Math.max(1,peak(chunk))))
  if(this.gain===1)return chunk
  const out=Buffer.allocUnsafe(chunk.length)
  for(let i=0;i<chunk.length;i+=2)out.writeInt16LE(Math.round(chunk.readInt16LE(i)*this.gain),i)
  return out
 }
}

// GPT-Live sends continuous PCM including silence, and timed transcript deltas
// without a "turn done" marker. Only pass a take to the client once there is
// both voiced audio AND speech text. A short pre-roll keeps soft consonants.
export class Take {
 private captions:CaptionClock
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
  this.captions=new CaptionClock(hooks)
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
 transcript(delta:string,start?:number,endMs?:number) {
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
   this.captions.emit(clean(this.script.slice(0,end),500),start,endMs,this.confirmed===this.target.length)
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

// The microphone and the speaker have independent clocks. Do not gate a
// natural reply on either transcript. Keep only pre-roll before speech and
// the brief portion of a reply that may begin before physical key-up.
export class LiveReply {
 private hooks:LiveHooks
 private captions:CaptionClock
 private early:{line:string;start?:number;end?:number}[]=[]
 private released=false
 private ended=false
 private history:Buffer[]=[]
 private stored=0
 private spoken=''
 private elapsed=0
 private quiet=0
 private started=false
 constructor(hooks:LiveHooks){this.hooks=hooks;this.captions=new CaptionClock(hooks)}
 get active(){return this.started||!!this.spoken.trim()}
 interrupt(){
  if(this.released)return
  this.history=[]
  this.early=[]
  this.stored=this.quiet=this.elapsed=0
  this.started=false
  this.spoken=''
  this.ended=false
 }
 release(){
  if(this.released)return
  this.released=true
  for(const {line,start,end} of this.early)this.captions.emit(line,start,end)
  this.early=[]
  if(this.started)this.drain()
  if(this.ended)this.hooks.end()
 }
 private drain(){
  for(const part of this.history)this.hooks.audio(part)
  this.history=[]
  this.stored=0
 }
 transcript(delta:string,start?:number,end?:number) {
  if(this.ended)return
  this.spoken+=delta
  check(this.spoken.length<=950)
  const line=transcriptText(this.spoken)
  if(this.released)this.captions.emit(line,start,end)
  else this.early.push({line,start,end})
 }
 audio(buf:Buffer){
  if(this.ended)return
  const power=peak(buf)
  const duration=buf.length/bytesPerMs
  if(!this.started&&power<170){
   this.history.push(buf)
   this.stored+=buf.length
   while(this.stored>75*bytesPerMs&&this.history.length>1)this.stored-=this.history.shift()!.length
   return
  }
  if(!this.started){
   this.started=true
   const lead=trimLead(Buffer.concat([...this.history,buf]))
   this.history=[lead]
   this.stored=lead.length
  }else{
   this.history.push(buf)
   this.stored+=buf.length
  }
  if(this.released)this.drain()
  this.elapsed+=duration
  this.quiet=power>=115?0:this.quiet+duration
  // Silence, not a text event, marks the end of an open Live reply.
  const gap=/[.!?]["”]?\s*$/.test(this.spoken)?700:1150
  if(this.quiet>=gap||this.elapsed>=18500){
   this.ended=true
   if(this.released)this.hooks.end()
  }
 }
}

/** A single physical turn. Never keep a billable session open on an idle radio. */
export class Live implements Performance {
 private ws:WebSocket
 private hooks:LiveHooks
 private readonly view:Scene
 private ready=false
 private closing=false
 private queue:Buffer[]=[]
 private heard=''
 private backup?:{read:Transcribe;audio:Buffer[];job?:AbortController;line?:string}
 private recovered=false
 private inputMs=0
 private sentThrough=0
 private inputTimer?:ReturnType<typeof setTimeout>
 private lastVoiced=0
 private originalVoiced=0
 private lastHeard=0
 private receivedThrough=0
 private timedInput=false
 private timedSentence=false
 private correctionNeeded?:boolean
 private take?:Take
 private reply?:LiveReply
 private speakerEnded=false
 private text?:string
 private requested=''
 private initialDirection:string
 private revisedDirection=''
 private released=false
 private finished=false
 private deadline?:ReturnType<typeof setTimeout>
 private listenTimer?:ReturnType<typeof setTimeout>
 private checkSpeech?:()=>void
 private capturing:boolean
 static connect(key:string,v:Scene,capturing:boolean,hooks:LiveHooks,duplex:boolean|string=false,read?:Transcribe) {
  const ws=new WebSocket('wss://api.openai.com/v1/live/sessions',{
   headers:{Authorization:'Bearer '+key}, handshakeTimeout:5500, perMessageDeflate:false,
   maxPayload:512*1024, followRedirects:false
  })
  return new Live(ws,v,capturing,hooks,duplex,read)
 }
 constructor(ws:WebSocket,v:Scene,capturing:boolean,hooks:LiveHooks,duplex:boolean|string=false,read?:Transcribe) {
  this.hooks=hooks
  this.view=v
  this.capturing=capturing
  if(capturing&&read)this.backup={read,audio:[]}
  this.initialDirection=direction(v)
  this.ws=ws
  if(typeof duplex==='string')this.text=duplex
  if(duplex)this.reply=new LiveReply({...hooks,end:()=>{
   this.speakerEnded=true
   if(this.finished)this.hooks.end()
  }})
  ws.on('open',()=>this.send({type:'session.start',session:{
   model:'gpt-live-1.2', store:false, ...(this.reply?liveConversation(v,this.text):{instructions:actor(v,capturing)}),
   speech_eagerness:capturing&&!this.reply?'medium':'high',audio:{format:{type:'audio/pcm',rate:hz},output:{voice:people[v.id].voice}},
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
   if(this.hooks.started&&frame.session){
    const session=object(frame.session)
    const output=session.audio&&object(session.audio).output
    const voice=output&&object(output).voice
    if(typeof session.model==='string'&&typeof voice==='string')this.hooks.started(session.model,voice)
   }
   if(this.text){
    this.released=this.finished=true
    this.reply!.release()
    this.send(typedWake)
    this.send({type:'session.instructions.append',delegation_id:null,
     content:'The operator has sent the last user message by text. Answer it out loud now, in character.'})
    return
   }
   this.drainInput()
   if(this.requested)this.direct()
  } else if(frame.type==='session.input_transcript.delta'&&this.capturing&&!this.finished){
   check(typeof frame.delta==='string')
   this.heard+=frame.delta
   if(hasWords(this.heard))this.dropBackup()
   this.lastHeard=performance.now()
   // A delta covers only the audio up to its timestamp. An entire
   // released recording can already be in flight when its first word lands.
   const end=frame.end_ms
   let coversEnd=false
   if(typeof end==='number'&&Number.isFinite(end)&&end>=0){
    // Only the latest delta, after sending the entire recording, can
    // account for its end. The final voiced packet spans up to 40 ms.
    coversEnd=!!this.checkSpeech&&this.lastVoiced>0&&!!frame.delta.trim()&&
     end>0&&end<=this.inputMs&&this.lastVoiced-end<=40
    this.receivedThrough=Math.max(this.timedInput?this.receivedThrough:0,Math.min(this.inputMs,end))
    this.timedInput=true
   }else{
    this.timedInput=false
    this.receivedThrough=this.inputMs
   }
   if(this.heard.length>maxLine){
    this.finished=true
    this.hooks.fail('length')
    return
   }
   const line=hasWords(this.heard)?transcriptText(this.heard):''
   // Only a fully timed sentence can use the fast path. Invalidate both
   // decisions on every revision, including an untimed fragment.
   this.timedSentence=coversEnd&&sentenceEnd.test(line)
   this.correctionNeeded=this.timedSentence?needsCorrectionTime(this.view,line,this.originalVoiced):undefined
   if(line)this.hooks.input(line)
   this.checkSpeech?.()
  } else if(frame.type==='session.output_transcript.delta'&&(this.take||this.reply)){
   check(typeof frame.delta==='string')
   const speaker=this.reply??this.take!
   speaker.transcript(frame.delta,typeof frame.start_ms==='number'?frame.start_ms:undefined,typeof frame.end_ms==='number'?frame.end_ms:undefined)
  } else if(frame.type==='session.output_audio.delta'&&(this.take||this.reply)){
   check(typeof frame.delta==='string'&&frame.delta.length<64000)
   const data=Buffer.from(frame.delta,'base64')
   check(data.length>0&&data.length%2===0)
   const speaker=this.reply??this.take!
   speaker.audio(data)
  } else if(frame.type==='error'||frame.type==='session.closed'){
   this.hooks.fail('unavailable')
  }
 }
 private drainInput() {
  this.inputTimer=undefined
  if(this.closing)return
  // A complete website hold can span 24 seconds. Keep only a short
  // lead on the provider's real-time audio clock, including after a
  // slow connection or delayed timer. The rest remains interruptible.
  while(this.queue.length){
   const now=performance.now()
   const ahead=this.sentThrough-now
   if(ahead>=1600){
    this.inputTimer=setTimeout(()=>this.drainInput(),Math.ceil(ahead-1440))
    return
   }
   const chunk=this.queue.shift()!
   if(this.reply?.active&&peak(chunk)>=200)this.reply.interrupt()
   this.sentThrough=Math.max(now,this.sentThrough)+chunk.length/bytesPerMs
   this.send({type:'session.input_audio.append',audio:chunk.toString('base64')})
  }
  if(this.released)this.flush()
 }
 append(chunk:Buffer) {
  if(this.released||this.closing||!this.capturing)return
  this.backup?.audio.push(chunk)
  this.inputMs+=chunk.length/bytesPerMs
  if(peak(chunk)>=200){
   this.originalVoiced=this.lastVoiced=this.inputMs
   if(this.reply?.active)this.reply.interrupt()
  }
  this.queue.push(chunk)
  if(this.ready&&!this.inputTimer)this.drainInput()
 }
 release() {
  if(this.released||this.closing)return
  this.released=true
  // Only the hosted, already released recording is here in full before
  // the provider starts. Never edit an in-flight stream or the backup.
  if(!this.ready&&this.lastVoiced)this.shortenPauses()
  if(this.ready&&!this.queue.length)this.flush()
 }
 private shortenPauses(){
  // Website frames are 40 ms. Only whole frames below the quiet speech
  // threshold qualify. Retain 120 ms at the edges and 160 ms on each
  // side of a long pause. Preserve breaths, soft words and the last packet.
  const parts=this.queue,frame=40*bytesPerMs
  const quiet=(b:Buffer)=>b.length===frame&&peak(b)<=8
  const kept:Buffer[]=[]
  for(let i=0;i<parts.length;){
   if(!quiet(parts[i])){kept.push(parts[i++]);continue}
   const start=i
   while(i<parts.length&&quiet(parts[i]))i++
   const left=start===0?0:i===parts.length?3:4
   const right=i===parts.length?0:start===0?3:4
   if(i-start<left+right+4)kept.push(...parts.slice(start,i))
   else kept.push(...parts.slice(start,start+left),...parts.slice(i-right,i))
  }
  if(kept.length===parts.length)return
  this.queue=kept
  // Match deltas against the shortened provider clock. The original
  // speech duration still determines how long a correction might take.
  this.inputMs=this.lastVoiced=0
  for(const part of kept){
   this.inputMs+=part.length/bytesPerMs
   if(peak(part)>=200)this.lastVoiced=this.inputMs
  }
 }
 private dropBackup(){
  this.backup?.job?.abort()
  this.backup=undefined
 }
 // Use only a complete, deliberately released hold. The first real input
 // delta retires the backup, so two transcripts can never be spliced.
 private recover(){
  const backup=this.backup
  if(!backup||backup.job||!this.lastVoiced)return
  const job=backup.job=new AbortController()
  const pcm=Buffer.concat(backup.audio)
  backup.audio=[]
  void backup.read(pcm,job.signal).then(words=>{
   if(!job.signal.aborted&&words&&words.length<=maxLine&&hasWords(words)){
    backup.line=transcriptText(words)
    this.checkSpeech?.()
   }
  }).catch(()=>{}).finally(()=>pcm.fill(0))
 }
 private flush() {
  this.reply?.release()
  // Silence is generated locally, never captured after key-up.
  this.send(endOfSpeech)
  const releasedAt=Math.max(performance.now(),this.sentThrough)
  const trailing=this.inputMs-this.lastVoiced
  const inspect=()=>{
   clearTimeout(this.listenTimer)
   if(this.closing||this.finished)return
   const now=performance.now(),elapsed=now-releasedAt
   if(elapsed>=startRecoveryMs)this.recover()
   const line=hasWords(this.heard)?transcriptText(this.heard):''
   const local=elapsed>=acceptRecoveryMs&&!line?this.backup?.line:undefined
   const missing=this.lastVoiced-this.receivedThrough
   const sinceDelta=now-this.lastHeard
   // A late first clause can land after the release timer has already
   // elapsed. Unless its timestamp accounts for the tail, give a longer
   // utterance time for a reversal measured from that clause itself.
   const uncertain=line&&this.originalVoiced>shortAnswerMs&&(!this.timedInput||missing>200)
   // sentThrough can be in the future. Once the provider has already
   // transcribed the end, wait for quiet since the latest words instead.
   let delay=this.timedSentence?sentenceQuietMs-sinceDelta:settleDelay(line,elapsed,sinceDelta,trailing,missing)
   // A late fragment can outlast the audio clock without qualifying for
   // the fast path. Check it only when it would otherwise be committed.
   if(!uncertain&&line&&delay<=0&&sinceDelta<correctionQuietMs)
    this.correctionNeeded??=needsCorrectionTime(this.view,line,this.originalVoiced)
   if(uncertain||this.correctionNeeded)delay=Math.max(delay,correctionQuietMs-sinceDelta)
   if(local||delay<=0){
    this.finished=true
    this.recovered=!!local
    this.dropBackup()
    const words=local||line
    if(words&&this.lastVoiced>0)this.hooks.final(words)
    else if(this.reply?.active)this.hooks.final('')
    else this.hooks.fail('silent')
    if(this.speakerEnded)this.hooks.end()
    return
   }
   // A late fragment may be the start of a correction. If the transcript
   // never stabilizes, request a retry instead of committing that prefix.
   if(elapsed>=transcriptLimitMs){
    this.finished=true
    this.dropBackup()
    if(this.reply?.active){
     this.hooks.final('')
     if(this.speakerEnded)this.hooks.end()
    }else this.hooks.fail('silent')
    return
   }
   // New transcript fragments and local fallback completion wake this
   // directly. Otherwise sleep until the next real decision boundary.
   // All original correction and trailing-speech allowances still apply.
   const recovery=!line&&this.backup&&this.lastVoiced&&elapsed<startRecoveryMs?startRecoveryMs:
    !line&&this.backup?.line&&elapsed<acceptRecoveryMs?acceptRecoveryMs:transcriptLimitMs
   this.listenTimer=setTimeout(inspect,Math.max(1,Math.ceil(Math.min(delay,recovery-elapsed))))
  }
  this.checkSpeech=inspect
  inspect()
 }
 // The console is the only authority on a vote, released digit or switch.
 // Send that result on the existing connection, without another model call.
 confirm(words:string,announce:boolean){
  if(!this.reply||this.closing||this.requested)return
  // If Live missed the whole question, voice the simulation's confirmed
  // reply on the same connection instead of asking it to guess the subject.
  if(this.recovered)announce=true
  // The bridge has buffered a premature take and will accept it only
  // if it matches the committed result. Do not mix a new take into it.
  if(this.reply.active)return
  this.requested=diction(clean(words,500).replace(/[<>]/g,''))
  if(announce){
   this.reply=undefined
   this.take=new Take(this.requested,this.hooks)
   this.send({type:'session.commentary.append',delegation_id:null,
    content:'Control room result. Speak this once exactly, without introduction: '+this.requested})
  }else this.send({type:'session.instructions.append',delegation_id:null,
    content:'The control room cleared this conversation. Respond to the caller now in your own words.'})
 }
 addHint(words:string){
  if(!this.reply||this.closing)return
  this.reply=undefined
  this.requested=diction(words)
  this.take=new Take(this.requested,this.hooks)
  this.send({type:'session.commentary.append',delegation_id:null,
   content:'Control room result. Now say only these exact words, once: '+this.requested})
 }
 say(line:string,current?:Scene) {
  if(this.requested||this.take||this.closing)return
  this.requested=diction(clean(line,500).replace(/[<>]/g,''))
  // A silent speaker can have connected before the vote or apology.
  // Direct the performance from the state that authorized this line.
  if(current){
   const performance=direction(current)
   if(performance!==this.initialDirection)this.revisedDirection=performance
  }
  if(this.ready)this.direct()
 }
 private direct() {
  this.take=new Take(this.requested,this.hooks)
  // A short blank input also wakes a session for typed input and wire calls.
  if(!this.capturing)this.send(typedWake)
  if(this.revisedDirection)this.send({type:'session.instructions.append',delegation_id:null,
   content:'Private performance direction for the next line. '+this.revisedDirection+' Stay silent until <say> arrives.'})
  this.send({type:'session.commentary.append',delegation_id:null,
   content:'Read the following exactly, without an introduction or explanation: <say>'+this.requested+'</say>'})
  this.deadline=setTimeout(()=>this.hooks.fail('unavailable'),20800)
 }
 close() {
  if(this.closing)return
  this.dropBackup()
  this.queue=[]
  clearTimeout(this.inputTimer)
  clearTimeout(this.deadline)
  clearTimeout(this.listenTimer)
  this.checkSpeech=undefined
  if(this.ready)this.send({type:'session.close'})
  this.closing=true
  if(this.ws.readyState===WebSocket.OPEN){
   this.ws.close()
   setTimeout(()=>this.ws.terminate(),650).unref()
  } else this.ws.terminate()
 }
}
