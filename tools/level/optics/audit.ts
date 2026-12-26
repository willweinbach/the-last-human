/**
 * Offline QA for the shop drawings. Run from the project root with
 * node tools/level/optics/audit.ts. This does not assemble or render a level.
 */
import {strict as check} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {STRIDE,circuits,type Circuit} from '../../../shared/level.ts'
import {surfaceID,isPrint,sheetIndex} from '../../../shared/surface-id.ts'
import {finish} from '../../../shared/finish.ts'
import {sheets} from '../../../shared/library.ts'
import {plates,PRINT} from '../../../shared/plates.ts'
import type {Room,Vec} from '../../../shared/site.ts'
import {Model} from '../geometry.ts'
import {O,Y,nY,X,Z,nZ,sub,cross,len,dot,add,mul} from '../frame.ts'
import {bar,strip,can,beacon} from '../sitekit.ts'

const assets=new Set<string>()
let cases=0,triangles=0,contacts=0
let glassClearance=Infinity,shaftClearance=Infinity
const signalScale=.00138

// A ray into the assembled exterior must first meet the requested surface.
// This also detects a missing or inward-facing panel covering a fitting.
function contact(b:Model,origin:Vec,dir:Vec,expected:number){
 let first=Infinity
 for(const seg of b.sections.values()){
  const d=seg.data
  const point=(j:number):Vec=>[d.getFloat32(j*STRIDE,true),d.getFloat32(j*STRIDE+4,true),d.getFloat32(j*STRIDE+8,true)]
  for(let k=0;k<seg.count;k+=3){
   const a=point(seg.ids[k]),u=sub(point(seg.ids[k+1]),a),v=sub(point(seg.ids[k+2]),a)
   const t=sub(origin,a),h=cross(dir,v),det=dot(u,h)
   if(det<1e-12)continue
   const p=dot(t,h)/det,q=dot(dir,cross(t,u))/det
   if(p< -1e-6||q< -1e-6||p+q>1.000001)continue
   const dist=dot(v,cross(t,u))/det
   if(dist>=0&&dist<first)first=dist
  }
 }
 check.ok(Math.abs(first-expected)<.00002,b.room+' contact '+origin+' hits at '+first+' expected '+expected)
 contacts++
}

// The shaft is fixed while the carrier revolves around Y. Check closest
// approach along each chord, including the middle of a polygonal side.
function shaft(a:Vec,c:Vec,e:Vec){
 const oriented=(p:Vec,q:Vec)=>p[0]*q[2]-q[0]*p[2]
 const signs=[oriented(a,c),oriented(c,e),oriented(e,a)]
 check.ok(Math.min(...signs)<=0&&Math.max(...signs)>=0,'Rotor triangle crosses shaft')
 for(const [p,q] of [[a,c],[c,e],[e,a]]){
  const [x,,z]=sub(q,p),l2=x*x+z*z
  const t=l2?Math.max(0,Math.min(1,-(p[0]*x+p[2]*z)/l2)):0
  const gap=Math.hypot(p[0]+t*x,p[2]+t*z)/signalScale-7.85
  shaftClearance=Math.min(shaftClearance,gap)
  check.ok(gap>.07,'Carrier touches shaft')
 }
}

function half(v:number){
 const e=(v>>10)&31,m=v&1023
 if(e===31)throw Error('Nonfinite UV')
 return (v&32768?-1:1)*(e===0?m*2**-24:(1+m/1024)*2**(e-15))
}

function checkPart(room:Room,draw:(b:Model)=>void){
 const b=new Model()
 b.room=room
 b.part('lamp',()=>draw(b))
 check.ok(b.sections.size)
 const layers=new Set<number>()
 for(const seg of b.sections.values()){
  const {data:d,ids,vertices:n,count}=seg
  check.ok(n>0&&count>0&&count%3===0)
  check.equal(seg.distance,0,'A luminaire part should not fade out')
  const p=(j:number):Vec=>[d.getFloat32(j*STRIDE,true),d.getFloat32(j*STRIDE+4,true),d.getFloat32(j*STRIDE+8,true)]
  const normal=(j:number):Vec=>[d.getInt8(j*STRIDE+12)/127,d.getInt8(j*STRIDE+13)/127,d.getInt8(j*STRIDE+14)/127]
  const layer=(j:number)=>surfaceID(d.getUint8(j*STRIDE+15),d.getUint8(j*STRIDE+30))
  const uv=(j:number,offset:number)=>{
   const v=d.getUint16(j*STRIDE+offset,true)
   return isPrint(layer(j))?v/65535:half(v)
  }
  for(let j=0;j<n;j++){
   check.ok(Math.abs(len(normal(j))-1)<.01,'A normal was not a unit vector')
   check.ok(circuits[d.getUint8(j*STRIDE+30)&31],'Unknown electrical circuit')
   layers.add(layer(j))
   if(seg.actor!==undefined){
    // The narrowest internal flute and the largest facet sag bound the
    // clearance at every angle, including frames between animation steps.
    const [x,y,z]=p(j)
    const h=y/signalScale
    const r=Math.min(44.81,44.81-(h-50.4)*1.13/63.32,43.68-(h-113.72)*.34/4.5,43.34-(h-118.22)*1.33/3.88)
    const gap=(r-.36)*Math.cos(Math.PI/72)-Math.hypot(x,z)/signalScale
    glassClearance=Math.min(glassClearance,gap)
    check.ok(gap>.3,'Reflector strikes the internal prisms')
    check.ok(h>42.1&&h<119.4,'Reflector touches the fixed housing')
   }
  }
  for(let j=0;j<count;j+=3){
   const a=ids[j],c=ids[j+1],e=ids[j+2]
   check.ok(a<n&&c<n&&e<n,'Index outside vertex buffer')
   check.ok(layer(a)===layer(c)&&layer(a)===layer(e),'Triangle straddles a material boundary')
   const area=cross(sub(p(c),p(a)),sub(p(e),p(a)))
   check.ok(len(area)>1e-13,'Zero-area or nonfinite triangle')
   if(dot(area,add(normal(a),add(normal(c),normal(e))))< -1e-5*len(area)){
    check.fail('Reversed triangle '+[room,j,p(a),p(c),p(e),layer(a)].join(' '))
   }
   const u=uv(a,16),v=uv(a,18)
   const det=(uv(c,16)-u)*(uv(e,18)-v)-(uv(e,16)-u)*(uv(c,18)-v)
   if(!(Math.abs(det)>1e-14)){
    check.fail('Collapsed packed UVs '+[room,j,p(a),p(c),p(e),layer(a)].join(' '))
   }
   if(seg.actor!==undefined)shaft(p(a),p(c),p(e))
  }
  triangles+=count/3
 }
 for(const id of layers){
  const primary=isPrint(id)?plates[id-PRINT]:sheets[sheetIndex(id)]
  const secondary=finish(id).image
  check.ok(primary&&secondary&&primary!==secondary,'A surface needs independent base and finish maps')
  assets.add(primary);assets.add(secondary)
 }
 cases++
 return b
}

/** Cross-sections at each joint must be completely covered by the
 * backing seal. Testing both ends catches a taper peeking past the cap. */
function sealedEnds(b:Model,l:number,w:number){
 const [s]=b.sections.values()
 const d=s.data
 const p=(i:number):Vec=>{
  const x=d.getFloat32(i*STRIDE,true),y=d.getFloat32(i*STRIDE+4,true),z=d.getFloat32(i*STRIDE+8,true)
  return w>l?[-z,y,x]:[x,y,z]
 }
 for(const sign of [-1,1]){
  const z=sign*Math.max(l,w)*.5
  const rim=new Map<number,Vec>()
  for(let i=0;i<s.vertices;i++){
   const q=p(i)
   if(Math.abs(q[2]-z)<1e-6)rim.set(i,q)
  }
  const inside:((q:Vec)=>boolean)[]=[]
  for(let i=0;i<s.count;i+=3){
   const a=rim.get(s.ids[i]),c=rim.get(s.ids[i+1]),e=rim.get(s.ids[i+2])
   if(!(a&&c&&e)||d.getInt8(s.ids[i]*STRIDE+(w>l?12:14))!==-sign*127)continue
   const test=(v:Vec,r:Vec,q:Vec)=>sign*((r[0]-v[0])*(q[1]-v[1])-(r[1]-v[1])*(q[0]-v[0]))<1e-8
   inside.push(q=>test(a,c,q)&&test(c,e,q)&&test(e,a,q))
  }
  check.ok(rim.size>0&&inside.length>0)
  for(const v of rim.values())if(!inside.some(fn=>fn(v))){
   check.fail('Exposed joint at '+b.room+' '+v)
  }
 }
}

const linear:[Room,number,number,Circuit][]=[
 ['spine',2.39,.128,'house'],['plant',2.42,.155,'house'],
 ['lobby',6.466,.089,'house'],['lobby',2.907,.065,'house'],['lobby',1.663,.065,'house'],['lobby',3.624,.065,'house'],
 ['staff',2.182,.152,'house'],['staff',1.852,.169,'house'],['staff',.137,1.832,'work'],['ops',2.651,.166,'house'],
 ['archive',2.37,.101,'work'],['archive',2.71,.168,'house'],['archive',2.876,.135,'house'],
 ['compute',2.71,.168,'house'],['compute',1.96,.168,'house'],['compute',2.876,.135,'house'],
 ['compute',1.336,.079,'work'],['plant',1.296,.083,'work']
]
for(const [room,l,w,c] of linear){
 const b=checkPart(room,m=>strip(m,O,l,w,'#eef4ff',21,c,5.2,5.64))
 check.equal(b.lamps.length,1)
 const [source]=b.lamps
 check.equal(source.circuit,c)
 check.equal(source.watts,21)
 check.equal(source.range,5.64)
 check.deepEqual(source.size,[Math.min(l,w),Math.max(l,w)])
 check.ok(len(sub(source.p,[0,-.045,0]))<1e-6)
 check.ok(len(sub(source.n,nY))<1e-6)
 check.ok(Math.abs(dot(source.n,source.u))<1e-6)
 check.equal(b.sections.size,1,'Solid lamps should batch with their room')
 sealedEnds(b,l,w)
 const L=Math.max(l,w)
 const axis=(x:number,y:number,z:number):Vec=>w>l?[z,y,-x]:[x,y,z]
 const wet=room==='plant'&&c==='house'
 const opal=c==='house'&&['staff','ops','lobby'].includes(room)
 const center=wet?-.0268:opal?-.0126:-.0149
 contact(b,axis(0,-.2,L*.127),Y,.2+center)
 for(const sign of [-1,1]){
  contact(b,axis(.0077,.0568,sign*(L/2+.1)),axis(0,0,-sign),room==='lobby'?.096:.0848)
  const station=room==='spine'?1.04:wet?1.06:L*.372
  contact(b,axis(0,.18,sign*station),nY,.18-.0835)
 }
 if(room!=='lobby'){
  // The bit well is 1.14 mm below the crown. Check both the centre and
  // a point just outside the narrowest part of one lobe for breakout.
  const x=Math.min(l,w)*.5-.0065
  const d=.1-(.0152-.00225)
  contact(b,axis(x,.0346,L/2+.1),axis(0,0,-1),d-.00103)
  const r=.00218
  const h=.00217-.00073*(r-.00169*.745)/(.00351-.00169*.745)
  contact(b,axis(x-Math.sin(.72)*r,.0346+Math.cos(.72)*r,L/2+.1),axis(0,0,-1),d-h)
 }
 if(c==='house'&&L>2.1&&room!=='lobby'&&room!=='staff'){
  const seat=wet?.02355:.01877
  const lensDepth=.01228*(room==='ops'?12/21:1)
  contact(b,axis(0,-.2,L/2-.059),Y,.2-seat-lensDepth)
  contact(b,axis(0,-.2,L/2-.094),Y,.2-seat-.00068)
  contact(b,axis(0,-.2,L/2-.021),Y,.2-seat-.00076)
  if(wet)contact(b,axis(w*.405,-.2,L/2-.055),Y,.2-.0209)
 }
 if(room==='plant'&&c==='work')contact(b,[-.21,.026,.568],X,.21-.0605-.0207)
}
// This actual installed cap once lost an entire triangle's UV area when
// the texture phase was quantized, even though a drawing at the origin passed.
checkPart('archive',b=>b.at([-8.459,3.052,-7.564],Math.PI/2,()=>{
 strip(b,O,2.876,.135,'#fff6e7',58,'house',5.07,6.3)
}))
for(const [room,r] of [['staff',.137],['lobby',.14],['lobby',.108]] as const){
 const b=checkPart(room,m=>can(m,O,r,'#fef8e5',15))
 check.deepEqual(b.lamps[0].size,[1.62*r,1.62*r])
 check.equal(b.lamps[0].p[1],-.04)
 contact(b,[.003,-.2,.00175],Y,.2086)
}
for(const normal of [X,Y,nY,Z,nZ,[.48,-.6,.64] as Vec]) {
 const b=checkPart('spine',m=>bar(m,O,[.31,.043],normal,'#ffffff',7.22))
 contact(b,mul(normal,.2),mul(normal,-1),.2)
 check.ok(dot(normal,b.lamps[0].n)>.999)
 check.ok(Math.abs(dot(normal,b.lamps[0].u))<1e-6)
}
const signal=checkPart('plant',m=>beacon(m,O,'proof','hazard','#ff371b',1.38))
check.deepEqual(signal.actors.map(a=>a.spec),[{type:'beacon',id:'proof',rate:4.62}])
check.equal(signal.lamps.length,0,'The plant rig provides the relay light')
const register=JSON.parse(readFileSync('design/native/verified.json','utf8'))
for(const id of assets){
 const item=register.certified.find((m:{id:string})=>m.id===id)
 const bytes=readFileSync('output/imagegen/'+id+'.png')
 check.equal(createHash('sha256').update(bytes).digest('hex'),item?.sourceDigest,'Uncertified 4K source '+id)
 check.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)].sort((a,b)=>a-b),[2160,3840])
}
console.log(contacts+' surface checks. Minimum radial clearance in mm at 1× is '+glassClearance.toFixed(3)+' to the globe and '+shaftClearance.toFixed(3)+' to the spindle.')
console.log(cases+' fixture variants, '+triangles+' verified triangles and '+assets.size+' distinct 4K sources')
