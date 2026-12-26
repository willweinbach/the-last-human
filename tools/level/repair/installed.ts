/** Optional integration checks on a packed set. Only read the batches
 * surrounding the cart, including the raised floor and grate beneath it. */
import assert from 'node:assert/strict'
import {openSync,readSync,closeSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {STRIDE,type LevelIndex,type Batch} from '../../../shared/level.ts'
import {Walking,RADIUS} from '../../../shared/walk.ts'
import type {Vec} from '../../../shared/site.ts'
import {len,sub,offset} from '../frame.ts'
import type {Segment} from '../geometry.ts'

function slice(file:string,start:number,size:number){
 const fd=openSync(file,'r')
 try{
  const data=Buffer.alloc(size)
  assert.equal(readSync(fd,data,0,size,start),size,'Incomplete '+file)
  return data
 }finally{closeSync(fd)}
}

export type Probe={p:Vec,floor:number}
/** Barycentric height at each point in a vertical section, looking down.
 * Keep the uppermost face below the section height on each ray. */
export function heights(at:(i:number)=>Vec,count:number,samples:Probe[],height:number){
 const minZ=Math.min(...samples.map(q=>q.p[2])),maxZ=Math.max(...samples.map(q=>q.p[2]))
 for(let i=0;i<count;i+=3){
  const a=at(i),c=at(i+1),d=at(i+2)
  if(Math.min(a[1],c[1],d[1])>height||Math.max(a[2],c[2],d[2])<minZ||
     Math.min(a[2],c[2],d[2])>maxZ)continue
  const u=sub(c,a),v=sub(d,a),det=u[0]*v[2]-v[0]*u[2]
  if(Math.abs(det)<1e-14)continue
  for(const q of samples){
   const dx=q.p[0]-a[0],dz=q.p[2]-a[2]
   const s=(dx*v[2]-dz*v[0])/det,t=(dz*u[0]-dx*u[2])/det
   if(s< -1e-8||t< -1e-8||s+t>1.00000001)continue
   const y=a[1]+s*u[1]+t*v[1]
   if(y<=height)q.floor=Math.max(q.floor,y)
  }
 }
}

export function installed(path:string,shape:Segment){
 const set:LevelIndex=JSON.parse(readFileSync(join(path,'site.json'),'utf8'))
 assert.equal(set.stride,STRIDE)
 const all=[0,1,2]
 const boxes=set.solids.filter(q=>q.object==='repair/B21')
 assert.equal(boxes.length,4,'Installed cart collision volumes')
 const matches=set.batches.filter(b=>b.mode==='surface'&&b.room==='spine'&&all.every(i=>
  Math.abs(b.bounds[0][i]-shape.west[i])<.00002&&Math.abs(b.bounds[1][i]-shape.east[i])<.00002))
 assert.equal(matches.length,1,'Installed cart batch')
 const cart=matches[0]
 assert.equal(cart.fade,0,'Installed cart disappears with distance')

 function points(b:Batch){
  const src=slice(join(path,'vertices.bin'),b.start*STRIDE,b.vertices*STRIDE)
  return Array.from({length:b.vertices},(_,k)=>all.map(j=>src.readFloatLE(k*STRIDE+j*4)) as Vec)
 }
 // Each caster contact patch spans a straight segment across the tire.
 const groups:Vec[][]=[[],[],[],[]]
 for(const p of points(cart)){
  if(p[1]>.000002)continue
  groups[+(p[0]>boxes[0].x)+2*+(p[2]>boxes[0].z)].push(p)
 }
 const samples=groups.flatMap(group=>{
  assert.ok(group.length>=2,'Tire has no tread at floor level')
  const a=group[0],b=group.reduce((best,p)=>len(sub(a,p))>len(sub(a,best))?p:best)
  assert.ok(len(sub(b,a))>.010,'Insufficient tread width')
  return Array.from({length:9},(_,i)=>({p:offset(a,sub(b,a),i/8),floor:-Infinity}))
 })
 for(const b of set.batches){
  if(b===cart||b.mode!=='surface'||b.bounds[0][1]>.01||
    all.some(i=>b.bounds[0][i]>cart.bounds[1][i]||b.bounds[1][i]<cart.bounds[0][i]-.002))continue
  const pts=points(b),ids=slice(join(path,'indices.bin'),b.first*4,b.count*4)
  const at=(i:number)=>pts[ids.readUInt32LE(i*4)-b.start]
  heights(at,b.count,samples,.01)
 }
 const error=Math.max(...samples.map(q=>Math.abs(q.floor-q.p[1])))
 assert.ok(error<=.000002,'Wheel / floor error '+error*1000+' mm')
 const walk=new Walking(set.solids)
 let room=1
 for(let frame=0;frame<120;frame++){
  const t=frame/119,x=.09+.382*t,z=10.99-2.424*t
  assert.ok(walk.clear(x,z),'Integrated walk obstructed at '+frame)
  let lo=RADIUS,hi=1
  for(let i=0;i<18;i++){
   const r=(lo+hi)/2
   if(walk.clear(x,z,r))lo=r
   else hi=r
  }
  room=Math.min(room,lo-RADIUS)
 }
 console.log(set.manifest,cart.count/3,'installed triangles,',samples.length,'floor contacts,',
  set.solids.length,'colliders,',(room*1000).toFixed(1),'mm beyond capsule')
}
