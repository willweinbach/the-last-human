import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Model,type Segment} from '../tools/level/geometry.ts'
import {printer} from '../tools/level/services/affidavit.ts'
import {tapeRoll} from '../tools/level/services/vinyl.ts'
import * as M from '../tools/level/material.ts'
import {STRIDE} from '../shared/level.ts'
import {trayLight} from '../src/scene/receipt.ts'
import {O,sub,cross,unit,dot} from '../tools/level/frame.ts'
import type {Vec} from '../shared/site.ts'

const points=(s:Segment)=>Array.from({length:s.vertices},(_,i)=>
 [0,1,2].map(k=>s.data.getFloat32(i*STRIDE+k*4,true)) as Vec)
const close=(x:number,y:number)=>assert(Math.abs(x-y)<.000001, x+' vs '+y)
test('the complete 155 mm signing stroke fits between the rubber tires, runners, cutter opening and guides',()=>{
 const b=new Model()
 // Cancel the rotation of the machine. The output axis now points down +Z.
 b.at(O,Math.PI,()=>printer(b))
 const parts=[...b.sections.values()]
 const paper=parts.find(s=>s.actor===0)!
 assert.equal(b.actors.length,1)
 const [x,y,z]=b.actors[0].p
 const [lo,hi]=[paper.west,[paper.east[0],paper.east[1],paper.east[2]+.155]]
 close(hi[0]-lo[0],.102)
 close(hi[2]-lo[2],.309)
 close(lo[1]-y,-.00037)
 close(hi[1]-y,.0004)
 let floor=0,ceiling=1
 // For each triangle, test its whole bounding box against the swept
 // volume. No choice of frame rate can miss a short-lived collision.
 for(const s of parts.filter(s=>s.actor===undefined)){
  const p=points(s)
  for(let i=0;i<s.count;i+=3){
   const a=p[s.ids[i]],c=p[s.ids[i+1]],d=p[s.ids[i+2]]
   if([0,2].some(j=>Math.max(a[j],c[j],d[j])<lo[j]||Math.min(a[j],c[j],d[j])>hi[j]))continue
   const bottom=Math.min(a[1],c[1],d[1]),top=Math.max(a[1],c[1],d[1])
   assert(top<lo[1]||bottom>hi[1],JSON.stringify({a,c,d}))
   if(top<lo[1])floor=Math.max(floor,top)
   else ceiling=Math.min(ceiling,bottom)
  }
 }
 assert(lo[1]-floor<.00002)
 assert(ceiling-hi[1]<.0001)
 // The moving paper gets light from the real stationary aluminum guides.
 const tray=parts.find(s=>s.actor===undefined&&s.mode==='surface')!
 const batch={room:tray.room,mode:tray.mode,bounds:[tray.west,tray.east],start:0,vertices:tray.vertices}
 const level={actors:b.actors,batches:[batch]} as Parameters<typeof trayLight>[0]['level']
 const probe=trayLight({level,vertices:new Uint8Array(tray.buffer),corners:new Uint8Array(4*tray.vertices).fill(177)})
 assert(probe)
 close(x,.487)
 close(probe.roller,z+.095)
 close(probe.face[0],177/255)
 close(probe.edge[0],177/255)
})
test('black and yellow tape have a 38 mm bore and a continuous 19 mm peel with two distinct faces',()=>{
 for(const marked of [false,true]){
  const b=new Model()
  tapeRoll(b,O,0,M.surface('#303030',.47,.01,'vinyl'),marked)
  assert.equal(b.sections.size,1)
  const s=[...b.sections.values()][0],p=points(s)
  close(Math.min(...p.map(a=>Math.hypot(a[0],a[2]))),.019)
  close(s.west[1],0)
  const g=marked?.00018:.000178
  for(const y of [0,.019])for(const z of [.038,.038-g]){
   assert(p.filter(a=>Math.hypot(a[0],a[1]-y,a[2]-z)<1e-7).length>=3)
  }
  const radius=marked?.117:.053
  const tip=p.filter(a=>Math.hypot(a[0],a[2])>.04)
  assert(tip.length>15)
  for(const a of tip){
   const r=Math.hypot(a[0],a[2]-.038+radius)
   assert(Math.min(Math.abs(r-radius),Math.abs(r-radius+g))<.000001)
  }
  const n=p.map((_,i)=>[0,1,2].map(j=>s.data.getInt8(i*STRIDE+12+j)/127) as Vec)
  for(let j=0;j<s.count;j+=3){
   const [u,v,w]=s.ids.subarray(j,j+3)
   const norm=unit(cross(sub(p[v],p[u]),sub(p[w],p[u])))
   for(const i of [u,v,w])assert(dot(norm,n[i])>.98)
  }
 }
})
