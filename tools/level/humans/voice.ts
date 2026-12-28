import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {bezel,push,lightSlot} from './switches.ts'
import {Y,Z,O,TAU,Frame,bezier,unit,sub,offset,len,cross} from '../frame.ts'
import {mould,perimeter,fabric,join,type Row} from './shape.ts'
import {flax,tread,gunmetal,hide,blue,grommet} from './furniture.ts'

const windscreen=M.surface('#29272a',.914,.011,'radioFoam')
const base=M.surface('#303438',.429,.137,'abs')
const phoneKey=M.surface('#45474b',.513,.063,'keycap')
const flex=M.surface('#252425',.33,.09,'lead')
const receiver=M.surface('#22262a',.339,.119,'abs')
const screen=M.surface('#91a693',.297,.062,'plexi')

/** Four-contact modular handset connection. The latch sits above the
 * jacket clamp, with a soft ribbed strain relief bonded to the collar.
 * The cable begins inside the narrow end of the boot. */
function handsetJack(b:Model,p:Vec,out:Vec,steps:number){
 const socket=M.surface('#212429',.541,.051,'abs')
 const nylon=M.surface('#868179',.321,.083,'plexi')
 const boot=M.surface('#39332e',.486,.011,'rubberBoot')
 b.at(p,Math.atan2(out[0],out[2]),()=>{
  // Extend the socket through the phone base's tapered underside.
  // The front shoulder stays 0.4 mm behind the plug datum.
  push(b,[0,0,-.0053],[.0154,.0129,.0098],.0027,.00067,socket)
  bezel(b,[0,0,-.00072],[.0148,.0123,.0029],.00241,.0014)
  push(b,[0,0,.00141],[.00845,.00685,.0051],.00103,.00034,nylon)
  push(b,[0,.0036,.00172],[.0047,.00114,.0059],.00042,.00019,nylon,{sides:3,rolls:2})
  b.at([0,.00414,.00266],0,()=>{
   push(b,O,[.0035,.0011,.0051],.00043,.0002,socket,{sides:3,rolls:2})
  },-.167)
  // Dimensions here are measured in millimetres along the plug axis.
  const profile:[number,number][]=[[0,3.49],[.22,3.93],[.56,4.05],[1.4,4.05],[1.81,3.91],[2,3.46]]
  for(let j=0;j<3;j++){
   const a=2.09+j*2.8,r=3.39-.421*j
   profile.push([a,r],[a+.64,r-.081],[a+.74,r+.252],[a+.96,r+.421],
    [a+1.94,r+.33],[a+2.14,r+.151],[a+2.25,r-.338])
  }
  profile.push([10.41,2.127],[11.3,2.05],[11.71,1.964],[11.96,1.82])
  b.lathe([0,0,.00374],[0,0,.0157],profile.map(([d,r])=>[d/11.96,r*.001]),boot,steps)
 },-Math.asin(out[1]))
}

/** Unwrap the spring on a cylinder. The leaders join along the bottom
 * tangent via two constant-radius bends. The contact angle evolves from
 * zero to the pitch of the helix, keeping the jacket clear of itself. */
function handsetCord(b:Model,grip:Frame,offHook:boolean){
 const radius=.00647,wire=.00175,turns=offHook?22:14,bend=.0064,samples=offHook?36:24
 const out=grip.n,d=grip.world([0,.023,.12196])
 const a:Vec=offHook?[-.102,.026,.070]:[-.117,.027,.078]
 const left:Vec=[-1,0,0]
 handsetJack(b,a,left,offHook?24:16)
 handsetJack(b,d,out,offHook?24:16)
 // Tabulate arc length on the bowed centre line for uniform turn spacing.
 const axis=(t:number):Vec=>offHook
  ?[-.182-.026*t-.019*Math.sin(t*Math.PI),radius+wire,.085+.107*t]
  :[-.173+.018*t-.016*Math.sin(t*Math.PI),radius+wire,.091+.083*t]
 const tangent=(t:number)=>unit(sub(axis(t+.0001),axis(t-.0001)))
 const length=[0],steps=96
 for(let i=1;i<=steps;i++)length.push(length[i-1]+len(sub(axis(i/steps),axis((i-1)/steps))))
 const span=length[steps]
 const along=(s:number)=>{
  let lo=0,hi=steps
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(length[mid]<s)lo=mid
   else hi=mid
  }
  return (lo+(s-length[lo])/(length[hi]-length[lo]))/steps
 }
 const at=(s:number,theta:number):Vec=>{
  const t=along(s),side=unit(cross(tangent(t),Y))
  return offset(offset(axis(t),side,radius*Math.sin(theta)),Y,-radius*Math.cos(theta))
 }
 let a0=Math.PI/2
 for(let j=0;j<4;j++)a0=Math.atan2(TAU*turns*radius-2*bend*(1-Math.cos(a0)),span-2*bend*Math.sin(a0))
 const start=bend*Math.sin(a0),phi=bend*(1-Math.cos(a0))/radius
 const nose:Vec[]=[],tail:Vec[]=[]
 for(let j=0;j<=14;j++){
  const angle=a0*j/14
  const s=bend*Math.sin(angle),theta=bend*(1-Math.cos(angle))/radius
  nose.push(at(s,theta))
  tail.unshift(at(span-s,-theta))
 }
 const helix:Vec[]=[]
 for(let j=1;j<turns*samples;j++){
  const theta=TAU*j/samples
  if(theta>phi+.04&&theta<turns*TAU-phi-.04)
   helix.push(at(start+(theta-phi)*(span-2*start)/(TAU*turns-2*phi),theta))
 }
 const straight=(p:Vec,dir:Vec)=>offset(p,dir,.01612)
 const plug=straight(a,left),heel=straight(d,out)
 const touch:Vec=offHook?[-.156,wire,.071]:[-.158,wire,.079],lay=unit([-.98,0,.139])
 const last=tail.at(-1)!
 const cable:Vec[]=[
  offset(a,left,.01459),
  ...bezier(plug,offset(plug,left,offHook?.017:.011),offset(touch,lay,offHook?-.014:-.01),touch,18),
  ...bezier(touch,offset(touch,lay,offHook?.011:.007),offset(nose[0],tangent(0),offHook?-.011:-.007),nose[0],14).slice(1,-1),
  ...nose,...helix,...tail,
  ...bezier(last,offset(last,tangent(1),offHook?.0147:.038),offset(heel,out,offHook?.0158:.057),heel,28).slice(1),
  offset(d,out,.01459)
 ]
 b.cable(cable,wire,offHook?M.surface('#3a302a',.458,.016,'lead'):flex,offHook?18:12)
}

/** Curved handset spring. Ease the winding radius into flat leaders at
 * either plug. Tension bows the coil around the heel of the receiver. */
function coiled(b:Model,a:Vec,start:Vec,end:Vec,d:Vec,n:number){
 const length=len(sub(end,start)),bow=length*.205
 const axis=(t:number):Vec=>[start[0]+(end[0]-start[0])*t-bow*Math.sin(Math.PI*t),.00821,start[2]+(end[2]-start[2])*t]
 const tangent=(t:number)=>unit(sub(axis(t+.001),axis(t-.001)))
 const u:Vec=[-1,0,0],v:Vec=[0,0,1]
 const plug=(p:Vec,dir:Vec)=>{
  b.cylinder(p,offset(p,dir,.012),.0038,M.rubber,9,true,.00265)
  for(let i=0;i<3;i++)b.cylinder(offset(p,dir,.004+i*.0028),offset(p,dir,.0055+i*.0028),.00398-i*.00023,base,9)
 }
 plug(a,u)
 plug(d,v)
 const points=bezier(a,offset(a,u,.031),offset(axis(0),tangent(0),-.014),axis(0),9)
 // Slow the first and last revolution where the winding narrows into
 // its straight lead. A fixed angular pitch there folds the jacket inward.
 const total=n*10,ease=11
 for(let j=1;j<=total;j++){
  const q=j<ease?j*j/(2*ease):j>total-ease?total-ease-(total-j)**2/(2*ease):j-ease*.5
  const t=j/total,ang=q*TAU*n/(total-ease),ramp=Math.min(1,j/ease,(total-j)/ease)
  const r=.00647*ramp*ramp*(3-2*ramp),side=unit(cross(tangent(t),Y))
  points.push(offset(offset(axis(t),side,Math.cos(ang)*r),Y,Math.sin(ang)*r))
 }
 points.push(...bezier(axis(1),offset(axis(1),tangent(1),.016),offset(d,v,.064),d,11).slice(1))
 b.cable(points,.00175,flex,6)
}
/** The archival line uses an older moulded housing. All centres are taken
 * from the 360 × 640 registration grid of the 4K desk-phone scan. A shallow dished trough, hook, key
 * caps and inset glass preserve parallax at hand distance. */
function archivePhone(b:Model){
 const aged=M.surface('#d1bc97',.424,.032,'keycap')
 const ivory=M.surface('#d9cdb6',.312,.043,'abs')
 const worn=M.photograph('phoneShell','#fff6ee',.39,.037)
 const x=(i:number)=>(i-180)*.00053
 const z=(j:number)=>(j-338)*.000496
 const crop=(i:number,j:number,w:number,h:number)=>M.portion(worn,i/360,j/640,w/360,h/640)
 const a=.102
 for(const k of [-1,1])for(const j of [-1,1])b.cylinder([k*.071,0,j*.091],[k*.071,.024,j*.091],.0126,M.rubber,10)
 b.box([0,.018,0],[.176,.025,.244],base,.006)
 b.at([0,.048,0],0,()=>{
  // Register the worn shell on the actual negative relief. Rounded returns
  // carry the edge of the photograph over the mould parting line.
  const lid=(u:number,v:number):Vec=>{
   let X=(u-.5)*.192,Z=(.5-v)*.27
   const dx=Math.max(0,Math.abs(X)-.08),dz=Math.max(0,Math.abs(Z)-.119)
   const k=dx&&dz?Math.max(dx,dz)/Math.hypot(dx,dz):1
   X-=Math.sign(X)*dx*(1-k)
   Z-=Math.sign(Z)*dz*(1-k)
   const d=Math.abs(X-x(72)),w=Math.max(0,Math.abs(Z)-.094)
   const r=(d**3+w**3)**(1/3)
   const q=Math.max(0,Math.min(1,(.032-r)/.013))
   const depth=(.0064+.0081*Math.exp(-((Math.abs(Z)-.093)**2)/.00066))*q*q*(3-2*q)
   const t=Math.max(Math.abs(2*u-1),Math.abs(2*v-1))
   return [X,.0201-depth-.00051*t**36,Z]
  }
  // Resolve the outside 16 mm as a circular corner. The broad centre
  // keeps its measured pitch and the scan stays registered to the dial.
  const coordinate=(i:number,n:number,extent:number)=>{
   const edge=.016/extent
   return i<10?edge*i/10:i>n-10?1-edge*(n-i)/10:edge+(1-2*edge)*(i-10)/(n-20)
  }
  const nx=56,nz=68
  const face=(i:number,j:number)=>lid(coordinate(i,nx,.192),coordinate(j,nz,.27))
  fabric(b,nx,nz,(u,v)=>face(Math.round(u*nx),Math.round(v*nz)),crop(0,66,360,544),false,false,
   ([X,,Z])=>[.5+X/.192,.5+Z/.27])
  const edge:Vec[]=[]
  for(let i=0;i<nx;i++)edge.push(face(i,nz))
  for(let j=0;j<nz;j++)edge.push(face(nx,nz-j))
  for(let i=0;i<nx;i++)edge.push(face(nx-i,0))
  for(let j=0;j<nz;j++)edge.push(face(0,j))
  const wall=[[0,.01959],[.00076,.01941],[.00161,.01894],[.00232,.01813],
   [.00275,.01714],[.00289,.0162],[.0033,-.004],[.00316,-.0059],
   [.00235,-.0098],[.00174,-.01115],[.0011,-.0116]]
  const wrap=(rows:number[][],material:M.Paint,top=false)=>{
   fabric(b,edge.length,rows.length-1,(u,v)=>{
    const k=Math.round(v*(rows.length-1))
    const [X,h,Z]=edge[Math.round(u*edge.length)%edge.length]
    const [d,y,dz=d]=rows[k]
    return [X*(1+d/.096),!k&&top?h:y,Z*(1+dz/.135)]
   },material,true)
  }
  const joint=[.00066,-.01221,.00036]
  wrap(wall,ivory,true)
  wrap([wall.at(-1)!,[.00035,-.01186,.00025],joint],base)
  wrap([joint,[.0013,-.01273,.0004],[.00148,-.01368,.00026],
   [-.0005,-.018,-.0015],[-.0075,-.028,-.013]],aged)
  const {s,style}=b.patchData(aged),index=s.vertices,N=b.frame.axis([0,-1,0])
  s.reserve(edge.length+1,3*edge.length)
  s.put(b.frame.world([0,-.028,0]),N,0,0,style)
  for(const [i,[X,,Z]] of edge.entries()){
   const a=X*(1-.0075/.096),c=Z*(1-.013/.135)
   s.put(b.frame.world([a,-.028,c]),N,a*aged.repeat,c*aged.repeat,style)
   s.tri(index,index+1+i,index+1+(i+1)%edge.length)
  }
  for(let j=0;j<4;j++)for(let i=0;i<3;i++){
   const u=[179,245,311][i],v=[332,395,457,522][j]
   b.at([x(u),.0242,z(v)],0,()=>{
    bezel(b,[0,0,-.00335],[.0327,.0274,.0022],.00392,.00098,5)
    push(b,O,[.03,.0245,.007],.00339,.00172,aged,{
     sides:7,rolls:5,draft:.00028,photo:crop(u-24.5,v-20.5,49,41)
    })
    b.box([0,0,-.004],[.021,.015,.0028],M.abs)
   },-Math.PI/2)
  }
  for(const j of [145,530])for(const side of [-1,1]){
   const xx=x(72)+side*.0308
   b.at([xx,.013,z(j)],0,()=>{
    mould(b,[[0,.007,.047],[.007,.006,.043],[.011,.004,.037],[.0118,.002,.028]],aged,36,.612)
   })
  }
  b.box([x(72),.009,z(165)],[.021,.011,.041],base,.0027)
  b.at([x(72),.018,z(165)],0,()=>{
   push(b,O,[.017,.035,.025],.00392,.00184,base,{sides:7,rolls:5,draft:.00033,photo:crop(58,136,28,58)})
  },-Math.PI/2)
  b.at([x(242),.0204,z(180)],0,()=>{
   b.box(O,[.105,.041,.003],M.rubber,.0014)
   b.face([0,0,.0017],.10,.038,crop(148,142,188,76))
   b.text([0,.004,.0021],.083,.0097,'041   HOLD','#eecca2','micro',1.5,'hold')
   b.text([-.01,-.009,.0021],.063,.0044,'LOCAL  /  LINE 1','#b5dbb2','micro',.61,'read')
  },-Math.PI/2)
  b.box([x(242),.021,z(264)],[.099,.002,.017],M.patina,.0006)
  for(let i=0;i<3;i++){
   const u=x(181+61*i)
   b.at([u,.0237,z(264)],0,()=>{
    push(b,O,[.027,.012,.0045],.00288,.00129,i===0?M.seal:phoneKey,{sides:6,draft:.00027})
    b.text([0,0,.002315],.017,.004,['HOLD','PARK','FLASH'][i],'#f4e7cd','micro')
   },-Math.PI/2)
  }
  b.cylinder([x(138),.02003,z(264)],[x(138),.0209,z(264)],.00331,M.iron,36)
  b.lathe([x(138),.02085,z(264)],[x(138),.02168,z(264)],[[0,.00294],[.47,.00291],[.85,.00276],[1,.00245]],M.bright('#ff1929',4.5,'hold'),40)
 },a)
 const cradle:Vec=[-.049,0,.19],yaw=-1.378
 handset(b,cradle,yaw,ivory,true)
 handsetCord(b,new Frame().next(cradle,yaw),true)
}

/** Desk phone. A tripped hook switch, loose cord and lit park key distinguish
 * the abandoned training line from the other positions. */
export function telephone(b:Model,p:Vec,yaw=0,offHook=false,light=false,hero=false){
 const body=()=>phoneBody(b,p,yaw,offHook,light,hero)
 if(offHook||hero)b.part(b.name+' · telephone',body)
 else body()
}
function phoneBody(b:Model,p:Vec,yaw:number,offHook:boolean,light:boolean,hero:boolean){
 const skin=light?flax:base,grip=light?M.tint(flax,'#b6b293'):receiver
 b.at(p,yaw,()=>{
  if(offHook)archivePhone(b)
  else {
  b.box([0,.009,0],[.216,.018,.21],M.rubber,.005)
  b.box([0,.028,0],[.225,.031,.223],skin,.007)
  b.at([0,.053,0],0,()=>{
   b.box(O,[.231,.039,.225],skin,.008)
   b.box([.04,.019,0],[.14,.003,.204],light?M.putty:M.abs,.001)
   b.box([.039,.026,-.068],[.131,.014,.055],gunmetal,.003)
   // Local line returns with the power vote. The lamps are unpowered
   // through the countdown and never light on a released uplink.
   b.top([.039,.0338,-.0325],.117,.006,M.bright('#73f5b2',2.95,'restored'))
   b.at([.039,.033,-.068],0,()=>{
    b.face([0,0,.0007],.122,.046,light?screen:M.monitor)
    const ink=light?'#222c28':'#94dab9'
    b.text([0,.007,.0014],.099,.011,'EXT.   07',ink,'micro',light?0:.93,'read')
    b.text([-.018,-.011,.0014],.068,.006,'LOCAL  /  LINE 1',ink,'micro',light?0:.86,'read')
   },-Math.PI/2)
   for(let j=0;j<4;j++)for(let i=0;i<3;i++){
    const x=-.003+.025*i,z=-.019+j*.024
    if(hero)b.at([x,.025,z],0,()=>{
     push(b,O,[.022,.02,.01],.0034,.00169,light?M.ivory:phoneKey,{sides:4,rolls:3,draft:.00038})
    },-Math.PI/2)
    else b.box([x,.025,z],[.022,.01,.02],light?M.ivory:phoneKey,.003)
    b.at([x,hero?.03006:.0307,z],0,()=>b.text(O,.006,.008,'123456789*0#'[j*3+i],light?'#33353a':'#deded8','wide'),-Math.PI/2)
   }
   for(let j=0;j<6;j++){
    const z=-.024+j*.016
    if(hero)b.at([.085,.024,z],0,()=>{
     push(b,O,[.032,.012,.008],.0029,.00118,j===0?M.amber:phoneKey,{
      sides:4,rolls:3,draft:.00023,holes:[{...lightSlot(0,.0048,.0024,j===1?M.pilot:M.iron),x:-.01}]
     })
    },-Math.PI/2)
    else{
     b.box([.085,.024,z],[.032,.008,.012],j===0?M.amber:phoneKey,.002)
     b.box([.075,.028,z],[.005,.002,.003],j===1?M.pilot:M.iron)
    }
    b.at([.089,hero?.02806:.029,z],0,()=>b.text(O,.017,.003,['HOLD','PARK','CONF','REDIAL','MUTE','FLASH'][j],'#f9f8ed','label'),-Math.PI/2)
   }
   for(const i of [-1,1]){
    b.box([-.072,.022,i*.077],[.069,.006,.063],M.rubber,.002)
    for(const s of [-1,1])b.box([-.072+s*.034,.029,i*.076],[.008,.021,.064],skin,.003)
    for(let j=0;j<8;j++)b.top([-.099+.0078*j,.0255,i*.077],.0035,.043,base)
   }
   b.box([-.073,.026,-.071],[.036,.015,.016],M.patina,.002)
   for(let i=0;i<5;i++)b.box([-.074,.021,-.03+i*.011],[.042,.004,.005],M.vent,.001)
   for(let j=0;j<3;j++){
    const pos:Vec=[.004+j*.037,.025,.084],resin=j===2?M.seal:phoneKey
    if(hero)b.at(pos,0,()=>push(b,O,[.032,.015,.01],.0034,.0015,resin,{sides:4,rolls:3,draft:.00038}),-Math.PI/2)
    else b.box(pos,[.032,.01,.015],resin,.002)
   }
   handset(b,[-.072,.025,0],0,grip,false,hero)
  },.143)
  if(hero)handsetCord(b,new Frame().next([0,.053,0],0,.143).next([-.072,.025,0]),false)
  else coiled(b,[-.11,.027,.078],[-.177,.0085,.1],[-.159,.0085,.177],[-.072,.083,.124],11)
  }
  grommet(b,[.03,0,-.186],.017)
  b.cable(bezier([0,.021,-.099],[0,.004,-.164],[.053,.024,-.175],[.03,.003,-.186],9),.0033,M.loomTape,7)
 })
}
/** Finish the off-hook receiver beyond the last full cross sections.
 * Centripetal interpolation follows the changing section through both
 * shoulders. The narrow end disappears into the plug flange. */
function mouldedGrip(b:Model,profile:Row[],resin:M.Paint,back:M.Paint,fine:boolean){
 const source:Row[]=[
  [-.12062,.0038,.0038,0,-.024],[-.11997,.0087,.0087,0,-.024],...profile,
  [.11915,.015,.014,0,-.023],[.11988,.0088,.0088,0,-.023]
 ]
 const rows:Row[]=[],steps=fine?3:1
 const knots=[0]
 for(let j=1;j<source.length;j++){
  const a=source[j-1],c=source[j]
  knots.push(knots[j-1]+Math.sqrt(Math.hypot(c[0]-a[0],(c[1]-a[1])*.5,(c[2]-a[2])*.5,c[4]!-a[4]!)))
 }
 for(let i=0;i<source.length-1;i++){
  const a=source[i],c=source[i+1],prev=Math.max(0,i-1),next=Math.min(i+2,source.length-1)
  const h=knots[i+1]-knots[i]
  for(let j=0;j<steps;j++){
   const t=j/steps,g=1-t
   const row=a.map((x,k)=>{
    const y=c[k]!
    const m=(y-source[prev][k]!)*h/(knots[i+1]-knots[prev])
    const n=(source[next][k]!-x!)*h/(knots[next]-knots[i])
    return x!*g*g*(1+2*t)+y*t*t*(1+2*g)+g*t*(g*m-t*n)
   })
   rows.push(row as Row)
  }
 }
 rows.push(source.at(-1)!)
 const n=fine?76:36
 const sample=(row:Row,t:number):Vec=>{
  const f=(x:number)=>Math.sign(x)*Math.abs(x)**(1/.681)
  return perimeter(row,Math.atan2(f(Math.sin(t*TAU)),f(Math.cos(t*TAU)))/TAU,.681)
 }
 for(const j of [0,1]){
  fabric(b,n/2,rows.length-1,(u,v)=>sample(rows[Math.round(v*(rows.length-1))],(j+u)*.5),j?resin:back)
  const r=rows[j?rows.length-1:0]
  const {s,style}=b.patchData(resin),start=s.vertices,normal=b.frame.axis([0,j?1:-1,0])
  s.reserve(n+1,n*3)
  s.put(b.frame.world([0,r[0],r[4]!]),normal,.04,.04,style)
  for(let i=0;i<n;i++){
   const p=sample(r,i/n)
   s.put(b.frame.world(p),normal,.04+p[0]*resin.repeat,.04+(p[2]-r[4]!)*resin.repeat,style)
   const v=start+1+i,k=start+1+(i+1)%n
   if(j)s.tri(start,v,k)
   else s.tri(start,k,v)
  }
 }
 const seam=M.tint(base,'#806f62')
 const path=rows.map(r=>sample(r,0)).reverse()
 for(let j=1;j<10;j++){
  const a=Math.PI*j/10
  path.push([.0019*Math.cos(a),rows[0][0]-.00017*Math.sin(a),-.024])
 }
 b.tube([...path,...rows.map(r=>sample(r,.5))],.00045,seam,9)
}

function handset(b:Model,p:Vec,yaw:number,m:M.Paint,archive=false,modular=archive){
 b.at(p,yaw,()=>{
  // The grip changes section continuously between two oval transducers.
  // One half of its shell receives a lengthwise hand-wear photograph.
  const rows:Row[]=[
   [-.118,.014,.014,0,-.024],[-.116,.031,.024,0,-.025],[-.111,.045,.031,0,-.027],
   [-.103,.056,.036,0,-.028],[-.092,.064,.041,0,-.03],[-.081,.064,.043,0,-.033],
   [-.071,.059,.042,0,-.036],[-.058,.049,.038,0,-.041],[-.046,.042,.034,0,-.045],
   [-.031,.037,.03,0,-.048],[-.016,.035,.028,0,-.0495],[.003,.034,.027,0,-.05],
   [.024,.036,.028,0,-.049],[.038,.04,.03,0,-.047],[.052,.046,.034,0,-.043],
   [.065,.054,.038,0,-.038],[.078,.062,.041,0,-.033],[.089,.063,.041,0,-.031],
   [.101,.058,.037,0,-.028],[.11,.048,.032,0,-.025],[.115,.036,.027,0,-.023],
   [.118,.022,.02,0,-.023]
  ]
  // The off-hook shell spans 276 mm along the curved back. Register
  // that whole length inside the 16:9 resin scan, including both shoulders.
  const shell=m===receiver?M.photograph('phoneGrip','#c1c6c7',.297,.082):
   M.surface(m.color,.331,.042,'printerResin',archive?1.86:5.2)
  b.at(O,0,()=>{
   if(modular)return mouldedGrip(b,rows,m,shell,archive)
   for(const i of [0,1])fabric(b,12,rows.length-1,(u,v)=>perimeter(rows[Math.round(v*(rows.length-1))],(i+u)*.5,.681),i?m:shell)
   for(const t of [0,.5])b.tube(rows.map(r=>perimeter(r,t,.681)),.00055,M.tint(base,m===receiver?'#1e1c1b':'#7c6e5d'),5)
   for(const k of [0,rows.length-1]){
    const [y,w,d,,z]=rows[k]
    b.sphere([0,y,z!],[w*.553,.0025,d*.556],m,12,6)
   }
  },Math.PI/2)
  for(const s of [-1,1]){
   if(archive){
    const z=s*.084
    b.lathe([0,0,z],[0,.024,z],[[0,.024],[.017,.02643],[.065,.02878],[.116,.02994],
     [.167,.03052],[.22,.03084],[.29,.031],[.38,.03094],[.47,.03076],
     [.58,.03062],[.69,.03029],[.79,.02912],[.89,.02686],[.96,.02446],[1,.022]],{...m,repeat:6},84)
    b.lathe([0,.00559,z],[0,.00741,z],[[0,.0308],[.1,.03128],[.27,.03153],[.69,.03153],[.91,.03131],[1,.03087]],M.rubber,84,false)
    b.lathe([0,.0081,z],[0,.00958,z],[[0,.03085],[.23,.03119],[.6,.03125],[.83,.03112],[1,.03084]],{...m,repeat:4.9},84,false)
    continue
   }
   b.lathe([0,0,s*.084],[0,.024,s*.084],[[0,.024],[.073,.0288],[.17,.0306],[.28,.031],[.46,.0308],[.69,.0304],[.92,.026],[1,.022]],m,28)
   b.cylinder([0,.006,s*.084],[0,.007,s*.084],.03151,M.rubber,28,false)
   b.cylinder([0,.0083,s*.084],[0,.0093,s*.084],.0313,m,24,false)
  }
  if(!modular)b.box([0,.023,.117],[.014,.012,.008],M.rubber,.002)
 })
}
/** A single turned foam sleeve, including the nose. Rows are distance along
 * the mic and radius in mm. Keep the diameter and the tip position of the
 * installed capsule. Split only the UVs at the tangent of the rounded end. */
function micFoam(b:Model,n:number,hero:boolean){
 const rows:[number,number][]=[[43.4,21.63],[43.88,22.35],[44.9,22.87],[47.7,23.42],
  [52,23.82],[66,24.28],[83,24.73],[98.8,25]]
 const shoulder=rows.length-1,steps=hero?12:7
 for(let j=1;j<steps;j++){
  const a=j*Math.PI/(2*steps)
  rows.push([98.8+22.7*Math.sin(a)**.8,25*Math.cos(a)**.8])
 }
 rows.push([121.5,0])
 // Integrate the area of each band of the sleeve in texture units.
 // Unroll the jacket over five repeats of the 30 mm scan, then map the
 // nose onto an equal-area disc with one pole to preserve pore density.
 const scale=windscreen.repeat*.001,area=[0],last=rows.length-1
 const wraps=Math.max(1,Math.round(TAU*rows[shoulder][1]*scale))
 for(let j=1;j<=last;j++){
  const [z,r]=rows[j],[a,h]=rows[j-1]
  area.push(area[j-1]+Math.PI*(r+h)*Math.hypot(z-a,r-h)*scale*scale)
 }
 const {s,style}=b.patchData(windscreen)
 s.reserve((n+1)*(last+1)+1,(last-1)*n*6+n*3)
 for(const cap of [false,true]){
  const start=cap?shoulder:0
  for(let j=start;j<=(cap?last-1:shoulder);j++){
   const [z,r]=rows[j],[z0,r0]=rows[Math.max(0,j-1)],[z1,r1]=rows[j+1]
   const slope=j===shoulder?0:(r1-r0)/(z1-z0)
   const radius=Math.sqrt((area[last]-area[j])/Math.PI),first=s.vertices
   for(let i=0;i<=n;i++){
    const a=TAU*(i/n-.25),x=Math.cos(a),y=Math.sin(a)
    const p=b.frame.world([r*x*.001,r*y*.001,z*.001])
    const normal=b.frame.axis(unit([x,y,-slope]))
    s.put(p,normal,cap ? .25+x*radius : wraps*i/n,cap ? .25-y*radius : .25-area[j]/wraps,style)
   }
   if(j>start)for(let i=0;i<n;i++)s.quad(first+i-n-1,first+i-n,first+i+1,first+i)
  }
 }
 const pole=s.vertices
 s.put(b.frame.world([0,0,.1215]),b.frame.n,.25,.25,style)
 for(let i=0;i<n;i++)s.tri(pole-n-1+i,pole-n+i,pole)
}
/** Weighted push-to-talk base, flexible neck and removable foam cover. */
export function mic(b:Model,p:Vec,yaw:number,ada=false,hero=false){
 b.at(p,yaw,()=>{
  mould(b,[[0,.124,.162],[.003,.127,.164],[.01,.131,.166],[.028,.127,.158],
   [.031,.125,.155],[.0358,.116,.148],[.037,.108,.144]],base,hero?32:16,.41)
  mould(b,[[.0366,.098,.071,0,.025],[.0375,.098,.071,0,.025]],M.abs,hero?20:16,.31)
  const active=ada?M.bright('#ffc680',2.24,'rada'):M.pilot
  if(hero)b.at([0,.041,.031],0,()=>{
   bezel(b,[0,0,-.0022],[.090,.049,.0034],.00716,.00143,5)
   push(b,O,[.085,.044,.012],.00586,.00261,phoneKey,{sides:7,rolls:5,draft:.00053,holes:[lightSlot(.012,.039,.004,active)]})
  },-Math.PI/2)
  else{
   b.box([0,.041,.031],[.085,.012,.044],phoneKey,.004)
   b.box([0,.047,.019],[.039,.003,.004],active,.001)
  }
  b.at([0,hero?.04706:.0476,.036],0,()=>b.text(O,.051,.006,'TALK','#ddd9cb','wide'),-Math.PI/2)
  // Adjacent machined profiles meet on one ring. No coincident end caps
  // under the front lens, gasket or snap-fit shoulder. Dimensions in mm.
  function turn(n:number,m:M.Paint,rows:[number,number][]){
   const lo=rows[0][0],hi=rows.at(-1)![0]
   b.lathe([0,0,.001*lo],[0,0,.001*hi],rows.map(([z,r])=>[(z-lo)/(hi-lo),r*.001]),m,n,false)
  }
  const boot=M.surface('#313338',.63,.018,'rubberBoot')
  b.at([0,0,-.041],0,()=>{
   const n=hero?28:16
   turn(n,M.rubber,[[36.6,20.8],[37.42,21.97],[38.64,21.97]])
   turn(n,M.ferrule,hero?[[38.64,21.97],[39.16,21.58],[40.08,21.58],[40.72,22],
    [56.65,22],[58.45,21.66],[59.67,20.64],[60,19.91],[60,13.4]]:
    [[38.64,21.97],[58.45,21.66],[60,19.91],[60,13.4]])
   turn(n,boot,hero?[[60,13.4],[60.67,12],[65,12],[65.77,11.08],[67.44,11.08],
    [68.32,11.78],[71.1,11.71],[72.1,11.09],[85.36,9.23],[86.6,8.24],[87,5.5]]:
    [[60,13.4],[62,12],[72.1,11.09],[86.6,8.24],[87,5.5]])
  },-Math.PI/2)
  b.tube(bezier([0,.08,-.041],[.011,.261,-.036],[0,.279,.038],[0,.321,.112],hero?24:18),.0068,M.conduit,hero?14:10)
  b.at([0,.321,.112],0,()=>{
   const n=hero?40:20
   turn(n,M.darkSteel,hero?[[-13,5.52],[-13,7.62],[-12.4,8.21],[-7.2,8.64],
    [-3.28,8.78],[13.6,15.48],[16.4,16.14],[18.41,17.26],[19,17.3]]:
    [[-13,5.52],[-13,7.62],[-4,8.8],[15.4,16],[19,17.3]])
   turn(n,ada?M.bright('#ffc680',2.3,'rada'):M.loomTape,[[19,17.3],[21,17.3]])
   turn(n,gunmetal,hero?[[21,17.3],[21.72,17.08],[25.65,16.1],[26.5,16.69],[29.35,16.69],
    [29.69,16.05],[30.27,16.05],[30.63,16.69],[31.9,17.08],[36.4,21.91],[37.1,22.1],[38,22.1]]:
    [[21,17.3],[25.65,16.1],[31.9,17.08],[37.1,22.1],[38,22.1]])
   // Transmit indicator on the active desks only. The rolled outer edge
   // remains visible at shallow angles above the talk switch.
   if(hero)turn(n,M.bright('#ac2426',.063,'pilot'),[[38,22.1],[38.44,22.83],[41.56,22.83],[42,22.46]])
   else turn(n,base,[[38,22.1],[42,22.46]])
   turn(n,M.loomTape,[[42,22.46],[43.2,22.46],[43.4,22.24],[43.4,21.63]])
   micFoam(b,n,hero)
  },-.517)
  // The cord leaves the rear face through a tapered strain relief.
  b.at([0,.022,-.077],Math.PI-.059,()=>{
   turn(hero?16:10,boot,hero?[[0,6.07],[6.62,6.62],[7.7,6.62],[8.45,5.58],[10.8,5.31],
    [11.16,4.72],[12.36,4.68],[12.9,5.2],[18.24,4.34],[18.64,2.6]]:
    [[0,6.07],[6.62,6.62],[7.7,6.62],[8.45,5.58],[18.24,4.34],[18.64,2.6]])
  },.168)
  grommet(b,[.037,0,-.212],.016)
  b.cable(bezier([0,.022,-.077],[0,.003,-.171],[.036,.027,-.19],[.037,.002,-.212],9),.0036,flex,7)
 })
}
/** Double operator headset hung by the padded crown. */
export function headset(b:Model,p:Vec,yaw:number,line:number){
 b.at(p,yaw,()=>{
  const arc=(min:number,max:number,r:number,z:number,n:number):Vec[]=>Array.from({length:n+1},(_,i)=>{
   const a=min+(max-min)*i/n
   return [Math.sin(a)*r,Math.cos(a)*r-.106,z]
  })
  for(const side of [-1,1])b.tube(arc(-1.61,1.61,.107,.012*side,20),.0046,gunmetal,7)
  b.tube(arc(-.982,.982,.105,0,14),.0141,hide,9,0,true)
  for(const s of [-1,1]){
   b.box([s*.106,-.12,0],[.02,.051,.034],base,.006)
   b.box([s*.106,-.155,0],[.011,.028,.02],M.ferrule,.002)
   const y=-.187-(line%5)*.0035
   // A thin shell, the movable yoke and the annular pad all share
   // the disc axis. Leave the inner side of the cushion open to the mesh.
   b.lathe([s*.114,y,0],[s*.072,y,0],[[0,.022],[.1,.032],[.31,.041],
    [.72,.044],[1,.043]],receiver,16)
   b.cylinder([s*.077,y,0],[s*.082,y,0],.0446,gunmetal,16,false)
   b.lathe([s*.078,y,0],[s*.05,y,0],[[0,.043],[.23,.048],[.62,.049],
    [.91,.045],[1,.039],[.88,.031],[.57,.028]],hide,18,false)
   b.disc([s*.062,y,0],[-s,0,0],.029,M.micfoam,16)
   b.cylinder([s*.113,y,0],[s*.116,y,0],.021,gunmetal,14)
   b.disc([s*.1162,y,0],[s,0,0],.017,M.vent,14)
   for(const sign of [-1,1]){
    const z=.035*sign
    b.tube(bezier([s*.105,-.147,0],[s*.111,-.152,z*.69],[s*.109,y+.02,z],[s*.109,y,z],7),.00276,M.ferrule,6)
    b.cylinder([s*.096,y,z],[s*.111,y,z],.0067,M.abs,10)
    b.disc([s*.1114,y,z],[s,0,0],.0041,M.patina,9)
   }
   if(s<0)b.at([-.115,y,0],0,()=>{
    b.cylinder([0,0,0],[-.008,0,0],.016,base,12)
    b.disc([-.0083,0,0],[-1,0,0],.011,M.iron,12)
    b.tube(bezier([-.004,0,.011],[-.008,-.036,.094],[.022,-.061,.152],[.078,-.056,.17],12),.0034,base,7)
    b.sphere([.081,-.055,.171],[.022,.01,.011],windscreen,10,6)
   },line%5===0?-.94:.31*Math.sin(line*1.763))
   else b.cylinder([.093,y-.032,.009],[.093,y-.055,.009],.0061,base,8,true,.00394)
  }
 })
}
const emptyHeads:Record<number,number[]>={2:[1,5,6],14:[2,4],4:[0,1],8:[1,4]}
export function phones(b:Model,p:Vec,yaw:number,n:number,start=1){
 b.at(p,yaw,()=>{
  const span=n*.321
  b.block(O,[span,.626,.061],blue,.013)
  for(const s of [-1,1])b.box([s*span*.463,.264,.039],[.038,.043,.037],gunmetal,.003)
  b.cylinder([-span*.48,.264,.05],[span*.48,.264,.05],.017,M.ferrule,12)
  for(let j=0;j<n;j++){
   const x=(j-(n-1)*.5)*.321,i=j+start
   b.box([x,.134,.035],[.059,.086,.009],gunmetal,.002)
   for(const s of [-1,1])K.bolt(b,[x,.134+.032*s,.041],.005,M.ferrule)
   b.box([x,.134,.107],[.056,.026,.147],M.patina,.004)
   b.box([x,.15,.137],[.061,.011,.098],tread,.003)
   b.cylinder([x,.137,.18],[x,.137,.191],.026,M.rubber,12)
   b.box([x,-.17,.041],[.24,.042,.026],base,.004)
   b.cylinder([x+.086,-.168,.052],[x+.086,-.168,.056],.009,M.ferrule,10)
   b.disc([x+.086,-.168,.057],Z,.006,M.obsidian,10)
   const present=!emptyHeads[start]?.includes(j)
   b.box([x,-.168,.055],[.016,.005,.003],present?M.pilot:M.iron)
   if(present){
    b.cylinder([x+.086,-.168,.054],[x+.086,-.168,.078],.006,M.abs,9)
    b.cylinder([x+.086,-.168,.078],[x+.086,-.168,.093],.0046,flex,8,true,.0032)
    const a=.151*Math.sin(i*3.694),drop=.187+(i%5)*.0035
    headset(b,[x,.169,.147],a,i)
    const from=x+.093*Math.cos(a)+.009*Math.sin(a),z=.147-.093*Math.sin(a)+.009*Math.cos(a)
    // Terminate the lead in the fixed jack even when the cups are turned.
    // The last quarter of the loop returns perpendicular to the boot.
    const sag=.46+.081*Math.sin(i*4.1)
    const bottom:Vec=[x+.113,-sag,.158]
    b.cable(join(
     bezier([from,.115-drop,z],[from,-.218,z],[x+.157,-sag,.178],bottom,14),
     bezier(bottom,[x+.069,-sag,.138],[x+.086,-.168,.215],[x+.086,-.168,.092],15)
    ),.0029,flex,7)
   }
  }
  K.rivets(b,[0,0,.031],span-.043,.582,.006)
 })
}
