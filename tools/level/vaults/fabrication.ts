/** Sweep a section around four bend centres. Local +Z is the front of
 * the tool, with XY the opening. Each point is [bend radius, projection].
 * A fold can turn back on itself for double walls, rolled lips or gaskets.
 * The same tangent at either end of each arc keeps the long faces planar.
 */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import type {Paint} from '../material.ts'
import {nZ,Z,unit,dot,len,sub,offset,two,add,mul,tri} from '../frame.ts'

type Point=[number,number]

/** Allocate arc samples by accumulated turning and chord error. A
 * nearly straight jacket takes only a few steps, preserving the budget
 * for the tight turns out of the boot and into the vertical wireway. */
export function flex(a:Vec,b:Vec,c:Vec,d:Vec,tolerance=.00047){
 const n=36,ab=sub(b,a),bc=sub(c,b),cd=sub(d,c)
 const weights=[0]
 let previous=unit(ab),cost=0
 for(let j=1;j<=n;j++){
  const t=j/n,u=1-t,v=tri(ab,bc,cd,[u*u,2*u*t,t*t])
  const tangent=unit(v)
  const angle=Math.acos(Math.min(1,dot(tangent,previous)))
  const rise=Math.sqrt(angle*len(v)*3/(n*8*tolerance))
  cost+=Math.max(angle/.234,rise,.073)
  previous=tangent
  weights.push(cost)
 }
 const steps=Math.ceil(cost),path=[a]
 let i=1
 for(let j=1;j<steps;j++){
  const w=cost*j/steps
  while(i<n&&weights[i]<w)i++
  const t=(i-1+(w-weights[i-1])/(weights[i]-weights[i-1]))/n,u=1-t
  path.push(add(tri(a,b,c,[u*u*u,3*t*u*u,3*t*t*u]),mul(d,t*t*t)))
 }
 path.push(d)
 return path
}

/** Bends on orthogonal runs, parameterised by the tooling centreline.
 * Each arc has the specified radius at both ends and throughout the bend.
 * A short first or last straight can terminate inside its supporting boot. */
export function elbows(path:Vec[],r:number,steps=9){
 const out:Vec[]=[path[0]]
 for(let j=1;j<path.length-1;j++){
  const p=path[j],a=sub(path[j-1],p),c=sub(path[j+1],p)
  const u=unit(a),v=unit(c)
  if(Math.abs(dot(u,v))>.00001||len(a)<=r*(j===1?1:2)||len(c)<=r*(j===path.length-2?1:2))throw Error('Invalid elbow')
  const center=offset(offset(p,u,r),v,r)
  for(let i=0;i<=steps;i++){
   const theta=i*Math.PI/(2*steps)
   out.push(two(center,u,-r*Math.sin(theta),v,-r*Math.cos(theta)))
  }
 }
 out.push(path[path.length-1])
 return out
}
export function form(b:Model,p:Vec,spanX:number,spanY:number,section:Point[],m:Paint,caps=false,steps=5,front?:Paint){
 if(m.local||section.length<2||spanX<0||spanY<0||section.some(([r])=>r<=0))throw Error('Invalid formed surface '+b.name)
 const {s,style}=b.patchData(m)
 const x=.5*spanX,y=.5*spanY,L=(steps+1)*4
 const [ox,oy,oz]=p
 const U=m.repeat,base=b.frame.world(p)
 const u0=(.5+(base[0]*.35+base[1]+base[2]*.21)*U)%1
 const v0=(.5+(base[2]*.47-base[0]*.77)*U)%(9/16)
 // Normalized flat stock length at the neutral bend, including the lap
 // along the last straight. Vertices at that seam carry different UVs.
 const radii=section.map(([r])=>r)
 const r0=Math.sqrt(Math.min(...radii)*Math.max(...radii))
 const perimeter:{a:number,c:number,n:number,t:number,u:number}[]=[]
 let u=0
 for(let j=0;j<4;j++){
  const a=j===0||j===3?x:-x,c=j<2?y:-y
  for(let i=0;i<=steps;i++){
   const theta=(j+i/steps)*Math.PI*.5
   perimeter.push({a,c,n:Math.cos(theta),t:Math.sin(theta),u:u0+u*U})
   if(i<steps)u+=r0*Math.PI*.5/steps
  }
  u+=j%2?spanY:spanX
 }
 perimeter.push({...perimeter[0],u:u0+u*U})
 s.reserve(section.length*(L+1)+(caps?2*(L+1):0),6*L*(section.length+(caps?1:-1)))
 let v=v0
 for(let i=0;i<section.length;i++){
  const [r,z]=section[i]
  if(i){
   const [r1,z1]=section[i-1]
   const dr=r-r1,dz=z-z1
   const l=Math.hypot(dr,dz)
   if(l<1e-6)throw Error('Zero thickness return '+b.name)
   v-=U*l
  }
  const [ra,za]=section[Math.max(0,i-1)],[rb,zb]=section[Math.min(section.length-1,i+1)]
  const k=s.vertices
  for(const {a,c,n,t,u} of perimeter){
   const normal=b.frame.axis(unit([n*(zb-za),t*(zb-za),ra-rb]))
   s.put(b.frame.world([ox+a+n*r,oy+c+t*r,oz+z]),normal,u,v,style)
  }
  if(i)for(let j=0;j<L;j++)s.quad(k-L-1+j,k-L+j,k+1+j,k+j)
 }
 if(!caps)return
 for(const side of [-1,1]){
  const [r,z]=side>0?section.at(-1)!:section[0]
  const N=b.frame.axis(side>0?Z:nZ)
  const film=side>0?front:undefined
  const [left,top,w,h]=film?.uv??[0,0,1,1]
  const material=film?b.patchData(film):undefined
  if(material&&material.s!==s)throw Error('Mixed coatings on formed sheet')
  const color=material?.style??style
  const mu=film?left+w*.5:u0,mv=film?top+h*.5:v0
  const du=film?w/(spanX+2*r):U,dv=film?h/(spanY+2*r):U
  const put=(a:number,c:number,phase=0)=>s.put(b.frame.world([ox+a,oy+c,oz+z]),N,mu+du*a-phase,mv-dv*c,color)
  const triangle=(a:number,c:number,d:number)=>side>0?s.tri(a,c,d):s.tri(a,d,c)
  const k=s.vertices
  if(spanX*spanY>.008&&b.actorID===undefined&&b.quality>0&&m.mode==='surface'&&!m.emit){
   // Broad flat spans need a rectangular lightmap chart. A single
   // central fan interpolates a different irradiance gradient from each
   // corner and makes a diagonal cross on otherwise level metalwork.
   const topY=y+r
   s.reserve(L+8,(L+2)*3)
   put(-x*side,-topY)
   put(x*side,-topY)
   put(x*side,topY)
   put(-x*side,topY)
   s.quad(k,k+1,k+2,k+3)
   // Give each quarter-round its own centre, with a straight return
   // in between. Keeping the tiny corners out of the long central fan
   // preserves the metric UVs in half precision at both ends of a desk.
   for(const start of [steps+1,3*(steps+1)]){
    const root=s.vertices
    const shift=film?0:Math.round(mu+du*perimeter[start].a)
    for(let end=0;end<2;end++){
     const origin=s.vertices,at=start+end*(steps+1)
     const corner=perimeter[at%L]
     put(corner.a,corner.c,shift)
     for(let i=0;i<=steps;i++){
      const {a,c,n,t}=perimeter[(at+i)%L]
      put(a+n*r,c+t*r,shift)
      if(i)triangle(origin,origin+i,origin+i+1)
     }
    }
    const far=root+steps+2
    triangle(root,far-1,far+1)
    triangle(root,far+1,far)
   }
   // One irradiance field across both shoulders and the centre.
   // Keep each sealed UV island for material precision, including the
   // opposite winding on the back face.
   s.charts.push({v:k,p:b.frame.world([ox,oy,oz+z]),
    u:b.frame.axis([(spanX+2*r)*side,0,0]),t:b.frame.axis([0,2*topY,0]),
    density:b.quality,patch:Uint32Array.from({length:s.vertices-k},(_,i)=>i+k)})
  }else{
   put(0,0)
   for(let i=0;i<L;i++){
    const {a,c,n,t}=perimeter[i]
    put(a+n*r,c+t*r)
    triangle(k,k+1+i,k+1+(i+1)%L)
   }
  }
 }
}
