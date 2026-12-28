import { agentAt, clamp, gates, locations, seeded, type GateID, type Room } from '../../shared/site.ts'
import type { Entry } from '../../shared/level.ts'
import type { Story } from '../../shared/story/protocol.ts'
import type { Walking, PendingSound, Foot } from '../../shared/walk.ts'
import { intakes, Trolley } from './contacts.ts'
import { Tracks, type Transforms } from './actors.ts'
import { Mixer, type Clip, type Voice } from './mixer.ts'
import { finishes, place, station, windowSpot, type Position } from './space.ts'
import { blackoutLevel } from '../scene/blackout.ts'

interface Machine { pos:Position; clip:Clip; gain:number; pitch:number; phase:number; voice?:Voice; blocked?:boolean; nextTest:number }
const position=(a:Entry):Position=>({x:a.p[0],y:a.p[1],z:a.p[2],room:a.room})
const dist=(w:Walking,p:Position)=>Math.hypot(w.x-p.x,w.z-p.z)
const db=(n:number)=>10**(n/20)

export class Facility {
  mix:Mixer
  random:()=>number
  sources:Machine[]=[]
  actors:Entry[]=[]
  deck?:Voice
  motors=new Map<GateID,boolean>()
  frame=-1
  nextGlass=0
  nextCamera=0
  nextCart=0
  trolley=new Trolley()
  tracks?:Tracks
  lastFoot=[-1,-1]
  lastImpact=-1
  lastCoat=-1
  pace=0
  lastTurn=0
  scuff=0
  lockout=new Map<GateID,number>()

  constructor(mix:Mixer,seed:number) {
    this.mix=mix
    this.random=seeded(seed^0x610da7bc)
    this.install([])
  }

  install(actors:Entry[],matrices?:Transforms){
    for(const m of this.sources)if(m.voice)this.mix.fade(m.voice,.18)
    this.mix.stop('picker',.12)
    this.sources=[]
    this.tracks=matrices?new Tracks(actors,matrices):undefined
    this.actors=actors.filter(a=>a.spec.type==='camera'||a.spec.type==='droid')
    const add=(clip:Clip,pos:Position,gain:number,pitch=1)=>{
      this.sources.push({clip,pos,gain:db(gain),pitch,phase:this.random(),nextTest:0})
    }
    for(const r of locations){
      const pane=windowSpot(r)
      if(pane){
        const across=r==='staff'||r==='plant'
        for(const h of [-1,1])add('pane',{...pane,z:pane.z+(across?3:0)*h,x:pane.x+(across?0:5.8)*h},-16,h===1?.97:1.07)
      }
    }
    // Broad room sources are independent of the small moving mechanisms.
    add('vent',{room:'staff',x:-12.9,y:3.1,z:3.2,radius:5},-20,.82)
    add('supply',{...station('call'),radius:1.6},-24,1.002)
    add('vent',{room:'ops',x:4.1,y:2.9,z:-18.7,radius:5},-18,1.15)
    add('supply',{...station('launch'),radius:1.45},-23,1)
    add('vent',{room:'lobby',x:-4,y:3.3,z:15.1,radius:5.6},-19,.78)
    add('pump',{room:'plant',x:15,y:1.1,z:3,radius:5.8},-11,.98)
    add('supply',{...station('power'),radius:3.4},-16,1)
    add('vent',{room:'plant',x:10.8,y:3.2,z:11.2,radius:4.1},-14,.76)
    if(!actors.some(a=>a.spec.type==='fan'&&a.spec.id.includes('reel')))add('capstan',{...station('recorder'),radius:2.6},-20,.78)
    add('vent',{room:'archive',x:-9,y:3.1,z:-3.8,radius:4.2},-18,.72)
    add('pump',{room:'compute',x:15,y:1.1,z:-6.6,radius:6.4},-17,1.15)
    add('supply',{...station('cradle'),radius:2.1},-20,1.001)
    add('supply',{...station('vote'),radius:1.2},-22,.998)
    for(const a of actors)if(a.spec.type==='fan'){
      const {id,rate}=a.spec
      if(id.includes('reel'))add('capstan',{...position(a),radius:1.44},-23,.68*Math.abs(rate)/3)
      if(id.includes('turbine'))add('rack',{...position(a),radius:2.59},-17,rate>0?.79:.84)
      if(a.room==='plant')add('vent',{...position(a),radius:2.5},-18,1.05+this.random()*.25)
    }
    for(const row of intakes(actors))add('rack',row.pos,-17,row.pitch)
    for(const room of ['spine','compute','archive','ops'] as const){
      // Points are actual fan centres when the scene is available. Group nearby
      // fans on the same panel so a rack of 48 does not cost 48 audio voices.
      const nearby:Position[]=[]
      for(const a of actors)if(a.room===room&&a.spec.type==='fan'&&!/reel|turbine|^intake-/.test(a.spec.id)){
        const p=position(a)
        if(nearby.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<3.5))continue
        nearby.push(p)
      }
      if(!nearby.length){
        if(room==='spine')for(const z of [-10.356,-3.177,3.883,10.356])for(const side of [-1,1])
          nearby.push({x:side*1.59,y:1.52,z,room})
        if(room==='compute')for(const z of [-9,-4])for(const x of [8,14,18])nearby.push({x,y:1.78,z,room})
      }
      for(const p of nearby)add('rack',{...p,radius:2.78},room==='compute'?-15:room==='spine'?-18.5:-22,.86+this.random()*.29)
    }
  }

  foot(f:Foot){
    const bus=this.mix, surface=finishes[f.room].floor
    // A collision correction can advance several strides in a single
    // simulation step. Preserve natural running cadence and ignore a warp.
    if(f.pace>7.1||bus.now-this.lastImpact<.17)return
    this.lastImpact=bus.now
    const side=f.side===1?1:0
    const speed=clamp((f.pace-1.1)/3.5)
    const i=(this.lastFoot[side]+1+Math.floor(this.random()*5))%6
    this.lastFoot[side]=i
    const rate=.91+.13*speed+this.random()*.092
    // Walking emits side 0 at phase .44, when the pose leans right.
    const pan=side?-.134:.134
    bus.play((surface+i) as Clip,(.29+.44*speed)*(.87+this.random()*.16),{pan,rate,wet:.84})
    if(speed>.19||this.random()<.55){
      this.lastCoat=(this.lastCoat+1+Math.floor(this.random()*3))%4
      bus.play(('coat'+this.lastCoat) as Clip,.018+.046*speed,{pan:-pan*1.4,delay:.072,rate:.83+this.random()*.35})
    }
  }

  cue(cue:PendingSound){
    if(cue.foot){this.foot(cue.foot);return}
    const id=cue.id
    if(!id)return
    const g=gates[id],glass=g.kind==='glass',hatch=g.kind==='hatch',mix=this.mix
    const at={x:g.x,z:g.z,y:2.68,radius:3.25}
    const rate=glass?1.14:hatch?.91:.98
    if(cue.name==='lock'){
      if((this.lockout.get(id)??-1)>mix.now)return
      this.lockout.set(id,mix.now+1.22)
      mix.play('detent',.31,{at,rate})
      mix.play('tone0',.15,{at,rate:.8,delay:.046})
      mix.play('tone0',.11,{at,rate:.8,delay:.169})
      return
    }
    const opening=cue.name==='open',group='door/'+id
    const travel=mix.listener?.doors[id].open??+!opening
    const length=Math.max(.09,(opening?1-travel:travel)/((glass?1:1.12)*(opening?1.78:1.24)))
    mix.stop(group,.048)
    if(opening)mix.play(glass?'plug':'latch',hatch?.35:.24,{at,rate,group})
    // Separate launch and arrival from the travel noise. A player reversing a
    // door mid-travel cannot leave an impact queued at the abandoned endpoint.
    mix.play('rail',hatch?.29:glass?.16:.23,{at,rate:1/Math.max(.34,length),duration:length,group})
    this.motors.set(id,opening)
  }

  motorEnds(w:Walking){
    for(const [id,opening] of this.motors){
      const door=w.doors[id]
      if(opening?door.open<.999:door.open>.001)continue
      const g=gates[id],at={x:g.x,z:g.z,y:1.57,radius:3}
      const glass=g.kind==='glass'
      this.mix.play(opening?'plug':'seal',opening?.19:glass?.25:.41,{at,rate:glass?1.14:g.kind==='hatch'?.84:.94,group:'door/'+id})
      if(glass)this.mix.play('glass',.033,{at,rate:.71,delay:.014})
      this.motors.delete(id)
    }
  }

  beds(w:Walking,s:Story){
    const mix=this.mix
    const failure=s.ending==='released'
    const shutdown=s.ending==='shutdown'||failure
    const dark=blackoutLevel(s)
    if(!this.deck)this.deck=mix.play('floor',.001,{bus:'room',loop:true})
    if(this.deck)mix.volume(this.deck,shutdown?.008:.134*finishes[w.room].air*(1-.88*dark),shutdown||dark>0?.146:.29)
    const closest=this.sources.map(machine=>({machine,level:place(w,machine.pos).level*machine.gain}))
      .filter(i=>i.level>.015&&(!shutdown||i.machine.clip==='pane'))
      .sort((a,b)=>b.level-a.level).slice(0,8)
    let tests=0
    for(const m of this.sources){
      const active=closest.some(i=>i.machine===m)
      if(!active){
        if(m.voice){
          const coast=failure&&(m.clip==='rack'||m.clip==='capstan')
          if(coast)mix.pitch(m.voice,m.pitch*.12,.57)
          mix.fade(m.voice,coast?1.85:shutdown?.45:.76)
        }
        m.voice=undefined
        continue
      }
      const pos=m.pos,room=pos.room!,who=agentAt(room)
      const k=who&&m.clip!=='pane'&&m.clip!=='supply'?s.people[who]:undefined
      const rotor=m.clip==='rack'||m.clip==='capstan'
      // Leave the rain on the windows audible as motors spin down.
      const loss=m.clip==='pane'?0:dark
      const speed=(k?.stance==='withdraw'?(rotor?.21:.87):k?.acting?(rotor?1.48:1.06):1)*(1-.83*loss)
      const gain=m.gain*(k?.stance==='withdraw'?.46:k?.acting?1.12:1)*(1-.94*loss)
      if(!m.voice)m.voice=mix.play(m.clip,gain,{at:pos,loop:true,phase:m.phase,rate:m.pitch*speed,attack:.15,bus:'room',wet:.16})
      if(m.voice){
        if(m.nextTest<mix.now&&tests<2){
          m.blocked=dist(w,pos)>3&&w.occluded([w.x,1.62,w.z],[pos.x,pos.y??1.62,pos.z])
          m.nextTest=mix.now+.31
          tests++
        }
        m.voice.gain=gain
        mix.follow(m.voice,m.blocked,.082)
        mix.pitch(m.voice,m.pitch*speed,.48)
      }
    }
  }

  details(w:Walking,s:Story){
    const mix=this.mix,t=mix.now
    const pane=windowSpot(w.room)
    if(pane&&t>this.nextGlass){
      this.nextGlass=t+12+this.random()*21
      mix.play('vibration',.099,{at:{...pane,radius:5.33},rate:.83+this.random()*.26,bus:'room'})
    }
    if(this.tracks){this.tracks.update(mix,w);return}
    if(t>this.nextCamera&&s.active&&s.people[s.active].turns){
      const nearest=this.actors.filter(a=>a.spec.type==='camera'&&a.room===w.room)
        .sort((a,b)=>dist(w,position(a))-dist(w,position(b)))[0]
      this.nextCamera=t+.8
      if(nearest&&dist(w,position(nearest))<5.5){
        this.nextCamera=t+9+this.random()*7
        mix.play(s.active&&s.people[s.active].turns?'sweep':'servo',.098,{at:position(nearest),bus:'room',rate:.87+this.random()*.24})
      }
    }
    if(t>this.nextCart){
      const picker=this.actors.find(a=>a.room===w.room&&a.spec.type==='droid'&&a.spec.part==='chassis')
      this.nextCart=t+1
      if(picker){
        this.nextCart=t+13+this.random()*7
        mix.play(this.random()>.48?'rattle':'cart',.21,{at:position(picker),bus:'room'})
      }
    }
  }

  update(w:Walking,s:Story) {
    const mix=this.mix
    if(this.pace>1.85&&w.speed<.73&&mix.now>this.lastTurn+.92&&!s.ending){
      const stop=['scuff','brush','grit'] as const
      this.scuff=(this.scuff+1+Math.floor(this.random()*2))%3
      mix.play(stop[this.scuff],.035+this.pace*.011,{pan:w.steps%2?.22:-.22,rate:.91+this.random()*.42})
      this.lastTurn=mix.now
    }
    this.pace=Math.min(4.65,w.speed>.73&&w.speed<this.pace?this.pace:w.speed)
    mix.listener=w
    const bump=this.trolley.contact(w)
    if(bump&&!s.ending){
      const {at,speed}=bump,level=.089+.031*speed,group='trolley'
      mix.play('latch',level,{at,group,rate:.72,hz:2200})
      mix.play('plug',level*.82,{at,group,rate:1.41,delay:.048})
      mix.play('detent',level*.6,{at,group,rate:1.27,delay:.139})
    }
    for(const cue of w.cues)this.cue(cue)
    w.cues.length=0
    this.motorEnds(w)
    if(mix.now-this.frame<.04)return
    this.frame=mix.now
    mix.space(w.room)
    this.beds(w,s)
    if(!s.ending)this.details(w,s)
    for(const v of mix.voices){
      if(!v.spec.loop&&v.spec.at)mix.follow(v)
    }
  }
}
