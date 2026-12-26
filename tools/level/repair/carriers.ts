/** Visible, unlidded drive cage. The lower two rows of steel shoulder rails
 * hold the same removable tray. The drive tops are stamped under the lids. */
import type {Model} from '../geometry.ts'
import {Y,Z,O,TAU} from '../frame.ts'
import {fabric} from '../humans/shape.ts'
import {bezel,pressed} from './press.ts'
import {press,round} from '../formed.ts'
import {edge,cast,mined,wet,resin,oxide,soot,pan,sides,nickel} from './stock.ts'
import * as M from '../material.ts'

const zinc=M.surface('#e7eaec',.463,.601,'zinc',7.81)
const cover=M.photograph('repairBillet','#e8eae9',.366,.67)
const rails=M.surface('#626b75',.441,.467,'titan',12.62)
const grip=M.surface('#303840',.519,.148,'abs',15.9)
const tab=M.surface('#58798c',.48,.064,'grip')
const mesh=M.photograph('repairDrive','#a6aeb5',.491,.36)
const lock=M.surface('#3f4549',.382,.478,'iron',18.3)

function disk(b:Model,x:number,i:number){
 b.at([x,0,.1325],TAU/4,()=>{
  // Visible spindle is on the front half of the media cover. Mapping uses
  // a 0.807 crop to keep the stamped circular recess circular.
  pressed(b,[0,0,.05836],.147,.1013,.0253,.0041,lock,oxide,.00072,3)
  pressed(b,[0,0,.05891],.1463,.1001,.00056,.00438,zinc,edge,.0002,4)
  const sheet=M.portion(cover,.025,.009,.807,.981)
  const shade=M.tint(sheet,['#e1e3e4','#cbd3d8','#e2e1db','#d9d8da'][i])
  const w=.143,h=.09776,cx=(.31-.025)/.807,cy=.507
  fabric(b,31,21,(u,v)=>{
   const a=(u-cx)*w,d=(v-cy)*h,r=Math.hypot(a,d)
   const shoulder=Math.max(0,1-((r-.0436)/.0048)**2)
   const hub=Math.max(0,1-((r-.015)/.0034)**2)
   const swage=.00039*shoulder+.00021*hub
   return [(u-.5)*w,(v-.5)*h,.05901+swage]
  },shade)
  for(const t of sides){
   for(const u of [-.0655,.0022,.0655]){
    const y=t*.0447
    b.cylinder([u,y,.05901],[u,y,.0594],.00323,rails,12)
    pan(b,[u,y,.05948],Z,.00245,cast,t*.726+i*.36+u)
   }
  }
  // Service-plug and breather relief on the outboard half of the cover.
  b.disc([.051,.023,.05915],Z,.00272,edge,12)
  b.disc([.051,.023,.05924],Z,.00152,resin,12)
  b.disc([.051,.023,.05929],Z,.00084,soot,10)
  b.disc([w*(cx-.5),h*(cy-.5),.05921],Z,.00516,mined,18)
  pan(b,[w*(cx-.5),h*(cy-.5),.05922],Z,.0024,oxide,.59+i)
 },-TAU/4)
}
const pull=M.photograph('repairMould','#f3f4f5',.532,.058)
function cartridge(b:Model,i:number){
 // The grab handle hinges on a steel pin on the inboard side of the
 // two light pipes. The flexure and the release button are separate.
 pressed(b,O,.1042,.02794,.00512,.0028,wet,grip,.00086,3)
 b.face([-.0012,0,.00012],.0732,.0194,M.portion(mesh,.018+.004*i,.065+i*.064,.933,.402))
 const crop=M.portion(pull,.002+(i%4)*.008,.087+i*.062,.961,.439)
 const shade=M.tint(crop,['#f3f4f6','#ebeef2','#f9f9f8','#eeedf0'][i%4])
 const leading=M.tint(rails,['#51555b','#464b51','#54575a','#4b5056'][i%4])
 b.at([-.001,0,.00412+i%3*.00006],0,()=>{
  // Two rows of relieved openings expose the perforated metal below.
  const holes=[]
  for(let j=0;j<2;j++)for(let k=0;k<7-j;k++){
   const x=(k-3+j*.5)*.00943
   holes.push(round(x,(j-.5)*.00741,.00786,.00437,.00184,2))
  }
  press(b,round(0,0,.071,.0187,.00214,3),holes,-.00071,.00185,shade,grip,.00029,.00019)
  bezel(b,O,.0745,.0228,.00403,.0035,.00221,leading,3)
  // Bare narrow spots on the exposed upper lip are wear on the hinge.
  b.box([-.003,.01019,.00018],[.049,.00081,.00041],lock,.00018)
  for(const s of sides)pressed(b,[s*.0345,0,.00053],.00302,.0137,.00056,.0011,grip,resin,.00022,2)
 })
 b.cylinder([-.04043,-.0123,.00267],[-.04043,.0123,.00267],.00147,nickel,10)
 for(const s of sides)b.cylinder([-.04043,s*.00521,.00267],[-.04043,s*.01187,.00267],.00217,grip,12)
 b.box([-.0394,0,.00222],[.0032,.0095,.00325],leading,.00071)
 // Separate stepped, ribbed release and nickel lock barrel.
 const col=i===5?M.tint(tab,'#486275'):tab
 pressed(b,[.044,0,.00273],.0139,.0259,.00273,.0025,resin,grip,.00073,3)
 pressed(b,[.044,.0057,.00439],.0117,.01199,.00166,.00265,col,grip,.00053,3)
 for(let k=0;k<4;k++)b.box([.044,.00288+k*.00194,.00481],[.0087,.00112,.00084],col,.00032)
 b.cylinder([.044,-.00572,.00273],[.044,-.00572,.00369],.0041,lock,14,false)
 b.lathe([.044,-.00572,.00369],[.044,-.00572,.0046],[[0,.00371],[.736,.00362],[1,.00321]],nickel,14)
 b.at([.044,-.00572,.00464],0,()=>b.face(O,.00493,.00089,soot),0,.181+(i===5?1.614:i*.067))
 b.box([-.0469,0,.0013],[.00736,.0254,.0026],resin,.00076)
 for(const s of sides){
  const x=-.0469,y=.00556*s
  bezel(b,[x,y,.0031],.00512,.0084,.00051,.00123,.00081,grip,2)
  pressed(b,[x,y,.00353],.00349,.00677,.00093,.00112,s<0?M.lens:M.optic,resin,.00027,2)
 }
}

export function media(b:Model){
 b.box([0,.016,.132],[.423,.0288,.146],oxide,.00054)
 for(const k of [-2,-1,0,1,2]){
  const x=k*.106
  b.box([x,.046,.1325],[.00242,.0298,.147],zinc,.00046)
  b.box([x,.06135,.1325],[.00364,.0011,.147],mined,.00044)
  for(const z of [.069,.197])pan(b,[x,.06198,z],Y,.00136,rails)
 }
 b.box([0,.0317,.132],[.425,.0027,.1475],zinc,.00043)
 b.box([0,.03086,.2083],[.425,.0586,.00577],soot,.00075)
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.106
  disk(b,x,i)
  for(let k=0;k<2;k++)b.at([x,.01646+k*.0295,.2162],0,()=>cartridge(b,i+4*k))
 }
 // Pressed stiffener across the front edge of the open slots.
 b.box([0,.0611,.2067],[.425,.00161,.00472],zinc,.00039)
}
