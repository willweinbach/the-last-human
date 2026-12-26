/** Fleet body. Dimensions are local metres. Both the bonded windscreen
 * and the cab door are sampled against the same continuously curved skin
 * as the roof, scuttle and wheel margins. +Z points down the hood. */
import {Vector2} from 'three'
import {clamp,mix,type Vec,type Point} from '../../../shared/site.ts'
import {unit,len,sub,add,cross,dot,mul,Z} from '../frame.ts'
import {round,type Path} from '../formed.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {mould} from './profiles.ts'

export const fleet=M.surface('#bbbfbd',.266,.185,'fleetTopcoat',.620)
export const under=M.surface('#27292c',.621,.05,'lead',2.81)
export const trim=M.surface('#292f34',.396,.196,'abs',4.758)
export const glass=M.surface('#223143',.132,.438,'glass',.874)
export const axles=[-1.678,1.675]
const rubber=M.surface('#171b1e',.64,.018,'hubSeal',8.14)
const frit=M.surface('#151719',.197,.181,'glass',1.71)
const handle=M.surface('#596064',.343,.636,'steel',2.136)
const lacquer=M.surface('#abadac',.324,.165,'enamel',2.336)
const sweep=(n:number,fn:(k:number)=>number)=>Array.from({length:n+1},(_,j)=>fn(j/n))
const sides=[-1,1]
const arch=.457
const around=sweep(30,t=>-Math.cos(t*Math.PI))

// Interpolate the orthographic stations without overshooting at the
// transition from the crown to the windshield or the return at the nose.
function curve(keys:Point[]){
 const slope=(k:number)=>(keys[k+1][1]-keys[k][1])/(keys[k+1][0]-keys[k][0])
 const slopes=keys.map((_,k)=>{
  if(!k||k===keys.length-1)return slope(k?k-1:0)
  const a=slope(k-1),d=slope(k)
  return a*d>0?2*a*d/(a+d):0
 })
 return (z:number)=>{
  let i=0
  while(i<keys.length-2&&keys[i+1][0]<z)i++
  const [x,y]=keys[i],[u,v]=keys[i+1],d=u-x,t=clamp((z-x)/d)
  return y+(v-y)*t*t*(3-2*t)+d*t*(1-t)*(slopes[i]*(1-t)-slopes[i+1]*t)
 }
}
const crown=curve([[-2.798,2.456],[-2.767,2.517],[-2.682,2.563],[-2.49,2.581],[-1.5,2.587],
 [-.41,2.583],[.24,2.571],[.677,2.551],[.882,2.527],[1.017,2.493],[1.137,2.437],
 [1.245,2.347],[1.484,2.101],[1.778,1.792],[1.983,1.586],[2.094,1.493],[2.176,1.45],
 [2.329,1.409],[2.488,1.355],[2.623,1.296],[2.713,1.233],[2.75,1.18],[2.767,1.121]])
const beam=curve([[-2.798,.907],[-2.753,.961],[-2.663,.995],[-2.406,1.004],
 [-1.54,1.009],[-.753,1.003],[.136,1.007],[.953,1.001],[1.679,1.016],[2.114,.996],
 [2.394,.961],[2.551,.926],[2.655,.895],[2.713,.866],[2.75,.82],[2.767,.765]])
const tumble=curve([[.336,-.062],[.403,-.039],[.516,-.017],[.674,-.009],[.93,0],
 [1.133,-.002],[1.257,-.007],[1.316,-.013],[1.477,-.026],[1.826,-.044],
 [2.113,-.066],[2.312,-.086],[2.487,-.11]])
const drop=curve([[-2.8,.063],[-2.51,.054],[.65,.055],[1.042,.072],[1.234,.093],
 [1.735,.115],[2.052,.099],[2.231,.063],[2.65,.058],[2.767,.042]])
const rise=curve([[-2.798,.147],[-2.41,.216],[.67,.21],[1.081,.144],[1.414,.121],
 [1.915,.109],[2.22,.162],[2.591,.162],[2.767,.115]])
const radius=curve([[-2.798,.098],[-2.441,.158],[.592,.154],[1.07,.096],[1.283,.067],
 [1.756,.065],[2.12,.069],[2.284,.103],[2.492,.129],[2.711,.094],[2.767,.073]])
function width(y:number,z:number){return beam(z)+tumble(y)}
function gutter(z:number){
 const h=crown(z)-drop(z),e=h-rise(z),w=width(e,z)
 return {h,e,w,r:radius(z),x:w-radius(z)}
}
function top(x:number,z:number){
 const t=Math.abs(x)/gutter(z).x
 // A shallow pair of draw lines on the hood rises from the plenum.
 const taper=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)}
 const y=.016*Math.exp(-Math.pow((t-.779)/.089,2))*taper((z-2.18)/.121)*taper((2.707-z)/.117)*taper((1-t)/.12)
 return crown(z)-drop(z)*(.81*t*t+.19*t**6)+y
}
function floor(z:number){
 for(const a of axles)if(Math.abs(z-a)<arch)return .403+Math.sqrt(Math.max(0,arch**2-(z-a)**2))
 return .403
}
const stations=[-2.798,-2.78,-2.753,-2.71,-2.659,-2.542,-2.406,-2.277,
 ...around.map(t=>axles[0]+t*arch),...sweep(18,t=>-1.157+1.966*t),.875,.946,1.011,1.064,1.12,1.172,
 ...around.map(t=>axles[1]+t*arch),...sweep(22,t=>2.153+.476*t),
 2.64,2.651,2.662,2.673,2.684,2.695,2.706,2.717,2.728,2.739,2.75,2.759,2.767]

// Developed strips. The UV origin is local to each stamping and the
// texture distances follow the roll of the surface, including the hood.
type UV=(p:Vec,i:number,k:number)=>Point
type Normal=(p:Vec,row:number,index:number)=>Vec|undefined
function net(b:Model,rows:Vec[][],target:Vec,paint:M.Paint,uv:UV,normal?:Normal){
 const {s,style}=b.patchData(paint),n=rows.length,m=rows[0].length
 s.reserve(m*n,6*(n-1)*(m-1))
 let flip=false
 for(const [i,line] of rows.entries())for(const [j,p] of line.entries()){
  const du=sub(line[Math.min(m-1,j+1)],line[Math.max(0,j-1)])
  const dv=sub(rows[Math.min(n-1,i+1)][j],rows[Math.max(0,i-1)][j])
  const nrm=unit(cross(du,dv))
  if(!i&&!j)flip=dot(nrm,target)<0
  const [x,y]=uv(p,i,j),k=s.vertices
  const shade=normal?.(p,i,j)??mul(nrm,flip?-1:1)
  s.put(b.frame.world(p),b.frame.axis(shade),x*paint.repeat,y*paint.repeat,style)
  if(i&&j){
   // Near a vertical arch the following station rises by centimetres
   // over a few millimetres of run. Split the skewed cell on its short
   // diagonal so a triangle cannot bridge the curvature of the sill.
   const a=k-m-1,c=flip?k-1:k-m,d=flip?k-m:k-1
   if(len(sub(rows[i-1][j-1],p))>1.5*len(sub(rows[i-1][j],line[j-1])))s.quad(c,k,d,a)
   else s.quad(a,c,k,d)
  }
 }
}
function end(b:Model,line:Vec[],paint:M.Paint,normal:Vec){
 const {s,style}=b.patchData(paint),first=s.vertices
 const center=mul(line.reduce(add),1/line.length)
 const U=(p:Vec)=>Math.abs(normal[2])>.9?p[0]:p[2]
 s.reserve(line.length+1,3*line.length)
 for(const p of [center,...line])s.put(b.frame.world(p),b.frame.axis(normal),U(p)*paint.repeat,-p[1]*paint.repeat,style)
 for(let i=0;i<line.length;i++){
  const j=(i+1)%line.length
  const front=dot(cross(sub(line[i],center),sub(line[j],center)),normal)>0
  s.tri(first,first+1+(front?i:j),first+1+(front?j:i))
 }
}
function shoulder(side:number,z:number,t:number){
 const {h,e,w,r,x}=gutter(z)
 const q=drop(z)*2.76/x
 const d=(width(e+.002,z)-width(e-.002,z))/.004
 const a=rise(z)
 const P:Vec=[side*x,h,z],C:Vec=[side*(x+r*.534),h-r*.534*q,z]
 const S:Vec=[side*(w+d*a*.534),e+a*.534,z],B:Vec=[side*w,e,z]
 return add(add(mul(P,(1-t)**3),mul(C,3*t*(1-t)**2)),add(mul(S,3*t*t*(1-t)),mul(B,t*t*t)))
}
// The skin and shoulder are cut as separate UV islands. Take a common
// tangent on both sides of each pressed transition, including the brow
// and the return at the wheel arches, to keep the painted reflection whole.
function crownNormal([x,,z]:Vec){
 const a=Math.max(stations[0],z-.0005),c=Math.min(stations.at(-1)!,z+.0005)
 return unit([(top(x-.0005,z)-top(x+.0005,z))/.001,1,(top(x,a)-top(x,c))/(c-a)])
}
function sideNormal([x,y,z]:Vec){
 const a=Math.max(stations[0],z-.0005),c=Math.min(stations.at(-1)!,z+.0005)
 return unit([Math.sign(x),(width(y-.0005,z)-width(y+.0005,z))/.001,(width(y,a)-width(y,c))/(c-a)])
}
function body(b:Model){
 const heights=stations.map(crown),run=[0]
 for(let i=1;i<stations.length;i++)run.push(run[i-1]+Math.hypot(heights[i]-heights[i-1],stations[i]-stations[i-1]))
 const spans=[0,.125,.25,.375,.5,.58,.641,.685,.714,.741,.76,.779,.798,.817,.844,.872,.907,.954,1]
 const roof=stations.map(z=>[...spans.slice(1).reverse().map(t=>-t),...spans].map((t):Vec=>{
  const x=t*gutter(z).x
  return [x,top(x,z),z]
 }))
 net(b,roof,[0,1,0],fleet,([x],i)=>[x,run[i]],crownNormal)
 const caps=[roof[0].slice(),roof.at(-1)!.slice()]
 for(const side of sides){
  const sections=stations.map(z=>sweep(11,t=>t).map(t=>shoulder(side,z,t)))
  const flank=stations.map(z=>sweep(21,t=>t).map((t):Vec=>{
   const y=mix(floor(z),gutter(z).e,t)
   return [side*width(y,z),y,z]
  }))
  const arcs=sections.map(L=>{
   const d=[0]
   for(let i=1;i<L.length;i++)d.push(d.at(-1)!+len(sub(L[i],L[i-1])))
   return d
  })
  net(b,sections,[side,1,0],fleet,(_,i,j)=>[run[i],arcs[i][j]],
   (p,_,j)=>j===0?crownNormal(p):j===sections[0].length-1?sideNormal(p):undefined)
  net(b,flank,[side,0,0],fleet,([,y,z])=>[z,-y],sideNormal)
  for(const k of [0,1]){
   const i=k?stations.length-1:0
   const row=[...sections[i].slice(1),...flank[i].slice(0,-1).reverse()]
   if(side===1)caps[k].push(...row)
   else caps[k].unshift(...row.reverse())
  }
  for(const z of axles){
   const edge=flank.filter(r=>Math.abs(r[0][2]-z)<arch+.00001).map(r=>r[0])
   const inner=edge.map(([,y,u]):Vec=>[side*.799,y,u])
   end(b,inner,under,[side,0,0])
   net(b,[edge,inner],[0,0,1],under,([x],_,j)=>[x,Math.PI*arch*j/(around.length-1)])
   const band=[[-.008,-.004],[-.006,.009],[.001,.019],[.021,.021],[.032,.013],[.035,-.003]]
   const strips=band.map(([a,h])=>around.map((t):Vec=>{
    const y=.403+(arch+a)*Math.sqrt(1-t*t),u=z+(arch+a)*t
    return [side*(width(y,u)+h),y,u]
   }))
   const travel=[0]
   for(let i=1;i<band.length;i++)travel.push(travel[i-1]+Math.hypot(band[i][0]-band[i-1][0],band[i][1]-band[i-1][1]))
   net(b,strips,[side,0,1],trim,(_,i,j)=>[Math.PI*arch*j/(around.length-1),travel[i]])
  }
 }
 end(b,caps[1],fleet,Z)
 end(b,caps[0],under,[0,0,-1])
 b.box([0,.433,0],[1.595,.201,5.302],under,.036)
}

// A die is expressed in metres on the developed sheet. Its offset
// curves are returned to the host surface individually, so a reveal
// cannot lift away from the tumblehome or bury its opposite corners.
type Form=(u:number,v:number,lift:number)=>Vec
export function seal(b:Model,path:Path,form:Form,dir:Vec,lands:[number,number,M.Paint][],fill?:M.Paint,size=.113,strip=false){
 const rim:Path=[]
 for(const [j,v] of path.entries()){
  const next=path[(j+1)%path.length],n=Math.ceil(v.distanceTo(next)/size)
  for(let i=0;i<n;i++)rim.push(v.clone().lerp(next,i/n))
 }
 const n=rim.length
 const inset=rim.map((v,i)=>{
  const p=rim[(i+n-1)%n],q=rim[(i+1)%n]
  const a=new Vector2(p.y-v.y,v.x-p.x).normalize()
  const c=new Vector2(v.y-q.y,q.x-v.x).normalize()
  const m=a.clone().add(c).normalize()
  return m.divideScalar(Math.max(.42,m.dot(a)))
 })
 const edges=lands.map(([d,h])=>rim.map((p,i)=>form(p.x+d*inset[i].x,p.y+d*inset[i].y,h)))
 const arc=[0]
 for(let j=1;j<=n;j++)arc.push(arc[j-1]+rim[j-1].distanceTo(rim[j%n]))
 for(const [k,[d,h,paint]] of lands.entries()){
  if(k===0)continue
  const w=Math.hypot(d-lands[k-1][0],h-lands[k-1][1])
  const rows=edges.slice(k-1,k+1).map(a=>[...a,a[0]])
  net(b,rows,dir,paint,(_,i,j)=>[arc[j],w*i])
 }
 if(!fill)return
 const [d,h]=lands.at(-1)!
 const inner=rim.map((p,i)=>p.clone().addScaledVector(inset[i],d))
 const center=inner.reduce((a,p)=>a.add(p),new Vector2()).divideScalar(n)
 // The cowl is only a few centimetres high and runs across the van.
 // Stitch opposite edges directly so a triangle cannot bridge the
 // curvature from the spindle housing to the centre of the vehicle.
 if(strip){
  const edge=inner.slice(0,n/2)
  if(n%2||edge.some((p,i)=>Math.abs(p.x-inner[n-1-i].x)>1e-7))throw Error('Unpaired pressing')
  const lines=[0,.5,1].map(t=>edge.map((p,i)=>p.clone().lerp(inner[n-1-i],t)))
  net(b,lines.map(line=>line.map(p=>form(p.x,p.y,h))),dir,fill,
   (_,i,j)=>[lines[i][j].x-center.x,center.y-lines[i][j].y])
  return
 }
 const layers=Math.max(1,Math.floor(Math.min(...inner.map(p=>p.distanceTo(center)))/Math.min(size,.073)))
 const {s,style}=b.patchData(fill)
 s.reserve(n*layers+1,n*(layers*6-3))
 const write=({x,y}:Vector2)=>{
  const p=form(x,y,h)
  const u=sub(form(x+.001,y,h),form(x-.001,y,h))
  const v=sub(form(x,y+.001,h),form(x,y-.001,h))
  const N=unit(cross(u,v))
  s.put(b.frame.world(p),b.frame.axis(mul(N,dot(N,dir)<0?-1:1)),(x-center.x)*fill.repeat,(center.y-y)*fill.repeat,style)
 }
 const pivot=s.vertices
 write(center)
 const mid=form(center.x,center.y,h),a=edges.at(-1)!
 const reverse=dot(cross(sub(a[0],mid),sub(a[1],mid)),dir)<0
 for(let k=1;k<=layers;k++){
  const start=s.vertices
  for(const p of inner)write(center.clone().lerp(p,k/layers))
  for(let i=0;i<n;i++){
   const j=(i+1)%n,l=start+(reverse?j:i),r=start+(reverse?i:j)
   if(k===1)s.tri(pivot,l,r)
   else s.quad(l-n,l,r,r-n)
  }
 }
}

export function corners(points:[number,number,number][],count=5):Path{
 const v=points.map(([x,y])=>new Vector2(x,y))
 const out:Path=[]
 for(const [i,p] of v.entries()){
  const a=v[(i+v.length-1)%v.length],c=v[(i+1)%v.length]
  const r=Math.min(points[i][2],p.distanceTo(a)*.49,c.distanceTo(p)*.49)
  const lo=a.clone().sub(p).setLength(r),hi=c.clone().sub(p).setLength(r)
  for(let j=0;j<=count;j++){
   const t=j/count
   out.push(p.clone().addScaledVector(lo,(1-t)**2).addScaledVector(hi,t*t))
  }
 }
 return out
}
const lip:[number,number,M.Paint][]=[
 [0,-.002,rubber],[.009,.009,rubber],[.018,.013,trim],[.024,.014,frit],[.045,.012,frit]]
const fold:[number,number,M.Paint][]=[
 [0,-.001,fleet],[.003,.002,lacquer],[.009,.0025,rubber],[.012,.0038,lacquer],[.018,-.001,fleet]]
function windshield(b:Model){
 // A 1.36 m developed sheet wraps backwards at its outer edges. The
 // scuttle and the two articulated wiper blades follow this same bend.
 const wind:Form=(u,v,h)=>{
  const t=(v+.68)/1.36
  const x=u*(1.03-.131*t+.018*Math.sin(Math.PI*t)),z=2.146-.97*t-(.083-.014*t)*u*u
  return [x,top(x,z)+h,z]
 }
 seal(b,round(0,0,1.663,1.36,.109,8),wind,[0,.8,1],lip,glass)
 const plenum:Form=(u,v,h)=>{
  const z=2.154-.79*v-.084*u*u
  return [u,top(u,z)+h,z]
 }
 seal(b,round(0,-.048,1.666,.117,.037,5),plenum,[0,1,.35],[
  [0,-.0015,trim],[.008,.018,rubber],[.023,.02,trim]],trim,.045,true)
 for(let j=-13;j<=13;j++){
  const u=.048*j
  const p=plenum(u,-.043,.0215),q=plenum(u,-.084,.0215)
  b.cylinder(p,q,.0043,under,8)
 }
 for(const s of sides){
  const center=.379*s,d=s<0?.312:.274
  const hub=plenum(center+.143,-.036,.019)
  b.lathe(hub,add(hub,[0,.044,0]),[[0,.032],[.12,.032],[.21,.028],
    [.84,.024],[.95,.0235],[1,.021]],trim,24)
  b.cylinder(add(hub,[0,.044,0]),add(hub,[0,.047,0]),.015,under,16)
  b.cylinder(add(hub,[0,.047,0]),add(hub,[0,.053,0]),.0108,handle,6)
  const wipe=(u:number,h:number,v=0)=>wind(center+u,-.517+u*.098+v,h)
  // A swept rubber edge, rolled carrier and two sprung pressure arms.
  // The three pivot pins are transverse to the glass at their stations.
  const blade=sweep(16,k=>(2*k-1)*d)
  b.tube(blade.map(t=>wipe(t,.016)),.0039,rubber,8)
  const carrier:Point[]=[[-.0056,.019],[-.0062,.022],[-.0054,.029],[-.003,.032],
   [.003,.032],[.0054,.029],[.0062,.022],[.0056,.019]]
  const rows=carrier.map(([v,h])=>blade.map(t=>wipe(t,h,v)))
  const arc=[0,.0031,.0102,.014,.020,.0238,.0309,.034]
  net(b,rows,Z,trim,([x],i)=>[x,arc[i]])
  for(const sign of sides){
   end(b,rows.map(r=>r[sign>0?r.length-1:0]),trim,[sign,0,0])
   b.tube([wipe(0,.046),wipe(sign*.123,.041),wipe(sign*.189,.029)],.0057,under,8,.018)
  }
  b.lathe(wipe(0,.026),wipe(0,.047),[[0,.012],[.77,.012],[1,.01]],trim,14)
  b.tube([add(hub,[0,.036,0]),wipe(.115,.043),wipe(.079,.054),
   wipe(.043,.052),wipe(0,.046)],.0084,trim,10,.021)
  for(const u of [-.189,0,.189]){
   const h=u?.029:.046
   b.cylinder(wipe(u,h,-.011),wipe(u,h,.011),u?.0058:.007,handle,10)
  }
 }
 const hood:Form=(x,v,h)=>{
  const z=2.22-v-.083*x*x
  return [x,top(x,z)+h,z]
 }
 // A folded bonnet edge sits almost flush with the wing. The contour
 // is sampled on the steel so the dark separation stays a narrow seam.
 seal(b,corners([[-.68,-.483,.098],[.68,-.483,.098],[.74,.005,.07],[-.74,.005,.07]],10),
  hood,[0,1,.3],[[0,-.001,fleet],[.002,.0012,lacquer],[.006,.0013,rubber],
   [.008,.0017,lacquer],[.011,.0015,fleet],[.017,-.001,fleet]],undefined,.033)
}

// A snap-on TPO rubbing strip follows the panel gaps. On the fixed
// quarter and front wing its rising edge follows the wheel opening.
// The small undercut beneath the crown catches a line of shadow.
function cladding(b:Model,s:number,skin:Form){
 const profile:Point[]=[
  [.074,-.002],[.072,.004],[.068,.009],[.061,.014],[.053,.017],
  [.031,.020],[.018,.021],[.011,.020],[.008,.018],[.005,.018],
  [.001,.021],[-.009,.023],[-.038,.022],[-.053,.019],
  [-.064,.014],[-.071,.008],[-.074,.002],[-.0765,-.002]
 ]
 const run=[0]
 for(let i=1;i<profile.length;i++)run.push(run[i-1]+Math.hypot(
  profile[i-1][0]-profile[i][0],profile[i-1][1]-profile[i][1]))
 const pieces:Point[]=[[-2.595,-2.158],[-1.166,.386],[.504,1.144],[2.178,2.57]]
 for(const [k,[a,d]] of pieces.entries()){
  const n=Math.ceil((d-a)/.06)
  const rows=profile.map(([v,h])=>{
   const y=.739+v,wheel=Math.sqrt((arch+.048)**2-(y-.403)**2)
   const start=k===3?axles[1]+wheel:a
   const end=k===0?axles[0]-wheel:k===2?d+.58*v:d
   const lift=.014*Math.max(0,(Math.abs(v)-.049)/.0275)**2
   const length=end-start-2*lift
   const cuts=[0,.003,.007,.013]
   const steps=[...cuts,...sweep(n,t=>.023+(length-.046)*t),...cuts.reverse().map(t=>length-t)]
   return steps.map(t=>{
    const edge=clamp(Math.min(t,length-t)/.023)
    const z=start+lift+t
    return skin(z,y,-.002+(h+.002)*(1-(1-edge)**2))
   })
  })
  net(b,rows,[s,0,0],trim,([,,z],i)=>[z-(a+d)*.5,run[i]])
 }
}
function doors(b:Model,s:number){
 const N:Vec=[s,0,0]
 const skin:Form=(z,y,h)=>[s*(width(y,z)+h),y,z]
 const recess:[number,number,M.Paint][]=[
  [0,-.001,fleet],[.009,.005,fleet],[.022,.013,fleet],[.038,.014,fleet],
  [.051,.011,lacquer],[.071,.002,lacquer],[.077,-.001,fleet]]
 // The pierced opening in the cab door sweeps down behind the mirror
 // plinth. Its bottom edge rises towards the A-pillar to clear the scuttle.
 const path=corners([[.612,1.301,.133],[1.913,1.341,.312],
  [1.091,2.197,.191],[.618,2.237,.134]],8)
 seal(b,path,skin,N,lip,glass)
 seal(b,corners([[1.562,1.325,.061],[1.89,1.338,.105],[1.553,1.734,.134]]),
  (z,y,h)=>skin(z,y,h+.011),N,[[0,-.002,rubber],[.009,.022,trim],[.014,.025,trim]],trim)
 b.tube([skin(1.587,1.351,.016),skin(1.571,1.528,.016),skin(1.544,1.719,.016)],.0157,rubber,7)
 seal(b,corners([[.463,.469,.109],[1.117,.484,.113],[1.169,.727,.116],[1.419,.946,.114],
  [1.926,1.017,.115],[1.934,1.355,.107],[1.11,2.22,.134],
  [.951,2.25,.078],[.468,2.269,.104]],7),skin,N,fold,undefined,.047)
 // Sliding door shoulder, fixed quarter pressing and lower rub strips.
 seal(b,round(-.401,1.842,1.491,.838,.114,6),skin,N,recess)
 seal(b,round(-1.846,1.842,1.012,.838,.111,6),skin,N,recess)
 seal(b,corners([[-1.208,.521,.084],[.422,.514,.095],[.423,2.29,.098],[-1.228,2.29,.114]]),
  skin,N,fold,undefined,.047)
 seal(b,round(-1.857,1.201,1.129,.072,.029),skin,N,[[0,-.001,trim],[.012,.02,rubber]],under,.052,true)
 b.tube(sweep(8,t=>mix(-2.365,-1.336,t)).map(z=>skin(z,1.212,.021)),.0081,handle,6)
 cladding(b,s,skin)
 for(const z of [.195,.711]){
  const y=1.167
  seal(b,round(z,y,.23,.088,.041),skin,N,[[0,-.001,under],[.011,.009,trim],[.022,.007,rubber]],under)
  b.at(skin(z,y,.007),s*Math.PI/2,()=>{
   for(const u of [-.074,.074])mould(b,u,0,[[0,.045,.043,.012],[.028,.041,.028,.011]],trim)
   mould(b,0,0,[[.026,.196,.034,.015],[.037,.199,.036,.016],[.05,.17,.021,.009]],trim,handle,5)
  })
 }
}
export function coach(b:Model){
 body(b)
 windshield(b)
 for(const s of sides)doors(b,s)
}

// The roof rolls away underneath the mounting feet. Follow the same
// station surfaces at each rubber pad and level only the top flange.
function seat(x:number,z:number){
 if(Math.abs(x)<=gutter(z).x)return top(x,z)
 let lo=0,hi=1
 for(let j=0;j<12;j++){
  const t=(lo+hi)*.5
  if(shoulder(1,z,t)[0]<Math.abs(x))lo=t
  else hi=t
 }
 return shoulder(1,z,(lo+hi)/2)[1]
}
export function foot(b:Model,s:number,z:number){
 const a=.794*s
 const landing:Form=(u,v,h)=>[a+u,seat(a+u,z-v)+h,z-v]
 seal(b,round(0,0,.172,.224,.032),landing,[0,1,0],
  [[0,-.005,rubber],[.005,.006,rubber],[.011,.007,rubber],[.017,.015,handle]],handle)
 const rim=round(0,0,.104,.128,.014)
 rim.push(rim[0])
 const rows=[0,.81,.95,1].map(f=>rim.map(({x,y}):Vec=>{
  const u=a+x*(1-.097*f),v=z-y*(1-.14*f)
  return [u,mix(seat(u,v)+.012,2.646,f),v]
 }))
 const arc=[0]
 for(let i=1;i<rim.length;i++)arc.push(arc.at(-1)!+rim[i].distanceTo(rim[i-1]))
 net(b,rows,[1,0,0],handle,([,y],_,j)=>[arc[j],2.646-y])
 for(const sign of sides){
  const p=landing(0,.078*sign,.015)
  b.cylinder(p,add(p,[0,.011,0]),.013,M.zinc,6)
 }
}

const matrix=M.surface('#474c50',.514,.213,'grille',4.48)
const edge=M.surface('#989fa1',.273,.683,'chrome',3.16)

export function cooler(b:Model){
 const form:Form=(u,y,h)=>[u*(.882+.204*(y-.62)),y,2.769+.027*(1-(u/.466)**2)+h]
 seal(b,round(0,.884,.81,.531,.134,11),form,Z,
  [[0,-.014,under],[.014,.011,trim],[.026,.015,trim],[.033,.016,handle],
   [.038,.014,trim],[.052,.006,rubber]],matrix)
 // Recessed supports and a rolled front edge on each blade. Terminate
 // every return against the cooler surround instead of a paper-thin cut.
 for(let i=-4;i<=4;i++){
  const section=[[-.006,.005],[-.005,.012],[-.003,.014],[.003,.014],[.005,.012],[.006,.005]]
  const ribs=section.map(([du,h])=>sweep(10,t=>.669+.430*t).map(y=>form(.077*i+du,y,h)))
  const arc=[0,.007,.01,.016,.019,.026]
  net(b,ribs,Z,under,(_,k,j)=>[arc[k],.043*j])
 }
 for(const [y,w] of [[.721,.349],[.801,.356],[.881,.359],[.961,.359],[1.041,.351]]){
  const rib=(v:number,d:number)=>sweep(14,t=>w*(2*t-1)).map(u=>form(u,y+v+.007*(u/w)**2,d))
  const rows=[rib(-.014,.007),rib(-.01,.029),rib(-.006,.031),rib(.014,.031),rib(.018,.026),rib(.019,.007)]
  const profile=[0,.022,.026,.046,.053,.072]
  net(b,rows,Z,trim,([x],i)=>[x,profile[i]])
  for(const s of sides)end(b,rows.map(r=>r[s>0?r.length-1:0]),trim,[s,0,0])
  net(b,[rib(.007,.0314),rib(.013,.0314)],Z,edge,([x],i)=>[x,i*.006])
 }
}
