import type {Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import type {Paint} from './material.ts'
import {TAU} from './frame.ts'

// A closed, turned profile uses the same tangent on both sides of the
// seam. An open bent tube would leave the end cuts a segment apart.
export function hoop(b:Model,z:number,R:number,r:number,m:Paint,n:number,k:number){
 const {s,style}=b.patchData(m)
 const length=R*TAU*m.repeat
 const turns=Math.round(length)
 const scale=Math.abs(turns-length)<.14*length?turns:length
 s.reserve((n+1)*(k+1),6*n*k)
 for(let i=0;i<=n;i++){
  const t=TAU*(i%n)/n+Math.PI*.5,c=Math.cos(t),d=Math.sin(t)
  const row=s.vertices
  for(let j=0;j<=k;j++){
   const f=TAU*(j%k)/k+Math.PI,a=Math.cos(f),h=Math.sin(f)
   const point:Vec=[(R+a*r)*c,(R+a*r)*d,z+h*r]
   s.put(b.frame.world(point),b.frame.axis([a*c,a*d,h]),(i/n-.5)*scale,(j/k-.5)*TAU*r*m.repeat,style)
   if(i&&j){
    const q=row+j
    s.quad(q-k-2,q-1,q,q-k-1)
   }
  }
 }
}

