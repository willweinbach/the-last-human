/** Emergency station. +X in this local frame is world +Z, the two existing Rig pivots. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,X,TAU,bezier,fillet} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {linkWindow} from './links.ts'
import {shutdownShelf} from './shelf.ts'
import {keypad} from './keypad.ts'
import {patch} from '../suspension/metal.ts'
import {form,turned} from './formed.ts'
import {winding,springStops} from './torsion.ts'
import {clampScrew,hexHead,bearingStud} from './clamp.ts'
import * as I from '../instrument.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,scarlet,oxide,signal,satin,gun,vulcan,warm,brass,navy,panelScrews,stud,boltBase,hinge,conduitSet,dinRail,mountingSheet,trunkInsert,telltale} from './hardware.ts'

const blueGrey=M.surface('#718085',.493,.376,'servicemetal')
const handlePivot:Vec=[0,1.317,-.004]
const shieldPivot:Vec=[0,1.719,.223]
const redGlass={...M.clear,color:'#db927b'}
const worn=M.surface('#ffe5c0',.287,.226,'tripPatina')

/** Ball detent, thumb pad and the curved spring steel keeper on the lip of the cover. */
function latch(b:Model){
 b.box([0,0,-.009],[.145,.056,.018],gun,.004)
 b.box([0,-.012,.003],[.113,.071,.008],satin,.003)
 for(const s of pair){
  b.box([s*.049,-.02,.018],[.01,.054,.028],satin,.003)
  domeScrew(b,[s*.062,.004,0],.005,s*1.4)
 }
 b.cylinder([-.062,-.004,.028],[.062,-.004,.028],.007,M.polished,16)
 b.at([0,-.004,.028],0,()=>{
  b.box([0,-.034,0],[.082,.076,.017],worn,.006)
  b.box([0,-.072,.006],[.091,.021,.029],oxide,.004)
  b.text([0,-.019,.0091],.064,.016,'LIFT',K.one,'wide')
  for(let j=0;j<4;j++)b.box([0,-.034-j*.006,.01],[.067,.0022,.004],signal,.00075)
 },-.28)
 for(const s of pair)b.tube([[.04*s,-.003,.028],[.04*s,-.051,.022],[.04*s,-.061,-.021],[.04*s,-.044,-.033]],.0037,M.ferrule,10,.009,true)
 b.cylinder([-.041,-.044,-.033],[.041,-.044,-.033],.004,M.ferrule,10)
}

/** Bored leaves ride the fixed 24 mm pin. Each rotating end has a real
 * annular shoulder and a running clearance to the stationary spring carrier. */
function sleeve(b:Model,x0:number,x1:number,outer:number,inner:number,m:M.Paint,lip=0){
 const circle=(u:number,x:number,r:number):Vec=>[x,Math.cos(u*TAU)*r,Math.sin(u*TAU)*r]
 const N=lip?96:36,rim=outer-lip
 if(lip){
  const t=lip/(x1-x0)
  turned(b,[x0,0,0],[x1,0,0],[[0,rim],[.29*t,outer-.29*lip],[t,outer],[1-t,outer],[1-.29*t,outer-.29*lip],[1,rim]],m,N,false)
 }else b.cylinder([x0,0,0],[x1,0,0],outer,m,N,false)
 patch(b,m,N,1,(u,v)=>circle(u,x0+(x1-x0)*v,inner),[inner*TAU*m.repeat,(x1-x0)*m.repeat],true)
 for(const k of [0,1])patch(b,m,N,1,(u,v)=>circle(u,k?x1:x0,inner+(rim-inner)*v),
  [TAU*rim*m.repeat,(rim-inner)*m.repeat],k===1)
}
function bearing(b:Model,sign:number){
 b.at(O,sign>0?0:Math.PI,()=>{
  sleeve(b,.222,.229,.0256,.01255,brass,.00039)
  sleeve(b,.229,.303,.025,.01255,satin,.00056)
 })
}
/** Fixed bearing supports, preloaded torsion springs and split clear guard.
 * The side skirts rotate outside the handle envelope. No latch or screw floats when open. */
function guard(b:Model){
 const [,y,z]=shieldPivot
 for(const s of pair){
  const dx=s*.33
  b.box([dx,y-.019,.062],[.027,.088,.32],scarlet,.009)
  b.box([dx,y-.015,-.072],[.093,.13,.036],oxide,.006)
  for(const sign of pair)stud(b,[dx+sign*.029,y-.015,-.053],.009)
  b.cylinder([s*.3095,y,z],[s*.353,y,z],.039,gun,72)
  b.cylinder([s*.345,y,z],[s*.36,y,z],.025,M.ferrule,6)
  b.cylinder([s*.358,y,z],[s*.367,y,z],.013,M.polished,48)
  b.at(shieldPivot,0,()=>{
   b.at(O,s>0?0:Math.PI,()=>{
    sleeve(b,.171,.22005,.018,.01255,brass,.00036)
    sleeve(b,.22005,.2214,.0257,.01255,brass,.00024)
   })
   springStops(b,s)
   winding(b,s)
  })
 }
 b.cylinder([-.354,y,z],[.354,y,z],.012,M.polished,64)
 b.box([0,1.007,.05],[.142,.043,.28],oxide,.004)
 b.box([0,1.032,.18],[.104,.02,.031],gun,.004)
 // The spring keeper bears on the rounded lip with 0.15 mm relief.
 b.box([0,1.04,.194],[.091,.028,.026],satin,.003)
 b.cylinder([-.044,1.049,.20485],[.044,1.049,.20485],.006,gun,24)
 for(const side of pair)domeScrew(b,[side*.057,1.008,.19],.005,.24*side)
 b.act(shieldPivot,{type:'station',id:'kill',part:'cover'},()=>{
  b.at(shieldPivot,0,()=>{
   b.box([0,-.045,0],[.604,.023,.037],scarlet,.004)
   b.box([0,-.626,0],[.617,.049,.034],scarlet,.006)
   b.box([0,-.33,0],[.582,.566,.009],M.clear,.002)
   for(const s of pair){
    b.box([s*.292,-.33,0],[.032,.612,.035],scarlet,.006)
    b.box([s*.274,-.33,.004],[.009,.555,.009],gun,.0018)
    b.box([s*.294,-.349,-.13],[.006,.552,.23],redGlass,.0013)
    b.box([s*.294,-.348,-.248],[.024,.552,.024],oxide,.004)
    for(const dy of [-.071,-.623]){
     b.box([s*.294,dy,-.129],[.025,.026,.25],scarlet,.004)
     b.box([s*.294,dy,-.25],[.023,.025,.019],vulcan,.003)
    }
    // Spring reacts against a floating collar. Its short output leg nests
    // in a turned tab on the leaf and follows the hinge during the lift.
    bearing(b,s)
    b.tube(fillet([[s*.2257,0,.022],[s*.2257,-.026,.022],[s*.2257,-.03,.026],[s*.2257,-.055,.026]],.0027,10),.00265,M.ferrule,24)
    b.box([s*.223,-.047,.021],[.024,.014,.008],satin,.0013)
    b.box([s*.221,-.047,.0275],[.012,.012,.005],gun,.001)
    domeScrew(b,[s*.214,-.047,.025],.003,.41*s)
    b.box([s*.261,-.032,.018],[.076,.067,.009],satin,.005)
    for(const off of pair)domeScrew(b,[s*.261+off*.021,-.049,.023],.006,off*.74)
    for(const dy of [-.099,-.328,-.587])domeScrew(b,[s*.292,dy,.0177],.005,dy*39)
    b.box([s*.286,-.374,.018],[.009,.214,.003],M.bright('#ff4930',.55,'alert'),.001)
   }
   b.at([0,-.626,.025],0,()=>latch(b))
  })
 })
}

function lever(b:Model){
 const [,y,z]=handlePivot
 // Radius on the blank and the rolled lip are independent of each other.
 function pad(p:Vec,[w,h,d]:Vec,m:M.Paint,r:number,lip:number){
  b.at(p,0,()=>form(b,O,[w,d,h],m,r,lip,{steps:r>.005?6:4}),Math.PI/2)
 }
 for(const s of pair){
  const x=.198*s
  pad([x,y,-.07],[.092,.242,.064],gun,.013,.005)
  pad([x,y,-.052],[.052,.132,.043],satin,.008,.0035)
  for(const dy of [-.092,.092])bearingStud(b,[x,y+dy,-.036],.013,satin)
  b.at(handlePivot,s>0?0:Math.PI,()=>{
   sleeve(b,.1518,.166,.043,.02465,brass,.00084)
   sleeve(b,.166,.231,.055,.02465,gun,.00094)
  })
  // Return the drawn bands to the shoulder of the journal at both edges.
  for(const t of [.166,.221])turned(b,[s*t,y,z],[s*(t+.006),y,z],
   [[0,.05405],[.046,.05569],[.119,.056],[.881,.056],[.954,.05569],[1,.05476]],M.ferrule,96,false)
 }
 // An external witness flag rotates through the same stroke as the yoke.
 b.act(handlePivot,{type:'station',id:'kill',part:'lever'},()=>b.at(handlePivot,0,()=>{
  b.cylinder([-.236,0,0],[.236,0,0],.024,M.polished,72)
  b.cylinder([-.112,0,0],[.112,0,0],.044,oxide,96)
  for(const s of pair){
   hexHead(b,[s*.236,0,0],.033,.014,M.ferrule,s*Math.PI/2)
   turned(b,[s*.25,0,0],[s*.253,0,0],[[0,.015],[.75,.015],[1,.01429]],M.rubber,48)
   turned(b,[s*.108,0,0],[s*.151,0,0],
    [[0,.0602],[.012,.06147],[.042,.062],[.958,.062],[.988,.06147],[1,.0602]],scarlet,104)
   b.at([s*.129,0,0],0,()=>{
    form(b,[0,.119,0],[.037,.215,.043],scarlet,.008,.003,{steps:6})
    pad([0,.127,.021],[.019,.131,.008],oxide,.0027,.0011)
    pad([0,.119,-.022],[.023,.147,.007],worn,.003,.0013)
    for(const dy of [.06,.184])clampScrew(b,[0,dy,.025],.006,dy*11)
    b.lathe([-.023,.224,0],[.023,.224,0],
     [[0,.03685],[.007,.03767],[.025,.038],[.975,.038],[.993,.03767],[1,.03685]],scarlet,88)
    hexHead(b,[s*.021,.224,0],.023,.01,satin,s*Math.PI/2)
   },.624)
  }
  b.at([0,.18178,.13087],0,()=>{
   b.cylinder([-.132,0,0],[.132,0,0],.019,M.polished,60)
   b.lathe([-.113,0,0],[.113,0,0],[[0,.033],[.018,.037],[.069,.037],[.101,.031],[.26,.03],[.74,.03],[.904,.031],[.936,.037],[.982,.037],[1,.033]],signal,88)
   for(const s of pair){
    for(let i=0;i<7;i++){
     const k=.046+i*.0063
     b.lathe([s*k,0,0],[s*(k+.0035),0,0],[[0,.0297],[.13,.0314],[.29,.0319],[.71,.0319],[.87,.0314],[1,.0297]],worn,80,false)
    }
    b.lathe([s*.101,0,0],[s*.106,0,0],[[0,.03696],[.28,.0378],[.82,.0378],[1,.03696]],oxide,88,false)
   }
   pad([0,0,.029],[.081,.031,.006],oxide,.002,.00077)
   b.text([0,0,.0324],.064,.019,'PULL',K.one,'display')
  })
  // Rotary trip cam visible as the handle comes down.
  pad([0,.03,.029],[.168,.042,.027],scarlet,.005,.002)
  b.face([0,.023,.043],.128,.014,M.ivory)
  b.box([0,.046,-.012],[.154,.008,.038],M.caution,.003)
  b.box([0,.051,-.011],[.137,.002,.021],M.rubber,.0005)
 }))
}
function relay(b:Model,x:number){
 const side=x<0?-1:1
 b.at([x,1.357,-.097],0,()=>{
  b.box(O,[.454,.861,.026],gun,.006)
  b.box([0,0,.014],[.434,.838,.024],blueGrey,.006)
  panelScrews(b,[0,0,.026],.405,.813,.006)
  if(side>0){
   b.box([0,.15,.033],[.369,.412,.018],gun,.008)
   mountingSheet(b,[-.036,.15,.043],.274,.372)
   for(const s of pair){
    b.box([-.036+s*.133,.15,.052],[.022,.382,.021],navy,.002)
    b.box([-.036+s*.133,.15,.064],[.018,.381,.004],satin,.001)
    trunkInsert(b,[-.036+s*.133,.15,.0664],.017,.379)
   }
   for(let j=0;j<3;j++){
    const y=.276-j*.124
    dinRail(b,[-.035,y,.043],.266)
    b.box([-.035,y,.064],[.218,.079,.027],M.rubber,.005)
    for(const s of pair){
     const x=-.035+s*.088
     b.box([x,y,.066],[.028,.093,.024],warm,.003)
     b.box([x,y+.039,.079],[.018,.009,.004],gun,.001)
     for(const d of pair){
      const knee:Vec=[x+s*.019,y+.055*d,.064]
      const first=bezier([x,y+.047*d,.0702],[x,y+.059*d,.075],[x+s*.013,y+.057*d,.075],knee,7)
      const last=bezier(knee,[x+s*.025,y+.053*d,.053],[x+s*.029,y+.053*d,.053],[x+s*.038,y+.053*d,.053],6)
      b.cable([...first,...last.slice(1)],.0036,s<0?M.conduit:oxide,8)
      b.cylinder([x,y+d*.039,.067],[x,y+d*.049,.071],.005,satin,8)
     }
    }
    b.box([-.043,y,.08],[.11,.039,.014],gun,.003)
    for(const t of pair){
     b.box([-.044+t*.077,y,.077],[.034,.064,.019],M.copper,.003)
     b.face([-.044+t*.077,y,.0868],.029,.058,M.portion(M.photograph('copperLug'),.347,.023,.29,.934))
     stud(b,[-.044+t*.077,y,.087],.009)
    }
    const pivot:Vec=[-.043,y,.091]
    b.at(pivot,0,()=>{
     for(const s of pair){
      b.at(O,s===1?0:Math.PI,()=>sleeve(b,.041,.054,.0061,.0036,brass))
      b.cylinder([s*.054,0,0],[s*.057,0,0],.0039,gun,10)
     }
    })
    b.act(pivot,{type:'station',id:'kill',part:'lever'},()=>b.at(pivot,0,()=>{
     // The folded tabs stand off from the six terminal screws. Each
     // witness moves around its own pin when the main handle is thrown.
     b.cylinder([-.052,0,0],[.052,0,0],.0032,M.polished,16)
     for(const s of pair)b.box([s*.028,.008,.006],[.01,.018,.015],satin,.002)
     b.box([0,.026,.016],[.171,.038,.012],M.labelWhite,.003)
     b.box([0,.034,.026],[.118,.013,.012],oxide,.003)
     b.text([0,.0185,.0231],.069,.009,['ADA','ATLAS','EVE'][j],'#141617','wide')
     for(const s of pair)domeScrew(b,[s*.073,.022,.022],.00246,.211*s+j)
    }))
    telltale(b,[.138,y,.043],.022,M.bright(['#ffae5e','#95eff9','#d1adff'][j],1.49,'server'))
   }
   shutdownShelf(b)
  }
 })
}
function enclosure(b:Model){
 // Only the central rail projects beyond the side relay panels.
 b.solid([0,1.199,-.461],[2.028,2.398,.982])
 b.box([0,1.204,-.545],[2.002,2.147,.785],navy,.021)
 b.box([0,.086,-.508],[2.028,.172,.815],gun,.012)
 b.box([0,2.296,-.495],[2.036,.058,.88],scarlet,.009)
 b.box([0,1.201,-.142],[1.977,2.12,.084],blueGrey,.01)
 b.box([0,1.203,-.094],[.856,2.101,.037],scarlet,.008)
 // Folded rear panel. The stack leaves 1.25 mm behind the shaft cams.
 b.box([0,1.371,-.0745],[.776,.873,.002],gun,.0008)
 b.box([0,1.371,-.072],[.749,.843,.003],warm,.0013)
 b.box([0,1.313,-.06925],[.544,.552,.0025],gun,.001)
 b.box([0,1.31,-.06765],[.301,.461,.0008],M.vent,.0003)
 for(const s of pair){
  b.box([s*.243,1.553,-.0455],[.022,.141,.046],M.abs,.004)
  b.box([s*.243,1.553,-.02],[.011,.124,.009],M.bright('#fff2cd',1.7,'work'),.003)
  b.light([s*.264,1.542,.063],[-s,-.31,.18],'#fff0d1',.56,[.036,.132],.56,'work')
 }
 for(let j=0;j<6;j++)b.box([0,1.419+j*.019,-.065],[.224,.006,.006],M.darkSteel,.001)

 // Enamel signs in the switch negative, on the fixed backplate.
 b.box([0,1.788,-.0685],[.393,.0367,.004],navy,.0017)
 b.text([.014,1.791,-.0654],.243,.0168,'EMERGENCY SHUTDOWN','#eef1e8','wide',.22,'read')
 for(const s of pair)domeScrew(b,[.183*s,1.788,-.0665],.0041,.31*s)
 b.box([0,1.626,-.036],[.192,.049,.069],satin,.003)
 b.box([0,1.626,.001],[.1996,.0556,.006],M.rubber,.002)
 b.box([0,1.626,.0089],[.198,.054,.010],navy,.0039)
 b.text([0,1.626,.015],.133,.021,'PLANT','#edf2e7','wide',.22,'read')
 for(const s of pair)domeScrew(b,[s*.084,1.626,.0139],.0054,1.22*s)

 keypad(b)
 for(const s of pair){
  relay(b,s*.692)
  const x=s*.959
  b.box([x,1.197,-.097],[.042,2.104,.057],scarlet,.007)
  for(const y of [.247,.865,1.882,2.167])stud(b,[x,y,-.067],.013)
  b.box([s*.687,.544,-.086],[.442,.683,.038],M.service,.009)
  b.face([s*.687,.543,-.066],.424,.66,M.photograph('gearDoor'))
  K.grille(b,[s*.687,.358,-.049],.321,.196)
  if(s<0)I.meter(b,[-.687,.698,-.036],.356,'kill')
  else K.grille(b,[s*.687,.698,-.049],.321,.196)
  b.cylinder([s*.54,.534,-.066],[s*.54,.534,-.047],.019,satin,12)
  b.face([s*.54,.534,-.046],.006,.022,M.rubber)
  for(const y of [.309,.721])hinge(b,[s*.904,y,-.061],.111,.009)
  b.box([s*.79,1.921,-.081],[.267,.161,.035],gun,.006)
  K.grille(b,[s*.79,1.921,-.054],.214,.09)
  for(const y of [1.025,1.752])domeScrew(b,[.356*s,y,-.0704],.008,s*y)
  b.box([s*.831,2.144,-.078],[.166,.092,.042],gun,.005)
  b.face([s*.831,2.143,-.056],.115,.064,M.bright('#ff4032',3.6,'hazard'))
  b.box([s*.699,2.32,-.418],[.194,.069,.184],M.darkSteel,.006)
  K.beacon(b,[.699*s,2.35,-.418],'plant-trip-'+s,'hazard','#ff371b',1.38)
  b.light([.702*s,2.483,-.125],[0,0,1],'#ff341d',5,[.142,.125],2.75,'hazard')
  // Floor level arc rail doubles as the player's stand-off at maximum cover extension.
  const a=s*.665
  b.tube([[a,.037,.132],[a,.363,.132],[a,.363,.747],[a,.037,.747]],.036,scarlet,16,.083)
  for(const z of [.132,.747]){
   b.cylinder([a,0,z],[a,.027,z],.092,gun,24)
   b.cylinder([a,.027,z],[a,.056,z],.053,satin,20)
   for(const sign of pair)boltBase(b,a+.069*sign,.027,z,.011)
  }
 }
 b.box([0,.14,.75],[1.334,.074,.05],gun,.009)
 b.solid([0,.202,.427],[1.425,.404,.908],'rail')
 linkWindow(b)
 // A sealed extraction cassette and task light occupy the formed top of the frame.
 b.box([0,2.094,-.066],[1.219,.369,.092],gun,.013)
 b.face([0,2.092,-.018],1.169,.316,M.meshWire)
 for(let j=0;j<8;j++)b.at([0,1.958+j*.039,-.001],0,()=>{
  b.box(O,[1.143,.014,.042],blueGrey,.002)
 },-.48)
 for(const s of pair){
  for(const j of pair)stud(b,[s*.588,2.094+.152*j,-.016],.012)
  b.box([s*.217,2.097,.015],[.025,.326,.017],gun,.003)
 }
 b.box([0,1.897,-.024],[.813,.076,.147],gun,.008)
 b.box([0,1.858,.014],[.726,.017,.061],M.bright('#ffe8c9',2.32,'work'),.003)
 b.light([0,1.839,.022],[0,-1,-.18],'#ffefdd',1.5,[.704,.064],1.33,'work',X)
 // Flexible control feeds end in glands under the high-level window.
 for(const s of pair){
  // The elbow and wall clamp sit outside the panel enclosure.
  b.solid([s*1.191,1.184,-.639],[.356,1.86,.608])
  b.solid([s*1.752,1.005,-.878],[.256,1.998,.071])
  for(let i=0;i<3;i++){
   const x=s*(.94+i*.087),y=2.258-i*.083
   b.tube([[s*.98,.286+i*.089,-.374],[x+.18*s,.286+i*.089,-.374],[x+.18*s,.286+i*.089,-.832],[x+.18*s,y,-.832],[s*1.79,y,-.832]],.025,i===1?M.conduit:M.zinc,10,.109)
   b.cylinder([s*.997,.286+i*.089,-.374],[s*1.063,.286+i*.089,-.374],.039,satin,8)
  }
  for(const y of [.725,1.78]){
   b.box([s*1.207,y,-.897],[.321,.063,.091],gun,.004)
   b.box([s*1.207,y,-.805],[.312,.037,.014],satin,.002)
   for(const side of pair)stud(b,[s*(1.207+side*.131),y,-.798],.007)
  }
  b.box([s*1.752,2.174,-.831],[.278,.358,.261],gun,.012)
  b.box([s*1.752,2.174,-.699],[.256,.331,.024],M.service,.005)
  K.rivets(b,[s*1.752,2.174,-.685],.228,.301)
  conduitSet(b,s*1.752,.006,-.882,.198,1.997,3)
 }
}
export function shutdown(b:Model){
 I.station(b,'kill',()=>{
  enclosure(b)
  lever(b)
  guard(b)
 })
}
