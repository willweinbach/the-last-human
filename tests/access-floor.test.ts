import test from 'node:test'
import assert from 'node:assert/strict'
import {Model} from '../tools/level/geometry.ts'
import {airflow,pressurePanel} from '../tools/level/access-floor.ts'
import {STRIDE} from '../shared/level.ts'

const installed:number[]=[]
for(let i=0;i<10;i++)for(let j=0;j<44;j++)if(pressurePanel(i,j))installed.push(j)
const eps=1e-7
const fieldIndex=(v:number)=>Math.sign(v)*(1+Math.round((Math.abs(v)-.033)/.02))
function sample(id:number){
 const model=new Model()
 airflow(model,0,0,id)
 assert.equal(model.sections.size,1)
 const s=[...model.sections.values()][0],data=s.data
 const points=Array.from({length:s.vertices},(_,k)=>({
  x:data.getFloat32(k*STRIDE,true),
  y:-data.getFloat32(k*STRIDE+8,true),
  h:data.getFloat32(k*STRIDE+4,true)
 }))
 return {points,ids:s.ids.subarray(0,s.count)}
}
test('all grilles clear the rolling plane and have fully recessed central and corner drives',()=>{
 assert.equal(installed.length,8)
 for(const id of installed){
  const {points}=sample(id)
  assert(points.every(p=>p.h<=eps&&p.h>=-.04-eps&&Math.max(Math.abs(p.x),Math.abs(p.y))<=.29865+eps))
  const seats=[[0,0],...[.278,-.278].flatMap(x=>[[x,.278],[x,-.278]])]
  for(const [x,y] of seats){
   const close=points.filter(p=>p.h>-.003&&Math.hypot(p.x-x,p.y-y)<(x?.0105:.012))
   assert(close.length>30)
   const cap=Math.max(...close.filter(p=>Math.hypot(p.x-x,p.y-y)<(x?.0061:.0106)).map(p=>p.h))
   assert(Math.abs(cap+(x?.00012:.0002))<eps)
   const floor=close.find(p=>Math.hypot(p.x-x,p.y-y)<eps)
   assert(floor&&Math.abs(floor.h+(x?.00241:.00286))<eps)
  }
 }
})

test('the projected top and bore walls account for exactly three quarters of each panel',()=>{
 // Include the burnished taper at each opening. Do not count the blades
 // or concealed attachment faces underneath the punched stock.
 for(const id of installed){
  const {points,ids}=sample(id)
  const mouths=new Map<string,Set<number>>()
  let area=0
  for(let k=0;k<ids.length;k+=3){
   const a=points[ids[k]],b=points[ids[k+1]],c=points[ids[k+2]]
   if(Math.max(a.h,b.h,c.h)<-.003||Math.min(a.h,b.h,c.h)<-.0033-eps)continue
   const projected=((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))*.5
   assert(projected>=-1e-11,'A rolled lip has reversed its winding')
   area+=projected
   for(let j=k;j<k+3;j++){
    const {h,x,y}=points[ids[j]]
    if(Math.abs(h+.0033)>eps||Math.max(Math.abs(x),Math.abs(y))>.263)continue
    const address=fieldIndex(x)+','+fieldIndex(y)
    let ring=mouths.get(address)
    if(!ring)mouths.set(address,ring=new Set())
    ring.add(ids[j])
   }
  }
  assert.equal(mouths.size,576)
  assert([...mouths.values()].every(v=>v.size===16))
  assert(Math.abs(area/.5973**2-.75)<2e-6,'Check the holes, missing sheet or overlapping faces')
 }
})
