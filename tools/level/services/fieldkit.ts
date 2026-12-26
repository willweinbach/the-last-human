/** The height-access kit stored between the bench and the Intake door. */
import type {Model} from '../geometry.ts'
import {O,Z,TAU} from '../frame.ts'
import * as M from '../material.ts'
import {domeScrew} from '../wayplates.ts'
import {fold} from '../suspension/metal.ts'
import {pair,satin,gun,stud,ring} from './hardware.ts'
import {form} from './formed.ts'

const zinc=M.surface('#bcc1c2',.418,.663,'zinc')
const worn=M.surface('#969b9d',.382,.654,'swirls')
const resin=M.surface('#bc5829',.478,.057,'toughCase')
const core=M.surface('#cf713a',.491,.099,'toughCase')
const black=M.surface('#1e2122',.545,.031,'abs')
const shoe=M.surface('#242628',.699,.011,'rubberBoot')
const pivot=M.surface('#6a7174',.437,.779,'iron')
const width=(y:number)=>.2965-y*.063

/** Paired channels surround the tread edges. The steel folding links
 * turn about separate pivots between the two rails. */
function stiles(b:Model,sign:number){
 for(const t of pair){
  const z=.196+.047*t
  b.at([sign*width(.921),.921,z],0,()=>{
   b.box([sign*.011,0,0],[.007,1.764,.079],resin,.0024)
   for(const k of pair){
    b.box([0,0,.036*k],[.028,1.764,.007],core,.0025)
    b.box([-.011*sign,0,.032*k],[.005,1.759,.007],resin,.0018)
   }
   for(const y of [-.809,.731]){
    b.box([sign*.016,y,0],[.004,.117,.078],zinc,.0016)
    b.box([sign*.005,y,.0385*t],[.029,.118,.004],worn,.0014)
   }
  },0,sign*Math.atan(.063))
  const x=sign*width(.042)
  form(b,[x,.012,z],[.047,.024,.091],shoe,.009,.003)
  form(b,[x,.043,z],[.041,.059,.084],black,.006,.003)
  b.box([x,.076,z+.041*t],[.039,.087,.007],worn,.002)
  for(const dy of [.064,.099])b.at([x,dy,z+t*.046],t>0?0:Math.PI,()=>stud(b,O,.0055,satin))
 }
 const gap=width(1.191)+.022
 b.at([sign*gap,1.149,.196],sign*Math.PI*.5,()=>{
  for(const s of pair){
   const theta=s*.092
   b.at([.023*s,0,.003*s],0,()=>b.box(O,[.024,.499,.006],satin,.002),0,theta)
   b.cylinder([s*.046,-.225,-.037],[s*.046,-.225,.014],.007,pivot,12)
   b.cylinder([s*.046,-.225,.014],[s*.046,-.225,.018],.011,satin,8)
  }
  b.cylinder([0,.235,-.009],[0,.235,.012],.014,pivot,18)
  domeScrew(b,[0,.235,.012],.008,sign*.473)
 })
 // The cap bolt and four fixed rivets are on the outside of each top cheek.
 b.at([sign*.205,1.752,.196],sign*Math.PI*.5,()=>{
  b.box(O,[.218,.111,.008],zinc,.003)
  for(const s of pair){
   stud(b,[s*.046,.011,.006],.011)
   for(let i=0;i<2;i++)domeScrew(b,[s*(.029+.037*i),-.029,.0046],.005,s*.35)
  }
 })
}

function tread(b:Model,y:number,z:number,index:number){
 const x=width(y)
 // Folded non-slip extrusion with seven raised ridges. Its open underside
 // can be seen when a player looks up between the two stored flights.
 const section:[number,number][]=[[.03,-.031],[.039,-.031],[.039,-.003],[.036,0]]
 for(let j=0;j<7;j++){
  const h=.033-j*.0105
  section.push([h,0],[h-.001,.0019],[h-.0036,.0019],[h-.0046,0])
 }
 section.push([-.036,0],[-.039,-.003],[-.039,-.031],[-.03,-.031])
 b.at([0,y,z],Math.PI*.5,()=>fold(b,section,-x,x,worn))
 b.box([0,y-.004,z],[x*2,.004,.075],zinc)
 for(const s of pair){
  const t=z>.196?1:-1
  b.at([x*s,y-.017,z+.041*t],t===1?0:Math.PI,()=>{
   for(const u of pair)domeScrew(b,[0,.0071*u,0],.0045,.34*index+u*.25)
  })
  b.at([(x-.049)*s,y-.068,z+.029*t],0,()=>b.box(O,[.149,.018,.005],zinc,.0014),0,-s*.76)
  b.cylinder([x*s,y-.111,z-.043],[x*s,y-.111,z+.043],.0051,pivot,10)
 }
}

function ladder(b:Model){
 b.solid([0,.915,.18],[.677,1.83,.347])
 for(const side of pair){
  stiles(b,side)
  for(let i=0;i<5;i++)tread(b,.298+i*.3048,.196+side*.047,i)
 }
 form(b,[0,1.808,.196],[.434,.042,.235],satin,.025,.006)
 form(b,[0,1.827,.196],[.412,.007,.218],zinc,.021,.002)
 for(let i=0;i<11;i++)b.box([0,1.831,.107+.0178*i],[.373,.002,.005],worn,.0006)
 // Two retainers are bolted to the wall and hook over the top platform.
 for(const s of pair){
  const x=.131*s
  b.box([x,1.85,.009],[.076,.218,.019],gun,.004)
  for(const y of [1.777,1.923])stud(b,[x,y,.019],.009)
  b.tube([[x,1.852,.017],[x,1.852,.329],[x,1.789,.329]],.009,zinc,12,.024,true)
  b.cylinder([x,1.785,.329],[x,1.816,.329],.013,shoe,16)
  b.cylinder([x,1.852,.061],[x,1.852,.286],.0198,shoe,16,false)
 }
}

const polymer=M.surface('#31363a',.569,.089,'abs')
const guard=M.surface('#3c4143',.504,.085,'toughCase')
const mould=M.surface('#252a2d',.417,.092,'toughCase')

function clasps(b:Model){
 for(const x of [-.312,-.174,.174,.312])b.at([x,.381,.279],0,()=>{
  b.box(O,[.069,.127,.015],mould,.005)
  for(const side of pair){
   b.box([side*.027,-.011,.014],[.011,.088,.026],polymer,.004)
   b.cylinder([side*.022,-.041,.018],[side*.034,-.041,.018],.0052,satin,10)
  }
  b.at([0,-.009,.019],0,()=>form(b,O,[.048,.022,.093],guard,.009,.005),Math.PI*.5)
  b.box([0,-.042,.031],[.036,.009,.007],black,.0018)
  b.cylinder([-.023,.025,.028],[.023,.025,.028],.0056,pivot,12)
  b.box([0,.042,.013],[.042,.026,.02],black,.004)
  for(const sign of pair)b.cylinder([sign*.021,.041,.014],[sign*.028,.041,.014],.005,worn,8)
 })
 b.cylinder([0,.364,.28],[0,.364,.294],.027,shoe,24)
 b.cylinder([0,.364,.292],[0,.364,.301],.021,pivot,24)
 ring(b,[0,.364,.302],.017,.0022,satin,24)
 for(let k=0;k<6;k++){
  const a=TAU*k/6
  b.disc([.009*Math.cos(a),.364+.009*Math.sin(a),.3018],Z,.0022,M.rubber,10)
 }
}

function sideHandle(b:Model){
 b.at([0,.264,0],0,()=>form(b,O,[.248,.021,.154],black,.017,.005),Math.PI*.5)
 for(const s of pair){
  b.box([s*.103,.305,.012],[.054,.043,.034],guard,.006)
  b.cylinder([.069*s,.305,.026],[s*.129,.305,.026],.0102,satin,16)
  for(const k of pair)domeScrew(b,[.103*s+.016*k,.291,.029],.004,k*.78)
 }
 b.tube([[-.078,.306,.026],[-.078,.223,.03],[.078,.223,.03],[.078,.306,.026]],.012,polymer,12,.021)
 b.lathe([-.063,.223,.03],[.063,.223,.03],[[0,.014],[.04,.018],[.19,.016],[.81,.016],[.96,.018],[1,.014]],shoe,16)
}


function instrumentCase(b:Model){
 b.solid([0,.248,.009],[.846,.496,.643])
 // Two shell halves, external stiffening ribs and a continuous seal.
 form(b,[0,.224,0],[.762,.322,.537],polymer,.056,.022,{steps:8})
 form(b,[0,.366,0],[.795,.035,.569],guard,.057,.006)
 form(b,[0,.387,0],[.791,.009,.567],shoe,.054,.002)
 form(b,[0,.403,0],[.799,.027,.574],guard,.06,.006)
 form(b,[0,.447,0],[.776,.086,.552],polymer,.063,.017,{steps:8,
  top:M.photograph('caseScratch','#e2e6ee',.516,.105)})
 for(const s of pair){
  // Stacking rails fit the runners at the bottom of the next case.
  form(b,[0,.49,s*.197],[.69,.01,.038],mould,.017,.004)
  form(b,[0,.061,s*.18],[.672,.026,.092],black,.031,.007)
  for(const t of pair){
   const x=.348*t,z=.221*s
   form(b,[x,.112,z],[.099,.149,.12],guard,.03,.013)
   b.lathe([x-.026,.043,z],[x+.026,.043,z],[[0,.039],[.13,.043],[.87,.043],[1,.039]],shoe,24)
   b.cylinder([x+t*.026,.043,z],[x+t*.032,.043,z],.026,pivot,20)
   b.cylinder([x+t*.032,.043,z],[x+t*.034,.043,z],.009,satin,12)
   b.box([t*.372,.244,s*.191],[.051,.234,.045],polymer,.013)
   form(b,[t*.371,.422,s*.196],[.046,.132,.056],polymer,.011,.009)
   if(s<0)b.cylinder([x-.036,.394,-.286],[x+.036,.394,-.286],.0148,mould,16)
  }
  for(const u of [-.291,-.155,.155,.291]){
   form(b,[u,.224,s*.268],[.039,.289,.032],guard,.009,.007,{steps:4})
   form(b,[u,.437,s*.27],[.039,.086,.027],polymer,.009,.006,{steps:4})
  }
  // Folding handles are recessed into both end faces.
  b.at([s*.382,0,0],s*Math.PI*.5,()=>sideHandle(b))
  b.box([s*.194,.375,-.276],[.124,.106,.024],guard,.006)
  b.cylinder([s*.133,.391,-.291],[s*.253,.391,-.291],.015,black,16)
  b.cylinder([s*.13,.391,-.291],[s*.256,.391,-.291],.0055,satin,10)
 }
 clasps(b)
}
export function fieldKit(b:Model){
 b.part('Plant / service kit',()=>{
  b.at([4.466,0,13.1],Math.PI,()=>ladder(b))
  b.at([5.753,0,12.586],Math.PI-.192,()=>instrumentCase(b))
 })
}

