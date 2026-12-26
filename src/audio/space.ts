import { clamp, gates, gateNames, rooms, stations, type GateID, type Room, type StationID } from '../../shared/site.ts'
import type { Walking } from '../../shared/walk.ts'

export type Ear = Pick<Walking, 'x' | 'z' | 'yaw' | 'room' | 'doors'>
export type Position = { x:number; z:number; y?:number; room?:Room; radius?:number }
export type Field = { pan:number; level:number; hz:number }
export type Surface = 'resin'|'alloy'|'vinyl'|'tile'

// Surface names agree with envelope.ts. Wet level and tail are independent so
// the long, packed hall can sound darker than the hard open intake.
export const finishes: Record<Room, {floor: Surface; wet:number; tail:number; air:number}> = {
  spine:   {floor:'tile',  wet:.24, tail:.58, air:.94},
  ops:     {floor:'vinyl', wet:.19, tail:.39, air:.70},
  compute: {floor:'alloy', wet:.17, tail:.32, air:1.32},
  archive: {floor:'resin',  wet:.22, tail:.5,  air:.66},
  lobby:   {floor:'resin', wet:.33, tail:.88, air:.62},
  staff:   {floor:'vinyl', wet:.15, tail:.14, air:.48},
  plant:   {floor:'resin', wet:.32, tail:.76, air:1.12}
}

export function station(id:StationID):Position {
  const {p,room}=stations[id]
  return {x:p[0],y:p[1],z:p[2],room}
}

export const between = (a:Room,b:Room) => gateNames.find(id => {
  const {low,high}=gates[id]
  return (a===low && b===high) || (b===low && a===high)
})

function passage(ear:Ear, source:Position, door:GateID) {
  const g=gates[door], open=ear.doors[door].open
  const axis=g.axis==='x', along=axis?ear.z:ear.x, base=axis?g.z:g.x
  const dist=Math.abs(axis?ear.x-g.x:ear.z-g.z)
  const behind=Math.abs(axis?source.x-g.x:source.z-g.z)
  const intercept=along+((axis?source.z:source.x)-along)*dist/(dist+behind+.0001)
  const half=Math.max(.08,g.width*open*.5)
  const aperture=clamp(intercept,base-half,base+half)
  const x=axis?g.x:aperture, z=axis?aperture:g.z
  const bend=Math.hypot(x-ear.x,z-ear.z)+Math.hypot(x-source.x,z-source.z)
  // Let direction become direct at the threshold. A point behind the ear must
  // not whip around 180 degrees simply because the room identifier changed.
  const indirect=clamp(Math.abs(intercept-aperture)/1.7)*clamp(Math.hypot(x-ear.x,z-ear.z)/1.5)
  const direct=1-indirect
  const transmission=(g.kind==='glass'?.15:.068)*(1-open)+Math.sqrt(open)*(1-.44*indirect)
  return {x:x*indirect+source.x*direct,z:z*indirect+source.z*direct,bend,transmission,
    cutoff:600+open*(4200+direct*12200)}
}

/** A world-space source. Pan is in the listener frame. Roll and sub-centimetre
 * head bob are intentionally ignored to keep sustained machine tones stable. */
export function place(ear:Ear, source:Position, obstructed=false):Field {
  let x=source.x,z=source.z,dist=Math.hypot(x-ear.x,z-ear.z),level=1,hz=18200
  if(source.room && source.room!==ear.room){
    const door=between(ear.room,source.room)
    if(door){
      const path=passage(ear,source,door)
      x=path.x; z=path.z; dist=path.bend; level=path.transmission; hz=path.cutoff
    } else {level=.025; hz=440}
  }
  // An intervening rack still blocks the direct sound just across an open
  // doorway. Ease off the extra loss where the door already blocks the path.
  if(obstructed) {level*=1-.44*level; hz=Math.min(1850,hz)}
  const dx=x-ear.x,dz=z-ear.z
  const radius=source.radius??2.35
  const r=Math.hypot(dist,(source.y??1.62)-1.62)
  level/=Math.sqrt(1+Math.max(0,r-.75)**2/(radius*radius))
  const right=dx*Math.cos(ear.yaw)+dz*Math.sin(ear.yaw)
  const front=dx*Math.sin(ear.yaw)-dz*Math.cos(ear.yaw)
  const distance=Math.max(.72,Math.hypot(dx,dz))
  const rear=Math.max(0,-front/distance)
  const pan=clamp(.92*right/distance,-.92,.92)
  return {pan,level:level*(1-.1*rear),hz:Math.max(380,hz*(1-.67*rear)/(1+.047*r))}
}

export function windowSpot(room:Room):Position|undefined {
  const [x,z,X,Z]=rooms[room].bounds
  if(room==='staff'||room==='plant')return {room,x:room==='staff'?x+.2:X-.2,z:(z+Z)/2,y:room==='staff'?1.8:2.8,radius:4}
  if(room==='ops'||room==='lobby')return {room,x:0,z:room==='ops'?z+.2:Z-.2,y:1.9,radius:4}
}


/** Signed interaural arrival offset in seconds for a spherical head. The far
 * ear is delayed. Scale only localized mono objects, never score or dialogue.
 * Reference: CIPIC, An adaptable ellipsoidal head model for the interaural time difference, Eq. 1. */
export function arrival(pan:number) {
  const lateral=clamp(pan/.92,-1,1)
  return .086/343*(Math.asin(lateral)+lateral)
}
