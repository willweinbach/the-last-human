/** CPU-only. node --test tools/coverage/coverage.test.ts */
import assert from 'node:assert/strict'
import test from 'node:test'
import {Model,type Segment} from '../level/geometry.ts'
import {press,round} from '../level/formed.ts'
import {reel} from '../level/vaults/rotors.ts'
import * as M from '../level/material.ts'
import {surfaceID,isSheet} from '../../shared/surface-id.ts'
import type {Vec} from '../../shared/site.ts'
import {inspect,metric,tally,values} from './metric.ts'
import {patternsFor} from './shape.ts'

function decoded(s:Segment){
 const uv=new Float32Array(2*s.vertices)
 const d=s.data as DataView&{getFloat16:(k:number,little:boolean)=>number}
 for(let k=0;k<s.vertices;k++){
  const p=k*32
  const id=surfaceID(d.getUint8(p+15),d.getUint8(p+30))
  for(let j=0;j<2;j++)uv[k*2+j]=isSheet(id)?d.getFloat16(p+16+j*2,true):d.getUint16(p+16+j*2,true)/65535
 }
 return uv
}
function sample(s:Segment,w=3840,h=2160,sheet?:number){
 const xyz=new Float32Array(s.buffer),normals=new Int8Array(s.buffer)
 const uv=decoded(s),point=metric(),summary=values(),shapes=new Uint8Array(s.count/3)
 patternsFor(s.ids,0,s.count,shapes)
 const byPattern=Array.from({length:7},()=>values())
 for(let k=0;k<s.count;k+=3){
  if(sheet!==undefined){
   const p=s.ids[k]*32
   if(surfaceID(s.data.getUint8(p+15),s.data.getUint8(p+30))!==sheet)continue
  }
  inspect(point,xyz,normals,uv,s.ids[k],s.ids[k+1],s.ids[k+2],w,h)
  tally(summary,point);tally(byPattern[shapes[k/3]],point)
 }
 return {summary,byPattern,shapes,uv}
}
function solid(d:Vec,r:number,m:M.Paint,mask=63){
 const g=new Model()
 g.at([1.25,1.409,-3.734],.417,()=>g.box([.133,.092,-.272],d,m,r,mask),.739,-.481)
 return [...g.sections.values()][0]
}

test('48-vertex UV net keeps positions, normals, finish, lightmap and winding of stitched solid',()=>{
 for(const [w,h,d,r] of [[.158,.368,.029,.004],[1.31,.934,.028,.008],[.0072,.018,.0082,.0011],[26,.12,.119,.003]]){
  const shape:Vec=[w,h,d]
  const one=solid(shape,r,M.abs)
  const ref=solid(shape,r,{...M.abs,local:true})
  assert.equal(one.vertices,48);assert.equal(ref.vertices,24)
  assert.equal(one.count,132);assert.equal(ref.count,132)
  // Assign unique chart coordinates after vertex construction, like pack.ts.
  for(const s of [one,ref]){
   for(let k=0;k<24;k++)s.data.setUint32(k*32+20,100009*k+1557,true)
   s.finishBevels()
  }
  for(let i=0;i<one.count;i++){
   const a=one.ids[i]*32,b=ref.ids[i]*32
   for(let k=0;k<32;k+=4)if(k!==16)
    assert.equal(one.data.getUint32(a+k,true),ref.data.getUint32(b+k,true),'triangle or non-UV attribute changed')
  }
  const {summary,byPattern,shapes}=sample(one)
  assert.deepEqual([...shapes],[...sample(ref).shapes])
  assert.equal(byPattern[2].all.n,12)
  assert.equal(byPattern[3].all.n,24)
  assert.equal(byPattern[4].all.n,8)
  assert.equal(summary.empty.n+summary.collapsed.n+summary.mirrored.n+summary.opposite.n,0)
  assert.equal(summary.anisotropic.n,0)
 }
})

test('adjacent 48-vertex solids share no indices or light samples, including at a buffer growth boundary',()=>{
 const g=new Model()
 for(let i=0;i<83;i++)g.box([.201*i,1.88,-.416],[.179,.011,.025],M.surface('#dddddb',.4,.1,'brushFilament'),.003)
 const s=[...g.sections.values()][0]
 assert.equal(s.vertices,83*48);assert.equal(s.count,83*132)
 for(let j=0;j<83;j++){
  for(let k=0;k<24;k++)s.data.setUint32((j*48+k)*32+20,j*24+k+1,true)
 }
 s.finishBevels()
 for(let i=0;i<s.count;i++){
  const at=s.ids[i],box=Math.floor(i/132)
  assert.equal(Math.floor(at/48),box)
  assert.equal(Math.floor((s.data.getUint32(at*32+20,true)-1)/24),box)
  const id=surfaceID(s.data.getUint8(at*32+15),s.data.getUint8(at*32+30))
  assert.ok(id>=1024,'extended layer lost at a box seam')
 }
 const {summary}=sample(s)
 assert.equal(summary.stretchedOrCollapsed.n+summary.opposite.n+summary.mirrored.n,0)
})

test('bevels form six continuous islands with matching normals and no open physical edge',()=>{
 const s=solid([.783,.093,.041],.004,M.abs)
 const key=(i:number)=>new Uint32Array(s.buffer,i*32,3).join(',')
 const packed=(i:number,field:number)=>s.data.getUint32(32*i+field,true)
 const edges=new Map<string,number[]>()
 const neighbors=Array.from({length:44},()=>[] as number[])
 let cuts=0
 for(let k=0;k<s.count;k+=3)for(let j=0;j<3;j++){
  const a=s.ids[k+j],b=s.ids[k+(j+1)%3]
  const label=[key(a),key(b)].sort().join('/')
  const edge=edges.get(label)
  if(!edge){edges.set(label,[b,a,k/3]);continue}
  const [x,y,t]=edge
  assert.equal(edge.length,3,'a third face met an already closed edge')
  edge.push(k/3)
  assert.equal(key(x),key(a));assert.equal(key(y),key(b))
  assert.equal(packed(x,12),packed(a,12));assert.equal(packed(y,12),packed(b,12))
  if(packed(x,16)!==packed(a,16)||packed(y,16)!==packed(b,16)){cuts++;continue}
  neighbors[k/3].push(t);neighbors[t].push(k/3)
 }
 assert.equal(edges.size,66)
 assert.ok([...edges.values()].every(edge=>edge.length===4))
 assert.equal(cuts,20)
 const visited=new Set<number>(),sizes=[]
 for(let i=0;i<neighbors.length;i++){
  if(visited.has(i))continue
  const queue=new Set([i])
  for(const j of queue){
   visited.add(j)
   for(const other of neighbors[j])queue.add(other)
  }
  sizes.push(queue.size)
 }
 assert.deepEqual(sizes,[2,2,6,6,14,14])
})

test('edge layout leaves panel UV crops, sharp boxes and omitted walls intact',()=>{
 const panel=M.portion(M.photograph('hubLaminate'),.21,.074,.58,.72)
 const s=solid([.243,.193,.038],.003,panel)
 assert.equal(s.vertices,24)
 const uv=decoded(s)
 assert.ok(Math.abs(uv[0]-.21)<.00001&&Math.abs(uv[1]-.794)<.00001)
 assert.ok(Math.abs(uv[4]-.79)<.00001&&Math.abs(uv[5]-.074)<.00001)
 const flat=solid([.19,.11,.32],0,M.abs)
 assert.equal(flat.vertices,24);assert.equal(flat.count,36)
 const cut=solid([.19,.11,.32],.001,M.abs,47)
 assert.equal(cut.vertices,20);assert.equal(cut.count,30)
})

test('packed UV metric distinguishes signed area, a collapsed band and a stretched channel',()=>{
 const g=new Model()
 for(const [i,r] of [[0,1],[1,-1],[2,0],[3,.01]])g.face([0,0,i],1,1,M.portion(M.abs,r<0?1:0,0,r,1))
 const s=[...g.sections.values()][0]
 const {summary}=sample(s,1024,1024)
 assert.equal(summary.all.n,8)
 assert.equal(summary.all.m2,4)
 assert.equal(summary.stretched.n,2)
 assert.equal(summary.collapsed.n,2)
 assert.equal(summary.mirrored.n,2)
 assert.equal(summary.opposite.n,0)
})

test('a cylindrical wall closes on the same positions and normals, independent of cap UVs',()=>{
 // The long profile adds two lighting rings on the middle span. Check
 // their seam as well as all four authored rows of the shorter part.
 for(const [z,rows] of [[-2.1,4],[-2.54,6]]){
  const b=new Model(),n=19
  b.lathe([1.36,.91,-2],[1.64,.966,z],[[0,.026],[.23,.033],[.88,.031],[1,.029]],M.zinc,n)
  const s=[...b.sections.values()][0],shapes=new Uint8Array(s.count/3),origins=new Set<number>()
  assert.deepEqual(s.lightingRuns,rows===4?[]:[[0,n+1,rows]])
  patternsFor(s.ids,0,s.count,shapes,(start,columns)=>{
   assert.equal(columns,n)
   for(const k of [start,start+n+1]){
    origins.add(k)
    for(let j=0;j<16;j++)assert.equal(s.data.getUint8(k*32+j),s.data.getUint8((k+n)*32+j))
   }
  })
  assert.deepEqual([...origins],Array.from({length:rows},(_,i)=>i*(n+1)))
  assert.equal(shapes.filter(x=>x===6).length,2*(rows-1)*n)
  assert.equal(shapes.filter(x=>x===5).length,2*n)
  assert.equal(sample(s).summary.stretchedOrCollapsed.n,0)
 }
})

test('woven bond conductors close on a whole texture period at the bridge and transformer radii',()=>{
 // The longer second leg crosses the lighting pitch and gains a sample.
 for(const [x,z,rows] of [[.37,.04,3],[.534,-.13,4]])for(const [radius,n] of [[.0062,6],[.022,8],[.026,10]]){
  const b=new Model()
  b.cable([[.05,.126,.45],[.241,.246,.282],[x,.188,z]],radius,M.tint(M.braid,'#cca98a'),n)
  const s=[...b.sections.values()][0],{uv,summary}=sample(s)
  assert.deepEqual(s.lightingRuns,rows===3?[]:[[0,n+1,rows]])
  assert.equal(s.vertices,rows*(n+1))
  assert.equal(summary.all.n,2*n*(rows-1))
  assert.equal(summary.stretchedOrCollapsed.n+summary.anisotropic.n,0)
  for(let i=0;i<s.vertices;i+=n+1){
   const du=uv[2*(i+n)]-uv[2*i],dv=uv[2*(i+n)+1]-uv[2*i+1]
   assert.equal(Math.round(du),du);assert.equal(Math.round(dv),dv)
   const actual=Math.hypot(du,dv*2160/3840)
   assert.ok(Math.abs(actual/(2*Math.PI*radius*M.braid.repeat)-1)<=.201)
  }
 }
})

test('microscopic chrome returns keep at least one UV step at coarse half precision phases',()=>{
 const g=new Model()
 for(let i=0;i<96;i++){
  g.box([i*.004,.881+(i%3)*.002,.108],[.000054,.000085,.0026],M.polished,.000025)
 }
 const tested=sample([...g.sections.values()][0])
 assert.equal(tested.summary.all.n,96*44)
 assert.equal(tested.summary.collapsed.n,0)
 assert.equal(tested.summary.mirrored.n,0)
})

test('narrow high-repeat seal jambs retain a full two-dimensional texture on every cut wall',()=>{
 const b=new Model()
 const seal=M.surface('#292b30',.614,.05,'hubSeal')
 for(let i=0;i<16;i++){
  const w=.214+.0147*i,h=1.242+.0141*i
  press(b,round(0,0,w,h,.018),[round(0,0,w-.028,h-.028,.001,8)],0,.022,M.aluminum,seal,.0017,.00035)
 }
 const s=[...b.sections.values()][0]
 const {summary}=sample(s,3840,2160,seal.sheet)
 assert.ok(summary.all.n>0)
 assert.equal(summary.collapsed.n,0)
})

test('turned lens and stamp top measure relief along the physical radius change',()=>{
 const b=new Model()
 for(let i=0;i<19;i++){
  const r=.004+i*.001
  b.lathe([0,0,i*.05],[0,0,i*.05+.0033],[[0,.863*r],[.39,.795*r],[.76,.596*r],[.967,.298*r],[1,.121*r]],M.pilot,32)
 }
 b.lathe([0,.021,0],[0,.095,0],[[0,.014],[.046,.0178],[.12,.0169],[.392,.0106],[.53,.0125],
  [.63,.0173],[.82,.021],[.914,.0189],[.979,.0122],[.995,.0075],[1,.0027]],M.wood,40)
 const {summary}=sample([...b.sections.values()][0])
 assert.equal(summary.collapsed.n+summary.anisotropic.n,0)
})

test('Archive recorder cutouts keep two-dimensional UVs across narrow punched flanges',()=>{
 const b=new Model()
 for(const sign of [-1,1]){
  const pack=sign<0?.262:.208
  b.at([-13.38,1.466,-7.65],Math.PI/2,()=>reel(b,[.989*sign,0,0],.326,pack,'atlas-reel-'+sign,.77/pack))
 }
 let checked=0
 for(const s of b.sections.values()){
  if(s.actor===undefined)continue
  const {summary}=sample(s,3840,2160,M.area('aluminum').sheet)
  checked+=summary.all.n
  assert.equal(summary.empty.n+summary.stretchedOrCollapsed.n+summary.opposite.n,0)
 }
 assert.ok(checked>0)
})
