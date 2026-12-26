import assert from 'node:assert/strict'
import {test} from 'node:test'
import {area,firstWalk,PagePlan,type Catalog} from '../src/scene/paging.ts'

const samples:Catalog=[]
samples[143]={name:'steelDoor',portrait:true,revision:'abc'}
samples[284]={name:'hubEnamel',portrait:true,revision:'def'}
samples[103]={name:'groundSlate',portrait:false,revision:'ghi'}
const [first,second,third,fourth]=firstWalk(samples)
const see=(k:number)=>{
 const row=new Uint8Array(12)
 for(let i=0;i<3;i++)row.set([(k+1)&255,(k+1)>>8,255,255],4*i)
 return row
}
test('first-walk hints use actual catalog ids, cover both banks once and ignore incomplete builds',()=>{
 const hints=firstWalk(samples)
 assert.equal(hints.length,2*area)
 assert.equal(new Set(hints).size,hints.length)
 assert(hints.every((k,i)=>Math.floor(k/area)===(i%2?284:143)))
 assert.deepEqual(firstWalk(samples.slice(0,200)),[])
})
test('warm pages use spare slots only and lose eviction priority to observed pages',()=>{
 const p=new PagePlan(2,samples)
 assert.equal(p.slotFor(first,0),-1)
 assert.equal(p.slotFor(first,1,true),0)
 assert.equal(p.slotFor(second,2,true),1)
 assert.equal(p.slotFor(third,3,true),-1)
 p.observe(see(first))
 p.observe(see(third))
 assert.equal(p.slotFor(third,4),1)
 assert.equal(p.current.get(first),0)
 assert.equal(p.current.get(third),1)
 assert(!p.current.has(second))
 assert.equal(p.slotFor(fourth,5,true),-1)
 assert.equal(p.table[2*second],0)
 assert.equal(p.slots.length,2)
})
