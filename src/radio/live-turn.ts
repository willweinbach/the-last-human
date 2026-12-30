import {maxMessage,maxPcmBytes,protocol,type ClientMessage,type Fault,type ServerMessage,type Start} from '../../shared/radio/wire.ts'

// Connect for a single voice, text or cue turn. Voice turns stream PCM live
// while Talk is held (overlapping setup and transcription with speech) or
// upload one packed frame when talking to an older non-streaming server.
export class LiveTurn {
 private ws:WebSocket
 private submitted=false
 private closed=false
 private gotSound=false
 private confirmed=false
 private pending:(ArrayBuffer|string)[]=[]
 private timer:ReturnType<typeof setTimeout>
 private failed:(reason:Fault,submitted:boolean,gotSound:boolean)=>void
 constructor(ticket:string,start:Start,pcm:ArrayBuffer|undefined,
   sink:(event:ServerMessage|ArrayBuffer)=>void,
   failed:(reason:Fault,submitted:boolean,gotSound:boolean)=>void){
  this.failed=failed
  const url=new URL('/api/live',location.href)
  url.protocol=location.protocol==='https:'?'wss:':'ws:'
  const socket=this.ws=new WebSocket(url,[protocol,ticket])
  socket.binaryType='arraybuffer'
  this.timer=setTimeout(()=>this.fail('offline'),6000)
  socket.onopen=()=>{
   clearTimeout(this.timer)
   if(this.closed){socket.close();return}
   if(socket.protocol!==protocol){this.fail('offline');return}
   try{
    socket.send(JSON.stringify(start))
    if(pcm){
     socket.send(pcm)
     this.submitted=true
     pcm=undefined
    }else{
     for(const item of this.pending){
      if(this.closed||socket.readyState!==WebSocket.OPEN){this.fail('offline');return}
      socket.send(item)
      if(typeof item==='string')this.submitted=true
     }
     this.pending=[]
    }
   }catch{this.fail('offline')}
  }
  let acknowledged=false
  socket.onmessage=event=>{
   if(this.closed)return
   if(event.data instanceof ArrayBuffer){
    if(!event.data.byteLength||event.data.byteLength%2||event.data.byteLength>maxPcmBytes){this.fail('invalid');return}
    this.gotSound=acknowledged=true
    sink(event.data)
    return
   }
   if(typeof event.data!=='string'||event.data.length>maxMessage){this.fail('invalid');return}
   let msg:ServerMessage
   try{msg=JSON.parse(event.data)}catch{this.fail('invalid');return}
   if(!msg||typeof msg.type!=='string'||'words' in msg&&(typeof msg.words!=='string'||msg.words.length>950)){
    this.fail('invalid');return
   }
   if(msg.type==='error'){
    // A generic close can race with a completed decision. Only a first
    // message explicitly rejecting an unprocessed hold permits fallback.
    if(start.type==='voice'&&!acknowledged&&msg.reason==='unavailable'&&msg.unprocessed===true)this.submitted=false
    this.fail(msg.reason)
    return
   }
   acknowledged=true
   if(msg.type==='done'){
    // A provider can end cleanly after text alone. Only an approved
    // line can use the recorded backup. Never retry the player's turn
    // or repeat even the start of a reply they have already heard.
    if(!this.gotSound&&(this.confirmed||start.type==='cue')){this.fail('unavailable');return}
    this.close()
   }
   sink(msg)
  }
  socket.onerror=socket.onclose=()=>this.fail('offline')
 }
 private fail(reason:Fault){
  if(this.closed)return
  this.close()
  this.failed(reason,this.submitted,this.gotSound)
 }
 send(data:ArrayBuffer|Extract<ClientMessage,{type:'release'}>){
  if(this.closed)return
  const packet=data instanceof ArrayBuffer?data:JSON.stringify(data)
  if(this.ws.readyState===WebSocket.OPEN){
   if(this.ws.bufferedAmount>256000){this.fail('offline');return}
   try{
    this.ws.send(packet)
    if(typeof packet==='string')this.submitted=true
   }catch{this.fail('offline')}
  }else if(this.ws.readyState===WebSocket.CONNECTING&&this.pending.length<700){
   this.pending.push(packet)
  }else this.fail('offline')
 }
 confirm(msg:Extract<ClientMessage,{type:'confirm'}>){
  if(this.closed)return
  this.confirmed=msg.scene.history.at(-1)?.speaker===msg.scene.id
  if(this.ws.readyState!==WebSocket.OPEN){this.fail('offline');return}
  try{this.ws.send(JSON.stringify(msg))}catch{this.fail('offline')}
 }
 close(){
  if(this.closed)return
  this.closed=true
  this.pending=[]
  clearTimeout(this.timer)
  if(this.ws.readyState===WebSocket.OPEN||this.ws.readyState===WebSocket.CONNECTING)this.ws.close()
 }
}
