import test from 'node:test'
import assert from 'node:assert/strict'
import {area,PagePlan,registry,splitPage,urlFor,type Catalog} from '../src/scene/paging.ts'
import {sheets} from '../shared/library.ts'
import {plates} from '../shared/plates.ts'
import {sheetID} from '../shared/surface-id.ts'
function frame(...hits:number[]){
 const a=new Uint8Array(hits.length*16)
 for(const [i,k] of hits.entries())for(let j=4*i;j<4*i+4;j++)a.set([(k+1)&255,(k+1)>>8,255,255],4*j)
 return a
}
const catalog:Catalog=[]
for(const k of [1,250,2047])catalog[k]={name:'item'+k,portrait:k===250,revision:'abc'}
test('page plan addresses high slots, keeps active pages and rejects stale deliveries',()=>{
 const plan=new PagePlan(2,catalog)
 const a=area,b=area*250+7,c=area*2048-1
 plan.observe(frame(c,c,b,b,a))
 assert.equal(plan.slotFor(c,0),0);assert.equal(plan.slotFor(b,0),1)
 assert.equal(plan.slotFor(a,2),-1)
 assert.equal(plan.table[2*c],1)
 assert.equal(plan.table[2*b],2)
 assert.equal(plan.advance(82),true)
 assert.equal(plan.table[c*2+1],128)
 assert.equal(plan.advance(164),false)
 assert.equal(plan.table[2*c+1],255)
 plan.observe(frame(c,a))
 assert.equal(plan.slotFor(a,164),1)
 assert.equal(plan.table[b*2],0)
 assert.equal(plan.table[b*2+1],0)
 assert.equal(plan.table[2*c],1)
 assert.equal(plan.slotFor(b,170),-1)
 assert.equal(urlFor(catalog,c),'/surfaces/item2047/23.bin?v=abc')
})
test('an occluded page is kept unless space is needed and cannot outrank current demand',()=>{
 const p=new PagePlan(1,catalog)
 p.observe(frame(area));p.slotFor(area,0);p.observe(new Uint8Array(4*200))
 assert.equal(p.current.get(area),0)
 p.observe(frame(area*250,area*250,area))
 assert.deepEqual(p.order,[area*250])
 assert.equal(p.slotFor(area*250,0),0)
 assert(!p.current.has(area))
})
test('catalog distinguishes a portrait and an extended physical material',()=>{
 const i=plates.indexOf('tapeSpines')+128
 const k=sheetID(sheets.length-1)
 const hash='a'.repeat(64)
 const entries={tapeSpines:{portrait:true,hash},[sheets.at(-1)!]:{portrait:false,hash}}
 const m={version:1,columns:6,rows:4,gutter:16,width:640,height:540,entries}
 const c=registry(m,new Set([i,k]))
 assert(c[i]?.portrait);assert.equal(c[k]?.portrait,false)
 assert.throws(()=>registry({...m,version:2},new Set()))
 assert.equal(registry(m,new Set()).length,0)
})
test('a tile must hold two intact, non-overlapping byte ranges',async()=>{
 const body=new ArrayBuffer(127)
 new DataView(body).setUint32(0,48,true)
 const [base,spec]=splitPage(body)
 assert.equal(base.size,48);assert.equal(spec.size,75)
 assert.throws(()=>splitPage(new ArrayBuffer(2)))
 new DataView(body).setUint32(0,130,true);assert.throws(()=>splitPage(body))
})
