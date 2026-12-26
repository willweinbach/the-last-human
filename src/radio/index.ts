import {isAgent,type Agent} from '../../shared/site.ts'
import {tune,radioBeat,destinationOf} from '../../shared/story/core.ts'
import {initialLine,transmit} from '../../shared/story/conversation.ts'
import {clean} from '../../shared/story/interpret.ts'
import {LIMIT,type Beat,type FileID,type Story} from '../../shared/story/protocol.ts'
import {scene} from '../../shared/radio/scene.ts'
import {advance} from '../../shared/story/clock.ts'
import {playTurn} from '../../shared/radio/turn.ts'
import {holdSeconds,maxLine,type Fault,type RadioState,type Result,type ServerMessage} from '../../shared/radio/wire.ts'
import {Headset,level,type Capture} from './audio.ts'
import {available,Link} from './network.ts'

const localDeadline = LIMIT - .65
export type {RadioState} from '../../shared/radio/wire.ts'
export type RadioOptions={
 online?:boolean
 audible?:boolean
 onState?:(state:RadioState)=>void
 onChange?:()=>void
}

type Turn={
 id:Agent
 kind:'voice'|'text'|'cue'
 controller:AbortController
 link?:Link
 mic?:Capture
 held:boolean
 words:string
 availableAtSend:readonly FileID[]
 answer:string
 timer?:ReturnType<typeof setTimeout>
 received:boolean
 audio:boolean
 audible:boolean
 done:boolean
 deciding?:boolean
 restore?:(id:Agent,words:string)=>void
}
const idle:RadioState={online:false,phase:'offline',listening:false,speaking:false,busy:false,input:'',output:'',notice:'',level:0}
const notices:Record<Fault,string>={
 busy:'Radio busy. Local dialogue is available.',
 silent:'No clear speech heard. Hold to talk or type a line.',
 length:'Call too long. No decision was recorded. Try a shorter line.',
 invalid:'Transmission interrupted. You can still type.',
 limit:'Live radio limit reached. Local dialogue is available.',
 unavailable:'Live radio unavailable. Type to continue locally.',
 offline:'Live connection lost. Type locally or hold Talk to reconnect.',
}
const playbackNotice='Voice playback unavailable. Captions are on.'
const captionLength=(s:string)=>Math.max(3000,Math.min(10500,1150+s.length*48))
const urgent=(e:Beat)=>e.signal==='broken'||e.signal==='recall'

export class Radio {
 static available=available
 private s:Story
 private options:RadioOptions
 private live=false
 private audible:boolean
 private volume=1
 private paused=false
 private disposed=false
 private probe=0
 private checking=false
 private headset=new Headset()
 private current?:Turn
 private snapshot={...idle}
 private captionUntil=0
 private noticeUntil=0
 private lastLevel=0
 private cursor:number
 private pending:Beat[]=[]
 private airing?:Beat
 private own=new WeakSet<Beat>()
 private greeted=new Set<Agent>()

 constructor(story:Story,options:RadioOptions={}) {
  this.s=story
  this.options=options
  this.audible=options.audible??true
  this.live=options.online??false
  this.cursor=story.log.length
  if(typeof window!=='undefined'){
   window.addEventListener('blur',this.blur)
   window.addEventListener('pagehide',this.blur)
   document.addEventListener('visibilitychange',this.visibility)
  }
 }
 get state():RadioState{return this.snapshot}
 private get active(){return !this.disposed&&!this.paused&&!this.s.ending}
 // The deciding line is already in the incident log. Only its performance
 // may outlive gameplay. Inputs, new turns and ambient calls stay closed.
 private get receiving(){
  return this.active||(!this.disposed&&!this.paused&&this.s.ending==='isolated'&&this.current?.deciding===true)
 }
 private get sound(){return this.audible&&this.volume>0}
 private get playbackLost(){return this.sound&&this.state.online&&!this.headset.ready}
 private get play(){return this.receiving&&this.sound&&this.headset.ready}
 private blur=()=>{if(this.current)this.suspend()}
 private visibility=()=>{if(document.hidden)this.blur()}
 private publish(change:Partial<RadioState>) {
  if(this.disposed)return
  const state={...this.snapshot,...change}
  if(change.online!==undefined&&!state.busy&&!state.speaking&&!state.listening)state.phase=state.online?'idle':'offline'
  if(change.notice)this.noticeUntil=performance.now()+5800
  this.snapshot=state
  this.options.onState?.(state)
 }
 private changed(){if(!this.disposed)this.options.onChange?.()}
 async enable() {
  if(!this.active||!this.live)return
  const token=++this.probe
  this.checking=true
  const audio=this.sound?this.headset.enable():Promise.resolve(true)
  const online=await available()
  if(this.disposed||token!==this.probe||!this.live)return
  this.publish({online,notice:online?'':notices.unavailable})
  const canPlay=await audio
  if(this.disposed||token!==this.probe||!this.live)return
  this.checking=false
  if(!canPlay && online && this.sound)this.publish({notice:playbackNotice})
  const queued=this.current
  if(queued?.kind==='cue'&&!queued.link)this.playCue(queued)
 }
 setOnline(flag:boolean) {
  if(this.disposed)return
  this.live=flag
  this.probe++
  this.checking=false
  if(!flag){
   this.interrupt()
   this.publish({online:false,notice:''})
  } else void this.enable()
 }
 setAudible(flag:boolean) {
  const before=this.sound
  this.audible=flag
  if(before!==this.sound)this.soundChanged()
 }
 setVolume(value:number) {
  const before=this.sound
  this.volume=Number.isFinite(value)?Math.max(0,Math.min(1,value)):1
  this.headset.setVolume(this.volume)
  if(before!==this.sound)this.soundChanged()
 }
 private soundChanged() {
  if(!this.sound){
   this.headset.silence()
   const t=this.current
   if(t?.answer){
    this.finish(t)
   } else if(this.state.speaking)this.publish({speaking:false,level:0})
  } else if(this.live&&this.active)void this.headset.enable()
 }
 tune(id?:Agent,greet=true) {
  if(!this.active||id!==undefined&&!isAgent(id))return
  if(this.s.active!==id)this.interrupt()
  tune(this.s,id)
  if(id&&greet&&!this.greeted.has(id)&&!this.s.people[id].history.length){
   this.greeted.add(id)
   const line=initialLine(this.s,id)
   radioBeat(this.s,id,line,undefined,'contact')
   this.own.add(this.s.log.at(-1)!)
   this.cue(id,line)
  }
  this.changed()
 }
 private begin(kind:Turn['kind'],id:Agent,words='') {
  const availableAtSend=kind==='text'?this.s.inventory.slice():[]
  this.interrupt()
  const t:Turn={id,kind,controller:new AbortController(),held:kind==='voice',words,availableAtSend,answer:'',received:false,audio:false,audible:this.play,done:false}
  this.current=t
  this.publish({phase:kind==='voice'?'connecting':'thinking',busy:true,from:id,input:kind==='text'?words:'',output:'',notice:'',level:0})
  return t
 }
 private connect(t:Turn) {
  t.link=new Link(event=>this.receive(t,event))
  t.timer=setTimeout(()=>this.failed(t,'unavailable'),t.kind==='voice'?(holdSeconds+3)*1000:35000)
  return t.link
 }
 private meter(buf:ArrayBuffer) {
  const now=performance.now()
  if(now-this.lastLevel<40)return
  this.lastLevel=now
  this.publish({level:Math.max(level(buf),this.state.level*.53)})
 }
 private apply(t:Turn,result?:Result) {
  if(t.received||!t.words||!this.active||t.kind==='cue')return
  t.received=true
  const answer=playTurn(this.s,t.id,t.words,t.kind,result,t.availableAtSend)
  t.answer=answer.response
  if(this.s.ending==='isolated'&&t.audible&&t.answer&&t.link){
   const vote=this.s.log.findLast(e=>e.type==='vote')
   const last=this.s.people[t.id].history.at(-1)
   t.deciding=vote?.from===t.id&&vote.at===this.s.t&&this.s.people[t.id].stance==='withdraw'&&
    last?.speaker===t.id&&last.at===vote.at&&last.body===t.answer
  }
  // The simulation has heard and acted on the complete transmission.
  // Keep the confirmed words visible through the actor's first breath.
  const wait=t.kind==='voice'&&t.audible
  this.publish({input:wait?t.words:'',output:wait?'':t.answer,from:t.id,phase:'delivered',busy:true})
  this.changed()
 }
 private receive(t:Turn,msg:ServerMessage|ArrayBuffer) {
  if(t!==this.current||!this.receiving||t.done)return
  if(msg instanceof ArrayBuffer) {
   if(!this.play||!t.answer)return
   if(this.headset.playback(msg)){
    t.audio=true
    if(!this.state.speaking)this.publish({speaking:true,busy:false,phase:'speaking'})
   }
   return
  }
  switch(msg.type) {
   case 'input':
    if(t.kind==='voice'&&!t.received&&!t.words)this.publish({input:clean(msg.words)})
    break
   case 'recognized':
    if(t.kind!=='voice'||t.held||t.received||t.words)break
    if(!msg.words||msg.words.length>maxLine){this.failed(t,'invalid');return}
    t.words=clean(msg.words)
    this.publish({input:t.words})
    break
   case 'output':
    if(t.kind==='voice'&&t.answer&&msg.words)this.publish({input:'',output:clean(msg.words,500),from:t.id})
    break
   case 'result': {
    if(t.received||t.kind==='cue'||t.held)return
    if(t.kind==='voice'){
     if(!msg.words||msg.words.length>maxLine||t.words&&t.words!==clean(msg.words)){this.failed(t,'invalid');return}
     t.words=clean(msg.words)
    }
    if(!t.words){this.failed(t,'silent');return}
    this.apply(t,msg.result)
    if(this.current!==t)return
    if(!t.audible||!this.play||!t.answer){this.finish(t);return}
    if(t.deciding){
     clearTimeout(t.timer)
     t.timer=setTimeout(()=>{if(this.current===t)this.interrupt()},15000)
    }
    t.link?.send({type:'perform',scene:scene(this.s,t.id)})
    break
   }
   case 'done':
    t.done=true
    if(!this.headset.playing)this.finish(t)
    break
   case 'error':this.failed(t,msg.reason);break
  }
 }
 private failed(t:Turn,reason:Fault) {
  if(this.current!==t)return
  const finalized=t.kind==='voice'&&!t.held&&!!t.words&&
   (reason==='offline'||reason==='unavailable'||reason==='limit')
  const fallback=!t.received&&(t.kind==='text'||finalized)
  if(fallback)this.apply(t)
  this.finish(t)
  if(reason==='unavailable'&&t.answer&&!fallback){
   this.publish({notice:'Voice interrupted. The reply is in your radio log.'})
   return
  }
  if(reason==='limit'||reason==='unavailable'||reason==='offline')this.publish({online:false})
  if(fallback&&finalized&&t.received){
   const why=reason==='limit'?'Live radio limit reached.':'Live connection lost.'
   this.publish({notice:why+' Your full line went through locally.'})
   return
  }
  this.publish({notice:notices[reason]??notices.unavailable})
 }
 private cleanup(t:Turn) {
  clearTimeout(t.timer)
  this.current=undefined
  t.controller.abort()
  t.mic?.stop()
  t.link?.close()
 }
 private finish(t:Turn) {
  if(t!==this.current)return
  this.cleanup(t)
  this.headset.silence()
  // The session transcript times the live subtitles. Only the approved
  // answer committed by the game belongs in the character's memory.
  // If the audio context stopped, keep captions visible even when the
  // player normally hides them. Allow time to read the complete answer.
  const lost=!!t.answer&&this.playbackLost
  this.captionUntil=t.answer?performance.now()+(t.audio&&t.done&&!lost?1900:captionLength(t.answer)):0
  this.publish({busy:false,listening:false,speaking:false,level:0,input:'',output:t.answer,from:t.id,
   phase:this.state.online?'idle':'offline',...(lost?{notice:playbackNotice}:{})})
  if(lost)this.noticeUntil=Math.max(this.noticeUntil,this.captionUntil)
 }
 private cue(id:Agent,line:string,event?:Beat) {
  if(!this.active||!line)return
  const t=this.begin('cue',id)
  this.airing=event
  t.answer=line
  this.publish({output:line,from:id})
  // On replay assets can be ready before the local capability check. The
  // opening remains immediately readable and interruptible while it resolves.
  if(!this.checking||!this.sound)this.playCue(t)
 }
 private playCue(t:Turn) {
  if(!this.state.online||!this.play){this.finish(t);return}
  this.connect(t).send({type:'cue',scene:scene(this.s,t.id),audible:true,words:t.answer})
 }
 send(line:string,restore?:(id:Agent,words:string)=>void) {
  const id=this.s.active
  const words=clean(line,maxLine)
  if(!this.active||!id||!words)return false
  if(line.length>maxLine){this.publish({notice:notices.length});return false}
  if(this.current?.kind==='text'&&!this.current.received)return false
  const t=this.begin('text',id,words)
  // A last-second typed order belongs to the instant Send is pressed. Keep
  // the manual fallback and the deciding vote available through the deadline.
  if(!this.state.online || LIMIT-this.s.t<3){
   this.apply(t)
   this.finish(t)
  } else {
   t.restore=restore
   this.connect(t).send({type:'text',words,scene:scene(this.s,id),audible:this.play})
  }
  return true
 }
 relay(item:FileID|Agent) {
  const id=this.s.active
  if(!this.active||!id)return false
  const response=transmit(this.s,id,item)
  if(!response)return false
  this.cue(id,response.response)
  this.changed()
  return true
 }
 private inputLost(t:Turn) {
  if(t!==this.current)return
  this.interrupt()
  this.publish({notice:'Microphone interrupted. Your unfinished call was dropped. Try again or type a line.'})
 }
 async talk(pressed:boolean,cancelled=false) {
  if(!pressed){
   const t=this.current
   if(!t?.held||t.kind!=='voice')return
   t.held=false
   // A device loss or a canceled touch is never consent to send the
   // unfinished line. An old input event must not cut off a newer reply.
   if(cancelled||!t.mic){this.interrupt();return}
   // A pickup during the last packet flush or while a reading is pending
   // cannot retroactively authorize sending a newly acquired file.
   const submitted=scene(this.s,t.id)
   t.availableAtSend=submitted.inventory
   this.publish({phase:'thinking',busy:true,listening:false,level:0})
   clearTimeout(t.timer)
   try{await t.mic.release()}
   catch{this.inputLost(t);return}
   if(this.current!==t)return
   t.link?.send({type:'release',scene:submitted})
   t.timer=setTimeout(()=>this.failed(t,'unavailable'),39000)
   return
  }
  const id=this.s.active
  if(!this.active||!id||this.current?.held)return
  if(!this.live){this.publish({notice:'Enable live radio to use your microphone, or type instead.'});return}
  if(this.headset.waitingForInput){
   this.publish({notice:'Microphone permission is still pending. Finish the browser prompt or type a line.'})
   return
  }
  const t=this.begin('voice',id)
  t.timer=setTimeout(()=>{if(t===this.current)this.interrupt()},holdSeconds*1000)
  try {
   if(!this.state.online){
    // Retry only on the next explicit hold. No permission prompt or model
    // request if the key is released or the server is still unavailable.
    const online=await available(t.controller.signal)
    if(t!==this.current||!t.held||!this.active||!this.live)return
    if(!online){this.failed(t,'offline');return}
    this.publish({online:true,notice:''})
   }
   const capture=await this.headset.capture(t.controller.signal,buf=>{
    if(t===this.current&&this.active){
     t.link?.send(buf)
     if(t.held)this.meter(buf)
    }
   },()=>{if(t.held)this.inputLost(t)})
   if(!this.active||t!==this.current||!t.held){capture.stop();return}
   t.mic=capture
   clearTimeout(t.timer)
   t.audible=this.play
   this.connect(t).send({type:'voice',scene:scene(this.s,id),audible:t.audible})
   clearTimeout(t.timer)
   t.timer=setTimeout(()=>this.failed(t,'length'),holdSeconds*1000)
   this.publish({phase:'listening',listening:true,busy:false})
  } catch {
   if(this.current!==t)return
   this.interrupt()
   this.publish({notice:'Microphone unavailable. Check browser permission or type a line.'})
  }
 }
 interrupt() {
  const t=this.current
  if(t)this.cleanup(t)
  this.headset.silence()
  this.airing=undefined
  this.captionUntil=0
  if(t||this.state.output||this.state.input)this.publish({
   phase:this.state.online?'idle':'offline',busy:false,listening:false,speaking:false,level:0,input:'',output:'',from:undefined
  })
 }
 // The operator can change a physical switch during an incoming line.
 // Keep the original event in the log but never report obsolete conditions.
 private stillTrue(e:Beat) {
  if(!e.from)return false
  const m=this.s.people[e.from]
  if(e.signal==='broken'||e.signal==='restored'){
   const status=e.signal==='broken'?'broken':'honored'
   return m.offers.some(p=>p.status===status&&p.changed===e.at&&destinationOf(p.target)===e.atStation)
  }
  if(e.signal==='withdrawn')return m.stance==='withdraw'
  if(e.signal==='recall')return m.stance==='connect'
  if(e.signal==='filtered')return this.s.release
  return true
 }
 // A frame can straddle both the end of the network grace period and the
 // transmission. Process an already submitted turn at its own time. Never
 // advance an agent decision or grant time beyond the ten-minute boundary.
 advanceClock(seconds:number) {
  if(!Number.isFinite(seconds)||seconds<=0||this.s.ending)return
  const end=Math.min(LIMIT,this.s.t+seconds)
  if(this.current&&this.active&&end>=localDeadline){
   if(this.s.t<localDeadline)advance(this.s,localDeadline-this.s.t)
   this.finalizeTurn()
   advance(this.s,end-this.s.t)
  }else advance(this.s,seconds)
 }
 private finalizeTurn(){
  const sent=this.current
  // Partial microphone captions never populate words.
  if(this.active&&this.s.t>=localDeadline&&sent?.words&&sent.kind!=='cue'&&!sent.held&&!sent.received){
   this.apply(sent)
   this.finish(sent)
  }
 }
 // A console can supply the last piece of evidence between turns. In
 // that case there is no open voice request to finish the deciding line.
 // Consume only the new, authored withdrawal following the final vote.
 private closingCall(){
  if(this.s.ending!=='isolated'||this.cursor>=this.s.log.length)return
  const start=this.cursor
  this.cursor=this.s.log.length
  this.pending=[]
  if(this.paused||this.current?.deciding)return
  const last=this.s.log.findLastIndex(e=>e.type==='vote')
  if(last<start)return
  const vote=this.s.log[last]
  const id=vote.from
  if(!id||vote.at!==this.s.t||this.s.people[id].stance!=='withdraw')return
  const call=this.s.log.slice(last+1).find(e=>e.type==='call'&&e.signal==='withdrawn'&&e.at===vote.at&&e.from===id)
  const spoken=this.s.people[id].history.at(-1)
  if(!call||spoken?.speaker!==id||spoken.via!=='wire'||spoken.body!==call.text||spoken.at!==vote.at)return
  const t=this.begin('cue',id)
  t.deciding=true
  t.audible=this.play
  t.answer=call.text
  this.publish({output:t.answer,from:id})
  this.playCue(t)
 }
 update() {
  if(this.disposed)return
  this.closingCall()
  if(!this.receiving){
   if(this.current)this.interrupt()
   if(!this.paused||this.s.ending)this.pending=[]
   return
  }
  const now=performance.now()
  this.finalizeTurn()
  if(!this.receiving)return
  if(this.airing&&!this.stillTrue(this.airing))this.interrupt()
  const turn=this.current
  if(turn&&(turn.done&&!this.headset.playing||turn.answer&&turn.link&&this.playbackLost))this.finish(turn)
  if(this.state.speaking&&now-this.lastLevel>=30) {
   this.lastLevel=now
   const power=Math.max(this.headset.signal,this.state.level*.68)
   if(Math.abs(power-this.state.level)>.012)this.publish({level:power})
  }
  if(!this.active)return
  if(this.state.notice&&now>=this.noticeUntil)this.publish({notice:''})
  if(!this.current&&this.state.output&&now>=this.captionUntil){
   this.airing=undefined
   this.publish({output:'',from:undefined})
  }
  while(this.cursor<this.s.log.length){
   const e=this.s.log[this.cursor++]
   if(e.type!=='call'||!e.from||this.own.has(e)||!this.stillTrue(e))continue
   if(urgent(e)){
    if(this.current?.kind==='cue'||this.current?.received)this.interrupt()
    this.pending.unshift(e)
    this.captionUntil=0
   } else this.pending.push(e)
  }
  if(this.current||now<this.captionUntil)return
  while(this.pending.length){
   const e=this.pending.shift()!
   if(!e.from||!this.stillTrue(e)||this.s.t-e.at>(urgent(e)?56:11))continue
   // A pending question has already been answered if the player has
   // addressed this character since the original call.
   const history=this.s.people[e.from].history
   if(history.findLast(h=>h.speaker==='you'&&h.at>e.at))continue
   this.cue(e.from,e.text,e)
   break
  }
 }
 // Return a still-pending typed submission to its editor on forced pauses.
 // It has no story effect and must never be retried without an explicit Send.
 // A deliberate interruption, channel change or committed answer stays final.
 private suspend() {
  const t=this.current
  this.interrupt()
  if(t?.kind==='text'&&!t.received)t.restore?.(t.id,t.words)
 }
 pause(on:boolean) {
  this.paused=on
  if(on){this.suspend();this.pending=this.pending.filter(urgent)}
 }
 dispose() {
  if(this.disposed)return
  this.interrupt()
  this.disposed=true
  this.probe++
  this.checking=false
  this.pending=[]
  if(typeof window!=='undefined'){
   window.removeEventListener('blur',this.blur)
   window.removeEventListener('pagehide',this.blur)
   document.removeEventListener('visibilitychange',this.visibility)
  }
  this.headset.dispose()
 }
}
