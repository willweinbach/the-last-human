import {approach,gates,gateNames,rooms,locations,stations,roomAt,type Room,type Point,type GateID,type StationID} from './site.ts'
import type {Story} from './story/protocol.ts'
import {RADIUS,Walking} from './walk.ts'
const size=.225, west=-21,north=-24, nx=188,nz=207,N=nx*nz
class MinHeap{
 nodes:number[]=[]
 costs:number[]=[]
 add(index:number,cost:number){
  let i=this.nodes.length
  while(i){
   const j=(i-1)>>1
   if(this.costs[j]<=cost)break
   this.nodes[i]=this.nodes[j];this.costs[i]=this.costs[j];i=j
  }
  this.nodes[i]=index;this.costs[i]=cost
 }
 remove(){
  const top=this.nodes[0],tail=this.nodes.pop()!,c=this.costs.pop()!
  let at=0
  const n=this.nodes.length
  while(2*at+1<n){
   let j=2*at+1
   if(j+1<n&&this.costs[j+1]<this.costs[j])j++
   if(this.costs[j]>=c)break
   this.nodes[at]=this.nodes[j];this.costs[at]=this.costs[j];at=j
  }
  if(n){this.nodes[at]=tail;this.costs[at]=c}
  return top
 }
}
const coords=(i:number):Point=>[west+i%nx*size,north+Math.floor(i/nx)*size]
const cell=(x:number,z:number)=>Math.round((x-west)/size)+nx*Math.round((z-north)/size)
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const deltas=[1,-1,nx,-nx,1+nx,1-nx,nx-1,-1-nx]
const lockedSet=(locks:Story['gates'])=>new Set(gateNames.filter(id=>locks[id]))
/** The HUD map, route lights, radio directions and accessibility QA use the same collision field. */
export class Wayfinding {
 walk:Walking
 pass=new Uint8Array(N)
 base=new Uint8Array(N)
 path:Point[]=[]
 lockTag=''
 locks=new Set<GateID>()
 private costs=new Float64Array(N)
 private parents=new Int32Array(N)
 // Positive for an open node, negative for a closed one. Earlier
 // searches are invisible even if a locked door changed the graph.
 private marks=new Int32Array(N)
 private generation=0
 private heap=new MinHeap()
 constructor(walk:Walking){
  this.walk=walk
  for(let i=0;i<N;i++){
   const [x,z]=coords(i)
   if(walk.clear(x,z,RADIUS+.058,this.locks,RADIUS))this.base[i]=1
  }
  this.pass.set(this.base)
 }
 update(locked:Story['gates']){
  const tag=gateNames.filter(id=>locked[id]).join('/')
  if(this.lockTag===tag)return
  this.lockTag=tag;this.locks=lockedSet(locked)
  this.pass.set(this.base)
  for(const id of this.locks){
   const g=gates[id]
   for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
    const k=cell(g.x,g.z)+i+j*nx
    const [x,z]=coords(k)
    const a=Math.abs(x-g.x),b=Math.abs(z-g.z)
    if((g.axis==='x'?a:b)<.485&&(g.axis==='x'?b:a)<g.width*.5+.25)this.pass[k]=0
   }
  }
 }
 nearest(p:Point){
  const k=cell(p[0],p[1])
  if(this.pass[k])return k
  let best=Infinity,out=-1
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
   const p0=k+i+j*nx
   if(this.pass[p0]&&i*i+j*j<best){out=p0;best=i*i+j*j}
  }
  return out
 }
 private visible(a:Point,b:Point){
  // At 120 mm sampling, an 8 mm allowance on trim covers a point
  // halfway between samples, even when rounding a projecting corner.
  const steps=Math.ceil(distance(a,b)/.12)
  for(let k=1;k<=steps;k++){
   const t=k/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
   if(!this.walk.clear(x,z,RADIUS+.028,this.locks,RADIUS+.008))return false
  }
  return true
 }
 plan(from:Point,target:Point,locked:Story['gates']={}):Point[]{
  this.update(locked)
  const first=this.nearest(from),end=this.nearest(target)
  if(first<0||end<0)return []
  const c=this.costs,parents=this.parents,marks=this.marks,h=this.heap
  if(this.generation===0x7fffffff){marks.fill(0);this.generation=0}
  const id=++this.generation
  h.nodes.length=h.costs.length=0
  h.add(first,0);c[first]=0;marks[first]=id
  while(h.nodes.length>0){
   const u=h.remove()
   if(marks[u]===-id)continue
   marks[u]=-id
   if(u===end)break
   for(const d of deltas){
    const v=u+d
    if(!this.pass[v]||marks[v]===-id)continue
    const diag=Math.abs(d)>1&&Math.abs(d)!==nx
    if(diag){
     const x=Math.round(d/nx)*nx
     if(!this.pass[u+x]||!this.pass[v-x])continue
    }
    const cand=c[u]+(diag?Math.SQRT2:1)
    if(marks[v]===id&&cand>=c[v])continue
    parents[v]=u;c[v]=cand;marks[v]=id
    const dx=Math.abs(v%nx-end%nx),dz=Math.abs(Math.floor(v/nx)-Math.floor(end/nx))
    h.add(v,cand+Math.max(dx,dz)+.4142135*Math.min(dx,dz))
   }
  }
  if(marks[end]!==-id)return []
  const steps:Point[]=[]
  if(this.walk.clear(...target,RADIUS+.02,this.locks))steps.push(target)
  for(let i=end;i!==first;i=parents[i])steps.push(coords(i))
  steps.push(from);steps.reverse()
  const out=[from]
  for(let i=0;i<steps.length-1;){
   let j=steps.length-1
   for(;j>i+1;j--)if(this.visible(steps[i],steps[j]))break
   out.push(steps[j]);i=j
  }
  return out
 }
 to(id:StationID,locked:Story['gates'],from:Point=[this.walk.x,this.walk.z]){
  this.path=this.plan(from,approach(id),locked)
  return this.path
 }
}
export const pathLength=(points:Point[])=>points.slice(1).reduce((total,p,i)=>total+distance(p,points[i]),0)
export function nextRoom(path:Point[],current:Room,locked:Story['gates']={}){
 for(let i=0;i+1<path.length;i++){
  const [x,z]=path[i],[u,v]=path[i+1],n=Math.ceil(distance(path[i],path[i+1])/.36)
  for(let k=1;k<=n;k++){
   const room=roomAt(x+(u-x)*k/n,z+(v-z)*k/n)
   if(room&&room!==current)return room
  }
 }
 return current
}
