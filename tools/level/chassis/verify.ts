/** CPU diagnostics. Run from the game root with
 * node tools/level/chassis/verify.ts [--masters] [--all]
 * No room export, browser, GPU or writes. */
import {strict as assert} from 'node:assert'
import {openSync,closeSync,readSync} from 'node:fs'
import {seeded,type Vec} from '../../../shared/site.ts'
import {circuits,LETTERS,STRIDE,sheets} from '../../../shared/level.ts'
import {surfaceID,isPrint,isSheet,sheetIndex} from '../../../shared/surface-id.ts'
import {finish} from '../../../shared/finish.ts'
import {plates,PRINT} from '../../../shared/plates.ts'
import {Model} from '../geometry.ts'
import {add,dot,len,mul,sub} from '../frame.ts'
import {rack,type Type} from '../racks.ts'
import {endcap} from '../wayplates.ts'
import {center,bottom,U} from './hardware.ts'
import {liquid} from './cooling.ts'
import {field} from './distribution.ts'
import {airRotor} from './extraction.ts'
import {seating} from './seating.ts'

const kinds:Type[]=['data','legacy','gpu','liquid','power','fiber','switch','patch','storage']
const faces:[number,number,number][]=[
 [-1,1,1],[1,1,1],[-1,1,-1],[1,1,-1],[-1,0,1],[1,0,1],[-1,2,-1],[1,2,-1]
]
const limited=(t:number)=>Math.max(0,Math.min(1,t))
// Shortest distance between two arbitrary finite segments in 3D, including
// the case where the comparison lengths overlap along parallel channels.
function separation(a:Vec,b:Vec,c:Vec,d:Vec){
 const u=sub(b,a),v=sub(d,c),w=sub(a,c)
 const aa=dot(u,u),ab=dot(u,v),bb=dot(v,v),aw=dot(u,w),bw=dot(v,w),det=aa*bb-ab*ab
 let s=det<1e-20?0:limited((ab*bw-bb*aw)/det)
 const t=(ab*s+bw)/bb
 if(t<0||t>1)s=limited((ab*limited(t)-aw)/aa)
 return len(sub(add(w,mul(u,s)),mul(v,limited(t))))
}
function clearances(number:number){
 const b=new Model(),paths:{p:Vec[];r:number}[]=[],holds:typeof paths=[]
 if(number>=0)b.tube=(p,r)=>{holds.push({p,r})}
 b.cable=(p,r)=>{paths.push({p,r})}
 if(number>=0)field(b,number,seeded(61671+number))
 else liquid(b,seeded(35),-number)
 assert(paths.length>=20)
 let min=Infinity,minimumRadius=Infinity,contact=Infinity
 for(let i=0;i<paths.length;i++){
  const {p,r}=paths[i]
  const radiusLimit=r>.005?.03:r>.002?.025:.01
  for(let k=1;k<p.length;k++){
   const a=sub(p[k],p[k-1])
   assert(len(a)>1e-6,'Zero length cable span')
   if(k<p.length-1){
    const c=sub(p[k+1],p[k])
    const angle=Math.acos(Math.max(-1,Math.min(1,dot(a,c)/len(a)/len(c))))
    const radius=len(add(a,c))/Math.max(1e-8,2*Math.sin(angle))
    assert(radius>=radiusLimit,'Bend radius on lead '+i+' is '+radius)
    minimumRadius=Math.min(minimumRadius,radius)
   }
   for(const {p:q,r:s} of holds){
    for(let h=1;h<q.length;h++){
     const gap=separation(p[k-1],p[k],q[h-1],q[h])-r-s
     assert(gap>=0,'Retainer strikes lead '+i+' on '+number)
     contact=Math.min(contact,gap)
    }
   }
   for(let j=0;j<i;j++){
    const {p:q,r:s}=paths[j]
    for(let h=1;h<q.length;h++){
     if(Math.max(p[k][1],p[k-1][1])+r+.003<Math.min(q[h][1],q[h-1][1])-s)continue
     const gap=separation(p[k-1],p[k],q[h-1],q[h])-r-s
     assert(gap>=0,'Clash between leads '+i+' and '+j+' on '+number)
     min=Math.min(min,gap)
    }
   }
  }
 }
 return {routeSet:number,count:paths.length,...(holds.length?{clipMM:+(contact*1000).toFixed(2)}:{}),airGapMM:+(min*1000).toFixed(2),bendMM:+(minimumRadius*1000).toFixed(2)}
}
// Check UV area after the game has packed local prints as UNORM and
// metric surfaces as half floats. A collapsed edge still has two distinct
// endpoints, so comparing only the three packed words misses this case.
const halfWord=Float32Array.from({length:65536},(_,bits)=>{
 const sign=bits&32768?-1:1,exponent=bits>>10&31,mantissa=bits&1023
 if(exponent===31)return NaN
 return sign*(exponent===0?mantissa*2**-24:(1+mantissa/1024)*2**(exponent-15))
})
function uvCheck(f:DataView,j:number,k:number,l:number){
 const sheet=isSheet(surfaceID(f.getUint8(j*STRIDE+15),f.getUint8(j*STRIDE+30)))
 const at=(i:number,offset:number)=>{
  const v=f.getUint16(i*STRIDE+offset,true)
  return sheet?halfWord[v]:v
 }
 const u=at(j,16),v=at(j,18)
 return Math.abs((at(k,16)-u)*(at(l,18)-v)-(at(k,18)-v)*(at(l,16)-u))>1e-16
}

/** Rotation sweeps the full radius. The fixed rear drive pin overlaps the
 * bush by design. The other static components need a running gap at any
 * blade angle, including between sampled animation frames. */
function rotorClearance(){
 const b=new Model()
 airRotor(b,1,1)
 let radius=0,front=-Infinity,back=Infinity,clearance=Infinity
 for(const seg of b.sections.values()){
  if(seg.actor===undefined)continue
  for(let v=0;v<seg.vertices;v++){
   const i=v*STRIDE,d=seg.data
   const r=Math.hypot(d.getFloat32(i,true),d.getFloat32(i+4,true))
   const z=d.getFloat32(i+8,true)
   radius=Math.max(radius,r)
   front=Math.max(front,z)
   back=Math.min(back,z)
  }
 }
 assert(radius>.124&&front>.016&&back<-.0119)
 for(const seg of b.sections.values()){
  if(seg.actor!==undefined)continue
  const point=(v:number):Vec=>[0,4,8].map(k=>seg.data.getFloat32(v*STRIDE+k,true)) as Vec
  for(let i=0;i<seg.count;i+=3){
   const p=[point(seg.ids[i]),point(seg.ids[i+1]),point(seg.ids[i+2])]
   const low=Math.min(...p.map(v=>v[2])),high=Math.max(...p.map(v=>v[2]))
   const outer=Math.max(...p.map(v=>Math.hypot(v[0],v[1])))
   if(outer<=.02901&&high<-.0116)continue
   // Minimum radius of the triangle projected onto the shaft plane.
   let inner=Infinity,positive=false,negative=false
   for(let k=0;k<3;k++){
    const [x,y]=p[k],[u,v]=p[(k+1)%3]
    const dx=u-x,dy=v-y,c=x*v-y*u
    if(c>0)positive=true
    if(c<0)negative=true
    const t=limited(-(dx*x+dy*y)/Math.max(dx*dx+dy*dy,1e-18))
    inner=Math.min(inner,Math.hypot(x+dx*t,y+dy*t))
   }
   if(!positive||!negative)inner=0
   clearance=Math.min(clearance,Math.max(low-front,back-high,inner-radius))
  }
 }
 assert(clearance>.0015,'Guard or support strikes the swept rotor')
 return +(clearance*1000).toFixed(2)
}
function dimensions(name:string){
 const header=Buffer.alloc(24)
 const file=openSync('output/imagegen/'+name+'.png','r')
 try{assert.equal(readSync(file,header),24)}finally{closeSync(file)}
 assert.equal(header.toString('ascii',1,4),'PNG')
 const w=header.readUInt32BE(16),h=header.readUInt32BE(20)
 assert(Math.max(w,h)>=3840&&Math.min(w,h)>=2160,'Undersized source '+name+' '+w+'×'+h)
}
export function verify(all=false,masters=false){
 assert(Math.abs(bottom-.171875)<1e-9&&Math.abs(bottom+45*U-2.172125)<1e-9)
 const source=new Set<string>(),layers=new Set<number>(),motors=new Set<string>()
 let assemblies=0,triangles=0,screws=0,washers=0
 function check(b:Model,name:string,end:boolean){
  const fitted=seating(b,name)
  screws+=fitted.count
  washers+=fitted.rings
  assert.equal(b.solids.length,1,name+' collision hull')
  const hull=b.solids[0],occupied=new Set<number>()
  let floor=Infinity,extreme=-Infinity
  for(const actor of b.actors){
   if(actor.spec.type!=='fan')continue
   assert(!motors.has(actor.spec.id),'Duplicate rotor id')
   const rpm=Math.abs(actor.spec.rate)*30/Math.PI
   assert(rpm>=1041&&rpm<1053,'Invalid cooling fan speed')
   motors.add(actor.spec.id)
  }
  for(const s of b.sections.values()){
   assert.equal(s.distance,0,name+' has a distance cutoff')
   assert.equal(s.stamps.length,0,name+' has signage')
   assert.equal(s.count%3,0)
   const f=s.data
   for(let i=0;i<s.vertices;i++){
    const j=i*STRIDE,signal=f.getUint8(j+30)
    const n=surfaceID(f.getUint8(j+15),signal)
    assert(n>0&&n!==LETTERS&&circuits[signal&31],name+' missing or invalid surface')
    if(!layers.has(n)){
     const primary=isPrint(n)?plates[n-PRINT]:isSheet(n)?sheets[sheetIndex(n)]:undefined
     const secondary=finish(n).image
     assert(secondary&&secondary!==primary)
     if(primary)source.add(primary)
     source.add(secondary)
     layers.add(n)
    }
    const x=f.getFloat32(j,true),y=f.getFloat32(j+4,true),z=f.getFloat32(j+8,true)
    assert(Number.isFinite(x+y+z),name+' invalid coordinates')
    if(y<2.34){
     extreme=Math.max(extreme,z)
     if(end)assert(z>=-.02061,name+' end shroud exceeds compressed gasket')
     else assert(Math.abs(x)<=hull.hw-.0001,name+' lateral clearance')
    }
    floor=Math.min(floor,y)
   }
   const pos=(i:number,c:number)=>f.getFloat32(i*STRIDE+c*4,true)
   for(let i=0;i<s.count;i+=3){
    const j=s.ids[i],k=s.ids[i+1],l=s.ids[i+2]
    assert(Math.max(j,k,l)<s.vertices,name+' out of range')
    const x=pos(j,0),y=pos(j,1),z=pos(j,2)
    const ax=pos(k,0)-x,ay=pos(k,1)-y,az=pos(k,2)-z
    const bx=pos(l,0)-x,by=pos(l,1)-y,bz=pos(l,2)-z
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
    const area=Math.sqrt(nx*nx+ny*ny+nz*nz)
    assert(area>1e-11,name+' zero area')
    const alignment=(p:number)=>nx*f.getInt8(p*STRIDE+12)+ny*f.getInt8(p*STRIDE+13)+nz*f.getInt8(p*STRIDE+14)
    assert(alignment(j)+alignment(k)+alignment(l)>area*4,name+' normals or winding')
    assert(uvCheck(f,j,k,l),name+' invalid UV area')
    // A front-facing strip crossing an interior 150 mm-wide slot must be
    // present at each U centre. Ignore the surrounding rails and glazing.
    if(!end&&s.mode==='surface'&&nz>0&&z>.554&&z<.595&&Math.min(x,x+ax,x+bx)<.075&&Math.max(x,x+ax,x+bx)>-.075){
     const low=Math.min(y,y+ay,y+by),high=Math.max(y,y+ay,y+by)
     for(let slot=Math.max(0,Math.floor((low-bottom)/U));slot<45&&center(slot,1)<=high;slot++)
      if(center(slot,1)>=low)occupied.add(slot)
    }
   }
   triangles+=s.count/3
  }
  assert(Math.abs(floor)<1e-5,name+' feet')
  assert(extreme-hull.z-hull.hd<.205,name+' exceeds operator clearance')
  if(!end)assert.equal(occupied.size,45,name+' slot occupancy')
  assemblies++
 }
 for(const style of kinds){
  const variants=all?Array.from({length:26},(_,i)=>i+1):[1,2,4,11]
  for(const n of variants)for(const side of all?['A','B']:[n%2?'A':'B']){
   const b=new Model()
   rack(b,[0,0,0],0,n,side,style,.706)
   check(b,style+' '+side+n,false)
  }
 }
 for(const [i,face] of faces.entries()){
  const b=new Model()
  endcap(b,...face)
  check(b,'end '+i,true)
 }
 assert.equal(motors.size,9)
 if(masters)for(const image of source)dimensions(image)
 const routing=[0,3,6,-4,-6].map(clearances)
 return {assemblies,triangles,screws,washers,rotors:motors.size,rotorGapMM:rotorClearance(),sources:source.size,masters,routing}
}
if(import.meta.main)console.log(verify(process.argv.includes('--all'),process.argv.includes('--masters')))
