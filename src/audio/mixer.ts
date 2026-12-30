import { clamp, seeded, type Room } from '../../shared/site.ts'
import { cuts } from './cuts.ts'
import { witnessCut } from '../../shared/trace.ts'
import { arrival, finishes, place, type Ear, type Field, type Position } from './space.ts'

type Bank=keyof typeof cuts
type Cut=readonly [number,number]
export type Clip={ [B in Bank]: keyof (typeof cuts)[B] }[Bank]
export type SoundSettings={master:number;effects:number;music:number;muted:boolean;voice:number;audible:boolean}
export type Bus='room'|'body'|'radio'|'record'|'score'
// Calibrated against offline renders of actual intersections and the deck.
// Preserve the headroom of the live radio, which has its own AudioContext.
const trim:Record<Bus,number>={room:.93,body:1.29,radio:1.38,record:1.72,score:1.58}
export type Spec={
  at?:Position
  pan?:number
  rate?:number
  delay?:number
  duration?:number
  skip?:number
  wet?:number
  bus?:Bus
  loop?:boolean
  handset?:boolean
  phase?:number
  attack?:number
  group?:string
  hz?:number
}
export type Voice={
  clip:Clip
  unit:AudioBufferSourceNode
  level:GainNode
  pan?:StereoPannerNode
  tone?:BiquadFilterNode
  send?:GainNode
  ears?:Ears
  gain:number
  start:number
  end:number
  spec:Spec
  stopping:boolean
}

const banks=Object.keys(cuts) as Bank[]
// AudioBuffers are immutable after calibration. Reuse across a quick replay
// without keeping decoded samples alive after the player leaves.
const decoded=new Map<Bank,WeakRef<AudioBuffer>>()
const inventory=new Map<Clip,[Bank,Cut]>()
for(const bank of banks)for(const [name,segment] of Object.entries(cuts[bank]))inventory.set(name as Clip,[bank,segment])
export const seconds=(name:Clip)=>inventory.get(name)?.[1][1]??0

/** LAME gapless compensation differs between browser / OS decoder pairs.
 * The small calibration transient lives in lead-in outside all playable cuts. */
export function offset(x:Float32Array, sampleRate:number) {
  for(let i=0;i<Math.min(x.length,sampleRate*.09);i++)
    if(Math.abs(x[i])>.38)return (i-4)/sampleRate-.04
  return 0
}

// Both speech and the restoration pitches are saved on the handset. Keep
// their first attack, as well as the sustained portion, clear through a door.
function outputField(spec:Spec,field:Field) {
  if(spec.handset){
    field.pan*=Math.min(.68,field.level)
    field.hz=Math.max(5800,field.hz)
    field.level=.72+.28*field.level
  }
  return field
}

function send(ctx:BaseAudioContext,to:AudioNode,gain=1) {
  const node=ctx.createGain()
  node.gain.value=gain
  node.connect(to)
  return node
}

const targets=new WeakMap<AudioParam,number>()
function approach(p:AudioParam,to:number,at:number,tau:number) {
  if(Math.abs((targets.get(p)??Infinity)-to)<Math.max(.00002,Math.abs(to)*.001))return
  targets.set(p,to)
  p.setTargetAtTime(to,at,tau)
}

/** The impulse consists of sparse image reflections followed by progressively
 * darker diffuse energy. Normalize energy here so room morphs stay repeatable. */
function impulse(ctx:BaseAudioContext,long:boolean) {
  const sr=ctx.sampleRate, len=Math.round((long?1.62:.57)*sr)
  const buf=ctx.createBuffer(2,len,sr),random=seeded(long?31244:41207)
  for(let c=0;c<2;c++){
    const a=buf.getChannelData(c)
    let low=0,mid=0,sq=0
    for(let i=0;i<len;i++){
      const t=i/sr
      if(t<(long?.038:.017))continue
      const r=random()*2-1
      low+=.066*(r-low)
      mid+=.49*(r-mid)
      const slope=(long?4.55:13.1)*t
      a[i]=Math.exp(-slope)*(low+.52*mid*Math.exp(-slope*.47)+.07*r*Math.exp(-slope))
      sq+=a[i]*a[i]
    }
    const scale=.74/Math.sqrt(sq)
    for(let i=0;i<len;i++)a[i]*=scale
    for(const [ms,gain] of [[8,.26],[15,-.21],[21,.23],[34,.16],[41,-.11]]){
      const t=(ms*(long?1.46:.77)+random()*3.4)*.001
      a[Math.floor(t*sr)]+=gain
    }
  }
  const node=ctx.createConvolver()
  node.normalize=false
  node.buffer=buf
  return node
}

export function ceiling(x:number) {
  const n=Math.abs(x)
  return n<.48?x:Math.sign(x)*(.48+.3*Math.tanh((n-.48)/.3))
}

type Ears={
  split:ChannelSplitterNode
  merge:ChannelMergerNode
  left:DelayNode
  right:DelayNode
}

function binaural(ctx:BaseAudioContext,source:AudioNode,pan:number):Ears {
  const split=ctx.createChannelSplitter(2),merge=ctx.createChannelMerger(2)
  const left=ctx.createDelay(.001),right=ctx.createDelay(.001)
  const dt=arrival(pan)
  left.delayTime.value=Math.max(0,dt)
  right.delayTime.value=Math.max(0,-dt)
  source.connect(split)
  split.connect(left,0)
  split.connect(right,1)
  left.connect(merge,0,0)
  right.connect(merge,0,1)
  return {split,merge,left,right}
}

export class Mixer {
  ctx:BaseAudioContext
  master:GainNode
  effects:GainNode
  music:GainNode
  dialogue:GainNode
  bus:Record<Bus,GainNode>
  small:GainNode
  large:GainNode
  reflections:GainNode
  voices=new Set<Voice>()
  listener?:Ear
  buffers=new Map<Bank,{data:AudioBuffer;offset:number}>()
  controller=new AbortController()
  destroyed=false
  loading=true

  constructor(ctx:BaseAudioContext){
    this.ctx=ctx
    const limit=ctx.createWaveShaper()
    limit.curve=Float32Array.from({length:8193},(_,i)=>ceiling(i/4096-1))
    limit.connect(ctx.destination)
    this.master=send(ctx,limit)
    this.effects=send(ctx,this.master)
    this.music=send(ctx,this.master)
    this.dialogue=send(ctx,this.master)
    this.bus={
      room:send(ctx,this.effects), body:send(ctx,this.effects), radio:send(ctx,this.effects),
      record:send(ctx,this.dialogue), score:send(ctx,this.music)
    }
    const a=impulse(ctx,false), b=impulse(ctx,true)
    a.connect(this.bus.room); b.connect(this.bus.room)
    this.small=send(ctx,a,.12)
    this.large=send(ctx,b,.19)
    this.reflections=send(ctx,this.small)
    this.reflections.connect(this.large)
  }

  get now(){return this.ctx.currentTime}
  async load(){
    // Decode long beds once at 32 kHz. A 96 kHz output device must not inflate
    // their memory footprint. Keep the short Foley transients at source rate.
    const decoders=new Map<number,BaseAudioContext>()
    const decoder=(rate:number)=>{
      if(this.ctx.sampleRate===rate||typeof OfflineAudioContext==='undefined')return this.ctx
      if(!decoders.has(rate))decoders.set(rate,new OfflineAudioContext(1,1,rate))
      return decoders.get(rate)!
    }
    await Promise.allSettled(banks.map(async bank=>{
      let data=decoded.get(bank)?.deref()
      if(!data){
        // The recording and the offsets into the same MP3 must change together.
        const revision=bank==='witness'?'?cut='+witnessCut:''
        const res=await fetch('/audio/'+bank+'.mp3'+revision,{signal:this.controller.signal})
        if(!res.ok)return
        const bytes=await res.arrayBuffer()
        if(this.destroyed)return
        try {
          data=await decoder(bank==='touch'?44100:32000).decodeAudioData(bytes.slice(0))
        } catch {
          // Isolate format failures to the affected bank.
          if(this.destroyed)return
          data=await this.ctx.decodeAudioData(bytes)
        }
        if(typeof WeakRef!=='undefined')decoded.set(bank,new WeakRef(data))
      }
      if(!this.destroyed)this.buffers.set(bank,{data,offset:offset(data.getChannelData(0),data.sampleRate)})
    }))
    this.loading=false
  }

  configure(settings:SoundSettings,paused=false) {
    // A muted start must be digital silence from the first sample. Subsequent
    // changes use a fast fade to avoid DC steps during a setting adjustment.
    const set=(node:GainNode,value:number,tau:number)=>{
      if(targets.has(node.gain))approach(node.gain,value,this.now,tau)
      else {node.gain.value=value;targets.set(node.gain,value)}
    }
    set(this.master,settings.muted||paused?0:settings.master,.006)
    set(this.dialogue,settings.audible?settings.voice:0,.009)
    set(this.effects,settings.effects,.014)
    set(this.music,settings.music,.022)
  }

  space(room:Room){
    const {wet,tail}=finishes[room]
    approach(this.small.gain,wet*Math.sqrt(1-tail),this.now,.17)
    approach(this.large.gain,wet*Math.sqrt(tail),this.now,.17)
  }

  duck(speech:boolean,mic:boolean,record:boolean,quiet:boolean,warning=false){
    const move=(bus:Bus,amount:number)=>{
      const p=this.bus[bus].gain
      const level=amount*trim[bus]
      approach(p,level,this.now,level<(targets.get(p)??1)?.023:.275)
    }
    move('score',mic?.1:speech||record?.24:quiet?.1:warning?.5:1)
    move('room',mic?.18:speech||record?.37:quiet?.28:warning?.8:1)
    move('body',mic?.19:speech?.4:record?.48:quiet?.46:1)
    move('radio',mic?.32:speech?.66:record?.32:1)
    move('record',mic?.045:speech?.16:1)
  }

  play(clip:Clip,gain:number,spec:Spec={}):Voice|undefined {
    // A real device can stop while the incident advances. Scheduling on its
    // frozen clock would release all missed sounds together on recovery.
    // Offline renders deliberately schedule between suspended frames.
    if(this.ctx.state!=='running'&&!('startRendering' in this.ctx))return
    const record=inventory.get(clip)
    if(!record||this.destroyed||gain<=0)return
    const [bank,[offset,len]]=record, b=this.buffers.get(bank)
    if(!b)return
    const bus=spec.bus??'body'
    if(this.voices.size>=52&&!spec.loop&&bus!=='record')return
    const ctx=this.ctx
    const rate=spec.rate??1, start=this.now+(spec.delay??0)
    const skip=clamp(spec.skip??0,0,len-.001)
    const duration=Math.min((len-skip)/rate,spec.duration??Infinity)
    const end=spec.loop?Infinity:start+duration
    const unit=ctx.createBufferSource()
    unit.buffer=b.data
    unit.playbackRate.value=rate
    const at=spec.at, wet=spec.wet??(at?1:0)
    const field=at&&this.listener?outputField(spec,place(this.listener,at)):undefined
    let head:AudioNode=unit
    let tone:BiquadFilterNode|undefined, pan:StereoPannerNode|undefined
    if(at||spec.hz){
      tone=ctx.createBiquadFilter()
      tone.type='lowpass'; tone.Q.value=-3
      tone.frequency.value=Math.min(ctx.sampleRate*.47,spec.hz??19000,field?.hz??19000)
      head.connect(tone); head=tone
    }
    const localize=!!at&&!spec.handset&&bus!=='record'&&b.data.numberOfChannels===1
    if(at||spec.pan){
      pan=ctx.createStereoPanner()
      pan.pan.value=(field?.pan??spec.pan??0)*(localize?.81:1)
      head.connect(pan); head=pan
    }
    const ears=localize?binaural(ctx,head,field?.pan??0):undefined
    if(ears)head=ears.merge
    const level=send(ctx,this.bus[bus],spec.attack?0:gain*(field?.level??1))
    if(spec.attack)approach(level.gain,gain*(field?.level??1),start,spec.attack)
    head.connect(level)
    const reflection=wet?send(ctx,this.reflections,wet):undefined
    if(reflection)level.connect(reflection)
    const voice:Voice={clip,unit,pan,tone,level,gain,start,end,spec,send:reflection,ears,stopping:false}
    this.voices.add(voice)
    unit.onended=()=>this.free(voice)
    const begin=offset+b.offset
    if(spec.loop){
      unit.loop=true
      unit.loopStart=begin
      unit.loopEnd=begin+len
      unit.start(start,begin+len*clamp(spec.phase??0,0,.999))
    } else {
      unit.start(start,begin+skip,duration*rate)
    }
    return voice
  }

  follow(v:Voice,blocked=false,tau=.044) {
    if(v.stopping||!v.spec.at||!this.listener||this.now+(v.spec.attack?0:.14)<v.start)return
    const f=outputField(v.spec,place(this.listener,v.spec.at,blocked))
    const t=this.now
    if(v.pan)approach(v.pan.pan,f.pan*(v.ears?.81:1),t,tau)
    if(v.ears){
      const dt=arrival(f.pan)
      approach(v.ears.left.delayTime,Math.max(0,dt),t,tau)
      approach(v.ears.right.delayTime,Math.max(0,-dt),t,tau)
    }
    if(v.tone)approach(v.tone.frequency,Math.min(f.hz,v.spec.hz??19000,this.ctx.sampleRate*.47),t,tau)
    approach(v.level.gain,v.gain*f.level,t,tau)
  }

  volume(v:Voice,gain:number,tau=.085) {
    if(v.stopping)return
    v.gain=gain
    if(v.spec.at)this.follow(v,false,tau)
    else approach(v.level.gain,gain,this.now,tau)
  }

  pitch(v:Voice,rate:number,tau=.14){
    if(!v.stopping)approach(v.unit.playbackRate,rate,this.now,tau)
  }

  fade(v:Voice,time=.07) {
    if(v.stopping)return
    const t=this.now
    v.stopping=true
    v.level.gain.cancelScheduledValues(t)
    // A fade on a source that has yet to start could expose a fragment of
    // its attack if the launch time falls inside the release envelope.
    if(v.start>=t){
      v.level.gain.setValueAtTime(0,t)
      v.end=t
      v.unit.stop(t)
      return
    }
    approach(v.level.gain,0,t,time*.17)
    v.end=Math.min(v.end,t+time)
    v.unit.stop(v.end)
  }

  stop(group:string,time?:number){
    for(const v of this.voices)if(v.spec.group===group)this.fade(v,time)
  }

  free(v:Voice){
    this.voices.delete(v)
    v.unit.onended=null
    v.unit.disconnect()
    v.tone?.disconnect()
    v.pan?.disconnect()
    v.send?.disconnect()
    if(v.ears)for(const node of Object.values(v.ears))node.disconnect()
    v.level.disconnect()
  }

  dispose(){
    this.destroyed=true
    this.controller.abort()
    this.master.disconnect()
    for(const v of this.voices){
      v.unit.stop()
      this.free(v)
    }
    this.buffers.clear()
  }
}
