import {LiveTurn} from './live-turn.ts'
import {packVoice} from '../../shared/radio/pcm.ts'
import {capability,retryDelay} from './network.ts'
import {phraseId,phrases} from '../../shared/radio/phrases.ts'
import {hz,holdSeconds,maxLine,maxReplyBytes,path,protocol,type ClientMessage,type Start,type ServerMessage,type Fault} from '../../shared/radio/wire.ts'
import type {Agent} from '../../shared/site.ts'

// The fallback transition belongs to the local player, not the server.
export type HostedEvent=ServerMessage|{type:'fallback';stage:'recognition'|'playback'}

// Share approved character audio across replays in this page only. Input,
// typed text and transcripts never enter this cache.
const recordings=new Map<string,ArrayBuffer>()
let stored=0
const budget=8*1024*1024
function remember(key:string,pcm:ArrayBuffer){
 stored-=recordings.get(key)?.byteLength??0
 recordings.delete(key)
 recordings.set(key,pcm)
 stored+=pcm.byteLength
 while(stored>budget||recordings.size>48){
  const oldest=recordings.keys().next().value!
  stored-=recordings.get(oldest)!.byteLength
  recordings.delete(oldest)
 }
}

// Stream held voice in real time while Talk is held, overlapping setup and
// transcription with speech. Keep the original PCM locally until release so
// an unprocessed socket failure can still fall back cleanly to backup speech.
export class HostedLink {
 private abort=new AbortController()
 private parts:ArrayBuffer[]=[]
 private bytes=0
 private closed=false
 private released=false
 private audible=false
 private useLive:boolean
 private turn?:LiveTurn
 private confirmed?:{actor:Agent;line:string}
 private mode:'idle'|'opening'|'stream'|'batch'|'backup'|'limit'='idle'
 private releaseScene?:Start['scene']
 private rawPcm?:ArrayBuffer
 get streaming(){return !!this.turn}
 private sink:(event:HostedEvent|ArrayBuffer)=>void
 private limited:(delay:number)=>void
 constructor(sink:(event:HostedEvent|ArrayBuffer)=>void,limited:(delay:number)=>void=()=>{},live=false){
  this.useLive=live
  this.sink=sink
  this.limited=limited
 }
 private emit(event:HostedEvent|ArrayBuffer){if(!this.closed)this.sink(event)}
 private fail(reason:Fault){this.emit({type:'error',reason})}
 private sendPcm(turn:LiveTurn,buf:ArrayBuffer){
  if(buf.byteLength<=1920){turn.send(buf);return}
  const view=new Uint8Array(buf)
  for(let i=0;i<view.byteLength&&this.turn===turn;i+=1920)
   turn.send(view.slice(i,Math.min(i+1920,view.byteLength)).buffer)
 }
 private async post(body:string|ArrayBuffer,live=false){
  const deadline=AbortSignal.any([this.abort.signal,AbortSignal.timeout(12000)])
  // WebKit applies the document's no-referrer policy to the Origin
  // header on same-origin POSTs. Send only our own origin on this route.
  const send=()=>fetch(path,{method:'POST',mode:'same-origin',credentials:'same-origin',referrerPolicy:'strict-origin',cache:'no-store',redirect:'error',
   signal:deadline,
   headers:{'X-Kestrel-Radio':protocol,...live?{'X-Kestrel-Live':'1'}:{},'Content-Type':typeof body==='string'?'application/json':'application/octet-stream'},body})
  let response=await send()
  // Only retry a refusal before processing. An ambiguous timeout or a
  // disconnect could be a completed turn and is never replayed.
  if(response.status===401){
   const fresh=await capability(false,deadline)
   if(fresh?.online===false&&fresh.limited&&!this.closed){
    this.limited(fresh.retry)
    return new Response(null,{status:429})
   }
   if(fresh?.online&&fresh.hosted&&!this.closed)response=await send()
  }
  if(response.status===503&&await response.clone().json().then(x=>x.reason==='busy',()=>false)){
   await new Promise(resolve=>setTimeout(resolve,200+Math.random()*250))
   if(!this.closed&&!deadline.aborted)response=await send()
  }
  if(response.status===429&&!this.closed)this.limited(retryDelay(response)||60000)
  return response
 }
 private makeFallback(start:Start,pcm?:ArrayBuffer){
  return (reason:Fault,submitted=false,played=false)=>{
   if(this.closed)return
   this.turn=undefined
   if(start.type==='voice'&&!this.released){
    this.mode=reason==='limit'?'limit':'backup'
    return
   }
   // A committed turn is never replayed. If the actor failed before
   // audio, the approved game line can still use its local recording.
   if(played){this.fail('unavailable');return}
   const confirmed=this.confirmed
   const raw=pcm??this.rawPcm
   if(confirmed){
    this.emit({type:'fallback',stage:'playback'})
    void this.perform(confirmed.actor,confirmed.line)
   }else if(start.type==='cue'){
    this.emit({type:'stream'})
    this.emit({type:'fallback',stage:'playback'})
    void this.perform(start.scene.id,start.words)
   }else if(start.type==='text')this.result(start.words)
   else if(!submitted&&raw&&reason!=='limit'){
    this.emit({type:'fallback',stage:'recognition'})
    void this.recognize(raw)
   }
   else this.fail(reason)
  }
 }
 private useBatch(){
  // Old servers only accept a signed, complete recording. A cancelled
  // hold never reaches this path's upload, even if headers arrived late.
  this.mode='batch'
  if(this.releaseScene&&this.rawPcm)
   void this.open({type:'voice',scene:this.releaseScene,audible:true,duplex:true},this.rawPcm)
 }
 private async open(start:Start,pcm?:ArrayBuffer){
  const holding=start.type==='voice'&&!pcm
  // Stay in opening until the entire grant is decoded. Key-up may happen
  // between the response headers and body, or before the socket is ready.
  if(holding)this.mode='opening'
  const fallback=this.makeFallback(start,pcm)
  try{
   const response=await this.post(JSON.stringify({actor:start.scene.id,kind:start.type,bytes:pcm?.byteLength??0}),true)
   if(this.closed)return
   if(response.status===429){fallback('limit');return}
   if(holding&&response.status===400){this.useBatch();return}
   if(!response.ok){fallback('offline');return}
   const {ticket,encoding,stream}=await response.json()
   if(this.closed)return
   if(typeof ticket!=='string'||!/^[-.\w]{60,200}$/.test(ticket)){fallback('offline');return}
   if(holding&&stream!==true){this.useBatch();return}
   const packed=pcm&&encoding==='delta16-v1'?packVoice(pcm):undefined
   const request:Start=packed&&start.type==='voice'?{...start,encoding:'delta16-v1'}:start
   const turn=this.turn=new LiveTurn(ticket,request,packed??pcm,event=>{
    if(!(event instanceof ArrayBuffer)&&event.type==='result')this.rawPcm=undefined
    this.emit(event)
   },fallback)
   if(holding){
    this.mode='stream'
    if(this.releaseScene&&this.rawPcm){
     this.sendPcm(turn,this.rawPcm)
     if(this.turn===turn)turn.send({type:'release',scene:this.releaseScene})
    }else for(const part of this.parts){
     if(this.turn!==turn)break
     this.sendPcm(turn,part)
    }
   }
  }catch{fallback('offline')}
 }
 private async perform(actor:Agent,line:string){
  if(this.closed)return
  if(!this.audible||!line){this.emit({type:'done'});return}
  try{
   const keys=await Promise.all(phrases(line).map(phraseId))
   if(this.closed)return
   const key=actor+':'+keys.join(',')
   const cached=recordings.get(key)
   if(cached){
    remember(key,cached)
    this.emit(cached)
    this.emit({type:'done'})
    return
   }
   const response=keys.length<=10?await this.post(JSON.stringify({actor,keys})):undefined
   if(response?.status===200&&response.headers.get('content-type')==='application/octet-stream'){
    const pcm=await response.arrayBuffer()
    if(this.closed)return
    if(pcm.byteLength>0&&!(pcm.byteLength%2)&&pcm.byteLength<=maxReplyBytes){
     remember(key,pcm)
     this.emit(pcm)
     this.emit({type:'done'})
     return
    }
   }
  }catch{/* The decision was already made. Never replay it. */}
  // The complete, approved caption remains available without OS narration.
  this.emit({type:'done'})
 }
 private release(scene:Start['scene']){
  if(this.released)return
  this.released=true
  this.releaseScene=scene
  if(this.bytes<hz*.2){
   this.fail('silent')
   this.close()
   return
  }
  const buffer=new Uint8Array(this.bytes)
  let at=0
  for(const packet of this.parts){buffer.set(new Uint8Array(packet),at);at+=packet.byteLength}
  this.parts=[]
  this.rawPcm=buffer.buffer
  if(this.turn){
   this.turn.send({type:'release',scene})
   return
  }
  if(this.mode==='opening')return
  if(this.mode==='limit'){this.fail('limit');return}
  if(this.mode==='batch'){this.useBatch();return}
  if(this.mode==='backup')this.emit({type:'fallback',stage:'recognition'})
  void this.recognize(this.rawPcm)
 }
 private async recognize(pcm:ArrayBuffer){
  try{
   const response=await this.post(pcm)
   if(response.status!==200){
    if(response.status===503&&await response.json().then(x=>x.reason==='busy',()=>false)){this.fail('busy');return}
    this.fail(response.status===429?'limit':response.status===422?'silent':response.status===413?'length':'offline')
    return
   }
   const {words}=await response.json()
   if(typeof words!=='string'||!words.trim()||words.length>maxLine){this.fail('silent');return}
   this.result(words)
  }catch{this.fail('offline')}
 }
 private result(words:string){
  this.emit({type:'stream'})
  this.emit({type:'result',words})
 }
 send(msg:ClientMessage|ArrayBuffer){
  if(this.closed)return
  if(msg instanceof ArrayBuffer){
   if(this.released||!msg.byteLength||msg.byteLength%2)return
   this.bytes+=msg.byteLength
   if(this.bytes>holdSeconds*hz*2){this.fail('length');this.close();return}
   this.parts.push(msg)
   if(this.turn)this.sendPcm(this.turn,msg)
   return
  }
  if('audible' in msg)this.audible=msg.audible
  if((msg.type==='text'||msg.type==='cue')&&msg.audible&&this.useLive){
   void this.open(msg)
   return
  }
  switch(msg.type){
   case 'voice':
    if(this.useLive&&this.audible&&!this.released&&this.mode==='idle')void this.open(msg)
    return
   case 'release':this.release(msg.scene);return
   case 'text':queueMicrotask(()=>this.result(msg.words));return
   case 'cue':
    this.emit({type:'stream'})
    void this.perform(msg.scene.id,msg.words)
    return
   case 'confirm':{
    const {id,history}=msg.scene
    const reply=history.at(-1)
    if(this.turn){
     if(reply?.speaker===id)this.confirmed={actor:id,line:reply.body}
     this.turn.confirm(msg)
     return
    }
    // Wait for the caller to publish the committed reply before playback.
    queueMicrotask(()=>void this.perform(id,reply?.speaker===id?reply.body:''))
   }
  }
 }
 close(){
  this.closed=true
  this.turn?.close()
  this.turn=undefined
  this.confirmed=undefined
  this.releaseScene=undefined
  this.rawPcm=undefined
  this.parts=[]
  this.abort.abort()
 }
}
