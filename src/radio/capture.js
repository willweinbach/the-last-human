// Runs only while the player explicitly holds the radio control. The input
// filter removes aliases before this fractional box resampler converts from
// the device rate to 24 kHz. Carry partial samples across rendering quanta.
class KestrelTransmitter extends AudioWorkletProcessor {
 constructor() {
  super()
  this.width=sampleRate/24000
  this.left=this.width
  this.acc=0
  this.frame=new Int16Array(960)
  this.n=0
  this.active=true
  this.port.onmessage=event=>{
   if(event.data!=='release')return
   this.active=false
   this.emit()
   this.port.postMessage('released')
  }
 }
 emit(){
  if(!this.n)return
  const samples=this.n===this.frame.length?this.frame:this.frame.slice(0,this.n)
  this.port.postMessage(samples.buffer,[samples.buffer])
  this.frame=new Int16Array(960)
  this.n=0
 }
 process(inputs) {
  if(!this.active)return false
  const channel=inputs[0]?.[0]
  // Only take the exact two-sample path on a whole frame boundary.
  if(channel&&this.width===2&&this.left===2&&channel.length%2===0){
   for(let i=0;i<channel.length;i+=2){
    const v=Math.round((channel[i]+channel[i+1])*16384)
    this.frame[this.n++]=v < -32768?-32768:v > 32767?32767:v
    if(this.n===this.frame.length)this.emit()
   }
   return true
  }
  if(channel)for(let i=0;i<channel.length;i++){
   let rest=1
   while(rest>1e-7){
    const weight=Math.min(rest,this.left)
    this.acc+=channel[i]*weight
    this.left-=weight
    rest-=weight
    if(this.left<=1e-7){
     this.frame[this.n++]=Math.max(-32768,Math.min(32767,Math.round(this.acc*32768/this.width)))
     this.acc=0
     this.left=this.width
     if(this.n===this.frame.length)this.emit()
    }
   }
  }
  return true
 }
}
registerProcessor('kestrel-transmitter',KestrelTransmitter)
