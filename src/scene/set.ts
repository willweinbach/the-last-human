import {Box3,Matrix4,Vector3,Frustum} from 'three'
import {clamp,locations,gates,gateNames,people,roomAt,agentAt,agents,stations,stationNames,type Agent,type Room,type Vec,type Point,type GateID,type StationID} from '../../shared/site.ts'
import {circuits,type Entry,type Batch,type LevelIndex,type Circuit} from '../../shared/level.ts'
import {remaining,dispatch,powered,count,signed} from '../../shared/story/core.ts'
import type {FileID,Story} from '../../shared/story/protocol.ts'
import {angle,basis,Walking,type Pose} from '../../shared/walk.ts'
import {blackoutLevel,mainsAt,reserveLight} from './blackout.ts'
export type Direction={p:Vec;color:Vec}
export interface Shot {
 frame:Pose;story:Story;walking:Walking;time:number;dt:number
 torch?:boolean; path?:Point[];guide?:Direction; focus?:StationID; hold?:number; writing?:number; station?:StationID
 dialogue?:Agent;transmitting?:boolean;strength?:number;endTime?:number;fov?:number;intro?:number;lowMotion?:boolean;tapeTime?:number
 caller?:Agent;phone?:'office'|'ops';emergency?:number;phoneHold?:number;inspectedFile?:FileID|Room
}
// The three moving bridges and both sets of lenses share one reading.
// An argument backed by evidence can replace an earlier guess.
export function voteStep(person:Story['people'][Agent]){
 const d=person.debate
 return person.stance==='withdraw'?3:Math.min(2,+!!d?.harm + +!!d?.alternative + +!!d?.clue)
}
export function voteLight(s:Story,a:Agent,steady:boolean){
 const step=voteStep(s.people[a])
 if(step===0&&s.t>=5.7&&s.t<7.4&&!s.ending&&!agents.some(id=>voteStep(s.people[id])!==0)){
  const leftOn=steady||s.t<6.3?'eve':s.t<6.9?'ada':'atlas'
  return +(leftOn===a)
 }
 return [1,.4,.12,0][step]
}
export const finalMinute=(s:Story)=>s.ending?0:clamp((60-remaining(s))/4)
const A=new Matrix4(),B=new Matrix4()
export const identity=new Matrix4()
export class Rig{
 gate:Map<GateID,Box3>=new Map()
 rooms=new Set<Room>()
 bridge:Set<GateID>=new Set()
 travel:number[]
 transforms:Matrix4[]
 engaged=new Map<number,number>()
 notes=0;press=-1;pulseAt=-1e6
 private tape?:Story['tape']
 private receiver?:StationID
 private stroke=1
 private dwell=0
 hidden:boolean[]
 bounds:Box3[]
 sky:Box3[]=[]
 level:LevelIndex
 circuits=new Float32Array(circuits.length)
 contactStroke=new Float32Array(3)
 dim=new Map<Room,number>()
 blackout=0
 end=0
 reserve?:ReturnType<typeof reserveLight>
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
 // One cartridge across all three sockets. A successful write returns it
 // to the operator, including when the commit happened between two frames.
 private cartridge({story:s,station,writing=0,dt,lowMotion}:Shot){
  const written=s.tape==='case'?'recorder':s.tape==='copy'?'cradle':undefined
  if(!written||lowMotion)this.dwell=0
  else if(this.tape==='held')this.dwell=.2
  const arming=s.tape==='held'&&!s.ending&&writing>0&&(station==='recorder'||station==='cradle')
  const target=s.tape==='rack'?'tape':this.dwell>0?written:arming?station:undefined
  if(!this.tape||s.tape==='rack'||lowMotion){
   this.receiver=target
   this.stroke=target?0:1
  }else{
   // Finish clearing the previous guide before entering any other one.
   this.receiver??=target
   const goal=!target||target!==this.receiver?1:arming?1-clamp(writing/.28):0
   this.stroke+=clamp(goal-this.stroke,-dt*2.53,dt*3.12)
   if(this.stroke>=1)this.receiver=undefined
   if(this.stroke===0)this.dwell=Math.max(0,this.dwell-dt)
  }
  this.tape=s.tape
 }
 frame(shot:Shot){
  this.cartridge(shot)
  const {frame,story:s,time:t,dt,walking:w,lowMotion}=shot
  // Only a successful ballot restores the lights after a reprisal.
  const loss=s.ending==='released'
  const dark=this.blackout=s.ending?Math.max(0,this.blackout-(s.ending==='isolated'?dt:0)):blackoutLevel(s)
  const last=shot.endTime??0
  if(loss){
   this.reserve??=reserveLight(this.level.lamps??[],w.room,[frame.x,frame.y,frame.z],basis(frame.yaw,frame.pitch))
  }else this.reserve=undefined
  this.end=last
  if(s.sequence.length!==this.notes){
   this.press=s.sequence.at(-1)??-1;this.notes=s.sequence.length;this.pulseAt=t
  }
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
    case 'reader':this.hidden[j]=!s.gates[spec.id];break
    case 'codeWindow':this.hidden[j]=!!s.codeError||(s.codeEntry?.length??0)<=spec.channel;break
    case 'camera':{
     const d=angle(Math.atan2(frame.x-x,frame.z-z)-spec.baseAngle)
     const listens=!lowMotion
     const target=(listens&&Math.abs(d)<1.7)?clamp(d,-1.3,1.3):Math.sin(t*.3+j*.784)*.51
     if(!s.ending)rotate('y',ease(target,listens?5:1))
     break
    }
    case 'fan':{
     const agent=agentAt(actor.room)
     const running=agent&&s.people[agent].stance==='withdraw'?.21:agent&&s.people[agent].acting?1.48:1
     const scale=s.ending==='shutdown'?Math.exp(-last*1.21):loss?running*Math.exp(-last*1.62):running
     this.travel[j]+=spec.rate*dt*scale*(1-.83*dark)
     rotate(spec.axis,this.travel[j]);break
    }
    case 'beacon':rotate('y',(lowMotion?0:t)*spec.rate+(j%20)*1.7);break
    case 'station':{
     const id=spec.id,active=shot.station===id
     if(spec.part==='cassette'){
      const k=this.travel[j]=id===this.receiver?this.stroke:1
      const u=id==='tape'?k:k*k*(3-2*k)
      this.hidden[j]=k>=1
      if(u>0&&u<1){
       const slide=u*u*(3-2*u)
       const turn=clamp((u-.384)/.616)
       const a=Math.sin(stations[id].yaw)
       const lift=.0022*clamp(u*6)
       // Compensate for the outer corner sweeping back as the handle turns.
       const travel=.098*Math.min(1,u/.45)+.101*slide+.052*turn*turn
       rotate('z',a*.65*turn**2)
       v.premultiply(A.makeTranslation(a*travel,lift-.423*turn**3,.088*turn*turn))
      }
     }
     if(spec.part==='cover')rotate('z',ease(s.safety?-1.96:0,7.5))
     if(spec.part==='lever'){
      const k=s.triggerAt>=0?1:s.safety&&active?(shot.hold??0):0
      rotate('z',ease(k*1.36,12))
     }
     if(spec.part==='toggle')rotate('x',ease(s.feed==='dispatch'?-.48:s.feed==='cradle'?.49:0,9))
     if(spec.part==='needle')rotate('x',ease(s.feed==='idle'?-.94:.56+(lowMotion?0:.012*Math.sin(t*22)),12))
     if(spec.part==='spool'){
      // Identical tape speed around both packs. Tying this to the actual
      // excerpt pauses both reels automatically while a live voice cuts in.
      const t=shot.tapeTime
      if(t!==undefined&&Number.isFinite(t)){
       const from=this.engaged.get(j)??0
       const advance=t>=from?t-from:t
       this.travel[j]+=.1905*advance/(spec.packRadius??.093)
       this.engaged.set(j,t)
      }else this.engaged.delete(j)
      rotate('x',this.travel[j])
     }
     if(spec.part==='paper')v.makeTranslation(0,0,ease(signed(s)?.155:0,6))
     break
    }
    case 'chair':{
     // A vacated chair settles only once, on the first approach.
     if(!this.engaged.has(j)&&Math.hypot(x-frame.x,z-frame.z)<6.35)this.engaged.set(j,t)
     const age=this.engaged.has(j)?t-this.engaged.get(j)!:0
     const a=lowMotion||age>7?0:Math.cos(age*1.34)*Math.exp(-age*.882)*spec.angle
     if(a)rotate('y',a)
     break
    }
    case 'key':{
     const struck=spec.id==='recorder'?Boolean(s.audit&(1<<spec.index)):spec.index===this.press&&t-this.pulseAt<.28
     const dist=-.006*ease(+struck,28),yaw=stations[spec.id].yaw
     v.makeTranslation(Math.sin(yaw)*dist,0,Math.cos(yaw)*dist)
     break
    }
    case 'droid':{
     // Independent harmonic motion on the two sets of guide rails. The
     // ordinal clock freezes at loss of power. No post-shutdown drifting.
     const north=spec.id.endsWith('north'),halt=north?s.tape==='case':s.release||s.people.atlas.stance==='withdraw'
     const age=Math.max(0,s.t)
     const tick=age*(north?.239:.182)+(north?.2:2.2)
     const cubic=(p:number)=>{const f=clamp(.5+p*.69);return 2*f*f*(3-2*f)-1}
     const pos=halt?0:1.614*cubic(Math.sin(tick))
     const yPos=spec.part==='chassis'?0:halt?.042:.627*cubic(Math.sin(tick*1.87+.49))
     if(s.ending==='shutdown'&&this.engaged.has(j))v.makeTranslation(this.travel[j],this.engaged.get(j)!,0)
     else{
      const step=dt*(lowMotion?.391:.775)
      this.travel[j]+=clamp(pos-this.travel[j],-step,step)
      const before=this.engaged.get(j)??0,now=before+clamp(yPos-before,-step*.72,step*.72)
      this.engaged.set(j,now);v.makeTranslation(this.travel[j],now,0)
     }
     break
    }
    case 'uplink':{
     const k=ease([0,.07,.15,.22][voteStep(s.people[spec.id])]/.22,8)
     this.contactStroke[agents.indexOf(spec.id)]=k
     v.makeTranslation(0,-.22*k,0)
     break
    }
   }
  }
  const late=finalMinute(s)
  const warning=late>0||s.safety
  const cut=s.ending==='shutdown'?clamp(1-last*1.35):loss?mainsAt(last,!!lowMotion):1
  const ok=s.ending==='isolated'?clamp(1-last*1.6):1
  const broadcast=loss?clamp(last*1.8)*cut:0
  const phase=lowMotion||loss?.56:.46+.1*dark+.45*(1-dark)*Math.cos(t*(warning?3.1:1.67))
  const alarm=(shot.emergency??0)*(1-dark)+.78*dark
  // Normal lights lose their supply. Backup lamps and control displays
  // stay on separate circuits, independent of the room's baked lighting.
  const mains=cut*(1-dark),equipment=cut*(1-.91*dark)
  const beacon=lowMotion?.44:.24+.64*(.5+.5*Math.cos(t*Math.PI*.68))
  const levels:Record<Circuit,number>={
   alarm:Math.max(shot.emergency??0,late*beacon)*mains,
   restored:s.ending==='isolated'?clamp(last*3.6):0,
   hold:cut*(shot.phoneHold??0),
   vada:cut*voteLight(s,'ada',!!lowMotion),vatlas:cut*voteLight(s,'atlas',!!lowMotion),veve:cut*voteLight(s,'eve',!!lowMotion),
   always:loss?cut:1,house:mains*(1-.19*alarm)*(1-.25*late),server:equipment*(1-.4*broadcast),
   hazard:(.28+phase*.86+2.7*alarm)*cut*ok,blink:equipment,standby:(s.feed==='idle'?.21:1)*cut,
   chase:equipment,read:cut*(1-.25*dark),work:mains,rada:1,ratlas:1,reve:1,
   // A dim unpowered lens occupies one 8-bit radiance step. Drive the
   // talk lamp only while input is actually open, never on keydown,
   // permission prompts, transcription, typing or agent playback.
   pilot:shot.transmitting&&!s.ending?118:0,
   alert:((warning?.87+.19*phase:.73+.19*phase)+.82*alarm)*ok*cut,blade:cut,switch:cut,outcome:broadcast,idle:equipment
  }
  for(const a of agents){
   levels[('r'+a) as Circuit]=mains*(shot.dialogue===a?1.14+1.49*(shot.strength??0):shot.caller===a?.61:.35)
  }
  for(let i=0;i<circuits.length;i++)this.circuits[i]=levels[circuits[i]]
  for(const room of locations){
   let value=cut*(1-.25*late)
   if(room==='spine'&&count(s))value*=1.15
   const owner=agentAt(room)
   if(owner){
    const person=s.people[owner]
    if(person.acting)value*=owner==='eve'?.61:owner==='atlas'?1.25:1.14
    if(shot.dialogue===owner)value*=1+(shot.strength??0)*.17
   }
   if(s.ending==='isolated')value*=1+clamp(last*2.4)*(room==='ops'?.38:.17)
   this.dim.set(room,Math.max(.043,value)*(1-.983*dark))
  }
 }
}
