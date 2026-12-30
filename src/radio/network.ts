import {path,protocol,maxMessage,maxPcmBytes,type ClientMessage,type ServerMessage} from '../../shared/radio/wire.ts'

export function retryDelay(response:Response){
 const seconds=Number(response.headers.get('retry-after'))
 return seconds>0&&seconds<=900?seconds*1000:0
}

export async function capability(connect:boolean,signal?:AbortSignal) {
 const headers:Record<string,string>={'X-Kestrel-Radio':protocol}
 if(connect)headers['X-Kestrel-Connect']='1'
 const response=await fetch(path,{
  method:'GET',mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',priority:'high',headers,
  signal:signal?AbortSignal.any([signal,AbortSignal.timeout(3200)]):AbortSignal.timeout(3200)
 })
 // A gateway can return a bare 429 before the radio sends its JSON.
 if(response.status===429)return {online:false as const,retry:retryDelay(response)||60000,limited:true}
 if(!response.ok||!response.headers.get('content-type')?.startsWith('application/json'))return
 const data=await response.json()
 if(data?.online===true)return {online:true as const,token:data.token as string|undefined,hosted:data.transport==='speech-v1',live:data.live==='gpt-live-1.2'}
 if(data?.online===false)return {online:false as const,retry:retryDelay(response),limited:data.reason==='limit'&&retryDelay(response)>0}
}
// Only an explicit local response rules voice out. A failed probe should
// leave an operator a way to try again without opening a microphone.
export async function voiceStatus(signal?:AbortSignal) {
 try{return (await capability(false,signal))?.online}
 catch{return undefined}
}
export async function available(signal?:AbortSignal) {
 return (await voiceStatus(signal))===true
}

export class Link {
 private socket?:WebSocket
 private closed=false
 private abort=new AbortController()
 private pending:(ArrayBuffer|string)[]=[]
 private sink:(event:ServerMessage|ArrayBuffer)=>void

 constructor(onMessage:(event:ServerMessage|ArrayBuffer)=>void) {
  this.sink=onMessage
  void this.open().catch(()=>this.fail())
 }
 private fail() {
  if(this.closed)return
  this.close()
  this.sink({type:'error',reason:'offline'})
 }
 private async open(){
  const ticket=await capability(true,this.abort.signal)
  if(this.closed)return
  if(!ticket?.online||ticket.hosted||!ticket.token){this.fail();return}
  const url=new URL(path,location.href)
  url.protocol=location.protocol==='https:'?'wss:':'ws:'
  const ws=this.socket=new WebSocket(url,[protocol,ticket.token])
  ws.binaryType='arraybuffer'
  ws.onopen=()=>{
   if(this.closed){ws.close();return}
   if(ws.protocol!==protocol){this.fail();return}
   for(const item of this.pending)ws.send(item)
   this.pending=[]
  }
  ws.onmessage=event=>{
   if(this.closed)return
   try {
    if(event.data instanceof ArrayBuffer){
     if(!event.data.byteLength||event.data.byteLength%2||event.data.byteLength>maxPcmBytes)throw new Error('PCM')
     this.sink(event.data)
    } else {
     if(typeof event.data!=='string'||event.data.length>maxMessage)throw new Error('Frame')
     const msg:ServerMessage=JSON.parse(event.data)
     if(!msg||typeof msg.type!=='string')throw new Error('Message')
     if('words' in msg && (typeof msg.words!=='string'||msg.words.length>950))throw new Error('Text')
     if(msg.type==='done'||msg.type==='error')this.close()
     this.sink(msg)
    }
   } catch { this.fail() }
  }
  ws.onerror=ws.onclose=()=>this.fail()
 }
 send(data:ClientMessage|ArrayBuffer) {
  if(this.closed)return
  const packet=data instanceof ArrayBuffer?data:JSON.stringify(data)
  if(this.socket?.readyState===WebSocket.OPEN){
   if(this.socket.bufferedAmount>192000){this.fail();return}
   this.socket.send(packet)
  } else if(this.pending.length<160)this.pending.push(packet)
  else this.fail()
 }
 close() {
  if(this.closed)return
  this.closed=true
  this.pending=[]
  this.abort.abort()
  // A connecting socket has sent no words or audio. Close on open so WebKit
  // does not turn a deliberate interruption into a failed handshake.
  if(this.socket?.readyState===WebSocket.OPEN)this.socket.close()
 }
}
