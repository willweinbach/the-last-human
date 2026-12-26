import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,X,Y,Z,TAU} from '../frame.ts'
import {pressed,bezel} from './press.ts'
import {circle,press,round} from '../formed.ts'
import {fabric,mould,seam} from '../humans/shape.ts'
import * as M from '../material.ts'
import {cast,wet,oxide,soot,nickel,rubber,warning,resin,pan,sides,lower} from './stock.ts'

const hard=M.surface('#a76e2b',.508,.053,'abs',6.51)
const warm=M.surface('#e8aa4d',.568,.034,'rubberBoot')
const smoke=M.surface('#161b20',.392,.022,'abs')
const seal=M.surface('#191b21',.606,.013,'hide')
const leather=M.surface('#24262a',.617,.032,'hide',12.4)
const red=M.surface('#9c2518',.511,.022,'abs')
const foam=M.surface('#383636',.89,.01,'radioFoam')
const nylon=M.surface('#1b2023',.644,.013,'mechanic',14.51)
const band=M.surface('#394449',.631,.013,'carry')
const lamp=M.surface('#48515a',.343,.714,'titan')
const tape=M.surface('#e5dec6',.739,.014,'clothTape')

function earShell(b:Model,side:number){
 // The foam lining is below the rolled contact seal, which has two
 // distinct edges and a small seam where it meets the ABS backing.
 mould(b,[[.0007,.079,.058],[.0048,.104,.083],[.015,.11,.089],[.022,.106,.087],[.024,.104,.085]],leather,28,.835,false)
 mould(b,[[.0007,.079,.058],[.0031,.069,.048],[.017,.067,.047],[.021,.064,.046]],seal,28,.835,false)
 b.at([0,.0209,0],0,()=>mould(b,[[0,.076,.056],[.001,.076,.056]],foam,20,.835))
 seam(b,[.021,.106,.086],.00071,band,24,.835)
 mould(b,[[.0237,.105,.086],[.026,.11,.091],[.031,.109,.09],[.034,.106,.087]],smoke,28,.84)
 mould(b,[[.034,.106,.087],[.036,.107,.089],[.044,.105,.087],[.046,.103,.085]],red,28,.84,false)
 const skin=M.portion(M.photograph('repairCups','#e9ecee',.473,.021),.021,side>0?.214:.526,.958,.263)
 mould(b,[[.046,.103,.085],[.049,.105,.088],[.061,.097,.083],[.071,.081,.071],[.076,.060,.053],[.077,.033,.029]],skin,32,.827)
 for(const t of sides){
  b.cylinder([0,.046,t*.041],[0,.046,t*.0485],.00656,red,14)
  b.cylinder([0,.046,t*.0485],[0,.046,t*.0522],.0056,oxide,14)
  b.cylinder([0,.046,t*.0522],[0,.046,t*.0537],.00387,cast,12)
 }
}
function earDefenders(b:Model){
 // A rubber-lined steel hook fixed to the rolled skirt, behind the edge
 // where a cart can pass an operator without snagging.
 b.at([.24,.817,.28],0,()=>{
  pressed(b,[0,.046,-.01151],.049,.048,.00346,.0059,cast,wet,.00068,4,wet)
  for(const x of [-.013,.013])pan(b,[x,.058,-.01148],Z,.0029,nickel,.16)
  b.box([0,.012,-.0133],[.049,.020,.0034],cast,.00062)
  b.box([0,.0005,.017],[.048,.003,.063],oxide,.00064)
  b.box([0,.006,.047],[.048,.014,.003],oxide,.00082)
  b.box([0,.0037,.017],[.017,.0034,.052],rubber,.00082)
  b.at([0,.00585,.014],-.077,()=>{
   const bend=(u:number,q:number,z:number):Vec=>{
    const a=(u-.5)*2.05
    return [Math.sin(a)*(.085+q),-.085+Math.cos(a)*(.085+q),z]
   }
   for(let i=0;i<=1;i++){
    fabric(b,22,5,(u,v)=>bend(u,.007*i+.00122*Math.sin(v*Math.PI)*i,(v-.5)*.037),leather,false,i===1)
    fabric(b,22,1,(u,v)=>bend(u,.007*v,(i-.5)*.037),nylon,false,i===0)
   }
   for(const s of sides){
    const a=.085*Math.sin(1.025)*s,y=-.085+.085*Math.cos(1.025)
    b.at([a,y,0],0,()=>b.box(O,[.0127,.014,.036],smoke,.0034),0,s*.54)
    b.at([0,-.146,0],0,()=>earShell(b,s),0,-s*TAU/4)
    // Two parallel stainless spring wires and their telescopic sliders.
    for(const t of sides){
     const u=s*.084
     b.tube([[s*.071,y+.004,t*.012],[u,-.059,t*.013],[u,-.09,t*.013],[s*.066,-.114,t*.042],[s*.046,-.146,t*.0507]],.00126,nickel,8,.009)
     b.cylinder([u,-.065,t*.013],[u,-.089,t*.013],.00214,cast,8)
    }
    b.box([s*.084,-.082,0],[.0077,.018,.034],resin,.0026)
   }
   // A torn cloth-tape repair on the crown identifies this particular pair.
   fabric(b,5,6,(u,v)=>bend(.617+.049*u+.003*Math.sin(v*21),.00717+.00125*Math.sin(v*Math.PI),(v-.5)*.037),tape,false,true)
  })
 })
}

function lampHead(b:Model){
 // Magnetic inspection light on a pivot, just outside the grip. A shaped
 // mounting saddle meets the round tube, leaving a flat face for the magnet.
 b.lathe([.416,1.0075,-.157],[.416,1.0075,-.121],
  [[0,.0126],[.091,.01448],[.909,.01448],[1,.0126]],cast,20,false)
 b.at([.416,1.02489,-.139],-1.16,()=>{
  b.box([0,-.0012,0],[.027,.0034,.021],oxide,.00128)
  b.box([0,.0045,0],[.028,.008,.0197],rubber,.00135)
  b.box([0,.011,0],[.015,.009,.014],cast,.0016)
  b.cylinder([-.014,.0154,0],[.014,.0154,0],.0067,lamp,16)
  for(const s of sides)pan(b,[.014*s,.0154,0],[s,0,0],.00227,nickel)
  b.at([0,.0154,0],0,()=>{
   // Overmoulded grip, narrower central waist and turned-up end cap.
   mould(b,[[.002,.022,.016],[.006,.026,.0188],[.017,.0264,.019],[.054,.025,.0189],[.059,.025,.0187],[.063,.026,.019]],smoke,20,.402)
   mould(b,[[.063,.026,.019],[.066,.0276,.0194],[.140,.0276,.0194],[.145,.0256,.019],[.146,.023,.017]],lamp,24,.347)
   seam(b,[.0633,.026,.019],.00056,rubber,20,.42)
   pressed(b,[0,.104,.01032],.0189,.0733,.00121,.00313,soot,resin,.00053,4)
   bezel(b,[0,.104,.0111],.0167,.0707,.00078,.00296,.00126,cast,3)
   const frost={...M.bright('#f5f9ff',6.1,'always'),rough:.48}
   pressed(b,[0,.104,.01178],.0141,.0681,.00145,.00174,frost,M.ivory,.00049,4)
   b.light([0,.104,.0148],Z,'#f6f8ff',.595,[.011,.064],.93,'always',X)
   // Oval elastomer switch, charge-level window and raised thumb grips.
   pressed(b,[0,.042,.01115],.012,.014,.00206,.00576,rubber,smoke,.00078,4)
   b.lathe([0,.042,.01115],[0,.042,.01287],[[0,.0046],[.48,.0046],[1,.00404]],warning,16)
   b.disc([0,.028,.0096],Z,.00136,M.bright('#88cd8b',.79,'always'),12)
   for(let j=0;j<4;j++)pressed(b,[0,.012+.0037*j,.0104],.017,.00161,.00136,.00071,resin,resin,.00034,2)
   for(const s of sides){
    b.at([.01385*s,.104,0],s*TAU/4,()=>pressed(b,[0,0,0],.0087,.0727,.00083,.00211,smoke,smoke,.00036,3))
    b.at([.01323*s,.034,0],s*TAU/4,()=>{
     pressed(b,[0,0,0],.0097,.047,.00131,.0035,resin,smoke,.00045,3)
     for(let j=0;j<8;j++)b.box([0,.002+.0023*j,.00026],[.0051,.00117,.00061],rubber,.00029)
    })
   }
   b.at([0,.034,-.00932],Math.PI,()=>{
    pressed(b,[0,0,.00067],.014,.00721,.00115,.00252,rubber,smoke,.00052,3)
    bezel(b,[0,0,.00115],.00894,.00316,.00051,.00155,.0003,nickel,4)
    b.face([0,0,.00071],.00831,.00254,soot)
    b.box([0,0,.00091],[.00652,.00055,.00038],resin)
   })
   for(const y of [.021,.053])pan(b,[0,y,-.0095],[0,0,-1],.00149,cast,41*y)
   // Spring pocket clip. A folded strip leaves a slot for a fabric edge.
   const clip=[[.133,-.00961],[.133,-.0114],[.132,-.01283],[.13,-.01365],[.090,-.01361],[.079,-.00976],[.076,-.00976],[.073,-.01068],[.071,-.0124]]
   const strip=(u:number,v:number,t:number):Vec=>{
    const i=Math.round(v*(clip.length-1)),[y,z]=clip[i]
    const [py,pz]=clip[Math.max(0,i-1)],[ny,nz]=clip[Math.min(clip.length-1,i+1)]
    const a=Math.atan2(nz-pz,ny-py)
    return [(u-.5)*(.0106-v*.002),y-t*.00058*Math.sin(a),z+t*.00058*Math.cos(a)]
   }
   for(const t of [0,1]){
    fabric(b,1,clip.length-1,(u,v)=>strip(u,v,t),cast,false,t===0)
    fabric(b,1,clip.length-1,(u,v)=>strip(t,v,u),lamp,false,t===1)
   }
   fabric(b,1,1,(u,v)=>strip(u,1,v),cast,false,true)
   b.lathe([0,.146,0],[0,.148,0],[[0,.00782],[.661,.00782],[1,.00723]],nickel,16)
   b.disc([0,.1481,0],Y,.0067,M.lens,14)
   b.disc([0,.1482,0],Y,.00241,M.optic,12)
  },.531)
 })
}

function hardware(b:Model,s:number){
 // Each half of the case has a lock ear. The bores line up through both
 // ears when the latches pull the gasket tight.
 b.at([s*.099,.078,.0912],0,()=>{
  const ear=round(0,.0029,.0184,.0189,.0033,3)
  const hole=circle(0,0,.00242,12)
  for(const top of [-1,1])b.at([0,0,0],0,()=>{
   for(const side of sides)b.at(O,side>0?0:Math.PI,()=>{
    const z=side>0?top*.004+.003:-(top*.004-.003)
    press(b,ear,[hole],z,.003,hard,side>0?warm:hard,.00061,.00021)
   })
  },-TAU/4)
 })
 b.at([s*.070,0,.0837],0,()=>{
  // Two cheeks on the lid and a sliding tab over a separate lower hook.
  for(const k of sides){
   b.box([.0144*k,.085,.0051],[.0051,.014,.0147],hard,.00189)
   b.cylinder([.01187*k,.085,.00983],[.01721*k,.085,.00983],.0034,smoke,10)
   b.disc([.01731*k,.085,.00983],[k,0,0],.00205,cast,10)
  }
  b.cylinder([-.01188,.085,.00983],[.01188,.085,.00983],.00527,smoke,14)
  pressed(b,[0,.064,.00833],.026,.0196,.0097,.0038,smoke,resin,.00114,3)
  b.at([0,.085,.00984],0,()=>{
   const face=M.portion(M.photograph('repairMould','#b6babc',.461,.062),s<0?.147:.48,.125,.33,.721)
   pressed(b,[0,-.016,.00487],.0229,.0319,.0064,.00348,face,smoke,.00168,3,resin)
   for(let j=0;j<4;j++){
    const width=.0159+j*.00071
    b.box([0,-.027+j*.00324,.00532],[width,.0015,.00091],resin,.00039)
   }
  },-.126)
 })
 // The back hinge has a captive pin through three alternating leaves.
 for(const x of [-.015,0,.015]){
  const w=x===0?.0162:.0129,p=s*.07+x
  b.box([p,.078+(x===0?.0054:-.0054),-.085],[w,.018,.0096],hard,.00159)
  b.cylinder([p-w/2,.078,-.089],[p+w/2,.078,-.089],.00553,hard,12)
 }
 b.cylinder([s*.070-.02189,.078,-.089],[s*.070+.02189,.078,-.089],.00241,cast,10)
}
function caseShell(b:Model){
 b.at([.226,lower,.101],-.078,()=>{
  const feet=M.surface('#494d51',.661,.023,'grip')
  for(const s of sides)for(const t of sides)b.box([s*.094,.0026,t*.066],[.026,.0052,.026],feet,.00167)
  mould(b,[[.0052,.208,.147],[.0092,.217,.157],[.063,.228,.167],[.07,.233,.173],[.077,.233,.173]],hard,28,.204)
  mould(b,[[.077,.23,.17],[.079,.23,.17]],rubber,24,.204,false)
  mould(b,[[.079,.233,.173],[.085,.233,.173],[.104,.219,.158],[.109,.21,.15]],hard,28,.204)
  b.at([0,.109,0],0,()=>{
   // A recessed injection panel carries adhesive traces, independent of
   // the protective ribs that take the handling wear.
   bezel(b,[0,0,.00135],.148,.122,.00136,.0103,.00271,hard)
   pressed(b,[0,0,.00049],.14257,.1165,.00049,.0075,M.photograph('repairCase','#ecf3f8',.49,.018),warm,.00015)
  },-TAU/4)
  for(const s of sides){
   for(const t of sides){
    const x=s*.102,z=.054*t
    b.box([x,.047,z],[.023,.072,.014],hard,.00384)
    b.box([x,.081,z],[.022,.019,.014],hard,.00247)
    b.box([s*.117,.079,z],[.006,.009,.016],warm,.00192)
   }
   hardware(b,s)
   b.box([s*.043,.047,.087],[.012,.023,.018],hard,.00238)
   b.at([s*.081,.11143,0],0,()=>{
    pressed(b,O,.00755,.138,.0027,.00356,hard,warm,.00108,3)
   },-TAU/4)
  }
  b.tube([[-.043,.052,.095],[-.043,.02,.099],[.043,.02,.099],[.043,.052,.095]],.0056,smoke,10,.011)
  b.cylinder([-.029,.02,.099],[.029,.02,.099],.0076,rubber,12)
  b.lathe([0,.056,.080],[0,.056,.091],[[0,.0107],[.51,.0122],[.74,.0123],[.91,.0112],[1,.0105]],resin,20)
  b.at([0,.056,.091],0,()=>{
   b.disc([0,0,.00006],Z,.0094,soot,18)
   const slits=[-2,-1,0,1,2].map(j=>round(0,j*.00264,.0139-.0012*j*j,.00132,.00062,2))
   press(b,circle(0,0,.00943,20),slits,.0012,.00108,rubber,resin,.00038,.00014)
  })
 })
}

export function kit(b:Model){
 caseShell(b)
 earDefenders(b)
 lampHead(b)
}
