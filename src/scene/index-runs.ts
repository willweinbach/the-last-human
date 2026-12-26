import type {Batch} from '../../shared/level.ts'
import {gates,type Gate,type Room} from '../../shared/site.ts'
import type {Bundle} from './assets.ts'

type Mesh=Pick<Bundle,'vertices'|'indices'>
type Group={data:Batch;parts:Float64Array;packed?:Packed}
type Piece={start:number;end:number;layout:Int32Array;offset:number}
type Lane={axis:0|2;center:number;width:number;anchor:number;direction:number}
export type Packed={layout:Int32Array;lane?:Lane}
export type Pages={indices:Uint16Array;bases:number[]}

// One base-vertex page number and four optional (first,count) pairs per
// original piece. The untouched stream always remains at its original offset.
export const runStride=9
// The apron lies 180 mm below the lobby. Its planar reflection shifts
// twice that far, including the reflected eye used for backface bounds.
export const apronShift=.36
// The portico and its top landing share the internal floor elevation.
// Only detached exterior groups stand completely beyond the threshold.
export function onApron(b:Batch){
 return b.actor===undefined&&b.mode==='surface'&&b.room==='lobby'&&b.bounds[0][2]>23
}
const far=26,low=1.43,high=1.89,reach=2.35,clearance=.08,minAltitude=.00012
const doors:Partial<Record<Room,Gate>>={
 lobby:gates.airlock,ops:gates.dispatch,staff:gates.office,archive:gates.records,
 compute:gates.network,plant:gates.utility
}

function corridor(room:Room,p:Float64Array):Lane{
 const gate=doors[room],axis=gate?.axis==='x'?0:2
 const center=gate?(axis===0?gate.z:gate.x):0
 const direction=gate?(gate.low===room?1:-1):0
 const width=gate?gate.width*.43:.95
 // The weighted centre chooses where to change streams. It is never
 // used as an approximation of a triangle's position or orientation.
 let sum=0,weight=0
 for(let j=0;j<p.length;j+=8){
  sum+=(p[j+axis]+p[j+axis+3])*.5*p[j+7];weight+=p[j+7]
 }
 return {axis,center,direction,width,anchor:sum/weight}
}
export function sector(l:Lane,x:number,y:number,z:number,reflected:boolean){
 const side=l.axis===2?x:z,depth=l.axis===2?z:x
 if(!(Math.abs(side-l.center)<=l.width&&y>=low&&y<=high&&Math.abs(depth)<=far))return 0
 if(l.direction>=0&&depth>=l.anchor+reach)return reflected?5:1
 if(l.direction<=0&&depth<=l.anchor-reach)return reflected?7:3
 return 0
}

// For a stationary CCW triangle, dot((B-A)x(C-A),eye-A) < 0 means
// back-facing. Maximize that affine expression over an entire eye box.
// Reflection reverses Y and GL front-face together. The reflected eye
// therefore uses a second box below the floor. Oblique clipping leaves
// XY unchanged. Keep thin and nearly edge-on faces for numerical safety.
function classify(b:Mesh,p:Float32Array,masks:Uint8Array,g:Group){
 const {indices:ix,vertices:v}=b,{data,parts}=g
 const {layout,lane}=g.packed!
 if(!lane)return 0
 const {axis,center,width,anchor,direction}=lane
 const shift=onApron(data)?apronShift:0
 const omit=new Int32Array(4)
 for(let j=data.first,end=j+data.count;j<end;j+=3){
  const i0=ix[j]*8,i1=ix[j+1]*8,i2=ix[j+2]*8
  // site.vert displaces the floor joints in XZ.
  if(v[i0*4+31]<8||v[i1*4+31]<8||v[i2*4+31]<8)continue
  const x=p[i0],y=p[i0+1],z=p[i0+2]
  const ux=p[i1]-x,uy=p[i1+1]-y,uz=p[i1+2]-z
  const vx=p[i2]-x,vy=p[i2+1]-y,vz=p[i2+2]-z
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
  const n2=nx*nx+ny*ny+nz*nz
  const l2=Math.max(ux*ux+uy*uy+uz*uz,vx*vx+vy*vy+vz*vz,
   (ux-vx)**2+(uy-vy)**2+(uz-vz)**2)
  if(n2<=minAltitude**2*l2)continue
  const axial=axis===2?nz:nx,side=axis===2?nx:nz,pos=axis===2?z:x
  const common=Math.abs(side)*width+side*(center-(axis===2?x:z))-ny*y+clearance*Math.sqrt(n2)
  const primary=common+ny*(ny>0?high:low),mirror=common-ny*((ny<0?high:low)+shift)
  const plus=axial*((axial>0?far:anchor+reach)-pos)
  const minus=axial*((axial<0?-far:anchor-reach)-pos)
  let mask=0
  if(primary+plus<0){mask|=1;omit[0]+=3}
  if(primary+minus<0){mask|=2;omit[1]+=3}
  if(mirror+plus<0){mask|=4;omit[2]+=3}
  if(mirror+minus<0){mask|=8;omit[3]+=3}
  masks[j/3]=mask
 }
 let size=0
 for(let i=0;i<4;i++){
  const sign=i%2?-1:1
  if((direction&&sign!==direction)||sign*anchor+reach>far)continue
  if(omit[i]<data.count*.13)continue
  layout[1+2*i]=1
  size+=data.count-omit[i]
 }
 return size
}

export function packRuns(b:Mesh,groups:Group[][]):Pages|undefined{
 const all=groups.flat().sort((a,c)=>a.data.first-c.data.first)
 const ix=b.indices,bases:number[]=[],pieces:Piece[]=[]
 let top=0,next=0
 for(const g of all){
  const {parts:t,data}=g
  const layout=new Int32Array(Math.max(1,t.length/8)*runStride)
  const lane=t.length&&data.mode==='surface'&&data.actor===undefined?corridor(data.room,t):undefined
  g.packed={layout,lane}
  for(let j=0;j<Math.max(1,t.length);j+=8){
   const start=t.length?t[j+6]:data.first,end=start+(t.length?t[j+7]:data.count)
   if(start!==next||end<=start||end>ix.length||end%3)return
   next=end
   let lo=Infinity,hi=0
   for(let i=start;i<end;i++){lo=Math.min(lo,ix[i]);hi=Math.max(hi,ix[i])}
   // 65535 is primitive restart. Fall back to the ordinary U32 stream
   // if a future batch cannot fit in a page without splitting a piece.
   if(hi-lo>=65535)return
   const page=bases.length-1
   if(page<0||Math.max(top,hi)-Math.min(bases[page],lo)>=65535){
    bases.push(lo);top=hi
   }else{
    bases[page]=Math.min(lo,bases[page]);top=Math.max(top,hi)
   }
   const offset=j/8*runStride
   layout[offset]=bases.length-1
   pieces.push({start,end,layout,offset})
  }
 }
 if(next!==ix.length||!bases.length)return
 const p=new Float32Array(b.vertices.buffer,b.vertices.byteOffset,b.vertices.byteLength>>2)
 const masks=new Uint8Array(ix.length/3)
 let size=ix.length
 for(const g of all)size+=classify(b,p,masks,g)
 const indices=new Uint16Array(size)
 for(const {start,end,layout,offset} of pieces){
  const base=bases[layout[offset]]
  for(let i=start;i<end;i++)indices[i]=ix[i]-base
 }
 // Order by sector first to keep consecutive pieces (and entire
 // consecutive batches) mergeable. Do not rotate any triangle.
 let cursor=ix.length
 for(let k=1,bit=1;k<runStride;k+=2,bit<<=1){
  for(const {start,end,layout,offset} of pieces){
   if(!layout[k])continue
   layout[offset+k]=cursor
   for(let i=start;i<end;i+=3){
    if(masks[i/3]&bit)continue
    indices[cursor++]=indices[i]
    indices[cursor++]=indices[i+1]
    indices[cursor++]=indices[i+2]
   }
   layout[offset+k+1]=cursor-layout[offset+k]
  }
 }
 if(cursor!==size)throw Error('Inconsistent index run length')
 return {indices,bases}
}
