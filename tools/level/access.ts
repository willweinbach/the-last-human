/** All sliding gates share the same guide clearances and reader circuitry.
 * +Z in the local coordinate system leads to the high room. */
import {gates,rooms,type GateID,type Room} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import type {Paint} from './material.ts'
import {O} from './frame.ts'
import {opening,portal,track} from './fenestration/track.ts'
import {leaf} from './fenestration/leaves.ts'

export {core} from './fenestration/track.ts'

export function slidingGate(b:Model,id:GateID,H:number,deck:Record<Room,number>,lining:Record<Room,Paint>){
 const g=gates[id],w=g.width,h=opening(id)
 b.room=g.low
 b.part('gate/'+id,()=>{
  track(b,id,H)
  for(const side of [-1,1] as const){
   const x=side*w*.25
   b.act([x,h/2,0],{type:'gate',id,side},()=>{
    b.at([x,0,0],0,()=>leaf(b,id,h,side))
   })
  }
 })
 for(const d of [1,-1]){
  const target=d===1?g.low:g.high,r=d===1?g.high:g.low
  b.room=r
  b.part('frame/'+id,()=>b.at(O,d>0?0:Math.PI,()=>{
   portal(b,id,rooms[target].color,d===1)
   const height=deck[r]-h-.153
   if(height>0)b.face([0,h+.153+height/2,.10131],w,height,lining[r])
  }))
 }
}
