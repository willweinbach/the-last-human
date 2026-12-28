/** Spatial sampling for the off-screen part of glossy reflections. This grid has
 * no graphics dependency and runs identically in the baker and in browsers. */
import {locations,rooms,stations,type Room,type Vec} from './site.ts'
import {Walking,RADIUS} from './walk.ts'
import type {Solid} from './level.ts'

const dims:Record<Room,[number,number]>={
 spine:[1,9], lobby:[6,3],compute:[5,4],staff:[5,4],plant:[5,4],archive:[5,4],ops:[6,3]
}
export const edge=256,pad=32,columns=10
export const span=edge+2*pad
export type Grid={
 x:number; z:number; dx:number;dz:number;nx:number;nz:number; first:number;
 positions:Float32Array; lo:Vec;hi:Vec
}
// In front of the instruments and below their task lamps. The desk
// probes live at the end of each room's grid, in the same atlas.
export const benches=[
 ['call',-.78,1.056,.442],['order',-.36,1.107,.435],
 ['launch',1.159,1.122,.47],['launch',-1.324,1.12,.46],['routes',-1.188,1.138,.49]
] as const
export function probes(boxes:Solid[]){
 const walking=new Walking(boxes),list:Vec[]=[]
 const grids={} as Record<Room,Grid>
 for(const id of locations){
  const [x,z,e,s]=rooms[id].bounds
  const [nx,nz]=dims[id]
  const dx=(e-x)/nx,dz=(s-z)/nz
  const local=benches.filter(([name])=>stations[name].room===id)
  const first=list.length,positions=new Float32Array(3*(nx*nz+local.length))
  if(positions.length>3*24)throw Error('Room exceeds the reflection uniform array')
  for(let k=0;k<nx*nz;k++){
   const px=x+(k%nx+.5)*dx,pz=z+(Math.floor(k/nx)+.5)*dz
   let a=px,b=pz
   // Keep captures out of cabinets. Search nearby with a repeatable disk sequence.
   for(let j=1;!walking.clear(a,b,.33,undefined,RADIUS)&&j<501;j++){
    const r=.139*Math.sqrt(j),p=j*2.39996323
    a=px+Math.cos(p)*r;b=pz+Math.sin(p)*r
    if(a<x+.5||a>e-.5||b<z+.5||b>s-.5){a=px;b=pz}
   }
   const center:Vec=[a,1.573,b]
   positions.set(center,3*k);list.push(center)
  }
  for(const [name,offset,y,distance] of local){
   const {p,yaw}=stations[name],c=Math.cos(yaw),s=Math.sin(yaw)
   const center:Vec=[p[0]+offset*c+distance*s,y,p[2]-offset*s+distance*c]
   positions.set(center,3*(list.length-first));list.push(center)
  }
  grids[id]={x,z,dx,dz,nx,nz,first,positions,lo:[id==='spine'?-1.67:x,.001,z],hi:[id==='spine'?1.67:e,id==='spine'?3.36:id==='plant'?4.23:3.53,s]}
 }
 const width=span*columns,height=span*Math.ceil(list.length/columns)
 return {list,grids,width,height}
}
