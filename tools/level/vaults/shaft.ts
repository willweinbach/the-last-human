import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {TAU,unit,basis,offset,two,Z} from '../frame.ts'

const oxide=M.surface('#46403b',.56,.366,'iron')
const foot=M.surface('#252427',.642,.228,'charcoal')

/** The retaining cap sits on the end of a stud. A broached socket
 * leaves six separate flat walls and a bright countersink. */
export function retainingCap(b:Model,p:Vec,r:number,m:M.Paint,n=36){
 const [x,y,z]=p,h=.375*r
 b.lathe([x,y,z-.001],[x,y,z+h],[
  [0,.973*r],[.26,r],[.71,r],[.927,.935*r],[1,.865*r]
 ],m,n,false)
 const {s,style}=b.patchData(m),inner=b.patchData(oxide).style
 const base=b.frame.world(p),axis=b.frame.axis(Z),[u,v]=basis(axis)
 const width=n/6
 const radial=(a:number)=>two([0,0,0],u,Math.cos(a),v,Math.sin(a))
 const point=(a:number,radius:number,t:number)=>two(base,radial(a),r*radius,axis,h*t)
 s.reserve(2*n+48,6*n+72)
 const rim=s.vertices
 for(let i=0;i<n;i++){
  const a=TAU*i/n
  const ratio=.425/Math.cos((i%width/width-.5)*TAU/6)
  for(const R of [.865,ratio]){
   const t=r*R*m.repeat
   s.put(point(a,R,1),axis,t*Math.cos(a),-t*Math.sin(a),style)
  }
  const c=rim+2*i,d=rim+2*((i+1)%n)
  s.quad(c,d,d+1,c+1)
 }
 for(let i=0;i<6;i++){
  const inward=radial(TAU*(i+.5)/6+Math.PI)
  const slope=unit(offset(axis,inward,.92))
  const k=s.vertices
  for(const j of [i,i+1]){
   const a=TAU*j/6
   const q=(j-i)*r
   s.put(point(a,.425*2/Math.sqrt(3),1),slope,0,q*m.repeat,style)
   s.put(point(a,.427,.862),slope,.076*r*m.repeat,q*m.repeat,style)
   s.put(point(a,.427,.862),inward,.862*h*oxide.repeat,q*oxide.repeat,inner)
   s.put(point(a,.427,.104),inward,.104*h*oxide.repeat,q*oxide.repeat,inner)
  }
  s.quad(k,k+4,k+5,k+1)
  s.quad(k+2,k+6,k+7,k+3)
 }
 b.disc([x,y,z+h*.104],Z,.427*r,foot,6)
}

