import {clamp,type Agent} from '../../shared/site.ts'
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
 private localVoices=new Map<Agent,SpeechSynthesisVoice>()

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
 holdLine(hidden:boolean){
  const ctx=this.context
  if(!ctx||this.disposed||ctx.state==='closed'||this.holding===hidden)return
  this.holding=hidden
  if(this.utterance){if(hidden)window.speechSynthesis.pause();else window.speechSynthesis.resume()}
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
  return !this.disposed&&(this.context?.state==='running'||this.frozen&&this.context?.state==='suspended')
 }
 recoverOutput(){
  const ctx=this.context
  if(!this.disposed&&!this.holding&&!this.frozen&&ctx&&ctx.state!=='running'&&ctx.state!=='closed')
   void ctx.resume().catch(()=>{})
 }
 get waitingForInput(){return this.requesting}
 private utterance?:SpeechSynthesisUtterance
 private expiry?:ReturnType<typeof setTimeout>
 get playing(){return (this.queue.size>0||!!this.utterance)&&this.ready}
 // A personal name or an unscripted combination may not have a recording.
 // Only a device-local voice may read such a reply.
 device(id:Agent,line:string){
  try{
   const synth=window.speechSynthesis
   const voices=synth.getVoices().filter(v=>v.localService&&/^en[-_]/i.test(v.lang))
   const names={
    ada:['Samantha','Serena','Ava','Zoe','Microsoft Zira','Karen'],
    atlas:['Daniel','Alex','Tom','Aaron','Oliver','Microsoft David'],
    eve:['Karen','Moira','Tessa','Allison','Fiona','Microsoft Hazel','Samantha']
   }[id]
   const voice=this.localVoices.get(id)??names.map(name=>voices.find(v=>v.name===name||v.name.startsWith(name+' '))).find(v=>v&&!Array.from(this.localVoices.values()).includes(v))
   if(!voice||synth.speaking||synth.pending||this.holding)return false
   this.localVoices.set(id,voice)
   const utterance=new SpeechSynthesisUtterance(line)
   utterance.voice=voice
   utterance.pitch={ada:1,atlas:.78,eve:1.16}[id]
   utterance.volume=this.volume
   const done=()=>{
    if(this.utterance!==utterance)return
    this.utterance=undefined
    clearTimeout(this.expiry)
   }
   utterance.onend=utterance.onerror=done
   this.utterance=utterance
   this.expiry=setTimeout(()=>{done();synth.cancel()},22000)
   synth.speak(utterance)
   return true
  }catch{this.utterance=undefined;clearTimeout(this.expiry);return false}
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
  if(!ctx||!this.ready||!bytes.byteLength||bytes.byteLength%2)return false
  const samples=new Int16Array(bytes)
  const audio=ctx.createBuffer(1,samples.length,hz)
  const channel=audio.getChannelData(0)
  for(let i=0;i<samples.length;i++)channel[i]=samples[i]/32768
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
  const start=this.until>ctx.currentTime?this.until:ctx.currentTime+.028
  this.until=start+audio.duration
  this.scheduled+=audio.duration
  source.start(start)
  return true
 }
 silence() {
  if(this.utterance){
   this.utterance=undefined
   clearTimeout(this.expiry)
   window.speechSynthesis.cancel()
  }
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
      // The last packet can contain the word that reverses a decision.
      // Await its explicit worklet acknowledgement before sending the line.
      const timeout=setTimeout(stop,250)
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
  this.silence()
  void this.context?.close().catch(()=>{})
 }
}
