/** Run with "node tools/level/fenestration/check.ts".
 * Builds only the door and window assemblies, including wall pockets.
 * Pass --deep for dense weather-seal scans and four additional angles.
 * It uses the actual packed mesh, independently of browser frustum
 * culling, lighting quality or camera frame rate. */
import {strict as assert} from 'node:assert'
import {STRIDE,WINDOW} from '../../../shared/level.ts'
import {surfaceID} from '../../../shared/surface-id.ts'
import {gates,gateNames,locations,walls,type Vec,type GateID,type Room,type Wall} from '../../../shared/site.ts'
import {slidingGate,core} from '../access.ts'
import {deck} from '../envelope.ts'
import {Model} from '../geometry.ts'
import {add,sub,cross,dot,len} from '../frame.ts'
import * as M from '../material.ts'
import {facade} from './windows.ts'
import {lite} from './curtain.ts'
import {coach,fleet,glass} from './coach.ts'

const eps=.000008
const lining=Object.fromEntries(locations.map(r=>[r,M.paint])) as Record<Room,M.Paint>
type Triangle={v:Vec[],normal:Vec,min:Vec,max:Vec,side:number,label:string,image:number}
function visit(b:Model,fn:(t:Triangle)=>void){
 for(const [key,s] of b.sections){
  const actor=s.actor===undefined?null:b.actors[s.actor].spec
  const side=actor?.type==='gate'?actor.side:0
  const read=(axis:number,index:number)=>s.data.getFloat32(index*STRIDE+4*axis,true)
  const n=(axis:number,index:number)=>s.data.getInt8(index*STRIDE+12+axis)/127
  const p:Vec[]=[],N:Vec[]=[]
  for(let i=0;i<s.vertices;i++){
   p.push([read(0,i),read(1,i),read(2,i)])
   N.push([n(0,i),n(1,i),n(2,i)])
   assert.ok(p[i].every(Number.isFinite)&&len(N[i])>.96,'Bad vertex in '+key)
  }
  for(let i=0;i<s.count;i+=3){
   const a=s.ids[i],c=s.ids[i+1],d=s.ids[i+2],v=[p[a],p[c],p[d]]
   const normal=cross(sub(v[1],v[0]),sub(v[2],v[0]))
   const label=key+' #'+i/3
   assert.ok(len(normal)>1e-13,'Zero area on '+label)
   assert.ok(dot(normal,add(N[a],add(N[c],N[d])))>=-1e-11,'Reversed face on '+label)
   const ext=(f:(...x:number[])=>number):Vec=>[0,1,2].map(k=>f(v[0][k],v[1][k],v[2][k])) as Vec
   const image=surfaceID(s.data.getUint8(a*STRIDE+15),s.data.getUint8(a*STRIDE+30))
   fn({v,normal,min:ext(Math.min),max:ext(Math.max),side,label,image})
  }
 }
}

// Swept separating axes. The interval on each axis is linear in the
// actuator opening fraction. Contact within 8 µm is allowed at a roller,
// gasket or threshold. Test the entire stroke, including between frames.
function interference(a:Triangle,b:Triangle,dx:number){
 const axes=[a.normal,b.normal]
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)
  axes.push(cross(sub(a.v[(i+1)%3],a.v[i]),sub(b.v[(j+1)%3],b.v[j])))
 let start=0,end=1
 for(const axis of axes){
  const scale=len(axis)
  if(scale<1e-11)continue
  const k=eps*scale,speed=dx*axis[0]
  const u=a.v.map(v=>dot(v,axis)),v=b.v.map(v=>dot(v,axis))
  const near=Math.min(...v)-Math.max(...u)+k,far=Math.max(...v)-Math.min(...u)-k
  if(Math.abs(speed)<1e-12){
   if(near>=0||far<=0)return
  }else{
   start=Math.max(start,(speed<0?far:near)/speed)
   end=Math.min(end,(speed<0?near:far)/speed)
   if(start>end)return
  }
 }
 return start
}
function passage(id:GateID){
 const g=gates[id],w=g.width,stroke=w*.508,b=new Model()
 const h=Math.max(deck[g.low],deck[g.high])
 slidingGate(b,id,h,deck,lining)
 const seam=walls.find(q=>q.gate===id)!
 for(const wall of walls){
  if(wall.gate||wall.axis!==seam.axis||wall.fixed!==seam.fixed)continue
  const dir=Math.abs(wall.start-seam.end)<eps?1:Math.abs(wall.end-seam.start)<eps?-1:0
  if(!dir)continue
  const x=dir*(wall.axis==='x'?-1:1)*(w+wall.end-wall.start)/2
  b.part('core',()=>b.at([x,0,0],0,()=>core(b,wall,h)))
 }
 assert.equal(b.solids.length,2,'Missing adjacent partition at '+id)
 assert.equal(b.actors.filter(a=>a.spec.type==='reader').length,2,'Reader count at '+id)
 const moving:Triangle[]=[],fixed:Triangle[][]=[]
 // An x-axis slide can only encounter geometry in the same y/z strip.
 const slots=(t:Triangle,fn:(i:number)=>void)=>{
  const signLow=Math.floor(t.min[2]*40),signHigh=Math.floor(t.max[2]*40)
  for(let i=Math.floor(t.min[1]*32);i<=Math.floor(t.max[1]*32);i++)
   for(let j=signLow;j<=signHigh;j++)fn((i+4)*64+j)
 }
 visit(b,t=>{
  if(t.side)moving.push(t)
  else if(t.min[2]<=.067&&t.max[2]>=-.067)slots(t,i=>(fixed[i]??=[]).push(t))
 })
 for(const dir of [-1,1]){
  const edge=Math.min(...moving.filter(t=>t.side===dir).map(t=>dir>0?t.min[0]:-t.max[0]))
  assert.ok(Math.abs(edge)<eps,'Unsealed meeting stiles at '+id)
  assert.ok(edge+stroke>w*.5,'Incomplete opening at '+id)
 }
 for(const a of moving){
  const dx=stroke*a.side,l=a.min[0]+Math.min(0,dx),r=a.max[0]+Math.max(0,dx)
  slots(a,i=>{
   for(const b of fixed[i]??[]){
    if(b.max[2]<=a.min[2]+eps||b.min[2]>=a.max[2]-eps||
       b.max[1]<=a.min[1]+eps||b.min[1]>=a.max[1]-eps||
       b.max[0]<=l+eps||b.min[0]>=r-eps)continue
    const hit=interference(a,b,dx)
    if(hit!==undefined)throw Error(id+' opening '+hit+' '+a.label+' crosses '+b.label)
   }
  })
 }
 return moving.length
}

// A pinhole can be smaller than a render pixel. Project through the
// facade along parallel rays and merge all x intervals on each scanline.
// Only the envelope itself may stop a ray, never a blind or parked van.
function coverage(faces:Triangle[],w:number,h:number,sx:number,sy:number,pitch:number){
 const pad=.001+.116*Math.abs(sy),half=w/2-.020-.116*Math.abs(sx)
 const rows=Array.from({length:Math.floor((h-2*pad)/pitch)},()=>[] as [number,number][])
 const project=(a:number[],b:number[],y:number)=>a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])
 for(const f of faces){
  const [a,b,c]=f.v.map(([x,y,z])=>[x-sx*z,y-sy*z]).sort((a,b)=>a[1]-b[1])
  if(c[1]-a[1]<1e-8||Math.abs((c[0]-a[0])*(b[1]-a[1])-(c[1]-a[1])*(b[0]-a[0]))<1e-11)continue
  const first=Math.max(0,Math.ceil((a[1]-pad)/pitch)),end=Math.min(rows.length,Math.ceil((c[1]-pad)/pitch))
  for(let i=first;i<end;i++){
   const y=pad+i*pitch,u=project(a,c,y),v=y<b[1]?project(a,b,y):project(b,c,y)
   rows[i].push([Math.min(u,v),Math.max(u,v)])
  }
 }
 for(const [i,line] of rows.entries()){
  let right=-half
  for(const [a,d] of line.sort((a,b)=>a[0]-b[0])){
   if(right>=half-eps)break
   if(a-right>eps)throw Error('Open seam at x '+right+' y '+(pad+i*pitch)+' gap '+(a-right)+' slope '+[sx,sy])
   right=Math.max(d,right)
  }
  assert.ok(right>=half-eps,'Unsealed edge at '+[right,pad+i*pitch,sx,sy])
 }
}
// Test UV handedness on all four installed elevations. Cycles reads
// packed UVs while the browser calculates the same orientation in metres.
function weatherDirection(w:Wall){
 const b=new Model(),mid=(w.start+w.end)/2
 const p:Vec=w.axis==='x'?[w.fixed,0,mid]:[mid,0,w.fixed]
 const yaw=(w.axis==='x'?Math.PI/2:0)+(w.high?0:Math.PI)
 b.at(p,yaw,()=>lite(b,.95,1.71,1.865,2.88))
 let samples=0
 for(const s of b.sections.values()){
  const d=s.data
  for(let i=0;i<s.vertices;i++){
   const j=i*STRIDE
   if(surfaceID(d.getUint8(j+15),d.getUint8(j+30))!==WINDOW)continue
   const u=d.getUint16(j+16,true)/65535,v=d.getUint16(j+18,true)/65535
   const x=d.getFloat32(j,true),y=d.getFloat32(j+4,true),z=d.getFloat32(j+8,true)
   const dx=(x+z)/1.3812+.077-u,dy=-y/(1.3812*9/16)+.691-v
   assert.ok(Math.abs(dx-Math.round(dx))<.000012&&Math.abs(dy-Math.round(dy))<.000012,
    'Rain texture discontinuity on '+(w.low??w.high))
   samples++
  }
 }
 assert.ok(samples>=32,'Missing weather tiles')
}
// The earlier van's flat windshield let the middle of the cowl show
// through it. Check the actual packed outer skin beneath the windshield
// and both door lights, including the frit band along each perimeter.
function cabClearance(){
 const b=new Model(),metal:Triangle[]=[],lites:Triangle[]=[]
 coach(b)
 visit(b,t=>{
  if(t.image===fleet.sheet)metal.push(t)
  if(t.image===glass.sheet)lites.push(t)
 })
 assert.ok(lites.length>320,'Missing cab glazing')
 let least=Infinity
 for(const panel of lites){
  const axis=Math.abs(panel.v[0][0])<.885?1:0
  const u=1-axis,s=axis?1:Math.sign(panel.v[0][0])
  const candidates=metal.filter(t=>t.normal[axis]*s>0&&t.min[u]<=panel.max[u]&&
   t.max[u]>=panel.min[u]&&t.min[2]<=panel.max[2]&&t.max[2]>=panel.min[2])
  const center=panel.v.reduce(add).map(v=>v/3)
  for(const p of [...panel.v,center]){
   let gap=Infinity
   for(const t of candidates){
    const [a,c,d]=t.v
    const U=c[u]-a[u],V=c[2]-a[2],X=d[u]-a[u],Y=d[2]-a[2]
    const w=p[u]-a[u],h=p[2]-a[2],det=U*Y-V*X
    const i=(w*Y-h*X)/det,j=(h*U-w*V)/det
    if(i<0||j<0||i+j>1)continue
    const seat=a[axis]+i*(c[axis]-a[axis])+j*(d[axis]-a[axis])
    gap=Math.min(gap,s*(p[axis]-seat))
   }
   assert.ok(gap>.0005&&gap<.024,'Cab glass clearance '+gap+' at '+p)
   least=Math.min(least,gap)
  }
 }
 console.log(lites.length+' cab glazing triangles, '+(least*1000).toFixed(2)+' mm minimum sampled skin clearance')
}
const deep=process.argv.includes('--deep')
if(deep)cabClearance()
const motion=gateNames.reduce((total,id)=>total+passage(id),0)
console.log(gateNames.length+' clear two-leaf strokes, '+motion+' moving triangles')
for(const r of ['lobby','ops','staff','plant'] as const){
 const wall=walls.find(w=>w.axis===(r==='plant'||r==='staff'?'x':'z')&&
  !(w.low&&w.high)&&(w.high??w.low)===r)!
 const b=new Model()
 b.room=r
 facade(b,r,wall.end-wall.start,deck[r],M.paint)
 assert.equal(b.solids.length,1,'Extra obstructions on '+r)
 let count=0,dry=0,wet=0
 const faces:Triangle[]=[]
 visit(b,t=>{
  count++
  if(!t.label.startsWith('curtain/'))return
  if(t.min[2]<=.11266&&t.max[2]>=-.122)faces.push(t)
  if(t.image===WINDOW){
   assert.ok(Math.abs(t.max[2]+.0254)<eps&&Math.abs(t.min[2]+.0254)<eps&&t.normal[2]<0,'Misdirected rain')
   wet-=t.normal[2]*.5
  }else if(t.image===M.clear.sheet)dry+=t.normal[2]*.5
 })
 assert.ok(wet>1&&Math.abs(wet-dry)<wet*eps,'Unmatched wet and dry area in '+r)
 const width=wall.end-wall.start,height=deck[r]
 weatherDirection(wall)
 coverage(faces,width,height,0,0,deep?.00063:.0149)
 if(deep)for(const [x,y] of [[1.8,.18],[-2.4,-.15],[.16,-1.8],[.103,1.141]])
  coverage(faces,width,height,x,y,.00261)
 console.log(r+' facade, '+count+' checked triangles, '+wet.toFixed(2)+' m² paired glazing')
}
