import {clamp} from '../../shared/site.ts'
import {hz} from '../../shared/radio/wire.ts'

export interface Capture {
 release:()=>Promise<void>
 stop:()=>void
}
export function level(buf:ArrayBuffer) {
 const data=new Int16Array(buf)
 let sum=0
 for(let i=0;i<data.length;i+=4)sum+=(data[i]/32768)**2
 return clamp(Math.sqrt(sum*4/Math.max(1,data.length))*5.5)
}

async function callBytes(url:URL,signal:AbortSignal,priority:RequestPriority='high') {
 const response=await fetch(url,{mode:'same-origin',credentials:'omit',redirect:'error',priority,signal})
 if(response.ok&&!signal.aborted)return response.arrayBuffer()
}
type Call = {
 controller:AbortController
 bytes:Promise<ArrayBuffer|undefined>
 decoded?:Promise<AudioBuffer|undefined>
}

export class Headset {
 private context?:AudioContext
 private worklet?:Promise<void>
 private volume=1
 private bus?:GainNode
 private meter?:AnalyserNode
 private samples=new Float32Array(1024)
 private queue=new Set<AudioBufferSourceNode>()
 private until=0
 private disposed=false
 private requesting=false
 private unconfirmed=0
 private approvedWith?:PermissionState|'unknown'
 private prepared=new Map<string,Call>()

 async enable() {
  if(this.disposed)return false
  try {
   if(this.holding)return this.ready
   this.context??=new AudioContext({latencyHint:'interactive'})
   if(this.context.audioWorklet)void this.prepareCapture(this.context).catch(()=>{})
   if(this.context.state!=='running'){
    // Some browsers leave resume pending when playback is not permitted.
    // Keep typed dialogue and captions usable in that case.
    let timer:ReturnType<typeof setTimeout>|undefined
    try {
     await Promise.race([this.context.resume(),new Promise<void>(r=>{timer=setTimeout(r,1400)})])
    } finally {clearTimeout(timer)}
   }
   return this.ready
  } catch {return false}
 }
 private frozen=false
 private holding=false
 private transition=0
 private unlocked=false
 private wakeUntil=0
 holdLine(hidden:boolean){
  const ctx=this.context
  if(!ctx||this.disposed||ctx.state==='closed'||this.holding===hidden)return
  this.holding=hidden
  const ticket=++this.transition
  // The game can advance while resume() is still resolving. Keep the
  // suspended playhead valid through that first frame, including a quick
  // pause / resume / pause sequence or a tab returning during the outro.
  this.frozen=true
  void (hidden?ctx.suspend():ctx.resume()).then(()=>{
   if(ticket===this.transition)this.frozen=hidden
  },()=>{
   if(ticket===this.transition){
    this.frozen=false
    this.holding=false
   }
  })
 }
 get ready(){
  if(this.disposed)return false
  if(this.context?.state==='running'){
   this.unlocked=true
   this.wakeUntil=0
   return true
  }
  return this.frozen&&this.context?.state==='suspended'
 }
 // A device route change can suspend the audio clock for a few frames.
 // Keep scheduling on that frozen clock once it has actually played. A
 // blocked first start, microphone capture and an explicit pause never
 // use this grace period. A dead device still falls back to the caption.
 get outputReady(){
  if(this.ready)return true
  if(!this.unlocked||this.disposed||this.holding||!this.context||this.context.state==='closed')return false
  const now=performance.now()
  if(!this.wakeUntil){
   this.wakeUntil=now+1200
   this.recoverOutput()
  }
  return now<this.wakeUntil
 }
 recoverOutput(){
  const ctx=this.context
  if(!this.disposed&&!this.holding&&!this.frozen&&ctx&&ctx.state!=='running'&&ctx.state!=='closed')
   void ctx.resume().catch(()=>{})
 }
 get waitingForInput(){return this.requesting}
 get playing(){return this.queue.size>0&&this.outputReady}
 get canDecode(){return this.outputReady&&typeof this.context?.decodeAudioData==='function'}
 private requestCall(url:URL,priority:RequestPriority) {
  const existing=this.prepared.get(url.href)
  if(existing)return existing
  const controller=new AbortController()
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])
  const bytes=callBytes(url,signal,priority).catch(()=>{
   // If connectivity returns before the cue, allow the normal request.
   if(this.prepared.get(url.href)?.controller===controller)this.prepared.delete(url.href)
   return undefined
  })
  const call:Call={controller,bytes}
  this.prepared.set(url.href,call)
  return call
 }
 // The shorter question follows the film. Also fetch the compressed
 // skip take, but never wait on it unless the player actually skips.
 prepareCall(url:URL,alternate?:URL) {
  if(this.disposed||typeof AbortSignal.any!=='function'||typeof AbortSignal.timeout!=='function')return
  for(const [href,call] of this.prepared)if(href!==url.href&&href!==alternate?.href){
   call.controller.abort()
   this.prepared.delete(href)
  }
  this.requestCall(url,'high')
  if(alternate)this.requestCall(alternate,'low')
 }
 // Decoding does not schedule sound, start a session or request input.
 // Playback below consumes the same promise even if the player skips
 // while a decode is pending.
 async readyCall(url:URL) {
  const ctx=this.context,call=this.prepared.get(url.href)
  if(!call||!ctx||!ctx.decodeAudioData||this.disposed)return
  call.decoded??=call.bytes.then(data=>{
   if(data&&!this.disposed&&!call.controller.signal.aborted)return ctx.decodeAudioData(data)
  }).catch(()=>undefined)
  await call.decoded
 }
 discardCall() {
  for(const call of this.prepared.values())call.controller.abort()
  this.prepared.clear()
 }
 // Recorded calls and live speech share the playhead, meter, volume and
 // pause controls. Never resume audio or open the microphone for a clip.
 async playCall(url:URL,cancel:AbortSignal) {
  const ctx=this.context
  const prepared=this.prepared.get(url.href)
  this.prepared.delete(url.href)
  this.discardCall()
  if(!ctx||!this.canDecode||cancel.aborted){
   prepared?.controller.abort()
   return false
  }
  try{
   const signal=AbortSignal.any([cancel,AbortSignal.timeout(2400)])
   const stopped=new Promise<undefined>(resolve=>signal.addEventListener('abort',()=>{
    prepared?.controller.abort()
    resolve(undefined)
   },{once:true}))
   // Decoding itself is not cancelable. Bound the wait and discard any
   // audio that arrives after a retune, a hold or a change to mute.
   const decoded=prepared?.decoded??(prepared?.bytes??callBytes(url,signal)).then(data=>{
    if(data&&!signal.aborted)return ctx.decodeAudioData(data)
   })
   const audio=await Promise.race([decoded,stopped])
   if(signal.aborted||!this.outputReady||!audio?.duration)return false
   return this.schedule(ctx,audio)
  }catch{return false}
 }
 private scheduled=0
 get playedMs(){
  // Counting scheduled samples keeps captions still during a network gap.
  if(!this.context||!this.scheduled)return
  return (this.scheduled-Math.max(0,this.until-this.context.currentTime))*1000
 }
 // Measure the waveform actually reaching the player, independently of
 // network packet timing. This drives the in-world speaker's light.
 get signal() {
  if(!this.meter||!this.playing)return 0
  this.meter.getFloatTimeDomainData(this.samples)
  let sum=0
  for(let i=0;i<this.samples.length;i+=4)sum+=this.samples[i]**2
  return clamp(Math.sqrt(sum*4/this.samples.length)*6)
 }
 setVolume(value:number) {
  this.volume=Number.isFinite(value)?clamp(value):1
  if(this.bus&&this.context)this.bus.gain.setTargetAtTime(this.volume,this.context.currentTime,.01)
 }
 playback(bytes:ArrayBuffer) {
  const ctx=this.context
  if(!ctx||!this.outputReady||!bytes.byteLength||bytes.byteLength%2)return false
  const samples=new Int16Array(bytes)
  const audio=ctx.createBuffer(1,samples.length,hz)
  const channel=audio.getChannelData(0)
  for(let i=0;i<samples.length;i++)channel[i]=samples[i]/32768
  return this.schedule(ctx,audio)
 }
 private schedule(ctx:AudioContext,audio:AudioBuffer) {
  if(!this.bus) {
   const high=ctx.createBiquadFilter()
   high.type='highpass'
   high.frequency.value=72
   high.Q.value=.55
   this.bus=ctx.createGain()
   this.bus.gain.value=this.volume
   this.meter=ctx.createAnalyser()
   this.meter.fftSize=this.samples.length
   this.bus.connect(high).connect(this.meter).connect(ctx.destination)
  }
  const source=ctx.createBufferSource()
  source.buffer=audio
  source.connect(this.bus)
  this.queue.add(source)
  source.onended=()=>{
   this.queue.delete(source)
   source.disconnect()
  }
  // A complete line can start immediately. Give small streaming packets
  // a short cushion against uneven arrivals, once per run, never per packet.
  const lead=audio.duration<.15 ? .064 : .012
  const start=this.until>ctx.currentTime?this.until:ctx.currentTime+lead
  this.until=start+audio.duration
  this.scheduled+=audio.duration
  source.start(start)
  return true
 }
 silence() {
  const ctx=this.context, bus=this.bus, meter=this.meter
  if(bus&&ctx) {
   const at=ctx.currentTime
   bus.gain.cancelScheduledValues(at)
   bus.gain.setTargetAtTime(0,at,.003)
   for(const src of this.queue)src.stop(at+.014)
   setTimeout(()=>{bus.disconnect();meter?.disconnect()},35)
  }
  this.queue.clear()
  this.bus=undefined
  this.meter=undefined
  this.until=0
  this.scheduled=0
 }
 // Browsers can leave permission pending indefinitely. Detach the canceled
 // hold immediately, suppress duplicate prompts and close a late grant.
 private prepareCapture(ctx:AudioContext) {
  return this.worklet??=ctx.audioWorklet.addModule(new URL('./capture.js?no-inline',import.meta.url)).catch(error=>{
   this.worklet=undefined
   throw error
  })
 }
 private requestInput(signal:AbortSignal,settled?:(retryVoice:boolean)=>void,authorized?:()=>void) {
  if(this.requesting)throw new Error('Permission pending')
  let state:PermissionState|'unknown'='unknown'
  let started=0
  const open=()=>{
   started=performance.now()
   if(state==='granted')authorized?.()
   return navigator.mediaDevices.getUserMedia({
    video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}
   })
  }
  // A permission sheet can swallow the physical key-up. A real, still
  // held Talk control can continue on the same press after Allow.
  const permission=navigator.permissions?.query?navigator.permissions.query({name:'microphone' as PermissionName})
   .then(p=>{state=p.state},()=>{})
   .then(()=>{
    if(signal.aborted||this.disposed)throw new Error('Cancelled')
    return open()
   }):open()
  this.requesting=true
  return new Promise<{stream:MediaStream;verify:boolean}>((resolve,reject)=>{
   const cancel=()=>reject(new Error('Cancelled'))
   const finish=()=>{
    this.requesting=false
    signal.removeEventListener('abort',cancel)
   }
   signal.addEventListener('abort',cancel,{once:true})
   permission.then(stream=>{
    finish()
    // Browsers may report "prompt" on every request. A fast re-open
    // after a successful grant is distinct from a new permission sheet.
    const known=state!=='denied'&&this.approvedWith===state
    const verify=state!=='granted'&&(!known||performance.now()-started>=350)
    this.approvedWith=state
    if(signal.aborted||this.disposed){
     stream.getTracks().forEach(track=>track.stop())
     cancel()
     if(!this.disposed)settled?.(true)
    }else{
     if(verify)for(const track of stream.getTracks())track.enabled=false
     resolve({stream,verify})
    }
   },error=>{
    finish()
    if(error?.message==='Cancelled'){cancel();return}
    this.approvedWith=undefined
    reject(new Error('Microphone unavailable'))
    if(signal.aborted&&!this.disposed)settled?.(false)
   })
  })
 }
 async capture(signal:AbortSignal,packet:(buffer:ArrayBuffer)=>void,lost:()=>void,settled?:(retryVoice:boolean)=>void,authorized?:()=>void,confirmHold?:(signal:AbortSignal)=>Promise<boolean>):Promise<Capture> {
  if(this.disposed||signal.aborted||!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone unavailable')
  const enabled=this.enable()
  const ctx=this.context
  if(!ctx?.audioWorklet)throw new Error('Microphone unavailable')
  const {stream,verify}=await this.requestInput(signal,settled,authorized)
  const tracks=stream.getTracks()
  const releaseMic=()=>tracks.forEach(track=>{if(track.readyState!=='ended')track.stop()})
  if(signal.aborted||this.disposed){releaseMic();throw new Error('Cancelled')}
  let active=true,stopped=false,flushed=false,finish:(()=>void)|undefined
  let tap:AudioWorkletNode|undefined,source:MediaStreamAudioSourceNode|undefined
  const lostInput=()=>{if(active)lost()}
  const suspended=()=>{if(ctx.state!=='running')lostInput()}
  function stop(){
   if(stopped)return
   stopped=true
   active=false
   for(const track of tracks){
    track.removeEventListener('ended',lostInput)
    track.removeEventListener('mute',lostInput)
   }
   ctx!.removeEventListener('statechange',suspended)
   releaseMic()
   source?.disconnect()
   tap?.disconnect()
   tap?.port.close()
   finish?.()
   signal.removeEventListener('abort',stop)
  }
  signal.addEventListener('abort',stop,{once:true})
  try {
   if(verify){
    if(!await confirmHold?.(signal)||signal.aborted||this.disposed){
     stop()
     // Repeated missing releases can also be a motionless pointer on a
     // slow device. Stop the track first, then offer the existing text box.
     if(!signal.aborted&&!this.disposed)settled?.(++this.unconfirmed<3)
     throw new Error('Cancelled')
    }
    for(const track of tracks)track.enabled=true
   }
   this.unconfirmed=0
   await this.prepareCapture(ctx)
   if(!await enabled||signal.aborted||this.disposed||!tracks.some(t=>t.readyState==='live'))throw new Error('Cancelled')
   tap=new AudioWorkletNode(ctx,'kestrel-transmitter',{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit'})
   tap.onprocessorerror=lostInput
   for(const track of tracks){
    track.addEventListener('ended',lostInput)
    track.addEventListener('mute',lostInput)
   }
   ctx.addEventListener('statechange',suspended)
   tap.port.onmessage=e=>{
    if(stopped)return
    if(e.data==='released'){flushed=true;stop()}
    else if(e.data instanceof ArrayBuffer && e.data.byteLength)packet(e.data)
   }
   source=ctx.createMediaStreamSource(stream)
   const filter=ctx.createBiquadFilter()
   filter.type='lowpass'
   filter.frequency.value=10400
   filter.Q.value=.65
   const muted=ctx.createGain()
   muted.gain.value=0
   source.connect(filter).connect(tap).connect(muted).connect(ctx.destination)
   return {
    stop,
    release:()=>{
     if(stopped||ctx.state!=='running'||!tracks.some(t=>t.readyState==='live'&&!t.muted)){
      stop()
      return Promise.reject(new Error('Input interrupted'))
     }
     active=false
     releaseMic()
     source?.disconnect()
     return new Promise<void>((resolve,reject)=>{
      // Capture is already stopped. A long render can delay delivery of
      // the worklet's last packet and acknowledgement to the main thread.
      // Commit as soon as they arrive, and never guess from a prefix.
      const timeout=setTimeout(stop,1500)
      finish=()=>{
       clearTimeout(timeout)
       if(flushed)resolve()
       else reject(new Error('Incomplete capture'))
      }
      tap?.port.postMessage('release')
     })
    }
   }
  } catch(error){stop();throw error}
 }
 dispose() {
  this.disposed=true
  this.discardCall()
  this.silence()
  void this.context?.close().catch(()=>{})
 }
}
