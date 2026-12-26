/** One fan upright in the chassis, one face-up on the mat. Shared physical
 * mould tool, different blade position and wear. Air can pass through both. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,X,Y,nX,nY,Z,nZ,TAU,bezier,add,mul,sub,unit,cross,dot,offset,basis,two} from '../frame.ts'
import {fabric} from '../humans/shape.ts'
import {round,press,circle} from '../formed.ts'
import * as M from '../material.ts'
import {cast,nickel,rubber,resin,oxide,soot,pan,strut,sides,edge,insulator,copper} from './stock.ts'
const spring=M.surface('#c2cbd0',.317,.736,'chrome',16)
const cone=M.surface('#303336',.51,.041,'abs')
const motor=M.surface('#15191b',.545,.073,'rubberBoot')
const rotor=M.surface('#444a50',.62,.11,'ventDust',23.1)
const dust=M.photograph('repairDust','#f0eeea',.69,.033)
const wires=['#201f22','#d9b544','#469279','#325c9e'].map(col=>M.surface(col,.522,.019,'lead'))

function impeller(b:Model,out:boolean){
 const black=out?M.portion(dust,.198,.023,.529,.94):rotor
 // The crown is almost square in projection. The rolled lip unwraps
 // to a 104 × 4 mm strip on that same dusty material.
 const band=out?M.portion(dust,.046,.756,.909,.062):rotor
 // The cap and can meet on a single 48-sided seam, with a short
 // turned-down lip. Keep the blade roots under the cylindrical shell.
 b.cylinder([0,0,-.0126],[0,0,.0088],.01658,motor,48,false)
 b.disc([0,0,-.0126],nZ,.01658,motor,48)
 const profile=[[0,.01658],[.42,.01658],[.708,.01634],[.93,.01573],[1,.01489]]
 const [U,V]=basis(b.frame.n).map((d):Vec=>[dot(d,b.frame.u),dot(d,b.frame.v),dot(d,b.frame.n)])
 fabric(b,48,4,(u,v)=>{
  const [h,r]=profile[Math.round(v*4)]
  return two([0,0,.0088+h*.0031],U,r*Math.cos(u*TAU),V,r*Math.sin(u*TAU))
 },band,true)
 b.disc([0,0,.0119],Z,.01489,black,48)
 b.disc([0,0,.012],Z,.01057,cone,40)
 b.disc([0,0,.01208],Z,.0028,oxide,24)
 for(let j=0;j<7;j++){
  const angle=(j/7+(out?.043:.106))*TAU
  // Thin curled aerofoil. V fans out across a swept trailing edge.
  const point=(u:number,v:number):Vec=>{
   const a=angle+.54*u-.302*u*u+.765*v*(1.04-u*.123)
   const tip=Math.abs(v*2-1)**6
   const r=.0164+u*(.0207-.00078*tip)
   const z=.00804-.0149*v+.0077*v*(1-v)+.002*(u-.5)*v
   return [Math.cos(a)*r,Math.sin(a)*r,z]
  }
  const worn=out?M.portion(dust,.094+j*.044,.012,.616,.985):black
  fabric(b,6,7,point,worn)
  fabric(b,6,7,(u,v)=>{const [x,y,z]=point(u,v);return [x,y,z-.00048]},cone,false,true)
  fabric(b,1,7,(u,v)=>{const [x,y,z]=point(1,v);return [x,y,z-u*.00048]},out?cone:black)
  for(const edge of [0,1])fabric(b,6,1,(u,v)=>{
   const [x,y,z]=point(u,edge)
   return [x,y,z-v*.00048]
  },out?cone:black,false,edge===0)
 }
 for(let i=0;i<4;i++){
  const a=i*TAU/4+.737
  strut(b,[Math.cos(a)*.0153,Math.sin(a)*.0153,-.01063],[Math.cos(a+.176)*.0391,Math.sin(a+.176)*.0391,-.01063],.00311,.0038,resin,.0005)
 }
}
function moulding(b:Model,out:boolean){
 const h=.0127,t=.00223,a=.03575
 const ears=sides.flatMap(s=>sides.map(k=>circle(s*a,k*a,.00218,12)))
 // The mould is hollow between the two end flanges. Piercing from both
 // sides leaves a clean chamfer around each mounting bore and air inlet.
 for(const s of sides)b.at(O,s>0?0:Math.PI,()=>{
  const apertures=[circle(0,0,.03813,64),...ears]
  const path=round(0,0,.08,.08,.00426,5)
  press(b,path,apertures,h,t*.53,cone,resin,.00048,.00032)
  b.at(O,Math.PI,()=>press(b,path,apertures,t-h,t*.47,resin,cone,.00027,.00024))
 })
 function duct(x:number,y:number,inside:number,outside:number,n:number){
  for(const r of [inside,outside])fabric(b,n,1,(u,v)=>[
   x+r*Math.cos(u*TAU),y+r*Math.sin(u*TAU),(2*v-1)*(h-t)
  ],r===inside?motor:cone,true,r===inside)
 }
 duct(0,0,.03835,.03978,64)
 for(const s of sides)for(const k of sides){
  const x=s*a,y=k*a
  duct(x,y,.00241,.00371,12)
  strut(b,[s*.02794,k*.02794,0],[s*.03361,k*.03361,0],.02088,.00137,resin,.00031)
  if(!out)pan(b,[x,y,h+.00097],Z,.0028,nickel,.4*x+y)
 }
 // Strain relief. The wire retainer is part of the stationary shell.
 b.box([-.03582,.028,-.00866],[.00836,.00782,.00362],resin,.00062)
 strut(b,[-.0296,.02645,-.00862],[-.034,.02782,-.00862],.00155,.00344,cone,.00029)
 for(const s of sides)b.box([-.03867,.028+.00331*s,-.00846],[.00259,.00145,.00424],cone,.00031)
 impeller(b,out)
}
// 47054-style polarised fan socket. The crimp mouths at the wire end
// are wider than the four square pin bores. Two ribs slide on either
// side of the header's friction tab. Mould axis +Z faces the wires.
const pinX=[-1.5,-.5,.5,1.5].map(k=>k*.00254)
function socket(b:Model){
 const profile=round(0,0,.0108,.00462,.00032,3)
 const mouths=pinX.map(x=>round(x,.00024,.00183,.00297,.00023,2))
 const bores=pinX.map(x=>round(x,.00024,.00135,.00135,.00009,1))
 press(b,profile,mouths,.00635,.00635,insulator,insulator,.00016,.00011)
 b.at(O,Math.PI,()=>press(b,profile,bores,.00635,.00635,insulator,insulator,.00014,.00018))
 for(const x of pinX){
  b.plane([x,.00024,.004915],[.00183,0,0],[0,.00297,0],resin)
  b.plane([x,.00024,-.004915],[-.00135,0,0],[0,.00135,0],soot)
  for(const side of sides){
   b.box([x+side*.00057,.00024,-.005285],[.00014,.00091,.00077],copper,.000035)
   b.box([x+side*.00077,.00024,.005335],[.00015,.00116,.00087],spring,.000043)
  }
 }
 for(const k of sides){
  const x=k*.00327-.00127
  b.box([x,.00291,-.00235],[.0012,.0012,.008],insulator,.00016)
 }
}
export function bays(b:Model){
 for(const i of sides){
  const x=.127*i
  b.at([x,.044,.004],0,()=>{
   // Aluminium guide shoe, insulating torque pads and a threaded back flange.
   b.box([0,-.0415,0],[.087,.002,.033],cast,.0004)
   for(const s of sides){
    if(s===-1){
     b.box([s*.0417,-.0088,0],[.00135,.0654,.031],edge,.00032)
     b.box([s*.0417,.0375,0],[.00135,.008,.031],edge,.00032)
     b.box([s*.0417,.0287,.0115],[.00135,.0096,.008],edge,.00032)
    } else b.box([s*.0417,0,0],[.00135,.083,.031],edge,.00032)
    b.box([s*.0357,0,-.0149],[.011,.082,.0018],cast,.00042)
    b.box([s*.029,-.04025,0],[.015,.0005,.024],rubber)
    for(const j of sides){
     b.disc([s*.03575,.03575*j,-.01391],Z,.00207,oxide,10)
     b.disc([s*.03575,.03575*j,-.01384],Z,.00141,soot,10)
    }
   }
   if(i<0){
    for(const s of sides)for(const k of sides){
     const x=s*.03575,y=k*.03575
     const lip=round(x+s*.00097,y,.0111,.00922,.0013,3)
     press(b,lip,[circle(x,y,.00156,10)],.01367,.00096,cast,edge,.00026,.00016)
    }
    moulding(b,false)
   }
  })
  // A keyed four-pole fan header, only the first one is still populated.
  const hx=x+i*.031
  b.box([hx,.01151,-.056],[.0102,.003,.0051],insulator,.00029)
  b.box([hx-.00127,.01522,-.05883],[.00522,.0048,.00128],insulator,.00018)
  b.box([hx-.00127,.0172,-.05865],[.00475,.00063,.00113],insulator,.00014)
  const paths=i<0
  if(paths)b.at([hx,.01936,-.05576],0,()=>socket(b),-TAU/4)
  if(paths){
   const elbow:Vec=[x-.046,.064,-.046],exit:Vec=[hx,.024275,-.056]
   const centres:Vec[]=[...bezier([x-.04,.072,-.005],[x-.055,.072,-.005],[x-.056,.072,-.033],elbow,8),
    ...bezier(elbow,[x-.036,.056,-.059],[hx,.037,-.056],exit,9).slice(1)]
   // Keep the four parallel leads separated through the bend, then rotate
   // them onto the 2.54 mm pin centers. No conductor cuts across another.
   let axis=Y
   const frames=centres.map((_,i)=>{
    const t=i===0?nX:i===centres.length-1?nY:unit(sub(centres[i+1],centres[i-1]))
    const v=unit(cross(t,axis))
    axis=unit(cross(v,t))
    return [axis,v]
   })
   const [a,c]=frames.at(-1)!
   const turn=Math.atan2(dot(c,X),dot(a,X))
   for(let j=0;j<4;j++){
    b.cable(centres.map((p,i)=>{
     const u=i/(centres.length-1),v=u*u*(3-2*u),[a,c]=frames[i]
     const q=add(mul(a,Math.cos(turn*v)),mul(c,Math.sin(turn*v)))
     return offset(p,q,(j-1.5)*(.00146+.00108*v))
    }),.00065,wires[j],6)
   }
  }else for(const dx of pinX)b.box([hx+dx,.01676,-.056],[.0007,.0075,.0007],nickel,.00012)
 }
}
export function lifted(b:Model){
 // On the conductive rubber. The sprue opening, cable sleeve and all four
 // leads remain attached. The small white plug rests alongside it.
 const yaw=.164,c=Math.cos(yaw),s=Math.sin(yaw)
 b.at([.208,.0127,.033],yaw,()=>moulding(b,true),-TAU/4,Math.PI)
 const fx=.339,fz=-.061
 b.at([fx,.00231,fz],0,()=>socket(b))
 const pocket:Vec=[.295,.00089,.036],knee:Vec=[.337,.00067,-.007]
 const start:Vec=[.208+c*.0392+s*.028,.0037,.033-s*.0392+c*.028]
 const centre:Vec[]=[...bezier(start,offset(start,[c,0,-s],.012),[.2825,.00096,.03],pocket,12),
  ...bezier(pocket,[.32,.00075,.048],[.337,.00067,.036],knee,22).slice(1),
  ...bezier(knee,[.337,.00067,-.025],[fx,.00255,-.037],[fx,.00255,fz+.004915],10).slice(1)]
 for(let j=0;j<4;j++){
  const wire=centre.map((p,i)=>{
   const t:Vec=i===0?[c,0,-s]:i===centre.length-1?nZ:sub(centre[i+1],centre[i-1])
   const q=unit(cross(t,Y))
   const u=i/(centre.length-1)
   return offset(p,q,(j-1.5)*(.00156+Math.pow(u,4)*.00098))
  })
  b.cable(wire,.00065,wires[j],8)
 }
}
