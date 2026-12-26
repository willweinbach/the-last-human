import {test} from 'node:test'
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {ATTR,STRIDE,sheets,type LevelIndex} from '../shared/level.ts'
import {sheetID} from '../shared/surface-id.ts'
import {address,applyLinks,planLinks,vacancy} from '../tools/light/links.ts'

test('contact coordinates and stroke lengths round-trip below the normal 26–255 visibility interval',()=>{
 for(const slot of [0,1,2])for(const x of [0,110.5,2047])for(const y of [0,320,4096,8128])for(const top of [true,false]){
  const [r,g,b,a]=address(x,y,top,slot,.426)
  const bits=r|(g<<8)|(b<<16)|(((a-1)&7)<<24)
  assert.ok(a>=1&&a<=24)
  assert.equal((a-1)>>3,slot)
  assert.equal((bits&4095)*.5,x+.5)
  assert.equal(((bits>>12)&511)*16,y)
  assert.equal((bits>>21)&1,+top)
  assert.equal(bits>>22,14)
 }
 assert.throws(()=>address(2048,0,false,0,.45))
 assert.throws(()=>address(0,8192,false,0,.45))
})

test('contact charts occupy blank pixels and leave the ordinary light map intact',t=>{
 const root=mkdtempSync(join(tmpdir(),'kestrel-guides-'))+'/'
 t.after(()=>rmSync(root,{recursive:true,force:true}))
 const b={mode:'surface',room:'archive',start:0,vertices:4,first:0,count:6,bounds:[[-.07,-.35,-.28],[-.06,.16,.28]]}
 const d={actors:[{room:'archive',p:[0,0,0],spec:{type:'uplink',id:'atlas'}}],batches:[b],nVerts:4} as LevelIndex
 const data=Buffer.alloc(4*STRIDE)
 for(let i=0;i<4;i++){
  const j=i*STRIDE
  data.writeFloatLE(-.068,j)
  data.writeFloatLE(i<2?-.338:.146,j+4)
  data.writeFloatLE(i===0||i===3?.271:-.271,j+8)
  data[j+ATTR.normal]=127
  data[j+ATTR.layer]=sheetID(sheets.indexOf('busbar'))
 }
 writeFileSync(root+'vertices.bin',data)
 writeFileSync(root+'indices.bin',new Uint32Array([0,1,2,0,2,3]))
 const plan=planLinks(d,root)
 assert.equal(plan.charts.flatMap(q=>q.records).length,4)
 const w=4096,h=64,tex=new Uint8Array(w*h*4),rgba=new Uint8Array(16).fill(117)
 tex[3]=91
 assert.deepEqual(vacancy(w,h,tex),[2,0])
 const poses=Array.from({length:5},(_,i)=>new Uint8Array(plan.size*4).fill(50+i))
 assert.throws(()=>applyLinks(plan,poses.slice(1),rgba,tex,w,h),/Truncated/)
 assert.equal(applyLinks(plan,poses,rgba,tex,w,h),4)
 assert.equal(tex[3],91)
 assert.equal((rgba[3]-1)>>3,1)
 for(let frame=0;frame<5;frame++)assert.equal(tex[4*(4*w+2+216+3+frame*512)],50+frame)
 const full=tex.fill(27)
 const before=rgba.slice()
 assert.equal(applyLinks(plan,poses,rgba,full,w,h),0)
 assert.deepEqual(rgba,before)
 assert.equal(vacancy(2048,h,new Uint8Array(2048*h*4)),undefined)
 // A displaced corner makes just the first triangle incomplete.
 // Its neighbours must all retain ordinary visibility, including
 // vertex 3 on the second triangle that never touches the bad point.
 data.writeFloatLE(-.067,STRIDE)
 writeFileSync(root+'vertices.bin',data)
 const mixed=planLinks(d,root)
 assert.equal(mixed.charts.flatMap(q=>q.records).length,0)
})
