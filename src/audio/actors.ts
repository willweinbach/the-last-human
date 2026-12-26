import type { Entry } from '../../shared/level.ts'
import type { Ear, Position } from './space.ts'
import { place } from './space.ts'
import type { Mixer, Voice } from './mixer.ts'

export type Transforms=readonly {elements:ArrayLike<number>}[]
type Tracked={
  actor:Entry
  index:number
  at:Position
  last:number
  next:number
  speed:number
  engaged:boolean
  voice?:Voice
}

/** The renderer owns animation. Observe its previous completed frame instead
 * of running a second approximate animation clock. Angles are radians about Y,
 * travel is carriage translation along the rails or vertical pickup mast. */
export function travel(entry:Entry, matrix:ArrayLike<number>){
  return entry.spec.type==='droid'?matrix[entry.spec.part==='mast'?13:12]:Math.atan2(matrix[8],matrix[0])
}

export class Tracks {
  items:Tracked[]=[]
  transforms:Transforms
  last=-1
  lastChair=-100
  lastCamera=-100

  constructor(actors:Entry[],transforms:Transforms){
    this.transforms=transforms
    for(const [index,actor] of actors.entries()){
      const {p,room,spec}=actor
      if(spec.type!=='camera'&&spec.type!=='chair'&&!(spec.type==='droid'&&spec.part!=='light'))continue
      const at={x:p[0],y:spec.type==='chair'?Math.max(.54,p[1]):p[1],z:p[2],room,radius:spec.type==='droid'?4.4:2.9}
      this.items.push({actor,index,at,last:0,next:0,speed:0,engaged:false})
    }
  }

  update(mix:Mixer,w:Ear) {
    const now=mix.now, dt=now-this.last
    if(dt<.034)return
    const fresh=this.last<0||dt>.4
    this.last=now
    for(const item of this.items){
      const {actor,at}=item,kind=actor.spec.type
      const mat=this.transforms[item.index]
      if(!mat)continue
      const n=travel(actor,mat.elements)
      if(!Number.isFinite(n))continue
      const v=fresh?0:Math.abs(n-item.last)/dt
      item.last=n
      item.speed+=(v-item.speed)*.48
      const t=item.speed
      if(actor.spec.type==='droid'){
        at.x=actor.p[0]+mat.elements[12]
        at.y=actor.p[1]+mat.elements[13]
      }
      if(fresh)continue
      const gain=place(w,at).level
      if(kind==='chair'){
        if(item.engaged||t<.026||gain<.31)continue
        item.engaged=true
        if(now-this.lastChair<1.85)continue
        this.lastChair=now
        mix.play('pivot',.164,{at,bus:'room',rate:.81+item.index%5*.071})
      }
      if(kind==='camera'){
        if(gain<.44||t<.23||now-this.lastCamera<2.75||now<item.next)continue
        this.lastCamera=now
        item.next=now+5.6
        mix.play(t>.6?'sweep':'servo',.092,{at,bus:'room',rate:Math.min(1.4,.78+t*.39)})
      }
      if(actor.spec.type==='droid'){
        // The cartridge pickup often travels while its lateral carrier sits
        // still. The two axes have separate drives, sharing the same rail.
        if(actor.spec.part==='mast'){
          if(t<.033||gain<.15){
            if(item.voice)mix.fade(item.voice,.107)
            item.voice=undefined
          } else if(t>.073||item.voice){
            const rate=.82+Math.min(1,t*1.61),level=.039+Math.min(.046,t*.09)
            if(!item.voice)item.voice=mix.play('capstan',level,{at,bus:'room',group:'picker',rate,loop:true,attack:.074})
            if(item.voice){
              mix.volume(item.voice,level)
              mix.pitch(item.voice,rate,.086)
            }
          }
          continue
        }
        if(t<.04||gain<.078){
          if(item.engaged){
            if(item.voice&&item.voice.end>now)mix.fade(item.voice,.105)
            if(gain>=.078)mix.play('detent',.165,{at,bus:'room',rate:.74})
          }
          item.engaged=false
          continue
        }
        if(!item.engaged&&t>.095){
          item.engaged=true
          mix.play('plug',.18,{at,bus:'room',rate:.71})
          item.next=now+.063
        }
        if(item.engaged&&now>=item.next){
          const north=actor.spec.id.endsWith('north')
          const rate=Math.min(1.16,.72+t*.46)
          item.voice=mix.play(north?'rattle':'cart',.156+Math.min(.091,t*.124),{at,bus:'room',rate,group:'picker'})
          item.next=now+3.5/rate
        }
      }
    }
  }
}

