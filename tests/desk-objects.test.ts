import assert from 'node:assert/strict'
import test from 'node:test'
import {STRIDE,sheets} from '../shared/level.ts'
import {sheetIndex,surfaceID} from '../shared/surface-id.ts'
import {Model} from '../tools/level/geometry.ts'
import {O} from '../tools/level/frame.ts'
import {mug,pen,logbook,loosePacket} from '../tools/level/services/personal.ts'
import {clipBoard} from '../tools/level/services/tooling.ts'

const eps=1e-7
function model(build:(b:Model)=>void){
 const b=new Model()
 build(b)
 assert.equal(b.sections.size,1)
 const [s]=b.sections.values(),d=s.data
 const points=Array.from({length:s.vertices},(_,i)=>{
  const k=i*STRIDE
  const id=surfaceID(d.getUint8(k+15),d.getUint8(k+30))
  const x=d.getFloat32(k,true),y=d.getFloat32(k+4,true),z=d.getFloat32(k+8,true)
  const key=[x,y,z].map(v=>Math.round(v/eps)).join('/')
  const normal=[12,13,14].map(j=>d.getInt8(k+j)).join('/')
  return {x,y,z,key,normal,name:sheets[sheetIndex(id)]}
 })
 return {points,ids:s.ids.subarray(0,s.count)}
}

test('both mugs carry three flush bands and a closed coffee surface at their respective fill levels',()=>{
 for(const [yaw,fill] of [[-.42,.082],[.47,.069]]){
  const {points,ids}=model(b=>mug(b,O,yaw,fill))
  assert(points.every(p=>p.y>=-eps))
  assert(points.filter(p=>p.y<eps).length>=60)
  // No clay from either handle can intrude through the inside wall.
  const well=points.filter(p=>p.name==='mug'&&p.y>fill&&p.y<.109)
  assert(well.every(p=>Math.hypot(p.x,p.z)>=.0392-eps))
  const wall=new Set(points.filter(p=>p.name==='mug').map(p=>p.key+'/'+p.normal))
  const bands=points.filter(p=>p.name==='swirls'||p.name==='enamel')
  assert(bands.every(p=>wall.has(p.key+'/'+p.normal)))
  assert.deepEqual([...new Set(bands.map(p=>Math.round(p.y*1000)))],[91,92,94,95,97,98])
  const joins=new Map<string,number>()
  for(let i=0;i<ids.length;i+=3)for(let j=0;j<3;j++){
   const a=points[ids[i+j]],b=points[ids[i+(j+1)%3]]
   if([a,b].every(p=>p.name==='coffee'&&Math.abs(p.y-fill)<eps&&Math.hypot(p.x,p.z)>.037)){
    const key=[a.key,b.key].sort().join(',')
    joins.set(key,(joins.get(key)??0)+1)
   }
  }
  assert(joins.size>=60)
  assert([...joins.values()].every(n=>n===2))
 }
})

test('the pen balances on its grip and rear collar at the page crests, on the service docket and on the waiting table',()=>{
 for(const {surface,build,book} of [
  {surface:.027,build:(b:Model)=>logbook(b,O,0),book:true},
  {surface:.00965,build:(b:Model)=>clipBoard(b,O,0,false)},
  {surface:.4764,build:(b:Model)=>pen(b,[0,.4764,0],.876)}
 ]){
  const {points}=model(build)
  for(const [name,side]of [['abs',1],['swirls',-1]] as const){
   const bearing=points.filter(p=>p.name===name).sort((a,b)=>a.y-b.y)[0]
   assert(bearing&&Math.abs(bearing.y-surface)<eps)
   if(book)assert(Math.abs(bearing.x-side*.044)<eps)
  }
 }
})

test('wrapper crimps meet edge to edge across the serrations and seat on four folds',()=>{
 for(const [x,z,angle]of [[-.126,-.049,-.403],[-.364,.161,-.174]]){
  const {points,ids}=model(b=>loosePacket(b,[x,0,z],angle))
  assert(points.every(p=>p.y>=-eps))
  assert.equal(new Set(points.filter(p=>p.y<eps).map(p=>p.key)).size,4)
  const edges=new Set<string>()
  for(let i=0;i<ids.length;i+=3)for(let j=0;j<3;j++){
   const a=points[ids[i+j]].key,b=points[ids[i+(j+1)%3]].key
   assert.notEqual(a,b)
   assert(!edges.has(a+','+b))
   edges.add(a+','+b)
  }
  for(const key of edges){
   const [a,b]=key.split(',')
   assert(edges.has(b+','+a))
  }
 }
})
