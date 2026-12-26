/** Profiled pushbuttons in the local XY plane. The front faces +Z.
 * Lands, returns, recessed lenses and the face share their edge samples.
 * Arc length controls the texture scale through the highlight on the roll. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {Z} from '../frame.ts'
import * as M from '../material.ts'

type Outline={width:number,height:number,radius:number,y:number,x?:number}
type Edge={x:number,y:number,nx:number,ny:number}
type Round={shape:Outline,z:number,radial:number,axial:number,unroll?:number}
type Window=Outline&{depth:number,bevel:number,lens:M.Paint,lining:M.Paint}
type Options={sides?:number,rolls?:number,draft?:number,photo?:M.Paint,holes?:Window[]}
const quarter=Math.PI/2
// A submillimetre grip needs fewer stations than the outer shoulder.
const slotSteps=(n:number,hole:Window)=>Math.min(n,Math.max(3,Math.ceil(Math.sqrt(hole.radius*18000))))
const inset=(s:Outline,d:number)=>({...s,width:s.width-2*d,height:s.height-2*d,radius:s.radius-d})

/** Corners stay truly circular on long and narrow controls. Separate
 * straight spans keep the indicator slots from turning into ellipses. */
function loop(s:Outline,n:number,top=true,bottom=true):Edge[]{
 const out:Edge[]=[]
 for(let c=0;c<4;c++){
  const sx=c<2?1:-1,sy=c===0||c===3?-1:1
  const r=(sy>0?top:bottom)?s.radius:0
  for(let j=0;j<=n;j++){
   const a=(c-1+j/n)*quarter
   const nx=Math.cos(a),ny=Math.sin(a)
   out.push({x:(s.x??0)+sx*(s.width*.5-r)+r*nx,y:s.y+sy*(s.height*.5-r)+r*ny,nx,ny})
  }
 }
 return out
}

// The cap and its roll share a planar registration. Face wear varies
// with placement, while a photographed legend keeps its authored crop.
function origin(b:Model){
 const [a,c,d]=b.frame.p
 return [.062+.072*Math.sin(39*a+12*c+6*d),.039+.061*Math.cos(63*d+7*a)]
}

/** The skirt texture follows a continuous unfolded band. Normals
 * are analytic even across a long flat end wall. */
function band(b:Model,n:number,rows:Round[],m:M.Paint){
 const {s,style}=b.patchData(m),l=4*(n+1)
 s.reserve((l+1)*rows.length,6*l*(rows.length-1))
 const [u,v]=origin(b)
 const guide=loop(rows[Math.floor(rows.length/2)].shape,n)
 const arcs=[0]
 for(let k=1;k<=l;k++){
  const pt=guide[k%l],last=guide[k-1]
  arcs.push(arcs[k-1]+Math.hypot(pt.x-last.x,pt.y-last.y))
 }
 let prev:Round|undefined,travel=0
 for(const row of rows){
  if(prev)travel+=Math.hypot(prev.z-row.z,(prev.shape.width-row.shape.width)*.5)
  const points=loop(row.shape,n),start=s.vertices
  for(let k=0;k<=l;k++){
   const {x,y,nx,ny}=points[k%l]
   const normal=b.frame.axis([nx*row.radial,ny*row.radial,row.axial])
   const unroll=row.unroll
   const U=unroll===undefined?.019+arcs[k]*m.repeat:u+(x+unroll*nx)*m.repeat
   const V=unroll===undefined?.017+travel*m.repeat:v-(y+unroll*ny)*m.repeat
   s.put(b.frame.world([x,y,row.z]),normal,U,V,style)
   if(k&&prev){
    const i=start+k
    s.quad(i-l-2,i-l-1,i,i-1)
   }
  }
  prev=row
 }
}

/** Mesh each strip of material between openings. An actual return hides
 * the edges of the lens, including at shallow angles. */
function plate(b:Model,n:number,shape:Outline,z:number,m:M.Paint,holes:Window[]=[],photo=false){
 const {s,style}=b.patchData(m),l=4*(n+1),normal=b.frame.axis(Z)
 const [left,up,w,h]=m.uv??[0,0,1,1]
 const [u,v]=origin(b)
 const put=(x:number,y:number)=>{
  const i=s.vertices
  s.put(b.frame.world([x,y,z]),normal,
   photo?left+w*(.5+x/shape.width):u+x*m.repeat,
   photo?up+h*(.5-(y-shape.y)/shape.height):v-y*m.repeat,style)
  return i
 }
 const X=shape.width*.5-shape.radius,Y=shape.height*.5-shape.radius
 if(!holes.length&&X*Y>.002&&m.mode==='surface'&&!m.emit&&b.quality>0&&b.actorID===undefined){
  // Keep the selector panel on a rectangular lighting chart. A central
  // fan would smear the shadow of the middle switch out to every corner.
  s.reserve(l+8,3*(l+6))
  const corners=()=>[put(-X,-Y),put(X,-Y),put(X,Y),put(-X,Y)]
  const [a,c,d,e]=corners()
  s.quad(a,c,d,e)
  s.charts.push({v:a,p:b.frame.world([0,0,z]),u:b.frame.axis([2*X,0,0]),t:b.frame.axis([0,2*Y,0]),density:b.quality})
  const hubs=corners(),first=s.vertices
  for(const p of loop(shape,n))put(p.x,p.y)
  for(let i=0;i<4;i++){
   const hub=hubs[(i+1)%4],start=first+i*(n+1)
   for(let j=0;j<n;j++)s.tri(hub,start+j,start+j+1)
   s.quad(hub,start+n,first+(i+1)%4*(n+1),hubs[(i+2)%4])
  }
  return
 }
 if(!holes.length){
  s.reserve(l+1,3*l)
  const center=put(shape.x??0,shape.y)
  for(const p of loop(shape,n))put(p.x,p.y)
  for(let i=0;i<l;i++)s.tri(center,center+1+i,center+1+(i+1)%l)
  return
 }
 let lower=-shape.height/2
 for(const [k,hole] of holes.entries()){
  const next=holes[k+1]
  const upper=next?(hole.y+.5*hole.height+next.y-.5*next.height)/2:shape.height/2
  const outline=loop({...shape,height:upper-lower,y:(upper+lower)/2},n,!next,k===0)
  s.reserve(2*l,l*6)
  const outer:number[]=[],inner:number[]=[]
  for(const p of outline){
   const last=outline[outer.length-1]
   outer.push(last&&last.x===p.x&&last.y===p.y?outer[outer.length-1]:put(p.x,p.y))
  }
  const steps=slotSteps(n,hole)
  const bore=loop(hole,steps).map(p=>put(p.x,p.y))
  for(let corner=0;corner<4;corner++)for(let j=0;j<=n;j++)
   inner.push(bore[corner*(steps+1)+Math.round(j*steps/n)])
  for(let j=0;j<l;j++){
   const t=(j+1)%l
   if(outer[j]!==outer[t])s.tri(outer[j],outer[t],inner[t])
   if(inner[t]!==inner[j])s.tri(inner[t],inner[j],outer[j])
  }
  lower=upper
 }
}

function pocket(b:Model,n:number,slot:Window,z:number){
 const bevel=slot.bevel
 const rows:Round[]=[]
 const slices=bevel>.00033?4:2
 for(let k=0;k<=slices;k++){
  const a=k/slices*quarter
  rows.push({shape:inset(slot,bevel*Math.sin(a)),z:z-bevel*(1-Math.cos(a)),radial:-Math.sin(a),axial:Math.cos(a)})
 }
 const inside=inset(slot,bevel)
 if(slot.depth>bevel+.00002)rows.push({shape:inside,z:z-slot.depth,radial:-1,axial:0})
 band(b,n,rows,slot.lining)
 plate(b,n,inside,z-slot.depth,slot.lens)
}

/** A slight mould draft below the quarter-round shoulder. The open
 * underside seats on the switch body or a captured rubber flange. */
export function push(b:Model,p:Vec,size:Vec,radius:number,roll:number,resin:M.Paint,options:Options={}){
 const [width,height,d]=size
 const {sides=5,rolls=4,draft=0,photo,holes=[]}=options
 const foot={width,height,radius,y:0},shoulder=inset(foot,draft)
 const face=inset(shoulder,roll)
 if(face.radius<=0||radius*2>=Math.min(width,height)||roll>=d)throw Error('Invalid key profile')
 b.at(p,0,()=>{
  const slope=Math.atan2(draft,d-roll)
  band(b,sides,[
   {shape:foot,z:-d/2,radial:Math.cos(slope),axial:Math.sin(slope)},
   {shape:shoulder,z:d/2-roll,radial:Math.cos(slope),axial:Math.sin(slope)}
  ],resin)
  const rows:Round[]=[]
  for(let j=0;j<=rolls;j++){
   const a=j/rolls*quarter
   const normal=a+slope*(1-j/rolls)
   const unroll=roll*(quarter-a-Math.cos(a))
   rows.push({shape:inset(shoulder,roll*(1-Math.cos(a))),z:d/2-roll*(1-Math.sin(a)),radial:Math.cos(normal),axial:Math.sin(normal),unroll})
  }
  band(b,sides,rows,resin)
  plate(b,sides,face,d/2,photo??resin,holes,!!photo)
  for(const slot of holes)pocket(b,slotSteps(sides,slot),slot,d/2)
 })
}

const smoke=M.surface('#343b3f',.234,.048,'plexi')
const reveal=M.surface('#1a1716',.582,.014,'rubberBoot')
const elastomer=M.surface('#29282a',.627,.008,'rubberBoot')
const keyEdge=M.surface('#ada083',.52,.009,'keycap')

export function lightSlot(y:number,width:number,height:number,lens=smoke):Window{
 return {width,height,radius:height*.458,y,depth:height*.193,bevel:height*.108,lens,lining:reveal}
}

/** Three shallow moulded grip grooves. They catch the same light as
 * the cap surface and have no separate print or raised adhesive decal. */
export function gripMarks():Window[]{
 return [0,1,2].map(i=>({width:.0224,height:.00124,radius:.00058,
  y:-.0253+.0023*i,depth:.00028,bevel:.00024,lens:keyEdge,lining:keyEdge}))
}

/** A raised elastomer gasket with a dark rolled inner wall. The panel
 * below stays visible in the small gap around the key skirt. */
export function bezel(b:Model,p:Vec,size:Vec,r:number,wall:number,sides=6){
 const [width,height,d]=size
 const shape={width,height,radius:r,y:0}
 const lip=Math.min(wall*.42,d*.34),rolls=lip<.00046?2:3
 b.at(p,0,()=>{
  const rows:Round[]=[{shape,z:-d/2,radial:1,axial:0}]
  for(let k=0;k<=rolls;k++){
   const a=k/rolls*quarter
   rows.push({shape:inset(shape,lip*(1-Math.cos(a))),z:d/2-lip*(1-Math.sin(a)),radial:Math.cos(a),axial:Math.sin(a)})
  }
  for(let k=0;k<=rolls;k++){
   const a=k/rolls*quarter
   rows.push({shape:inset(shape,wall-lip*(1-Math.sin(a))),z:d/2-lip*(1-Math.cos(a)),radial:-Math.sin(a),axial:Math.cos(a)})
  }
  rows.push({shape:inset(shape,wall),z:-d/2,radial:-1,axial:0})
  band(b,sides,rows,elastomer)
 })
}

