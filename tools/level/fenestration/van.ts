/** Maintenance van in the bay opposite Intake. The vehicle remains outside
 * the playable perimeter. Ring stations and hard points correspond to
 * Cinema/src/outside/fleet.py. Local +Z faces the lobby, +X faces west. */
import {circle,press,round} from '../formed.ts'
import {clamp,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {Z,nZ,TAU,bezier,unit,sub,add,cross,len} from '../frame.ts'
import * as M from '../material.ts'
import {drawnCap,mould,type Ring} from './profiles.ts'
import {coach,fleet,trim,under,glass,axles,foot,cooler,corners,seal} from './coach.ts'

const tire=M.surface('#262729',.728,.013,'rubberBoot',7.14)
const contact=M.surface('#36393c',.583,.033,'matting',2.3)
const mirror=M.surface('#8d969e',.214,.732,'chrome')
const hub=M.surface('#a2a6a8',.412,.632,'steel',2.13)
const roof=M.surface('#b9bcba',.417,.621,'aluminum',1.608)
const shutter=M.surface('#6d777d',.343,.351,'grille',3.74)
const amber=M.bright('#ff932e',2.14,'blink')
const taillight=M.surface('#912519',.233,.068,'plexi')
const bright=M.surface('#b8c0c4',.182,.538,'frost')
const strap=M.surface('#ae7139',.641,.048,'nylon')
const sides=[-1,1]

// Developed section through the tyre, including both tread grooves.
// Blend into a flat 149 mm contact patch at the bottom. The sidewall
// bows out under load and returns to the original seat at the rim.
function tyre(b:Model){
 const n=64
 const profile=[
  [.819,.304],[.829,.343],[.84,.362],[.853,.372],[.8615,.3751],
  [.892,.3751],[.896,.369],[.900,.369],[.904,.3751],
  [.936,.3751],[.94,.369],[.944,.369],[.948,.3751],
  [.978,.3751],[.989,.374],[1.001,.368],[1.005,.364],[1.016,.352],
  [1.0275,.325],[1.033,.301],[1.035,.283],[1.035,.252],[1.031,.213]
 ]
 const rows=profile.map(([z,r])=>Array.from({length:n},(_,j):Vec=>{
  const a=j*TAU/n,c=Math.cos(a),s=Math.sin(a)
  const q=1+s,k=clamp((q-.02)/.11),t=1-k*k*(3-2*k)
  const rise=.13*(1-t)+.11*k*k*(k-1)
  const y=r*s-r*(q<.13?q-rise:0)*clamp((r-.305)/.070)
  const wall=z<.8615?-Math.sin(Math.PI*(z-.819)/.0425):z>.978?clamp((r-.223)/.08)*clamp((.3751-r)/.044):0
  return [c*r,y,z+.0043*wall*t]
 }))
 for(const [start,end,paint] of [[0,4,tire],[4,13,contact],[13,profile.length-1,tire]] as const){
  const {s,style}=b.patchData(paint)
  s.reserve((n+1)*(end-start+1),6*n*(end-start))
  let v=0
  for(let i=start;i<=end;i++){
   const row=rows[i]
   if(i>start)v+=len(sub(row[0],rows[i-1][0]))
   for(let j=0;j<=n;j++){
    const k=j%n,p=row[k],q=s.vertices
    const along=sub(row[(k+1)%n],row[(k+n-1)%n])
    const before=unit(sub(p,rows[Math.max(0,i-1)][k]))
    const after=unit(sub(rows[Math.min(rows.length-1,i+1)][k],p))
    const N=unit(cross(along,add(before,after)))
    s.put(b.frame.world(p),b.frame.axis(N),(.5-j/n)*TAU*.335*paint.repeat,v*paint.repeat,style)
    if(i>start&&j)s.quad(q-n-2,q-n-1,q,q-1)
   }
  }
 }
 b.disc([0,0,.819],nZ,.304,tire,n)
}
function wheel(b:Model,sign:number,z:number){
 b.at([0,.375,z],sign*Math.PI/2,()=>{
  const p=(u:number):Vec=>[0,0,u]
  tyre(b)
  b.cylinder(p(.7975),p(1.032),.098,under,20,false)
  b.cylinder(p(1.032),p(1.043),.213,M.iron,48)
  // Rolled rim, pressed-steel centre and pierced cooling windows over
  // the dark brake bell. Six bolts sit on a 130 mm pitch circle.
  b.lathe(p(1.031),p(1.05375),[[0,.213],[.12,.218],[.32,.221],[.519,.221],
   [.726,.217],[.89,.21],[1,.193]],hub,48,false)
  const vents=Array.from({length:15},(_,i)=>{
   const a=TAU*i/15,c=Math.cos(a),s=Math.sin(a)
   return circle(0,0,1,12).map(q=>{
    const u=.158+.024*q.x,v=.0189*q.y
    return q.set(u*c-v*s,u*s+v*c)
   })
  })
  const radius=.19225*hub.repeat
  const plate=M.portion(hub,-radius,-radius*16/9,2*radius,2*radius*16/9)
  press(b,circle(0,0,.193,48),[circle(0,0,.122,48),...vents],1.0545,.0055,plate,hub,.00075,.00148)
  drawnCap(b,p(1.05302),Z,[[0,.122],[.002,.116],[.009,.100],[.0107,.09],[.010,.084],
   [.004,.078],[.002,.073],[.002,.056],[.006,.05],[.01,.046]],hub,48)
  drawnCap(b,p(1.06302),Z,[[0,.0456],[.009,.038],[.014,.029],[.0147,.024]],trim,32)
  for(let i=0;i<6;i++){
   const a=TAU*i/6,x=.065*Math.cos(a),y=.065*Math.sin(a)
   b.lathe([x,y,1.05502],[x,y,1.066],[[0,.014],[.71,.015],[1,.0138]],M.iron,12)
   b.lathe([x,y,1.066],[x,y,1.081],[[0,.0123],[.813,.0123],[1,.0092]],mirror,6)
  }
 })
}

const ochre=M.surface('#db8532',.153,.076,'plexi')
const optic=M.surface('#43536e',.103,.434,'glass',3.43)
const bezel=M.surface('#79848c',.264,.577,'chrome',4.13)
function headlamp(b:Model,sign:number){
 b.at([sign*.611,1.036,2.782],sign*.198,()=>{
  // The reflector housing widens towards the wing and recedes with it.
  // Each seal follows that outline, including the turned chrome reveal.
  const outline=corners([[-.225,-.109,.068],[.239,-.129,.077],
   [.235,.139,.068],[-.226,.113,.082]],12)
  const chamber=(u:number,v:number,h:number):Vec=>{
   const ramp=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)}
   const cheek=.018*(ramp((u-.028)/.10)-ramp((u-.184)/.059))
   return [sign*u,v,h+cheek*(1-.48*clamp((h-.002)/.015))-.021*ramp((-u-.143)/.086)]
  }
  seal(b,outline,chamber,Z,[
   [0,-.094,trim],[.002,-.016,trim],[.004,-.005,trim],
   [.008,.002,trim],[.011,.006,under],[.014,.008,mirror],
   [.017,.009,mirror],[.022,.009,trim],[.024,.013,mirror],
   [.027,.016,mirror],[.031,.017,bezel]
  ],bezel,.031)
  // A 90 mm projector, turned shield and convex optical glass. The
  // reflector and the amber flasher are separate mouldings in the tray.
  const x=-sign*.123,p=(d:number):Vec=>[x,0,d]
  b.lathe(p(-.011),p(.036),[[0,.075],[.32,.0756],[.73,.075],
   [.91,.0739],[1,.072]],trim,48,false)
  b.lathe(p(.036),p(.044),[[0,.072],[.39,.069],[.84,.064],[1,.060]],mirror,48,false)
  b.lathe(p(.044),p(.047),[[0,.060],[.46,.058],[.83,.053],[1,.045]],under,48,false)
  drawnCap(b,p(.047),Z,[[0,.045],[.0026,.04],[.0047,.0325],[.0062,.024],
   [.0072,.015],[.0076,.008]],optic,48)
  const u=sign*.034
  mould(b,u,0,[[.013,.153,.138,.039],[.026,.153,.138,.039],
   [.031,.151,.135,.037],[.034,.144,.125,.029]],trim,undefined,9)
  mould(b,u,0,[[.034,.144,.125,.029],[.033,.137,.118,.026],
   [.025,.106,.078,.022],[.022,.078,.049,.02]],M.polished,bezel,9)
  drawnCap(b,[u,0,.022],Z,[[0,.018],[.007,.014],[.008,.008]],bright,24)
  for(let i=-2;i<=2;i++){
   const y=i*.018,w=.064-.14*Math.abs(y)
   b.tube([[u-w,y,.029],[u-w*.93,y,.033],[u,y,.0348],[u+w*.93,y,.033],[u+w,y,.029]],
    .0015,mirror,6)
  }
  const a=sign*.161
  mould(b,a,.002,[[.004,.077,.143,.021],[.029,.075,.141,.019],
   [.035,.071,.137,.017],[.036,.069,.134,.016]],trim,amber,7)
  for(let j=-3;j<=3;j++){
   const h=.062-.0011*j*j
   b.cylinder([a+j*.0085,.002-h,.036],[a+j*.0085,.002+h,.036],.00087,ochre,6)
  }
  b.tube([[-sign*.184,.056,.012],[-sign*.169,.076,.025],[-sign*.144,.085,.027],
   [sign*.171,.097,.032],[sign*.201,.087,.003]],.0043,M.polished,9,.014)
 },-.035,sign*.092)
}
function nose(b:Model){
 // The lower return rolls continuously around both ends of the
 // valance. A cooler aperture sits between the two recessed fog lamps.
 mould(b,0,.48,[[2.536,1.74,.217,.073],[2.605,1.824,.259,.084],
  [2.649,1.86,.275,.089],[2.697,1.869,.283,.092],[2.734,1.867,.284,.093],
  [2.768,1.846,.282,.092],[2.796,1.806,.276,.09],[2.817,1.764,.269,.089],
  [2.836,1.712,.26,.087],[2.854,1.65,.246,.083],[2.873,1.588,.217,.073]],trim,trim,10)
 mould(b,0,.448,[[2.873,.953,.127,.035],[2.877,.94,.12,.035],
  [2.88,.926,.108,.033]],under,shutter,8)
 for(let i=0;i<8;i++)mould(b,(i-3.5)*.106,.448,[[2.88,.019,.102,.006],
  [2.885,.017,.101,.006],[2.8865,.014,.098,.005]],trim,trim,4)
 cooler(b)
 for(const s of sides){
  headlamp(b,s)
  mould(b,s*.643,.479,[[2.873,.207,.132,.055],[2.882,.201,.126,.054],
   [2.885,.195,.121,.053],[2.886,.19,.118,.052]],under,shutter,9)
  const p=(d:number):Vec=>[s*.652,.479,d]
  b.lathe(p(2.886),p(2.8922),[[0,.0507],[.33,.0509],[.72,.0503],[6/6.2,.049],[1,.046]],mirror,36,false)
  drawnCap(b,p(2.8922),Z,[[0,.046],[-.0018,.044],[-.0022,.041],[-.0019,.024],
   [-.0015,.013]],M.lens,36)
 }
}
const mirrorWall:Ring[]=[[-.081,.189,.349,.059],[-.073,.201,.362,.067],
   [-.061,.214,.376,.071],[-.032,.217,.377,.075],[-.015,.216,.374,.074],
   [.014,.211,.369,.075],[.043,.203,.352,.074],[.066,.189,.336,.071],
   [.074,.180,.319,.070],[.079,.167,.301,.068],[.083,.151,.28,.066]]
// Lay out the repeater by distance along the casing. A flat lens on a
// tangent plane would bury one edge and leave the other out in space.
function repeater(b:Model,s:number){
 const wall=mirrorWall.map(([z,w])=>[w*.5,z]).reverse()
 wall.unshift([.0755*5/6,.101-.018*(5/6)**2])
 const arc=[0]
 for(let i=1;i<wall.length;i++)arc.push(arc[i-1]+Math.hypot(wall[i][0]-wall[i-1][0],wall[i][1]-wall[i-1][1]))
 // Retain the centre of the shared turn signal on both mirrors.
 const z=.04+.013*Math.cos(1.025)
 const k=wall.findIndex(p=>p[1]<z)
 const fraction=(z-wall[k-1][1])/(wall[k][1]-wall[k-1][1])
 const origin=arc[k-1]+fraction*(arc[k]-arc[k-1])
 const point=(u:number)=>{
  const d=u+origin
  let i=1
  while(i+1<arc.length&&arc[i]<d)i++
  const f=(d-arc[i-1])/(arc[i]-arc[i-1])
  return [wall[i-1][0]*(1-f)+wall[i][0]*f,wall[i-1][1]*(1-f)+wall[i][1]*f]
 }
 const h=.093+.013*Math.sin(1.025)-point(0)[0]
 const shape=(u:number,v:number,r:number):Vec=>{
  const [x,z]=point(u),a=point(u-.004),c=point(u+.004)
  const angle=Math.atan2(c[0]-a[0],a[1]-c[1])*clamp(-u/.022)
  const seat=x+r*Math.cos(angle),lip=z+r*Math.sin(angle)
  // Return the far end of the moulding to the optical axis. The curved
  // pressure land stays in contact while the lamp keeps its full width.
  const t=clamp(u/.033),g=clamp(r/h),q=t*t*(3-2*t)*g*g*(3-2*g)
  const px=.093+u*Math.cos(1.025)+.013*Math.sin(1.025)
  const pz=.04-u*Math.sin(1.025)+.013*Math.cos(1.025)
  return [s*(seat+q*(px-seat)),-.041+v,lip+q*(pz-lip)]
 }
 seal(b,round(0,0,.118,.059,.022,8),shape,[s,0,.36],[
  [0,-.0013,under],[.003,.0015,under],[.005,.002,under],[.009,.0025,ochre],
  [.013,.00312,ochre],[.0155,h,bright]
 ],amber,.004)
}
// Use the same rounded rim as the open end of the housing, then take
// its tangent to a common pole. A planar UV chart on the crown prevents
// the clear coat being pinched into the nose of the cover.
function mirrorCap(b:Model){
 const steps=8,rim=round(0,0,.151,.28,.066,steps),n=rim.length
 const layers=6,{s,style}=b.patchData(trim),center=s.vertices
 s.reserve(1+n*layers,n*(6*layers-3))
 s.put(b.frame.world([0,0,.101]),b.frame.n,0,0,style)
 for(let i=1;i<=layers;i++){
  const t=i/layers,z=.101-.018*t*t,first=s.vertices
  for(const [j,p] of rim.entries()){
   const a=(Math.floor(j/(steps+1))+j%(steps+1)/steps)*TAU/4
   const nx=Math.cos(a),ny=Math.sin(a),slope=.036*t/(nx*p.x+ny*p.y)
   const x=t*p.x,y=t*p.y,N=unit([nx*slope,ny*slope,1])
   s.put(b.frame.world([x,y,z]),b.frame.axis(N),x*trim.repeat,-y*trim.repeat,style)
   const u=first+j,v=first+(j+1)%n
   if(i===1)s.tri(center,u,v)
   else s.quad(u-n,u,v,v-n)
  }
 }
}
function side(b:Model,s:number){
 // One lower swivel carries both the principal and blind-spot mirrors.
 const stem=bezier([s*1.011,1.406,1.742],[s*1.06,1.432,1.772],
  [s*1.142,1.454,1.846],[s*1.213,1.466,1.849],8)
 b.tube(stem,.034,trim,14)
 const swivel=(y:number):Vec=>[s*1.213,y,1.849]
 b.lathe(swivel(1.422),swivel(1.464),[[0,.029],[.23,.04],[.54,.046],
  [.86,.045],[1,.043]],trim,24)
 b.lathe(swivel(1.464),swivel(1.47),[[0,.043],[.16,.046],[.84,.046],[1,.043]],under,24,false)
 b.lathe(swivel(1.47),swivel(1.513),[[0,.043],[.12,.044],[1,.044]],trim,24,false)
 b.at([s*1.244,1.609,1.855],s*.172,()=>{
  mould(b,0,0,mirrorWall,trim,undefined,8)
  mirrorCap(b)
  b.at([0,0,0],Math.PI,()=>{
   mould(b,0,0,[[.059,.217,.378,.077],[.076,.217,.376,.075],[.087,.202,.361,.065],
    [.09,.192,.352,.061]],under,under,8)
   mould(b,0,.046,[[.09,.174,.239,.045],[.094,.17,.233,.042]],M.ebony,mirror,8)
   b.at([0,-.121,.09],0,()=>{
    mould(b,0,0,[[-.007,.172,.079,.032],[.006,.164,.072,.03]],M.ebony,mirror,8)
   },-.129)
  })
  repeater(b,s)
 })
 for(const z of axles)wheel(b,s,z)
}
function rear(b:Model){
 b.box([0,.394,-2.78],[1.891,.243,.249],trim,.036)
 b.box([0,.292,-2.943],[1.292,.108,.206],under,.011)
 for(const s of sides){
  b.box([s*.865,1.642,-2.814],[.146,.943,.099],trim,.027)
  b.box([s*.865,1.642,-2.865],[.123,.878,.051],taillight,.016)
  b.box([s*.865,1.912,-2.895],[.111,.244,.042],amber,.006)
  const pivot=s<0?.996:.812
  for(const y of [1.013,2.058]){
   b.box([s*.924,y,-2.815],[.169,.066,.066],hub,.008)
   b.cylinder([s*pivot,y-.069,-2.824],[s*pivot,y+.069,-2.824],.026,mast,10)
  }
  b.at([s*pivot,0,-2.824],s<0?1.69:-.043,()=>{
   const a=-s*(pivot-.415)
   b.box([a,1.471,0],[.804,1.897,.103],fleet,.044)
   b.at([a,1.799,0],Math.PI,()=>{
    mould(b,0,0,[[.0515,.706,.823,.082],[.066,.692,.805,.08],[.077,.642,.761,.076]],trim,glass,5)
   })
   b.box([a,1.461,.061],[.724,1.667,.023],M.ebony,.008)
   for(const y of [1.013,2.058])b.box([-s*.133,y,-.043],[.294,.057,.05],hub,.008)
  })
 }
}
const mast=M.surface('#7c7f84',.434,.554,'zinc')

function ladder(b:Model){
 for(const z of [-2.273,-.52,.857]){
  b.box([0,2.692,z],[1.942,.092,.107],trim,.008)
  for(const s of sides){
   foot(b,s,z)
   b.box([s*.939,2.781,z],[.041,.201,.137],M.iron)
  }
 }
 for(const y of [2.792,2.901]){
  const width=y<2.8?.486:.396
  for(const s of sides){
   const x=-.403+s*width/2
   b.box([x,y,-.61],[.018,.094,4.537],roof)
   for(const k of sides)b.box([x,y+.047*k,-.61],[.052,.013,4.537],roof)
   b.box([x,y,-2.883],[.058,.114,.086],trim,.008)
   b.box([x,y,1.657],[.063,.111,.057],trim,.007)
  }
  for(let j=0;j<15;j++){
   const z=-2.681+.294*j
   b.cylinder([-.403-width/2,y,z],[-.403+width/2,y,z],.024,hub,7,false)
  }
 }
 for(const z of [-2.275,.857]){
  b.box([-.394,2.968,z],[.634,.027,.063],strap)
  for(const x of [-.097,-.709])b.box([x,2.855,z],[.033,.241,.063],strap)
  b.box([-.73,2.855,z],[.016,.093,.083],hub,.004)
  b.box([-.746,2.867,z],[.02,.056,.061],mirror,.003)
  b.cylinder([-.747,2.89,z-.046],[-.747,2.89,z+.046],.008,hub,10)
  b.tube([[-.745,2.834,z],[-.792,2.797,z+.018],[-.801,2.751,z+.078],
   [-.777,2.744,z+.149]],.011,strap,6,.027)
 }
}
export function van(b:Model){
 b.part('entry/fleet',()=>b.at([-9.281,0,10.135],Math.PI+.147,()=>{
  b.bake(.54,()=>{
   coach(b)
   nose(b)
   for(const s of sides)side(b,s)
   rear(b)
  })
  b.bake(0,()=>ladder(b))
 }))
}
