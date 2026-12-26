import WebSocket, {type RawData} from 'ws'
import {holdSeconds,hz,maxLine,type Start,type Fault,type Result,type ServerMessage} from '../shared/radio/wire.ts'
import {check,choice,object,parseScene,preview,words} from './context.ts'
import {Live,SpeechStart,type LiveHooks,type Performance} from './live.ts'
import {readLine} from './reading.ts'
import type {Scene} from '../shared/radio/scene.ts'
import {LIMIT} from '../shared/story/protocol.ts'
import {directRequest,onInstruments} from './direct.ts'
import {keepLocal} from '../shared/radio/turn.ts'
import {localReading,sharedFiles} from '../shared/story/interpret.ts'

export interface Backend {
 read:(scene:Scene,line:string,signal:AbortSignal)=>Promise<Result>
 live:(scene:Scene,capture:boolean,hooks:LiveHooks)=>Performance
}

export function backend(key:string):Backend {
 return {
  read:(scene,line,signal)=>readLine(key,scene,line,signal),
  live:(scene,capture,hooks)=>Live.connect(key,scene,capture,hooks),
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
 begin(stop:()=>void,expires=Infinity) {
  const now=performance.now()
  this.recent=this.recent.filter(t=>now-t<60000)
  if(!this.available||expires<=now)return 'limit' as const
  if(this.active||this.recent.length>=24)return 'busy' as const
  this.recent.push(now)
  this.calls++
  this.active=true
  const timer=setTimeout(stop,Math.min(56000,this.duration-this.used,expires-now))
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
 if(type==='voice') return {type,scene,audible}
 const body=words(raw.words,type==='cue'?400:maxLine)
 if (type==='cue') {
  // A cue must already be an authored entry on this character's radio.
  check(audible && script(body) && scene.history.some(h=>
   h.body===body && h.speaker===scene.id && (h.via==='wire'||h.via==='relay')))
  return {type,scene,audible,words:body}
 }
 return {type,scene,audible,words:body}
}

// Leave time to return a complete line and apply it on the game's clock.
// For speech, account for the final transcription after the key was released.
export function readingWindow(t:number,elapsedMs:number) {
 const remaining=(LIMIT-t)*1000-Math.max(0,elapsedMs)
 return remaining<3000?0:Math.min(5200,Math.floor(remaining-750))
}

export function bridge(ws:WebSocket,model:Backend,budget:Budget) {
 let session:Start|undefined
 let live:Performance|undefined
 let opening:SpeechStart|undefined
 let lease:(()=>void)|undefined
 let phase:'init'|'capturing'|'released'|'reading'|'awaiting'|'playing'|'closed'='init'
 let reading:Result|undefined
 let heard=''
 let bytes=0, packets=0, started=0, released=0
 const controller=new AbortController()
 const closed=()=>phase==='closed'
 function send(msg:ServerMessage|Buffer) {
  if(ws.readyState!==WebSocket.OPEN||closed())return
  if(ws.bufferedAmount>512*1024){cleanup();ws.terminate();return}
  ws.send(Buffer.isBuffer(msg)?msg:JSON.stringify(msg))
 }
 function cleanup() {
  if(closed())return
  phase='closed'
  clearTimeout(deadline)
  controller.abort()
  live?.close()
  live=undefined
  opening=undefined
  lease?.()
 }
 function finish(reason?:Fault) {
  if(closed())return
  send(reason?{type:'error',reason}:{type:'done'})
  cleanup()
  ws.close(1000)
  setTimeout(()=>ws.terminate(),900).unref()
 }
 let deadline=setTimeout(()=>finish('invalid'),3500)
 function limit(ms:number) {
  clearTimeout(deadline)
  deadline=setTimeout(()=>finish('unavailable'),ms)
 }
 // A voice turn can finish the vote and then lose the actor before a
 // single sample reaches the radio. Retire that take and read only the
 // committed reply on a fresh, separately metered, output-only session.
 let unheard:{v:Scene;line:string;at:number}|undefined
 let take=0
 function hooks():LiveHooks {
  const id=++take
  const current=()=>id===take&&!closed()
  return {
   input:line=>{if(current())send({type:'input',words:line})},
   final:line=>{if(current()&&phase==='released')void classify(line)},
   output:line=>{if(current())send({type:'output',words:line})},
   audio:chunk=>{
    if(!current())return
    unheard=undefined
    send(chunk)
   },
   fail:reason=>{
    if(!current())return
    if(reason==='unavailable'&&phase==='playing'&&unheard&&
       performance.now()-unheard.at<4500&&ws.readyState===WebSocket.OPEN){
     const {v,line}=unheard
     unheard=undefined
     // Invalidate callbacks before closing, including a synchronous
     // close event or a late transcript from the failed session.
     const next=hooks()
     live?.close()
     live=undefined
     lease?.()
     const grant=budget.begin(()=>finish('limit'),started+56000)
     if(typeof grant!=='string'){
      lease=grant
      try{
       live=model.live(v,false,next)
       live.say(line,v)
       return
      }catch{ /* The written answer remains on the original channel. */ }
     }
    }
    finish(reason)
   },
   end:()=>{if(current())finish()}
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
   // The simulation owns the distinction between discussing a promise
   // and taking it back. The actor can perform the resulting answer directly.
   const current=preview(session.scene),id=session.scene.id
   const local=localReading(current,id,line)
   const window=keepLocal(line,local,undefined,id)||directRequest(id,line,local)||onInstruments(current,id,line,local)?0:
    readingWindow(session.scene.t,session.type==='voice'?performance.now()-released:0)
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
  if(session.type==='voice')unheard={v,line,at:performance.now()}
  live??=model.live(v,false,hooks())
  live.say(line,v)
 }
 function start(frame:unknown) {
  session=parseStart(frame)
  started=performance.now()
  const grant=budget.begin(()=>finish('limit'))
  if(typeof grant==='string'){finish(grant);return}
  lease=grant
  if(session.type==='voice') {
   phase='capturing'
   limit((holdSeconds+3)*1000)
   opening=new SpeechStart()
  } else if(session.type==='cue')perform(session.scene,session.words)
  else void classify(session.words)
 }
 function receive(data:RawData,binary:boolean) {
  if(closed())return
  if(binary){
   check(phase==='capturing' && Buffer.isBuffer(data) && data.length>0 && !(data.length%2) && data.length<=hz/2)
   bytes+=data.length
   packets++
   const duration=bytes/(hz*2)
   check(duration<=holdSeconds+.3 && duration<=3+(performance.now()-started)/1000 && packets<1800)
   if(live)live.append(data)
   else{
    const beginning=opening!.append(data)
    if(beginning){
     opening=undefined
     live=model.live(session!.scene,true,hooks())
     for(const chunk of beginning)live.append(chunk)
    }
   }
   return
  }
  const raw=object(JSON.parse(data.toString()))
  if(phase==='init'){start(raw);return}
  if(phase==='capturing'&&raw.type==='release') {
   if(!live){finish('silent');return}
   // Capture can outlast a room transition or a real switch operation.
   // Read the instruments at key-up while keeping the same private channel.
   const v=parseScene(raw.scene)
   check(session?.type==='voice' && session.scene.seed===v.seed && session.scene.id===v.id)
   check(session.scene.turns===v.turns && session.scene.t<=v.t)
   session.scene=v
   phase='released'
   released=performance.now()
   limit(9400)
   live.release()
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
  try { receive(data,binary) }
  catch { finish('invalid') }
 })
 ws.on('close',cleanup)
 ws.on('error',cleanup)
 return cleanup
}
