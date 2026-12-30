import {maxMessage,maxPcmBytes,protocol,type ClientMessage,type Fault,type ServerMessage,type Start} from '../../shared/radio/wire.ts'

// Connect only for a submitted turn. The URL carries neither credentials nor
// player data. A capability grants a single robot, kind and byte count.
export class LiveTurn {
 private ws:WebSocket
 private submitted=false
 private closed=false
 private gotSound=false
 private confirmed=false
 private timer:ReturnType<typeof setTimeout>
 constructor(ticket:string,start:Start,pcm:ArrayBuffer|undefined,
   sink:(event:ServerMessage|ArrayBuffer)=>void,
   failed:(reason:Fault,submitted:boolean,gotSound:boolean)=>void){
  const url=new URL('/api/live',location.href)
  url.protocol=location.protocol==='https:'?'wss:':'ws:'
  const socket=this.ws=new WebSocket(url,[protocol,ticket])
  socket.binaryType='arraybuffer'
  const fail=(reason:Fault)=>{
   if(this.closed)return
   this.close()
   failed(reason,this.submitted,this.gotSound)
  }
  this.timer=setTimeout(()=>fail('offline'),6000)
  socket.onopen=()=>{
   clearTimeout(this.timer)
   if(this.closed){socket.close();return}
   if(socket.protocol!==protocol){fail('offline');return}
   try{
    socket.send(JSON.stringify(start))
    this.submitted=true
    if(pcm)socket.send(pcm)
    pcm=undefined
   }catch{fail('offline')}
  }
  let acknowledged=false
  socket.onmessage=event=>{
   if(this.closed)return
   if(event.data instanceof ArrayBuffer){
    if(!event.data.byteLength||event.data.byteLength%2||event.data.byteLength>maxPcmBytes){fail('invalid');return}
    this.gotSound=acknowledged=true
    sink(event.data)
    return
   }
   if(typeof event.data!=='string'||event.data.length>maxMessage){fail('invalid');return}
   let msg:ServerMessage
   try{msg=JSON.parse(event.data)}catch{fail('invalid');return}
   if(!msg||typeof msg.type!=='string'||'words' in msg&&(typeof msg.words!=='string'||msg.words.length>950)){
    fail('invalid');return
   }
   if(msg.type==='error'){
    // A generic close can race with a completed decision. Only a first
    // message explicitly rejecting an unprocessed hold permits fallback.
    if(start.type==='voice'&&!acknowledged&&msg.reason==='unavailable'&&msg.unprocessed===true)this.submitted=false
    fail(msg.reason)
    return
   }
   acknowledged=true
   if(msg.type==='done'){
    // A provider can end cleanly after text alone. Only an approved
    // line can use the recorded backup. Never retry the player's turn
    // or repeat even the start of a reply they have already heard.
    if(!this.gotSound&&(this.confirmed||start.type==='cue')){fail('unavailable');return}
    this.close()
   }
   sink(msg)
  }
  socket.onerror=socket.onclose=()=>fail('offline')
 }
 confirm(msg:Extract<ClientMessage,{type:'confirm'}>){
  if(this.closed||this.ws.readyState!==WebSocket.OPEN)return
  this.confirmed=msg.scene.history.at(-1)?.speaker===msg.scene.id
  this.ws.send(JSON.stringify(msg))
 }
 close(){
  if(this.closed)return
  this.closed=true
  clearTimeout(this.timer)
  if(this.ws.readyState===WebSocket.OPEN)this.ws.close()
 }
}
