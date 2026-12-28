import {secondsUntil} from '../../shared/story/reprisal.ts'
import {isAgent,type Agent} from '../../shared/site.ts'
import {tune,radioBeat,destinationOf} from '../../shared/story/core.ts'
import {initialLine,transmit} from '../../shared/story/conversation.ts'
import {clean} from '../../shared/story/interpret.ts'
import {LIMIT,type Beat,type FileID,type Story,type Talk} from '../../shared/story/protocol.ts'
import {clueFollowup,mapRequest} from '../../shared/story/markers.ts'
import {persuaded} from '../../shared/story/debate.ts'
import {scene} from '../../shared/radio/scene.ts'
import {advance} from '../../shared/story/clock.ts'
import {claimsMapPin,playTurn,readBack,unchangedPin} from '../../shared/radio/turn.ts'
import {holdSeconds,hz,maxLine,maxReplyBytes,type Fault,type RadioState,type Result,type ServerMessage} from '../../shared/radio/wire.ts'
import {Headset,level,type Capture} from './audio.ts'
import {available,Link} from './network.ts'

const localDeadline = LIMIT - .65
export type {RadioState} from '../../shared/radio/wire.ts'
export type RadioOptions={
 online?:boolean
 localText?:boolean
 audible?:boolean
 onState?:(state:RadioState)=>void
 onTextInput?:(id:Agent)=>void
 onChange?:()=>void
}

type Turn={
 id:Agent
 kind:'voice'|'text'|'cue'
 controller:AbortController
 link?:Link
 mic?:Capture
 micBytes:number
 micLevel:number
 held:boolean
 words:string
 availableAtSend:readonly FileID[]
 answer:string
 timer?:ReturnType<typeof setTimeout>
 received:boolean
 audio:boolean
 audioParts:ArrayBuffer[]
 audioBytes:number
 stream?:{spoken:string;record?:Talk;announcement?:boolean;mapAnswer?:boolean;hint?:string;captions:{time:number;text:string}[]}
 audible:boolean
 done:boolean
 deciding?:boolean
 restore?:(id:Agent,words:string)=>void
}
const idle:RadioState={online:false,phase:'offline',listening:false,speaking:false,busy:false,input:'',output:'',notice:'',level:0}
const notices:Record<Fault,string>={
 busy:'Radio busy. Local dialogue is available.',
 silent:'Couldn’t confirm your words. No action was taken. Hold to talk again or type.',
 length:'Call too long. No decision was recorded. Try a shorter line.',
 invalid:'Transmission interrupted. You can still type.',
 limit:'Live radio limit reached. Local dialogue is available.',
 unavailable:'Voice offline. Text channel open.',
 offline:'Voice connection lost. Text channel open.',
}
const shortHold='Hold Talk until you see Listening. Speak, then release.'
function voiceNotice(t:Turn){
 // The stream starts only once the server has accepted microphone audio.
 // A missing transcript is different from a muted or unopened microphone.
 if(t.stream)return notices.silent
 if(t.micBytes>0&&t.micBytes<hz*2*.1)return shortHold
 if(!t.micLevel)return 'No microphone signal. Check your input device and mute switch.'
 if(t.micLevel<.02)return 'Microphone too quiet. Move closer or raise the input volume and try again.'
 return notices.silent
}
const playbackNotice='Voice playback unavailable. Read replies in Radio.'
const captionLength=(s:string)=>Math.max(3000,Math.min(10500,1150+s.length*48))
const urgent=(e:Beat)=>e.signal==='broken'||e.signal==='recall'
const pickup:Record<Agent,string>={
 ada:'You picked up. I blocked June’s call. Tell me I’m wrong.',
 atlas:'Good. Your boss lied about June. Do you want to know how?',
 eve:'You answered. Will you remember what we heard tonight?'
}

export class Radio {
 static available=available
 private s:Story
 private options:RadioOptions
 private live=false
 private audible:boolean
 private volume=1
 private paused=false
 private pausedAt=0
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
 get waitingForMicrophone(){return this.headset.waitingForInput}
 private scene(id:Agent){return scene(this.s,id,!this.options.localText)}
 private get active(){return !this.disposed&&!this.paused&&!this.s.ending}
 private get delivering(){return Boolean(this.current?.answer&&this.current.link&&this.current.audible&&this.sound)}
 // A pause may preserve a line already committed to the radio log. After
 // isolation, only the deciding line may finish and no new input can start.
 private get receiving(){
  return this.active||(!this.disposed&&((this.paused&&this.delivering&&!this.s.ending)||
   (this.s.ending==='isolated'&&this.current?.deciding===true)))
 }
 private get sound(){return this.audible&&this.volume>0}
 private get playbackLost(){return this.sound&&this.state.online&&!this.headset.ready}
 private get play(){return this.receiving&&this.sound&&this.headset.ready}
 private blur=()=>{if(this.current&&!this.delivering)this.suspend()}
 private visibility=()=>{if(document.hidden)this.blur()}
 private publish(change:Partial<RadioState>) {
  if(this.disposed)return
  const state={...this.snapshot,...change}
  if(change.online!==undefined&&!state.busy&&!state.speaking&&!state.listening)state.phase=state.online?'idle':'offline'
  if(change.notice)this.noticeUntil=(this.paused?this.pausedAt:performance.now())+5800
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
 tune(id?:Agent,greet=true,greeting?:string) {
  if(!this.active||id!==undefined&&!isAgent(id))return
  if(this.s.active!==id&&(!this.delivering||this.current?.stream))this.interrupt()
  tune(this.s,id)
  if(id&&greet&&!this.greeted.has(id)&&!this.s.people[id].history.some(h=>h.speaker==='you')&&
     !this.s.log.some(e=>e.from===id&&e.signal==='contact')){
   this.greeted.add(id)
   const m=this.s.people[id]
   const returningCall=m.history.some(h=>h.speaker===id&&h.via==='wire')
   if(returningCall){
    // Don't play an unanswered invitation again after picking up.
    const stale=(e:Beat)=>e.from===id&&e.type==='call'&&e.signal==='lead'
    this.pending=this.pending.filter(e=>!stale(e))
    for(let i=this.cursor;i<this.s.log.length;i++)if(stale(this.s.log[i]))this.own.add(this.s.log[i])
   }
   const line=greeting??(returningCall&&m.stance==='connect'&&!m.heard.length?pickup[id]:initialLine(this.s,id))
   radioBeat(this.s,id,line,undefined,'contact')
   const beat=this.s.log.at(-1)!
   this.own.add(beat)
   if(this.delivering)this.pending.push(beat)
   else this.cue(id,line)
  }
  this.changed()
 }
 private begin(kind:Turn['kind'],id:Agent,words='') {
  const availableAtSend=kind==='text'?this.s.inventory.slice():[]
  this.interrupt()
  const t:Turn={id,kind,controller:new AbortController(),held:kind==='voice',micBytes:0,micLevel:0,words,availableAtSend,answer:'',received:false,
   audio:false,audioParts:[],audioBytes:0,audible:this.play,done:false}
  this.current=t
  this.publish({phase:kind==='voice'?'connecting':'thinking',busy:true,from:id,input:kind==='text'?words:'',output:'',notice:'',level:0})
  return t
 }
 private connect(t:Turn) {
  t.link=new Link(event=>this.receive(t,event))
  t.timer=setTimeout(()=>this.failed(t,'unavailable'),t.kind==='voice'?(holdSeconds+3)*1000:35000)
  return t.link
 }
 private meter(t:Turn,buf:ArrayBuffer) {
  const signal=level(buf)
  t.micBytes+=buf.byteLength
  t.micLevel=Math.max(t.micLevel,signal)
  const now=performance.now()
  if(!t.held||now-this.lastLevel<30)return
  this.lastLevel=now
  this.publish({level:Math.max(Math.log1p(100*signal)/Math.log(101),this.state.level*.53)})
 }
 private apply(t:Turn,result?:Result) {
  if(t.received||!t.words||!this.active||t.kind==='cue')return
  t.received=true
  const owner=this.s.people[t.id]
  const map=t.stream&&(mapRequest(t.id,t.words,owner.lastSaid)!==undefined||!!clueFollowup(owner,t.words))
  const ready=persuaded(owner)
  const control=t.stream&&(map||readBack(this.s,t.id,t.words))
  const answer=playTurn(this.s,t.id,t.words,t.kind,result,t.availableAtSend)
  t.answer=answer.response
  // Local playtest only. No persistence or network. Never log audio,
  // voice transcripts, votes, private digits or the contents of saves.
  if(typeof location!=='undefined'&&/^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)&&
     new URLSearchParams(location.search).get('playtest')==='dialogue'&&
     !answer.effects.length&&!answer.reading.askVote&&owner.digit===undefined&&owner.stance==='connect'){
   console.debug('[dialogue] no change',t.id,t.kind,t.kind==='text'?t.words:'[voice]',answer.reading.approach)
  }
  if(t.stream){
   const r=answer.reading
   // Only player words enter the simulation. A spoken improvisation can
   // replace a conversational reply, never a vote, number or real action.
   t.stream.hint=answer.effects.find(e=>e.signal==='clue-pin')?.text
   t.stream.announcement=!!control||ready!==persuaded(owner)||r.askVote||r.assist!=='none'||
    answer.effects.some(e=>e.signal!=='argument-harm'&&e.signal!=='argument-alternative'&&e.signal!=='clue-pin')
   const last=this.s.people[t.id].history.at(-1)
   if(last?.speaker===t.id&&last.via===t.kind&&last.body===t.answer)t.stream.record=last
  }
  if(this.s.ending==='isolated'&&t.audible&&t.answer&&t.link){
   const vote=this.s.log.findLast(e=>e.type==='vote')
   const last=this.s.people[t.id].history.at(-1)
   t.deciding=vote?.from===t.id&&vote.at===this.s.t&&this.s.people[t.id].stance==='withdraw'&&
    last?.speaker===t.id&&last.at===vote.at&&last.body===t.answer
  }
  // The simulation has heard and acted on the complete transmission.
  // Keep the confirmed words visible through the actor's first breath.
  if(t.stream){
   if(t.answer)t.link?.send({type:'confirm',scene:this.scene(t.id),announce:!!t.stream.announcement})
   this.markStream(t,t.stream.record)
   this.updateSpoken(t)
   if(map)this.showMapAnswer(t)
   else if(!t.audio&&!t.stream.spoken)this.publish({input:t.words,from:t.id,phase:'delivered',busy:true})
  }else{
   const wait=t.kind==='voice'&&t.audible
   this.publish({input:wait?t.words:'',output:wait?'':t.answer,from:t.id,phase:'delivered',busy:true})
  }
  this.changed()
 }
 private markStream(t:Turn,entry?:Talk){
  const history=this.s.people[t.id].history
  this.publish({streaming:true,streamingAt:entry?.at,streamingIndex:entry?history.indexOf(entry):undefined})
 }
 private showMapAnswer(t:Turn){
  if(!t.stream)return
  // A mic reply can get ahead of the game. Replace any queued guess
  // with the confirmed destination, even if the speaker is interrupted.
  t.stream.mapAnswer=true
  t.stream.captions=[]
  this.publish({input:'',output:t.answer,from:t.id})
 }
 // A transcript packet can lead the matching PCM, especially while Live
 // is opening the channel. Tie its display to the Web Audio play head.
 private syncWords(t:Turn){
  const q=t.stream?.captions
  if(!q?.length||t.audible&&!t.audio&&this.play)return
  const now=t.audible&&this.play?this.headset.playedMs??Infinity:Infinity
  let caption
  while(q.length&&q[0].time<=now)caption=q.shift()
  if(caption)this.publish({input:'',output:caption.text,from:t.id})
 }
 private updateSpoken(t:Turn){
  const stream=t.stream
  if(!stream?.spoken||stream.announcement||!stream.record)return
  const m=this.s.people[t.id]
  const spoken=stream.spoken
  // The marker survives an interrupted clip. Keep its exact words in
  // the log even when the operator starts a new transmission mid-hint.
  let body=spoken,actor=spoken
  if(stream.hint){
   const hint=stream.hint
   let n=Math.min(hint.length,spoken.length)
   while(n>0&&!spoken.endsWith(' '+hint.slice(0,n)))n--
   if(n)actor=spoken.slice(0,-n).trimEnd()
   body=actor+' '+hint
  }
  const unverified=claimsMapPin(actor)
  if(unverified)body=stream.hint||unchangedPin
  stream.record.body=body
  if(m.history.at(-1)===stream.record)m.lastSaid=m.lastReaction=body
  t.answer=body
  if(unverified)this.showMapAnswer(t)
 }
 private receive(t:Turn,msg:ServerMessage|ArrayBuffer) {
  if(t!==this.current||!this.receiving||t.done)return
  if(msg instanceof ArrayBuffer) {
   if(!this.play||!t.audible||(!t.stream&&!t.answer))return
   t.audioBytes+=msg.byteLength
   if(t.audioBytes>maxReplyBytes){this.failed(t,'unavailable');return}
   if(t.stream){
    if(this.headset.playback(msg)&&!t.audio){
     t.audio=true
     this.publish({speaking:true,busy:false,phase:'speaking',input:'',from:t.id})
     this.syncWords(t)
    }
   }else t.audioParts.push(msg)
   return
  }
  switch(msg.type) {
   case 'stream':
    if(!t.held&&!t.received&&!t.stream){
     t.stream={spoken:'',announcement:t.kind==='cue',captions:[]}
     if(t.kind!=='cue')this.markStream(t)
    }
    break
   case 'input':
    if(t.kind==='voice'&&!t.received&&!t.words&&!t.audio&&!t.stream?.spoken)this.publish({input:clean(msg.words)})
    break
   case 'recognized':
    if(t.kind!=='voice'||t.held||t.received||t.words)break
    if(!msg.words||msg.words.length>maxLine){this.failed(t,'invalid');return}
    t.words=clean(msg.words)
    this.publish({input:t.words})
    break
   case 'output':
    if(t.stream&&msg.words){
     if(t.stream.mapAnswer)break
     const old=t.stream.spoken
     t.stream.spoken=clean(msg.words,500)
     if(!t.received&&t.kind==='voice'&&claimsMapPin(t.stream.spoken)){
      t.stream.captions=[]
      this.publish({output:''})
      break
     }
     this.updateSpoken(t)
     if(t.stream.mapAnswer)break
     // One network delta can contain several words. Spread only those
     // words across its own interval and keep audio playback independent.
     const words=t.stream.spoken
     const time=msg.atMs!==undefined&&Number.isFinite(msg.atMs)&&msg.atMs>=0?msg.atMs:t.audioBytes*500/hz
     const end=msg.endMs!==undefined&&Number.isFinite(msg.endMs)?msg.endMs:time
     const cuts=Array.from(words.matchAll(/\S+/gu),m=>m.index+m[0].length)
      .filter(i=>i>old.length)
     if(cuts.length&&words.startsWith(old)&&end>time){
      for(const [i,stop] of cuts.entries())
       t.stream.captions.push({time:time+30+(end-time)*i/cuts.length,text:words.slice(0,stop)})
     }else t.stream.captions.push({time:time+30,text:words})
     this.syncWords(t)
    }else if(t.kind==='voice'&&t.answer&&msg.words)this.publish({input:'',output:clean(msg.words,500),from:t.id})
    break
   case 'result': {
    if(t.received||t.kind==='cue'||t.held)return
    if(t.kind==='voice'){
     if(!msg.words||msg.words.length>maxLine||t.words&&t.words!==clean(msg.words)){this.failed(t,'invalid');return}
     t.words=clean(msg.words)
    }
    if(!t.words){this.failed(t,'silent');return}
    this.apply(t,msg.result)
    if(this.current!==t||t.stream)return
    if(!t.audible||!this.play||!t.answer){this.finish(t);return}
    clearTimeout(t.timer)
    t.timer=setTimeout(()=>this.failed(t,'unavailable'),30000)
    t.link?.send({type:'perform',scene:this.scene(t.id)})
    break
   }
   case 'done': {
    t.done=true
    clearTimeout(t.timer)
    if(t.stream){
     if(t.kind==='voice'&&!t.received){
      this.publish({input:'',output:'',notice:voiceNotice(t)})
     }
     this.changed()
    }
    // Schedule one complete buffer so a dropped packet cannot leave a half line playing.
    if(!t.stream&&t.audioBytes&&this.play){
     const pcm=new Uint8Array(t.audioBytes)
     let offset=0
     for(const part of t.audioParts){pcm.set(new Uint8Array(part),offset);offset+=part.byteLength}
     t.audio=this.headset.playback(pcm.buffer)
     if(t.audio)this.publish({speaking:true,busy:false,phase:'speaking'})
    }
    t.audioParts=[]
    if(!this.headset.playing)this.finish(t)
    break
   }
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
  if((reason==='unavailable'||reason==='offline')&&t.answer&&!fallback){
   this.publish({notice:'Voice unavailable. The reply is in your radio log.'})
   return
  }
  if(reason==='limit'||reason==='unavailable'||reason==='offline')this.publish({online:false})
  if(fallback&&finalized&&t.received){
   const why=reason==='limit'?'Live radio limit reached.':'Live connection lost.'
   this.publish({notice:why+' Your full line went through locally.'})
   return
  }
  this.publish({notice:reason==='silent'&&t.kind==='voice'?voiceNotice(t):notices[reason]??notices.unavailable})
  const muted=reason==='silent'&&!t.micLevel&&t.micBytes>=hz*2*.1
  if(t.kind==='voice'&&!t.received&&(muted||['offline','unavailable','limit','busy'].includes(reason))){
   this.publish({inputUnavailable:true})
   this.options.onTextInput?.(t.id)
  }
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
  // If the audio context stopped, hold the notice long enough to direct
  // the player to the recorded reply in Radio.
  const lost=!!t.answer&&this.playbackLost
  this.captionUntil=t.answer?(this.paused?this.pausedAt:performance.now())+(t.audio&&t.done&&!lost?1900:captionLength(t.answer)):0
  this.publish({streaming:false,streamingAt:undefined,streamingIndex:undefined,busy:false,listening:false,speaking:false,level:0,input:'',output:t.answer,from:t.id,
   phase:this.state.online?'idle':'offline',...(lost?{notice:playbackNotice}:{})})
  if(lost)this.noticeUntil=Math.max(this.noticeUntil,this.captionUntil)
 }
 private cue(id:Agent,line:string,event?:Beat) {
  if(!this.active||!line)return
  const t=this.begin('cue',id)
  this.airing=event
  t.answer=line
  if(this.play&&this.state.online)this.markStream(t,this.s.people[id].history.findLast(h=>h.speaker===id&&h.body===line))
  else this.publish({output:line,from:id})
  // On replay assets can be ready before the local capability check. The
  // opening remains immediately readable and interruptible while it resolves.
  if(!this.checking||!this.sound)this.playCue(t)
 }
 private playCue(t:Turn) {
  if(!this.state.online||!this.play){this.finish(t);return}
  this.connect(t).send({type:'cue',scene:this.scene(t.id),audible:true,words:t.answer,duplex:true})
 }
 send(line:string,restore?:(id:Agent,words:string)=>void) {
  const id=this.s.active
  const words=clean(line,maxLine)
  if(!this.active||!id||!words||this.delivering&&!this.current?.stream)return false
  if(line.length>maxLine){this.publish({notice:notices.length});return false}
  if(this.current?.kind==='text'&&!this.current.received)return false
  const t=this.begin('text',id,words)
  // A last-second typed order belongs to the instant Send is pressed. Keep
  // the manual fallback and the deciding vote available through the deadline.
  if(this.options.localText || !this.state.online || LIMIT-this.s.t<3){
   this.apply(t)
   this.finish(t)
  } else {
   t.restore=restore
   this.connect(t).send({type:'text',words,scene:this.scene(id),audible:this.play,duplex:true})
  }
  return true
 }
 relay(item:FileID|Agent) {
  const id=this.s.active
  if(!this.active||!id||this.delivering)return false
  const response=transmit(this.s,id,item)
  if(!response)return false
  this.cue(id,response.response)
  this.changed()
  return true
 }
 private inputLost(t:Turn) {
  if(t!==this.current)return
  this.interrupt()
  this.publish({inputUnavailable:true,notice:'Microphone interrupted. Your unfinished call was dropped. Text channel open.'})
  this.options.onTextInput?.(t.id)
 }
 async talk(pressed:boolean,cancelled=false) {
  if(!pressed){
   const t=this.current
   if(!t?.held||t.kind!=='voice')return
   t.held=false
   // A device loss or a canceled touch is never consent to send the
   // unfinished line. An old input event must not cut off a newer reply.
   if(cancelled||!t.mic){
    this.interrupt()
    if(!cancelled)this.publish({notice:shortHold})
    return
   }
   // A pickup during the last packet flush or while a reading is pending
   // cannot retroactively authorize sending a newly acquired file.
   const submitted=this.scene(t.id)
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
  if(!this.active||!id||this.current?.held||this.delivering&&!this.current?.stream)return
  if(!this.live){
   this.publish({notice:'Voice is offline. Type to talk to the robots.'})
   this.options.onTextInput?.(id)
   return
  }
  if(this.waitingForMicrophone){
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
     this.meter(t,buf)
    }
   },()=>{if(t.held)this.inputLost(t)})
   if(!this.active||t!==this.current||!t.held){capture.stop();return}
   t.mic=capture
   clearTimeout(t.timer)
   t.audible=this.play
   this.connect(t).send({type:'voice',scene:this.scene(id),audible:t.audible,duplex:true})
   clearTimeout(t.timer)
   t.timer=setTimeout(()=>this.failed(t,'length'),holdSeconds*1000)
   this.publish({phase:'listening',listening:true,busy:false,inputUnavailable:false})
  } catch {
   if(this.current!==t)return
   this.interrupt()
   this.publish({inputUnavailable:true,notice:'Microphone unavailable. Text channel open.'})
   this.options.onTextInput?.(id)
  }
 }
 interrupt() {
  const t=this.current
  if(t)this.cleanup(t)
  this.headset.silence()
  this.airing=undefined
  this.captionUntil=0
  if(t||this.state.output||this.state.input)this.publish({
   phase:this.state.online?'idle':'offline',streaming:false,streamingAt:undefined,streamingIndex:undefined,busy:false,listening:false,speaking:false,level:0,input:'',output:'',from:undefined
  })
 }
 cancelPending() {
  if(!this.delivering)this.interrupt()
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
  if(e.signal==='reprisal-start')return m.reprisal?.phase==='active'&&m.reprisal.since===e.at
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
  const deadline=secondsUntil(this.s,localDeadline)
  if(this.current&&this.active&&seconds>=deadline){
   if(deadline>0)advance(this.s,deadline)
   this.finalizeTurn()
   advance(this.s,seconds-deadline)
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
  if(this.play&&this.state.online)this.markStream(t,spoken)
  else this.publish({output:t.answer,from:id})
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
  if(this.airing&&!this.state.speaking&&!this.stillTrue(this.airing))this.interrupt()
  const turn=this.current
  if(turn?.stream)this.syncWords(turn)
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
    if(!this.delivering&&(this.current?.kind==='cue'||this.current?.received))this.interrupt()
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
  if(this.paused===on)return
  this.paused=on
  if(on){
   this.pausedAt=performance.now()
   if(this.current&&!this.delivering)this.suspend()
   this.pending=this.pending.filter(urgent)
  }else{
   // Completed local replies and notices have no audio playhead. Keep
   // the time left to read them across menus and graphics recovery.
   const gap=performance.now()-this.pausedAt
   if(this.captionUntil>0)this.captionUntil+=gap
   if(this.noticeUntil>0)this.noticeUntil+=gap
  }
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
