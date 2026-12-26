/** Locked south public entrance. Registration follows Cinema/src/outside/
 * structure.py. The finished floor here is 180 mm above the forecourt. */
import {Vector2} from 'three'
import type {Model} from '../geometry.ts'
import type {Vec,Point} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {O,X,Y,Z,nY,TAU,bezier,add,sub,mul,len,unit,cross,dot} from '../frame.ts'
import {circle,round,press,triangulate,type Path} from '../formed.ts'
import {drawnCap,mould,section} from './profiles.ts'
import {lite,member,sight} from './curtain.ts'

const dark=M.surface('#3b4046',.409,.487,'machineSatin',3.64)
const silver=M.surface('#babdbf',.351,.776,'aluminum',3.74)
const mill=M.surface('#a4a6a7',.369,.711,'swirls',4.11)
const grip=M.surface('#b2b6b2',.309,.816,'chrome',4.034)
const bronze=M.surface('#928261',.385,.573,'brassPull')
const rubber=M.surface('#262727',.811,.018,'rubberBoot')
const pushWear=M.photograph('walkPlate','#b9babb',.421,.543)
const casing=M.surface('#777c80',.571,.302,'casting')
const hinges=M.surface('#909296',.325,.762,'swirls',4.6)
const bolt=M.surface('#a9a9a2',.316,.726,'chrome')
const step=M.surface('#a6a8a5',.422,.635,'aluminum',3.12)
const stop=.0445
const rise=.016,foot=.1651,lintel=2.641,crown=.0889
const near=.004,far=1.079
const height=lintel-rise
const top=lintel-crown,bottom=rise+foot
const mid=(near+far)*.5,width=far-near

const anodised=M.surface('#717980',.438,.581,'titan',6.3)
const brushed=M.surface('#d7dadd',.379,.65,'steel',2.427)
const enamel=M.surface('#757c81',.419,.53,'machineSatin',5.971)
const moly=M.surface('#464a4d',.454,.472,'iron',6.17)
const neoprene=M.surface('#1c2024',.694,.027,'hubSeal',14.21)
const socket=M.photograph('rackScrews','#d4d1cd',.356,.68)

// The installed socket head is broached through the photographed shoulder.
// Match the right-hand recess in the 4K negative, including the rotation
// of the flats. The worn head, inner walls and bottom have distinct UVs.
function capScrew(b:Model,p:Vec,r:number,phase:number,h=.328*r,flush=false){
 const n=flush?24:r>.0075?48:r>.0045?36:18,each=n/6
 const {s,style}=b.patchData(socket),steel=b.patchData(moly),base=b.patchData(M.obsidian)
 const shoulder=flush?[
  [.902,0,1,-.35,.982],[1,.73,1,.06,.927],[.947,1,.343,.939,.864],[.545,1,0,1,.545]
 ]:[
  [.957,0,1,-.14,.984],[1,.187,1,.10,.949],[.982,.415,.798,.602,.898],
  [.893,.721,.524,.852,.823],[.716,.951,.172,.985,.694],[.545,1,0,1,.545]
 ]
 if(n===18)shoulder.splice(0,2,[1,0,1,.10,.984])
 // Flat heads seat in bored hinge straps. The cover fittings use a
 // turned skirt below the dome, with a smaller land on the M6 heads.
 b.at(p,0,()=>{
  const point=(j:number,w:number,t:number):Vec=>{
   const a=TAU*j/n
   return [r*w*Math.cos(a),r*w*Math.sin(a),h*t]
  }
  const size=(i:number)=>1/Math.cos((i%each-each/2)*TAU/n)
  const rows=shoulder.length+2
  s.reserve(n*rows,6*n*(rows-1))
  for(let k=0;k<rows;k++){
   const first=s.vertices
   for(let i=0;i<n;i++){
    const [w,t,dx,dz]=shoulder[k]??(k===rows-2?[.435*size(i),1,-.245,.969]:[.394*size(i),.871,-.823,.566])
    const a=i*TAU/n,x=Math.cos(a),y=Math.sin(a)
    const uv=shoulder[k]?.[4]??w
    s.put(b.frame.world(point(i,w,t)),b.frame.axis(unit([x*dx,y*dx,dz])),.73453+.223*x*uv,.4967-.396*y*uv,style)
    if(k){
     const j=first+i,q=first+(i+1)%n
     s.quad(j-n,q-n,q,j)
    }
   }
  }
  const floor=base.s.vertices
  base.s.reserve(7,18)
  base.s.put(b.frame.world([0,0,.054*h]),b.frame.n,0,0,base.style)
  for(let i=0;i<6;i++){
   const a=point(i*each,.394*size(0),.127)
   base.s.put(b.frame.world(a),b.frame.n,a[0]*M.obsidian.repeat,a[1]*M.obsidian.repeat,base.style)
   base.s.tri(floor,floor+1+i,floor+1+(i+1)%6)
  }
  for(let i=0;i<6;i++){
   const yaw=(i+.5)*TAU/6
   const N=b.frame.axis([-Math.cos(yaw),-Math.sin(yaw),0])
   steel.s.reserve(4,6)
   for(const j of [0,each]){
    const t=i*each+j,w=.394*size(t),k=steel.s.vertices
    const u=.394*r*Math.tan((j-each/2)*TAU/n)
    for(const d of [.871,.127])steel.s.put(b.frame.world(point(t,w,d)),N,u*moly.repeat,h*d*moly.repeat,steel.style)
    if(j)steel.s.quad(k-2,k,k+1,k-1)
   }
  }
 },0,phase)
}

// Extrusion flat lands stay on the lightmap. Radius the die edges with
// continuous normals and square-cut the ends against the mating stile.
// The bottom land of the closer cover is a separately punched flange.
function channel(b:Model,l:number,h:number,d:number,r:number,m:M.Paint,closed=true,taps?:Point){
 const {s,style}=b.patchData(m)
 const n=r>.005?10:5
 const section=round(0,0,h,d,r,n)
 const perimeter=section.length
 // One continuous developed strip on both the baked faces and the
 // curved mesh. Phase the punched cover at its two regulator holes.
 const scale=m.repeat,arc=r*Math.PI/2
 const u=dot(b.frame.p,b.frame.u)*scale+.372,v=-dot(b.frame.p,b.frame.v)*scale+.628
 const u0=taps?-taps[0]*scale:u-Math.floor(u)
 const v0=taps?(taps[1]-(d+h)*.5+2*r-arc)*scale:v-Math.floor(v*16/9)*9/16
 let t=r-h/2-arc
 s.reserve(8*(n+1),24*n)
 for(let side=0;side<4;side++){
  const j=side*(n+1)
  for(let k=0;k<=n;k++){
   const P=section[j+k],a=TAU*(side+k/n)*.25
   const N=b.frame.axis([0,Math.cos(a),Math.sin(a)])
   const first=s.vertices
   for(const x of [-l/2,l/2])s.put(b.frame.world([x,P.x,P.y]),N,u0+x*scale,v0+(t+arc*k/n)*scale,style)
   if(k)s.quad(first-2,first,first+1,first-1)
  }
  const a=section[j+n],c=section[(j+n+1)%perimeter]
  const length=a.distanceTo(c)
  t+=arc
  if(!taps||side!==1)b.plane([0,(a.x+c.x)*.5,(a.y+c.y)*.5],[l,0,0],[0,a.x-c.x,a.y-c.y],
   {...m,uv:[u0-l*scale*.5,v0+t*scale,l*scale,length*scale]})
  t+=length
 }
 if(!closed)return
 for(const sign of [-1,1]){
  const x=l*.5*sign,N=b.frame.axis(mul(X,sign)),pivot=s.vertices
  s.reserve(perimeter+1,3*perimeter)
  s.put(b.frame.world([x,0,0]),N,0,0,style)
  for(const [j,p] of section.entries()){
   const q=pivot+j+1,k=pivot+(j+1)%perimeter+1
   s.put(b.frame.world([x,p.x,p.y]),N,p.x*m.repeat,-p.y*m.repeat,style)
   s.tri(pivot,sign>0?q:k,sign>0?k:q)
  }
 }
}
function rail(b:Model,p:Vec,w:number,h:number,depth:number,paint:M.Paint,upright=false){
 const l=upright?h:w,a=upright?w:h
 b.at(p,0,()=>channel(b,l,a,depth,Math.min(.0021,.25*a,.25*depth),paint),0,upright?-Math.PI/2:0)
}

// A return is measured from the aperture edge towards the centre. Cut
// all four ends on a common 45-degree plane through the frame corner.
// The pressure bead and the compressed lips meet exactly at the mitre.
function returns(b:Model,W:number,H:number,path:Point[],m:M.Paint){
 const {s,style}=b.patchData(m),n=path.length
 let area=0
 for(let j=0;j<n;j++){
  const [y,z]=path[j],[a,c]=path[(j+1)%n]
  area+=y*c-a*z
 }
 const normals=path.map(([u,v],i)=>{
  const [y,z]=path[(i+1)%n]
  return unit(mul([0,z-v,u-y],area>0?1:-1))
 })
 const blend=(a:Vec,c:Vec)=>b.frame.axis(dot(a,c)>.801?unit(add(a,c)):a)
 for(let side=0;side<4;side++){
  const l=(side%2?H:W)/2,edge=(side%2?W:H)/2
  b.at(O,0,()=>{
   let t=0
   s.reserve(4*n,6*n)
   for(let j=0;j<n;j++){
    const [y,z]=path[j],[a,c]=path[(j+1)%n],k=s.vertices
    const distance=Math.hypot(a-y,c-z)
    const A=blend(normals[j],normals[(j+n-1)%n])
    const C=blend(normals[j],normals[(j+1)%n])
    for(const sign of [-1,1]){
     const x=sign*(l-y),q=sign*(l-a)
     s.put(b.frame.world([x,y-edge,z]),A,x*m.repeat,-t*m.repeat,style)
     s.put(b.frame.world([q,a-edge,c]),C,q*m.repeat,-(t+distance)*m.repeat,style)
    }
    if(area>0)s.quad(k,k+1,k+3,k+2)
    else s.quad(k,k+2,k+3,k+1)
    t+=distance
   }
  },0,side*Math.PI/2)
 }
}

function hinge(b:Model,sign:number,y:number){
 // 114.30 × 101.60 × 4.57 stock, 17.86 knuckle and staggered Ives
 // 105612 hole layout in mm. The door-side packer bridges the 36.5 mm
 // setback between the door skin and the fixed surface of the jamb.
 b.at([sign*(far+.003),y,-.1022],0,()=>{
  b.at([-sign*.0279,0,.0482],Math.PI,()=>{
   mould(b,0,0,[[0,.0478,.1143,.0036],[.0015,.0478,.1143,.0038],
    [.033,.0478,.1143,.0038],[.0365,.046,.113,.0033]],dark,anodised,4)
  })
  for(const d of [-1,1]){
   const centre=.030955
   b.at([d*centre,0,.0117],Math.PI,()=>{
    const holes:Point[]=[]
    for(const end of [-1,1])holes.push([d*(centre-.0254),end*.04425],[d*(centre-.04127),end*.01567])
    press(b,round(0,0,.03969,.1143,.0027,5),holes.map(([u,v])=>circle(u,v,.00508,24)),
     .00457,.00457,hinges,hinges,.00036,.00036)
    for(const [u,v] of holes){
     b.disc([u,v,.0031],Z,.00508,moly,24)
     capScrew(b,[u,v,.0031],.00501,d*v*49+.31,.00145,true)
    }
   })
  }
  // Each strap is swaged into alternate knuckles. The rolled edges
  // leave 2 mm for each pair of thrust races.
  for(let j=0;j<5;j++){
   const a=-.056+j*.0228,d=j%2?sign:-sign
   const metal=j%2?silver:hinges
   b.at([0,a+.0104,0],0,()=>{
    section(b,O,.02072,[[d*.01111,.0117],[d*.0093,.0117],[d*.0076,.01138],[d*.0059,.01055],
     [d*.0044,.00926],[d*.0031,.00818],[d*.0039,.00782],[d*.00519,.00704],[d*.00643,.00591],
     [d*.00817,.00678],[d*.0098,.00713],[d*.01111,.00713]],metal,metal)
   },0,-Math.PI/2)
   b.lathe([0,a,0],[0,a+.0208,0],[[0,.00862],[.021,.00893],[.979,.00893],[1,.00862]],metal,24,false)
   if(j<4){
    b.lathe([0,a+.0208,0],[0,a+.0228,0],[[0,.00862],[.16,.00922],
     [.39,.00922],[.5,.00907],[.61,.00922],[.84,.00922],[1,.00862]],bolt,24,false)
   }
  }
  for(const d of [-1,1]){
   b.lathe([0,.056*d,0],[0,.0574*d,0],[[0,.00862],[.37,.00893],[1,.00888]],hinges,24,false)
   drawnCap(b,[0,.0574*d,0],mul(Y,d),[[0,.00888],[.00068,.00845],[.00143,.00724],[.0016,.00633]],bolt,24)
  }
 })
}

function pushbar(b:Model,sign:number){
 // Exit device on the inside face. Both saddles bear on the stiles
 // while the aluminium bridge floats clear of the glazing.
 const y=1.029,span=width-2*stop-.072
 for(const x of [near+stop,far-stop]){
  mould(b,sign*x,y,[[.038,.072,.081,.008],[.057,.072,.081,.008]],rubber,neoprene,6)
  mould(b,sign*x,y,[[.057,.072,.081,.008],[.088,.072,.080,.008],[.102,.066,.076,.008],
   [.106,.061,.071,.008],[.107,.057,.067,.009]],dark,dark,6)
  for(const d of [-1,1])capScrew(b,[sign*x,y+.024*d,.107],.0031,d*x*7)
 }
 b.at([sign*mid,y,.079],0,()=>channel(b,span,.056,.044,.0048,silver))
 b.at([sign*mid,y,.103],0,()=>channel(b,span-.012,.046,.004,.0017,dark))
 const c=sign*(mid-.122),length=width-.439
 const profile:Point[]=[
  [-.019,0],[-.0204,.0008],[-.021,.003],[-.021,.014],[-.0204,.0165],[-.019,.0185],
  [-.017,.020],[-.014,.0208],[-.012,.021],[.012,.021],[.014,.0208],[.017,.020],
  [.019,.0185],[.0204,.0165],[.021,.014],[.021,.003],[.0204,.0008],[.019,0]
 ]
 section(b,[c,y,.105],length-.016,profile,mill)
 b.face([c,y,.126088],length-.016,.0234,M.portion(pushWear,.042,sign>0?.262:.704,.916,.061))
 for(const p of [-1,1])section(b,[c+p*(length*.5-.004),y,.105],.008,profile,rubber,rubber)
}
function pullbar(b:Model,sign:number){
 // Through-pull saddles and return bends on the exterior. Both ends of
 // the near-vertical rail close in a radiused plug with a brass reveal.
 for(const y of [.928,1.471]){
  const x=sign*(near+stop)
  b.lathe([x,y,-.054],[x,y,-.062],[[0,.031],[.74,.031],[.891,.0307],[1,.0299]],rubber,28)
  b.lathe([x,y,-.062],[x,y,-.076],[[0,.028],[.77,.028],[.89,.02759],[.973,.0266],
   [1,.0253]],grip,32)
  const bend=bezier([x,y,-.076],[x,y,-.142],[sign*.215,y,-.112],[sign*.215,y,-.178],18)
  b.tube([...bend,[sign*.215,y,-.198]],.0155,mill,20)
  b.lathe([x,y,.038],[x,y,.0435],[[0,.022],[.53,.022],[.838,.02145],[1,.01976]],grip,28)
  capScrew(b,[x,y,.0435],.0042,y*2.32)
 }
 journal(b,sign*.215,-.198,.861,[
  [.881,.022,grip,.00281],[.8848,.02222,bronze,.00029],
  [1.521,.022,grip,.00039],[1.5248,.02222,bronze,.00029],
  [1.541,.022,grip,.00281]
 ],32)
}

// A stack of shouldered pins. The tuples are the upper elevation, outer
// radius, alloy or seal, and rolling radius of each piece. Only the wider
// of two adjoining pieces closes the interface.
type Step=[number,number,M.Paint,number]
function journal(b:Model,x:number,z:number,base:number,steps:Step[],n:number){
 const radii=steps.map(([y,r,,d],i)=>r-Math.min(d,.43*(y-(steps[i-1]?.[0]??base))))
 const maxRadius=Math.max(...steps.map(q=>q[1]))
 for(const [i,[y,r,m]] of steps.entries()){
  const d=r-radii[i],end=radii[i],h=(y-base)*.5
  const segments=4*Math.ceil(n*.25*Math.sqrt(r/maxRadius))
  const path:RimPoint[]=[]
  for(let j=0;j<=segments;j++){
   const a=TAU*(j%segments)/segments,nx=Math.cos(a),nz=Math.sin(a)
   path.push({x:r*nx,z:r*nz,nx,nz})
  }
  b.at([x,base+h,z],0,()=>rolledEdge(b,path,d,false,m,h))
  if(end>(radii[i-1]??0))b.disc([x,base,z],nY,end,m,segments)
  if(end>(radii[i+1]??0))b.disc([x,y,z],Y,end,m,segments)
  base=y
 }
}
function spindleCover(b:Model,x:number,y:number,sign:number){
 // The cover is folded over the mounting plate. The underside has two
 // recessed brass regulator slots and the plug below the unused spindle.
 const body=.264
 b.at([x,y,.084],0,()=>{
  const origin:Point=[-.078*sign,-.002]
  channel(b,body,.078,.072,.011,brushed,false,origin)
  b.at([0,-.039,0],0,()=>{
   const pivot=.087*sign
   const taps=[-.088*sign,-.068*sign]
   const u=brushed.repeat
   const panel:M.Paint={...brushed,uv:[u*(-origin[0]-.132),u*(origin[1]-.025),body*u,.05*u]}
   press(b,round(0,0,body,.05,0),[circle(pivot,.007,.0143,48),
    ...taps.map(u=>circle(u,-.002,.0052,24))],0,.0035,panel,moly,0,.00032)
   b.disc([pivot,.007,-.0035],Z,.0143,neoprene,48)
   b.lathe([pivot,.007,-.0035],[pivot,.007,-.00196],[
    [0,.0131],[.17,.01362],[.6,.0136],[.92,.01312],[1,.01243]],mill,48)
   capScrew(b,[pivot,.007,-.00196],.0071,.34*sign,.00177)
   for(const u of taps)b.at([u,-.002,-.0035],0,()=>{
    b.disc(O,Z,.0052,M.obsidian,24)
    press(b,circle(0,0,.00445,24),[round(0,0,.00672,.00128,.00041,3)],.00272,.00272,bronze,moly,.00033,.00016)
   },0,u*66)
  },Math.PI/2)
  for(const t of [-1,1])capScrew(b,[.1192*t,0,.036],.0038,.167+t,.0011)
  // Moulded end returns follow the rolled spine. The narrow seam is a
  // separate dark insert, visible all the way around both radii.
  for(const d of [-1,1])b.at(O,d*Math.PI/2,()=>{
   mould(b,0,0,[[.132,.072,.078,.011],[.13235,.0708,.0768,.0104],
    [.13288,.0706,.0766,.0103],[.1332,.071,.077,.0105]],neoprene,undefined,10)
   mould(b,0,0,[[.1332,.071,.077,.0105],[.134,.0718,.0778,.0109],
    [.148,.0718,.0778,.0109],[.1515,.0705,.0765,.0104],[.15395,.067,.073,.0099],
    [.155,.062,.068,.0086]],anodised,anodised,10)
   capScrew(b,[.006,0,.155],.0038,.373*d)
  })
 })
}
function operatorCase(b:Model,sign:number){
 const x=.811*sign,y=2.594
 mould(b,x,y,[[.038,.304,.072,.006],[.0415,.304,.072,.006]],neoprene,undefined,6)
 mould(b,x,y,[[.0415,.304,.072,.006],[.0424,.306,.073,.007],[.0468,.306,.073,.007],
  [.048,.304,.071,.006]],casing,anodised,6)
 spindleCover(b,x,y,sign)
}

// The original straight link would run through the transom. The pinion
// sits below the head and the forged arm rises after clearing its lip.
// Stations follow the 21 mm offset. Both ends are coped to their bearing.
function crank(b:Model,length:number){
 const stations=[.0132,.0176,.0238,.031,.037,.043,.049,.055,.061,.067,.073,.079,.085,
  .091,.097,.103,length-.039,length-.028,length-.0216,length-.017,length-.0148]
 const scale=(x:number)=>Math.max(0,Math.min(1,(x-.031)/.066))
 const rings=stations.map((x,i)=>{
  const f=scale(x),lift=.021*f*f*(3-2*f)
  const swell=Math.max(0,1-Math.min(x-.0132,length-.0148-x)/.021)**2
  const height=.00854+.00115*swell,width=.0176+.0038*swell
  return round(0,0,height,width,.00208,5).map(({x:u,y:v}):Vec=>{
   const t=i===0?Math.sqrt(.0132**2-v*v)-.000063:
    i===stations.length-1?length-Math.sqrt(.0148**2-v*v)+.000063:x
   return [t,lift+u,v]
  })
 })
 const {s,style}=b.patchData(enamel),n=rings[0].length
 const mid=rings[9],arc=[0]
 for(let j=1;j<=n;j++)arc.push(arc[j-1]+len(sub(mid[j%n],mid[j-1])))
 s.reserve((n+1)*rings.length,6*n*(rings.length-1))
 for(const [k,row] of rings.entries())for(let j=0;j<=n;j++){
  const i=j%n,p=row[i],a=unit(sub(p,row[(i+n-1)%n])),d=unit(sub(row[(i+1)%n],p))
  const tangent=i%6===0?a:i%6===5?d:unit(add(a,d))
  const longitudinal=sub(rings[Math.min(rings.length-1,k+1)][i],rings[Math.max(0,k-1)][i])
  const N=unit(cross(tangent,longitudinal)),v=s.vertices
  s.put(b.frame.world(p),b.frame.axis(N),(p[0]-length*.5)*enamel.repeat,arc[j]*enamel.repeat,style)
  if(k&&j)s.quad(v-n-2,v-n-1,v,v-1)
 }
}

// One 1.5 mm lead through the exposed length of a metric tie rod. The
// turned root, crown and two flanks all belong to the same helix.
function thread(b:Model,start:number){
 const {s,style}=b.patchData(mill)
 const n=24,turns=8,pitch=.0015,root=.00437
 const profile=[[0,root,0],[.00013,root,1.17],[.000586,.00499,1.14],
  [.000693,.005035,0],[.00082,.005035,0],[.00094,.00499,-1.14],[.001376,root,-1.17],[pitch,root,0]]
 const m=profile.length
 s.reserve((turns*n+1)*m,6*(m-1)*turns*n)
 for(let i=0;i<=n*turns;i++){
  const a=(i%n)*TAU/n,c=Math.cos(a),d=Math.sin(a),t=i/n
  const f=Math.min(1,t,turns-t)
  for(const [j,[x,r,k]] of profile.entries()){
   const R=root+(r-root)*f,D=k*f,H=D*pitch/(TAU*R),M=unit([-D,c-d*H,d+c*H])
   const p:Vec=[start+t*pitch+x,c*R,d*R],u=s.vertices
   s.put(b.frame.world(p),b.frame.axis(M),(t-turns*.5)*TAU*.0047*mill.repeat,-x*mill.repeat,style)
   if(i&&j)s.quad(u-m-1,u-1,u,u-m)
  }
 }
}

function forearm(b:Model,length:number){
 const p=(t:number):Vec=>[t,0,0]
 // The cast eye runs into a short shank. Six wrench flats bear
 // against the shoulder of the replaceable tubular forearm.
 b.lathe(p(.008),p(.078),[[0,.00692],[.085,.00685],[.125,.00578],
  [.22,.00532],[.685,.00532],[.742,.00515],[.765,.00437],[.766,.00432],
  [.957,.00432],[.958,.00437],[1,.00437]],anodised,32,false)
 thread(b,.06155)
 b.at(p(.0801),Math.PI/2,()=>{
  const flats=circle(0,0,.00914,12)
  for(const [i,v] of flats.entries()){
   const a=Math.floor(i/2)*TAU/6+(i%2?.031:-.031)+.115
   v.set(.00914*Math.cos(a),.00914*Math.sin(a))
  }
  for(const side of [-1,1])b.at(O,side<0?Math.PI:0,()=>{
   press(b,flats.map(v=>v.clone().setX(side*v.x)),[],.0041,.0041,mill,mill,.00052)
  })
 })
 b.lathe(p(.0842),p(.0884),[[0,.00718],[.112,.00784],[.75,.00784],[1,.00718]],bolt,32,false)
 b.lathe(p(.0884),p(length-.0102),[[0,.00718],[.009,.00812],[.021,.00859],
  [.043,.00872],[.649,.00872],[.749,.00832],[.911,.00657],[1,.00622]],anodised,36,false)
}

// Transition from the vertical cheek to the broad flats with a small
// rolled radius. The same tool can follow the bore in reverse. All normals
// remain continuous through the round end and onto the straight flanks.
type RimPoint={x:number,z:number,nx:number,nz:number,root?:boolean}
function rolledEdge(b:Model,path:RimPoint[],fillet:number,bore=false,stock=enamel,body=.0022){
 const {s,style}=b.patchData(stock)
 const bevel=fillet*(1-Math.SQRT1_2)
 const stations=[
  [-body,fillet,0,-1],[-body+bevel,bevel,Math.SQRT1_2,-Math.SQRT1_2],
  [-body+fillet,0,1,0],[body-fillet,0,1,0],
  [body-bevel,bevel,Math.SQRT1_2,Math.SQRT1_2],[body,fillet,0,1]
 ]
 if(fillet<.00047){stations.splice(4,1);stations.splice(1,1)}
 const n=path.length,arc=[0]
 for(let i=1;i<n;i++)arc.push(arc[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z))
 const face:Path=[]
 s.reserve(n*stations.length,6*(n-1)*(stations.length-1))
 let v=0
 for(const [k,[y,d,cos,sin]] of stations.entries()){
  if(k)v+=Math.hypot(y-stations[k-1][0],d-stations[k-1][1])
  for(const [i,{x,z,nx,nz,root}] of path.entries()){
   // Trim the root to the mounting plate, even at the rounded corners.
   const u=x-d*(root?1/nx:nx),w=root?z:z-d*nz
   if(!k&&(!bore||i<n-1))face.push(new Vector2(u,w))
   const j=s.vertices
   s.put(b.frame.world([u,y,w]),b.frame.axis([nx*cos,sin,nz*cos]),arc[i]*stock.repeat,v*stock.repeat,style)
   if(k&&i){
    if(bore)s.quad(j-n-1,j-n,j,j-1)
    else s.quad(j-n-1,j-1,j,j-n)
   }
  }
 }
 return face
}
function lug(b:Model){
 // Tangents of the flanks meet the circular crown exactly. Keep the
 // crown and the bearing bore concentric through both cheeks.
 const r=.0146,w=.0182,l=.0194
 const alpha=Math.acos(r/Math.hypot(w,l))-Math.atan2(l,w)
 const x=Math.cos(alpha),z=Math.sin(alpha)
 const path:RimPoint[]=[{x:w,z:-l,nx:x,nz:z,root:true}]
 for(let j=0;j<=24;j++){
  const a=alpha+(Math.PI-2*alpha)*j/24,nx=Math.cos(a),nz=Math.sin(a)
  path.push({x:r*nx,z:r*nz,nx,nz})
 }
 path.push({x:-w,z:-l,nx:-x,nz:z,root:true})
 const bore:RimPoint[]=[]
 for(let j=0;j<=24;j++){
  const a=TAU*(j%24)/24,nx=Math.cos(a),nz=Math.sin(a)
  bore.push({x:.0051*nx,z:.0051*nz,nx:-nx,nz:-nz})
 }
 const edge=rolledEdge(b,path,.00074),hole=rolledEdge(b,bore,.00019,true).reverse()
 const tris=triangulate(edge,[hole]),points=[...edge,...hole]
 const {s,style}=b.patchData(enamel)
 s.reserve(2*points.length,6*tris.length)
 for(const sign of [-1,1]){
  const k=s.vertices,N=b.frame.axis(mul(Y,sign))
  for(const {x,y:z} of points)s.put(b.frame.world([x,sign*.0022,z]),N,x*enamel.repeat,z*enamel.repeat,style)
  for(const [a,c,d] of tris)s.tri(k+a,k+(sign>0?d:c),k+(sign>0?c:d))
 }
}

// Two forged ears support the anchor pin in double shear. Machine one
// continuous bore through the shoes, bearing and paired thrust washers.
function shoe(b:Model,sign:number){
 const x=.548*sign,s=.557*sign
 mould(b,x,2.688,[[.0955,.117,.046,.0065],[.0974,.117,.046,.0065]],neoprene,undefined,6)
 mould(b,x,2.688,[[.0974,.118,.047,.007],[.1048,.118,.047,.007],[.1088,.116,.045,.0065],
  [.1109,.113,.042,.0061],[.1116,.110,.039,.0055]],enamel,enamel,7)
 for(const t of [-1,1])capScrew(b,[x+.044*t,2.688,.1116],.0051,t*.462)
 for(const y of [2.674,2.694])b.at([s,y,.131],0,()=>lug(b))
 b.at([s,2.6718,.131],0,()=>capScrew(b,O,.0069,.441*sign,.00208),Math.PI/2)
 journal(b,s,.131,2.6718,[
  [2.6762,.00498,mill,.00023],[2.677,.0091,bronze,.00016],
  [2.691,.0116,anodised,.00071],[2.6918,.0091,bronze,.00016],
  [2.6962,.00498,mill,.00023],[2.6975,.0072,bolt,.00041]
 ],36)
}

function closer(b:Model,sign:number){
 // LCN 4040XP regular-arm arrangement. The three spindle centres remain
 // in the same plan positions. The offset addresses the raised transom.
 const a=.898*sign,j=.739*sign,s=.557*sign
 operatorCase(b,sign)
 shoe(b,sign)
 journal(b,a,.091,2.633,[
  [2.6343,.0141,neoprene,.00027],[2.6353,.0118,mill,.0003],
  [2.6468,.0132,enamel,.00072],[2.64748,.0092,bolt,.00021]
 ],36)
 b.at([a,2.64748,.091],0,()=>capScrew(b,O,.0063,.13,.00215),-Math.PI/2)
 b.at([a,2.641,.091],-Math.atan2(.135,j-a),()=>crank(b,Math.hypot(j-a,.135)))
 b.at([s,2.684,.131],-Math.atan2(.095,j-s),()=>forearm(b,Math.hypot(j-s,.095)))
 // The exposed underside is a shouldered retaining screw. A bronze
 // bearing, dust boot and steel washers separate the two rotating eyes.
 b.at([j,2.6542,.226],0,()=>capScrew(b,O,.00935,.14*sign,.0032),Math.PI/2)
 journal(b,j,.226,2.6542,[
  [2.65515,.0108,mill,.0002],[2.65558,.0115,neoprene,.0001],
  [2.66855,.0148,enamel,.00079],[2.66929,.0127,bolt,.00021],
  [2.67094,.0116,bronze,.0003],[2.6746,.0104,moly,.00046],
  [2.67642,.0115,bronze,.00036],[2.6771,.0122,bolt,.0002],
  [2.69083,.0135,anodised,.00068],[2.69193,.0103,mill,.00022],
  [2.693,.0084,bolt,.00039]
 ],64)
}

function lock(b:Model,sign:number){
 // The armature is seated against the lower part of the magnet. The
 // narrow mounting angle fastens the upper part to the transom.
 const x=sign*.209
 mould(b,x,2.606,[[.038,.231,.060,.0055],[.041,.231,.060,.0055]],rubber,undefined,5)
 mould(b,x,2.606,[[.041,.232,.06,.006],[.083,.232,.06,.006],
  [.087,.230,.059,.006],[.088,.227,.056,.005]],casing,casing,6)
 mould(b,x,2.611,[[.088,.214,.044,.004],[.090,.214,.044,.004]],moly,undefined,4)
 mould(b,x,2.611,[[.090,.217,.045,.004],[.091,.219,.046,.0043],
  [.105,.219,.046,.0043],[.106,.217,.044,.004]],silver,hinges,5)
 mould(b,x,2.694,[[.0955,.257,.037,.004],[.097,.257,.037,.004],
  [.105,.257,.037,.004],[.106,.255,.035,.0036]],mill,mill,5)
 b.at([x,2.643,.142],0,()=>{
  channel(b,.25,.102,.072,.0062,dark,false)
  for(const d of [-1,1])b.at(O,d*Math.PI/2,()=>{
   mould(b,0,0,[[.125,.072,.102,.0062],[.1253,.070,.100,.0055],
    [.1257,.070,.100,.0055],[.126,.072,.102,.0062]],neoprene,undefined,10)
   mould(b,0,0,[[.126,.072,.102,.0062],[.131,.072,.102,.0062],
    [.1335,.070,.100,.0052],[.1345,.066,.096,.0043]],anodised,anodised,10)
  })
 })
 // Radiused removable faceplate with captive screws and a diffused
 // monitor window held in its own rubber extrusion.
 mould(b,x,2.645,[[.178,.239,.081,.007],[.1791,.239,.081,.007],
  [.1796,.238,.080,.0066]],moly,M.iron,7)
 for(const s of [-1,1])for(const t of [-1,1])capScrew(b,[x+s*.105,2.645+t*.029,.1796],.0032,s+t)
 mould(b,x,2.641,[[.1796,.051,.019,.004],[.1808,.051,.019,.004],
  [.1812,.05,.018,.0036]],neoprene,neoprene,5)
 const pilot=M.bright('#ee5535',1.98,'server')
 mould(b,x,2.641,[[.1812,.031,.0064,.0029],[.1818,.031,.0064,.0029],
  [.182,.0306,.006,.0027]],pilot,pilot,5)
}

// A dry pressure bead and compressible wedge on each face of the IGU.
// The 25.4 mm glass unit is recessed towards the wetter exterior side.
function bead(b:Model,w:number,h:number){
 const metal:Point[]=[[0,.002],[.010,.002],[.010,.0084],[.0126,.0084],
  [.014,.0104],[.014,.0179],[.01375,.0205],[.0125,.0235],[.010,.025],[.004,.025],
  [.003,.024],[.003,.0213],[.001,.0213],[0,.0222]]
 const wedge:Point[]=[[0,0],[.018,0],[.018,.002],[.014,.0053],[.012,.0084],
  [.010,.0084],[.010,.002],[0,.002]]
 const outside=(a:Point[]):Point[]=>a.map(([u,z])=>[u,-.0254-z*.85])
 returns(b,w,h,metal,dark)
 returns(b,w,h,wedge,neoprene)
 returns(b,w,h,outside(metal),anodised)
 returns(b,w,h,outside(wedge),rubber)
}

function exteriorDoor(b:Model,sign:number){
 const left=near+2*stop,right=far-2*stop
 // 350-type narrow glazing pocket in 89 mm stiles with a taller bottom rail.
 for(const u of [near+stop,far-stop]){
  rail(b,[sign*u,rise+height*.5,-.008],2*stop,height,.092,dark,true)
  b.box([sign*(u+.032),rise+height*.5,.03848],[.0031,height-.004,.00096],M.iron)
 }
 const span=right-left
 rail(b,[sign*mid,rise+foot*.5,-.008],span,foot,.092,silver)
 rail(b,[sign*mid,lintel-crown*.5,-.008],span,crown,.092,dark)
 b.box([sign*.002,(lintel+rise)*.5,-.009],[.004,height,.069],rubber)
 b.face([sign*mid,rise+foot*.5,.03812],span-.005,foot-.005,
  M.portion(M.photograph('kickWear','#dddedd',.44,.708),.019,sign>0?.666:.59,.966,.310))
 lite(b,sign*mid,(top+bottom)/2,span,top-bottom)
 b.at([sign*mid,(top+bottom)/2,0],0,()=>bead(b,span,top-bottom))
 for(const y of [.245,1.193,2.350])hinge(b,sign,y)
 pushbar(b,sign)
 pullbar(b,sign)
 closer(b,sign)
 lock(b,sign)
}

/** Centre vestibule in the 3.8 m opening between mullions. Adjacent
 * fixed lights carry a matching transom. These leaves stay locked. */
export function entry(b:Model,pitch:number,split:number,head:number){
 const guide=1.126,half=guide-.041
 const riseHead=2.731
 const seat=riseHead+.08,lid=head+sight*.5
 member(b,0,(seat+lid)*.5,lid-seat,true)
 rail(b,[0,riseHead,-.013],2*pitch-sight,.16,.217,dark)
 // Recess the head and hinge-side bulb seals behind the face. The
 // shadow gap still reads as a gap without a line of sky showing through.
 rail(b,[0,2.646,.013],half*2,.010,.018,rubber)
 rail(b,[0,2.6475,.037],half*2,.007,.030,rubber)
 for(const sign of [-1,1]){
  const inner=guide+.041,outer=pitch-sight/2
  const mid=(inner+outer)*.5,w=outer-inner
  member(b,sign*pitch/2,split,pitch-sight)
  lite(b,sign*pitch/2,(split+head)/2,pitch-.035,head-split-.035)
  // Entrance head and fixed sidelight glazing.
  lite(b,sign*pitch*.5,(riseHead+.08+split-.0175)/2,pitch-.035,split-.0175-riseHead-.08)
  rail(b,[sign*guide,(riseHead-.080)*.5,-.013],.082,riseHead-.08,.155,dark,true)
  rail(b,[sign*(far+.003),(rise+lintel)/2,.013],.006,height,.018,rubber,true)
  b.box([sign*(guide-.034),1.326,.071],[.014,2.647,.013],rubber,.002)
  rail(b,[sign*mid,.1225,-.007],w,.245,.208,silver)
  lite(b,sign*mid,(.245+riseHead-.080)*.5,w,riseHead-.080-.245)
  b.at([sign*mid,1.448,0],0,()=>bead(b,w,2.406))
  exteriorDoor(b,sign)
 }
 section(b,O,half*2,[[.0001,-.162],[.012,-.114],[.012,.071],[.006,.111],[.0001,.134]],step,silver)
 b.box([0,.014,-.005],[half*2,.004,.082],rubber)
}
