import assert from 'node:assert/strict'
import {test} from 'node:test'
import {isPrint,isSheet,encodedBus,sheetID,sheetIndex,surfaceID,SURFACE_CAPACITY} from '../shared/surface-id.ts'
import {STRIDE, circuits} from '../shared/level.ts'
import {finish} from '../shared/finish.ts'
import {sheets,scans} from '../shared/library.ts'
import {finishSlot} from '../src/scene/finish-slot.ts'
import {plates,PRINT} from '../shared/plates.ts'
import {Model, type Segment} from '../tools/level/geometry.ts'
import {O,len,cross,sub} from '../tools/level/frame.ts'
import {press,round,circle} from '../tools/level/formed.ts'
import {planarFaces,projectLight} from '../tools/level/patch-light.ts'
import * as M from '../tools/level/material.ts'
import type {Vec} from '../shared/site.ts'

test('surface ids and electrical circuits are independent in the 32-byte mesh',()=>{
 assert.equal(STRIDE,32)
 for(let id=1;id<SURFACE_CAPACITY;id++)for(let i=0;i<32;i++){
  const high=encodedBus(id,i)
  assert.equal(surfaceID(id&255,high),id)
  assert.equal(high&31,i)
 }
 for(const [j,n] of sheets.entries()){
  const id=sheetID(j)
  assert.equal(M.area(n).sheet,id)
  assert.ok(isSheet(id)&&!isPrint(id))
  assert.equal(sheetIndex(id),j)
  assert.notEqual(finish(id).image,n)
 }
 for(const [j,n] of plates.entries()){
  const id=PRINT+j
  assert.equal(M.photograph(n).sheet,id)
  assert.ok(!isSheet(id)&&isPrint(id))
  assert.ok(finish(id).strength>0)
 }
})
test('material addresses preserve the film roughness scale in float32',()=>{
 const ids=[...sheets.map((_,i)=>sheetID(i)),...plates.map((_,i)=>PRINT+i)]
 for(const id of ids){
  const variation=scans[finish(id).image][2]
  for(let slot=0;slot<256;slot++){
   const packed=Math.fround(finishSlot(id,slot))
   assert.equal(Math.floor(packed),slot)
   const unpacked=(packed-slot)*64
   const peak=(2.58*80*variation/255)*unpacked
   assert.ok(Math.abs(peak-1)<.0003)
  }
 }
})
test('mesh payload preserves old and extended ids on actual wired solids',()=>{
 const b=new Model()
 const ids=[1,111,114,118,128,255,256,402,1023,1024,1810,2047]
 ids.forEach((sheet,i)=>b.face([0,0,i],1,.6,{...M.patina,sheet,circuit:circuits[i]}))
 const {data}=Array.from(b.sections.values())[0]
 ids.forEach((sheet,i)=>{
  const at=i*4*STRIDE
  const high=data.getUint8(at+30)
  assert.equal(surfaceID(data.getUint8(at+15),high),sheet)
  assert.equal(high&31,i)
 })
})
function point(s:Segment,k:number):Vec{
 return [s.data.getFloat32(k*STRIDE,true),s.data.getFloat32(k*STRIDE+4,true),s.data.getFloat32(k*STRIDE+8,true)]
}
test('moulded bodies keep their UV meridian without pole degeneracies',()=>{
 const b=new Model(),n=30,h=14
 b.sphere(O,[.09,.056,.021],M.lacquer,n,h)
 const s=Array.from(b.sections.values())[0]
 assert.equal(s.count,6*n*(h-1))
 for(let j=0;j<s.count;j+=3){
  const a=point(s,s.ids[j]),v=point(s,s.ids[j+1]),w=point(s,s.ids[j+2])
  const axis=cross(sub(v,a),sub(w,a))
  assert.ok(len(axis)>1e-13)
  assert.ok(a[0]*axis[0]+a[1]*axis[1]+a[2]*axis[2]>0)
 }
})
test('a punched face has one continuous receiving plane, independent of its cut edges',()=>{
 const b=new Model()
 press(b,round(0,0,.61,.321,.012),[circle(.05,0,.04),round(-.123,0,.12,.018,.005)],.051,.002,M.satin,M.zinc)
 const s=Array.from(b.sections.values())[0]
 const planes=planarFaces(s)
 assert.equal(planes.length,1)
 assert.ok(planes[0].patch!.length>30)
 for(const swap of [false,true]){
  projectLight(s,planes[0],.125,.25,.5,.25,swap)
  for(const v of planes[0].patch!){
   const p=point(s,v)
   const x=p[0]/(.61-.0014)+.5,y=.5-p[1]/(.321-.0014)
   const u=s.data.getUint16(v*STRIDE+20,true)/65535,t=s.data.getUint16(v*STRIDE+22,true)/65535
   assert.ok(Math.abs(u-(.125+.5*(swap?y:x)))<.0001)
   assert.ok(Math.abs(t-(.25+.25*(swap?x:y)))<.0001)
  }
 }
})
