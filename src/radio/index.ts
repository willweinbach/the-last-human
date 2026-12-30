import {lostTakes} from './lost.ts'
import {recordedCall} from './calls.ts'
import {Arrival,type Bed,type OpeningRecord} from './arrival.ts'
import {secondsUntil} from '../../shared/story/reprisal.ts'
import {isAgent,type Agent} from '../../shared/site.ts'
import {tune,radioBeat,destinationOf,finish} from '../../shared/story/core.ts'
import {initialLine,transmit} from '../../shared/story/conversation.ts'
import {clean} from '../../shared/story/interpret.ts'
import {LIMIT,type Beat,type FileID,type Story,type Talk} from '../../shared/story/protocol.ts'
import {clueFollowup,mapRequest} from '../../shared/story/markers.ts'
import {persuaded} from '../../shared/story/debate.ts'
import {scene} from '../../shared/radio/scene.ts'
import {advance} from '../../shared/story/clock.ts'
import {claimsMapPin,playTurn,readBack,unchangedPin} from '../../shared/radio/turn.ts'
import {holdSeconds,hz,hostedTurnMs,maxLine,maxReplyBytes,uploadWindowMs,type Fault,type RadioState,type Result} from '../../shared/radio/wire.ts'
import {Headset,level,type Capture} from './audio.ts'
import {available,capability,Link} from './network.ts'
import {HostedLink,type HostedEvent} from './hosted.ts'

const localDeadline = LIMIT - .65
export type {RadioState} from '../../shared/radio/wire.ts'
export type RadioOptions={
 online?:boolean
 localText?:boolean
 audible?:boolean
 onState?:(state:RadioState)=>void
 onTextInput?:(id:Agent)=>void
 onPermission?:()=>void
 confirmHold?:(signal:AbortSignal)=>Promise<boolean>
 onChange?:()=>void
 onPlayerTurn?:(id:Agent,input:'voice'|'text')=>void
 opening?:{first:boolean; air:()=>Bed; resume?:OpeningRecord}
}

type Turn={
 id:Agent
 kind:'voice'|'text'|'cue'
 controller:AbortController
 link?:Link|HostedLink
 recording?:boolean // undefined before lookup, false after a missed take
 mic?:Capture
 micBytes:number
 micLevel:number
 held:boolean
 words:string
 availableAtSend:readonly FileID[]
 heardThrough?:number
 answer:string
 approved?:string
 sentAt:number
 recognizingAt?:number
 answeredAt?:number
 drainedAt?:number
 printed?:boolean
 zeroAt?:number
 onReturn?:HostedEvent[]
 timer?:ReturnType<typeof setTimeout>
 received:boolean
 audio:boolean
 audioParts:ArrayBuffer[]
 audioBytes:number
 stream?:{spoken:string;record?:Talk;announcement?:boolean;fullCaption?:boolean;hint?:string;captions:{time:number;text:string}[]}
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
 private hosted=false
 private liveModel=false
 private unclear=0
 private audible:boolean
 private volume=1
 private paused=false
 private pausedAt=0
 private disposed=false
 private probe=0
 private checking=false
 private retryAt=Infinity
 private limitedUntil=0
 private probed=false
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
 private pendingGreeting?:{id:Agent;line?:string}
 private suspendedAt=0
 private advancedBy=0
 private parked=new WeakMap<Beat,number>()
 private invitations=new WeakSet<Beat>()
 private interrupted=new WeakMap<Beat,number>()
 private airingSince=0
 readonly arrival?:Arrival

 constructor(story:Story,options:RadioOptions={}) {
  this.s=story
  this.options=options
  if(options.opening)this.arrival=new Arrival(story,options.opening.first,options.opening.resume)
  if(options.opening?.resume){
   for(const id of options.opening.resume.introduced)this.greeted.add(id)
  }
  this.audible=options.audible??true
  this.live=options.online??false
  this.cursor=story.log.length
  if(typeof window!=='undefined'){
   window.addEventListener('blur',this.blur)
   window.addEventListener('pagehide',this.blur)
   document.addEventListener('visibilitychange',this.visibility)
  }
 }
 get playing(){return this.headset.playing}
 get state():RadioState{return this.snapshot}
 get waitingForMicrophone(){return this.headset.waitingForInput}
 private scene(id:Agent){return scene(this.s,id,!this.options.localText)}
 private get active(){return !this.disposed&&!this.paused&&!this.s.ending}
 private get submitted(){
  const t=this.current
  return t?.kind==='voice'&&!t.held&&!!t.mic&&!t.received
 }
 // Let only the last sentence already sent cross zero. The game clock
 // reads 00:00 and controls stay closed while its final words arrive.
 get settling(){return this.s.t>=LIMIT&&!this.s.ending}
 private retune?:{id?:Agent;greet:boolean;greeting?:string}
 private get delivering(){
  const t=this.current
  return Boolean(t?.answer&&(t.link||t.recording)&&t.audible&&this.sound)
 }
 private get canInterruptPlayback(){
  const t=this.current
  // A scripted line is already in the log. If its recording fails, the
  // player can still cut in while the hosted backup waits for a ticket.
  return !this.delivering||!!t?.stream||(t?.kind==='cue'&&t.link instanceof HostedLink)
 }
 // A pause may preserve a line already committed to the radio log. After
 // isolation, only the deciding line may finish and no new input can start.
 private get receiving(){
  return this.active||(!this.disposed&&((this.paused&&this.delivering&&!this.s.ending)||
   (this.s.ending==='isolated'&&this.current?.deciding===true)))
 }
 private get sound(){return this.audible&&this.volume>0}
 private playbackLost(t:Turn){return this.sound&&(this.state.online||t.recording)&&!this.headset.outputReady}
 private get play(){return this.receiving&&this.sound&&this.headset.outputReady}
 recoverOutput(){
  if(this.active&&this.sound)this.headset.recoverOutput()
 }
 private blur=()=>{if(this.current&&!this.delivering&&!this.submitted)this.suspend()}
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
 private playQueuedCue(){
  const t=this.current
  if(t?.kind==='cue'&&!t.recording&&!t.link)this.playCue(t)
 }
 async enable() {
  if(!this.active||!this.live)return
  const token=++this.probe
  // Keep a captioned call queued while the audio device wakes up, even
  // when the service must stay offline until its retry deadline.
  this.checking=true
  // Resuming the shift or toggling the radio cannot shorten or extend
  // an outstanding Retry-After. The next automatic probe uses its deadline.
  if(this.limitedUntil>performance.now()){
   this.retryAt=this.limitedUntil
   if(!this.state.retryVoice)this.publish({online:false,retryVoice:true,notice:notices.limit})
   if(this.sound)await this.headset.enable()
   if(token!==this.probe)return
   this.checking=false
   this.playQueuedCue()
   return
  }
  const audio=this.sound?this.headset.enable():Promise.resolve(true)
  // The cast recordings can start as soon as the audio device is ready,
  // even when checking the live service is slow or it is unavailable.
  void audio.then(ready=>{
   if(ready&&token===this.probe&&this.checking)this.playQueuedCue()
  })
  // During initial asset loading a timed-out capability check can leave
  // the opening call silent until the regular ten-second retry. Retry
  // only that GET, while its question is still readable and interruptible.
  const info=await capability(false).catch(error=>{
   if(error?.name==='TimeoutError'&&!this.probed&&token===this.probe&&this.live&&this.active)
    return capability(false).catch(()=>undefined)
  })
  const status=info?.online
  if(this.disposed||token!==this.probe||!this.live)return
  this.hosted=!!(info?.online&&info.hosted)
  this.liveModel=!!(info?.online&&info.live)
  const online=status===true,retryVoice=status===undefined||!!info?.retry
  if(retryVoice)this.retryAt=performance.now()+(info?.retry||10000)
  if(info?.online===false&&info.limited)this.limitedUntil=this.retryAt
  // A resume probes capability again. Leave a stable local session
  // alone, including an unrelated message the player is still reading.
  const changed=!this.probed||this.state.online!==online||!!this.state.retryVoice!==retryVoice
  this.probed=true
  if(changed){
   if(online)this.recovered()
   else this.publish({online,retryVoice,notice:this.limitedUntil>performance.now()?notices.limit:notices.unavailable})
  }
  const canPlay=await audio
  if(this.disposed||token!==this.probe||!this.live)return
  this.checking=false
  if(!canPlay && online && this.sound)this.publish({notice:playbackNotice})
  this.playQueuedCue()
 }
 private recovered(){
  this.retryAt=Infinity
  this.limitedUntil=0
  const notify=this.state.retryVoice&&!this.state.inputUnavailable
  this.publish({online:true,retryVoice:false,notice:notify?'Voice is back.':''})
 }
 // A capability read can renew a host-only session. No microphone or
 // player input is involved. Respect the service's backoff on resume.
 private async checkAgain(){
  const token=this.probe
  this.retryAt=performance.now()+10000
  const info=await capability(false).catch(()=>undefined)
  if(info?.retry&&token===this.probe)this.retryAt=performance.now()+info.retry
  if(info?.online===false&&info.limited&&token===this.probe)this.limitedUntil=this.retryAt
  if(info?.online&&token===this.probe&&this.active&&this.live&&this.state.retryVoice&&!this.current){
   this.hosted=info.hosted
   this.liveModel=info.live
   this.recovered()
  }
 }
 deferEditor(key:string){
  this.publish({notice:'Voice unavailable. '+key+' · Type a reply.'})
 }
 prepareGreeting(id:Agent,line:string,alternate?:string) {
  if(!this.live||!this.active||!this.sound)return
  const url=recordedCall(id,line)
  if(!url)return
  this.headset.prepareCall(url,alternate?recordedCall(id,alternate):undefined)
  return this.headset.readyCall(url)
 }
 setOnline(flag:boolean) {
  if(this.disposed)return
  this.live=flag
  this.probe++
  this.checking=false
  if(!flag){
   this.headset.discardCall()
   this.interrupt()
   this.retryAt=Infinity
   this.publish({online:false,retryVoice:false,notice:''})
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
   this.headset.discardCall()
   this.headset.silence()
   const t=this.current
   if(t?.answer){
    this.finish(t)
   } else if(this.state.speaking)this.publish({speaking:false,level:0})
  } else if(this.live&&this.active)void this.headset.enable()
 }
 tune(id?:Agent,greet=true,greeting?:string,keepReply=false) {
  if(!this.active||this.settling||id!==undefined&&!isAgent(id))return
  if(this.submitted){
   this.retune={id,greet,greeting}
   return
  }
  this.arrival?.select()
  this.pendingGreeting=undefined
  // A number key can pick up an unsolicited transmission while its
  // audio is still connecting, playing or waiting to be read. Keep the
  // same line and subtitle. A deliberate change away still hangs up.
  if(id&&this.state.from===id&&(this.state.output||this.current?.kind==='cue')){
   tune(this.s,id)
   this.greeted.add(id)
   this.changed()
   return
  }
  if(!keepReply&&this.s.active!==id&&this.canInterruptPlayback)this.interrupt()
  tune(this.s,id)
  if(id&&greet&&!this.greeted.has(id)&&!this.s.people[id].history.some(h=>h.speaker==='you')&&
     !this.s.log.some(e=>e.from===id&&e.signal==='contact')){
   // Keep the last dial selection separate from incoming calls. Wait
   // for clear air before writing history or replacing an unanswered lead.
   const bed=this.options.opening?.air()
   if(this.delivering||bed?.announcing||bed?.recording||this.arrival&&!this.arrival.quiet){
    this.pendingGreeting={id,line:greeting}
    this.changed()
    return
   }
   this.greeted.add(id)
   const m=this.s.people[id]
   const returningCall=m.history.some(h=>h.speaker===id&&h.via==='wire')
   if(returningCall){
    // Don't play an unanswered invitation again after picking up.
    const stale=(e:Beat)=>e.from===id&&e.type==='call'&&e.signal==='lead'
    this.pending=this.pending.filter(e=>!stale(e))
    for(let i=this.cursor;i<this.s.log.length;i++)if(stale(this.s.log[i]))this.own.add(this.s.log[i])
   }
   const line=greeting??(returningCall&&m.stance==='connect'&&!m.heard.length?pickup[id]:
     this.arrival?.greeting(id)??initialLine(this.s,id))
   radioBeat(this.s,id,line,undefined,'contact')
   const beat=this.s.log.at(-1)!
   this.own.add(beat)
   this.cue(id,line)
  }
  this.changed()
 }
 private begin(kind:Turn['kind'],id:Agent,words='') {
  if(kind!=='cue')this.pendingGreeting=undefined
  const cut=this.submitted
  const availableAtSend=kind==='text'?this.s.inventory.slice():[]
  this.interrupt()
  const heardThrough=kind==='cue'?undefined:this.s.people[id].history.length
  const t:Turn={id,kind,heardThrough,sentAt:performance.now(),controller:new AbortController(),held:kind==='voice',micBytes:0,micLevel:0,words,availableAtSend,answer:'',received:false,
   audio:false,audioParts:[],audioBytes:0,audible:this.play,done:false}
  this.current=t
  this.publish({microphoneTurn:kind==='voice',written:false,phase:kind==='voice'?'connecting':'thinking',busy:true,from:id,input:kind==='text'?words:'',output:'',notice:cut?'Your last sentence was cut off. Say it again.':'',level:0})
  return t
 }
 private connect(t:Turn) {
  const sink=(event:HostedEvent|ArrayBuffer)=>this.receive(t,event)
  t.link=this.hosted?new HostedLink(sink,delay=>{
   if(this.current!==t)return
   this.limitedUntil=this.retryAt=performance.now()+delay
   this.publish({online:false,retryVoice:true})
  },this.liveModel):new Link(sink)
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
  this.unclear=0
  const owner=this.s.people[t.id]
  const map=t.stream&&(mapRequest(t.id,t.words,owner.lastSaid)!==undefined||!!clueFollowup(owner,t.words))
  const ready=persuaded(owner)
  const control=t.stream&&(map||readBack(this.s,t.id,t.words))
  const answer=playTurn(this.s,t.id,t.words,t.kind,result,t.availableAtSend,t.heardThrough)
  this.options.onPlayerTurn?.(t.id,t.kind)
  t.approved=t.answer=answer.response
  t.answeredAt=performance.now()
  this.arrival?.spoken(t.id)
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
   t.stream.announcement=answer.scripted||!!control||ready!==persuaded(owner)||r.askVote||r.assist!=='none'||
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
   if(answer.scripted||map||this.hosted&&!this.streaming(t))this.showFullReply(t)
   else if(!t.audio&&!t.stream.spoken)this.publish({input:t.words,from:t.id,phase:'delivered',busy:true})
  }else{
   const wait=t.kind==='voice'&&t.audible
   this.publish({input:wait?t.words:'',output:wait?'':t.answer,from:t.id,phase:'delivered',busy:true})
  }
  this.changed()
 }
 private streaming(t:Turn){return t.link instanceof HostedLink&&t.link.streaming}
 private markStream(t:Turn,entry?:Talk){
  // Hosted speech returns a complete line. Progressive captions would
  // skip to its last page on a narrow display.
  if(this.hosted&&!this.streaming(t))return
  const history=this.s.people[t.id].history
  this.publish({streaming:true,streamingAt:entry?.at,streamingIndex:entry?history.indexOf(entry):undefined})
 }
 private showFullReply(t:Turn){
  if(!t.stream)return
  // Replace a queued guess with the confirmed destination or the
  // complete caption for a recording, even if the actor is interrupted.
  t.stream.fullCaption=true
  t.stream.captions=[]
  this.publish({input:'',output:t.answer,from:t.id})
 }
 // A transcript packet can lead the matching PCM, especially while Live
 // is opening the channel. Tie its display to the Web Audio play head.
 private syncWords(t:Turn){
  const q=t.stream?.captions
  if(t.printed||!q?.length||t.audible&&!t.audio&&this.play)return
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
   // A rejected map claim leaves only the clue, starting at word one.
   if(hint.startsWith(spoken))actor=''
   else{
    let n=Math.min(hint.length,spoken.length)
    while(n>0&&!spoken.endsWith(' '+hint.slice(0,n)))n--
    if(n)actor=spoken.slice(0,-n).trimEnd()
   }
   body=actor?actor+' '+hint:hint
  }
  const unverified=claimsMapPin(actor)
  if(unverified)body=stream.hint||unchangedPin
  stream.record.body=body
  if(m.history.at(-1)===stream.record)m.lastSaid=m.lastReaction=body
  t.answer=body
  if(unverified)this.showFullReply(t)
 }
 private receive(t:Turn,msg:HostedEvent|ArrayBuffer) {
  if(t!==this.current||t.done)return
  if(this.paused&&this.submitted){
   // A voluntarily released line belongs to its original channel.
   // Decode it on return, never behind a pause menu. Voice PCM is held
   // at the bridge until the client confirms the complete transcript.
   if(msg instanceof ArrayBuffer)return
   const queue=t.onReturn??=[]
   if(msg.type==='input'&&queue.at(-1)?.type==='input')queue.pop()
   if(queue.length<10)queue.push(msg)
   return
  }
  if(!this.receiving)return
  if(msg instanceof ArrayBuffer) {
   if(!this.play||!t.audible||(!t.stream&&!t.answer))return
   t.audioBytes+=msg.byteLength
   if(t.audioBytes>maxReplyBytes){this.failed(t,'unavailable');return}
   if(t.stream){
    t.drainedAt=undefined
    if(this.headset.playback(msg)&&!t.audio){
     t.audio=true
     this.publish({speaking:true,busy:false,phase:'speaking',input:'',from:t.id})
     this.syncWords(t)
    }
   }else t.audioParts.push(msg)
   return
  }
  switch(msg.type) {
   case 'fallback':
    if(msg.stage==='recognition'){
     // Keep the actual release time for the game deadline. The backup
     // recognizer gets its own timeout after a refused upload.
     t.recognizingAt=performance.now()
    }else{
     // An unplayed transcript can already have replaced the answer.
     // Restore the exact line before recorded speech.
     this.recoverLine(t)
     t.answeredAt=performance.now()
     this.publish({streaming:false,streamingAt:undefined,streamingIndex:undefined})
     this.showFullReply(t)
     this.changed()
    }
    break
   case 'stream':
    if(!t.held&&!t.received&&!t.stream){
     t.stream={spoken:'',announcement:t.kind==='cue',captions:[]}
     if(t.kind!=='cue')this.markStream(t)
    }
    break
   case 'verified': {
    if(!t.stream||!t.received||!t.approved)break
    // Stop queued samples on this turn, never an unrelated channel.
    // The bridge reports a conflict, the local case supplies the answer.
    // No microphone text, vote, private digit or case state in diagnostics.
    if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('playtest')==='dialogue'&&
       /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))
     console.debug('[dialogue] voice correction',msg.reason,msg.cut?'cut':'held')
    if(t.audio){
     this.headset.silence()
     t.audio=false
     t.drainedAt=undefined
    }
    const words=(msg.cut?'Not yet. ':'')+t.approved
    this.recoverLine(t)
    t.stream.announcement=true
    t.stream.captions=[]
    t.stream.spoken=''
    t.printed=true
    t.answer=words
    this.publish({input:'',output:words,from:t.id,written:true,speaking:false,level:0})
    break
   }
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
     if(t.stream.fullCaption)break
     const old=t.stream.spoken
     t.stream.spoken=clean(msg.words,500)
     if(!t.received&&t.kind==='voice'&&claimsMapPin(t.stream.spoken)){
      t.stream.captions=[]
      this.publish({output:''})
      break
     }
     this.updateSpoken(t)
     if(t.stream.fullCaption||t.printed)break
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
  this.recoverLine(t,true)
  this.finish(t)
  if((reason==='unavailable'||reason==='offline')&&t.answer&&!fallback){
   this.publish({notice:'Voice unavailable. The reply is in your radio log.'})
   return
  }
  if(reason==='limit'||reason==='unavailable'||reason==='offline'){
   const limited=reason==='limit'&&this.limitedUntil>performance.now()
   const retryVoice=reason!=='limit'||limited
   if(!limited)this.retryAt=retryVoice?performance.now()+10000:Infinity
   this.publish({online:false,retryVoice})
  }
  if(fallback&&finalized&&t.received){
   const why=reason==='limit'?'Live radio limit reached.':'Live connection lost.'
   this.publish({notice:why+' Your full line went through locally.'})
   return
  }
  this.publish({notice:reason==='silent'&&t.kind==='voice'?voiceNotice(t):notices[reason]??notices.unavailable})
  const muted=reason==='silent'&&!t.micLevel&&t.micBytes>=hz*2*.1
  if(t.kind==='voice'&&!t.received&&(muted||this.hosted&&reason==='silent'&&++this.unclear>=2||['offline','unavailable','limit','busy'].includes(reason))){
   if(muted)this.publish({inputUnavailable:true})
   this.options.onTextInput?.(t.id)
  }
 }
 // An interrupted take never becomes the answer to "Say that again".
 // Keep the complete reply that was committed with the player's action.
 private recoverLine(t:Turn,lost=false){
  const record=t.stream?.record
  if(t.done||!record||!t.approved)return
  if(lost&&t.audio&&this.state.output&&this.state.output!==t.approved)
   lostTakes.set(record,this.state.output)
  const m=this.s.people[t.id]
  if(m.history.at(-1)===record&&m.lastSaid===record.body){
   if(m.lastReaction===record.body)m.lastReaction=t.approved
   m.lastSaid=t.approved
  }
  record.body=t.answer=t.approved
 }
 private checkSilence(t:Turn,now:number){
  if(this.paused||t.held||t.done||this.headset.playing){
   if(this.headset.playing)t.drainedAt=undefined
   return
  }
  if(t.audio){
   // Network packets are often slightly farther apart than a packet's
   // duration. Time a stall after the last scheduled sample has played.
   t.drainedAt??=now
   if(now-t.drainedAt>=2500){
    if(this.streaming(t)){this.failed(t,'unavailable');return}
    this.recoverLine(t,true)
    this.finish(t)
   }
   return
  }
  if(t.answer&&!t.printed&&now-(t.answeredAt??t.sentAt)>=2500){
   const words=t.stream?.spoken
   // Don't replay the caption from the start if a late voice catches up.
   t.printed=true
   const line=words&&/[.!?…]["'”’)]?$/.test(words)?t.answer:t.approved||t.answer
   this.publish({input:'',output:line,from:t.id,written:true})
  }
  // Allow separate recognition and playback budgets even for a cold start.
  const queuedMs=this.streaming(t)&&t.kind==='voice'&&!t.received?
   uploadWindowMs(t.micBytes)+(t.stream?t.micBytes*500/hz:0):0
  if(now-(t.answeredAt??t.recognizingAt??t.sentAt)<(this.hosted?12500+queuedMs:t.kind==='voice'?10000:7000))return
  // A provisional recognition packet is never a submitted sentence.
  if(!t.answer&&!t.words){this.failed(t,'silent');return}
  if(!t.answer)this.apply(t)
  this.finish(t)
 }
 private cleanup(t:Turn) {
  this.recoverLine(t)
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
  const lost=!!t.answer&&this.playbackLost(t)
  this.captionUntil=t.answer?(this.paused?this.pausedAt:performance.now())+(t.audio&&t.done&&!lost?1900:captionLength(t.answer)):0
  this.publish({written:!!t.answer&&(!t.audio||lost||!!t.printed||!t.done),streaming:false,streamingAt:undefined,streamingIndex:undefined,busy:false,listening:false,speaking:false,level:0,input:'',output:t.answer,from:t.id,
   phase:this.state.online?'idle':'offline',...(lost?{notice:playbackNotice}:{})})
  if(lost)this.noticeUntil=Math.max(this.noticeUntil,this.captionUntil)
 }
 private cue(id:Agent,line:string,event?:Beat) {
  if(!this.active||!line)return
  const t=this.begin('cue',id)
  this.airing=event
  this.airingSince=performance.now()
  this.arrival?.spoken(id,event?.signal)
  t.answer=line
  this.playCue(t)
 }
 private playCue(t:Turn) {
  const url=t.recording===undefined&&this.live&&this.play&&this.headset.canDecode?recordedCall(t.id,t.answer):undefined
  // A local live actor supplies progressive captions. Do not reveal a
  // deciding vote before that actor starts speaking.
  if((url||this.hosted||!this.play||!this.state.online)&&this.state.output!==t.answer)
   this.publish({output:t.answer,from:t.id})
  if(url){
   t.audible=true
   t.recording=true
   // A fixed call is interruptible like a streaming greeting. Its full
   // caption and history came from the story before playback started.
   t.stream={spoken:'',announcement:true,fullCaption:true,captions:[]}
   void this.headset.playCall(url,t.controller.signal).then(played=>{
    if(t!==this.current)return
    if(!played){
     t.recording=false
     t.stream=undefined
     // Let an outstanding probe finish before choosing the backup.
     if(!this.checking)this.networkCue(t)
     return
    }
    t.audio=t.done=true
    this.publish({speaking:true,busy:false,phase:'speaking',input:'',from:t.id})
   })
   return
  }
  // On replay an opening can precede both the audio context and the
  // capability response. Whichever completes first will revisit it.
  if(!this.checking||!this.sound)this.networkCue(t)
 }
 private networkCue(t:Turn) {
  if(!this.state.online||!this.play){this.finish(t);return}
  t.audible=true
  if(!this.hosted){
   if(this.state.output)this.publish({output:''})
   this.markStream(t,this.s.people[t.id].history.findLast(h=>h.speaker===t.id&&h.body===t.answer))
  }
  this.connect(t).send({type:'cue',scene:this.scene(t.id),audible:true,words:t.answer,duplex:true})
 }
 send(line:string,restore?:(id:Agent,words:string)=>void) {
  const id=this.s.active
  const words=clean(line,maxLine)
  if(!this.active||this.settling||this.submitted||!id||!words||!this.canInterruptPlayback)return false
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
  if(!this.active||this.settling||this.submitted||!id||this.delivering)return false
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
   t.sentAt=performance.now()
   // Canceling stops a live stream without committing its transcript.
   // An old input event must not cut off a newer reply.
   if(cancelled||!t.mic){
    this.interrupt()
    if(!cancelled&&!this.waitingForMicrophone)this.publish({notice:shortHold})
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
   const timeout=this.hosted&&this.liveModel?hostedTurnMs(t.micBytes)+5000:39000
   t.timer=setTimeout(()=>this.receive(t,{type:'error',reason:'unavailable'}),timeout)
   return
  }
  const id=this.s.active
  if(!this.active||this.settling||!id||this.current?.held||!this.canInterruptPlayback)return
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
    if(this.limitedUntil>performance.now()){this.failed(t,'limit');return}
    // Retry only on the next explicit hold. No permission prompt or model
    // request if the key is released or the server is still unavailable.
    const info=await capability(false,t.controller.signal).catch(()=>undefined)
    if(t!==this.current||!t.held||!this.active||!this.live)return
    if(!info?.online){
     if(info?.retry)this.retryAt=performance.now()+info.retry
     if(info?.limited)this.limitedUntil=this.retryAt
     this.failed(t,info?.limited?'limit':'offline')
     return
    }
    this.hosted=info.hosted
    this.liveModel=info.live
    this.recovered()
   }
   const capture=await this.headset.capture(t.controller.signal,buf=>{
    if(t===this.current&&this.active&&t.mic){
     t.link?.send(buf)
     this.meter(t,buf)
    }
   },()=>{if(t.held)this.inputLost(t)},retryVoice=>{
    // A browser permission prompt may take the key-up. A late grant
    // has already been stopped. Never record or submit between holds.
    if(this.current===t&&t.held){
     this.options.onPermission?.()
     this.interrupt()
    }
    if(!this.active||this.current||this.s.active!==id||this.s.people[id].history.length!==t.heardThrough||
       typeof document!=='undefined'&&document.hidden)return
    if(retryVoice){
     this.publish({inputUnavailable:false,notice:''})
     const previous=this.s.people[id].history.at(-1)
     if(previous?.speaker===id&&!previous.closed&&previous.body.endsWith('?'))this.cue(id,previous.body)
     else this.cue(id,'I’m still here. Go on.')
    }else{
     this.publish({inputUnavailable:true,notice:'Microphone unavailable. Text channel open.'})
     this.options.onTextInput?.(id)
    }
   },this.hosted&&(!this.liveModel||!this.play)?undefined:()=>{
    // Overlap the radio handshake with device startup when permission was
    // already granted. No provider session or audio starts until capture
    // resolves and real speech arrives on the same held turn.
    if(t!==this.current||!t.held||t.link||!this.active)return
    const sink=(event:HostedEvent|ArrayBuffer)=>{
     if(t.link!==early)return
     if(t.mic)this.receive(t,event)
     else {early.close();t.link=undefined}
    }
    const early=this.hosted?new HostedLink(sink,delay=>{
     if(this.current!==t)return
     this.limitedUntil=this.retryAt=performance.now()+delay
     this.publish({online:false,retryVoice:true})
    },this.liveModel):new Link(sink)
    t.link=early
    if(this.hosted)early.send({type:'voice',scene:this.scene(id),audible:this.play,duplex:true})
   },this.options.confirmHold)
   if(!this.active||t!==this.current||!t.held){capture.stop();return}
   t.mic=capture
   clearTimeout(t.timer)
   t.audible=this.play
   // The local bridge expires an idle socket at 3.5 s. Retire it
   // before that boundary even if its close event is still queued.
   if(t.link&&performance.now()-t.sentAt>=3000){
    t.link.close()
    t.link=undefined
   }
   const link=t.link??this.connect(t)
   link.send({type:'voice',scene:this.scene(id),audible:t.audible,duplex:true})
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
  const call=this.airing
  // A few syllables while reaching for a file are not an introduction.
  // Give an unattended call one more chance, without another case entry.
  if(call?.from&&this.invitations.has(call)&&!this.interrupted.has(call)&&!this.s.ending&&
     !this.s.people[call.from].turns&&this.s.t<120&&
     (t?.kind==='cue'&&!t.audio||performance.now()-this.airingSince<1550)){
   this.interrupted.set(call,this.s.t+3)
   this.pending.push(call)
  }
  if(t)this.cleanup(t)
  this.headset.silence()
  this.airing=undefined
  this.captionUntil=0
  if(t||this.state.output||this.state.input)this.publish({
   phase:this.state.online?'idle':'offline',streaming:false,streamingAt:undefined,streamingIndex:undefined,busy:false,listening:false,speaking:false,level:0,input:'',output:'',from:undefined
  })
 }
 cancelPending() {
  if(!this.delivering&&!this.submitted)this.interrupt()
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
  if(e.signal==='cover'||e.signal==='company')return this.s.safety
  if(e.atStation==='power'&&!e.signal)
   return this.s.transfer?.from===e.from&&this.s.transfer.until>this.s.t
  if(this.interrupted.has(e)){
   if(m.turns||m.threats||m.reprisal||m.stance!=='connect'||this.s.t>=120)return false
   if(e.from==='eve'&&(this.s.feed==='cradle'||this.s.tape==='copy'))return false
   if(e.from==='atlas'&&(this.s.release||this.s.tape==='case'))return false
  }
  return true
 }
 // A frame can straddle both the end of the network grace period and the
 // transmission. Process an already submitted turn at its own time. Never
 // advance an agent decision or grant time beyond the ten-minute boundary.
 advanceClock(seconds:number) {
  if(!Number.isFinite(seconds)||seconds<=0||this.s.ending)return
  this.advancedBy+=seconds
  const deadline=secondsUntil(this.s,localDeadline)
  if(this.current&&this.active&&seconds>=deadline){
   if(deadline>0)advance(this.s,deadline)
   this.finalizeTurn()
   advance(this.s,seconds-deadline,this.submitted)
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
  this.playCue(t)
 }
 update() {
  if(this.disposed||this.paused&&this.submitted)return
  this.closingCall()
  if(!this.receiving){
   if(this.current)this.interrupt()
   if(!this.paused||this.s.ending)this.pending=[]
   return
  }
  const now=performance.now()
  this.finalizeTurn()
  if(!this.receiving)return
  if(this.settling){
   const last=this.current
   if(last&&this.submitted){
    last.zeroAt??=now
    if(now-last.zeroAt>=4000||now-last.sentAt>=7000)this.finish(last)
   }
   if(!this.submitted){
    finish(this.s,'released')
    if(this.current)this.interrupt()
    return
   }
  }
  if(this.retune&&!this.submitted){
   const next=this.retune
   this.retune=undefined
   this.tune(next.id,next.greet,next.greeting,true)
  }
  if(this.airing&&!this.state.speaking&&!this.stillTrue(this.airing))this.interrupt()
  const turn=this.current
  if(turn?.stream)this.syncWords(turn)
  if(turn)this.checkSilence(turn,now)
  if(turn&&(turn.done&&!this.headset.playing||turn.answer&&(turn.link||turn.recording)&&this.playbackLost(turn)))this.finish(turn)
  if(this.state.speaking&&now-this.lastLevel>=30) {
   this.lastLevel=now
   const power=Math.max(this.headset.signal,this.state.level*.68)
   if(Math.abs(power-this.state.level)>.012)this.publish({level:power})
  }
  if(!this.active)return
  if(this.live&&this.state.retryVoice&&!this.current&&!this.checking&&now>=this.retryAt)void this.checkAgain()
  if(this.state.notice&&now>=this.noticeUntil)this.publish({notice:''})
  if(!this.current&&this.state.output&&now>=this.captionUntil){
   this.airing=undefined
   this.publish({output:'',from:undefined})
  }
  while(this.cursor<this.s.log.length){
   const e=this.s.log[this.cursor++]
   if(e.type!=='call'||!e.from||this.own.has(e)||!this.stillTrue(e))continue
   if(urgent(e)){
    if(!this.arrival){
     if(!this.delivering&&(this.current?.kind==='cue'||this.current?.received))this.interrupt()
     this.captionUntil=0
    }
    this.pending.unshift(e)
   } else this.pending.push(e)
  }
  const intro=this.arrival,bed=this.options.opening?.air()
  const occupied=!!(this.current||this.state.output||this.state.listening||this.state.speaking)
  if(intro&&bed)intro.observe(bed,occupied,this.state.from)
  // Expire routine traffic after eleven seconds of available air. Don't
  // spend those seconds in another conversation or under Eve's fast clock.
  // Never change a recorded event time or play a superseded request.
  const elapsed=this.s.t-this.suspendedAt
  const extra=this.advancedBy?Math.max(0,elapsed-this.advancedBy):0
  if(elapsed>0&&(occupied||intro?.reserved||extra)){
   for(const event of this.pending){
    const age=Math.max(0,this.s.t-Math.max(this.suspendedAt,event.at))
    const parked=occupied||intro?.reserved?age:Math.min(age,extra)
    this.parked.set(event,(this.parked.get(event)??0)+parked)
   }
  }
  this.suspendedAt=this.s.t
  this.advancedBy=0
  if(intro&&!intro.quiet)return
  if(this.current||now<this.captionUntil)return
  for(let left=this.pending.length;left>0;left--){
   const e=this.pending.shift()!
   const age=this.s.t-e.at
   if(!e.from||!this.stillTrue(e)||age>90||age-(this.parked.get(e)??0)>(urgent(e)?56:11))continue
   if(this.s.t<(this.interrupted.get(e)??0)){this.pending.push(e);continue}
   // A pending question has already been answered if the player has
   // addressed this character since the original call.
   const history=this.s.people[e.from].history
   if(history.findLast(h=>h.speaker==='you'&&h.at>e.at))continue
   this.cue(e.from,e.text,e)
   return
  }
  const picked=this.pendingGreeting
  if(picked){
   this.pendingGreeting=undefined
   const m=this.s.people[picked.id]
   if(this.s.active===picked.id&&!m.turns&&m.stance==='connect'){
    this.tune(picked.id,true,picked.line)
    if(this.current||this.state.output)return
   }
  }
  if(intro&&bed){
   const call=intro.take(bed)
   if(call){
    radioBeat(this.s,call.id,call.text,undefined,call.signal)
    const event=this.s.log.at(-1)!
    this.own.add(event)
    if(call.signal==='contact')this.greeted.add(call.id)
    if(call.signal==='contact'||call.signal==='lead')this.invitations.add(event)
    this.cue(call.id,call.text,event)
    this.changed()
   }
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
 // A hidden epilogue must keep its final audio under the same cursor
 // as the caption. No new input can start once the vote is settled.
 holdLine(hidden:boolean) {
  if(this.s.ending)this.headset.holdLine(hidden)
 }
 pause(on:boolean) {
  if(this.paused===on)return
  this.paused=on
  this.headset.holdLine(on)
  if(on){
   this.pausedAt=performance.now()
   if(this.current&&!this.delivering&&!this.submitted)this.suspend()
   // Pausing freezes both the room and unanswered transmissions.
  }else{
   // Completed local replies and notices have no audio playhead. Keep
   // the time left to read them across menus and graphics recovery.
   const gap=performance.now()-this.pausedAt
   if(this.current){
    this.current.sentAt+=gap
    if(this.current.recognizingAt!==undefined)this.current.recognizingAt+=gap
    if(this.current.zeroAt!==undefined)this.current.zeroAt+=gap
    if(this.current.answeredAt!==undefined)this.current.answeredAt+=gap
    if(this.current.drainedAt!==undefined)this.current.drainedAt+=gap
   }
   if(this.airing)this.airingSince+=gap
   if(this.captionUntil>0)this.captionUntil+=gap
   if(this.noticeUntil>0)this.noticeUntil+=gap
   const t=this.current
   if(t?.onReturn){
    const packets=t.onReturn
    delete t.onReturn
    for(const packet of packets)this.receive(t,packet)
   }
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
