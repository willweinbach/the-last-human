/** Spatial sampling for the off-screen part of glossy reflections. This grid has
 * no graphics dependency and runs identically in the baker and in browsers. */
import {locations,rooms,type Room,type Vec} from './site.ts'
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
export function probes(boxes:Solid[]){
 const walking=new Walking(boxes),list:Vec[]=[]
 const grids={} as Record<Room,Grid>
 for(const id of locations){
  const [x,z,e,s]=rooms[id].bounds
  const [nx,nz]=dims[id]
  const dx=(e-x)/nx,dz=(s-z)/nz
  const first=list.length,positions=new Float32Array(3*nx*nz)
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
  grids[id]={x,z,dx,dz,nx,nz,first,positions,lo:[id==='spine'?-1.67:x,.001,z],hi:[id==='spine'?1.67:e,id==='spine'?3.36:id==='plant'?4.23:3.53,s]}
 }
 const width=span*columns,height=span*Math.ceil(list.length/columns)
 return {list,grids,width,height}
}
