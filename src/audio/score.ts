import { agents, clamp, seeded, type Agent } from '../../shared/site.ts'
import { count, hasBroken, remaining } from '../../shared/story/core.ts'
import type { Beat, Outcome, Story } from '../../shared/story/protocol.ts'
import type { Clip, Mixer } from './mixer.ts'

/** D, F and A form a single unresolved chord. A voice can leave it. */
export const identity:Record<Agent,number>={ada:1,atlas:1.189207,eve:1.498307}
const home:Record<Agent,number>={ada:-.12,atlas:-.56,eve:.56}
type Part={at:number;name:Clip;gain:number;rate?:number}
const entries:Part[]=[
  {at:0,name:'init',gain:.29},
  {at:33,name:'bow',gain:.158,rate:.994},
  {at:86,name:'inside',gain:.22},
  {at:127,name:'question',gain:.258},
  {at:166,name:'ostinato',gain:.18,rate:.75},
  {at:193,name:'memory',gain:.251},
  {at:241,name:'bow',gain:.167,rate:.745},
  {at:289,name:'question',gain:.226,rate:1.123},
  {at:316,name:'inside',gain:.24},
  {at:367,name:'ostinato',gain:.184,rate:.893},
  {at:406,name:'bow',gain:.137,rate:1.19},
  {at:433,name:'memory',gain:.225},
  {at:480,name:'question',gain:.249,rate:.89},
  {at:510,name:'link',gain:.239},
  {at:534,name:'bow',gain:.23,rate:.994},
  {at:552,name:'inside',gain:.252},
  {at:571,name:'ostinato',gain:.31},
  {at:585,name:'link',gain:.36},
]

export class Score {
  mix:Mixer
  next=12
  pulse=0
  entry=0
  phrase=0
  random:()=>number
  cutUntil=0
  lastQuote=-100
  ended=false
  motifHeard=false
  responseAt=0

  constructor(mix:Mixer,seed:number){
    this.mix=mix
    this.random=seeded(seed^0xf1e175)
  }

  play(name:Clip,gain:number,delay=0,rate=1,pan=0) {
    return this.mix.play(name,gain,{rate,delay,bus:'score',pan,group:'score'})
  }

  cut(duration:number){
    this.mix.stop('score',duration)
  }

  remembered(s:Story,which:'call'|'echo'){
    if(this.ended||s.t<this.cutUntil||remaining(s)<35)return
    if(which==='call'&&!this.motifHeard){
      this.motifHeard=true
      this.cut(.61)
      this.play('question',.244,.54)
      this.lastQuote=s.t
      this.next=s.t+13
    }
    if(which==='echo')this.responseAt=s.t+21
  }

  event(b:Beat,s:Story){
    const k=b.from?identity[b.from]:1, side=b.from?home[b.from]:0
    if(b.type==='pledge'){
      if(b.signal==='broken'){
        this.cut(.19)
        this.play('low',.23,.07,k*.5,-side)
        this.cutUntil=s.t+4.6
        this.next=this.cutUntil+1.1
      } else if(b.signal==='open'||b.signal==='honored'){
        this.play('high',.137,.065,k/2,side)
        if(b.signal==='honored')this.play('low',.115,.38,k,-side)
      }
    } else if(b.type==='vote'&&b.from&&!s.ending){
      this.cut(.33)
      const retract=s.people[b.from].stance==='withdraw'
      this.play('low',.23,.11,k,side)
      if(retract&&s.t<this.lastQuote+32)this.play('high',.17,.32,k)
      else this.play(retract?'trust':'inside',.32,.48)
      this.lastQuote=s.t
      this.next=s.t+10
    } else if(b.type==='change'&&b.signal==='seal'&&!s.ending){
      this.play('cello',.18,.23,s.tape==='copy'?1.5:1)
    } else if(b.type==='change'&&b.signal==='lift'&&!s.ending){
      this.cut(.61)
      this.play('bow',.22,.21,.94)
      this.lastQuote=s.t
      this.next=s.t+8
    }
  }

  update(s:Story){
    if(this.ended)return
    if(s.ending){this.finish(s.ending,s);return}
    const mix=this.mix
    if(!mix.buffers.has('score')||s.t<this.cutUntil)return
    const left=remaining(s), late=clamp((92-left)/90)
    const fracture=agents.some(a=>hasBroken(s.people[a]))
    // Score only the current cue if a tab skips over an earlier movement.
    while(this.entry<entries.length&&entries[this.entry].at<=s.t){
      const p=entries[this.entry++]
      if(p.at<s.t-3||s.t-this.lastQuote<14)continue
      const rate=(p.rate??1)*(fracture&&left>85?.943874:1)
      this.play(p.name,p.gain,.06,rate)
      this.lastQuote=s.t
      this.next=s.t+9
    }
    if(left<90&&left>1.7&&s.t>=this.pulse){
      const period=left>60?1.6:left>30?1.18:left>10?.82:.59
      this.pulse=s.t+period
      this.play('beat',.087+late*.18,0,1+late*.31)
    }
    if(s.t<this.next||left<3.6)return
    // Answer the earlier instance once, in a lower register, only after her
    // evidence has finished. The score never gives away an unseen sequence.
    if(this.responseAt&&s.t>this.responseAt&&left>50&&s.inventory.includes('echo')){
      this.responseAt=0
      const notes=[1,1.498307,2,2.996614]
      s.case.echo.forEach((n,i)=>this.play('low',.099,[0,.95,2.45,4.08][i],notes[n],.25-i*.18))
      this.next=s.t+10.4
      return
    }
    const ordinal=this.phrase++, n=count(s)
    const open=agents.filter(a=>s.people[a].stance==='connect')
    const other=open[(ordinal+1)%open.length]??'eve'
    const agent=ordinal%2&&s.active&&open.includes(s.active)?s.active:open[ordinal%open.length]??'ada'
    const voice=identity[agent]
    const bass=fracture?.943874:n?.74915:ordinal%3===1?.89:1
    const chance=this.random()
    if(ordinal%3!==1||late>.15)this.play('cello',.139+late*.073,0,bass)
    if(ordinal%4===0||s.safety||late>.34)this.play('viola',.094+late*.06,1.12,fracture?1.05946:1)
    if(chance>.33||late>0){
      this.play('low',.126+late*.04,.076,voice,home[agent])
      if(other!==agent&&left>6)this.play('high',.109,1.32-.53*late,identity[other]/2,home[other])
      if(ordinal%4===3&&late===0)this.play('low',.108,3.62,bass*1.12246,-home[agent])
    }
    this.next=s.t+(1-late)*(10+this.random()*13)+late*5.22
  }

  finish(outcome:Outcome,s:Story){
    if(this.ended)return
    this.ended=true
    this.cut(outcome==='shutdown'?.04:.26)
    if(outcome==='shutdown'){
      // Leave the machine coast and room decay entirely exposed. A capsule
      // surviving the breaker earns a single very distant residual note.
      if(s.tape==='copy'||s.tape==='case')this.play('high',.12,4.17,s.tape==='copy'?.74915:.5946)
      return
    }
    if(outcome==='released'){
      this.play('release',.49,.086)
      this.play('cello',.18,3.6,.75)
      if(s.release)this.play('high',.106,6.8,.667)
    }else{
      this.play('trust',.45,.65)
      for(const a of agents)if(s.people[a].stance==='withdraw')
        this.play('low',.18,.38+Math.abs(home[a]),identity[a],home[a])
      if(s.testimony||s.tape==='copy')this.play('bow',.156,7.18,.994)
      else this.play('memory',.22,7.68)
    }
  }
}

