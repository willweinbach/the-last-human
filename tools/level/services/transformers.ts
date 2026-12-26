/** Bunded step-down transformers. Positive Y starts at the slab. */
import type {Model} from '../geometry.ts'
import {O,bezier} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import * as I from '../instrument.ts'
import {earthBond,radiator} from './radiator.ts'
import {form,turned} from './formed.ts'
import {satin,gun,navy,pair,brass,tread,stud,boltBase,hinge} from './hardware.ts'
import {dial} from './standby.ts'

const oxide=M.surface('#547371',.511,.328,'enamel')
const grey=M.surface('#687b83',.528,.42,'serviceEnamel')
const enamel=M.surface('#91a5a4',.497,.43,'enamel')
const ceramic=M.surface('#513327',.21,.074,'pearlCeramic')
const coil=M.surface('#be722e',.28,.72,'drawnCopper')
const phase=[M.redPaint,M.caution,M.bluePaint]

function bund(b:Model){
 b.box([0,.025,0],[3.416,.05,1.756],gun,.009)
 b.top([0,.051,0],3.38,1.72,tread)
 for(const side of pair){
  b.box([0,.089,side*.858],[3.414,.111,.048],satin,.005)
  b.box([side*1.682,.089,0],[.045,.111,1.717],satin,.005)
  b.box([0,.128,side*.363],[2.989,.137,.064],gun,.004)
  b.box([0,.072,side*.363],[3.081,.041,.179],satin,.006)
  b.box([0,.203,side*.363],[3.081,.034,.179],navy,.004)
  for(const sign of pair){
   boltBase(b,sign*1.428,.222,side*.363,.021)
   b.box([sign*1.02,.248,side*.363],[.481,.07,.18],M.rubber,.006)
   b.box([sign*1.02,.317,side*.363],[.412,.093,.17],satin,.007)
  }
  for(let j=0;j<5;j++)boltBase(b,-1.476+j*.733,.146,side*.858,.011)
 }
}

function terminals(b:Model,n:number){
 // A separate take-off housing abuts the loaded tray from below. All
 // jackets terminate before its dead front rather than crossing the bundles.
 form(b,[0,3.259,.044],[2.683,.116,.452],navy,.026,.007)
 form(b,[0,3.311,.044],[2.695,.023,.46],satin,.024,.004)
 for(const x of [-1.064,0,1.064])for(const sign of pair){
  b.box([x,3.34,.044+sign*.199],[.091,.042,.044],gun,.002)
  b.box([x,3.328,.044+sign*.199],[.143,.015,.057],satin,.002)
 }
 for(const side of pair){
  b.at([0,3.256,.044+side*.222],side>0?0:Math.PI,()=>{
   b.box(O,[2.626,.082,.019],enamel,.004)
   for(let i=-4;i<=4;i++)K.bolt(b,[i*.309,0,.011],.0065,satin)
  })
 }
 for(let phaseIndex=0;phaseIndex<3;phaseIndex++){
  const x=(phaseIndex-1)*.544,m=phase[phaseIndex]
  b.at([x,2.084,.046],0,()=>{
   b.cylinder([0,0,0],[0,.055,0],.147,gun,28)
   b.cylinder([0,.041,0],[0,.087,0],.106,satin,28)
   for(const s of pair)for(const t of pair)boltBase(b,.09*s,.055,.09*t,.011)
   b.cylinder([0,.087,0],[0,.585,0],.071,ceramic,24,false,.05)
   for(let j=0;j<6;j++){
    const y=.095+j*.076,r=.137-j*.004
    turned(b,[0,y,0],[0,y+.067,0],[[0,r*.44],[.062,r*.83],[.131,r*.981],[.219,r],[.322,r*.969],[.814,r*.509],[1,r*.416]],ceramic,28,false)
   }
   b.cylinder([0,.555,0],[0,.639,0],.053,brass,12)
   b.box([0,.644,0],[.116,.042,.133],coil,.005)
   b.cylinder([0,.662,0],[0,.729,0],.049,gun,8)
   b.cylinder([0,.701,0],[0,.817,0],.043,m,12)
   const dx=.074+.015*phaseIndex,dz=-.009+.036*(phaseIndex-1)
   b.cable(bezier([0,.789,0],[0,.931,0],[dx,.97,dz],[dx,1.096,dz],12),.029,M.conduit,12)
   b.cylinder([dx,1.056,dz],[dx,1.079,dz],.034,m,16,false)
   b.cylinder([dx,1.079,dz],[dx,1.116,dz],.045,gun,8)
   b.cylinder([dx,1.106,dz],[dx,1.121,dz],.055,satin,28)
  })
 }
 for(const side of pair){
  const x=side*1.055
  form(b,[x,2.169,.011],[.236,.201,.531],navy,.034,.009)
  form(b,[x,2.273,.011],[.257,.02,.543],satin,.026,.004)
  for(let k=0;k<5;k++){
   const z=-.166+k*.088
   b.cylinder([x,2.282,z],[x,2.344,z],.041,steelNut,6)
   const tx=x+side*(.089+.009*k),tz=.044+.083*(k-2)
   b.cable(bezier([x,2.332,z],[x,2.661,z],[tx,2.786,tz],[tx,3.18,tz],15),.026,k===0?M.braid:M.conduit,10)
   b.cylinder([x,2.343,z],[x,2.389,z],.029,phase[(k+n)%3],12,false)
   b.cylinder([tx,3.153,tz],[tx,3.192,tz],.035,steelNut,6)
   b.cylinder([tx,3.19,tz],[tx,3.204,tz],.039,satin,16)
  }
  for(const s of pair){
   b.box([x+s*.171,2.121,-.263],[.018,.208,.122],gun,.004)
   b.box([x+s*.171,2.173,-.268],[.021,.041,.074],satin,.004)
  }
 }
}
const steelNut=M.surface('#94928a',.4,.781,'iron')

function junction(b:Model,n:number){
 b.box(O,[.606,.86,.221],gun,.015)
 b.box([0,0,.109],[.586,.829,.031],enamel,.006)
 b.face([0,0,.126],.569,.81,M.photograph('gearDoor'))
 for(const y of [-.273,.263])hinge(b,[-.294,y,.126],.145)
 K.rivets(b,[0,0,.126],.532,.77)
 dial(b,[0,.197,.13],.082,'bar',n===1?-.23:.13)
 K.grille(b,[0,-.213,.141],.344,.206)
 I.handle(b,[.253,0,.127],.199,.008)
 for(let j=0;j<4;j++){
  const x=(j-1.5)*.093
  b.cylinder([x,-.421,0],[x,-.505,0],.037,satin,6)
  b.cable([[x,-.477,0],[x,-.726,0],[x+.059,-.834,-.109],[x,-.861,-.373]],.022,j===3?M.braid:M.conduit,8,.131)
 }
}
export function transformer(b:Model,x:number,n:number){
 const m=n===1?oxide:grey
 b.part('Plant / TX'+n,()=>b.at([x,0,4.027],0,()=>{
  b.solid([0,1.06,0],[3.448,2.12,1.788])
  bund(b)
  form(b,[0,1.179,0],[2.637,1.751,.788],m,.069,.017,{steps:9})
  form(b,[0,.355,0],[2.701,.111,.989],gun,.076,.012,{steps:10})
  form(b,[0,1.979,0],[2.756,.071,1.031],gun,.073,.008,{steps:9})
  form(b,[0,2.045,0],[2.805,.079,1.085],m,.083,.008,{steps:10})
  for(const s of pair){
   for(let j=0;j<12;j++)boltBase(b,-1.294+j*.235,2.085,s*.489,.015)
   for(const sign of pair){
    b.at([.669*sign,1.176,.456*s],s<0?Math.PI:0,()=>{
     radiator(b,m,'P'+n+'-'+sign,s>0&&(n===1||sign===1))
    })
   }
   b.at([1.38*s,1.254,0],s*Math.PI*.5,()=>{
    junction(b,n)
    b.box([0,.649,-.026],[.859,.259,.111],m,.012)
    for(let i=0;i<5;i++)b.box([0,.593+i*.031,.034],[.538,.011,.009],M.vent,.003)
    for(const t of pair){
     b.tube([[.264*t,.582,.027],[.39*t,.582,.096],[.39*t,-.833,.096],[.261*t,-.833,-.061]],.029,m,12,.08)
     for(const yy of [-.64,-.53,.038,.489])b.cylinder([.39*t,yy-.014,.096],[.39*t,yy+.014,.096],.038,satin,12)
    }
   })
   // Full height corner protection with removable shock collars.
   for(const sign of pair){
    const px=1.536*sign,pz=.654*s
    turned(b,[px,.051,pz],[px,.098,pz],[[0,.127],[.91,.127],[1,.124]],gun,32)
    b.cylinder([px,.098,pz],[px,1.168,pz],.059,M.ochre,32)
    turned(b,[px,1.167,pz],[px,1.184,pz],[[0,.061],[.57,.061],[.91,.058],[1,.053]],M.rubber,32)
    for(const y of [.457,.773,.964])b.cylinder([px,y,pz],[px,y+.09,pz],.0601,M.rubber,32,false)
    for(const k of pair)for(const a of pair)boltBase(b,px+.066*k,.099,pz+a*.066,.012)
   }
  }
  terminals(b,n)
  // Chassis earth strap from the transformer frame to the plinth's lug.
  for(const sign of pair){
   const t=sign*.981
   b.box([t,.334,.501],[.088,.075,.055],M.copper,.004)
   stud(b,[t,.34,.543],.019,brass)
   earthBond(b,sign)
   boltBase(b,t+sign*.27,.066,.737,.017)
  }
 }))
}
