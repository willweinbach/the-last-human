/** Rounded stampings with real return depth. A turned lip has separate
 * highlight and die-wall normals. Front registration is kept on the part
 * when it is tilted or fitted into an offset enclosure. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import type {Paint} from '../material.ts'
import {unit} from '../frame.ts'
type Edge={u:number;v:number;nx:number;ny:number;t:number}
function rim(w:number,h:number,r:number,steps:number){
 const a=w*.5-r,b=h*.5-r
 const ring:Edge[]=[]
 for(let k=0;k<4;k++){
  const x=k===0||k===3?a:-a,y=k<2?b:-b
  for(let i=0;i<=steps;i++){
   const phi=(k+i/steps)*Math.PI*.5
   const nx=Math.cos(phi),ny=Math.sin(phi),u=x+r*nx,v=y+r*ny
   const q=ring.at(-1),t=q?q.t+Math.hypot(u-q.u,v-q.v):0
   ring.push({u,v,nx,ny,t})
  }
 }
 return ring
}
/** p is the front at the middle. The radius applies to the profile,
 * depth projects inward, lip sets the chamfer across the shoulder. */
export function formed(b:Model,p:Vec,w:number,h:number,depth:number,radius:number,lip:number,front:Paint,edge:Paint=front,steps=2){
 const radiusLimit=Math.min(w,h)*.496
 const r=Math.min(radius,radiusLimit)
 const cut=Math.min(lip,r*.84,depth*.87)
 if(!(depth>0&&r>0&&cut>0))throw Error('Invalid sheet return on '+b.name)
 const ring=rim(w,h,r,steps),count=ring.length
 const {s,style}=b.patchData(front)
 const wall=b.patchData(edge)
 if(s!==wall.s)throw Error('Stamping sides must share a render pass')
 const z=p[2],fn=b.frame.n
 const f=b.frame.world(p),fx=b.frame.u,fy=b.frame.v
 const dim=front.repeat,u0=(f[0]*fx[0]+f[1]*fx[1]+f[2]*fx[2])*dim+.372,v0=-(f[0]*fy[0]+f[1]*fy[1]+f[2]*fy[2])*dim+.628
 const rWidth=w-2*cut,rHeight=h-2*cut,core=w-2*r
 const ratio=style.textureAspect??1
 const [U,V,W,H]=front.uv??(front.local?[0,0,1,1]:[
  u0-Math.floor(u0)-rWidth*dim*.5,v0-Math.floor(v0*ratio)/ratio-rHeight*dim*.5,rWidth*dim,rHeight*dim
 ])
 // Give broad flat stock its own lighting chart. The two short end caps
 // still use the exact tangent coordinates and UVs of that central face.
 const chart=core*rHeight>.008&&Math.min(core,rHeight)>=.036&&b.quality>0
 if(chart){
  const m:Paint=front.local||front.uv?{...front,uv:[U+(r-cut)*W/rWidth,V,core*W/rWidth,H]}:front
  b.face(p,core,rHeight,m)
 }
 const first=s.vertices
 s.reserve(4*(count+1)+1,count*15)
 if(!chart)s.put(f,fn,U+W*.5,V+H*.5,style)
 // Split the perimeter UV at the last straight run. Otherwise one short
 // stretch of edge replays the entire preceding circumference backwards.
 const start=ring[0],last=ring[count-1]
 ring.push({...start,t:last.t+Math.hypot(start.u-last.u,start.v-last.v)})
 for(const q of ring){
  const x=q.u-cut*q.nx,y=q.v-cut*q.ny
  const u=U+W*(.5+x/rWidth),v=V+H*(.5-y/rHeight)
  const point=b.frame.world([p[0]+x,p[1]+y,z])
  const tangent=b.frame.axis([q.nx,q.ny,0])
  const shoulder=b.frame.axis(unit([q.nx,q.ny,.25]))
  s.put(point,fn,u,v,style)
  s.put(point,fn,q.t*edge.repeat,0,wall.style)
  s.put(b.frame.world([p[0]+q.u,p[1]+q.v,z-cut]),shoulder,q.t*edge.repeat,cut*edge.repeat,wall.style)
  s.put(b.frame.world([p[0]+q.u,p[1]+q.v,z-depth]),tangent,q.t*edge.repeat,depth*edge.repeat,wall.style)
 }
 if(chart)for(const k of [1,3]){
  const index=(j:number)=>first+4*((k*(steps+1)+j)%count)
  for(let i=1;i<=2*steps;i++)s.tri(index(0),index(i),index(i+1))
 }
 for(let j=0;j<count;j++){
  const i=first+Number(!chart)+j*4,n=i+4
  if(!chart)s.tri(first,i,n)
  s.quad(i+1,i+2,n+2,n+1)
  s.quad(i+2,i+3,n+3,n+2)
 }
}
