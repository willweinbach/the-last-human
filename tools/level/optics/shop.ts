/** Fixtures are drawn in millimetres in this directory. The matching hanging
 * hardware uses the same point (+83.5 mm) on the back of the extrusion. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {TAU} from '../frame.ts'
import * as M from '../material.ts'

export const mm=.001
export const sides=[-1,1] as const
export const natural=M.surface('#c5c9ca',.348,.744,'aluminum',3.7)
export const burnished=M.surface('#c8cbcc',.298,.81,'swirls',4.8)
export const anodised=M.surface('#6c737a',.426,.68,'titan',4.44)
export const dark=M.surface('#303337',.425,.58,'iron')
export const zinc=M.surface('#c4c8c9',.401,.66,'steel')
export const silicone=M.surface('#353638',.645,.016,'rubberBoot')
export const seal=M.surface('#232524',.648,.012,'charcoal')
export const button=M.surface('#adb3b5',.338,.86,'chrome')
export const nylon=M.surface('#d1d3d0',.406,.027,'abs')
export const graphite=M.surface('#414549',.461,.025,'abs')
export const enamel=M.surface('#e3e3de',.418,.062,'enamel',2.437)
export const stripPowder=M.surface('#efeceb',.421,.116,'powder',2.05)
export const claret=M.surface('#833624',.375,.058,'plexi')
export const satinBronze=M.surface('#8b7a64',.352,.707,'titan')
export const warmBlack=M.surface('#49433d',.449,.478,'iron')
export const poly=M.surface('#e3e4dc',.543,.01,'frost')
export const pt=(x:number,y:number,z:number):Vec=>[x*mm,y*mm,z*mm]
export type Point=[number,number]

/** Pick another part of the same stock for the next installed piece. The
 * dimensions and the grain direction remain identical between renderers. */
export function stock([x,y,z]:Vec):Point{
 const u=.314*x+.491*y+.173*z,v=.273*z-.367*x+.137*y
 return [u-Math.floor(u),v-Math.floor(v)]
}

/** Sweep a section around Y. Radius need not be monotonic. The same
 * operation makes a machined annulus or the inward-facing reflector.
 * Running UVs have true circumference and meridian length, including on
 * the sloped bands. When the part is glass, keep the measured scan in UV. */
export function turned(b:Model,p:Point[],n:number,m:M.Paint,scale=1){
 const {s,style}=b.patchData(m),step=n+1
 const radii:number[]=[],l=[0],t=TAU/n
 const [U,V,dU,dV]=m.uv??[0,0,1,1]
 const metric=mm*scale*m.repeat
 const [roll,slice]=stock(b.frame.p)
 for(let i=1;i<p.length;i++)l.push(l[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]))
 const h=l[l.length-1]
 const circum=TAU*(p[0][0]+p[p.length-1][0])*.5
 for(let i=0;i<=n;i++)radii.push(Math.sin(t*i),Math.cos(t*i))
 s.reserve(step*p.length,n*6*(p.length-1))
 for(let j=0;j<p.length;j++){
  const [r,y]=p[j]
  const [a,c]=p[j>0?j-1:j],[d,e]=p[j<p.length-1?j+1:j]
  const inv=1/Math.hypot(d-a,e-c)
  const ny=(a-d)*inv,nr=(e-c)*inv
  const row=s.vertices,sy=mm*scale*y,sr=mm*scale*r
  const v=m.local?V+dV*(1-l[j]/h):.137+.57*slice-l[j]*metric
  for(let i=0;i<=n;i++){
   const x=radii[i*2],z=radii[i*2+1],u=m.local?U+i/n*dU:.14+.59*roll+i/n*circum*metric
   s.put(b.frame.world([x*sr,sy,z*sr]),b.frame.axis([x*nr,ny,z*nr]),u,v,style)
  }
  if(j)for(let i=0;i<n;i++)s.quad(row-step+i,row-step+i+1,row+i+1,row+i)
 }
}

/** Captive button head on an end fitting. The six-lobed socket is an
 * actual recess in the crown, backed by the dark floor of the bit well. */
export function captive(b:Model,x:number,y:number,z:number,phase:number){
 // Outside diameter 7.6 mm. The part sits in a 10 mm counterbore.
 const {s,style}=b.patchData(button),k=12,row=s.vertices
 const ring:[number,number][]=[[3.8,0],[3.51,1.44],[1.69,2.17]]
 s.reserve(k*ring.length,6*k*(ring.length-1))
 for(let j=0;j<ring.length;j++){
  const [r,h]=ring[j],slope=[.14,.58,.97][j],v=Math.sqrt(1-slope*slope)
  for(let i=0;i<k;i++){
   const a=i*TAU/k+phase,scale=j===2&&i%2?.745:1,dx=Math.cos(a)*scale,dy=Math.sin(a)*scale
   s.put(b.frame.world(pt(x+r*dx,y+r*dy,z+h)),b.frame.axis([dx*v/scale,dy*v/scale,slope]),.47+.027*dx*r,.44-.027*dy*r,style)
   if(j){
    const c=row+j*k+i,d=row+j*k+(i+1)%k
    s.quad(c-k,d-k,d,c)
   }
  }
 }
 // Follow the lobes to the bottom of the socket. A round insert at a
 // shallow depth would poke through the sloping crown between lobes.
 const recess=b.patchData(dark),q=recess.s,base=q.vertices
 q.reserve(k*2+1,k*9)
 for(let j=0;j<2;j++)for(let i=0;i<k;i++){
  const angle=i*TAU/k+phase,c=Math.cos(angle),t=Math.sin(angle)
  const r=1.69*(i%2?.745:1)*(j?.947:1)
  const d=j?r:r+1.14
  const slope=j?.96:.081,v=Math.sqrt(1-slope*slope)
  const P=b.frame.world(pt(x+r*c,y+r*t,z+(j?1.03:2.17)))
  q.put(P,b.frame.axis([-c*v,-t*v,slope]),.47+.027*c*d,.44-.027*t*d,recess.style)
 }
 const center=q.vertices
 q.put(b.frame.world(pt(x,y,z+1.03)),b.frame.axis([0,0,1]),.47,.44,recess.style)
 for(let i=0;i<k;i++){
  const a=base+i,c=base+(i+1)%k
  q.quad(a,c,c+k,a+k)
  q.tri(a+k,c+k,center)
 }
}
