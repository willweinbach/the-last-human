/** Build-time inspection only. Check the actual packed positions of all
 * chassis screw bearings against rendered steel and polymer surfaces. */
import {strict as assert} from 'node:assert'
import type {Vec} from '../../../shared/site.ts'
import {surfaceID} from '../../../shared/surface-id.ts'
import {STRIDE} from '../../../shared/level.ts'
import {PRINT,plates} from '../../../shared/plates.ts'
import type {Model,Segment} from '../geometry.ts'
import {add,cross,dot,len,mul,sub,unit} from '../frame.ts'
import {washer} from './hardware.ts'

const heads=PRINT+plates.indexOf('rackScrews')
const point=(s:Segment,j:number):Vec=>{
 const k=j*STRIDE,d=s.data
 return [d.getFloat32(k,true),d.getFloat32(k+4,true),d.getFloat32(k+8,true)]
}
const sheet=(s:Segment,j:number)=>{
 const k=j*STRIDE
 return surfaceID(s.data.getUint8(k+15),s.data.getUint8(k+30))
}

function seats(s:Segment){
 const items:{p:Vec,n:Vec,ring:boolean}[]=[]
 for(let i=0;i<s.count;){
  const j=s.ids[i]
  if(sheet(s,j)!==heads){i+=3;continue}
  // A button's first shoulder quad and first face triangle identify its
  // shared pole. The two interleaved loops contain all bearing points.
  const pole=s.ids[i+8],m=(pole-j)/2
  assert(m===9||m===10||m===12,'Unexpected screw profile')
  const ring=m===10&&i>=60&&s.ids[i-60]===j-20&&sheet(s,j-20)===washer.sheet
  const centre=(offset:number)=>{
   let a:Vec=[0,0,0]
   for(let u=0;u<m;u++)a=add(a,point(s,offset+2*u))
   return mul(a,1/m)
  }
  const c=centre(j),n=unit(sub(point(s,pole),c))
  const p=ring?centre(j-20):c
  if(ring){
   // Verify every head rim against the conical washer directly. Contact
   // comes at the projected radius between the outer and inner loops.
   for(let u=0;u<m;u++){
    const k=j+2*u
    const a=point(s,k-20),h=point(s,k),b=point(s,k-19)
    const d=sub(b,a),v=sub(h,a)
    const w=sub(d,mul(n,dot(d,n)))
    const t=dot(v,w)/dot(w,w)
    assert(t>0&&t<1&&Math.abs(dot(sub(v,mul(d,t)),n))<.00008,'Washer seating')
   }
  }
  items.push({p,n,ring})
  i+=9*m
 }
 return items
}

export function seating(b:Model,name:string){
 let count=0,rings=0
 for(const s of b.sections.values()){
  if(s.mode!=='surface')continue
  const all=seats(s)
  if(!all.length)continue
  const sorted=all.sort((a,b)=>a.p[1]-b.p[1]),gap=all.map(()=>Infinity)
  const epsilon=.00008
  for(let i=0;i<s.count;i+=3){
   const a=point(s,s.ids[i]),u=point(s,s.ids[i+1]),v=point(s,s.ids[i+2])
   const low=Math.min(a[1],u[1],v[1])-epsilon,high=Math.max(a[1],u[1],v[1])+epsilon
   let left=0,right=sorted.length
   while(left<right){
    const k=(left+right)>>>1
    if(sorted[k].p[1]<low)left=k+1
    else right=k
   }
   for(let j=left;j<sorted.length&&sorted[j].p[1]<=high;j++){
    const {p,n}=sorted[j]
    if(gap[j]<epsilon)continue
    if(p[0]<Math.min(a[0],u[0],v[0])-epsilon||p[0]>Math.max(a[0],u[0],v[0])+epsilon)continue
    if(p[2]<Math.min(a[2],u[2],v[2])-epsilon||p[2]>Math.max(a[2],u[2],v[2])+epsilon)continue
    if(sheet(s,s.ids[i])===heads)continue
    const x=sub(u,a),y=sub(v,a),N=cross(x,y),den=dot(N,n)
    if(den<.15*len(N)||den===0)continue
    const d=sub(p,a)
    const q=dot(cross(d,y),n)/den,r=dot(cross(x,d),n)/den
    if(Math.min(q,r,1-q-r)<-.0001)continue
    gap[j]=Math.min(gap[j],Math.abs(dot(N,d)/den))
   }
  }
  for(const [i,item] of sorted.entries()){
   assert(gap[i]<epsilon,name+' bearing at '+item.p.map(x=>x.toFixed(5)).join(','))
   count++
   if(item.ring)rings++
  }
 }
 return {count,rings}
}
