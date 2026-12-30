import { clamp, type StationID } from '../../shared/site.ts'
import type { Story, Act } from '../../shared/story/protocol.ts'
import type { Entry } from '../../shared/level.ts'
import type { Walking } from '../../shared/walk.ts'
import { Mixer, seconds, type SoundSettings } from './mixer.ts'
import { Facility } from './facility.ts'
import { Cues, type RadioMeter, type UICue } from './cues.ts'
import { Score } from './score.ts'
import { Playback } from './playback.ts'
import { EmergencyAudio, emergencyCaption, emergencyDuration, emergencyChoices } from './emergency.ts'
import { pendingInput, type RadioState } from '../../shared/radio/wire.ts'

export type { SoundSettings } from './mixer.ts'
const silent:RadioMeter={speaking:false,listening:false}
const defaults:SoundSettings={master:1,effects:1,music:.8,voice:1,audible:true,muted:false}

export function levels(previous:SoundSettings,patch:Partial<SoundSettings>):SoundSettings {
  const next={...previous}
  for(const key of ['master','effects','music','voice'] as const){
    const value=patch[key]
    if(value!==undefined&&Number.isFinite(value))next[key]=clamp(value)
  }
  if(typeof patch.muted==='boolean')next.muted=patch.muted
  if(typeof patch.audible==='boolean')next.audible=patch.audible
  return next
}

/** One mix per playthrough. Creating this object does not open an audio device.
 * Story and scene are observed only. The walking cue queue is consumed here. */
export class Sound {
  private s:Story
  private opts:SoundSettings
  private context?:AudioContext
  private offline?:OfflineAudioContext
  private ready?:Promise<void>
  private mix?:Mixer
  private cues?:Cues
  private facility?:Facility
  private score?:Score
  private emergency?:EmergencyAudio
  private announcing=false
  private waitingForOutput=false
  private resumingUntil=0
  private missed=false
  private repeated=false
  private offset=0
  private lastRing=false
  private player:Playback
  private actors:Entry[]=[]
  private matrices?:readonly {elements:ArrayLike<number>}[]
  private cursor:number
  private paused=false
  private disposed=false
  private busy=false
  private ended=false

  constructor(story:Story,settings:Partial<SoundSettings>={},offline?:OfflineAudioContext) {
    this.s=story
    this.cursor=story.log.length
    this.opts=levels(defaults,settings)
    this.offline=offline
    this.player=new Playback(story)
  }

  get caption(){return this.player.caption}
  get announcement(){
    const at=this.s.t-this.offset
    return this.announcing&&(!this.repeated||at>=emergencyChoices+.061)?emergencyCaption(at):''
  }
  get air(){
    return {recording:this.recording,completed:this.player.completed,announcing:this.announcing,
      missed:this.missed,repeat:()=>{
        if(!this.missed||this.announcing||this.recording||this.s.ending)return
        this.missed=false
        this.repeated=true
        this.offset=this.s.t-emergencyChoices
        this.announcing=true
        this.syncAlarm(true)
      }}
  }
  ring(line:'office'|'ops'|undefined,pulse:number){
    const active=!!line&&!!pulse&&!this.announcing&&!this.busy&&!this.recording&&!this.s.ending
    if(active&&!this.lastRing){
      const at=line==='office'?{room:'staff' as const,x:-9.74,y:.81,z:7.325,radius:6}:
        {room:'ops' as const,x:0,y:1.6,z:-13,radius:6}
      this.mix?.play('tone3',.42,{at,rate:1.6,duration:.19,group:'hold',wet:.08})
    }
    if(!active&&this.lastRing)this.mix?.stop('hold',.015)
    this.lastRing=active
  }
  get recording(){return this.player.recording}
  get captionPosition(){return this.player.captionPosition}
  get playing(){return this.player.running}
  get waitingForCall(){
    return this.recording==='call'&&!this.playing&&this.player.cursor<0
  }
  leaveDeck(){
    // Only an unheard local request belongs to the deck. A tape already
    // playing can still accompany the operator, even through a radio cut.
    if(this.waitingForCall)this.stopRecording()
  }
  /** Seconds on June's reel. Zero includes the deck engaging before speech. */
  get tapeTime():number|undefined {
    return this.player.recording==='call'?clamp(this.player.cursor,0,seconds('june')):undefined
  }
  stopRecording(){this.player.stop();this.mix?.stop('pattern')}

  private stalledAt?:number
  // Do not call a muted device, pause menu or offline render a fault.
  get interrupted(){
    const c=this.context,o=this.opts
    if(!c||c.state==='running'||this.paused||this.disposed||o.muted||!o.master||
        !(o.music||o.effects||o.audible&&o.voice)){
      this.stalledAt=undefined
      return false
    }
    const now=performance.now()
    this.stalledAt??=now
    return now-this.stalledAt>1100
  }
  recoverOutput(){
    const c=this.context
    if(!this.interrupted||!c||c.state==='closed')return
    // The next gesture is sufficient in browsers which require one.
    void c.resume().catch(()=>{})
  }

  async enable():Promise<void>{
    if(this.disposed)return
    try {
      if(!this.mix){
        const ctx=this.offline??(this.context=new AudioContext({latencyHint:'interactive'}))
        const mix=new Mixer(ctx)
        this.mix=mix
        this.player.mix=mix
        this.facility=new Facility(mix,this.s.seed)
        if(this.actors.length)this.facility.install(this.actors,this.matrices)
        this.score=new Score(mix,this.s.seed)
        this.emergency=new EmergencyAudio(mix)
        this.cues=new Cues(mix,this.s.seed)
        this.cues.hardware.install(this.actors)
        mix.configure(this.opts,this.paused)
        this.ready=Promise.all([mix.load(),this.emergency.announcement]).then(()=>{})
      }
      if(this.context&&!this.paused&&this.context.state!=='running')
        void this.context.resume().catch(()=>{})
      await this.ready
    } catch {
      // Unsupported or refused audio output never prevents controls, puzzle
      // state or the original training-line transcript from being available.
    }
  }

  scene(actors:Entry[],matrices?:readonly {elements:ArrayLike<number>}[]){
    if(this.disposed)return
    this.actors=actors
    this.matrices=matrices
    this.facility?.install(actors,matrices)
    this.cues?.hardware.install(actors)
  }

  settings(opts:Partial<SoundSettings>){
    this.opts=levels(this.opts,opts)
    this.mix?.configure(this.opts,this.paused)
  }

  pause(on:boolean){
    if(this.disposed||this.paused===on)return
    this.paused=on
    this.mix?.configure(this.opts,on)
    if(on)this.cues?.release(false)
    const ctx=this.context
    // resume() can leave the device suspended for the first live frame.
    // Give it a moment to continue the original siren and speech in place.
    if(!on)this.resumingUntil=this.s.t+.1
    if(ctx&&ctx.state!=='closed')void (on?ctx.suspend():ctx.resume()).catch(()=>{})
  }

  action(id:StationID,act:Act,action?:string){
    if(this.disposed||this.paused)return
    if(act.success){
      if(id==='call'&&action==='play'){
        this.interruptAlarm()
        this.player.start('call',this.busy)
      }
      if(id==='echo'&&(!action||action==='play'))this.player.start('echo',this.busy)
      if(id==='cradle'&&act.cue?.startsWith('tone-'))this.player.stop()
    }
    this.cues?.act(id,act,action)
  }

  hold(id?:StationID,action?:string,progress?:number){
    if(this.disposed||this.paused)return
    // Controls may deliver their final progress and cancellation callbacks
    // after the story clock has already selected an outcome on this frame.
    if(this.s.ending)this.cues?.release(false)
    else if(!id||!action||!progress||!Number.isFinite(progress))this.cues?.release()
    else this.cues?.hold(id,action,progress)
  }

  ui(name:UICue){
    if(!this.paused&&!this.disposed)this.cues?.ui(name)
  }

  openingAlarm(afterContact=false){
    if(this.disposed||this.s.ending||this.announcing||this.s.t>=emergencyDuration)return
    if(afterContact){this.missed=true;return}
    this.announcing=true
    this.syncAlarm(true)
  }

  // A lost output device freezes Web Audio while the incident and captions
  // advance. A menu pause freezes both and never reaches this update.
  private syncAlarm(starting=false){
    if(this.context&&this.context.state!=='running'){
      if(!starting&&this.s.t<this.resumingUntil)return
      if(!this.waitingForOutput)this.emergency?.stop()
      this.waitingForOutput=true
    }else if(starting||this.waitingForOutput){
      this.waitingForOutput=false
      if(starting&&!this.repeated)this.emergency?.start()
      else this.emergency?.replay(this.s.t-this.offset)
    }
  }

  interruptAlarm(){
    if(!this.announcing)return
    this.announcing=false
    this.waitingForOutput=false
    if(!this.repeated&&this.s.t<emergencyDuration-.18&&!this.s.ending)this.missed=true
    this.emergency?.stop()
  }

  update(w:Walking,radio:RadioMeter & Partial<RadioState>=silent){
    if(this.disposed||this.paused)return
    // Radio captions outlive their audio, including in text-only mode.
    // Leave the subtitle area free until it can show the recording again.
    this.busy=radio.listening||radio.speaking||!!radio.output||!!pendingInput(radio)
    if(this.busy||radio.streaming||this.player.recording||this.s.ending||
        this.s.t-this.offset>=emergencyDuration)this.interruptAlarm()
    else if(this.announcing)this.syncAlarm()
    const excerpt=this.player.recording
    this.player.update(this.busy||!!radio.busy)
    if(excerpt&&!this.player.recording&&!this.s.ending)this.score?.remembered(this.s,excerpt)
    const m=this.mix,c=this.cues,f=this.facility,score=this.score,s=this.s
    if(!m||!c||!f||!score){w.cues.length=0;return}
    f.update(w,s)
    if(m.buffers.has('touch')){
      c.meter(s,radio)
      for(;this.cursor<s.log.length;this.cursor++){
        const b=s.log[this.cursor]
        if(s.t-b.at>2)continue
        c.event(b,s)
        score.event(b,s)
      }
      if(s.ending&&!this.ended){
        this.ended=true
        c.finish(s)
      }
    }
    score.update(s)
    m.duck(radio.speaking,radio.listening,this.player.running&&this.opts.audible&&this.opts.voice>0,c.quietUntil>m.now,this.opts.effects>0&&c.clockUntil>m.now)
  }

  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.interruptAlarm()
    this.player.stop()
    this.mix?.dispose()
    this.actors=[]
    this.matrices=undefined
    if(this.context&&this.context.state!=='closed')void this.context.close().catch(()=>{})
  }
}
