/** Local CPU checks for the fan repair. From the repository root, run
 * node tools/level/repair/verify.ts --masters to check private PNGs too. */
import assert from 'node:assert/strict'
import {DataUtils} from 'three'
import {closeSync,existsSync,openSync,readSync} from 'node:fs'
import {STRIDE,sheets,type Solid} from '../../../shared/level.ts'
import {type Vec} from '../../../shared/site.ts'
import {finish} from '../../../shared/finish.ts'
import {isPrint,isSheet,surfaceID,sheetIndex} from '../../../shared/surface-id.ts'
import {plates,PRINT} from '../../../shared/plates.ts'
import {Walking} from '../../../shared/walk.ts'
import {cross,sub,len,dot,unit,offset} from '../frame.ts'
import {Model,type Segment} from '../geometry.ts'
import {trolley} from './trolley.ts'
import {lower} from './stock.ts'
import {tools} from './tools.ts'
import {server,cover,chassis,coverSeat,topCover} from './server.ts'
import {lifted} from './blower.ts'
import {kit} from './kit.ts'
import {repair} from './index.ts'
import {installed,heights,type Probe} from './installed.ts'
import {boards} from './boards.ts'

function position(s:Segment,i:number):Vec{
 const a=i*STRIDE,d=s.data
 return [d.getFloat32(a,true),d.getFloat32(a+4,true),d.getFloat32(a+8,true)]
}
function normal(s:Segment,i:number):Vec{
 const a=i*STRIDE+12,d=s.data
 return [d.getInt8(a)/127,d.getInt8(a+1)/127,d.getInt8(a+2)/127]
}
function contains({x,z,hw,hd,angle,low,high}:Solid,[a,h,c]:Vec){
 const u=Math.cos(angle),v=Math.sin(angle),dx=a-x,dz=c-z
 const tol=.00002
 return h>=low-tol&&h<=high+tol&&Math.abs(u*dx-v*dz)<=hw+tol&&Math.abs(v*dx+u*dz)<=hd+tol
}

const scene=new Model()
repair(scene)
assert.equal(scene.sections.size,1,'Expected static cart in one scene batch')
const s=[...scene.sections.values()][0]
assert.equal(s.distance,0,'Cart has a distance cutoff')
assert.equal(s.stamps.length,0,'Unexpected sign')
assert.ok(s.west[0]>=.645&&s.east[0]<=1.45,'Outside reserved part of the aisle')
const names=new Set<string>(),layers=new Set<number>()
for(let i=0;i<s.vertices;i++){
 const p=position(s,i),n=normal(s,i),a=i*STRIDE
 assert.ok(p.every(Number.isFinite)&&len(n)>.97&&len(n)<1.03,'Invalid vertex '+i)
 assert.ok(scene.solids.some(c=>contains(c,p)),'Collision envelope misses vertex '+i)
 layers.add(surfaceID(s.data.getUint8(a+15),s.data.getUint8(a+30)))
}
for(let i=0;i<s.count;i+=3){
 const ids=[s.ids[i],s.ids[i+1],s.ids[i+2]]
 const [a,b,c]=ids.map(k=>position(s,k)),N=cross(sub(b,a),sub(c,a))
 assert.ok(len(N)>1e-11,'Degenerate triangle '+i/3)
 assert.ok(ids.some(k=>dot(unit(N),normal(s,k))>=-.04),'Reversed normal on triangle '+i/3)
 // Scans use half-float UVs, while photo plates use a 16-bit normalized
 // crop. Decode the actual packed values before testing the Jacobian.
 const p=ids[0]*STRIDE
 const scan=isSheet(surfaceID(s.data.getUint8(p+15),s.data.getUint8(p+30)))
 const uv=(i:number,k:number)=>{
  const v=s.data.getUint16(i*STRIDE+k,true)
  return scan?DataUtils.fromHalfFloat(v):v/65535
 }
 const [u,v,w]=ids.map(k=>uv(k,16)),[x,y,z]=ids.map(k=>uv(k,18))
 const area=(u-v)*(x-z)-(u-w)*(x-y)
 assert.ok(Number.isFinite(area)&&Math.abs(area)>1e-17,'Collapsed surface coordinates on triangle '+i/3)
}
for(const id of layers){
 const front=isPrint(id)?plates[id-PRINT]:sheets[sheetIndex(id)]
 const back=finish(id).image
 assert.ok(front&&back&&front!==back,'Missing independent surface finish '+id)
 names.add(front)
 names.add(back)
}
const masters=process.argv.includes('--masters')
for(const name of names){
 const web=plates.some(id=>id===name)?['plates/'+name]:['materials/'+name+'.color','materials/'+name+'.detail']
 for(const image of web)assert.ok(existsSync('public/'+image+'.webp'),'Missing deployed texture '+image)
 if(!masters)continue
 const fd=openSync('output/imagegen/'+name+'.png','r'),head=Buffer.alloc(24)
 try{assert.equal(readSync(fd,head),head.length,name)}finally{closeSync(fd)}
 assert.equal(head.toString('ascii',12,16),'IHDR',name)
 const w=head.readUInt32BE(16),h=head.readUInt32BE(20)
 assert.ok(Math.max(w,h)>=3840&&Math.min(w,h)>=2160,'Undersized master '+name)
}

// Boxes in local millimetres isolate individual loose items without adding
// actors or draw calls. Test contact within two microns of the support.
type Region=[string,number?,number?,number?,number?]
let contacts=0
function seat(build:(b:Model)=>void,height:number,targets:Region[]){
 const model=new Model()
 build(model)
 for(const [label,x0=-1000,x1=1000,z0=-1000,z1=1000] of targets){
  let clearance=Infinity
  for(const section of model.sections.values())for(let i=0;i<section.vertices;i++){
   const [x,y,z]=position(section,i)
   if(x*1000>x0&&x*1000<x1&&z*1000>z0&&z*1000<z1)clearance=Math.min(clearance,y-height)
  }
  assert.ok(Math.abs(clearance)<.000002,label+' contact error '+clearance*1000+' mm')
  contacts++
 }
}
seat(trolley,0,[['front left',-550,-350,62],['front right',350,550,62],
 ['rear left',-550,-350,-380,-100],['rear right',350,550,-380,-100]])
seat(tools,0,[['driver',125,184,82],['tweezers',120,295,-92,-40],['note',195,338,95],
 ['pencil',338,440,67],['shielding bag',100,387,-270,-92],['screw A',266,282,71,93],
 ['screw B',282,296,59,73],['screw C',290,309,74,99],['screw D',309,333,60,99]])
seat(lifted,0,[['removed fan',137,265],['unplugged connector',332,350,-80,-51]])
seat(kit,lower,[['tool case']])
seat(cover,lower,[['lid']])
seat(server,0,[['chassis']])

// Isolate the four loose fasteners. Every directed triangle edge must
// have one reverse partner, including around the drive and bearing face.
const hardware=new Model()
tools(hardware)
const hardwareMesh=[...hardware.sections.values()][0]
const edges=new Map<string,[number,number]>()
for(let i=0;i<hardwareMesh.count;i+=3){
 const p=[0,1,2].map(j=>position(hardwareMesh,hardwareMesh.ids[i+j]))
 if(!p.every(([x,,z])=>x>.266&&x<.333&&z>.059&&z<.099))continue
 const keys=p.map(q=>q.map(a=>Math.round(a*1e7)).join(','))
 for(let j=0;j<3;j++){
  const a=keys[j],b=keys[(j+1)%3],key=a<b?a+' '+b:b+' '+a
  const [count,order]=edges.get(key)??[0,0]
  edges.set(key,[count+1,order+(a<b?1:-1)])
 }
}
assert.ok(edges.size>0,'Missing loose hardware')
for(const [key,[count,order]] of edges){
 assert.ok(count===2&&order===0,'Open edge on loose fastener '+key)
}

// A section below the cable loops can see all 328 spring leaves and
// the empty SATA positions. Measure both contact tips and recess depths.
const pcb=new Model()
boards(pcb)
const mesh=[...pcb.sections.values()][0]
const points=Array.from({length:mesh.vertices},(_,k)=>position(mesh,k))
const samples:Probe[]=[]
function probe(x:number,y:number,z:number){
 samples.push({p:[x*.001,y*.001,z*.001],floor:-Infinity})
}
for(const side of [-1,1]){
 for(const i of [4,5]){
  const x=side*(81+12.55*i),z=-57
  probe(x,11.05,z-1.41)
  probe(x,16.81,z+.2)
  probe(x-4.52,16.81,z-.86)
  probe(x+5.63,17.24,z)
  for(let j=-3;j<=3;j++)probe(x+j*1.27,j%3===0?16.36:15.72,z+1.04)
 }
 const x=69*side
 probe(x,20.1,-138-29.76)
 for(const [mid,n] of [[36.475,11],[-6.955,71]]){
  probe(x,13.1,-138-mid)
  for(let j=0;j<n;j++)for(const t of [-1,1])probe(x+t*.825,18.27,-138-mid+j-(n-1)*.5)
 }
}
heights(i=>points[mesh.ids[i]],mesh.count,samples,.021)
for(const {p,floor} of samples){
 assert.ok(Math.abs(floor-p[1])<.000002,'Board hardware mismatch at '+p.join(','))
}

// Close the case in a fresh coordinate frame. Test both winding directions
// for penetrations through the lid, ignoring intended face contact.
const closed=new Model()
chassis(closed)
const fitted=[...closed.sections.values()][0],split=fitted.count
closed.at([0,coverSeat,0],0,()=>topCover(closed))
assert.ok(fitted.east[1]<=.0889,'Closed chassis exceeds 2U')
function facets(start:number,end:number){
 const out=[]
 for(let i=start;i<end;i+=3){
  const p=[0,1,2].map(j=>position(fitted,fitted.ids[i+j]))
  const hi=[0,1,2].map(j=>Math.max(p[0][j],p[1][j],p[2][j]))
  if(hi[1]<coverSeat-.00001)continue
  const lo=[0,1,2].map(j=>Math.min(p[0][j],p[1][j],p[2][j]))
  const n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])))
  out.push({p,n,lo,hi})
 }
 return out
}
type Face=ReturnType<typeof facets>[number]
function crosses(a:Face,b:Face){
 for(let i=0;i<3;i++){
  const u=a.p[i],v=a.p[(i+1)%3]
  const x=dot(sub(u,b.p[0]),b.n),y=dot(sub(v,b.p[0]),b.n)
  if(Math.min(x,y)>=-.000025||Math.max(x,y)<=.000025)continue
  const hit=offset(u,sub(v,u),x/(x-y))
  if(b.p.every((p,j)=>dot(cross(sub(b.p[(j+1)%3],p),sub(hit,p)),b.n)>1e-10))return true
 }
 return false
}
const body=facets(0,split),lid=facets(split,fitted.count)
for(const a of body)for(const b of lid){
 if(a.lo[0]>b.hi[0]||b.lo[0]>a.hi[0]||a.lo[1]>b.hi[1]||b.lo[1]>a.hi[1]||a.lo[2]>b.hi[2]||b.lo[2]>a.hi[2])continue
 assert.ok(!crosses(a,b)&&!crosses(b,a),'Cover interference near '+b.lo.join(','))
}

const site=process.argv.indexOf('--site')
if(site>=0)installed(process.argv[site+1],s)

const walk=new Walking(scene.solids)
assert.ok(!walk.clear(1.1,8.9),'Missing trolley collision')
for(let frame=0;frame<120;frame++){
 const u=frame/119
 assert.ok(walk.clear(.09+.382*u,10.99-2.424*u),'Blocked approach at frame '+frame)
}
console.log('B21',s.count/3,'triangles,',s.vertices,'vertices,',names.size,masters?'4K sources,':'textures,',contacts,'contacts,',samples.length,'connector rays, 120 approach positions clear, closed height',(fitted.east[1]*1000).toFixed(2),'mm')

