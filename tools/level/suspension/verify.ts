/** Node-only fit checks for overhead interfaces. Run from the project root
 * with node tools/level/suspension/verify.ts. No scene exports or GPU work. */
import {strict as assert} from 'node:assert'
import {STRIDE} from '../../../shared/level.ts'
import {surfaceID,isSheet} from '../../../shared/surface-id.ts'
import {finish} from '../../../shared/finish.ts'
import type {Room,Vec} from '../../../shared/site.ts'
import {Model} from '../geometry.ts'
import {hub} from '../hub.ts'
import {distribution} from '../services/distribution.ts'
import {trayBottom} from './support.ts'
import {add,cross,dot,len,offset,sub} from '../frame.ts'
import * as M from '../material.ts'
import {tray,camera,lampFeed,pipe,vent,exhaust,transverse} from '../overhead.ts'
import {signs} from './metal.ts'

type Face={p:Vec[],lo:Vec,hi:Vec}
type Path={p:Vec[],r:number}
const xyz=[0,1,2] as const
const inf=(k=1):Vec=>[k*Infinity,k*Infinity,k*Infinity]
const bounds=(p:Vec[])=>{
 const lo=inf(),hi=inf(-1)
 for(const v of p)for(const j of xyz){
  lo[j]=Math.min(lo[j],v[j])
  hi[j]=Math.max(hi[j],v[j])
 }
 return {lo,hi}
}
type Extent=ReturnType<typeof bounds>
const overlaps=(a:Extent,b:Extent)=>xyz.every(k=>a.lo[k]<=b.hi[k]&&a.hi[k]>=b.lo[k])

// Proper non-coplanar crossings only. A screw head can touch its seat.
function through(a:Vec,b:Vec,[c,d,e]:Vec[]){
 const u=sub(d,c),v=sub(e,c),line=sub(b,a),p=cross(line,v),det=dot(u,p)
 if(Math.abs(det)<1e-13)return false
 const w=sub(a,c),r=dot(w,p)/det
 if(r<=1e-6||r>=1-1e-6)return false
 const q=cross(w,u),s=dot(line,q)/det
 if(s<=1e-6||r+s>=1-1e-6)return false
 const t=dot(v,q)/det
 return t>1e-6&&t<1-1e-6
}

function apart(a:ReturnType<typeof mesh>,b:ReturnType<typeof mesh>){
 if(a.room!==b.room||!overlaps(a,b))return
 const other=b.faces.filter(t=>overlaps(a,t))
 for(const t of a.faces){
  if(!overlaps(t,b))continue
  for(const u of other){
   if(!overlaps(t,u))continue
   for(const j of xyz){
    const k=(j+1)%3
    if(through(t.p[j],t.p[k],u.p)||through(u.p[j],u.p[k],t.p))
     assert.fail(a.name+' crosses '+b.name+' near '+t.p[j].join(','))
   }
  }
 }
}

// Closest approach of two finite segments, including parallel routes.
function gap(a:Vec,b:Vec,c:Vec,d:Vec){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c)
 const aa=dot(u,u),ab=dot(u,v),bb=dot(v,v),aw=dot(u,w),bw=dot(v,w)
 const clamp=(x:number)=>Math.max(0,Math.min(1,x))
 const det=aa*bb-ab*ab
 const s=det<1e-18?0:clamp((ab*bw-bb*aw)/det)
 const t=clamp((ab*s+bw)/bb)
 return len(sub(offset(a,u,clamp((ab*t-aw)/aa)),offset(c,v,t)))
}

// Tiled film coordinates are binary16. Photographs use unsigned normalized
// coordinates. Test the packed vertices the renderer actually receives.
function uv(value:number,sheet:boolean){
 if(!sheet)return value/65535
 const e=value>>10&31,m=value&1023
 if(e===31)return NaN
 return (value&32768?-1:1)*(e===0?m*2**-24:(1+m/1024)*2**(e-15))
}

function mesh(room:Room,name:string,build:(b:Model)=>void,minY=-Infinity){
 const b=new Model(),paths:Path[]=[],faces:Face[]=[],layers=new Set<number>()
 b.room=room
 const cable=b.cable.bind(b)
 b.cable=(points,r,m,n,rounding,caps)=>{
  if(!rounding)paths.push({p:points.map(p=>b.frame.world(p)),r})
  cable(points,r,m,n,rounding,caps)
 }
 build(b)
 for(const s of b.sections.values()){
  if(s.east[1]<minY)continue
  const g=s.data
  assert.equal(s.distance,0,name+' distance cutoff')
  const pos:Vec[]=[],norm:Vec[]=[],tex:Vec[]=[]
  for(let i=0;i<s.vertices;i++){
   const k=i*STRIDE
   pos.push([g.getFloat32(k,true),g.getFloat32(k+4,true),g.getFloat32(k+8,true)])
   norm.push([g.getInt8(k+12),g.getInt8(k+13),g.getInt8(k+14)])
   const layer=surfaceID(g.getUint8(k+15),g.getUint8(k+30))
   tex.push([uv(g.getUint16(k+16,true),isSheet(layer)),uv(g.getUint16(k+18,true),isSheet(layer)),0])
   if(pos[i][1]>=minY)layers.add(layer)
  }
  for(let j=0;j<s.count;j+=3){
   const i=s.ids[j],k=s.ids[j+1],l=s.ids[j+2],p=[pos[i],pos[k],pos[l]]
   if(p.every(v=>v[1]<minY))continue
   const n=cross(sub(p[1],p[0]),sub(p[2],p[0]))
   assert(len(cross(sub(tex[k],tex[i]),sub(tex[l],tex[i])))>1e-12,name+' collapsed UV triangle')
   assert(len(n)>1e-10,name+' degenerate face')
   assert(dot(n,add(norm[i],add(norm[k],norm[l])))>=-1e-10,name+' reversed face')
   faces.push({p,...bounds(p)})
  }
 }
 for(const layer of layers)assert(layer&&finish(layer).image,name+' missing surface')
 return {room,name,paths,faces,layers,...bounds(faces.flatMap(t=>[t.lo,t.hi]))}
}

/** A circular centreline check alone misses the space below a faceted wire.
 * Intersect each packed wire profile with both lips of every supporting rung.
 * The seven-sided Plant drops also meet a separate, independently made run. */
function cableSeats(){
 type End={p:Vec[],paint:M.Paint}
 const start:End[]=[],end:End[]=[]
 let error=0,samples=0,hookSamples=0
 for(const room of ['spine','plant'] as const){
  const b=new Model(),cable=b.cable.bind(b),box=b.box.bind(b)
  const pads:Vec[]=[]
  b.room=room
  b.box=(p,d,...rest)=>{
   if(d[0]===.051&&d[1]===.006&&d[2]===.033)pads.push(p)
   box(p,d,...rest)
  }
  b.cable=(points,r,m,n=7,rounding,caps)=>{
   const paint=M.parseMat(m),s=b.patchData(paint).s,first=s.vertices
   cable(points,r,m,n,rounding,caps)
   const ring=(base:number)=>Array.from({length:n},(_,j):Vec=>{
    const i=(base+j)*STRIDE,g=s.data
    return [g.getFloat32(i,true),g.getFloat32(i+4,true),g.getFloat32(i+8,true)]
   })
   if(room==='plant'&&r===.0163){
    if(rounding)start.push({p:ring(first),paint})
    else end.push({p:ring(s.vertices-n-1),paint})
   }
   const hook=room==='spine'&&r===.003
   if(!hook&&(points.at(-1)![2]-points[0][2]<4||rounding||r<.0063))return
   const L=-2*points[0][2],rungs=Math.round(L/.3048)
   const rings=points.map((_,j)=>ring(first+j*(n+1)).map(p=>{
    const d=sub(p,b.frame.p)
    return {z:dot(d,b.frame.n),y:dot(d,b.frame.v)}
   }))
   const contact=(z:number,y:number)=>{
    const k=points.findIndex(p=>p[2]>z)
    assert(k>0,'Ladder run finishes before the end support')
    const lowest=Math.min(...rings[k-1].map(({y,z:a},j)=>{
     const p=rings[k][j]
     return y+(p.y-y)*(z-a)/(p.z-a)
    }))
    error=Math.max(error,Math.abs(lowest-y))
    if(hook)hookSamples++
    else samples++
   }
   if(hook){
    for(const [,y,z] of pads)if(z>points[0][2]&&z<points.at(-1)![2]){
     for(const d of [-.0165,0,.0165])contact(z+d,y+.003)
    }
   }else for(let i=0;i<rungs;i++)for(const dz of [-.016,-.014,.014,.016]){
    contact(L*((i+.5)/rungs-.5)+dz,trayBottom)
   }
  }
  if(room==='plant')distribution(b)
  else for(const s of signs){
   pads.length=0
   tray(b,[s*2.04,3.002,0],26.17,.61,0,s<0?0:1)
  }
 }
 assert.equal(hookSamples,27*2*3)
 assert(samples>10000&&error<.00005,'Cable jacket misses its support')
 assert.equal(end.length,44)
 assert.equal(start.length,end.length)
 for(const {p,paint} of end){
  const i=start.findIndex(a=>a.paint.sheet===paint.sheet&&a.paint.color===paint.color&&
   p.length===a.p.length&&p.every((v,j)=>len(sub(v,a.p[j]))<.00005))
  assert(i>=0,'Unmatched cable at the start of a Plant bend')
  start.splice(i,1)
 }
 return {samples,hookSamples,maxErrorMm:+(1000*error).toFixed(4),turns:end.length}
}

// The cases use dimensions from hall.ts and services/distribution.ts. They
// exercise the crossover, low branch, camera receiver, duct and water mains.
export function verifySuspension(){
 const parts:ReturnType<typeof mesh>[]=[]
 const north=(name:string,build:(b:Model)=>void)=>parts.push(mesh('spine',name,build))
 const east=(name:string,build:(b:Model)=>void)=>parts.push(mesh('plant',name,build))
 const side=Math.PI/2
 for(const s of signs){
  north('ladder'+s,b=>tray(b,[s*2.04,3.002,0],26.17,.61,0,s<0?0:1))
  north('duct'+s,b=>vent(b,[s*1.445,3.989,0],26.19,.86,.518))
  north('conduit'+s,b=>pipe(b,[s*1.521,3.25,0],.063,26.18,M.aluminum))
  north('feed'+s,b=>lampFeed(b,s,7.5,3.14))
  north('camera'+s,b=>camera(b,[-1.33*s,2.861,7.6*s],'hall-'+s,s>0?.12:Math.PI+.15))
  north('bypass'+s,b=>pipe(b,[0,3.445,6.6+.393*s],.045,5.97,M.aluminum,side,false))
 }
 // Only the top of the two operator cabinets reaches the overhead.
 let entries=0
 parts.push(mesh('spine','hub leads',b=>{
  const tube=b.tube.bind(b)
  b.tube=(points,r,...other)=>{
   if(r===.023&&points[0][1]===2.281){
    const [x,y]=b.frame.world(points.at(-1)!)
    assert(Math.abs(Math.abs(x)-2.256)+r<.043&&Math.abs(y-3.05)<1e-6,'Hub outside brushway')
    entries++
   }
   tube(points,r,...other)
  }
  hub(b)
 },2.94))
 assert.equal(entries,6,'Hub feed count')
 north('brace',b=>transverse(b,8))
 north('crossing',b=>tray(b,[0,3.615,6.6],5.91,.43,side,2))
 north('sprinkler',b=>pipe(b,[.518,3.878,0],.048,26.18,M.redPaint))
 // Entire outlet envelopes on the suspended ceiling. Both a tray drop and
 // an adjacent pipe drop formerly clipped the trim at these two stations.
 parts.push(mesh('ops','ceiling outlets',b=>{
  for(const x of [-9.9,-5.1])b.box([x,4.112,-16.2],[.54,.076,.52],M.patina)
 }))
 parts.push(mesh('ops','tray drops',b=>tray(b,[0,3.419,-16.391],22.58,.517,side,2)))
 parts.push(mesh('ops','pipe drops',b=>pipe(b,[0,3.586,-15.969],.051,22.58,M.zinc,side)))
 const west=3.107,pipeEnd=20.235-.136*3.72,ductEnd=20.132-.446/2
 east('water',b=>pipe(b,[(west+pipeEnd)/2,3.347,10.35],.136,pipeEnd-west,M.zinc,side))
 east('return',b=>vent(b,[(west+ductEnd)/2,4.265,10.823],ductEnd-west,.789,.446,side))
 east('cooler',b=>exhaust(b,[6.362,1.176,4.77],.397,'P1'))
 let clearance=Infinity,auxiliary=0
 for(const [i,part] of parts.entries()){
  for(const prior of parts.slice(0,i))apart(part,prior)
  const jumpers=part.paths.filter(p=>p.r===.003)
  auxiliary+=jumpers.length
  for(const [j,a] of jumpers.entries())for(const b of jumpers.slice(0,j))
   for(let k=1;k<a.p.length;k++)for(let l=1;l<b.p.length;l++){
    const d=gap(a.p[k-1],a.p[k],b.p[l-1],b.p[l])-a.r-b.r
    clearance=Math.min(d,clearance)
   }
 }
 assert(auxiliary>=27&&clearance>0,'Auxiliary harness layout')
 return {assemblies:parts.length,entries,triangles:parts.reduce((s,t)=>s+t.faces.length,0),
  surfaces:new Set(parts.flatMap(t=>[...t.layers])).size,auxiliary,clearanceMm:+(1000*clearance).toFixed(3),seats:cableSeats()}
}
if(import.meta.main)console.log(verifySuspension())
