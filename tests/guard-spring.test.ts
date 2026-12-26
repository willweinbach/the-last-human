import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Model,type Segment} from '../tools/level/geometry.ts'
import {winding,springStops} from '../tools/level/services/torsion.ts'
import {cross,dot,sub,len,unit} from '../tools/level/frame.ts'
import {STRIDE} from '../shared/level.ts'
import type {Vec} from '../shared/site.ts'

function sample(make:(b:Model,side:number)=>void,side:number) {
 const b=new Model()
 make(b,side)
 const piece=[...b.sections.values()][0]
 assert.equal(b.sections.size,1)
 assert(piece.count>0 && piece.count%3===0)
 const p=positions(piece)
 const n=p.map((_,i)=>[0,1,2].map(k=>piece.data.getInt8(i*STRIDE+12+k)/127) as Vec)
 for(let i=0;i<piece.count;i+=3){
  const [a,c,d]=piece.ids.subarray(i,i+3)
  const face=cross(sub(p[c],p[a]),sub(p[d],p[a]))
  assert(len(face)>1e-12)
  for(const j of [a,c,d]) assert(dot(unit(face),n[j])>.97)
 }
 return {piece,p}
}

function positions(s:Segment){
 return Array.from({length:s.vertices},(_,i)=>[0,1,2].map(k=>s.data.getFloat32(i*STRIDE+k*4,true)) as Vec)
}

test('both return springs have closed wire ends and no exposed facets over 24 µm deep',()=>{
 for(const side of [-1,1]){
  const {p,piece}=sample(winding,side)
  const edges=new Map<string,number>()
  const ids=p.map(v=>v.map(c=>Math.round(c*1e7)).join('/'))
  let inner=Infinity,outer=0
  for(let j=0;j<piece.count;j+=3){
   for(let t=0;t<3;t++){
    const a=piece.ids[j+t],b=piece.ids[j+(t+1)%3]
    const key=ids[a]+';'+ids[b]
    assert(!edges.has(key))
    edges.set(key,1)
    const [x,y,z]=p[a]
    // Exclude the two straight arms for the circular envelope.
    const r=Math.hypot(y,z)
    inner=Math.min(inner,r)
    if(r<=.02466)outer=Math.max(outer,r)
    assert(side*x>=.171 && side*x<=.22005)
    if(Math.abs(r-.02465)<.000001&&Math.abs(Math.hypot(p[b][1],p[b][2])-.02465)<.000001){
     const midpoint=Math.hypot(y+p[b][1],z+p[b][2])*.5
     assert(.02465-midpoint<.000024)
    }
   }
  }
  assert(Math.abs(inner-.01935)<.000001)
  assert(Math.abs(outer-.02465)<.000001)
  for(const key of edges.keys()){
   const [a,b]=key.split(';')
   assert(edges.has(b+';'+a))
  }
 }
})

test('the two flat stops meet the straight ends without cutting into the wire',()=>{
 for(const side of [-1,1]){
  const {p}=sample(springStops,side)
  for(const end of [-1,1]){
   const shelf=p.filter(([,y])=>end*y>0)
   assert(shelf.every(([x,y,z])=>side*x>.171&&side*x<.22005&&(z<=.0193501||Math.abs(y)>=.0193499)))
   const contact=shelf.filter(([,y,z])=>Math.abs(y)<.0188 && Math.abs(z-.01935)<.000001)
   const xs=contact.map(([x])=>x*side)
   assert(xs.length>=2)
   for(const [,y] of contact){
    const x=.1751+(end<0?7*.0059:0)-.0059*y/(.022*Math.PI*2)
    assert(Math.min(...xs)<x&&Math.max(...xs)>x)
   }
  }
 }
})
