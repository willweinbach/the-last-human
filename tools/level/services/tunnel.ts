/** Formed screening tunnel and nesting trays. +X follows the belt. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,TAU,unit} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {stock,patch} from '../suspension/metal.ts'
import {domeScrew} from '../wayplates.ts'
import {form} from './formed.ts'
import {pair,gun,satin} from './hardware.ts'

const lip=M.surface('#455962',.432,.316,'powder')
const enamel=M.surface('#a5adb0',.362,.124,'consoleCream')
const soft=M.surface('#272826',.458,.036,'rubberBoot')
const nose=M.surface('#364e5c',.384,.361,'enamel')
const belt=M.surface('#293131',.642,.088,'matting')
const liner=M.surface('#14191d',.664,.107,'lead')
const witness=M.bright('#8ff5bd',1.417,'work')

/** Section through the flared wall, rolled outer grip and inner return.
 * Constant corner centres give the correct taper while keeping the wall
 * gauge steady at each turn. The dark inset is a separate non-slip pad. */
export function bin(b:Model,p:Vec,yaw:number,shade:M.Paint){
 b.at(p,yaw,()=>{
  const plastic=M.surface(shade.color,.368,.085,'trayPolish')
  form(b,[0,.0075,0],[.514,.015,.354],shade,.038,.0035,{steps:9})
  form(b,[0,.0156,0],[.476,.002,.311],M.mat,.026,.00079,{steps:7,omitBottom:true})
  const section:[number,number,number,number][]=[
   [.036,.007,1,-.08],[.038,.013,1,-.125],[.053,.13,1,-.125],
   [.054,.133,.57,-.82],[.064,.133,0,-1],[.065,.1305,-.96,-.28],
   [.065,.126,-.97,-.26],[.066,.1245,0,-1],[.069,.125,.92,-.38],
   [.069,.14,1,0],[.068,.143,.71,.71],[.066,.144,0,1],
   [.05,.144,0,1],[.047,.143,-.71,.71],[.046,.14,-1,.07],
   [.030,.023,-1,.125],[.027,.017,-.707,.707],[.023,.0148,-.07,1]]
  const N=10,count=(N+1)*4
  const {s,style}=stock(b,plastic)
  s.reserve(section.length*(count+1),section.length*count*6)
  let v=0
  for(const [j,[r,y,rad,up]] of section.entries()){
   if(j)v+=Math.hypot(section[j-1][0]-r,section[j-1][1]-y)
   let arc=0
   for(let i=0;i<=count;i++){
    const q=Math.floor(i/(N+1))%4,k=i%(N+1)
    const a=(q+k/N)*TAU/4,x=Math.cos(a),z=Math.sin(a)
    if(i)arc+=k?.05*TAU/(N*4):q%2?.438:.278
    const at=s.vertices
    s.put(b.frame.world([(q===0||q===3?.219:-.219)+x*r,y,(q<2?.139:-.139)+z*r]),
     b.frame.axis(unit([x*rad,up,z*rad])),arc*plastic.repeat,v*plastic.repeat,style)
    if(i&&j)s.quad(at-count-2,at-1,at,at-count-1)
   }
  }
  for(const sign of pair){
   // Thumb pads sit below the curled rim. Narrow gussets carry stacking loads.
   b.at([0,.114,sign*.192],sign===1?0:Math.PI,()=>{
    b.at(O,0,()=>form(b,O,[.171,.012,.032],soft,.014,.003),Math.PI/2)
    form(b,[0,.009,.007],[.169,.011,.009],shade,.004,.002)
   })
   for(let j=0;j<6;j++)b.at([sign*.265,.077,(j-2.5)*.042],0,()=>{
    b.box(O,[.009,.109,.0035],plastic,.0013)
   },0,-sign*.127)
  }
 })
}


/** U-section swept from jamb to jamb. Both mouths of the machine are open.
 * The lower edges are bedded into the metal waist rail. The metal turns
 * around the inside corners and rolls onto the visible ends of the stock. */
function arch(b:Model,lo:number,hi:number,inner:number,outer:number,m:M.Paint,lip:number,N=16){
 const R=.324,Y=1.239
 const path:{y:number;z:number;ny:number;nz:number;v:number}[]=[]
 let v=0
 const mid=(inner+outer)*.5
 for(const sign of pair){
  if(sign<0)path.push({y:.676,z:-R,ny:0,nz:-1,v:0})
  v+=sign<0?Y-.676:2*R
  for(let i=0;i<=N;i++){
   const a=(i/N+(sign<0?-1:0))*Math.PI*.5
   if(i)v+=mid*Math.PI*.5/N
   path.push({y:Y,z:sign*R,ny:Math.cos(a),nz:Math.sin(a),v})
  }
 }
 path.push({y:.676,z:R,ny:0,nz:1,v:v+Y-.676})
 const profile:{x:number;r:number;nx:number;nr:number;u:number}[]=[]
 let u=0
 for(let j=0;j<4;j++){
  const cx=j<2?hi-lip:lo+lip,cy=j===0||j===3?inner+lip:outer-lip
  for(let i=0;i<=3;i++){
   const angle=(j-1+i/3)*Math.PI*.5
   const nx=Math.cos(angle),nr=Math.sin(angle),x=cx+lip*nx,r=cy+lip*nr
   const prev=profile.at(-1)
   if(prev)u+=Math.hypot(x-prev.x,r-prev.r)
   profile.push({x,r,nx,nr,u})
  }
 }
 profile.push({...profile[0],u:u+hi-lo-2*lip})
 const {s,style}=stock(b,m),cols=profile.length
 s.reserve(cols*path.length,cols*path.length*6)
 for(const [j,{y,z,ny,nz,v}] of path.entries()){
  for(const [i,{x,r,nx,nr,u}] of profile.entries()){
   const k=s.vertices
   s.put(b.frame.world([x,y+ny*r,z+nz*r]),b.frame.axis([nx,nr*ny,nr*nz]),u*m.repeat,v*m.repeat,style)
   if(j&&i)s.quad(k-cols-1,k-cols,k,k-1)
  }
 }
}

/** Two offset sets of individually clamped strips. The outer layer has
 * slightly bowed edges and one corner still resting on the departing tray. */
function curtains(b:Model,exit:boolean){
 const wall=M.surface('#2e2d30',.633,.08,'rubberBoot')
 for(let layer=0;layer<2;layer++)for(let i=0;i<13;i++){
  const x=(i-6)*.0574
  const w=.0615,depth=layer===0?.042:.084
  const rest=exit&&layer===1&&i===7
  const material=(i+layer)%3===0?wall:soft
  const drop=.513+.003*Math.sin(i*6.267+layer*2.09)
  function point(u:number,v:number,offset:number):Vec{
   const t=1-v,a=Math.sin(i*2.417+layer)
   // The lower return rests on the rolled rim, with 0.046 mm of clearance
   // on the actual tessellated tray. Its free corner relaxes below the lip.
   const roll=t*t*t*(.005+.006*a)+(rest?.02645*Math.exp(-(((t-.739)/.149)**2)):0)
   return [x+(u-.5)*w+.002*a*t,1.272-drop*t+(rest?.006*u*t*t:0),
    depth+.007*(i%2)+roll+.0024*Math.sin(Math.PI*u)+offset]
  }
  patch(b,material,4,7,(u,v)=>point(u,v,0),[w*material.repeat,drop*material.repeat])
  patch(b,material,4,7,(u,v)=>point(u,v,-.0055),[w*material.repeat,drop*material.repeat],true)
  for(const side of [0,1])patch(b,liner,1,7,(u,v)=>point(side,v,-.0055*u),[.11,drop*liner.repeat],side===0)
  patch(b,liner,4,1,(u,v)=>point(u,0,-.0055*v),[w*liner.repeat,.12],true)
 }
 b.box([0,1.298,.073],[.765,.063,.056],lip,.005)
 b.box([0,1.273,.1],[.746,.026,.008],satin,.002)
 for(let i=-6;i<=6;i++)domeScrew(b,[i*.0574,1.274,.1042],.005,i*1.728)
 for(const t of pair){
  b.box([t*.408,1.007,.078],[.034,.493,.055],lip,.005)
  b.box([t*.408,1.021,.105],[.012,.323,.007],satin,.002)
  for(const y of [.803,1.222])domeScrew(b,[t*.408,y,.1057],.005,.77*t)
 }
 b.at([0,1.393,.081],0,()=>form(b,O,[.281,.033,.052],lip,.017,.004),Math.PI*.5)
 b.at([0,1.393,.098],0,()=>form(b,O,[.209,.008,.016],witness,.007,.002),Math.PI*.5)
}

/** Stack light, keyed sleeves with separate collars. */
function tower(b:Model){
 const green=M.surface('#297568',.233,.136,'optical')
 b.at([-.776,1.441,-.288],0,()=>{
  b.cylinder(O,[0,.018,0],.047,lip,25)
  b.cylinder([0,.017,0],[0,.113,0],.015,satin,22)
  b.cylinder([0,.104,0],[0,.146,0],.034,liner,28)
  for(let j=0;j<3;j++){
   const y=.146+j*.052
   const glass=[green,M.bright('#ffc25c',1.368,'work'),M.seal][j]
   b.lathe([0,y,0],[0,y+.049,0],[[0,.033],[.039,.035],[.932,.035],[1,.033]],glass,32)
   for(let k=0;k<5;k++)b.cylinder([0,y+.009+k*.008,0],[0,y+.01+k*.008,0],.0354,{...glass,emit:glass.emit*.52},32,false)
   b.cylinder([0,y+.048,0],[0,y+.053,0],.0356,liner,32)
  }
  b.lathe([0,.302,0],[0,.311,0],[[0,.036],[.57,.036],[.899,.034],[1,.031]],lip,32)
 })
}

export function tunnel(b:Model){
 // Preserve the full obstruction across the conveyor for player movement.
 b.solid([0,.765,0],[1.928,1.426,1.043])
 form(b,[0,.076,0],[1.864,.108,.951],gun,.055,.012,{steps:9})
 form(b,[0,.37,0],[1.922,.525,1.036],enamel,.061,.012,{steps:9})
 form(b,[0,.65,0],[1.928,.071,1.047],nose,.048,.005,{steps:9})
 for(const s of pair)for(const t of pair){
  b.cylinder([s*.846,0,t*.384],[s*.846,.014,t*.384],.049,soft,20)
  b.cylinder([s*.846,.014,t*.384],[s*.846,.039,t*.384],.036,gun,8)
 }
 arch(b,-.886,.886,.058,.205,nose,.009,20)
 arch(b,-.924,.924,.052,.06,liner,.0025)
 for(const sign of pair){
  const p=.917*sign
  arch(b,p-.036,p+.036,.056,.216,enamel,.008)
  arch(b,p-.0435*sign-.004,p-.0435*sign+.004,.061,.208,soft,.002)
  arch(b,p-.049*sign-.002,p-.049*sign+.002,.062,.207,satin,.001)
  b.at([.875*sign,0,0],sign*Math.PI/2,()=>curtains(b,sign>0))
  b.at([0,.374,sign*.513],sign>0?0:Math.PI,()=>{
   b.at(O,0,()=>form(b,O,[1.734,.036,.436],gun,.031,.005),Math.PI*.5)
   b.at([0,0,.019],0,()=>form(b,O,[1.716,.019,.421],enamel,.022,.003),Math.PI*.5)
   for(const t of pair){
    K.grille(b,[t*.476,-.016,.045],.576,.237)
    for(const y of [-.176,.176])domeScrew(b,[t*.823,y,.029],.006,.47*t+y)
   }
   b.cylinder([0,.083,.022],[0,.083,.044],.022,satin,24)
   b.face([0,.083,.0444],.006,.019,M.rubber)
  })
 }
 form(b,[0,.663,0],[2.057,.157,.814],gun,.027,.008)
 form(b,[0,.734,0],[2.108,.04,.727],belt,.015,.009)
 tower(b)
}

