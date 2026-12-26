import assert from 'node:assert/strict'
import {test} from 'node:test'
import {area,entryPages,PagePlan,type Catalog} from '../src/scene/paging.ts'

const catalog:Catalog=[]
const banks=['steelDoor','hubEnamel','wallService','serviceWing','hubRails','groundSlate']
for(const [i,name] of banks.entries())catalog[131+18*i]={name,portrait:i<4,revision:'abc'}
const page=(i:number)=>area*131+i
const sample=(id:number,n=4)=>{
 const pix=new Uint8Array(4*n)
 for(let i=0;i<n;i++)pix.set([(id+1)&255,(id+1)>>8,255,255],4*i)
 return pix
}

test('the opening adds only the rails and central floor tiles to the cold approach',()=>{
 const direct=entryPages(catalog,false),film=entryPages(catalog,true)
 assert.equal(direct.length,44)
 assert.equal(film.length,56)
 assert.deepEqual(film.slice(0,direct.length),direct)
 assert.equal(new Set(film).size,film.length)
 const bank=(id:number)=>catalog[Math.floor(id/area)]?.name
 assert.deepEqual([...new Set(direct.map(bank))],banks.slice(0,4))
 assert.deepEqual([...new Set(film.slice(direct.length).map(bank))],banks.slice(4))
 assert.equal(film.filter(id=>bank(id)==='steelDoor').length,24)
 assert.equal(entryPages(catalog.slice(0,150),true).length,36)
 assert.deepEqual(entryPages(catalog.slice(0,145),false),[])
})
test('the first unused hints survive a sweep across the ordered queue but never outrank demand',()=>{
 const p=new PagePlan(3,catalog),[a,b,c,d,e]=entryPages(catalog,false)
 p.slotFor(a,0,true);p.slotFor(b,0,true);p.slotFor(c,0,true)
 p.observe(sample(d))
 assert.equal(p.slotFor(d,1),2)
 assert(!p.current.has(c))
 assert(p.current.has(a))
 p.observe(sample(e))
 assert.equal(p.slotFor(e,2),1)
 assert(p.current.has(d))
 assert.equal(p.slotFor(c,3,true),-1)
})
test('a recent broad face outlasts a sliver but loses its grace period',()=>{
 const p=new PagePlan(2,catalog)
 p.observe(sample(page(0),1024));p.slotFor(page(0),0)
 p.observe(sample(page(1)));p.slotFor(page(1),1)
 p.observe(sample(page(2)));p.slotFor(page(2),2)
 assert(!p.current.has(page(1)))
 assert(p.current.has(page(0)))
 for(let i=0;i<8;i++)p.observe(sample(page(2)))
 p.observe(sample(page(3)));p.slotFor(page(3),4)
 assert(!p.current.has(page(0)))
 assert(p.current.has(page(2)))
})
