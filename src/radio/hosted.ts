import {capability,retryDelay} from './network.ts'
import {phraseId,phrases} from '../../shared/radio/phrases.ts'
import {hz,holdSeconds,maxLine,maxReplyBytes,path,protocol,type ClientMessage,type ServerMessage,type Fault} from '../../shared/radio/wire.ts'
import type {Agent} from '../../shared/site.ts'

// Share approved character audio across replays in this page only. Input,
// typed text, transcripts and device narration never enter this cache.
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

// One push to talk, not an open stream. The only audio upload follows a
// completed release. A cue or text exchange only sends authored line IDs.
export class HostedLink {
 private abort=new AbortController()
 private parts:ArrayBuffer[]=[]
 private bytes=0
 private closed=false
 private released=false
 private audible=false
 private sink:(event:ServerMessage|ArrayBuffer)=>void
 private device:()=>void
 private limited:(delay:number)=>void
 constructor(sink:(event:ServerMessage|ArrayBuffer)=>void,device:()=>void,limited:(delay:number)=>void=()=>{}){
  this.sink=sink
  this.device=device
  this.limited=limited
 }
 private emit(event:ServerMessage|ArrayBuffer){if(!this.closed)this.sink(event)}
 private fail(reason:Fault){this.emit({type:'error',reason})}
 private async post(body:string|ArrayBuffer){
  const deadline=AbortSignal.any([this.abort.signal,AbortSignal.timeout(12000)])
  // WebKit applies the document's no-referrer policy to the Origin
  // header on same-origin POSTs. Send only our own origin on this route.
  const send=()=>fetch(path,{method:'POST',mode:'same-origin',credentials:'same-origin',referrerPolicy:'strict-origin',cache:'no-store',redirect:'error',
   signal:deadline,
   headers:{'X-Kestrel-Radio':protocol,'Content-Type':typeof body==='string'?'application/json':'application/octet-stream'},body})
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
  if(!this.closed)this.device()
  this.emit({type:'done'})
 }
 private async recognize(){
  if(this.released)return
  this.released=true
  if(this.bytes<hz*.2){this.fail('silent');return}
  const buffer=new Uint8Array(this.bytes)
  let at=0
  for(const packet of this.parts){buffer.set(new Uint8Array(packet),at);at+=packet.byteLength}
  this.parts=[]
  try{
   const response=await this.post(buffer.buffer)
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
   if(this.bytes>holdSeconds*hz*2){this.fail('length');return}
   this.parts.push(msg)
   return
  }
  if('audible' in msg)this.audible=msg.audible
  switch(msg.type){
   case 'voice':return
   case 'release':void this.recognize();return
   case 'text':queueMicrotask(()=>this.result(msg.words));return
   case 'cue':
    this.emit({type:'stream'})
    void this.perform(msg.scene.id,msg.words)
    return
   case 'confirm':{
    const {id,history}=msg.scene
    const reply=history.at(-1)
    // Wait for the caller to publish the committed reply before playback.
    queueMicrotask(()=>void this.perform(id,reply?.speaker===id?reply.body:''))
   }
  }
 }
 close(){
  this.closed=true
  this.parts=[]
  this.abort.abort()
 }
}
