import {test} from 'node:test'
import assert from 'node:assert/strict'
import {matchEdges} from '../tools/surfaces/edges.ts'

test('a bright alternating edge does not paint stripes across the texture',()=>{
 for(const [w,h] of [[768,384],[384,768],[73,117],[8,6]]){
  const rgb=new Uint8Array(w*h*3).fill(92)
  for(let y=0;y<h;y++)for(let x=0;x<3;x++)rgb[(y*w+x)*3]=y%2?162:22
  for(let x=0;x<w;x++)for(let y=0;y<3;y++)rgb[(y*w+x)*3+1]=x%2?177:7
  matchEdges(rgb,w,h)
  for(let y=0;y<h;y++){
   assert.equal(rgb[3*y*w],rgb[3*(y*w+w-1)])
   if(w>=384)assert(Math.abs(rgb[3*(y*w+9)]-92)<=1)
  }
  for(let x=0;x<w;x++){
   assert.equal(rgb[3*x+1],rgb[3*((h-1)*w+x)+1])
   if(h>=384)assert(Math.abs(rgb[3*(9*w+x)+1]-92)<=1)
  }
  assert(rgb.every((v,k)=>k%3!==2||v===92))
 }
})

test('uniform finishes remain unchanged and malformed spans cannot be wrapped',()=>{
 const flat=new Uint8Array(6*11*3).fill(27)
 matchEdges(flat,6,11)
 assert(flat.every(value=>value===27))
 assert.throws(()=>matchEdges(flat,6,12))
})
