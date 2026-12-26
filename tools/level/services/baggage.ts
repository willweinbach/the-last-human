/** Thermoformed checked case. Local Y is up and the zip lies in the XY plane. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {O,Z,unit,cross,sub,bezier,Frame} from '../frame.ts'
import * as M from '../material.ts'
import {stock} from '../suspension/metal.ts'
import {domeScrew} from '../wayplates.ts'
import {form} from './formed.ts'
import {pair,satin,brass,ring} from './hardware.ts'
import {pewter} from './joinery.ts'
const shell=M.surface('#2a3d5e',.384,.116,'abs')
const rim=M.surface('#253551',.429,.142,'toughCase')
const dark=M.surface('#242627',.39,.18,'toughCase')
const mount=M.surface('#292b32',.46,.109,'abs')
const graphite=M.surface('#444340',.454,.677,'swirls')
const edge=M.surface('#1e2229',.563,.022,'nylon')
const hide=M.surface('#443228',.54,.053,'hide')
const track=M.surface('#63656c',.353,.443,'clothTape')

/** The ribs follow the photographed mould, at its actual spacing including
 * the two bent sections. Perpendicular to that is a continuous domed crown
 * rolling onto a flat at the expansion band. Measurements on a 780px proof. */
function face(b:Model,front:boolean){
 const bag=M.photograph('bagShell','#f5f6f7',.414,.123)
 const {s,style}=stock(b,bag)
 const ribs=front?[425,469,514,556,601,644,687]:[29,74,119,164,208,251,296]
 const centre=front?556:164,span=316
 const u=[-1,-.996,-.986,-.966,-.936,-.9,-.85,-.78,0,.78,.85,.9,.936,.966,.986,.996,1]
 for(const m of ribs)for(const k of [-11,-6,-3,0,3,6,11])u.push((m+k-centre)*2/span)
 u.sort((a,c)=>a-c)
 const U=u.filter((v,i)=>!i||v-u[i-1]>.002)
 const rows=[0,.097,.191,.242,.265,.276,.289,.303,.314,.323,.33,.3345,.337,.3378,.338]
 const V=[...rows.slice(1).reverse().map(v=>-v),...rows]
 const R=.061,X=.24-R,Y=.338-R
 const roll=(n:number)=>Math.sqrt(Math.max(0,1-n*n))
 const points=V.map(y=>U.map(t=>{
  const x=t*(X+R*roll(Math.max(0,Math.abs(y)-Y)/R))
  const du=Math.max(0,Math.abs(x)-X),dv=Math.max(0,Math.abs(y)-Y)
  const d=Math.max(0,R-Math.hypot(du,dv))
  const h=roll(Math.max(0,1-d/.054))
  const image=centre+span*.5*x/.24
  const channel=Math.min(...ribs.map(pixel=>Math.abs(pixel-image)))
  const ridge=.00245*(1+Math.cos(Math.PI*Math.min(1,channel/9.8)))
  const dent=front?.0067*Math.exp(-(((x-.068)/.028)**2+((y-.097)/.102)**2)):0
  const rise=(.0041*(1-t*t)*(1-(y/.338)**2)+ridge-dent)*Math.min(1,d/.033)
  return [x,y,.096+h*.054+rise] as Vec
 }))
 const nx=U.length,nz=V.length
 s.reserve(nx*nz,(nx-1)*(nz-1)*6)
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const p=points[j][i],k=s.vertices
  const a=sub(points[j][Math.min(i+1,nx-1)],points[j][Math.max(i-1,0)])
  const c=sub(points[Math.min(j+1,nz-1)][i],points[Math.max(j-1,0)][i])
  const normal=unit(cross(a,c))
  // Unroll the final 24 mm of the return along the rounded perimeter.
  // The crown and photographed rib positions remain in register.
  const dx=Math.max(0,Math.abs(p[0])-X),dy=Math.max(0,Math.abs(p[1])-Y)
  const r=Math.hypot(dx,dy),t=Math.max(0,(R-r)/.024)
  const inset=t<1?.024*((2*Math.sqrt(t)+t*t)/3-t)/r:0
  const x=p[0]-Math.sign(p[0])*dx*inset,y=p[1]-Math.sign(p[1])*dy*inset
  s.put(b.frame.world(p),b.frame.axis(normal),(centre+span*.5*x/.24)/780,.5-.492*y/.338,style)
  if(i&&j)s.quad(k-nx-1,k-nx,k,k-1)
 }
}

/** Replaceable castor, trailing fork and twin tyres on independent hubs. */
function spinner(b:Model,x:number,z:number,a:number){
 b.at([x,.032,z],a,()=>{
  form(b,[0,.059,0],[.073,.023,.085],mount,.024,.006)
  b.cylinder([0,.034,0],[0,.056,0],.026,dark,24)
  b.cylinder([0,.03,0],[0,.043,0],.028,satin,24)
  b.at([0,.018,.012],0,()=>form(b,O,[.017,.054,.026],graphite,.008,.004),-.547)
  b.cylinder([-.017,0,.025],[.017,0,.025],.009,satin,16)
  for(const sign of pair){
   b.lathe([.009*sign,0,.025],[.031*sign,0,.025],[[0,.029],[.085,.0312],[.24,.032],[.76,.032],[.92,.0313],[1,.0291]],M.rubber,28)
   b.cylinder([.031*sign,0,.025],[.032*sign,0,.025],.023,dark,24)
   b.cylinder([.032*sign,0,.025],[.034*sign,0,.025],.011,graphite,24)
   b.cylinder([.034*sign,0,.025],[.0348*sign,0,.025],.007,satin,16)
  }
 })
}

/** The two sliders are parked on the side. The zipper teeth continue over
 * the shoulder under the handle before turning onto the sidewall. */
function zipper(b:Model){
 b.at([0,.43,0],0,()=>{
  form(b,O,[.485,.024,.68],edge,.063,.003,{steps:15})
  form(b,O,[.489,.0054,.684],track,.065,.0011,{steps:15,facets:2})
  for(const t of pair)form(b,[0,.0094*t,0],[.487,.0054,.682],rim,.064,.0024,{steps:15})
 },Math.PI*.5)
 for(let i=0;i<91;i++){
  const x=(i-45)*.0039
  b.box([x,.7722,0],[.0021,.0013,.0059],graphite)
 }
 for(const s of pair){
  for(let i=0;i<140;i++){
   const y=.155+i*.00396
   if(s>0&&y>.505&&y<.681)continue
   b.box([s*.2447,y,0],[.0014,.0022,.0058],graphite)
  }
  for(let i=1;i<27;i++){
   const a=i*Math.PI/54
   b.at([s*(.179+.0656*Math.sin(a)),.707+.0656*Math.cos(a),0],0,()=>b.box(O,[.0021,.0013,.0059],graphite),0,-s*a)
  }
 }
 b.at([.242,.593,0],Math.PI*.5,()=>{
  b.at(O,0,()=>form(b,O,[.077,.019,.178],dark,.015,.004),Math.PI/2)
  b.at([0,.041,.009],0,()=>form(b,O,[.065,.015,.077],graphite,.012,.003),Math.PI/2)
  for(let j=0;j<3;j++){
   const x=(j-1)*.016
   b.cylinder([x-.006,.037,.015],[x+.006,.037,.015],.012,M.rubber,24)
   for(let k=-3;k<=3;k++)b.at([x,.037,.015],0,()=>b.box([0,0,.012],[.01,.0012,.001],pewter),k*.439)
  }
  for(const s of pair){
   b.box([s*.011,-.007,.013],[.016,.019,.008],pewter,.002)
   b.at([s*.011,-.014,.017],0,()=>{
    b.tube([[-.006,0,0],[-.006,-.042,0],[.006,-.042,0],[.006,0,0],[-.006,0,0]],.0024,satin,8,.004)
    b.box([0,-.011,0],[.011,.013,.004],satin,.0013)
   },0,s*.143)
   domeScrew(b,[s*.026,-.074,.01],.0034,s*.74,graphite)
  }
 })
}

/** Nested tubes, independent return collars and sprung thumb catch. */
function handles(b:Model){
 for(const s of pair){
  const x=.084*s
  form(b,[x,.754,-.115],[.056,.039,.063],dark,.015,.006)
  form(b,[x,.871,-.115],[.028,.222,.021],satin,.006,.003)
  form(b,[x,1.019,-.115],[.022,.099,.017],M.polished,.004,.002)
  form(b,[x,.98,-.115],[.031,.017,.026],graphite,.006,.002)
  form(b,[x,1.058,-.115],[.04,.049,.036],dark,.013,.008)
  form(b,[.109*s,.763,.064],[.054,.027,.054],dark,.014,.006)
  b.cylinder([.109*s,.767,.064],[.109*s,.788,.064],.013,graphite,20)
 }
 const handle=bezier([-.108,.781,.064],[-.104,.82,.064],[-.091,.819,.064],[0,.819,.064],12)
 b.tube([...handle,...handle.slice(0,-1).reverse().map(([x,y,z])=>[-x,y,z] as Vec)],.0145,M.rubber,16)
 form(b,[0,1.075,-.115],[.201,.039,.043],M.keycap,.017,.013,{steps:7,facets:5})
 form(b,[0,1.094,-.115],[.081,.009,.024],M.putty,.011,.003)
}


function travelTag(b:Model){
 const p:Vec=[.105,.647,.165],yaw=-.027,pitch=.056,roll=-.083
 const link=new Frame().next(p,yaw,pitch,roll).world([0,.057,.008])
 const first=bezier(link,[.105,.762,.157],[.079,.791,.101],[.059,.838,.07],12)
 const top=bezier([.059,.838,.07],[.043,.842,.039],[.047,.795,.044],[.058,.797,.074],12)
 const lower=bezier([.058,.797,.074],[.095,.775,.136],[.102,.732,.157],[link[0],link[1],link[2]-.013],12)
 b.tube([...first,...top.slice(1),...lower.slice(1)],.00265,M.lanyard,8)
 b.at(p,yaw,()=>{
  b.at(O,0,()=>form(b,O,[.076,.007,.133],hide,.008,.0016),Math.PI*.5)
  b.face([0,-.006,.0037],.055,.095,M.photograph('baggageSlip','#eee7d4',.69,.013))
  b.face([0,-.006,.0041],.057,.097,{...M.clear,rough:.312})
  for(const s of pair){
   b.box([s*.031,-.006,.0047],[.006,.103,.0024],hide,.0009)
   b.box([0,-.006+s*.05,.0047],[.066,.004,.0024],hide,.001)
   for(let j=0;j<25;j++)b.face([s*.034,-.056+j*.0046,.00414],.00056,.0028,M.putty)
  }
  b.cylinder([0,.057,-.004],[0,.057,.005],.0058,brass,20)
  b.disc([0,.057,.0052],Z,.0035,M.obsidian,20)
  ring(b,[0,.057,.0051],.0046,.0009,satin,18)
 },pitch,roll)
}

export function suitcase(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.solid([0,.57,0],[.519,1.14,.353])
  for(const side of pair){
   for(const t of pair)spinner(b,.184*side,t*.104,t*1.33+.431*side)
   b.at([0,.43,0],side===1?0:Math.PI,()=>{
    b.at([0,0,.054],0,()=>{
     form(b,O,[.48,.094,.676],shell,.061,.004,{steps:16,facets:3})
     form(b,[0,-.033,0],[.481,.011,.677],rim,.0615,.003,{steps:16,facets:2})
    },Math.PI*.5)
    face(b,side===1)
   })
  }
  zipper(b)
  handles(b)
  travelTag(b)
 })
}
