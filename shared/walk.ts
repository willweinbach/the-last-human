import {agents,agentAt,approach,clamp,gates,gateNames,mix,onFloor,roomAt,seeded,spawn,stationNames,stations,type Agent,type GateID,type Point,type Room,type StationID,type Vec} from './site.ts'
import type {LevelIndex,Solid} from './level.ts'
import type {Story} from './story/protocol.ts'
/** Capsule projected on a level floor. Units are metres, seconds, radians. */
export const RADIUS=.238,HEIGHT=1.625
const DOOR_DEPTH=.115
const QUERY_MARGIN=.35
const sector=(v:number)=>Math.floor(v*.5)
const zone=(i:number,j:number)=>i+64*j
type Bounds=Solid&{c:number;s:number;r:number}
function collider(box:Solid):Bounds{
 return {...box,c:Math.cos(box.angle),s:Math.sin(box.angle),r:Math.hypot(box.hw,box.hd)}
}
export interface Movement{right:number;forward:number;run:boolean;quiet:boolean}
export const still:Movement={right:0,forward:0,run:false,quiet:false}
export const basis=(yaw:number,pitch=0):Vec=>[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)]
export const heading=(dx:number,dz:number)=>Math.atan2(dx,-dz)
export const angle=(rad:number)=>Math.atan2(Math.sin(rad),Math.cos(rad))
export type Transit={id:GateID;open:number;target:number;held:number;blocked:boolean;moving:boolean}
export type Foot={time:number;length:number;side:number;room:Room;pace:number}
export type Pose={x:number;y:number;z:number;yaw:number;pitch:number;roll:number;rush:number}
export type PendingSound={name:'open'|'close'|'lock'|'step';id?:GateID;distance?:number;foot?:Foot}
const boxes=(s:Solid[])=>s.map(collider)
/** Local collision uses the exact pivot and footprint the level model uses for placement. */
function push(p:Point,B:Bounds,r:number,resolve=true){
 const dx=p[0]-B.x,dz=p[1]-B.z
 if(dx*dx+dz*dz>=(B.r+r)**2)return false
 const tx=B.c*dx-B.s*dz,tz=B.s*dx+B.c*dz
 const sx=Math.abs(tx)-B.hw,sz=Math.abs(tz)-B.hd
 if(sx>=r||sz>=r)return false
 let x=0,z=0
 if(sx>0&&sz>0){
  const length=Math.hypot(sx,sz)
  if(length>=r)return false
  const k=(r-length)/length;x=Math.sign(tx)*sx*k;z=Math.sign(tz)*sz*k
 }else if(sx>sz)x=(tx>=0?1:-1)*(r-sx)
 else z=(tz>=0?1:-1)*(r-sz)
 if(resolve){
  p[0]+=x*B.c+z*B.s;p[1]+=z*B.c-x*B.s
 }
 return true
}
function rayBox(a:Vec,to:Vec,box:Bounds,epsilon=0){
 const dx=a[0]-box.x,dz=a[2]-box.z,ex=to[0]-a[0],ez=to[2]-a[2]
 let left=0,right=1
 function slab(pos:number,dir:number,lo:number,hi:number){
  if(Math.abs(dir)<1e-7)return pos>=lo&&pos<=hi
  const i=(lo-pos)/dir,j=(hi-pos)/dir
  left=Math.max(left,Math.min(i,j));right=Math.min(right,Math.max(i,j))
  return left<=right
 }
 return slab(box.c*dx-box.s*dz,box.c*ex-box.s*ez,-box.hw-epsilon,box.hw+epsilon)
   &&slab(box.s*dx+box.c*dz,box.s*ex+box.c*ez,-box.hd-epsilon,box.hd+epsilon)
   &&slab(a[1],to[1]-a[1],box.low,box.high)&&left<.992&&right>.005
}
function doorBox(id:GateID,side:number,t:number):Bounds{
 const g=gates[id],span=(g.width+.024)*.25,d=side*(span+t*g.width*.508),alongX=g.axis==='z'
 return collider({x:g.x+(alongX?d:0),z:g.z+(alongX?0:d),hw:alongX?span:DOOR_DEPTH,hd:alongX?DOOR_DEPTH:span,angle:0,low:0,high:2.675,object:'gate/'+id})
}
export class Walking {
 static:Bounds[];solid:Bounds[]
 private nearby=new Map<number,Bounds[]>()
 panels:Bounds[]=[]
 doors:Record<GateID,Transit>
 cues:PendingSound[]=[]
 officeOnHold=false
 x=spawn.x;z=spawn.z;yaw=spawn.yaw;pitch=spawn.pitch
 vx=0;vz=0;speed=0;run=0;sway=0;roll=0;pace=0;distance=0;last=0;time=0;steps=0
 collision=0;room:Room='spine'
 constructor(collisions:Solid[]){
  this.static=boxes(collisions)
  for(const id of gateNames){
   const g=gates[id]
   for(const p of [-1,1]){
    const j=g.width/2+.041,dx=g.axis==='x'?0:j*p,dz=g.axis==='x'?j*p:0
    this.static.push(collider({x:g.x+dx,z:g.z+dz,hw:g.axis==='x'?.218:.094,hd:g.axis==='x'?.094:.218,low:0,high:2.7,angle:0}))
   }
  }
  this.solid=this.static.filter(b=>b.high>.07&&b.low<1.83)
  // Wayfinding checks thousands of intermediate points per route. Index
  // static solids by their projected footprint plus the largest search
  // radius used by the planner. Moving leaves are still tested separately.
  for(const b of this.solid){
   const c=Math.abs(b.c),s=Math.abs(b.s)
   const dx=c*b.hw+s*b.hd+QUERY_MARGIN,dz=s*b.hw+c*b.hd+QUERY_MARGIN
   for(let j=sector(b.z-dz);j<=sector(b.z+dz);j++)for(let i=sector(b.x-dx);i<=sector(b.x+dx);i++){
    const key=zone(i,j),list=this.nearby.get(key)
    if(list)list.push(b);else this.nearby.set(key,[b])
   }
  }
  this.doors=Object.fromEntries(gateNames.map(id=>[id,{id,open:0,target:0,held:0,blocked:false,moving:false}])) as Record<GateID,Transit>
  this.refresh()
 }
 refresh(){
  this.panels.length=0
  for(const id of gateNames)if(this.doors[id].open<.997){
   this.panels.push(doorBox(id,1,this.doors[id].open),doorBox(id,-1,this.doors[id].open))
  }
 }
 set(x:number,z:number,yaw=0,pitch=0){
  this.x=x;this.z=z;this.yaw=yaw;this.pitch=pitch
  this.vx=this.vz=this.pace=this.speed=this.roll=this.sway=this.run=0
  this.room=roomAt(x,z)??this.room
 }
 look(dx:number,dy:number){
  this.yaw=angle(this.yaw+dx);this.pitch=clamp(this.pitch+dy,-1.43,1.4)
 }
 // Planners can omit their extra padding on projecting trim where
 // two sets of grips face each other across a narrow passage.
 clear(x:number,z:number,r=RADIUS,closed?:Set<GateID>,trimRadius=r){
  if(!onFloor(x,z))return false
  const p:Point=[x,z]
  const bins=r>QUERY_MARGIN?this.solid:this.nearby.get(zone(sector(x),sector(z)))
  if(bins?.some(b=>push(p,b,b.kind==='trim'?Math.min(trimRadius,r):r,false)))return false
  if(closed){
   for(const id of closed){
    const g=gates[id]
    const dx=Math.abs(x-g.x),dz=Math.abs(z-g.z)
    if((g.axis==='x'?dx:dz)<r+.16&&(g.axis==='x'?dz:dx)<r+g.width/2)return false
   }
   return true
  }
  return !this.panels.some(b=>push(p,b,r,false))
 }
 motor(dt:number,locks:Story['gates']){
  let changed=false
  for(const id of gateNames){
   const g=gates[id],d=this.doors[id]
   const dx=Math.abs(g.x-this.x),dz=Math.abs(g.z-this.z)
   const across=g.axis==='x'?dx:dz,along=g.axis==='x'?dz:dx
   // A closed leaf is not an occupancy sensor. A person waiting against
   // its face is already RADIUS + DOOR_DEPTH away. Hold an open passage
   // only when some of the capsule would be inside the closing sweep.
   const safe=d.open>0&&across<RADIUS+DOOR_DEPTH-.0001&&along<g.width/2+.09
   const near=across<2.36&&along<g.width/2+.66
   const locked=!!locks[id]
   const style=g.kind==='glass'?1:1.12
   const block=locked&&near
   if(block&&!d.blocked&&d.open<.04)this.cues.push({name:'lock',id,distance:across})
   d.blocked=block
   d.held=(near||id==='office'&&this.officeOnHold)&&!locked||safe?1.04:Math.max(0,d.held-dt)
   const target=+!!(safe||d.held&&!locked)
   if(d.target!==target){
    d.target=target
    this.cues.push({name:target?'open':'close',id,distance:Math.hypot(dx,dz)})
   }
   const prev=d.open
   d.open=clamp(d.open+dt*style*(target?1.78:-1.24))
   d.moving=prev!==d.open
   changed=changed||d.moving
  }
  if(changed)this.refresh()
 }
 resolve(x:number,z:number,r=RADIUS){
  const p:Point=[x,z]
  for(let i=0;i<4;i++){
   let bump=false
   // Most substeps never touch a solid. When one does, keep the exact
   // original resolution order even if a push crosses a sector boundary.
   if(r>QUERY_MARGIN||this.nearby.get(zone(sector(p[0]),sector(p[1])))?.some(b=>push(p,b,r,false))){
    for(const b of this.solid)if(push(p,b,r))bump=true
   }
   for(const b of this.panels)if(push(p,b,r))bump=true
   if(!bump)return p
  }
  // A second contact can push the capsule back into the first solid in
  // a tapering gap. Keep the clear part of this substep in that case.
  const radius=r-1e-6
  if(!this.clear(p[0],p[1],radius)&&this.clear(this.x,this.z,radius)){
   let lo=0,hi=1
   for(let i=0;i<12;i++){
    const t=(lo+hi)*.5
    if(this.clear(mix(this.x,p[0],t),mix(this.z,p[1],t),radius))lo=t
    else hi=t
   }
   return [mix(this.x,p[0],lo),mix(this.z,p[1],lo)] as Point
  }
  return p
 }
 step(dt:number,move:Movement,locks:Story['gates'],startYaw=this.yaw){
  if(dt<=0||!Number.isFinite(dt))return
  const n=Math.ceil(Math.min(dt,.15)*95)
  const k=Math.min(dt,.15)/n
  // Stick and key turns span a frame. Sample the heading in the middle
  // of each collision step so a missed refresh cannot steer the entire
  // interval at its final angle. Pointer deltas already precede startYaw.
  const turn=startYaw===this.yaw?0:angle(this.yaw-startYaw)
  for(let j=0;j<n;j++)this.substep(k,move,locks,startYaw+turn*(j+.5)/n)
 }
 substep(dt:number,move:Movement,locks:Story['gates'],yaw=this.yaw){
  this.time+=dt
  this.motor(dt,locks)
  const x=move.right,z=move.forward,mag=Math.hypot(x,z),moving=mag>.01
  const speed=(move.quiet?1.25:move.run?4.65:2.62)/Math.max(1,mag)
  const f=Math.sin(yaw),c=Math.cos(yaw)
  const tx=(x*c+z*f)*speed,tz=(x*f-z*c)*speed
  const k=1-Math.exp(-(moving?14.2:20.5)*dt)
  this.vx+=k*(tx-this.vx);this.vz+=k*(tz-this.vz)
  const ox=this.x,oz=this.z
  const ix=ox+this.vx*dt,iz=oz+this.vz*dt
  const [xx,zz]=this.resolve(ix,iz)
  if(onFloor(xx,zz)){this.x=xx;this.z=zz}
  const dx=this.x-ox,dz=this.z-oz
  if(Math.abs(xx-ix)>1e-6)this.vx=dx/dt
  if(Math.abs(zz-iz)>1e-6)this.vz=dz/dt
  this.room=roomAt(this.x,this.z)??this.room
  const delta=Math.hypot(dx,dz),walk=delta/dt
  this.speed=mix(this.speed,walk,k)
  this.run=mix(this.run,clamp((walk-2.55)/2.1),1-Math.exp(-dt*5))
  this.sway=mix(this.sway,clamp(walk/1.9),1-Math.exp(-dt*10))
  this.roll=mix(this.roll,clamp((this.vx*c+this.vz*f)*-.0028,-.011,.011),1-Math.exp(-dt*9))
  this.distance+=delta
  this.pace+=delta/mix(.94,1.365,this.run)
  if(this.pace>this.steps+.44){
   this.cues.push({name:'step',foot:{time:this.time,length:this.distance-this.last,side:this.steps%2,room:this.room,pace:walk}})
   this.steps++;this.last=this.distance
  }
 }
 pose(factor=1):Pose {
  const phase=this.pace*Math.PI,a=this.sway*factor
  const side=Math.sin(phase)*.014*a
  return {x:this.x+side*Math.cos(this.yaw),z:this.z+side*Math.sin(this.yaw),
   y:HEIGHT+.018*a*Math.sin(2*phase)+Math.sin(this.time*1.63)*.0015*factor,
   yaw:this.yaw,pitch:this.pitch+.0018*Math.sin(2*phase-.2)*a,roll:this.roll*factor+.0022*Math.sin(phase+.2)*a,rush:this.run*factor}
 }
 occluded(a:Vec,to:Vec,id?:StationID){
  const match='station/'+id
  for(const box of this.static)if(box.object!==match&&rayBox(a,to,box))return true
  return this.panels.some(b=>rayBox(a,to,b))
 }
 nearStation(limit=2.34,wide=false,pitch=this.pitch):StationID|undefined{
  const dir=basis(this.yaw,pitch),a:Vec=[this.x,HEIGHT,this.z]
  let best=Infinity,chosen:StationID|undefined
  for(const id of stationNames){
   const {p,yaw}=stations[id]
   const dx=p[0]-a[0],dy=p[1]-a[1],dz=p[2]-a[2]
   const dot=dx*dir[0]+dy*dir[1]+dz*dir[2],dist=Math.hypot(dx,dz)
   if(dist>limit||dx*Math.sin(yaw)+dz*Math.cos(yaw)>-.04)continue
   const focus=dot/Math.hypot(dx,dy,dz)
   if(focus<(wide?.2:dist<1?.50:.747))continue
   const score=dist+(1-focus)*2.5
   if(score<best&&!this.occluded(a,p,id)){chosen=id;best=score}
  }
  return chosen
 }
 gateInSight():GateID|undefined{
  const dir=basis(this.yaw)
  return gateNames.find(id=>{
   if(!this.doors[id].blocked)return false
   const dx=gates[id].x-this.x,dz=gates[id].z-this.z
   return dx*dir[0]+dz*dir[2]>=.71*Math.hypot(dx,dz)
  })
 }
}
