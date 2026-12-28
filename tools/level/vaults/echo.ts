import {type Vec} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,Z,bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import * as I from '../instrument.ts'
import {cords} from '../looms.ts'
import {cleat,nickel,slate,coal,phosphor,sides,pin,indigo,grip,visor,paper} from './common.ts'
import {faceFit,power} from './faces.ts'
import {display,statusPanel} from './display.ts'
import {form,elbows,flex} from './fabrication.ts'
import {worktop} from './worktop.ts'
import {repairs} from './bench.ts'

const sink=M.surface('#f6c3ab',.227,.95,'drawnCopper')
const chalk=M.surface('#d4d1c3',.46,.16,'abs')
const switchBody=M.surface('#45494a',.428,.16,'keycap')
const pcb=M.surface('#1e473b',.39,.22,'resistFilm')
const under=M.surface('#191c22',.44,.19,'abs')
const tarnish=M.surface('#4d4e53',.43,.51,'steel')

/** Bench tester for a single node, front inspectable. The cold plate has
 * been removed, exposing the paste, CPU, captive screws and DIMMs. */
export function board(b:Model,p:Vec){
 b.at(p,0,()=>{
  b.box(O,[.366,.332,.008],pcb,.002)
  b.face([0,0,.0045],.364,.329,M.portion(M.photograph('repairMask','#abc9ad',.416,.218),.164,.007,.614,.986))
  for(const s of sides){
   const x=.079*s
   b.box([x,.042,.013],[.116,.121,.017],M.abs,.003)
   b.box([x,.042,.024],[.104,.108,.009],nickel,.003)
   if(s<0){
    b.box([x,.042,.031],[.087,.091,.009],M.ferrule,.002)
    b.face([x,.041,.0357],.081,.086,M.area('residue','#9b9f9b',.457,.179))
   }else{
    for(let j=0;j<23;j++)b.box([x,.042+(j-11)*.0046,.05],[.103,.0018,.052],sink,0,31)
    for(const t of sides)b.box([x+t*.029,.042,.053],[.003,.104,.051],pin)
   }
   for(const u of sides)for(const t of sides)domeScrew(b,[x+.053*u,.042+.056*t,.022],.0038,u*.88)
   for(let j=0;j<4;j++){
    const y=-.037-j*.0096
    b.box([x,y,.009],[.146,.007,.011],j%2?M.abs:M.surface('#174389',.48,.14,'abs'))
    if(j%2!==0)continue
    b.box([x,y,.027],[.139,.002,.037],pcb)
    for(let k=0;k<9;k++)b.box([x+(k-4)*.0146,y-.002,.035],[.012,.003,.016],under)
    for(const u of sides)b.box([x+.07*u,y,.023],[.006,.006,.029],M.putty)
   }
   for(let j=0;j<5;j++){
    const xx=x+.022*(j-2)
    b.box([xx,-.124,.008],[.018,.028,.007],coal,.001)
    b.cylinder([xx,.114,.004],[xx,.114,.022],.0056,nickel,9)
    b.disc([xx,.114,.0224],Z,.0045,pin,8)
   }
   for(const t of sides)domeScrew(b,[s*.17,.151*t,.0046],.0042,.32)
  }
  b.box([.006,-.103,.009],[.042,.045,.011],pin,.002)
  b.box([0,.143,.013],[.188,.026,.027],M.lacquer,.002)
  for(let j=0;j<6;j++){
   const x=(j-2.5)*.03
   b.box([x,.143,.023],[.026,.021,.013],M.patina,.001)
   b.box([x,.143,.03],[.021,.016,.002],under)
   b.face([x,.143,.0314],.013,.005,M.brass)
  }
 })
}
function probe(b:Model){
 b.at([-.565,1.055,-.091],.057,()=>{
  form(b,O,.278,.228,[
   [.014,-.306],[.019,-.303],[.021,-.298],[.021,-.076],[.019,-.069]
  ],tarnish,true)
  form(b,O,.278,.228,[[.02,-.072],[.023,-.067],[.023,-.059]],grip,true)
  form(b,O,.278,.228,[
   [.024,-.06],[.028,-.057],[.028,-.006],[.027,.001],[.024,.006],[.021,.009]
  ],chalk,true)
  form(b,[0,.021,0],.274,.152,[
   [.011,.008],[.014,.011],[.014,.015],[.012,.017]
  ],slate,true,4)
  b.at([0,0,-.306],Math.PI,()=>{
   form(b,O,.268,.214,[[.008,0],[.012,.002],[.009,.005]],nickel,true,4)
   for(const u of sides)for(const v of sides)domeScrew(b,[.126*u,.094*v,.005],.005,u*v)
   b.box([-.055,0,.005],[.121,.121,.004],grip,.001)
   b.face([-.055,0,.0073],.111,.111,M.fan)
   b.face([.064,.044,.0053],.097,.058,M.vent)
   for(const y of [.027,.043,.059])b.box([.064,y,.007],[.099,.003,.005],tarnish)
  })
  I.meter(b,[-.031,.027,.019],.196,9,1.31)
  I.roundKey(b,[.114,.067,.016],.023,nickel,.45)
  I.roundKey(b,[.114,.002,.016],.023,grip,-.58)
  for(let i=0;i<4;i++){
   const x=-.112+i*.052
   I.bnc(b,[x,-.097,.009],i<2,.012)
   // Fill the lands under the BNC strain relief so its unsupported
   // rings meet the sheath even at the exposed root.
   if(i<2)b.lathe([x,-.097,.073],[x,-.097,.092],[
    [0,.00565],[.25,.00542],[.52,.00501],[.77,.0047],[1,.00445]
   ],M.abs,12)
   b.text([x,-.125,.0094],.032,.009,'CH '+(i+1),K.char,'micro')
  }
  I.pilot(b,[.121,-.094,.009],.012,phosphor)
  for(const s of sides){
   b.box([s*.11,-.151,-.102],[.051,.033,.171],grip,.003)
   b.box([s*.11,-.169,-.102],[.047,.006,.167],M.rubber,.001)
   // Rotating side hub, retaining screw and handle in its upper detent.
   b.at([0,0,-.172],s*Math.PI/2,()=>{
    b.cylinder([0,0,.159],[0,0,.162],.028,tarnish,24)
    b.cylinder([0,0,.162],[0,0,.167],.025,grip,24)
    b.cylinder([0,0,.167],[0,0,.18],.021,chalk,24)
    b.cylinder([0,0,.18],[0,0,.182],.014,nickel,24)
    domeScrew(b,[0,0,.1823],.006,.39*s)
    const u=.068*s
    b.box([u,-.011,.16],[.063,.181,.002],M.darkSteel)
    b.face([u,-.011,.1613],.056,.171,M.meshWire)
    for(let j=0;j<9;j++){
     b.at([u,-.083+.018*j,.163],0,()=>b.box(O,[.056,.002,.008],tarnish),.54)
    }
   })
  }
  b.tube([[-.171,.006,-.172],[-.171,.191,-.12],[.171,.191,-.12],[.171,.006,-.172]],.0097,nickel,14,.029)
  b.lathe([-.139,.191,-.12],[.139,.191,-.12],[
   [0,.011],[.012,.016],[.032,.017],[.069,.015],[.931,.015],[.968,.017],[.988,.016],[1,.011]
  ],grip,20)
  b.box([.069,-.091,.0106],[.031,.029,.0045],under,.002)
  b.box([.069,-.091,.014],[.025,.023,.008],M.seal,.002)
  b.text([.069,-.091,.0189],.019,.0061,'RST','#ffe8db','micro')
  b.box([-.07,-.052,-.316],[.061,.047,.016],slate,.004)
  b.box([-.07,-.052,-.327],[.041,.026,.047],grip,.004)
  b.cable(bezier([-.07,-.052,-.349],[-.071,-.052,-.381],[-.034,-.129,-.349],[-.034,-.178,-.343],24),.0065,M.conduit,10)
  b.cylinder([-.034,-.174,-.343],[-.034,-.165,-.343],.024,grip,16)
  for(const i of [0,1]){
   const x=-.112+i*.052
   const target:Vec=[-.014+i*.046,-.165,.355-i*.037]
   const from:Vec=[x,-.097,.089],end:Vec=[target[0]-.098,target[1]+.004,target[2]]
   // The lead settles onto the mat, then turns into the probe grip.
   // Both splines meet with the same tangent. Keep the plugs straight.
   const seat:Vec=[end[0]-.043,-.1673,end[2]-.043]
   b.cable([...bezier(from,[x,-.097,.194],[seat[0],seat[1],seat[2]-.081],seat,16),
    ...bezier(seat,[seat[0],seat[1],end[2]-.02],[end[0]-.024,end[1],end[2]],end,13).slice(1)],.0045,cords[i?7:5],9)
   const u=target[0],h=end[1],z=end[2],tone=i?M.seal:M.abs
   // Soft strain relief is buried under the overmould. The two 22 mm
   // shoulders carry the handle on the mat and keep the needle clear.
   b.lathe(end,[u-.031,h,z],[
    [0,.0049],[.078,.0058],[.183,.0063],[.206,.0084],[.219,.0105],
    [.238,.011],[.262,.011],[.289,.0091],[.353,.0087],[.738,.0082],
    [.793,.0082],[.853,.0107],[.88,.011],[.924,.011],[.977,.009],[1,.0081]
   ],tone,22)
   for(let k=0;k<4;k++){
    const pos=u-.071+.0042*k
    b.cylinder([pos,h,z],[pos+.00162,h,z],.0089,tone,18)
   }
   b.cylinder([u-.04,h,z],[u-.038,h,z],.0111,grip,24,false)
   b.lathe([u-.031,h,z],[u+.01,h,z],[
    [0,.0079],[.135,.0079],[.208,.0072],[.238,.0063],[.74,.0035],[1,.0024]
   ],M.rubber,20)
   b.cylinder([u+.01,h,z],[u+.036,h,z],.0013,M.ferrule,12)
   b.cylinder([u+.036,h,z],[u+.0384,h,z],.0013,M.polished,12,true,.00012)
   const reach=i?-.067:.048,t=i?-1:1
   b.cylinder([u-.016,h,z+t*.003],[u-.016,h,z+t*.007],.0037,nickel,12)
   b.cylinder([u-.016,h,z+t*.007],[u-.016,h,z+t*.011],.0033,grip,12,true,.0026)
   const ground:Vec=[u+.069,-.167,z+reach]
   b.cable(flex([u-.016,h,z+t*.01],[u-.016,-.156,z+reach],[u+.024,-.167,z+reach],[ground[0]-.011,ground[1],ground[2]],.00018),.0023,i?cords[7]:M.rubber,9)
   b.at(ground,0,()=>{
    b.lathe([-.013,0,0],[.011,0,0],[
     [0,.0029],[.146,.0033],[.404,.005],[.828,.005],[1,.0044]
    ],M.abs,16)
    b.cylinder([.01,0,-.0042],[.01,0,.0042],.002,nickel,14)
    for(const side of sides){
     b.at([.017,side*.00162,0],0,()=>{
      b.box(O,[.017,.0017,.00455],nickel,.00048)
      for(let k=0;k<4;k++)b.box([.0017+.00194*k,-side*.00097,0],[.0008,.00065,.0039],M.darkSteel)
     },0,-side*.063)
    }
   })

  }
 })
}
// Physical switch pitch is independent of the legend registration below.
const pitch=.01905
const single=(n:number):number[]=>Array(n).fill(1)
const keyUnits=[
 single(16),[...single(13),2],[1.5,...single(12),1.5],
 [1.75,...single(11),2.25],[2.25,...single(10),2.75],
 [1.25,1,1.25,4.5,1.25,1,1.25,1,1,1,1]
]
// Layout of the 3840 x 2160 contact sheet at one-third scale. Physical
// pitch stays constant. The smaller last row contains the cursor cluster.
const wideKeys=[
 [0,109,202,294,385,476,564,655,744,829,918,1001,1083,1152,1218,1280],
 [0,99,192,288,379,471,559,648,735,822,905,985,1064,1138,1280],
 [0,152,245,339,430,522,611,698,784,868,952,1033,1111,1188,1280],
 [0,181,272,365,456,543,631,718,804,891,976,1048,1123,1280],
 [0,214,304,396,485,574,662,749,835,918,1000,1085,1280],
 [0,103,182,273,717,802,883,978,1057,1130,1202,1280]
]
const wideRows=[0,108,228,344,457,572,720]
function keyboard(b:Model){
 const tops=M.photograph('serviceKeycaps','#f7f4f1',.461,.045)
 b.at([-.124,.8935,.216],-.092,()=>{
  b.at(O,0,()=>{
   form(b,O,.314,.128,[[.005,-.0105],[.007,-.009],[.008,-.004],[.008,.004],[.006,.007]],under,true,4)
   form(b,O,.314,.128,[[.006,.007],[.008,.0076],[.008,.009],[.006,.0105]],M.abs,true,4,M.portion(M.photograph('vaultBumper','#e1dedd',.423,.033),0,.128,1,.758))
  },-Math.PI/2)
  b.at([0,.002,0],0,()=>{
   b.box([0,.007,0],[.316,.005,.123],under,.002)
   for(let j=0;j<6;j++){
    const units=keyUnits[j],z=(j-2.5)*pitch
    let cursor=-units.reduce((a,u)=>a+u,0)/2
    for(const [i,size] of units.entries()){
     const x=(cursor+size*.5)*pitch
     cursor+=size
     const w=size*pitch-.0022,d=pitch-.0022
     b.box([x,.012,z],[w+.0012,.007,d+.0012],M.keycap,0,23)
     b.box([x,.017,z],[w,.007,d],switchBody,.0011)
     const width=w-.0017,depth=d-.0017
     if(j===5&&i===3){
      b.top([x,.02072,z],width,depth,M.portion(tops,284/1280,585/720,419/1280,84/720))
     }else if(j===0&&i===10){
      // The replacement set skipped F10. Fit the F1 legend and insert a
      // recorded zero from the number row at the same cap height.
      b.top([x,.02072,z],width,depth,M.portion(tops,132/1280,12/720,62/1280,76/720))
      b.top([x+width*13.5/62,.02091,z-depth*2.5/76],width*19/62,depth*25/76,M.portion(tops,924/1280,168/720,19/1280,28/720))
     }else{
      const k=j===0&&i>10?i-1:i,col=wideKeys[j]
      const u=col[k]+9,v=wideRows[j]+8
      b.top([x,.02072,z],width,depth,M.portion(tops,u/1280,v/720,(col[k+1]-u-9)/1280,(wideRows[j+1]-v-14)/720))
     }
    }
   }
  },.036)
  b.box([-.152,.003,-.074],[.014,.012,.023],M.rubber,.003)

 })
 // The two strain reliefs are almost in line. Lay the slack on the mat
 // and bring the flex back onto the axis of the occupied USB-A contact.
 b.cable([
  ...bezier([-.2682,.8965,.1224],[-.265,.8965,.091],[-.283,.8864,.085],[-.283,.8864,.063],8),
  ...bezier([-.2826,.8866,.057],[-.281,.887,.035],[-.268,.904,.036],[-.268,.904,.009],8)
 ],.00345,M.rubber,8)
}
function trial(b:Model){
 display(b)
 // Rubber feet compress against the mat. The captive upstream lead
 // passes through the service gap before rising into the host socket.
 for(const x of [-.319,-.201])b.box([x,.88525,-.071],[.014,.0045,.054],grip,.0015)
 b.box([-.261,.904,-.071],[.166,.033,.072],M.darkSteel,.004)
 b.box([-.261,.904,-.036],[.16,.029,.004],M.abs,.001)
 b.cylinder([-.223,.904,-.105],[-.223,.904,-.13],.0065,grip,9,false,.0048)
 b.cable(bezier([-.223,.904,-.128],[-.223,.904,-.183],[-.193,.89,-.203],[-.193,.917,-.203],12),.0033,M.rubber,8)
 b.box([-.193,.921,-.203],[.017,.013,.009],M.abs,.0017)
 b.box([-.268,.904,-.0147],[.018,.013,.033],grip,.002)
 b.cylinder([-.268,.904,.001],[-.268,.904,.011],.0064,M.rubber,8,false,.0047)
 for(const x of [-.311,-.268,-.23]){
  b.box([x,.904,-.034],[.019,.009,.006],nickel,.001)
  b.face([x,.904,-.0307],.016,.006,M.obsidian)
  if(x!==-.268){
   b.box([x,.9054,-.0302],[.0135,.0016,.0013],M.tint(M.abs,'#dadbd6'))
   for(const t of [-.0045,-.0015,.0015,.0045])b.box([x+t,.9046,-.0299],[.0008,.0004,.0015],M.brass)
  }
 }
 visor(b,[0,1.509,-.221],.876,'#eaf0ff',4.3)
 b.box([0,1.505,-.246],[.843,.047,.05],nickel,.005)
 b.cable(bezier([.337,1.505,-.265],[.318,1.484,-.335],[.31,1.405,-.301],[.342,.887,-.339]),.0064,M.conduit,7)
 b.cylinder([.342,.881,-.339],[.342,.889,-.339],.014,M.rubber,14)
 const note=M.photograph('testNote','#fffcea',.886,.011)
 const nw=.149,nh=.084
 b.at([.4255,1.337,.0151],0,()=>{
  b.box(O,[nw,nh,.0016],paper,.0006)
  b.face([0,0,.001],nw-.001,nh-.001,note)
 },-.075,.066)
 // Carry the tape from the proud screen lip down onto the paper. The
 // left edge rests on the bezel, just outside the active glass.
 b.box([.3535,1.364,.0093],[.008,.013,.0063],M.tape,.0004)
 b.plane([.337,1.364,.0192],[.012,-.001,0],[.0007,.013,.0002],M.tape)
 b.plane([.352,1.363,.01678],[.018,-.001,-.00484],[.0007,.013,-.00092],M.tape)
 b.plane([.371,1.362,.01445],[.02,-.001,.00018],[.0007,.013,-.00092],M.tape)
}
// Bench power chassis sit on four bonded feet. Each folded skin has a
// return at its split line. A separate back cover clears the distribution
// rail by 8 mm. The feeds exit vertically so they never pinch in that gap.
function tester(b:Model,s:number){
 const paint=M.surface(s<0?'#77858e':'#6a727a',.486,.304,'servicemetal')
 const band=M.surface('#424649',.548,.192,'machineSatin')
 for(const u of sides)for(const v of sides){
  const x=u*.206,z=.215*v
  b.cylinder([x,-.1985,z],[x,-.19,z],.024,grip,14)
  b.cylinder([x,-.19,z],[x,-.1833,z],.021,nickel,14)
 }
 form(b,[0,.006,0],.489,.357,[[.009,-.268],[.011,-.266],[.011,.258]],band,true,3)
 for(const t of sides){
  form(b,[0,.006+t*.0958,0],.49,.161,[
   [.011,-.267],[.013,-.264],[.013,.253],[.011,.255]
  ],paint,true,4)
  // The fold stiffens the panel and the narrow line is the joint
  // between chassis and lid. Both sides are serviceable from the ends.
  b.at([t*.258,.006,0],t*Math.PI/2,()=>{
   b.box([0,0,-.001],[.511,.01,.003],coal,.001)
   b.box([0,.007,.001],[.508,.004,.002],nickel)
   b.box([0,-.007,.001],[.508,.004,.002],nickel)
   const x=-.076*t
   b.box([x,-.101,0],[.279,.114,.005],M.darkSteel,.002)
   b.face([x,-.101,.0028],.264,.1,M.meshWire)
   for(let i=0;i<6;i++){
    const y=-.145+i*.017
    b.at([x,y,.006],0,()=>b.box(O,[.26,.0018,.01],paint),.53)
   }
   for(const u of sides)for(const v of sides){
    domeScrew(b,[.224*u,.006+.151*v,.00035],.0048,t*v)
    b.box([.218*u,.006+.105*v,.001],[.012,.067,.002],band,.0008)
   }
  })
 }
 b.at([0,.006,-.267],Math.PI,()=>{
  form(b,O,.476,.346,[[.007,0],[.009,.002],[.009,.005],[.007,.006]],M.patina,true,3)
  for(const t of sides){
   b.box([.116*t,0,.006],[.229,.32,.003],band,.001)
   for(const u of sides)for(const v of sides)domeScrew(b,[.116*t+.101*u,.145*v,.0076],.005,u+t*.68)
   if(t===s){
    b.box([.116*t,-.055,.008],[.201,.201,.003],grip,.001)
    b.face([.116*t,-.055,.0098],.188,.188,M.fan)
    for(const u of sides)for(const v of sides)K.bolt(b,[.116*t+.086*u,-.055+.086*v,.01],.0048,pin)
   }else{
    b.box([.116*t,-.046,.008],[.197,.209,.003],coal)
    b.face([.116*t,-.046,.0098],.188,.197,M.vent)
   }
  }
 })
 b.at([0,.006,.255],0,()=>{
  form(b,O,.495,.365,[[.006,-.002],[.011,.001],[.011,.012],[.008,.016]],slate,true,4)
  b.face([0,0,.0163],.466,.361,faceFit(s<0?M.manifold:M.ports,.466,.361))
  for(const t of sides){
   b.box([t*.244,0,.014],[.022,.379,.037],M.abs,.003)
   for(const v of sides){
    b.cylinder([t*.244,v*.083,.032],[t*.244,v*.083,.053],.012,grip,12)
    domeScrew(b,[t*.244,.164*v,.0327],.006,.75*t)
   }
   b.tube(elbows([[t*.244,-.083,.048],[t*.244,-.083,.07],[t*.244,.083,.07],[t*.244,.083,.048]],.016),.009,nickel,14)
   b.cylinder([t*.244,-.052,.07],[t*.244,.052,.07],.011,grip,14)
  }
 })
 for(const t of sides){
  const x=t*.078,u=x-.014*s
  b.cylinder([x,.193,-.153],[x,.211,-.153],.0225,M.ferrule,6)
  b.cylinder([x,.21,-.153],[x,.227,-.153],.017,grip,12,true,.012)
  b.cylinder([u,.275,-.287],[u,.275,-.267],.022,M.ferrule,6)
  b.cylinder([u,.275,-.267],[u,.275,-.249],.017,grip,12,true,.011)
  b.cable(bezier([x,.224,-.153],[x,.281,-.153],[u,.275,-.179],[u,.275,-.252],18),.0096,t===s?cords[4]:M.braid,10)
 }
}
function shelf(b:Model){
 const w=1.614
 b.solid([0,.443,-.047],[w,.886,.883])
 b.solid([0,1.29,-.209],[1.562,.837,.446])
 worktop(b)
 b.box([0,.21,-.047],[1.426,.045,.741],M.zinc,.008)
 b.box([0,.616,-.404],[1.444,.292,.056],indigo,.009)
 b.face([0,.616,-.375],1.419,.28,power(1.419,.28))
 for(const s of sides){
  b.at([s*.423,.431,-.091],0,()=>tester(b,s))
 }
 for(const y of [.011,.207]){
  b.box([0,y,-.106],[.321,.03,.146],M.ferrule,.006)
  b.box([0,y+.015,-.106],[.287,.014,.106],M.rubber,.004)
  b.box([0,y+.022,-.106],[.261,.007,.062],M.micfoam,.002)
 }
 cleat(b,[[0,.034,-.106],[0,.198,-.106]],.112,.204,.011)
 // Inlet plate bolts to the underside of the laminate. The feed clears
 // both the back of the shelf and the power module on the rear member.
 b.box([0,.835,-.302],[.282,.016,.066],nickel,.003)
 b.box([0,.826,-.302],[.253,.005,.045],M.rubber,.001)
 for(let i=0;i<7;i++){
  const x=-.102+i*.034
  b.cylinder([x,.812,-.302],[x,.825,-.302],.0158,M.ferrule,6)
  b.cylinder([x,.804,-.302],[x,.813,-.302],.013,grip,9)
  b.cable([[x,.189,-.106],[x,.034,-.106]],.011,cords[i],8)
  b.cylinder([x,.227,-.106],[x,.249,-.106],.015,nickel,6)
  b.cable(bezier([x,.806,-.302],[x,.644,-.302],[x,.416,-.106],[x,.239,-.106],13),.011,cords[i],6)
 }
}
/** A removable bank of single-axis fans. Three separate housings share
 * a bottom backplane. Spring releases and grab bridges point upward. */
function fanBank(b:Model){
 b.box([0,.015,-.194],[.346,.013,.127],M.darkSteel,.002)
 b.box([0,.071,-.248],[.343,.108,.009],coal,.002)
 for(const s of sides)b.box([s*.17,.069,-.195],[.008,.11,.128],nickel,.001)
 for(let j=0;j<3;j++){
  const x=(j-1)*.111
  const key=j===1?M.ochre:M.putty
  b.box([x,.074,-.195],[.108,.106,.092],under,.004)
  b.box([x,.074,-.148],[.106,.106,.014],grip,.002)
  b.face([x,.074,-.1406],.102,.102,M.fan)
  b.box([x,.127,-.191],[.104,.009,.082],tarnish,.002)
  b.top([x,.132,-.187],.097,.061,M.vent)
  for(const t of sides){
   b.box([x+t*.045,.131,-.19],[.008,.009,.081],M.darkSteel,.001)
   b.box([x+t*.035,.139,-.182],[.009,.016,.014],M.abs,.002)
   b.box([x+t*.031,.126,-.231],[.016,.006,.016],nickel,.001)
  }
  b.box([x,.147,-.182],[.077,.008,.013],M.ferrule,.003)
  b.box([x,.148,-.182],[.052,.008,.014],grip,.003)
  b.box([x,.131,-.154],[.027,.007,.018],key,.002)
  b.box([x,.132,-.222],[.028,.014,.016],slate,.002)
  for(const s of sides){
   const u=x+s*.024
   b.box([u,.14,-.245],[.012,.011,.012],slate,.001)
   b.cable(flex([x+s*.005,.138,-.224],[x+s*.005,.166,-.224],[u,.17,-.245],[u,.144,-.245],.00017),.0023,s>0?M.rubber:cords[7],7)
  }
 }
 b.box([0,.129,-.245],[.341,.012,.009],nickel,.002)
 for(const t of sides){
  const x=t*.151
  b.box([x,.024,-.119],[.024,.016,.017],M.abs,.002)
  b.box([x,.027,-.076],[.023,.016,.018],M.putty,.002)
  for(let j=0;j<4;j++){
   const u=x+.004*(j-1.5)
   b.cable(bezier([u,.029,-.118],[u,.06,-.116],[u+.002,.056,-.085],[u,.034,-.078],7),.00186,cords[[4,3,7,4][j]],5)
  }
 }
}
export function echo(b:Model){
 I.station(b,'echo',()=>{
  shelf(b)
  trial(b)
  keyboard(b)
  repairs(b)
  probe(b)
  b.at([.564,.936,.009],-.056,()=>{
   b.box([0,-.027,0],[.397,.052,.55],M.patina,.006)
   b.box([0,.001,0],[.371,.018,.537],M.obsidian,.004)
   for(const s of sides){
    b.box([s*.193,.026,0],[.012,.092,.547],nickel,.003)
    b.box([s*.181,.005,0],[.011,.047,.532],M.ferrule,.003)
    b.box([s*.193,.072,0],[.018,.006,.55],nickel,.002)
    for(let j=0;j<4;j++)b.cylinder([s*.192,.074,.22-j*.14],[s*.192,.077,.22-j*.14],.0045,M.darkSteel,6)
    b.box([s*.169,.021,.27],[.037,.101,.023],M.darkSteel,.004)
    I.handle(b,[s*.169,.028,.279],.062,.006)
   }
   b.at([0,.017,.072],0,()=>board(b,O),-Math.PI/2)
   fanBank(b)
   b.box([0,.013,.261],[.312,.069,.023],indigo,.002)
  })
  b.at([.564,.916,-.367],.033,()=>{
   statusPanel(b)
   for(const s of sides){
    b.box([s*.081,.228,-.037],[.03,.027,.019],nickel,.002)
    b.box([s*.081,.228,-.052],[.026,.022,.025],grip,.002)
    b.box([s*.083,.009,-.064],[.034,.018,.026],pin,.002)
    b.cable(bezier([s*.081,.228,-.062],[s*.092,.226,-.139],[s*.103,.062,-.145],[s*.083,.009,-.075],11),.0057,s<0?M.rubber:M.conduit,7)
   }
   b.box([.131,.005,-.063],[.026,.021,.027],slate,.002)
   b.box([-.367,-.307,-.083],[.037,.035,.016],nickel,.002)
   b.cylinder([-.367,-.307,-.09],[-.367,-.307,-.105],.012,grip,8,false,.008)
   b.cable([[.131,.005,-.073],[.131,.006,-.129],[.131,-.061,-.143],[.085,-.249,-.147],[-.162,-.307,-.139],[-.367,-.307,-.139],[-.367,-.307,-.102]],.0067,M.conduit,7,.04)
  })
 })
}
