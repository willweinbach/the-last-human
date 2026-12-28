import {type Vec} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {flex} from './fabrication.ts'
import {bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import * as I from '../instrument.ts'
import {cords} from '../looms.ts'
import {cleat,enamel,nickel,slate,coal,blue,sides,pin,indigo,grip,louver,oxidized,skin,visor,plinth} from './common.ts'
import {power,driveBank,faceFit} from './faces.ts'
import {deck,sight,authority,type Writer} from './controls.ts'
import {chillers,reader} from './rotors.ts'

function crown(b:Model,id:Writer){
 const a=id==='recorder'
 const mat=a?blue:indigo
 // ID display and vote slide are bolted to the same cross-arm as the sensor.
 b.box([0,1.959,-.241],[2.748,.119,.321],mat,.013)
 b.box([0,1.935,-.077],[1.188,.038,.149],nickel,.006)
 // The camera is just above the terminal, so looking at the case
 // doesn't put either face under the clock or behind the station tray.
 const x=-.258, y=1.748
 b.box([x,y,-.086],[.526,.318,.157],mat,.015)
 b.box([x,y,-.004],[.509,.301,.042],coal,.009)
 b.face([x,y,.0184],.468,.26325,M.identity(a?1:2))
 b.face([x,y,.022],.47,.265,M.clear)
 for(const u of sides){
  b.box([x+u*.243,y,.019],[.015,.284,.019],M.darkSteel,.002)
  for(const v of sides)domeScrew(b,[x+u*.243,y+v*.128,.0285],.0042,u*v*.48)
 }
 b.box([x,y-.142,.019],[.118,.005,.008],M.bright(a?'#91cdef':'#e0bfe8',1.83,a?'ratlas':'reve'),.001)
 b.box([.273,1.774,-.092],[.443,.263,.079],coal,.007)
 if(a){
  // Six complete exhaust rows, four above the patch rail and two below.
  // Keep fan edges, retaining screws and inlet slots out of the rail.
  b.face([.273,1.82525,-.051],.409,.1365,M.portion(M.ports,0,0,.729,245/530))
  b.face([.273,1.68675,-.051],.409,.0645,M.portion(M.ports,0,306/530,.729,122/530))
  b.box([.273,1.738,-.049],[.409,.037,.0076],slate,.0015)
  b.box([.282,1.738,-.0445],[.211,.0305,.006],M.darkSteel,.002)
  for(const s of sides){
   domeScrew(b,[.282+.097*s,1.738,-.0415],.0037,s*.61)
   domeScrew(b,[.273+.192*s,1.738,-.0452],.0041,s*.28)
  }
 }else b.face([.273,1.774,-.051],.409,.239,M.manifold)
 for(const x of [-.548,.536,.019])b.box([x,1.772,-.071],[.029,.293,.083],pin,.006)
 for(let j=0;j<7;j++){
  // Lower eight-position face. Leave the rightmost metal cage clear.
  const x=a?.204+.026*j:.0685+.409*(101+47*j)/530,y=a?1.738:1.8935-.239*482/530
  const seat=a?-.0415:-.051,coat=cords[a?2:j%3?10:6]
  b.box([x,y,seat+.001],[a?.022:.024,.016,.004],nickel,.0008)
  b.box([x,y,(seat-.031)/2],[a?.019:.022,.014,-.031-seat],grip,.0012)
  b.box([x,y+.0069,seat+.008],[.008,.003,.013],M.abs,.0007)
  b.lathe([x,y,-.0314],[x,y,-.0195],[
   [0,.007],[.28,.007],[.43,.0061],[.56,.0067],[.72,.0059],[.82,.0064],[1,.00555]
  ],M.boot,10)
  b.cylinder([x-.071,1.931,-.003],[x-.071,1.931,.007],.01,M.ferrule,8)
  b.cylinder([x-.071,1.931,.007],[x-.071,1.931,.018],.0077,grip,10,true,.006)
  b.cable(flex([x,y,-.021],[x,y,.122],[x-.071,1.931,.135],[x-.071,1.931,.016]),.0051,coat,8)
 }
 visor(b,[0,1.975,-.055],1.075,a?'#fff0d7':'#dfceff',a?6.1:31.5,[.0435,-.07])
 b.box([0,2.013,-.208],[.45,.101,.286],M.darkSteel,.007)
 sight(b,id)
 authority(b,id)
 // The displaced exhaust bank occupies the old upper housing.
 b.box([-.98,2.194,-.242],[.706,.469,.241],mat,.021)
 b.box([-.98,2.197,-.105],[.679,.435,.06],coal,.014)
 louver(b,[-.98,2.222,-.075],.584,.273,M.darkSteel,12)
 b.text([-.98,2.043,-.0735],.277,.025,a?'CALL RECORDS':'MEMORY BACKUP',K.one,'micro')
 for(const s of sides){
  const x=s*.982
  for(const t of sides){
   b.box([x+t*.169,2.108,-.413],[.043,.377,.046],M.darkSteel,.006)
   b.box([x+t*.169,2.202,-.392],[.081,.194,.082],M.patina,.005)
   b.at([x+t*.169,2.202,-.433],Math.PI,()=>{
    for(const u of sides)for(const v of sides)K.bolt(b,[.031*u,.073*v,.0002],.0052,nickel)
   })
  }
  const u=x+.243
  b.cylinder([x,2.19,-.358],[x,2.19,-.389],.033,nickel,6)
  b.cylinder([x,2.19,-.387],[x,2.19,-.41],.023,grip,14,false,.018)
  b.cylinder([u,1.898,-.581],[u,1.919,-.581],.032,M.ferrule,6)
  b.lathe([u,1.918,-.581],[u,1.949,-.581],[[0,.025],[.25,.025],[.45,.021],[.93,.018],[1,.016]],grip,14)
  b.cable(bezier([x,2.19,-.407],[x,2.19,-.614],[u,2.134,-.581],[u,1.947,-.581],14),.015,M.conduit,10)
 }
}
function rear(b:Model,id:Writer){
 const a=id==='recorder',mat=a?blue:indigo,body=a?enamel:skin
 b.at([0,0,-.836],Math.PI,()=>{
  for(let i=0;i<3;i++){
   const x=(i-1)*.882
   b.box([x,1.045,.022],[.85,1.672,.061],mat,.013)
   b.box([x,1.05,.055],[.816,1.638,.024],body,.006)
   if(i===1){
    b.box([x,1.117,.068],[.592,1.198,.033],M.rubber,.007)
    b.face([x,1.117,.085],.569,1.176,M.photograph('vaultPowerDoor','#c1c2c6',.436,.422))
    I.handle(b,[x+.316,1.197,.069],.242,.009)
   }else{
    louver(b,[x,.409,.078],.669,.24,mat)
    louver(b,[x,1.672,.078],.669,.224,mat)
    b.box([x,1.047,.071],[.531,.815,.042],M.darkSteel,.006)
    if(a)driveBank(b,x,1.221,.093,.494,.427,8,i)
    else b.face([x,1.221,.0924],.494,.427,faceFit(M.busbar,.494,.427))
    b.box([x,.852,.091],[.495,.295,.006],coal,.002)
    for(let j=0;j<6;j++){
     const t=.727+j*.044
     b.box([x,t,.098],[.487,.034,.01],nickel,.002)
     b.box([x,t,.103],[.478,.018,.006],M.darkSteel)
     for(const side of sides){
      const v=x+side*(.192-j*.024)
      b.box([v,t,.109],[.037,.031,.013],M.putty,.002)
      b.box([v,t,.115],[.029,.024,.008],coal,.001)
      b.box([v+.012*side,t+.008,.119],[.006,.011,.006],M.ochre)
      b.box([x+.235*side,t,.109],[.008,.037,.019],M.abs)
     }
    }
    for(const side of sides){
     const u=x+side*.311
     b.box([u,1.044,.088],[.041,.879,.073],coal,.005)
     for(let j=0;j<6;j++){
      const t=.727+j*.044
      const v=x+side*(.192-j*.024)
      b.box([v,t,.124],[.022,.017,.018],M.abs,.002)
      b.cylinder([v,t,.123],[v,t,.149],.009,grip,7,false,.0067)
      b.cylinder([u,t-.061,.119],[u,t-.061,.13],.012,grip,12)
      b.cylinder([u,t-.061,.125],[u,t-.061,.129],.0123,nickel,12,false)
      b.cylinder([u,t-.061,.129],[u,t-.061,.142],.008,M.abs,10,false,.006)
      b.cable(bezier([v,t,.145],[v,t-.061,.222],[u-.018*side,t-.082,.202],[u,t-.061,.139],11),.0053,cords[(j+(a?1:4))%7],6)
     }
     for(const t of sides)for(const s of sides)K.bolt(b,[u+.0095*s,1.045+.41*t,.1247],.004,pin)
    }
   }
   for(const s of sides){
    for(const y of [.31,1.04,1.772]){
     b.box([x+s*.382,y,.072],[.033,.098,.028],nickel,.005)
     K.bolt(b,[x+s*.382,y,.086],.009)
    }
   }
  }
 })
 for(const s of sides)b.at([s*1.425,0,-.492],s*Math.PI/2,()=>{
  b.box([0,1.061,0],[.696,1.733,.046],mat,.009)
  b.box([0,1.064,.026],[.663,1.697,.018],body,.008)
  b.face([0,1.128,.036],.635,1.453,M.portion(M.photograph('wallService',a?'#e5e2ce':'#c8ced8'),s===1?.002:.352,.004,.646,.992))
  b.box([0,1.437,.04],[.638,.014,.009],nickel)
  for(const i of sides)for(const j of sides)K.bolt(b,[.303*i,1.063+.815*j,.036],.008)
  louver(b,[0,.405,.047],.516,.172,mat,7)
  I.handle(b,[-.236,1.119,.036],.307,.011)
 })
}
function tails(b:Model,id:Writer){
 const a=id==='recorder',h=a?3.56:3.74
 for(const s of sides){
  const x=.436*s
  b.box([x,1.952,-.613],[.292,.154,.297],coal,.019)
  b.box([x,2.015,-.613],[.277,.059,.268],M.patina,.012)
  for(let i=0;i<6;i++){
   const xx=x+.039*(i-2.5)
   const u=xx+s*.153
   const line:Vec[]=[[xx,2.089,-.623],
    ...bezier([xx,2.21,-.623],[xx,2.333,-.623],[u,2.464,-.67],[u,2.598,-.67],13),
    ...bezier([u,h-.519,-.67],[u,h-.398,-.67],[xx,h-.258,-.67],[xx,h-.13,-.67],13)]
   b.cylinder([xx,h-.137,-.67],[xx,h-.117,-.67],.0178,nickel,8)
   b.cylinder([xx,2.037,-.623],[xx,2.093,-.623],.018,nickel,6)
   b.cable(line,.014,cords[a?[4,2,0,0,8,4][i]:[10,4,6,6,10,4][i]],9)
  }
  for(const y of [2.667,h-.571])cleat(b,[[x+s*.153,2.598,-.67],[x+s*.153,h-.519,-.67]],y,.195,.014)
  b.box([x,h-.073,-.67],[.269,.094,.146],M.darkSteel,.012)
  b.cylinder([x-s*.082,2.041,-.54],[x-s*.082,h-.059,-.54],.038,a?M.zinc:oxidized,14)
  b.lathe([x-s*.082,h-.115,-.54],[x-s*.082,h-.06,-.54],
   [[0,.039],[.22,.041],[.34,.047],[.69,.047],[.82,.054],[1,.054]],M.darkSteel,16)
  b.cylinder([x-s*.082,h-.073,-.54],[x-s*.082,h-.063,-.54],.055,grip,16)
  for(const y of [2.109,h-.182])b.cylinder([x-s*.082,y,-.54],[x-s*.082,y+.07,-.54],.054,nickel,8)
 }
 // The cross-duct bears against the bottom return of both channels.
 // The transverse rungs and individual tray leads remain unobstructed.
 b.box([0,h-.03625,-.63],[1.256,.0515,.566],M.zinc,.006)
}
export function writer(b:Model,id:Writer){
 I.station(b,id,()=>{
  const a=id==='recorder',mat=a?blue:indigo
  b.solid([0,.993,-.44],[2.942,1.986,1.215])
  plinth(b,2.907,1.021,-.433,mat)
  b.box([0,1.047,-.568],[2.833,1.707,.553],mat,.021)
  b.box([0,1.127,-.199],[1.182,1.738,.171],a?slate:indigo,.013)
  b.box([0,.329,-.105],[2.836,.263,.263],a?skin:indigo,.012)
  for(const s of sides){
   const x=1.401*s
   b.box([x,1.074,-.096],[.082,1.787,.236],a?enamel:skin,.009)
   b.box([x,1.1,.026],[.055,1.702,.017],mat,.005)
   for(const y of [.31,.863,1.529,1.914])domeScrew(b,[x,y,.0347],.0082,y*3)
   b.box([s*.589,1.207,-.116],[.052,1.55,.231],mat,.008)
   louver(b,[s*.932,.312,.033],.627,.127,mat,5)
  }
  if(a)reader(b)
  else{
   chillers(b)
   b.box([0,.606,-.053],[1.141,.305,.164],M.service,.012)
   b.face([0,.606,.0293],1.074,.252,power(1.074,.252))
   for(const x of [-.451,.451]){
    b.box([x,.601,.048],[.044,.234,.039],indigo,.005)
    b.box([x,.601,.066],[.022,.143,.014],M.bright('#f3c67b',1.67,'standby'),.003)
   }
  }
  louver(b,[0,.323,.026],.844,.161,M.darkSteel,7)
  deck(b,id)
  crown(b,id)
  rear(b,id)
  tails(b,id)
 })
}
