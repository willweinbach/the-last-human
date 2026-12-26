import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {reserveImage,summary,estimate} from '../tools/image-allowance.ts'
const args={model:'gpt-image-2.6-sunburst',size:'3840x2160',quality:'high',prompt:'sample'}
test('upper bound includes inputs and rounds up, even without token breakdown',()=>{
 assert.equal(estimate({input_tokens:150,output_tokens:3336})?.cents,12)
 assert.equal(estimate({input_tokens:150,output_tokens:3336,input_tokens_details:{text_tokens:125,image_tokens:25}})?.image,25)
 assert.equal(estimate({input_tokens:10}),undefined)
 assert.equal(estimate({input_tokens:10,output_tokens:0}),undefined)
 assert.throws(()=>summary({ceiling:20000,opening:-10,items:[]}))
})
test('simultaneous requests cannot spend the same last allocation and incomplete calls keep it',async()=>{
 const d=mkdtempSync(join(tmpdir(),'cost-check-')),file=join(d,'receipts')
 try{
  await assert.rejects(reserveImage('missing.png',args,file))
  writeFileSync(file,JSON.stringify({ceiling:100000,opening:18750,items:[]}))
  const check=()=>summary(JSON.parse(readFileSync(file,'utf8')))
  await assert.rejects(reserveImage('unknown.png',{...args,quality:'max'},file))
  const r=await Promise.allSettled(Array.from({length:8},(_,i)=>reserveImage(i+'.png',args,file)))
  const good=r.filter(x=>x.status==='fulfilled')
  assert.equal(good.length,2)
  assert.deepEqual(check(),{used:19000,limit:20000,available:0,outstanding:2})
  await good[0].value({input_tokens:150,output_tokens:3336})
  await assert.rejects(good[0].value({input_tokens:150,output_tokens:3336}))
  await good[1].value(undefined)
  assert.deepEqual(check(),{used:18887,limit:20000,available:113,outstanding:1})
  await assert.rejects(reserveImage('refused.png',args,file))
 }finally{rmSync(d,{force:true,recursive:true})}
})
