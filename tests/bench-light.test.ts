import test from 'node:test'
import assert from 'node:assert/strict'
import {probes,benches,span,columns} from '../shared/probe.ts'
import {locations} from '../shared/site.ts'
import {STRIDE} from '../shared/level.ts'
import {Model} from '../tools/level/geometry.ts'
import {contactPitch} from '../tools/level/contact.ts'
import {patina} from '../tools/level/material.ts'
import {form} from '../tools/level/vaults/fabrication.ts'
import {planarFaces,projectLight} from '../tools/level/patch-light.ts'
import {recording} from '../tools/level/humans/records.ts'
import {len} from '../tools/level/frame.ts'

test('punched and rounded plates share light UVs to the last millimetre of each side',()=>{
 const b=new Model()
 form(b,[0,0,0],.22,.08,[[.023,0],[.024,.01]],patina,true,7)
 const section=Array.from(b.sections.values())[0]
 assert.equal(section.charts.length,2)
 assert.equal(planarFaces(section).length,0)
 for(const c of section.charts){
  const rad=c.p[2]>.005?.024:.023
  assert(Math.abs(len(c.u)-(.22+2*rad))<1e-6)
  assert(Math.abs(len(c.t)-(.08+2*rad))<1e-6)
  assert(c.patch&&c.patch.length===40)
  projectLight(section,c,.125,.25,.5,.25,false)
  const all=Array.from(c.patch,j=>section.data.getUint16(j*STRIDE+20,true)/65535)
  assert(Math.abs(Math.min(...all)-.125)<.00002)
  assert(Math.abs(Math.max(...all)-.625)<.00002)
  assert(all.every(x=>x>=.1249&&x<=.6251))
 }
})

test('contact samples stay concentrated on the cork and socket panels',()=>{
 assert.equal(contactPitch('officeCork',1,1.12,0),216)
 for(const id of ['wallGuard','serviceKick'] as const){
  assert.equal(contactPitch(id,6.5,.56,0),204)
  assert.equal(contactPitch(id,1,.56,0),0)
  assert.equal(contactPitch(id,6.5,.56,1),0)
 }
})

test('each instrument desk has a local reflection, in the same atlas and uniform budget',()=>{
 const {grids,list,height}=probes([])
 let offset=0,local=0
 for(const room of locations){
  const grid=grids[room],size=grid.positions.length/3
  assert.equal(grid.first,offset)
  assert(size<=24)
  for(let j=grid.nz*grid.nx;j<size;j++){
   const [x,y,z]=list[offset+j]
   assert(x>grid.lo[0]&&x<grid.hi[0]&&z>grid.lo[2]&&z<grid.hi[2],room)
   assert(y>=1.02&&y<=1.16)
   local++
  }
  offset+=size
 }
 assert.equal(local,benches.length)
 assert.equal(local,5)
 assert.equal(offset,list.length)
 assert.equal(height,span*Math.ceil((list.length-local)/columns))
})

test('both active flanges contain fully formed ribs with continuous top faces',()=>{
 const b=new Model()
 recording(b)
 const spools=b.actors.filter(a=>a.spec.type==='station'&&a.spec.part==='spool')
 assert.equal(spools.length,2)
 for(const a of spools){
  const sections=[...b.sections.values()].filter(s=>s.actor!==undefined&&b.actors[s.actor]===a)
  assert(sections.length)
  const [cx,cy,cz]=a.p
  const heights=new Map<number,number>()
  for(const s of sections){
   for(let i=0;i<s.count;i+=3){
    const p=[0,1,2].map(k=>{
     const at=s.ids[i+k]*STRIDE
     return [0,4,8].map(d=>s.data.getFloat32(at+d,true))
    })
    // The station faces +X. Restrict to the printed side of the web
    // between the hub and the rim, away from the tape registration tab.
    if(p.some(([x,y,z],j)=>x-cx<.03099||x-cx>.03191||
      Math.hypot(y-cy,z-cz)<.049||Math.hypot(y-cy,z-cz)>.096||
      s.data.getInt8(s.ids[i+j]*STRIDE+12)<5))continue
    const [x,y,z]=p
    const face=(y[1]-x[1])*(z[2]-x[2])-(y[2]-x[2])*(z[1]-x[1])
    assert(face>1e-9,'collapsed or inverted raised rib')
    const microns=Math.round((Math.max(x[0],y[0],z[0])-cx-.031)*1e6)
    heights.set(microns,(heights.get(microns)??0)+1)
   }
  }
  for(const h of [0,140,610,840,900])assert((heights.get(h)??0)>650)
 }
})

