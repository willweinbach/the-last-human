/** Rolled and moulded objects. The outline radius is independent of the lip
 * radius, so a thin lid can still have a generous corner and a crisp reveal. */
import type {Vec} from '../../../shared/site.ts'
import {lightRings,type Model} from '../geometry.ts'
import type {Paint} from '../material.ts'
import {stock} from '../suspension/metal.ts'
import {O,TAU,basis,sub,len,unit,mul,offset,two} from '../frame.ts'

type Turned={
 top?:Paint
 steps?:number
 facets?:number
 omitBottom?:boolean
 /** A pair of butted blanks can have one eased end and one broad return. */
 end?:number
 longitudinal?:boolean
 seed?:number
}
type Rim={x:number;z:number;nx:number;nz:number;arc:number;radius:number}

/** XZ footprint is read in the local work plane (+Y up, +Z toward viewer).
 * Assigning a photograph to the cap keeps UVs cropped to the moulded perimeter. */
export function form(b:Model,p:Vec,d:Vec,m:Paint,radius:number,lip:number,opt:Turned={}){
 const [w,h,l]=d,corner=Math.min(radius,w*.499,l*.499)
 const r=Math.min(lip,corner*.95,h*.498),a=w*.5-corner,c=l*.5-corner
 if(!(r>0&&a>0&&c>0))throw Error('Degenerate moulded stock '+d)
 const count=opt.steps??5,steps=opt.facets??3
 const inner=Math.min(corner,r+.00042)
 const left=opt.end===1?inner:corner,right=opt.end===-1?inner:corner
 const ring:Rim[]=[]
 const corners:{start:number;count:number}[]=[]
 for(let j=0;j<4;j++){
  const side=j===0||j===3?1:-1,rad=side===1?right:left
  // At a butt joint the radius is only a few mm. Bound the chord error
  // below 55 microns and reserve the long return's sample count for its bend.
  const n=rad===corner?count:Math.min(count,Math.max(4,Math.ceil(Math.PI/(4*Math.acos(1-.000055/rad)))))
  corners.push({start:ring.length,count:n})
  for(let i=0;i<=n;i++){
   const t=(j+i/n)*TAU/4,nx=Math.cos(t),nz=Math.sin(t)
   const x=side*(w*.5-rad),z=(j<2?1:-1)*(l*.5-rad)
   const prev=ring.at(-1)
   const arc=prev?prev.arc+(i?rad*TAU/(4*n):Math.hypot(x+rad*nx-prev.x-prev.radius*prev.nx,z+rad*nz-prev.z-prev.radius*prev.nz)):0
   ring.push({x,z,nx,nz,arc,radius:rad})
  }
 }
 const N=ring.length
 ring.push({...ring[0],arc:ring.at(-1)!.arc+l-2*right})
 b.at(p,0,()=>{
  const {s,style}=stock(b,m)
  const full=ring[N].arc,phase=(p[0]*.373+p[2]*.157+.029+(opt.seed??0))*m.repeat
  const perimeter=h-2*r+r*Math.PI
  // Half precision cannot resolve the chamfer at large absolute phase values.
  // Shift by whole UV periods, preserving the original grain offset and scale.
  const scale=style.textureAspect??1
  // A long sill can span ten image periods. Unwrap its straight sections
  // and bends separately. Both copies of a tangent share a position and normal.
  const spans:[number,number][]=[]
  if(!m.local&&(opt.end||full*m.repeat>2)){
   for(let i=0;i<4;i++){
    const {start:k,count}=corners[i]
    spans.push([k,k+count],[k+count,k+count+1])
   }
  }else spans.push([0,N])
  // The smooth rolls at both ends can be hidden under a pivot or a
  // collar. Subdivide only the straight section. Retain the original
  // arc length for UVs so the painted steel does not jump at the join.
  const body=h-2*r
  const rows=m.mode==='surface'&&!m.emit?Math.max(1,Math.ceil(body/b.lightPitch)):1
  const last=2*steps+rows
  s.reserve((N+spans.length)*(last+1),N*last*6)
  for(const [start,end] of spans){
   const center=(ring[start].arc+ring[end].arc)*.5,stride=end-start+1
   const A=s.vertices
   const shiftU=Math.round(phase+(opt.longitudinal?perimeter*.5:center)*m.repeat)
   const shiftV=Math.round((1-(opt.longitudinal?phase+center:perimeter*.5)*m.repeat)*scale)/scale
   if(rows>1)s.lightingRuns.push([A+steps*stride,stride,rows+1])
   for(let j=0;j<=last;j++){
    const axis=Math.min(1,Math.max(0,(j-steps)/rows))
    const angle=(j-steps-axis*rows)*Math.PI/(2*steps)
    const y=(axis-.5)*body+r*Math.sin(angle)
    const travel=r*(angle+Math.PI*.5)+body*axis
    for(let i=start;i<=end;i++){
     const {x,z,nx,nz,arc,radius}=ring[i],t=radius-r+r*Math.cos(angle)
     const pos:Vec=[x+nx*t,y,z+nz*t]
     const n:Vec=[Math.cos(angle)*nx,Math.sin(angle),Math.cos(angle)*nz]
     const u=m.local?arc/full:(opt.longitudinal?travel:arc)*m.repeat+phase-shiftU
     const v=m.local?1-travel/perimeter:1-(opt.longitudinal?arc+phase:travel)*m.repeat-shiftV
     s.put(b.frame.world(pos),b.frame.axis(n),u,v,style)
     if(i!==start&&j){
      const k=A+j*stride+i-start
      s.quad(k-stride-1,k-1,k,k-stride)
     }
    }
   }
  }
  for(const dir of [-1,1]){
   if(dir===-1&&opt.omitBottom)continue
   const cap=dir===1&&opt.top?opt.top:m
   const {s,style}=stock(b,cap)
   const start=s.vertices,n=b.frame.axis([0,dir,0]),y=dir*h*.5
   const [u0,v0,sx,sy]=cap.uv??[0,0,1,1]
   const ratio=style.textureAspect??1
   let uShift=0,vShift=0
   function centerCap(x:number,z:number){
    uShift=Math.round((p[0]+x)*cap.repeat+.23)
    vShift=Math.round(((p[2]+z)*cap.repeat+.37)*ratio)/ratio
   }
   centerCap(0,0)
   const U=(x:number)=>cap.local?u0+sx*(x/w+.5):(x+p[0])*cap.repeat+.23-uShift
   const V=(z:number)=>cap.local?v0+sy*(z/l+.5):(z+p[2])*cap.repeat+.37-vShift
   function point(x:number,z:number){
    s.put(b.frame.world([x,y,z]),n,U(x),V(z),style)
   }
   // On large faces preserve the room's light map right up to the tangent
   // points, with the same texture coordinates around the ends of the blank.
   if(w*l>.014||opt.end){
    function plane(x0:number,x1:number,depth:number){
     if(x1-x0<.00001||depth<.00001)return
     centerCap((x0+x1)*.5,0)
     const v0=V(-dir*depth*.5),v1=V(dir*depth*.5)
     b.plane([(x0+x1)*.5,y,0],[x1-x0,0,0],[0,0,-dir*depth],
      {...cap,uv:[U(x0),v0,U(x1)-U(x0),v1-v0]})
    }
    plane(-w*.5+left,w*.5-right,l-2*r)
    plane(-w*.5+r,-w*.5+left,l-2*left)
    plane(w*.5-right,w*.5-r,l-2*right)
    s.reserve(N+4,N*3)
    for(let j=0;j<4;j++){
     const {start:k,count}=corners[j],A=s.vertices
     centerCap(ring[k].x,ring[k].z)
     point(ring[k].x,ring[k].z)
     for(let i=k;i<=k+count;i++){
      const {x,z,nx,nz,radius}=ring[i]
      point(x+(radius-r)*nx,z+(radius-r)*nz)
      if(i===k)continue
      const d=s.vertices-1
      if(dir===1)s.tri(A,d,d-1)
      else s.tri(A,d-1,d)
     }
    }
    continue
   }
   s.reserve(N+1,N*3)
   point(0,0)
   for(let k=0;k<N;k++){
    const {x,z,nx,nz}=ring[k]
    point(x+(corner-r)*nx,z+(corner-r)*nz)
    const a=start+k+1,d=start+(k+1)%N+1
    if(dir===1)s.tri(start,d,a)
    else s.tri(start,a,d)
   }
  }
 })
}

/** A turned part with a wide shoulder needs the sloping distance along its
 * profile. Centre both axes within the packed UV range and start at a different
 * part of the source for each fitting. Use only for scanned, repeating stock. */
export function turned(b:Model,a:Vec,z:Vec,profile:[number,number][],m:Paint,n:number,caps=true,headRings=0){
 const d=sub(z,a),length=len(d),axis=unit(d),[U,V]=basis(axis)
 const {s,style}=stock(b,m)
 if(!headRings&&length>b.lightPitch&&m.mode==='surface'&&!m.emit){
  profile=lightRings(profile,length,b.lightPitch)
  s.lightingRuns.push([s.vertices,n+1,profile.length])
 }
 const travel=[0]
 for(let j=1;j<profile.length;j++){
  const [prev,r0]=profile[j-1],[t,r1]=profile[j]
  travel.push(travel[j-1]+Math.hypot((t-prev)*length,r1-r0))
 }
 const P=b.frame.world(a),period=style.textureAspect??1
 const span=TAU*Math.max(...profile.map(p=>p[1]))*m.repeat
 const width=span>2.5?Math.round(span):span
 const phaseX=P[0]*.436+P[1]*.292+P[2]*.252
 const phaseY=P[0]*.237+P[1]*.617-P[2]*.448
 const u0=phaseX-Math.round(phaseX+width*.5)
 const v0=phaseY-Math.round((phaseY-travel.at(-1)!*m.repeat*.5)*period)/period
 // A vessel with dished ends can be unwrapped at its retaining bands.
 // Share the profile derivative across the three charts for smooth normals.
 const last=profile.length-1
 const zones=headRings?[[0,headRings,-1],[headRings,last-headRings,0],[last-headRings,last,1]]:[[0,last,0]]
 s.reserve((profile.length+zones.length-1)*(n+1),last*n*6)
 for(const [first,end,head] of zones)for(let k=first;k<=end;k++){
  const [t,r]=profile[k],origin=offset(a,d,t)
  const [t0,r0]=profile[Math.max(k-1,0)],[t1,r1]=profile[Math.min(k+1,profile.length-1)]
  const slope=(r0-r1)/((t1-t0)*length)
  for(let i=0;i<=n;i++){
   const theta=TAU*i/n
   const out=two(O,U,Math.cos(theta),V,Math.sin(theta))
   const normal=unit(offset(out,axis,slope))
   let u=u0+width*i/n,v=v0-travel[k]*m.repeat
   if(head){
    const radius=(head<0?profile[0][1]+travel[k]:profile[last][1]+travel[last]-travel[k])*m.repeat
    u=phaseX%1+radius*Math.cos(theta)
    v=phaseY%1-head*radius*Math.sin(theta)
   }
   const j=s.vertices
   s.put(b.frame.world(offset(origin,out,r)),b.frame.axis(normal),u,v,style)
   if(i&&k>first){
    s.quad(j-n-2,j-n-1,j,j-1)
   }
  }
 }
 if(caps){
  b.disc(a,mul(axis,-1),profile[0][1],m,n)
  b.disc(z,axis,profile.at(-1)![1],m,n)
 }
}
