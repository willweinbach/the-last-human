/** Sign and certify station. The intake printer feeds a signed stub onto the staff tray. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,Y,Z,bezier,Frame} from '../frame.ts'
import * as M from '../material.ts'
import * as I from '../instrument.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,satin,gun,vulcan,paper,panelScrews,outletLead} from './hardware.ts'
import {form} from './formed.ts'
import {casing} from './mouldings.ts'
import {mug,logbook,pass} from './personal.ts'

import {joinery,ink,pewter,black} from './joinery.ts'
export {stone,pewter,bronze,ink,walnut,birch,black} from './joinery.ts'
const keys=M.surface('#2c3337',.388,.073,'keycap')
const plastic=M.surface('#e2dfda',.424,.065,'printerResin')
const frame=M.surface('#323939',.428,.377,'fingerprint')
const blackscreen=M.photograph('digitizer','#c3cad2',.395,.039)
const acid=M.bright('#82efbd',1.81,'work')
const deskHeight=.956

function bezel(b:Model,p:Vec,w:number,h:number,d:number,m:M.Paint,r:number,l:number,top?:M.Paint){
 b.at(p,0,()=>form(b,O,[w,d,h],m,r,l,{steps:w>.4?9:w<.051?3:5,facets:w<.051?2:3,omitBottom:w<.051,top}),Math.PI/2)
}

function console(b:Model){
 const y=.245,angle=-.36
 form(b,[0,.006,-.031],[.419,.012,.209],M.rubber,.047,.003,{steps:8})
 form(b,[0,.018,-.031],[.427,.021,.211],black,.049,.007,{steps:8})
 form(b,[0,.026,-.03],[.386,.015,.171],pewter,.035,.006,{steps:8})
 form(b,[0,.137,-.074],[.224,.228,.067],ink,.027,.009,{steps:8})
 bezel(b,[0,.139,-.106],.168,.201,.013,gun,.022,.004)
 b.lathe([-.146,.214,-.047],[.146,.214,-.047],[[0,.043],[.017,.049],[.034,.051],[.966,.051],[.983,.049],[1,.043]],gun,40)
 for(const s of pair){
  b.cylinder([s*.131,.214,-.047],[s*.157,.214,-.047],.034,satin,20)
  b.cylinder([s*.157,.214,-.047],[s*.163,.214,-.047],.015,M.lacquer,8)
 }
 b.at([0,y,.061],0,()=>{
  bezel(b,[0,0,-.045],.613,.379,.062,black,.034,.022)
  bezel(b,[0,0,-.029],.622,.389,.022,pewter,.037,.008)
  bezel(b,[0,0,-.015],.615,.384,.019,frame,.034,.005)
  bezel(b,[0,0,-.009],.598,.365,.01,M.lacquer,.026,.004)
  I.meter(b,[0,0,.001],.527,'signature',1.165,false)
  b.cylinder([0,.174,-.007],[0,.174,.002],.008,M.ferrule,18)
  b.sphere([0,.174,.002],[.006,.006,.003],M.optic,14,6)
  b.disc([.013,.174,.0008],Z,.0016,acid,8)
  for(const k of pair){
   for(let i=0;i<19;i++)b.face([k*.285,.071-.008*i,-.0023],.0093,.0036,M.obsidian)
   for(const t of pair)domeScrew(b,[.293*k,t*.173,-.0032],.0037,k*.74+t*.82)
  }
  b.box([-.226,-.174,-.002],[.061,.006,.005],M.rubber,.0017)
  b.face([-.226,-.174,.0007],.044,.0016,acid)
  b.at([0,0,-.076],Math.PI,()=>{
   bezel(b,O,.49,.302,.021,gun,.035,.009,M.surface('#3c3d3e',.474,.34,'abs'))
   // The service controls are on the rear edge, below the vents.
   for(let i=0;i<5;i++)bezel(b,[.066+i*.014,-.12,.012],.011,.006,.003,keys,.0029,.001)
   b.disc([.047,-.12,.0108],Z,.0024,acid,14)
   for(const sign of pair){
    b.box([sign*.183,0,.014],[.079,.237,.012],black,.004)
    for(let k=0;k<17;k++)b.box([sign*.183,-.096+k*.012,.021],[.063,.004,.006],M.vent,.0017)
   }
   panelScrews(b,[0,0,.012],.46,.268,.005)
   for(const k of [-1,0,1]){
    const x=k*.044
    outletLead(b,[x,-.049,.01],.01)
   }
  })
 },angle)
 // Each lead leaves the tilted socket axially and settles into its own
 // through-hole without changing from rear-panel to desk coordinates mid-run.
 const rear=new Frame().next([0,y,.061],0,angle).next([0,0,-.076],Math.PI)
 for(const k of [-1,0,1]){
  const x=k*.044
  const run=bezier(rear.world([x,-.049,.09]),rear.world([x,-.049,.147]),
   [-x,.088+.019*k,-.29],[-x,.031,-.29],16)
  b.cable([...run,[-x,-.153,-.29]],.006,k?M.rubber:M.braid,9)
 }
}

function signaturePad(b:Model){
 b.at([.487,0,.103],-.076,()=>{
  form(b,[0,.009,0],[.273,.018,.198],M.rubber,.021,.004)
  form(b,[0,.018,0],[.282,.025,.206],black,.023,.007)
  b.at([0,.037,0],0,()=>{
   form(b,O,[.281,.033,.208],frame,.022,.012,{steps:8})
   form(b,[0,.015,0],[.269,.008,.197],gun,.017,.003)
   form(b,[0,.0194,-.003],[.239,.0016,.145],M.lacquer,.009,.00063,{top:blackscreen,steps:6})
   b.top([0,.0205,.042],.182,.00094,M.bright('#9ac1ae',.351,'work'))
   for(let j=0;j<4;j++){
    const x=-.099+j*.031
    form(b,[x,.021,-.087],[.026,.006,.011],keys,.005,.002,{top:M.portion(M.photograph('fingerCap'),.064,.322,.872,.346)})
   }
   b.top([.092,.0194,-.087],.027,.004,acid)
   for(const s of pair)b.box([s*.046,.024,.087],[.009,.014,.017],M.rubber,.003)
   b.cylinder([-.08,.032,.087],[.078,.032,.087],.0066,M.lacquer,14)
   b.cylinder([-.09,.032,.087],[-.08,.032,.087],.0016,M.ferrule,12,true,.0064)
   for(let i=0;i<8;i++)b.cylinder([-.063+i*.003,.032,.087],[-.062+i*.003,.032,.087],.0071,vulcan,12,false)
   b.cable(bezier([.077,.032,.087],[.176,.036,.112],[.162,.001,.006],[.139,.007,.006],19),.0018,M.rubber,6)
  },.114)
 })
 b.cable([[.446,.028,-.001],[.446,.009,-.068],[.352,.004,-.191],[.277,.005,-.233],[.201,.004,-.281],[.116,.012,-.278],[.058,.031,-.268],[.058,.008,-.268],[.058,-.152,-.268]],.0038,M.rubber,8,.034)
}
function printer(b:Model){
 b.at([-.487,0,-.062],Math.PI,()=>{
  // The stock and slip travel in a real slot. The upper and lower press
  // mouldings end on opposite sides of the paper and both clear the platen.
  form(b,[0,.006,.039],[.211,.012,.359],M.rubber,.026,.003)
  form(b,[0,.025,.039],[.216,.039,.367],ink,.031,.01,{steps:8})
  form(b,[0,.032,.17],[.177,.026,.153],gun,.019,.006)
  form(b,[0,.049,-.018],[.209,.026,.204],plastic,.022,.005)
  form(b,[0,.069,-.103],[.184,.023,.032],plastic,.009,.003)
  form(b,[0,.095,-.018],[.209,.041,.204],plastic,.022,.006)
  form(b,[0,.116,-.021],[.204,.006,.193],M.rubber,.023,.002)
  // The rear drops steeply to the hinge. The shallower front ledge
  // lands beneath the three feed keys, forward of the display.
  casing(b,[
   [.1188,.204,-.122,.07,.022],[.1194,.21,-.124,.073,.024],
   [.121,.214,-.126,.074,.026],[.124,.215,-.127,.0745,.027],
   [.131,.214,-.126,.074,.029],[.14,.209,-.123,.073,.03],
   [.147,.202,-.119,.071,.029],[.151,.194,-.114,.069,.027],
   [.1533,.186,-.108,.067,.024],[.154,.179,-.104,.065,.021]
  ],plastic)
  // Molded rear service flap with actual clip tabs and finger recess.
  b.at([0,.085,-.12],Math.PI,()=>{
   bezel(b,O,.156,.054,.006,black,.011,.0017)
   bezel(b,[0,0,.0032],.153,.051,.005,plastic,.01,.0015)
   bezel(b,[0,.011,.0059],.046,.011,.0016,ink,.005,.0006)
   for(const s of pair){
    bezel(b,[s*.057,-.011,.006],.012,.006,.003,pewter,.002,.0007)
    domeScrew(b,[s*.067,.016,.0058],.0027,s*1.7)
   }
  })
  form(b,[0,.153,-.027],[.169,.009,.151],black,.017,.004)
  form(b,[0,.157,-.013],[.151,.003,.118],M.monitor,.011,.0012)
  for(let i=0;i<3;i++)form(b,[-.03+.03*i,.155,.06],[.025,.008,.011],keys,.0054,.002)
  for(const s of pair){
   form(b,[.083*s,.068,-.018],[.041,.024,.204],plastic,.018,.005)
   bezel(b,[.076*s,.068,.084],.026,.041,.016,black,.009,.003)
   b.cylinder([.065*s,.118,-.125],[.087*s,.118,-.125],.0094,ink,24)
   b.cylinder([.087*s,.118,-.125],[.093*s,.118,-.125],.0079,pewter,24)
   b.cylinder([.056*s,.118,-.125],[.065*s,.118,-.125],.0094,plastic,24)
   b.at([.104*s,.092,-.043],Math.PI*.5*s,()=>{
    for(let j=0;j<8;j++)bezel(b,[-.032+j*.009,0,.0006],.005,.018,.002,M.rubber,.0023,.00076)
    for(const t of pair)domeScrew(b,[.067*t,0,.0007],.003,t*.614)
   })
  }
  bezel(b,[0,.085,.084],.163,.021,.012,black,.009,.003)
  bezel(b,[0,.053,.084],.163,.018,.012,black,.007,.003)
  b.cylinder([-.068,.062,.095],[.068,.062,.095],.0056,M.ferrule,24)
  b.cylinder([-.068,.075,.095],[.068,.075,.095],.0064,black,24)
  for(let i=0;i<7;i++){
   const x=-.057+i*.019
   form(b,[x,.055,.166],[.005,.0245,.142],satin,.0024,.0016,{steps:3,facets:2})
  }
  for(const s of pair)form(b,[s*.083,.054,.159],[.008,.039,.149],black,.0038,.002)
  // Rig advances the upper edge by 155 mm along world +Z.
  b.act([0,.068,0],{type:'station',id:'signature',part:'paper'},()=>{
   b.box([0,.0679,.008],[.102,.00054,.154],paper,.0002)
   b.top([0,.0684,.008],.101,.153,M.photograph('hearingStub','#fff6e8',.66,.012))
  })
  b.box([-.079,.088,.093],[.022,.006,.006],acid,.001)
  b.box([.106,.03,-.051],[.012,.027,.034],M.rubber,.003)
  b.box([.12,.03,-.051],[.024,.016,.022],black,.002)
  b.cylinder([.13,.03,-.051],[.144,.03,-.051],.007,vulcan,10)
 })
 b.cable([[-.63,.03,-.011],[-.647,.028,-.011],[-.671,.006,-.076],[-.694,.005,-.177],[-.731,.033,-.264],[-.731,.008,-.264],[-.731,-.195,-.264]],.0048,M.rubber,7,.027)
}

export function badgeReader(b:Model,p:Vec,yaw=0,staff=false){
 b.at(p,yaw,()=>{
  form(b,[0,.022,0],[.146,.044,.228],M.rubber,.023,.012)
  form(b,[0,.042,0],[.148,.021,.23],satin,.023,.007)
  b.at([0,.055,0],0,()=>{
   bezel(b,O,.143,.214,.033,black,.022,.011)
   const face=M.photograph('readerPad','#e8e6e3',.518,.043)
   b.face([0,-.0655,.017],.117,.042,M.portion(face,0,.768,1,.232))
   b.face([0,.026,.017],.117,.139,M.obsidian)
   for(let col=0;col<3;col++)for(let row=0;row<4;row++){
    const x=(col-1)*.0376,y=.0749-row*.0342
    bezel(b,[x,y,.018],.036,.032,.009,keys,.006,.0018,
     M.portion(face,(9+74*col)/230,(11+78*row)/410,64/230,68/410))
   }
   b.box([0,-.094,.018],[.089,.008,.003],acid,.0013)
   b.box([.069,0,.018],[.009,.18,.033],gun,.004)
   b.box([.078,0,.015],[.002,.181,.022],M.rubber,.0006)
   b.box([.083,0,.018],[.008,.18,.031],black,.003)
  },-Math.PI/2+.111)
  if(staff){
   b.box([0,.022,-.114],[.026,.013,.019],black,.003)
   b.cylinder([0,.022,-.12],[0,.022,-.136],.0055,M.rubber,8)
  }
 })
 if(staff){
  const plug=new Frame().next(p,yaw).world([0,.022,-.135])
  b.cable([plug,[-.728,.016,-.036],[-.741,.004,-.102],[-.749,.004,-.196],[-.746,.012,-.237],[-.746,.029,-.276],[-.746,.008,-.276],[-.746,-.196,-.276]],.0034,M.conduit,7,.037)
 }
}
function badgePrinter(b:Model){
 b.at([-1.016,0,.002],-.079,()=>{
  form(b,[0,.034,-.042],[.318,.068,.366],ink,.036,.015,{steps:8})
  casing(b,[
   [.06,.286,-.207,.04,.022],[.062,.294,-.214,.046,.025],
   [.068,.303,-.22,.048,.029],[.077,.309,-.223,.0495,.032],
   [.093,.312,-.224,.0495,.033],[.161,.312,-.224,.0495,.033],
   [.173,.311,-.223,.049,.033],[.179,.307,-.221,.047,.032],
   [.181,.302,-.219,.045,.03]
  ],plastic)
  form(b,[0,.183,-.087],[.308,.006,.268],M.lacquer,.033,.002,{steps:8})
  casing(b,[
   [.1855,.308,-.222,.046,.034],[.186,.316,-.226,.05,.036],
   [.188,.32,-.228,.053,.037],[.192,.321,-.229,.054,.038],
   [.198,.32,-.227,.053,.038],[.207,.313,-.222,.049,.04],
   [.214,.302,-.214,.042,.041],[.219,.289,-.205,.031,.041],
   [.222,.276,-.197,.021,.039],[.2235,.261,-.19,.01,.036]
  ],plastic,M.portion(M.photograph('handlingMarks','#d4d0c5',.478,.054),.131,.018,.738,.964))
  for(const side of pair){
   b.at([.156*side,.128,-.06],side*Math.PI/2,()=>{
    bezel(b,O,.148,.046,.003,gun,.017,.0012)
    bezel(b,[0,0,.003],.145,.042,.006,plastic,.015,.002)
    b.face([0,-.013,.0062],.094,.0025,M.rubber)
    for(const t of pair)domeScrew(b,[.063*t,0,.006],.003,t*.8)
   })
  }
  // A CR80 card stack, two spring cheeks, lift opening and separator blade.
  form(b,[0,.229,-.127],[.129,.029,.101],gun,.014,.006)
  b.box([0,.243,-.127],[.097,.007,.065],satin,.002)
  for(const s of pair){
   b.box([s*.048,.263,-.127],[.007,.049,.071],M.rubber,.002)
   b.box([s*.034,.262,-.096],[.025,.049,.005],gun,.002)
   b.box([s*.029,.282,-.093],[.012,.009,.003],pewter,.001)
   b.box([s*.041,.248,-.094],[.01,.004,.013],satin,.001)
  }
  b.box([0,.26,-.158],[.093,.048,.006],plastic,.002)
  b.box([0,.26,-.127],[.086,.027,.054],paper,.001)
  for(let i=0;i<6;i++)b.box([0,.274+i*.00079,-.127],[.086,.00074,.054],i===5?M.ivory:paper,.00031)
  b.box([0,.245,-.096],[.085,.004,.011],M.ferrule,.001)
  b.top([0,.2241,-.066],.086,.011,M.vent)
  bezel(b,[0,.081,.049],.181,.041,.028,black,.014,.006)
  b.face([0,.079,.064],.113,.007,M.obsidian)
  b.cylinder([-.047,.075,.064],[.047,.075,.064],.004,satin,12)
  form(b,[0,.071,.102],[.155,.009,.109],M.abs,.016,.003)
  b.box([0,.078,.078],[.088,.0016,.056],M.ivory,.0005)
  b.top([0,.079,.078],.086,.054,M.photograph('servicePass'))
  for(let i=0;i<4;i++)bezel(b,[-.107+i*.031,.145,.052],.027,.012,.01,i===0?acid:keys,.005,.0026)
  for(let i=0;i<8;i++)b.face([.083,.116+i*.006,.05],.082,.003,M.vent)
  b.box([.037,.027,-.226],[.042,.025,.019],black,.004)
  b.cylinder([.037,.027,-.229],[.037,.027,-.253],.008,vulcan,12)
 })
 const plug=new Frame().next([-1.016,0,.002],-.079).world([.037,.027,-.252])
 b.cable([plug,[-.958,.02,-.269],[-.926,.007,-.294],[-.832,.009,-.29],[-.803,.021,-.286],[-.762,.033,-.282],[-.762,.008,-.282],[-.762,-.193,-.282]],.0047,M.rubber,7,.024)
}
export function affidavit(b:Model){
 I.station(b,'signature',()=>{
  joinery(b)
  b.at([0,deskHeight,0],0,()=>{
   // Shared through-counter entries. Each incoming jacket has a separate gland.
   b.cylinder([0,0,-.29],[0,.005,-.29],.081,pewter,44)
   b.disc([0,.0057,-.29],Y,.071,M.rubber,44)
   b.cylinder([-.747,0,-.275],[-.747,.004,-.275],.046,pewter,32)
   b.disc([-.747,.0042,-.275],Y,.035,vulcan,32)
   for(const [x,z,r] of [[-.044,-.29,.009],[0,-.29,.009],[.044,-.29,.009],[.058,-.268,.0056],
    [-.731,-.264,.0068],[-.746,-.276,.0054],[-.762,-.282,.0067]])
    b.cylinder([x,.004,z],[x,.007,z],r,black,16)
   console(b)
   signaturePad(b)
   printer(b)
   badgeReader(b,[-.718,0,.134],.068,true)
   badgePrinter(b)
   logbook(b,[.944,0,.083],.127)
   mug(b,[1.334,0,.032],-.42)
   pass(b,[.69,0,-.091],.047)
  })
 })
}
