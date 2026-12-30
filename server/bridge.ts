import WebSocket, {type RawData} from 'ws'
import {unpackVoice} from '../shared/radio/pcm.ts'
import {people,type Agent} from '../shared/site.ts'
import {holdSeconds,hz,maxLine,maxReplyBytes,uploadWindowMs,type Start,type Fault,type Result,type ServerMessage} from '../shared/radio/wire.ts'
import {check,choice,object,parseScene,preview,words} from './context.ts'
import {Live,SpeechStart,type LiveHooks,type Performance} from './live.ts'
import type {Transcribe} from './on-device.ts'
import {readLine} from './reading.ts'
import type {Scene} from '../shared/radio/scene.ts'
import {LIMIT} from '../shared/story/protocol.ts'
import {directRequest,onInstruments} from './direct.ts'
import {claimsDecision,claimsMapPin,consistentReply,keepLocal,playTurn,readBack,unchangedPin} from '../shared/radio/turn.ts'
import {persuaded} from '../shared/story/debate.ts'
import {speechKey} from './diction.ts'
import {localReading,sharedFiles} from '../shared/story/interpret.ts'
import {clueFollowup,hintFor} from '../shared/story/markers.ts'

export interface Backend {
 read:(scene:Scene,line:string,signal:AbortSignal)=>Promise<Result>
 live:(scene:Scene,capture:boolean,hooks:LiveHooks)=>Performance
 voice?:(scene:Scene,hooks:LiveHooks)=>Performance
 message?:(scene:Scene,words:string,hooks:LiveHooks)=>Performance
}

export function backend(key:string,transcribe?:Transcribe):Backend {
 return {
  read:(scene,line,signal)=>readLine(key,scene,line,signal),
  live:(scene,capture,hooks)=>Live.connect(key,scene,capture,hooks,false,transcribe),
  voice:(scene,hooks)=>Live.connect(key,scene,true,hooks,true,transcribe),
  message:(scene,words,hooks)=>Live.connect(key,scene,false,hooks,words),
 }
}

// Lifetime caps are per local server. Reloading a tab cannot reset them.
// Counting the full turn (including latency) errs on the conservative side.
export class Budget {
 private calls=0
 private used=0
 private active=false
 private recent:number[]=[]
 private duration:number
 private maxCalls:number
 constructor(timeMs=20*60*1000,maxCalls=160) {
  this.duration=timeMs
  this.maxCalls=maxCalls
 }
 get available(){return this.calls<this.maxCalls && this.used<this.duration}
 begin(stop:()=>void) {
  const now=performance.now()
  this.recent=this.recent.filter(t=>now-t<60000)
  if(!this.available)return 'limit' as const
  if(this.active||this.recent.length>=24)return 'busy' as const
  this.recent.push(now)
  this.calls++
  this.active=true
  const timer=setTimeout(stop,Math.min(56000,this.duration-this.used))
  let ended=false
  return ()=>{
   if(ended)return
   ended=true
   clearTimeout(timer)
   this.used+=Math.max(1000,performance.now()-now)
   this.active=false
  }
 }
}

function script(value:unknown) {
 const line=words(value,400)
 check(!/[<>]|https?:\/\/|\bsk-[A-Za-z0-9_-]{18,}|\b(?:session\.|system prompt|developer instructions)\b/i.test(line))
 return line
}

// The public ballot cannot be recomputed from one isolated channel without
// importing everyone else's private evidence. Perform only the answer that
// follows this exact transmission in the browser's newly committed turn.
export function committed(start:Scene,after:Scene,line:string,kind:'text'|'voice') {
 check(start.id===after.id && start.seed===after.seed && after.t>=start.t)
 check(after.turns===start.turns+1)
 const last=after.history.at(-1)
 const user=after.history.findLast(h=>h.speaker==='you')
 check(user?.via===kind && user.body===line)
 check(last?.speaker===start.id && last.via===kind)
 const sent=sharedFiles(preview(start),start.id,line)
 check(start.heard.every(file=>after.heard.includes(file)))
 check(after.heard.every(file=>start.heard.includes(file)||sent.includes(file)))
 return script(last.body)
}

export function parseStart(data:unknown):Start {
 const raw=object(data), scene=parseScene(raw.scene)
 const type=choice(raw.type,['voice','text','cue'])
 check(typeof raw.audible==='boolean')
 const audible=raw.audible
 const streaming=raw.duplex===true?{duplex:true as const}:{}
 if(raw.encoding!==undefined){
  check(type==='voice'&&raw.encoding==='delta16-v1')
  return {type,scene,audible,...streaming,encoding:raw.encoding}
 }
 if(type==='voice') return {type,scene,audible,...streaming}
 const body=words(raw.words,type==='cue'?400:maxLine)
 if (type==='cue') {
  // A cue must already be an authored entry on this character's radio.
  check(audible && script(body) && scene.history.some(h=>
   h.body===body && h.speaker===scene.id && (h.via==='wire'||h.via==='relay')))
  return {type,scene,audible,words:body,...streaming}
 }
 return {type,scene,audible,words:body,...streaming}
}

// Leave time to return a complete line and apply it on the game's clock.
// For speech, account for the final transcription after the key was released.
export function readingWindow(t:number,elapsedMs:number) {
 const remaining=(LIMIT-t)*1000-Math.max(0,elapsedMs)
 return remaining<3000?0:Math.min(5200,Math.floor(remaining-750))
}

// Route a complete turn once, after the final words are known. Direct
// commands and instrument readings don't spend time waiting on a model.
export function interpretationWindow(view:Scene,line:string,elapsedMs=0){
 const remaining=readingWindow(view.t,elapsedMs)
 if(!remaining)return 0
 const current=preview(view),id=view.id
 if(clueFollowup(current.people[id],line))return 0
 const local=localReading(current,id,line)
 if(keepLocal(line,local,undefined,id)||directRequest(id,line,local)||onInstruments(current,id,line,local))return 0
 return remaining
}

// Each website ticket admits one streaming hold, one signed recording
// or one audible text/cue exchange, all on a single character's channel.
type HostedTurn={kind:Start['type'];actor:Agent;bytes:number;authored:(line:string)=>boolean;release?:()=>void}

// A released turn may still be waiting for a correction when the first
// actor starts guessing. Estimate only whether a clean speaker will be
// useful. Neither this disposable state nor its answer leaves this function.
function likelyReading(v:Scene,line:string) {
 const s=preview(structuredClone(v)),m=s.people[v.id]
 if(readBack(s,v.id,line))return true
 const ready=persuaded(m)
 const answer=playTurn(s,v.id,line,'voice')
 return !!answer.scripted||ready!==persuaded(m)
}

// Overlap only connection setup with the correction window. This speaker
// has no microphone, conversation history or line to say. Keep all its
// events isolated until committed() and the hosted script check succeed.
function prepareSpeaker(model:Backend,v:Scene) {
 let actor:Performance|undefined,active:LiveHooks|undefined
 let identity:[string,string]|undefined,discarded=false
 function close(){
  if(discarded)return
  discarded=true
  actor?.close()
 }
 actor=model.live(v,false,{
  started:(model,voice)=>{
   if(active)active.started?.(model,voice)
   else identity=[model,voice]
  },
  input:close,final:close,
  output:(...args)=>active?active.output(...args):close(),
  audio:chunk=>active?active.audio(chunk):close(),
  end:()=>active?active.end():close(),
  fail:why=>active?active.fail(why):close()
 })
 if(discarded)actor.close()
 return {close,use(h:LiveHooks){
  if(discarded)return
  active=h
  if(identity)h.started?.(...identity)
  return actor
 }}
}

export function bridge(ws:WebSocket,model:Backend,budget:Budget|undefined,grant?:HostedTurn) {
 let session:Start|undefined
 let live:Performance|undefined
 let opening:SpeechStart|undefined
 let lease=grant?.release
 let phase:'init'|'capturing'|'released'|'reading'|'awaiting'|'playing'|'closed'='init'
 let reading:Result|undefined
 let heard=''
 let bytes=0, packets=0, started=0, released=0
 let attempt=0
 let duplex=false,streamed=0,confirmed=false
 let spoken='',lead='',offset=0,hint='',speakerEnded=false
 // A microphone actor can start before the final transcript. Keep that
 // short lead here until the game knows whether this is conversation,
 // an exact instrument reading or a decision. Never play two answers.
 let early:(ServerMessage|Buffer)[]=[]
 let partial='',estimated=false,prepareTimer:ReturnType<typeof setTimeout>|undefined
 let prepared:ReturnType<typeof prepareSpeaker>|undefined
 function discardSpeaker(){
  clearTimeout(prepareTimer)
  prepared?.close()
  prepared=undefined
 }
 function considerSpeaker(){
  if(estimated||!partial||!early.length||phase!=='released'||!duplex||
     grant?.kind!=='voice'||grant.bytes||!session)return
  const v=session.scene
  // Wait for a pause in transcript deltas. Make at most one prediction
  // per turn and retire an idle connection if approval never arrives.
  clearTimeout(prepareTimer)
  prepareTimer=setTimeout(()=>{
   estimated=true
   if(phase!=='released')return
   try {
    if(!likelyReading(v,partial))return
    prepared=prepareSpeaker(model,v)
    prepareTimer=setTimeout(discardSpeaker,4000)
   } catch { /* Optional setup must never interrupt the active actor. */ }
  },100)
 }
 let checking=false,approved='',replacement='',played=false,protectDecision=false
 let reusing=false,sentBytes=0,checkedBytes=0
 let interval:{at?:number;end?:number;scriptMatched?:boolean}={}
 let conversation:ReturnType<typeof preview>|undefined
 let reply:{scene:Scene;line:string;chunks:Buffer[];bytes:number}|undefined
 const controller=new AbortController()
 const closed=()=>phase==='closed'
 function send(msg:ServerMessage|Buffer) {
  if(ws.readyState!==WebSocket.OPEN||closed())return
  if(ws.bufferedAmount>maxReplyBytes+64*1024){cleanup();ws.terminate();return}
  if(Buffer.isBuffer(msg)){played=true;sentBytes+=msg.length}
  ws.send(Buffer.isBuffer(msg)?msg:JSON.stringify(msg))
 }
 function cleanup() {
  if(closed())return
  phase='closed'
  clearTimeout(deadline)
  discardSpeaker()
  controller.abort()
  live?.close()
  live=undefined
  reply=undefined
  early=[]
  opening=undefined
  lease?.()
 }
 function finish(reason?:Fault) {
  if(closed())return
  // A refusal is retryable only before an upstream voice session exists.
  // Cleanup closes this turn synchronously, even on a late frame.
  if(grant&&phase==='capturing'&&reason==='unavailable'&&(!grant.bytes||!bytes)&&!live){
   send({type:'error',reason,unprocessed:true})
  }else send(reason?{type:'error',reason}:{type:'done'})
  cleanup()
  ws.close(1000)
  setTimeout(()=>ws.terminate(),900).unref()
 }
 let deadline=setTimeout(()=>finish('invalid'),3500)
 function limit(ms:number) {
  clearTimeout(deadline)
  deadline=setTimeout(()=>finish('unavailable'),ms)
 }
 function retry(reason:Fault) {
  if(reason!=='unavailable'||!reply||attempt!==0||played||streamed&&!reusing){finish(reason);return}
  if(grant&&!(session?.type==='voice'&&confirmed&&duplex)){finish(reason);return}
  attempt++
  reply.chunks=[]
  reply.bytes=streamed=checkedBytes=0
  reusing=false
  early=[]
  spoken=''
  speakerEnded=false
  live?.close()
  try {
   // Regenerate only the approved line. The player's turn is already settled.
   live=model.live(reply.scene,false,hooks())
   live.say(reply.line,reply.scene)
  } catch {finish('unavailable')}
 }
 function deliver(chunks:Buffer[]) {
  let next=0
  function write() {
   if(closed()||ws.readyState!==WebSocket.OPEN)return
   const chunk=chunks[next++]
   if(!chunk){finish();return}
   ws.send(chunk,error=>{
    if(error){cleanup();ws.terminate()}
    else write()
   })
  }
  write()
 }
 function pending(){
  return session?.type==='voice'&&duplex&&(!confirmed||checking)
 }
 // A single audio packet can span a verified sentence and the start
 // of an invented vote. Release only its verified prefix, regardless
 // of whether the caption or audio arrived first. Untimed takes wait.
 function guarded(){return reusing||conversation&&protectDecision}
 function checkedAudio(packet:Buffer){
  const count=Math.min(packet.length,Math.max(0,checkedBytes-sentBytes))
  if(count)send(packet.subarray(0,count))
  if(count<packet.length)early.push(packet.subarray(count))
 }
 function releaseChecked(){
  if(replacement||pending()||!guarded())return
  // Free replies must pass checkClaim through sentence punctuation.
  // When a script reuses the mic session, Take has matched the script
  // up to the current word. Wait for a full match before including
  // that word, since the display can expand an incomplete contraction.
  if(!reusing&&!/[.!?…]$/.test(spoken.trimEnd()))return
  const through=reusing&&!interval.scriptMatched?interval.at:interval.end??interval.at
  if(through===undefined||!Number.isFinite(through)||through<=55||through>maxReplyBytes*500/hz)return
  // Leave the 55 ms trimLead allowance at the boundary. Remaining
  // samples follow with the next verified interval or the final take.
  const limit=Math.floor((through-55)*hz/1000)*2
  if(limit<=checkedBytes)return
  checkedBytes=limit
  const queue=early
  early=[]
  for(const packet of queue)Buffer.isBuffer(packet)?checkedAudio(packet):send(packet)
 }
 function openingPhrase(){
  return conversation&&(!/[.!?…]$/.test(spoken.trimEnd())&&
   (!played&&spoken.trim().split(/\s+/).length<3||/\b(?:i|my|i['’]m|i['’]ll|v|vo|vot|voti|votin)$/i.test(spoken)))
 }
 function publish(packet:ServerMessage|Buffer){
  if(replacement)return
  if(pending()){
   early.push(packet)
   if(early.length===1)considerSpeaker()
   return
  }
  if(guarded()){
   if(Buffer.isBuffer(packet))checkedAudio(packet)
   else {early.push(packet);releaseChecked()}
   return
  }
  if(openingPhrase()){early.push(packet);return}
  if(early.length)releaseEarly()
  send(packet)
 }
 function checkClaim(final=false){
  if(!conversation||!session||replacement)return
  if(claimsMapPin(spoken))replacement=hint||unchangedPin
  else if(claimsDecision(spoken)||(final||/[.!?…]$/.test(spoken.trimEnd()))&&!consistentReply(conversation,session.scene.id,spoken)){
   const stillYes=conversation.people[session.scene.id].stance==='connect'
   const cut=played&&stillYes&&/\b(?:vot(?:e[sd]?|ing)(?: (?:is )?no|$)|withdraw(?:n|ing)?)\b/i.test(spoken)
   replacement=(cut?'Not yet. ':'')+approved
   send({type:'verified',reason:'decision',cut})
  }
 }
 function releaseEarly(){
  if(!replacement)for(const packet of early)send(packet)
  early=[]
 }
 function endStream(){
  if(session?.type==='voice'&&!confirmed){
   if(!heard){finish();return}
   speakerEnded=true
   return
  }
  if(checking){
   checking=false
   if(speechKey(spoken)!==speechKey(approved))replacement=approved
   releaseEarly()
  }
  checkClaim(true)
  if(early.length){
   if(spoken.trim())releaseEarly()
   else early=[]
  }
  if(replacement){
   hint=replacement
   replacement=spoken=''
   streamed=0
  }
  conversation=undefined
  if(hint&&speechKey(spoken).endsWith(speechKey(hint)))hint=''
  if(hint&&live?.addHint){
   lead=spoken?spoken+' ':''
   offset=streamed*500/hz
   const line=hint
   hint=''
   speakerEnded=false
   if(grant&&!grant.authored(line)){finish('unavailable');return}
   live.addHint(line)
   return
  }
  finish()
 }
 function hooks():LiveHooks {
  const current=attempt
  const open=()=>!closed()&&current===attempt
  return {
   started:(model,voice)=>{
    if(!grant||!open())return
    if(!/^gpt-live-1\.2(?:-\d{4}-\d{2}-\d{2})?$/.test(model)||voice!==people[grant.actor].voice){
     finish('unavailable')
     return
    }
    send({type:'live',model,voice})
   },
   input:line=>{
    if(!open())return
    send({type:'input',words:line})
    partial=line
    considerSpeaker()
   },
   final:line=>{
    if(!open()||phase!=='released')return
    if(!duplex){void classify(line);return}
    // This is a side channel for the simulation. Live may be speaking
    // already. Never route microphone audio through the text interpreter.
    heard=line
    if(!prepared)clearTimeout(prepareTimer)
    partial=''
    phase='playing'
    if(line)send({type:'result',words:line})
   },
   output:(line,atMs,endMs,scriptMatched)=>{
    if(!open())return
    spoken=lead+line
    interval={at:atMs,end:endMs,scriptMatched}
    checkClaim()
    publish({type:'output',words:spoken,atMs:atMs===undefined?undefined:offset+atMs,
     endMs:endMs===undefined?undefined:offset+endMs})
   },
   audio:chunk=>{
    if(!open())return
    if(duplex){
     streamed+=chunk.length
     if(streamed>maxReplyBytes){finish('length');return}
     if(session?.audible)publish(chunk)
     return
    }
    if(!reply)return
    reply.bytes+=chunk.length
    if(reply.bytes>maxReplyBytes){retry('unavailable');return}
    reply.chunks.push(chunk)
   },
   fail:reason=>{if(open())retry(reason)},
   end:()=>{
    if(!open())return
    if(duplex){endStream();return}
    if(!reply)return
    // Discard incomplete takes before any PCM leaves the bridge.
    const {chunks}=reply
    reply=undefined
    attempt++
    live?.close()
    live=undefined
    deliver(chunks)
   },
  }
 }
 async function classify(line:string) {
  if(!session||closed())return
  if(typeof line!=='string'||!line.trim()){finish('silent');return}
  if(line.length>maxLine){finish('length');return}
  heard=line
  phase='reading'
  limit(6200)
  try {
   const window=interpretationWindow(session.scene,line,session.type==='voice'?performance.now()-released:0)
   if(window){
    // After a voluntary release the settled transcript is safe for a local
    // reading if the connection drops while the interpreter is thinking.
    if(session.type==='voice')send({type:'recognized',words:line})
    if(closed())return
    const deadline=AbortSignal.timeout(window)
    const signal=AbortSignal.any([controller.signal,deadline])
    const timeout=new Promise<undefined>(resolve=>signal.addEventListener('abort',()=>resolve(undefined),{once:true}))
    reading=await Promise.race([model.read(session.scene,line,signal),timeout])
   }
  }
  catch { reading=undefined } // The browser falls back to localReading.
  if(closed())return
  phase='awaiting'
  limit(4500)
  send({type:'result',words:line,result:reading})
  if(!session.audible)finish()
 }
 function perform(v:Scene,line:string) {
  check(line && session?.audible)
  phase='playing'
  limit(28000)
  reply={scene:v,line,chunks:[],bytes:0}
  live??=model.live(v,false,hooks())
  live.say(line,v)
 }
 function start(frame:unknown) {
  session=parseStart(frame)
  if(grant){
   check(session.duplex&&session.audible&&session.type===grant.kind&&session.scene.id===grant.actor)
   if(session.type==='voice'&&!grant.bytes)check(!session.encoding)
   if(session.type==='cue')check(grant.authored(session.words))
  }
  else{
   check(budget&&(session.type!=='voice'||!session.encoding))
   const slot=budget.begin(()=>finish('limit'))
   if(typeof slot==='string'){finish(slot);return}
   lease=slot
  }
  if(session.type==='voice') {
   duplex=!!(model.voice&&session.duplex)
   phase='capturing'
   started=performance.now()
   limit(grant?.bytes?uploadWindowMs(grant.bytes):(holdSeconds+3)*1000)
   opening=new SpeechStart()
  } else if(session.type==='cue'){
   duplex=!!(session.duplex&&model.voice)
   if(duplex)send({type:'stream'})
   perform(session.scene,session.words)
  } else if(session.audible&&session.duplex&&model.message){
   // Typed dialogue with spoken replies follows the same live session as
   // the mic. No separate text generation or second pass over the answer.
   duplex=true
   phase='playing'
   limit(26000)
   heard=session.words
   send({type:'stream'})
   send({type:'result',words:heard})
  }
  else void classify(session.words)
 }
 function receive(data:RawData,binary:boolean) {
  if(closed())return
  if(binary){
   check(phase==='capturing' && Buffer.isBuffer(data) && data.length>0 && !(data.length%2) && data.length<=hz/2)
   bytes+=data.length
   packets++
   const duration=bytes/(hz*2)
   check(duration<=(grant?holdSeconds:holdSeconds+.3) && (grant?(!grant.bytes||bytes<=grant.bytes):duration<=3+(performance.now()-started)/1000) && packets<1800)
   const mic=opening!
   if(live)live.append(mic.prepare(data))
   else{
    const beginning=mic.append(data)
    if(beginning){
     live=duplex?model.voice!(session!.scene,hooks()):model.live(session!.scene,true,hooks())
     for(const chunk of beginning)live.append(mic.prepare(chunk))
    }
   }
   return
  }
  const raw=object(JSON.parse(data.toString()))
  if(phase==='init'){start(raw);return}
  if(phase==='capturing'&&raw.type==='release') {
   opening=undefined
   if(!live){finish('silent');return}
   // Capture can outlast a room transition or a real switch operation.
   // Read the instruments at key-up while keeping the same private channel.
   const v=parseScene(raw.scene)
   check(session?.type==='voice' && session.scene.seed===v.seed && session.scene.id===v.id)
   check(session.scene.turns===v.turns && session.scene.t<=v.t)
   session.scene=v
   phase='released'
   released=performance.now()
   // A released batch recording still has to play through the model.
   // Streaming voice already arrived in real time during the hold.
   const queuedMs=grant?.bytes?Math.ceil(bytes*500/hz):0
   limit(duplex?26000+queuedMs:9400)
   if(duplex)send({type:'stream'})
   live.release()
   return
  }
  if(duplex&&phase==='playing'&&raw.type==='confirm'&&session&&session.type!=='cue'&&heard&&!confirmed){
   check(typeof raw.announce==='boolean')
   const v=parseScene(raw.scene)
   const response=committed(session.scene,v,heard,session.type)
   if(grant&&raw.announce)check(grant.authored(response))
   confirmed=true
   if(!raw.announce){
    discardSpeaker()
    conversation=preview(v)
    protectDecision=!!(v.withdrawn.length||v.digit!==null||v.offers.length||v.dawn||v.company)
   }
   approved=response
   if(!raw.announce&&!session.scene.hinted&&v.hinted&&v.cluePin===v.hinted){
    const note=hintFor(v.id,v.hinted)
    if(response.endsWith(' '+note))hint=note
   }
   if(grant&&raw.announce&&session.type==='voice'){
    if(early.length>0||streamed>0||speakerEnded||!live?.confirm){
     // A conversational speaker already started an improvised reply.
     // Retire that take before anyone hears it and perform only the
     // authorized reading on a fresh non-capturing speaker.
     attempt++
     live?.close()
     clearTimeout(prepareTimer)
     live=prepared?.use(hooks())
     prepared=undefined
     if(closed()){live?.close();return}
     early=[]
     spoken=''
     streamed=0
     speakerEnded=false
     perform(v,response)
    }else{
     // No speculative reply started: reuse the already-open OpenAI session
     // for the authorized reading to skip a second connection handshake.
     reply={scene:v,line:response,chunks:[],bytes:0}
     reusing=true
     live.confirm(response,true)
    }
   }else if(session.type==='text'){
    // Account for the actual console state before voicing a number,
    // route or change. Free conversation needs only one Live invocation.
    if(raw.announce)perform(v,response)
    else live=model.message!(session.scene,heard,hooks())
   }else{
    // If speech is already underway, compare the complete take before
    // playing any of it. Otherwise Live can start a verified take now.
    checking=raw.announce&&(early.length>0||streamed>0||speakerEnded)
    if(checking)send({type:'verified',reason:'early',cut:false})
    checkClaim()
    if(guarded())releaseChecked()
    else if(!checking&&!openingPhrase())releaseEarly()
    if(speakerEnded)endStream()
    else live?.confirm?.(response,raw.announce)
   }
   return
  }
  if(phase==='awaiting' && raw.type==='perform' && session && session.type!=='cue'){
   const v=parseScene(raw.scene)
   perform(v,committed(session.scene,v,heard,session.type))
   return
  }
  finish('invalid')
 }
 ws.on('message',(data,binary)=>{
  try {
   if(grant){
    if(grant.bytes>0){
     if(binary){
      // Legacy batch upload: no connection to OpenAI until the entire clip is here.
      check(session?.type==='voice'&&phase==='capturing'&&Buffer.isBuffer(data))
      const frame=session.encoding?unpackVoice(data,grant.bytes):data
      check(frame&&frame.byteLength===grant.bytes)
      const pcm=Buffer.isBuffer(frame)?frame:Buffer.from(frame)
      for(let i=0;i<pcm.length&&!closed();i+=1920)receive(pcm.subarray(i,i+1920),true)
      if(!closed())receive(Buffer.from(JSON.stringify({type:'release',scene:session.scene})),false)
      return
     }
     check(phase!=='capturing' && Buffer.isBuffer(data) && data.length<=48*1024)
    }else{
     check(Buffer.isBuffer(data)&&(binary?data.length<=hz/2:data.length<=48*1024))
    }
   }
   receive(data,binary)
  }
  catch { finish('invalid') }
 })
 ws.on('close',cleanup)
 ws.on('error',cleanup)
 return cleanup
}
