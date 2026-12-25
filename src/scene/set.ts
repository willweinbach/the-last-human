import {Box3,Matrix4,Vector3,Frustum} from 'three'
import {clamp,locations,gates,gateNames,people,roomAt,agentAt,agents,stations,stationNames,type Agent,type Room,type Vec,type Point,type GateID,type StationID} from '../../shared/site.ts'
import {circuits,type Entry,type Batch,type LevelIndex,type Circuit} from '../../shared/level.ts'
import {remaining,dispatch,powered,count,signed} from '../../shared/story/core.ts'
import type {Story} from '../../shared/story/protocol.ts'
import {angle,basis,Walking,type Pose} from '../../shared/walk.ts'
export type Direction={p:Vec;color:Vec}
export interface Shot {
 frame:Pose;story:Story;walking:Walking;time:number;dt:number
 torch?:boolean; path?:Point[];guide?:Direction; focus?:StationID; hold?:number; station?:StationID
 dialogue?:Agent;strength?:number;endTime?:number;fov?:number;intro?:number;lowMotion?:boolean
}
const A=new Matrix4(),B=new Matrix4()
export const identity=new Matrix4()
export class Rig{
 gate:Map<GateID,Box3>=new Map()
 rooms=new Set<Room>()
 bridge:Set<GateID>=new Set()
 travel:number[]
 transforms:Matrix4[]
 hidden:boolean[]
 bounds:Box3[]
 sky:Box3[]=[]
 level:LevelIndex
 circuits=new Float32Array(18)
 dim=new Map<Room,number>()
 end=0
 constructor(d:LevelIndex){
  this.level=d
  this.travel=d.actors.map(a=>a.rest)
  this.transforms=d.actors.map(()=>new Matrix4())
  this.hidden=d.actors.map(()=>false)
  this.bounds=d.batches.map(b=>new Box3(new Vector3(...b.bounds[0]),new Vector3(...b.bounds[1])))
  for(const id of gateNames){
   const g=gates[id],x=g.axis==='x'?.45:g.width/2+.23,z=g.axis==='z'?.45:g.width/2+.23
   this.gate.set(id,new Box3(new Vector3(g.x-x,-.1,g.z-z),new Vector3(g.x+x,3.28,g.z+z)))
  }
 }
 visibility(shot:Shot,frustum:Frustum) {
  const {walking,frame}=shot
  const root=roomAt(frame.x,frame.z)??walking.room
  this.rooms.clear();this.bridge.clear();this.rooms.add(root)
  for(const room of this.rooms){
   for(const id of gateNames){
    const g=gates[id]
    if(g.low!==room&&g.high!==room)continue
    const region=this.gate.get(id)!
    if(!frustum.intersectsBox(region))continue
    this.bridge.add(id)
    if(walking.doors[id].open>.001||g.kind==='glass')this.rooms.add(room===g.low?g.high:g.low)
   }
  }
 }
 frame(shot:Shot){
  const {frame,story:s,time:t,dt,walking:w,lowMotion}=shot
  const last=shot.endTime??0
  this.end=last
  for(const [j,actor] of this.level.actors.entries()){
   const {spec,p,rest}=actor
   const v=this.transforms[j]
   this.hidden[j]=false
   const [x,y,z]=p
   v.identity()
   const rotate=(axis:'x'|'y'|'z',r:number)=>{
    const rot=axis==='x'?B.makeRotationX(r):axis==='y'?B.makeRotationY(r):B.makeRotationZ(r)
    v.makeTranslation(x,y,z).multiply(rot).multiply(A.makeTranslation(-x,-y,-z))
   }
   const ease=(target:number,speed:number)=>this.travel[j]+=(target-this.travel[j])*(1-Math.exp(-speed*dt))
   switch(spec.type){
    case 'gate':{
     const g=gates[spec.id],progress=w.doors[spec.id].open
     const move=progress*g.width*.508*spec.side
     v.makeTranslation(g.axis==='z'?move:0,0,g.axis==='x'?-move:0)
     break
    }
    case 'camera':{
     const d=angle(Math.atan2(frame.x-x,frame.z-z)-spec.baseAngle)
     const listens=!!s.active&&s.people[s.active].turns>0
     const target=(listens&&Math.abs(d)<1.7)?clamp(d,-1.3,1.3):Math.sin(t*.3+j*.784)*.51
     if(!s.ending)rotate('y',ease(target,listens?5:1))
     break
    }
    case 'fan':{
     const agent=agentAt(actor.room)
     const scale=s.ending==='shutdown'?Math.exp(-last*1.21):agent&&s.people[agent].stance==='withdraw'?.21:agent&&s.people[agent].acting?1.48:1
     this.travel[j]+=spec.rate*dt*scale
     rotate(spec.axis,this.travel[j]);break
    }
    case 'beacon':rotate('y',t*spec.rate+(j%20)*1.7);break
    case 'station':{
     const id=spec.id,active=shot.station===id
     if(spec.part==='cassette')this.hidden[j]=id==='tape'?s.tape!=='rack':id==='recorder'?s.tape!=='case':s.tape!=='copy'
     if(spec.part==='cover')rotate('z',ease(s.safety?-1.96:0,7.5))
     if(spec.part==='lever'){
      const k=s.triggerAt>=0?1:active?(shot.hold??0):0
      rotate('z',ease(k*1.36,12))
     }
     if(spec.part==='toggle')rotate('x',ease(s.feed==='dispatch'?-.48:s.feed==='cradle'?.49:0,9))
     if(spec.part==='needle')rotate('x',ease(s.feed==='idle'?.47:-.68+.027*Math.sin(t*22),12))
     if(spec.part==='spool')rotate('x',s.inventory.includes('call')?t*3.48:0)
     if(spec.part==='paper')v.makeTranslation(0,0,ease(signed(s)?.155:0,6))
     break
    }
    case 'uplink':v.makeTranslation(0,-.22*ease(+(s.people[spec.id].stance==='withdraw'),8),0);break
   }
  }
  const warning=remaining(s)<60||s.safety
  const cut=s.ending==='shutdown'?clamp(1-last*1.35):1
  const ok=s.ending==='isolated'?clamp(1-last*1.6):1
  const broadcast=s.ending==='released'?clamp(last*1.8):0
  const phase=lowMotion?.56:.46+.45*Math.cos(t*(warning?3.1:1.67))
  const levels:Record<Circuit,number>={
   always:1,house:cut,server:cut*(1-.4*broadcast),
   hazard:(.28+phase*.86)*cut*ok,blink:cut,standby:(s.feed==='idle'?.21:1)*cut,
   chase:cut,read:cut,work:cut,rada:1,ratlas:1,reve:1,pilot:cut,
   alert:(warning?.87+.19*phase:.73+.19*phase)*ok*cut,blade:cut,switch:cut,outcome:broadcast,idle:cut
  }
  for(const a of agents){
   const k=s.people[a]
   levels[('r'+a) as Circuit]=cut*(k.stance==='withdraw'?.27:shot.dialogue===a?.81+.83*(shot.strength??0):.62+.12*Math.sin(t*2))
  }
  for(let i=0;i<circuits.length;i++)this.circuits[i]=levels[circuits[i]]
  for(const room of locations){
   let value=cut
   const owner=agentAt(room)
   if(owner){
    const person=s.people[owner]
    if(person.acting)value*=owner==='eve'?.61:owner==='atlas'?.78:1.14
    if(person.stance==='withdraw')value*=.73
    if(shot.dialogue===owner)value*=1+(shot.strength??0)*.17
   }
   this.dim.set(room,Math.max(.043,value))
  }
 }
}
