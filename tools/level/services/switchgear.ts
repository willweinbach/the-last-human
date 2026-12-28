/** Each cubicle is a separately serviceable breaker, instrumentation or line bay. */
import {seeded,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,bezier} from '../frame.ts'
import * as M from '../material.ts'
import * as I from '../instrument.ts'
import * as K from '../sitekit.ts'
import {gun,satin,navy,scarlet,oxide,boltBase,pair,hinge,panelScrews,telltale} from './hardware.ts'
import {lineCard} from './contactors.ts'
import {cartridge} from './breakers.ts'
import {dial} from './standby.ts'

const enamel=M.surface('#a9b4b0',.48,.328,'servicemetal')
const paint=M.surface('#7d8681',.514,.171,'enamel')
const scribe=M.surface('#b4c1be',.512,.265,'serviceEnamel')
const phases=[M.surface('#963e2c',.386,.089,'lead'),M.surface('#326a74',.436,.1,'lead'),M.surface('#b4832c',.414,.09,'lead')]
const steel=M.surface('#70787b',.32,.762,'swirls')
const live=M.bright('#75c682',1.05,'server')
const amber=M.bright('#e0a149',.85,'server')
const darkAmber=M.surface('#694614',.38,.08,'optical')
const darkRed=M.surface('#572b28',.38,.08,'optical')
const plaque=M.surface('#24292b',.51,.24,'enamel')
const engraved='#dddcd2'
const meterBody=M.surface('#464d51',.455,.14,'abs')
const displaySeal=M.surface('#232827',.41,.12,'rubberBoot')
const lcd=M.bright('#9fab8c',.38,'server')
const lcdInk='#242f23'
const equipment=[
 'Main Incoming','Lighting Feeders','Bus Metering','Auxiliary Feeders','Pump Starters',
 'Reserve Isolator','Distribution Feeders','Fan Starters','Maintenance Isolator'
]
const feeders: Record<number, string[]> = {
 1: ['Hall West','Hall East','Operations','Intake','Shift Office','Archive','Compute','Service Aisle',
     'Plant Lights','West Exit','East Exit','Exterior','Signage','Reserve','Spare'],
 3: ['Ventilation','Drain Pump','Oil Cooler','Panel Heat','Door Motors','Charger','Dry Cooler',
     'Utility Rack','Service Outlets','Sump Pump','Pressure Unit','Air Handler','Reserve','Spare','Test Supply'],
 6: ['Dispatch','Archive','Compute A','Compute B','North Hall','Intake','Service Rack','Recorder',
     'Pump Bank','Cooling','UPS Room','Controls','Spare','Standby','Workshop']
}

function nameplate(b:Model,p:Vec,width:number,height:number,label:string,large=false){
 b.box([p[0],p[1],p[2]-.0015],[width,height,.003],plaque,.001)
 b.text([p[0],p[1],p[2]+.0004],width-.014,height*.62,label,engraved,large?'wide':'label')
}

function instrumentDoor(b:Model,n:number,kind:number){
 b.box([0,2.194,.029],[.893,.234,.026],navy,.004)
 panelScrews(b,[0,2.194,.042],.856,.199,.0042,satin)
 nameplate(b,[-.091,2.249,.043],.618,.061,equipment[n],true)
 nameplate(b,[.321,2.249,.043],.123,.061,`L-${String(n+1).padStart(2,'0')}`,true)
 const labels=kind===0?['Trip Supply','Trip Alarm']:kind===1?['Control Supply','Overload']:
  kind===2?['Meter Supply','Bus Monitor']:['Line Present','Interlock']
 const lenses=kind===2?[live,amber]:[live,kind===1?darkRed:darkAmber]
 for(const [i,label] of labels.entries()){
  const x=-.307+i*.356
  telltale(b,[x,2.156,.042],.0135,lenses[i])
  b.text([x+.153,2.156,.043],.24,.026,label,engraved,'label',0,'always','left')
 }
}

function isolator(b:Model,x:number,y:number,open:boolean){
 b.at([x,y,0],0,()=>{
  b.box([0,0,.021],[.239,.245,.018],M.rubber,.005)
  b.box([0,0,.037],[.224,.228,.021],M.ochre,.007)
  panelScrews(b,[0,0,.048],.189,.19,.0043,gun)
  b.text([0,.103,.048],.02,.019,'I','#161918','label')
  b.text([-.1,0,.048],.018,.019,'O','#161918','label')
  b.lathe([0,0,.045],[0,0,.069],[[0,.067],[.2,.069],[.75,.066],[1,.061]],gun,32)
  b.at([0,0,.064],0,()=>{
   b.lathe(O,[0,0,.027],[[0,.055],[.19,.056],[.82,.051],[1,.047]],oxide,32)
   b.box([0,.027,.031],[.047,.118,.034],scarlet,.009)
   b.box([0,.063,.044],[.043,.034,.016],scarlet,.005)
   b.face([0,.069,.0523],.012,.014,M.labelWhite)
   for(const side of pair)for(let j=0;j<4;j++)
    b.box([side*.021,-.007+j*.013,.036],[.007,.004,.018],oxide,.0014)
  },0,open?Math.PI/2:0)
 })
}
function breakers(b:Model,n:number){
 b.box([0,0,.008],[.842,1.111,.034],gun,.006)
 for(let j=0;j<5;j++){
  const y=(2-j)*.213
  b.box([0,y+.102,.029],[.807,.02,.012],steel,.0019)
  for(let i=0;i<3;i++){
   const x=(i-1)*.268
   const name=feeders[n][j*3+i]
   nameplate(b,[x,y+.102,.036],.242,.018,name)
   if(name==='Spare'){
    b.box([x,y,.027],[.244,.178,.016],navy,.004)
    panelScrews(b,[x,y,.036],.217,.15,.004,satin)
   }else cartridge(b,[x,y,.025],i,j,(i+j+n)%5===0,.91)
  }
 }
 for(const side of pair)b.box([side*.414,0,.033],[.011,1.088,.018],satin,.002)
}
function lineMonitor(b:Model){
 b.box([0,.253,.036],[.493,.33,.033],M.rubber,.007)
 b.box([0,.253,.06],[.48,.317,.034],meterBody,.011)
 const displayY=.278
 b.box([0,displayY,.077],[.408,.207,.009],displaySeal,.003)
 b.face([0,displayY,.082],.383,.184,lcd)
 b.text([-.073,.343,.0826],.197,.024,'Line Voltage',lcdInk,'label')
 b.text([.101,.343,.0826],.11,.021,'L1 – L2',lcdInk,'number')
 b.text([0,.282,.0826],.276,.066,'480 V',lcdInk,'number')
 b.text([0,.218,.0826],.279,.029,'60.0 Hz',lcdInk,'number')
 b.face([0,displayY,.0835],.386,.187,M.clear)
 for(const [i,legend] of ['Back','Up','Down','Enter'].entries()){
  const x=(i-1.5)*.089
  b.box([x,.133,.078],[.068,.031,.005],displaySeal,.002)
  b.box([x,.133,.082],[.057,.025,.008],M.abs,.002)
  b.text([x,.133,.0863],.05,.014,legend,engraved,'label')
 }
 for(const x of [-.218,.218])for(const y of [.111,.395])K.bolt(b,[x,y,.077],.005,satin)
}

function metering(b:Model){
 b.box([0,0,.008],[.816,1.132,.027],navy,.007)
 lineMonitor(b)
 dial(b,[-.189,-.18,.034],.118,'volts',-.53)
 dial(b,[.189,-.18,.034],.118,'volts',-.49)
 nameplate(b,[-.189,-.349,.026],.214,.035,'Main Bus')
 nameplate(b,[.189,-.349,.026],.214,.035,'Reserve Bus')
 telltale(b,[-.158,-.427,.027],.017,live)
 telltale(b,[.158,-.427,.027],.017,darkAmber)
 nameplate(b,[-.158,-.488,.026],.151,.031,'Line Ready')
 nameplate(b,[.158,-.488,.026],.151,.031,'Meter Fault')
 K.rivets(b,[0,0,.023],.766,1.071)
}
function panel(b:Model,n:number,kind:number){
 const rnd=seeded(n*12971+kind*3)
 const m=n===6?M.service:n%3===0?scribe:n%5===0?paint:enamel
 b.box([0,1.211,-.472],[1.044,2.302,.91],navy,.008)
 b.box([0,.068,-.464],[1.052,.136,1.014],gun,.009)
 const heel=M.photograph('kickWear',n%2?'#bcc2bf':'#aeb3b5',.498,.543)
 const offset=.632+.047*(n%4),mirrored=n%3!==0
 b.face([0,.071,.0437],1.029,.109,M.portion(heel,mirrored?.992:.008,offset,mirrored?-.984:.984,.185))
 b.box([0,2.398,-.465],[1.048,.09,.956],steel,.007)
 for(const sign of pair){
  b.box([sign*.498,1.248,-.019],[.036,2.227,.063],gun,.004)
  boltBase(b,sign*.461,.137,.006,.015)
 }
 b.box([0,.386,-.004],[.947,.484,.049],m,.008)
 K.grille(b,[0,.38,.036],.746,.314,true)
 b.box([0,1.334,-.003],[.947,1.376,.052],m,.009)
 b.box([0,2.19,-.003],[.947,.305,.052],m,.007)
 instrumentDoor(b,n,kind)
 for(const y of [.255,.532,.714,1.943,2.099,2.277])K.bolt(b,[.446,y,.025],.008,satin)
 for(const y of [.284,.904,1.64,2.192])hinge(b,[-.478,y,.024],.113,.009)
 b.at([0,1.375,.025],0,()=>{
  if(kind===0)breakers(b,n)
  if(kind===1)lineCard(b)
  if(kind===2)metering(b)
  if(kind===3){
   b.box([0,0,.017],[.833,1.139,.038],M.service,.005)
   b.face([0,0,.037],.828,1.119,M.photograph('gearDoor'))
   isolator(b,0,.094,n===5)
   K.grille(b,[0,.397,.053],.621,.141)
   K.grille(b,[0,-.372,.053],.621,.18)
   const open=n===5
   for(const [side,label] of [[-1,'Open'],[1,'Closed']] as const){
    const x=side*.249
    telltale(b,[x,.089,.038],.021,side===1?(open?darkRed:live):(open?amber:darkAmber))
    nameplate(b,[x,.035,.039],.151,.031,label)
   }
   nameplate(b,[0,-.092,.038],.264,.041,'Rotary Disconnect')
   K.rivets(b,[0,0,.038],.794,1.102)
  }
 })
 I.handle(b,[.442,1.237,.043],.245,.009)
 // The common ladder already has a full lower course of cables. Keep each
 // riser in its own lane to the underside of a five-port take-off box.
 for(const side of pair){
  const a=.281*side,dx=a+side*(rnd()-.5)*.015
  b.box([a,2.451,-.407],[.348,.032,.224],gun,.004)
  b.box([dx,3.258,-.243],[.227,.121,.383],navy,.009)
  b.box([dx,3.301,-.243],[.232,.014,.388],satin,.002)
  b.box([dx,3.197,-.243],[.193,.014,.345],M.patina,.002)
  for(const s of pair){
   b.box([dx,3.328,-.243+s*.175],[.159,.064,.027],gun,.003)
   for(const t of pair)b.cylinder([dx+t*.077,3.183,-.243+s*.147],[dx+t*.077,3.191,-.243+s*.147],.007,gun,6)
  }
  for(let i=0;i<5;i++){
   const v=i-2,x=a+v*.06,z=-.404+.024*v
   const u=dx+.023*v,w=-.243+.059*v
   b.cylinder([x,2.454,z],[x,2.52,z],.029,satin,6)
   b.cylinder([x,2.52,z],[x,2.529,z],.026,M.rubber,16)
   b.cylinder([x,2.529,z],[x,2.548,z],.0235,phases[i%3],12,false)
   b.cylinder([u,3.149,w],[u,3.192,w],.028,gun,6)
   b.cylinder([u,3.142,w],[u,3.154,w],.024,phases[i%3],12)
   const bend=.148+rnd()*.025
   const points=bezier([x,2.544,z],[x,2.854+bend,z],[u,3.08-bend,w],[u,3.147,w],12)
   b.cable(points,.021,i===2?phases[n%3]:M.conduit,10)
  }
 }
}
export function switchgear(b:Model,p:Vec,yaw:number,types:number[],prefix:string){
 const width=types.length*1.054
 b.part('Plant / '+prefix+' line',()=>b.at(p,yaw,()=>{
  b.solid([0,1.212,-.398],[width,2.424,1.059])
  for(let i=0;i<types.length;i++)b.at([(i-(types.length-1)/2)*1.054,0,0],0,()=>panel(b,i,types[i]))
  for(const side of pair){
   b.at([side*(width*.5-.001),1.228,-.471],side*Math.PI/2,()=>{
    b.box(O,[.907,2.236,.024],enamel,.006)
    b.face([0,0,.013],.887,2.216,M.photograph('steelDoor'))
    K.grille(b,[0,-.71,.028],.667,.44)
    K.grille(b,[0,.718,.028],.667,.327)
    K.rivets(b,[0,0,.013],.843,2.163)
   })
  }
  b.top([0,.003,.707],width+.113,1.105,M.walkmat)
  for(const sign of pair)b.top([0,.004,.707+sign*.535],width+.115,.039,K.line)
 }))
}
