import test from 'node:test'
import assert from 'node:assert/strict'
import {STRIDE} from '../shared/level.ts'
import {surfaceID} from '../shared/surface-id.ts'
import {Model,half} from '../tools/level/geometry.ts'
import {coasterMat} from '../tools/level/humans/traces.ts'
import {surface} from '../tools/level/material.ts'
import {cross,dot} from '../tools/level/frame.ts'
import type {Vec} from '../shared/site.ts'

test('cups rest 6 mm above the desk on a closed cork mat with a 3 mm lip and separate source cuts',()=>{
 for(const second of [false,true]){
  const b=new Model(),colors=new Set<number>()
  coasterMat(b,[0,0,0],second)
  const [mesh]=b.sections.values(),{vertices,data,ids,count}=mesh
  assert.equal(b.sections.size,1)
  const id=surface('#ffffff',.8,0,'trivetGranules').sheet
  const pts:Vec[]=[],index=new Map<string,number>(),weld:number[]=[]
  for(let k=0;k<vertices*STRIDE;k+=STRIDE){
   const v:Vec=[data.getFloat32(k,true),data.getFloat32(k+4,true),data.getFloat32(k+8,true)]
   assert.ok(v[1]>=0&&v[1]<.009001)
   assert.ok(Math.hypot(v[0],v[2])<.050001)
   assert.equal(surfaceID(data.getUint8(k+15),data.getUint8(k+30)),id)
   const u=data.getUint16(k+16,true),t=data.getUint16(k+18,true),left=second?.5:0
   assert.ok(half(left+.06)<u&&u<half(left+.44)&&t>half(.17)&&t<half(.83))
   const key=v.join()
   if(!index.has(key))index.set(key,index.size)
   pts.push(v);weld.push(index.get(key)!)
   colors.add(data.getUint32(k+24,true))
  }
  assert.equal(colors.size,3)
  assert.equal(pts[0][1],0)
  assert.ok(Math.abs(pts[1][1]-.006)<1e-7)
  // Weld the material boundary. Every directed edge must have exactly
  // one mate pointing the other way. A stain must never float above a face.
  const edges=new Set<number>()
  let volume=0
  for(let k=0;k<count;k+=3){
   volume+=dot(pts[ids[k]],cross(pts[ids[k+1]],pts[ids[k+2]]))/6
   for(let j=0;j<3;j++){
    const a=weld[ids[k+j]],b=weld[ids[k+(j+1)%3]]
    const edge=a*vertices+b
    assert.ok(a!==b&&!edges.has(edge))
    edges.add(edge)
   }
  }
  for(const e of edges)assert.ok(edges.has((e%vertices)*vertices+Math.floor(e/vertices)))
  assert.ok(volume>.000046&&volume<.000054)
 }
})
