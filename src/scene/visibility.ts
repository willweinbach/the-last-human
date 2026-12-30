/**
 * Conservative visibility for the facility's original index stream.
 * A stopped camera and a moving one use identical bounds. No distance,
 * projected-size or frame-history decisions are made here.
 */
import {Box3,Matrix4,Vector3,type Frustum} from 'three'
import {LETTERS,type Batch} from '../../shared/level.ts'
import {surfaceID} from '../../shared/surface-id.ts'
import type {Room} from '../../shared/site.ts'
import type {Bundle,GL} from './assets.ts'
import type {Rig} from './set.ts'
import {apronShift,onApron,packRuns,runStride,sector,type Packed,type Pages} from './index-runs.ts'

type Mesh=Pick<Bundle,'level'|'vertices'|'indices'|'visibilityPlan'>
type Bind=(room:Room,pose:Matrix4)=>void
type Panel={
 axis:number; normal:number; plane:number
 left:number;right:number;bottom:number;top:number
}
type Group={data:Batch;box:Box3;parts:Float64Array;panels:Panel[];pose:Matrix4;visible:boolean;packed?:Packed}
const kinds={surface:0,glass:1,decal:2,void:3}
// WebGPU submits fewer, longer runs. Software pays per triangle instead,
// so a tighter partition trades a little setup for less per-frame work.
const deviceRuns={splitAt:704*3,grain:32*3,maxRun:48,overhead:800}
const softwareRuns={splitAt:96*3,grain:8*3,maxRun:16,overhead:50}
const pieceStride=8 // padded min XYZ, max XYZ, first index, index count
const whole=new Float64Array(0)
const pad=.0025 // includes the 2 mm floor joint correction in site.vert
const mirrorCut=.024 // matches the oblique near plane in Camera.pass

// Meshopt may cyclically rotate the indices of each triangle. Accept only
// complete, coherently wound pairs sharing the diagonal of an actual panel.
function ordered(ix:Uint32Array,i:number,a:number,b:number,c:number){
 const d=ix[i],e=ix[i+1],f=ix[i+2]
 return d===a&&e===b&&f===c||d===b&&e===c&&f===a||d===c&&e===a&&f===b
}
function solid(u:Uint8Array,i:number){
 return u[i+31]>=8&&surfaceID(u[i+15],u[i+30])!==LETTERS
}
function scanPanels({indices:ix,vertices:u,level}:Mesh,p:Float32Array,b:Batch){
 const panels:Panel[]=[]
 const stride=level.stride>>2,end=b.first+b.count-5
 for(let j=b.first;j<end;j+=3){
  const v=Math.min(ix[j],ix[j+1],ix[j+2])
  if(!ordered(ix,j,v,v+1,v+2)||!ordered(ix,j+3,v,v+2,v+3))continue
  j+=3
  const A=v*stride,B=A+stride,C=B+stride,D=C+stride
  const dx=p[C]-p[A],dy=p[C+1]-p[A+1],dz=p[C+2]-p[A+2]
  // Small or diagonal pieces are still drawn. They are simply not trusted
  // as blockers of things behind them.
  if(Math.abs(dx*dy)+Math.abs(dy*dz)+Math.abs(dx*dz)<.94)continue
  if(!solid(u,4*A)||!solid(u,4*B)||!solid(u,4*C)||!solid(u,4*D))continue
  const axis=dx===0?0:dy===0?1:dz===0?2:-1
  if(axis<0)continue
  const plane=p[A+axis]
  if(p[B+axis]!==plane||p[D+axis]!==plane)continue
  const s=(axis+1)%3,t=(axis+2)%3
  const x=p[A+s],y=p[A+t],r=p[C+s],h=p[C+t]
  const winding=(p[D+s]===x&&p[B+t]===y&&p[B+s]===r&&p[D+t]===h)?1:
   (p[B+s]===x&&p[D+t]===y&&p[D+s]===r&&p[B+t]===h)?-1:0
  if(winding===0||Math.abs(x-r)<.23||Math.abs(y-h)<.23)continue
  panels.push({axis,plane,normal:Math.sign(winding*(r-x)*(h-y)),
   left:Math.min(x,r),right:Math.max(x,r),bottom:Math.min(y,h),top:Math.max(y,h)})
 }
 return panels
}
// Retain original winding, ordering and material alignment. No second GPU
// index buffer is needed and neighbouring visible pieces can be rejoined.
function split({indices:ix,level}:Mesh,p:Float32Array,b:Batch,policy:typeof deviceRuns){
 // Find compact contiguous runs once at load. Fixed-size cuts often
 // straddle a whole aisle when adjacent props are far apart. Score a
 // run by its span and surface area times its index count, with a fixed
 // cost to discourage many tiny runs. This score never rejects geometry.
 const {grain,maxRun,overhead}=policy,n=Math.ceil(b.count/grain)
 const stride=level.stride>>2,end=b.first+b.count
 const bounds=new Float64Array(n*6),best=new Float64Array(n+1),next=new Uint32Array(n)
 for(let i=n-1;i>=0;i--){
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
  const first=b.first+i*grain,stop=Math.min(first+grain,end)
  for(let j=first;j<stop;j++){
   const a=ix[j]*stride
   x=Math.min(x,p[a]);y=Math.min(y,p[a+1]);z=Math.min(z,p[a+2])
   X=Math.max(X,p[a]);Y=Math.max(Y,p[a+1]);Z=Math.max(Z,p[a+2])
  }
  const o=6*i
  bounds[o]=x;bounds[o+1]=y;bounds[o+2]=z
  bounds[o+3]=X;bounds[o+4]=Y;bounds[o+5]=Z
  // best[i] includes the cheapest remaining suffix after this run.
  let low=Infinity
  const limit=Math.min(n,i+maxRun)
  for(let j=i;j<limit;j++){
   const k=6*j
   x=Math.min(x,bounds[k]);y=Math.min(y,bounds[k+1]);z=Math.min(z,bounds[k+2])
   X=Math.max(X,bounds[k+3]);Y=Math.max(Y,bounds[k+4]);Z=Math.max(Z,bounds[k+5])
   const a=X-x,c=Y-y,d=Z-z,count=Math.min(end-first,(j+1-i)*grain)
   const cost=overhead+best[j+1]+(a+c+d+.15*(a*c+a*d+c*d))*count
   if(j===i||cost<low){low=cost;next[i]=j+1}
  }
  best[i]=low
 }
 // Store the chosen boxes densely. Double precision retains the original
 // padding at every magnitude, including the floor joint correction.
 let size=0
 for(let i=0;i<n;i=next[i])size+=pieceStride
 const parts=new Float64Array(size)
 for(let i=0,o=0;i<n;i=next[i],o+=pieceStride){
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
  for(let j=i;j<next[i];j++){
   const k=6*j
   x=Math.min(x,bounds[k]);y=Math.min(y,bounds[k+1]);z=Math.min(z,bounds[k+2])
   X=Math.max(X,bounds[k+3]);Y=Math.max(Y,bounds[k+4]);Z=Math.max(Z,bounds[k+5])
  }
  const first=b.first+i*grain
  parts[o]=x-pad;parts[o+1]=y-pad;parts[o+2]=z-pad
  parts[o+3]=X+pad;parts[o+4]=Y+pad;parts[o+5]=Z+pad
  parts[o+6]=first;parts[o+7]=Math.min(end-first,(next[i]-i)*grain)
 }
 return parts
}

// Each world axis has two depth grids. Projecting centres and edges onto
// the axis perpendicular to a panel keeps its projected bounds rectangular.
// A grid cell is valid only if a single opaque rectangle covers all of it.
const width=160,area=width*width,half=.5*width,scale=half/1.75
class Blockers {
 private eye=[0,0,0]
 private depth=new Float32Array(6*area)
 private near=0
 private mirror=false
 begin(clip:Matrix4,eye:Vector3,mirror:boolean,f:Frustum){
  const m=clip.elements,o=this.eye
  this.mirror=mirror
  o[0]=eye.x;o[1]=mirror?-eye.y:eye.y;o[2]=eye.z
  // A blocker closer than the most distant near-plane corner might be
  // clipped away. For the symmetric perspective camera these two row
  // lengths are the inverses of tan(horizontal/2) and tan(vertical/2).
  const tanX=1/Math.hypot(m[0],m[4],m[8])
  const tanY=1/Math.hypot(m[1],m[5],m[9])
  const plane=f.planes[5],n=plane.normal
  const d=Math.abs(n.x*o[0]+n.y*o[1]+n.z*o[2]+plane.constant)
  this.near=d*Math.hypot(1,tanX,tanY)+.014
  this.depth.fill(Infinity)
 }
 add(panels:Panel[]){
  const o=this.eye,grid=this.depth
  for(const p of panels){
   const a=p.axis,d=(o[a]-p.plane)*p.normal
   if(d<this.near)continue
   const u=o[(a+1)%3],v=o[(a+2)%3],k=scale/d
   // Give away an edge and a depth margin for raster precision. The
   // reflection pass discards everything below the floor at the shader.
   const margin=.0015+d*.001
   let x=p.left,y=p.bottom
   if(this.mirror){
    if(a===0)x=Math.max(mirrorCut,x)
    else if(a===2)y=Math.max(mirrorCut,y)
    else if(p.plane<=mirrorCut+.001)continue
   }
   const x0=Math.max(0,Math.ceil((x+margin-u)*k+half))
   const x1=Math.min(width,Math.floor((p.right-margin-u)*k+half))
   if(x1<=x0)continue
   const y0=Math.max(0,Math.ceil((y+margin-v)*k+half))
   const y1=Math.min(width,Math.floor((p.top-margin-v)*k+half))
   if(y1<=y0)continue
   const base=(2*a+(p.normal>0?0:1))*area
   const z=d+margin*2
   for(let r=y0;r<y1;r++){
    const row=base+r*width
    for(let i=row+x0;i<row+x1;i++)if(grid[i]>z)grid[i]=z
   }
  }
 }
 private covered(axis:number,z:number,Z:number,x:number,X:number,y:number,Y:number){
  // A box straddling the eye has no finite projection on this pair of
  // grids. The sign of each extremum chooses the nearer or farther edge.
  let near:number,far:number,side:number
  if(z>0){near=z;far=Z;side=1}
  else if(Z<0){near=-Z;far=-z;side=0}
  else return false
  if(near<this.near)return false
  const x0=Math.floor(half+x*scale/(x>0?far:near)),x1=Math.floor(half+X*scale/(X>0?near:far))
  if(x0<0||x1>=width)return false
  const y0=Math.floor(half+y*scale/(y>0?far:near)),y1=Math.floor(half+Y*scale/(Y>0?near:far))
  if(y0<0||y1>=width)return false
  const grid=this.depth,base=(2*axis+side)*area
  for(let r=y0;r<=y1;r++){
   const row=base+r*width
   for(let i=row+x0;i<=row+x1;i++)if(grid[i]>=near)return false
  }
  return true
 }
 hiddenCoords(lx:number,ly:number,lz:number,hx:number,hy:number,hz:number){
  const o=this.eye,x=lx-o[0],X=hx-o[0],y=ly-o[1],Y=hy-o[1],z=lz-o[2],Z=hz-o[2]
  return this.covered(0,x,X,y,Y,z,Z)||this.covered(2,z,Z,x,X,y,Y)||this.covered(1,y,Y,z,Z,x,X)
 }
 hidden({min:l,max:h}:Box3){
  return this.hiddenCoords(l.x,l.y,l.z,h.x,h.y,h.z)
 }
}

type Partition={data:Batch;parts:Float64Array;panels:Panel[];packed?:Packed}
export type VisibilityPlan={batches:Partition[];pages?:Pages}

// Only numeric data crosses the worker boundary. The matrix, live bounds,
// visibility state and WebGL objects stay with the camera.
function partition(b:Mesh,software=false):Partition[]{
 const policy=software?softwareRuns:deviceRuns
 const p=new Float32Array(b.vertices.buffer,b.vertices.byteOffset,b.vertices.byteLength>>2)
 return b.level.batches.map(data=>{
  const opaque=data.mode==='surface'&&data.actor===undefined
  const parts=opaque&&data.count>policy.splitAt?split(b,p,data,policy):whole
  const panels=opaque?scanPanels(b,p,data):[]
  return {data,parts,panels}
 })
}

export type Renderer='paged'|'webgpu'|'software'
export function planVisibility(b:Mesh,renderer:Renderer='paged'):VisibilityPlan{
 const batches=partition(b,renderer==='software')
 // packRuns sorts by the original index offset before choosing each base.
 return {batches,pages:renderer==='paged'?packRuns(b,[batches]):undefined}
}

export function visibilityTransfers(plan:VisibilityPlan){
 const arrays:Transferable[]=[]
 if(plan.pages)arrays.push(plan.pages.indices.buffer)
 for(const {parts,packed} of plan.batches){
  // Unsplit batches all reference the same empty array. Never transfer it.
  if(parts.length)arrays.push(parts.buffer)
  if(packed)arrays.push(packed.layout.buffer)
 }
 return arrays
}

export class Visibility {
 readonly identity=new Matrix4()
 private readonly apron=new Matrix4().makeTranslation(0,apronShift,0)
 private gl?:GL
 private emit?:(first:number,count:number)=>void
 private multi:WEBGL_multi_draw|null
 private gapLimit:number
 private groups:Group[][]=[[],[],[],[]]
 private blockers=new Blockers()
 private counts:Int32Array
 private offsets:Int32Array
 private planes=new Float64Array(24)
 private frustum!:Frustum
 private mirror=false
 private scratch=new Box3()
 private page=0
 private channel=0
 private eye=new Vector3()
 private recGroups:Group[]=[]
 private recPages=new Int32Array(256)
 private recStarts=new Int32Array(256)
 private recLengths=new Int32Array(256)
 private recTris=new Int32Array(256)
 private recOffsets:Int32Array
 private recCounts:Int32Array
 private recFlushes=0
 private recTotal=0
 private recording=false
 private flushTris=0
 views?:WebGLVertexArrayObject[]
 pack(b:Mesh){return b.visibilityPlan?b.visibilityPlan.pages:packRuns(b,this.groups)}
 private ranges=0
 private end=0
 draws=0
 triangles=0
 submissions=0
 get hasRecorded(){return this.recFlushes>0}
 constructor(gl:GL|undefined,b:Mesh,renderer:Renderer=gl?'paged':'webgpu'){
  this.gl=gl
  this.multi=gl?.getExtension('WEBGL_multi_draw')??null
  // A CPU span has no driver submission cost. Keep every culled range
  // out of it, even if it sits between two adjacent visible runs.
  const software=renderer==='software'
  this.gapLimit=software?0:(this.multi?480:960)*3
  let total=0
  for(const {data,parts,panels,packed} of b.visibilityPlan?.batches??partition(b,software)){
   const kind=kinds[data.mode]
   const box=new Box3(new Vector3(...data.bounds[0]),new Vector3(...data.bounds[1])).expandByScalar(pad)
   this.groups[kind].push({data,box,panels,parts,packed,pose:this.identity,visible:false})
   total+=parts.length/pieceStride||1
  }
  this.offsets=new Int32Array(total)
  this.counts=new Int32Array(total)
  this.recOffsets=new Int32Array(total)
  this.recCounts=new Int32Array(total)
 }
 private frustumHits(x:number,y:number,z:number,X:number,Y:number,Z:number){
  const pl=this.planes
  for(let i=0;i<24;i+=4){
   const nx=pl[i],ny=pl[i+1],nz=pl[i+2]
   if(nx*(nx>0?X:x)+ny*(ny>0?Y:y)+nz*(nz>0?Z:z)+pl[i+3]<0)return false
  }
  return true
 }
 begin(rig:Rig,frustum:Frustum,clip:Matrix4,eye:Vector3,mirror:boolean){
  this.draws=this.triangles=this.submissions=0
  this.recFlushes=this.recTotal=0;this.recording=false
  this.frustum=frustum;this.mirror=mirror
  this.eye.copy(eye)
  for(let i=0;i<6;i++){
   const pl=frustum.planes[i],n=pl.normal,o=i*4
   this.planes[o]=n.x;this.planes[o+1]=n.y;this.planes[o+2]=n.z;this.planes[o+3]=pl.constant
  }
  this.blockers.begin(clip,eye,mirror,frustum)
  for(const groups of this.groups)for(const g of groups){
   g.visible=false
   const b=g.data,i=b.actor
   const actor=i===undefined?undefined:rig.level.actors[i]
   if(actor?.spec.type==='gate'){
    if(!rig.bridge.has(actor.spec.id))continue
   }else if(!rig.rooms.has(b.room))continue
   if(i!==undefined&&rig.hidden[i])continue
   const road=mirror&&onApron(b)
   g.pose=i!==undefined?rig.transforms[i]:road?this.apron:this.identity
   const box=g.pose===this.identity?g.box:this.scratch.copy(g.box).applyMatrix4(g.pose)
   const {min:l,max:h}=box
   if((mirror&&h.y<mirrorCut)||!this.frustumHits(l.x,l.y,l.z,h.x,h.y,h.z))continue
   // World-space blockers are valid only in their original projection.
   if(g.panels.length&&!road)this.blockers.add(g.panels)
   g.visible=true
  }
 }
 private queue(g:Group,bind:Bind,first:number,count:number,page=0,channel=0,batchStart=Infinity){
  if(!count)return
  if(this.ranges&&page!==this.page)this.flush(g,bind)
  this.page=page
  // Small hidden gaps within one static batch can cost more as separate
  // commands. Restore only original triangles, in order, never across a
  // batch boundary. Single draws favour longer runs than multi-draw.
  const gap=first-this.end
  if(this.ranges&&this.channel===channel&&(gap===0||(this.end>=batchStart&&gap>0&&gap<=this.gapLimit))){
   this.counts[this.ranges-1]+=gap+count
   const add=(gap+count)/3
   this.triangles+=add;this.flushTris+=add
  }else{
   this.offsets[this.ranges]=first*(this.views?2:4)
   this.counts[this.ranges++]=count
   const add=count/3
   this.triangles+=add;this.flushTris+=add
  }
  this.channel=channel
  this.end=first+count
 }
 private ensureRec(flushes:number,ranges:number){
  if(flushes>=this.recPages.length){
   const n=this.recPages.length*2
   const grow=(a:Int32Array)=>{const b=new Int32Array(n);b.set(a);return b}
   this.recPages=grow(this.recPages);this.recStarts=grow(this.recStarts)
   this.recLengths=grow(this.recLengths);this.recTris=grow(this.recTris)
  }
  if(this.recTotal+ranges>this.recOffsets.length){
   const n=Math.max(this.recOffsets.length*2,this.recTotal+ranges)
   const grow=(a:Int32Array)=>{const b=new Int32Array(n);b.set(a);return b}
   this.recOffsets=grow(this.recOffsets);this.recCounts=grow(this.recCounts)
  }
 }
 private flush(group:Group,bind:Bind){
  const {gl,multi,counts,offsets,ranges}=this
  if(!ranges)return
  if(this.recording){
   this.ensureRec(this.recFlushes,ranges)
   const idx=this.recFlushes++,start=this.recTotal
   this.recGroups[idx]=group
   this.recPages[idx]=this.page
   this.recStarts[idx]=start
   this.recLengths[idx]=ranges
   this.recTris[idx]=this.flushTris
   for(let j=0;j<ranges;j++){
    this.recOffsets[start+j]=offsets[j]
    this.recCounts[start+j]=counts[j]
   }
   this.recTotal=start+ranges
  }
  if(this.emit){
   bind(group.data.room,group.pose)
   for(let j=0;j<ranges;j++)this.emit(offsets[j]/4,counts[j])
   this.draws+=ranges;this.submissions+=ranges
   this.ranges=0;this.flushTris=0
   return
  }
  if(!gl)throw Error('Missing draw target')
  const type=this.views?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT
  if(this.views)gl.bindVertexArray(this.views[this.page])
  bind(group.data.room,group.pose)
  if(ranges>1&&multi){
   multi.multiDrawElementsWEBGL(gl.TRIANGLES,counts,0,type,offsets,0,ranges)
   this.draws++
  }else{
   for(let j=0;j<ranges;j++)gl.drawElements(gl.TRIANGLES,counts[j],type,offsets[j])
   this.draws+=ranges
  }
  this.submissions+=ranges
  this.ranges=0;this.flushTris=0
 }
 // Native draws consume firstIndex in elements and keep one uint32 index
 // stream. The offline reference camera uses byte offsets and optional pages.
 rangesFor(kind:number,bind:Bind,emit:(first:number,count:number)=>void){
  this.emit=emit
  try{this.draw(kind,bind)}finally{this.emit=undefined}
 }
 draw(kind:number,bind:Bind,record=false){
  if(record){this.recording=true;this.recFlushes=0;this.recTotal=0}
  this.flushTris=0
  let previous:Group|undefined
  for(const g of this.groups[kind]){
   if(!g.visible)continue
   const b=g.data
   if(previous&&(previous.pose!==g.pose||previous.data.room!==b.room))this.flush(previous,bind)
   previous=g
   const packed=this.views?g.packed:undefined,layout=packed?.layout
   if(g.parts.length){
    const p=g.parts,l=packed?.lane
    const raised=g.pose===this.apron
    const k=l?sector(l,this.eye.x,this.eye.y,this.eye.z,this.mirror):0
    for(let j=0;j<p.length;j+=pieceStride){
     const yMax=raised?p[j+4]+apronShift:p[j+4]
     if(this.mirror&&yMax<mirrorCut)continue
     const xMin=p[j],yMin=raised?p[j+1]+apronShift:p[j+1],zMin=p[j+2]
     const xMax=p[j+3],zMax=p[j+5]
     if(!this.frustumHits(xMin,yMin,zMin,xMax,yMax,zMax)||this.blockers.hiddenCoords(xMin,yMin,zMin,xMax,yMax,zMax))continue
     const o=j/pieceStride*runStride
     if(layout&&k&&layout[k]){
      this.queue(g,bind,layout[o+k],layout[o+k+1],layout[o],k,layout[k])
     }else this.queue(g,bind,p[j+6],p[j+7],layout?.[o],0,b.first)
    }
   }else if(kind||g.pose!==this.identity||!this.blockers.hidden(g.box))this.queue(g,bind,b.first,b.count,layout?.[0])
  }
  if(previous)this.flush(previous,bind)
  if(record)this.recording=false
 }
 replay(bind:Bind){
  const {gl,multi,views,recFlushes,recGroups,recPages,recStarts,recLengths,recTris,recOffsets,recCounts}=this
  if(!gl)throw Error('Missing replay target')
  const type=views?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT
  let boundPage=-1
  for(let i=0;i<recFlushes;i++){
   const page=recPages[i]
   if(views&&page!==boundPage){gl.bindVertexArray(views[page]);boundPage=page}
   const group=recGroups[i]
   bind(group.data.room,group.pose)
   const start=recStarts[i],len=recLengths[i]
   if(len>1&&multi){
    multi.multiDrawElementsWEBGL(gl.TRIANGLES,recCounts,start,type,recOffsets,start,len)
    this.draws++
   }else{
    for(let j=0;j<len;j++)gl.drawElements(gl.TRIANGLES,recCounts[start+j],type,recOffsets[start+j])
    this.draws+=len
   }
   this.submissions+=len
   this.triangles+=recTris[i]
  }
 }
}
