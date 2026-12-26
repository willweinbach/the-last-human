/** Inset punched sheet and injection-moulded inserts. Outlines are local XY,
 * viewed along -Z. Recess sides have their own handling material and scale.
 * No blank overlay or decals are needed to suggest empty space. */
import {ShapeUtils,Vector2} from 'three'
import type {Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import type {Paint} from './material.ts'
import {Z,sub,cross,len,unit,TAU} from './frame.ts'
export type Path=Vector2[]
export const round=(x:number,y:number,w:number,h:number,r:number,n=4):Path=>{
 r=Math.min(w*.499,h*.499,r)
 const a=w/2-r,d=h/2-r
 if(r<=0)return [new Vector2(x+a,y+d),new Vector2(x-a,y+d),new Vector2(x-a,y-d),new Vector2(x+a,y-d)]
 const rim=[]
 for(let i=0;i<4;i++)for(let k=0;k<=n;k++){
  const yaw=(i+k/n)*TAU/4
  rim.push(new Vector2(x+((i===0||i===3)?a:-a)+r*Math.cos(yaw),y+(i>=2?-d:d)+r*Math.sin(yaw)))
 }
 return rim
}
export function circle(x:number,y:number,r:number,n=20):Path{
 return Array.from({length:n},(_,k)=>new Vector2(x+r*Math.cos(TAU*k/n),y+r*Math.sin(TAU*k/n)))
}
// Front cross sections taper from a wider die. miter scale is bounded on tight corners.
function offset(ring:Path,amount:number){
 return ring.map((p,i)=>{
  const q=ring[(i+1)%ring.length],r=ring[(i+ring.length-1)%ring.length]
  const a=new Vector2(r.y-p.y,p.x-r.x).normalize(),b=new Vector2(p.y-q.y,q.x-p.x).normalize()
  const m=a.clone().add(b).normalize()
  return p.clone().addScaledVector(m,amount/Math.max(.5,m.dot(a)))
 })
}
/** Keep the physical contour and drilled edges fixed. Ear clipping can
 * connect a bore to a far corner with a 0.04 mm high sliver over 148 mm.
 * Swap interior diagonals of convex pairs until the worse triangle stops
 * improving. This preserves the material mapping after half-float packing. */
export function triangulate(outline:Vector2[],holes:Vector2[][],threshold=Infinity){
 const faces=ShapeUtils.triangulateShape(outline,holes)
 const p=[...outline,...holes.flat()]
 const score=(a:number,b:number,c:number)=>{
  const u=p[a],v=p[b],w=p[c]
  const area=(v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x)
  return area/(u.distanceToSquared(v)+v.distanceToSquared(w)+w.distanceToSquared(u))
 }
 if(Number.isFinite(threshold)&&!faces.some(([a,b,c])=>score(a,b,c)<threshold))return faces
 let changed=true
 while(changed){
  changed=false
  const edge=new Map<number,[number,number]>()
  scan:for(let i=0;i<faces.length;i++)for(let j=0;j<3;j++){
   const f=faces[i],a=f[j],b=f[(j+1)%3],c=f[(j+2)%3]
   const pair=edge.get(b*p.length+a)
   if(!pair){edge.set(a*p.length+b,[i,c]);continue}
   const [k,d]=pair
   const now=Math.min(score(a,b,c),score(b,a,d))
   if(now>=threshold||Math.min(score(c,d,b),score(d,c,a))<=now+1e-8)continue
   faces[i]=[c,d,b]
   faces[k]=[d,c,a]
   changed=true
   break scan
  }
 }
 return faces
}

export function press(b:Model,path:Path,openings:Path[],z:number,thick:number,m:Paint,side:Paint,radius=.0007,inner=.00023){
 if(!(thick>0))throw Error('Unformed sheet')
 const back=z-thick
 const rings=[path,...openings].map((p,i)=>ShapeUtils.isClockWise(p)===(i===0)?p.slice().reverse():p)
 const lips=rings.map((ring,i)=>offset(ring,i?inner:radius))
 const points=lips.flat()
 // Submillimetre punched rims can fold into a line in binary16. Only
 // retriangulate slivers thinner than roughly 1/2000 of their length.
 const indices=triangulate(lips[0],lips.slice(1),.00025)
 if(!indices.length)throw Error('No front for '+b.name)
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
 for(const p of lips[0]){x0=Math.min(p.x,x0);y0=Math.min(p.y,y0);x1=Math.max(p.x,x1);y1=Math.max(p.y,y1)}
 const {s,style}=b.patchData(m),first=s.vertices,N=b.frame.axis(Z)
 const [u,v,du,dv]=m.uv??[0,0,m.local?1:(x1-x0)*m.repeat,m.local?1:(y1-y0)*m.repeat]
 s.reserve(points.length,indices.length*3)
 for(const p of points)s.put(b.frame.world([p.x,p.y,z]),N,u+du*(p.x-x0)/(x1-x0),v+dv*(y1-p.y)/(y1-y0),style)
 for(const [a,c,d] of indices)s.tri(first+a,first+c,first+d)
 const wall=b.patchData(side)
 const edge=(a:Vector2,c:Vector2,d:Vector2,e:Vector2,z0:number,z1:number,arc:number)=>{
  const pt=(p:Vector2,z:number)=>b.frame.world([p.x,p.y,z] as Vec)
  const A=pt(a,z0),C=pt(c,z0),D=pt(d,z1),E=pt(e,z1),normal=unit(cross(sub(C,A),sub(E,A)))
  const seg=wall.s,j=seg.vertices,w=side.repeat*a.distanceTo(c),h=side.repeat*len(sub(E,A))
  // Reset by a whole material period on each strip. Keeping a long
  // cumulative U in binary16 can flatten the small return around a corner.
  if(!side.local&&!side.uv)arc-=Math.round(arc+w*.5)
  seg.reserve(4,6)
  seg.put(A,normal,arc,h,wall.style);seg.put(C,normal,arc+w,h,wall.style)
  seg.put(D,normal,arc+w,0,wall.style);seg.put(E,normal,arc,0,wall.style)
  seg.quad(j,j+1,j+2,j+3)
 }
 for(const [k,r] of rings.entries()){
  const front=lips[k],hz=Math.min(k?inner:radius,thick*.47)
  let arc=0
  for(let i=0;i<r.length;i++){
   const j=(i+1)%r.length
   edge(r[i],r[j],r[j],r[i],back,z-hz,arc)
   if(hz>0)edge(r[i],r[j],front[j],front[i],z-hz,z,arc)
   arc+=r[i].distanceTo(r[j])*side.repeat
  }
 }
}
