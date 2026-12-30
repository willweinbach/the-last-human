import { documentFor, pulseSymbols } from '../../shared/story/evidence.ts'
import type { Story } from '../../shared/story/protocol.ts'
import { seconds, type Clip, type Mixer } from './mixer.ts'
import { station } from './space.ts'

export type Recording='call'|'echo'
export const tone=(note:number)=>('tone'+note) as Clip
const spacing=.49

/** Each excerpt has one playhead shared by the tape, transcript and notes.
 * Call 041 runs on physical reels. Eve's digital player can replay a
 * consonant or repeat a full four-note phrase after live traffic. */
export class Playback {
  story:Story
  mix?:Mixer
  recording?:Recording
  caption=''
  completed=0
  cursor=0
  last=0
  running=false
  private audioClock=false
  private spoken=0
  resumeAfter=0
  startedAt=0
  line=''
  constructor(s:Story){this.story=s}

  get now(){return this.audioClock&&this.mix?this.mix.now:this.story.t}
  get clip(){return this.recording==='call'?'june':'echo'}
  /** Page by the tape playhead, including when the radio interrupts it.
   * Start each sentence just before its voice arrives on the recording. */
  get captionPosition(){
    const {clip,recording,caption}=this
    if(!recording||!caption)return
    const cursor=Math.max(this.cursor,this.spoken),duration=seconds(clip)
    if(cursor>=duration)return caption.length // the four accumulating tones
    const pickups=recording==='call'?[1.29,2.94,5.02]:[1.76]
    let start=0,from=0
    for(const at of pickups){
      const end=caption.slice(from).search(/[?!.] /)
      if(end<0||at>=duration)break
      const next=from+end+2
      if(cursor<at)return from+(next-from)*(cursor-start)/(at-start)
      start=at
      from=next
    }
    return from+(caption.length-from)*(cursor-start)/(duration-start)
  }

  start(id:Recording,busy:boolean){
    this.stop()
    this.recording=id
    this.line=documentFor(this.story,id).lead
    this.cursor=-.22
    this.startedAt=this.story.t
    this.last=this.now
    this.update(busy)
  }

  stop(){
    this.mix?.stop('tape',.042)
    this.caption=''
    this.recording=undefined
    this.running=false
    this.audioClock=false
    this.spoken=0
    this.resumeAfter=0
  }

  update(busy:boolean){
    const id=this.recording,ctx=this.mix?.ctx
    if(!id)return
    if(this.story.ending){this.stop();return}
    // Story time can be minutes apart from AudioContext time after the
    // opening film. Never change clock origins merely because a tab paused.
    // If the device first becomes available mid-excerpt, join at the current
    // playhead instead of queuing stale speech on a suspended context.
    if(!this.audioClock&&ctx&&(ctx.state==='running'||'startRendering' in ctx)){
      this.audioClock=true
      this.last=this.now
      if(this.resumeAfter)this.resumeAfter=this.now+Math.max(0,this.resumeAfter-this.story.t)
      this.running=false
    }
    const mix=this.audioClock?this.mix:undefined
    const now=this.now,length=seconds(this.clip)
    if(busy){
      if(this.running){
        mix?.stop('tape',.052)
        this.cursor+=Math.max(0,now-this.last)
        this.running=false
        // Replaying Eve's last consonant need not flash the previous subtitle.
        this.spoken=Math.max(this.spoken,this.cursor)
        if(id==='echo'){
          if(this.cursor>=length)this.cursor=length // repeat all four as a unit
          else this.cursor=Math.max(0,this.cursor-.21)
        } else if(this.cursor>=length){this.stop();return}
      }
      this.caption=''
      this.resumeAfter=now+.23
      return
    }
    if(now<this.resumeAfter)return
    if(mix?.loading&&!mix.buffers.has('witness')&&this.story.t-this.startedAt<1.2)return
    const at=station(id),group='tape'
    if(!this.running){
      this.running=true
      if(this.cursor<length){
        const skip=Math.max(0,this.cursor)
        const delay=Math.max(0,-this.cursor)
        if(this.cursor<=0)mix?.play(id==='call'?'deck':'key1',.33,{at,group})
        mix?.play(this.clip,.98,{bus:'record',handset:true,at,delay,skip,group,wet:0,attack:.011})
        if(id==='call')mix?.play('capstan',.082,{at,group,loop:true,attack:.019})
      }
      if(id==='echo'){
        // Schedule ahead on the audio clock. Frame jitter must not affect the
        // pattern or push its final note over the operator's first response.
        for(const [i,v] of this.story.case.echo.entries())
          mix?.play(tone(v),.31,{at,handset:true,wet:.35,delay:length-this.cursor+.19+i*spacing,group})
      }
      this.last=now
    }
    this.cursor+=Math.max(0,now-this.last)
    this.last=now
    if(this.cursor<length){
      this.caption=this.cursor>=0?this.line:''
      return
    }
    if(id==='call'){
      this.completed++
      this.stop()
      mix?.play('detent',.24,{at,rate:.86})
      return
    }
    const count=Math.floor((this.cursor-length-.19)/spacing)+1
    if(count>4&&this.cursor>length+2.46){this.stop();return}
    this.caption=this.story.case.echo.slice(0,Math.max(0,count)).map(i=>pulseSymbols[i]).join(' · ')
  }
}
