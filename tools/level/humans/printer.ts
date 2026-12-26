/** Desktop monochrome laser. The size of the paper, rather than the cabinet,
 * sets the spacing of the guides, roller shafts and nested delivery trays.
 * Coordinates are relative to the desk with output in +Z. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {O,Z,bezier} from '../frame.ts'
import {fabric,mould,tray} from './shape.ts'
import {push} from './switches.ts'
import {grommet,gunmetal} from './furniture.ts'
import {paper,form} from './traces.ts'

const resin=M.surface('#f3eee8',.494,.031,'printerResin')
const grey=M.surface('#928f85',.513,.06,'abs',5.8)
const black=M.surface('#302d2a',.523,.057,'abs',6.05)
const shell=M.photograph('printerShell','#fffdf8',.531,.042)
const unit=.00064
const px=(u:number)=>(u-320)*unit,py=(v:number)=>.252-v*unit
const swatch=(l:number,t:number,r:number,d:number)=>M.portion(shell,l/640,t/360,(r-l)/640,(d-t)/360)
function panel(b:Model,l:number,t:number,r:number,d:number,z:number){
 b.face([px((l+r)*.5),py((t+d)*.5),z],(r-l)*unit,(d-t)*unit,swatch(l,t,r,d))
}

function engine(b:Model){
 for(const s of [-1,1])for(const d of [-1,1])b.lathe([s*.163,0,d*.155],[s*.163,.018,d*.155],[[0,.014],[.52,.0155],[1,.016]],M.rubber,12)
 mould(b,[[.009,.358,.359],[.013,.372,.371],[.021,.395,.387],[.025,.399,.389]],black,28,.156)
 // Closed front of cassette wraps round the chassis, with a recessed pull.
 mould(b,[[.021,.398,.367,0,-.017],[.026,.408,.378,0,-.017],[.087,.41,.378,0,-.017],[.091,.402,.375,0,-.017]],resin,36,.093)
 b.box([0,.055,.169],[.389,.068,.013],black,.003)
 b.box([0,.0423,.184],[.381,.041,.023],resin,.002)
 b.box([0,.0838,.184],[.381,.009,.023],resin,.002)
 for(const s of [-1,1]){
  b.box([s*.198,.064,.155],[.014,.086,.078],resin,.004)
  b.box([s*.1333,.071,.183],[.114,.018,.025],resin,.002)
  panel(b,s<0?22:439,272,s<0?201:618,297,.19591)
  panel(b,s<0?3:621,254,s<0?19:637,356,.19445)
 }
 panel(b,23,297,617,357,.1959)
 panel(b,23,255,617,272,.1959)
 panel(b,201,272,439,297,.1759)
 b.box([0,.0787,.191],[.151,.003,.012],grey,.0011)
 b.box([0,.064,.184],[.151,.002,.022],grey,.0007)
 // The shell narrows towards the tray. The throat passes fully beneath
 // the scanner. Slits reveal a dark duct under the outer louvres.
 mould(b,[[.088,.403,.243,0,-.084],[.092,.410,.248,0,-.084],[.178,.409,.248,0,-.084],[.193,.401,.245,0,-.084]],resin,32,.122)
 b.box([0,.0985,.115],[.398,.019,.16],resin,.003)
 panel(b,8,227,632,252,.19552)
 for(const s of [-1,1]){
  b.box([s*.187,.144,.109],[.035,.106,.171],resin,.006)
  panel(b,s<0?4:588,151,s<0?52:636,227,.1949)
  b.at([s*.205,.144,-.078],s*Math.PI/2,()=>{
   b.box([0,0,0],[.155,.066,.004],grey,.0016)
   b.face([0,0,.0022],.145,.057,M.meshWire)
   for(let i=0;i<22;i++)b.at([(i-10.5)*.00659,0,.003],-.41,()=>b.box(O,[.0035,.058,.006],resin,.001))
   for(const x of [-.076,.076])b.box([x,0,.0027],[.006,.064,.004],resin,.001)
   for(const x of [-.1,.109])b.disc([x,.011,.0004],Z,.002,M.patina,8)
  })
 }
 // Recessed power inlet with strain relief and a separate rear door.
 b.at([0,.108,-.208],Math.PI,()=>{
  b.box([0,.025,0],[.275,.096,.009],grey,.004)
  b.box([0,.024,.004],[.269,.089,.009],resin,.004)
  b.box([0,.057,.009],[.107,.009,.006],grey,.002)
  for(const x of [-.096,.096])b.cylinder([x-.027,-.018,.007],[x+.027,-.018,.007],.007,M.iron,10)
  b.box([-.124,-.043,-.002],[.059,.026,.012],black,.002)
  b.box([-.124,-.043,.013],[.031,.019,.027],M.rubber,.004)
  b.cylinder([-.124,-.043,.025],[-.124,-.043,.043],.008,M.rubber,10,true,.005)
 })
 b.cable(bezier([.124,.065,-.249],[.124,.065,-.318],[.188,.056,-.305],[.202,.003,-.305],14),.005,M.rubber,8)
 grommet(b,[.202,0,-.305])
}

function outfeed(b:Model){
 // Black throat, six sprung roller pairs and a shaft behind the paper.
 b.box([0,.134,.047],[.34,.057,.021],black,.003)
 b.face([0,.124,.0579],.252,.049,M.photograph('paperFeed','#cfcbc4',.631,.091))
 for(const y of [.111,.13]){
  b.cylinder([-.168,y,.073],[.168,y,.073],.003,M.iron,10)
  for(const center of [74,176,266,365,457,560]){
   const x=unit*(center-320)*.615
   b.cylinder([x-.0105,y,.073],[x+.0105,y,.073],.0092,M.rubber,16)
   b.cylinder([x-.012,y,.073],[x-.0105,y,.073],.007,grey,10)
   b.cylinder([x+.0105,y,.073],[x+.012,y,.073],.007,grey,10)
   if(y>.12)b.box([x,.147,.065],[.031,.019,.038],black,.002)
  }
 }
 // Two nested stages meet on a pivot. Leave a visible gutter along each
 // side of the sheet and a cavity behind it under the flatbed.
 b.box([0,.111,.142],[.333,.008,.116],grey,.003)
 for(const s of [-1,1]){
  b.box([s*.143,.116,.141],[.038,.006,.111],resin,.002)
  b.box([s*.123,.113,.141],[.005,.012,.12],black,.0015)
  b.cylinder([s*.115,.114,.19],[s*.128,.114,.19],.006,M.iron,10)
 }
 b.at([0,.1124,.185],0,()=>{
  tray(b,[[-.005,.224,.118,0,.047],[-.002,.233,.125,0,.047],[.002,.236,.128,0,.047],[.004,.232,.126,0,.047]],grey,10,.186)
  for(const s of [-1,1])b.box([s*.114,.005,.047],[.004,.004,.112],resin,.001)
  mould(b,[[-.003,.185,.099,0,.13],[.001,.19,.102,0,.13],[.0038,.185,.1,0,.13]],resin,24,.258)
  for(const x of [-.08,-.04,0,.04,.08])b.box([x,.004,.14],[.002,.001,.062],grey,.00045)
  b.cylinder([-.054,.004,.175],[.054,.004,.175],.0038,gunmetal,12)
  b.at([0,.004,.175],0,()=>{
   mould(b,[[-.001,.089,.023,0,.01],[.0005,.091,.023,0,.01],[.002,.086,.022,0,.01]],grey,20,.324)
  },-1.04)
 },-.105)
 // A single sheet is emerging. The entry is captured between both drums.
 // The center settles on the first tray while the far corner peels upward.
 const page=(u:number,v:number):Vec=>{
  const z=.349-.279*v,edge=(1-v)**9
  const y=.11695+.105*Math.max(0,z-.184)+.00362*v**5+.0046*edge*u**3+.00052*Math.sin(u*7.2)*(1-v)
  return [(u-.5)*.215+.0019*(1-v),y,z]
 }
 fabric(b,12,22,page,form(0))
 fabric(b,12,22,(u,v)=>{const [x,y,z]=page(u,v);return [x,y-.00028,z]},paper,false,true)
 fabric(b,12,1,(u,v)=>{const [x,y,z]=page(u,0);return [x,y-.00028*(1-v),z]},paper)
}

function scanner(b:Model){
 mould(b,[[.153,.381,.135,0,.113],[.159,.404,.153,0,.113],[.201,.411,.162,0,.112],[.209,.408,.162,0,.112]],grey,32,.13)
 mould(b,[[.185,.408,.389],[.191,.416,.405],[.205,.421,.409],[.211,.417,.403]],resin,32,.102)
 // Tilt the whole keypad toward standing eye height. Notch in the housing
 // above it is open underneath the hinged scanner lid.
 b.at([0,.184,.212],0,()=>{
  b.box([0,0,-.012],[.408,.059,.038],resin,.007)
  b.face([0,0,.00735],.396,.055,swatch(10,64,630,149))
  b.box([px(104),.004,.008],[.059,.029,.004],black,.002)
  // The idle reflective LCD and its inset gasket come from the same
  // scanner fascia as the adjacent buttons. Only the ready LED is lit.
  const lcd={...swatch(62,81,147,118),rough:.284,metal:.083}
  b.face([px(104),.004,.0102],.054,.024,lcd)
  b.disc([px(171),.016,.008],Z,.0017,M.pilot,12)
  for(const u of [173,200,226]){
   push(b,[px(u),-.0003,.009],[.011,.0076,.004],.00194,.00081,grey,{
    sides:4,rolls:3,draft:.00012,photo:swatch(u-7,102,u+7,112)
   })
  }
 },-.322)
 b.box([0,.217,-.012],[.411,.013,.375],grey,.004)
 b.box([0,.216,.188],[.129,.012,.044],black,.003)
 b.box([0,.214,.202],[.131,.005,.024],grey,.002)
 for(const s of [-1,1]){
  b.box([s*.127,.217,.185],[.153,.014,.064],resin,.004)
  panel(b,s<0?8:399,45,s<0?241:632,61,.2174)
  b.cylinder([s*.175,.222,-.189],[s*.175,.222,-.208],.016,black,14)
  b.box([s*.175,.225,-.194],[.048,.044,.024],grey,.003)
  b.cylinder([s*.175-.022,.232,-.206],[s*.175+.022,.232,-.206],.008,M.iron,12)
 }
 b.box([0,.224,0],[.392,.003,.377],black,.001)
 tray(b,[[.2248,.407,.405,0,.008],[.228,.414,.411,0,.008],[.246,.413,.41,0,.008],[.251,.397,.39,0,.008]],resin,16,.083)
 panel(b,15,4,625,41,.214)
}

function feeder(b:Model){
 // An asymmetric D-shaped document loop on the left. The upper tray
 // rises towards the right above the return path. The side guides slide
 // over a rack set into the tray with room between them for a 216 mm page.
 b.at([0,.25,-.019],0,()=>{
  tray(b,[[0,.378,.305],[.005,.388,.313],[.012,.377,.304],[.016,.347,.285]],resin,14,.215)
  mould(b,[[.011,.141,.287,-.12],[.027,.158,.306,-.114],[.036,.155,.308,-.114],[.038,.149,.307,-.114]],grey,32,.211)
  b.box([-.058,.037,0],[.048,.036,.259],black,.006)
  mould(b,[[.039,.144,.304,-.119],[.045,.149,.308,-.119],[.067,.141,.303,-.115],[.078,.109,.291,-.11],[.081,.079,.277,-.108]],{...resin,repeat:1.055},40,.248)
  for(const s of [-1,1]){
   b.box([-.11,.037,s*.141],[.103,.009,.018],grey,.004)
   b.cylinder([-.168,.046,s*.148],[-.168,.046,s*.154],.009,grey,16)
   b.disc([-.168,.046,s*.1544],[0,0,s],.0035,M.iron,8)
  }
  b.cylinder([-.031,.054,-.125],[-.031,.054,.125],.004,M.iron,12)
  for(const z of [-.079,0,.079])b.cylinder([-.031,.054,z-.013],[-.031,.054,z+.013],.009,M.rubber,14)
  b.at([-.042,.041,0],0,()=>{
   tray(b,[[-.005,.193,.252,.09],[-.002,.206,.26,.09],[.001,.207,.258,.09],[.003,.2,.253,.09]],grey,16,.26)
   b.box([.049,.003,0],[.009,.001,.241],black)
   for(let j=0;j<5;j++)b.box([.094,.004,(j-2)*.041],[.166,.0016,.0019],resin,.00064)
   for(const s of [-1,1]){
    const z=s*.112
    b.box([.06,.005,z],[.072,.004,.014],black,.0018)
    mould(b,[[.006,.074,.006,.06,z],[.021,.068,.006,.056,z],[.027,.045,.006,.053,z],[.029,.03,.004,.05,z]],resin,16,.33)
    for(let j=0;j<4;j++)b.box([.048+.004*j,.018,z+s*.003],[.0015,.014,.0015],grey,.0007)
   }
   b.cylinder([.17,.002,-.067],[.17,.002,.067],.0032,M.iron,8)
   tray(b,[[0,.087,.131,.205],[.003,.094,.137,.205],[.005,.089,.134,.205]],resin,10,.4)
  },0,.183)
  b.cylinder([.15,.016,-.066],[.15,.016,.066],.0038,grey,12)
  b.at([.15,.016,0],0,()=>{
   mould(b,[[-.001,.059,.118,.028],[.001,.067,.126,.028],[.003,.065,.121,.028]],grey,18,.379)
  },0,.413)
 })
}
export function printer(b:Model,p:Vec,yaw=0){
 b.at(p,yaw,()=>{
  engine(b)
  outfeed(b)
  scanner(b)
  feeder(b)
 })
}
