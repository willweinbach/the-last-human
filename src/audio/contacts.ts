import type { Entry } from '../../shared/level.ts'
import { clamp, type Agent, type StationID } from '../../shared/site.ts'
import { RADIUS, type Walking } from '../../shared/walk.ts'
import { station, type Position } from './space.ts'

/** Each end module holds three 26 cm fans on the same baffle. Track the
 * centre of each assembly. The two opposite returns at the service aisle
 * remain separate even though they are closer than the usual rack spacing. */
export function intakes(actors:Entry[]) {
  const groups=new Map<string,{x:number;y:number;z:number;speed:number;n:number}>()
  for(const {room,p,spec} of actors){
    if(room!=='spine'||spec.type!=='fan'||!spec.id.startsWith('intake-'))continue
    const key=spec.id.replace(/-\d+$/,'')
    const item=groups.get(key)??{x:0,y:0,z:0,speed:0,n:0}
    item.x+=p[0];item.y+=p[1];item.z+=p[2];item.n++
    item.speed+=Math.abs(spec.rate)
    groups.set(key,item)
  }
  return [...groups.values()].map(({x,y,z,speed,n})=>({
    pos:{x:x/n,y:y/n,z:z/n,room:'spine' as const,radius:2.36},
    // Seven blades pass per revolution (chassis/extraction.ts). Match
    // their mean passage rate to the rack loop's 107 Hz mode (press.py).
    pitch:clamp((speed/n)*7/(2*Math.PI*107),.77,1.29)
  }))
}

type Boxes=Walking['solid']
function distance(box:Boxes[number],x:number,z:number) {
  const dx=x-box.x,dz=z-box.z
  const u=Math.abs(box.c*dx-box.s*dz)-box.hw
  const v=Math.abs(box.s*dx+box.c*dz)-box.hd
  return Math.hypot(Math.max(0,u),Math.max(0,v))-RADIUS
}

/** The repair trolley is braked. Excite the loose tools once on contact.
 * Merely walking past, turning in place or pushing against it stays quiet. */
export class Trolley {
  private boxes?:Boxes
  private cart:Boxes=[]
  private tools?:Position
  private last=Infinity
  private lastTime=0
  private closed=false
  private approach=0

  contact(w:Walking):{at:Position;speed:number}|undefined {
    if(this.boxes!==w.solid){
      this.boxes=w.solid
      this.cart=this.boxes.filter(b=>b.object==='repair/B21')
      // The tallest solid is the trolley frame. The brake pedals, ear
      // defenders and lamp can also be hit, but the loose tools always sit
      // on the same bench. Local midpoint of the driver and tweezers.
      const base=this.cart.reduce<Boxes[number]|undefined>((best,box)=>
        !best||box.high-box.low>best.high-best.low?box:best,undefined)
      this.tools=base?{
        room:'spine',x:base.x+.189*base.c+.053*base.s,
        y:.892,z:base.z-.189*base.s+.053*base.c
      }:undefined
      this.last=Infinity
      this.closed=false
      this.approach=0
    }
    if(!this.tools)return
    let gap=Infinity
    for(const box of this.cart)gap=Math.min(gap,distance(box,w.x,w.z))
    const dt=w.time-this.lastTime
    this.lastTime=w.time
    const speed=dt>0&&dt<.2&&Number.isFinite(this.last)?(this.last-gap)/dt:0
    this.last=gap
    if(gap>.34)this.closed=false
    const strike=Math.max(speed,this.approach)
    this.approach=gap<1&&speed<5.2?speed:0
    if(gap>.003||this.closed)return
    this.closed=true
    if(strike<.86||strike>5.2)return
    return {at:this.tools,speed:strike}
  }
}

type Mechanism=Extract<Entry['spec'],{type:'station'}>['part']

/** Places the small mechanisms on the actual panel, including the remote and
 * central ends of each voting relay. Levels without this rig use station data. */
export class Hardware {
  private devices=new Map<string,Position>()
  install(actors:Entry[]){
    this.devices.clear()
    for(const {spec,p,room} of actors){
      const pos={room,x:p[0],y:p[1],z:p[2]}
      if(spec.type==='uplink'){
        this.devices.set((room==='spine'?'panel/':'relay/')+spec.id,pos)
      }
      if(spec.type==='station'){
        const key=spec.id+'/'+spec.part
        const existing=this.devices.get(key)
        const center=station(spec.id)
        if(existing&&Math.hypot(existing.x-center.x,existing.z-center.z)<Math.hypot(pos.x-center.x,pos.z-center.z))continue
        this.devices.set(key,pos)
      }
    }
  }
  at(id:StationID,part:Mechanism){
    return this.devices.get(id+'/'+part)??station(id)
  }
  relay(id:Agent,stationID:StationID,panel=false){
    return this.devices.get((panel?'panel/':'relay/')+id)??station(stationID)
  }
}
