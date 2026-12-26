import test from 'node:test'
import assert from 'node:assert/strict'
import {area,PagePlan,registry,urlFor} from '../src/scene/paging.ts'
import {sheets,WINDOW} from '../shared/level.ts'
import {sheetID} from '../shared/surface-id.ts'

const rain=sheetID(sheets.indexOf('rain')),base=WINDOW*area
const image={hash:'3'.repeat(64),portrait:false}
const bank={version:1,columns:6,rows:4,width:640,height:540,gutter:16,
 entries:{rain:image,porcelain:image}}
const catalog=registry(bank,new Set([1,rain,WINDOW]))
function sample(cell:number,band:number,n=170,behind=0){
 const pixels=new Uint8Array(n*4)
 for(let j=0;j<n;j++)pixels.set([behind&255,behind>>8,behind?255:0,1+cell+area*(band-1)],4*j)
 return pixels
}

test('only a compatible weather face requests the original landscape scan',()=>{
 assert.equal(urlFor(catalog,base+17),urlFor(catalog,rain*area+17))
 assert.equal(registry(bank,new Set([rain]))[WINDOW],undefined)
 assert.equal(registry({...bank,entries:{}},new Set([WINDOW]))[WINDOW],undefined)
 const wrong={...bank,entries:{rain:{...image,portrait:true}}}
 assert.equal(registry(wrong,new Set([WINDOW]))[WINDOW],undefined)
})

test('the fourth byte names every visible rain cell and leaves clear and opaque pixels alone',()=>{
 const plan=new PagePlan(2,catalog)
 for(let cell=0;cell<area;cell++)for(let band=1;band<=10;band++){
  plan.observe(sample(cell,band))
  assert.deepEqual(plan.order,[base+cell])
 }
 for(const a of [0,241,255]){
  const pixels=new Uint8Array(1024)
  for(let i=3;i<pixels.length;i+=4)pixels[i]=a
  plan.observe(pixels)
  assert.equal(plan.order.length,0)
 }
})

test('glass cannot conceal or evict opaque detail seen through it',()=>{
 const a=area+3,b=area+5
 const data=new Uint8Array([...sample(17,10,5,a+1),...sample(17,10,3,b+1),...sample(17,10,600)])
 const full=new PagePlan(2,catalog),spare=new PagePlan(3,catalog)
 for(const p of [full,spare]){
  p.observe(sample(17,10));p.slotFor(base+17,1)
  p.observe(data)
  assert.equal(p.score[a],5);assert.equal(p.score[b],3)
  assert.ok(p.slotFor(a,10)>=0);assert.ok(p.slotFor(b,10)>=0)
 }
 assert.deepEqual(full.order,[a,b])
 assert(!full.current.has(base+17))
 assert.deepEqual(spare.order,[a,b,base+17])
 assert(spare.current.has(base+17))
})
