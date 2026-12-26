import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {flex} from './fabrication.ts'
import {X,Z} from '../frame.ts'
import * as I from '../instrument.ts'
import {cords} from '../looms.ts'
import {cleat,breakout,enamel,nickel,slate,coal,blue,phosphor,sides,pin,grip,louver,skin,plinth} from './common.ts'
import {driveBank,faceFit,power} from './faces.ts'
import {magazine,picker} from './picker.ts'
import {seeded,type Vec} from '../../../shared/site.ts'

const oil=M.surface('#252526',.489,.223,'machineSatin')
const apron=M.surface('#5a777f',.537,.285,'servicemetal')
const W=5.327,D=1.281,H=2.557
/** Full mechanical enclosure; the cold aisle is behind interlocked panels.
 * Backplane connectors line up with drive, power and diagnostics looms. */
function pack(b:Model,x:number,i:number,north:boolean){
 const rng=seeded((north?577:941)+i*701)
 b.at([x,0,-.557],Math.PI,()=>{
  b.box([0,1.294,0],[.864,2.159,.102],apron,.009)
  b.box([0,1.263,.053],[.82,2.046,.032],M.rubber,.005)
  const open=(north?i===3:i===1)
  if(!open){
   b.box([0,1.252,.071],[.797,2.012,.045],i%3?M.patina:skin,.016)
   if(i===4){
    b.box([0,1.509,.094],[.785,1.408,.01],M.darkSteel,.004)
    b.face([0,1.509,.0994],.774,1.388,M.photograph('vaultPowerDoor','#e9e8de',.456,.408))
    louver(b,[0,.558,.104],.647,.241,slate,8)
    b.box([0,.316,.099],[.739,.088,.02],M.surface('#9c9b93',.564,.346,'serviceEnamel'),.003)
   }else b.face([0,1.242,.094],.774,1.94,M.portion(M.photograph('wallService',i%3?'#c0cbd0':'#e0ded5',.514,.263),.034+.071*i,.013,.581,.974))
   if(i!==4){
    louver(b,[0,.523,.102],.644,.31,apron,9)
    b.box([0,1.662,.094],[.644,.451,.029],slate,.009)
    if(i%3===1)driveBank(b,0,1.668,.109,.553,.404,6,i)
    else b.face([0,1.668,.109],.596,.404,i%3===2?power(.596,.404):faceFit(M.ports,.596,.404))
    for(const t of sides){
     b.box([t*.299,1.667,.118],[.037,.436,.023],nickel,.005)
     for(const y of [1.501,1.825])K.bolt(b,[t*.3,y,.131])
    }
    if(i%3!==1)for(let j=0;j<4;j++){
     const y=1.589+j*.055
     b.disc([-.163,y,.10947],Z,.0039,rng()>.21?M.status:phosphor,8)
    }
    b.box([0,2.096,.098],[.597,.147,.035],oil,.005)
    b.face([0,2.096,.116],.574,.117,M.meshWire)
    b.box([0,2.057,.119],[.602,.007,.019],M.darkSteel)
    b.box([0,2.118,.119],[.602,.007,.019],M.darkSteel)
   }
   b.box([.299,1.114,.1],[.092,.327,.025],slate,.006)
   b.box([.299,1.171,.123],[.043,.153,.042],nickel,.006)
   b.box([.299,1.169,.142],[.032,.139,.017],grip,.004)
   b.disc([.298,1.016,.11291],Z,.021,M.spun,14)
   b.face([.3,1.016,.11336],.004,.022,coal)
   for(const y of [.427,1.157,2.061]){
    b.box([-.39,y,.079],[.065,.118,.032],slate,.003)
    b.cylinder([-.392,y-.073,.105],[-.392,y+.075,.105],.0151,nickel,10)
    K.bolt(b,[-.369,y,.09538])
   }
  }else{
   // Access face removed. One power tray is pulled 62 mm beyond its rail.
   b.face([0,1.236,.071],.752,1.948,M.vent)
   for(let j=0;j<4;j++){
    const y=.545+.46*j,z=j===2?.156:.108
    b.box([0,y,z-.049],[.599,.453,.102],M.darkSteel,.007)
    if(j===2)driveBank(b,0,y,z+.003,.544,.427,7,j)
    else b.face([0,y,z+.003],.555,.427,j===0?power(.555,.427):faceFit(M.ports,.555,.427))
    for(const s of sides){
     b.box([s*.285,y,z+.012],[.021,.439,.037],M.lacquer,.004)
     if(j===2)b.at([s*.117,y+.2,z+.004],0,()=>I.handle(b,[0,0,0],.122,.007,nickel),0,Math.PI/2)
    }
   }
   for(const s of sides){
    const xx=s*.339
    b.box([xx,1.253,.113],[.053,1.947,.08],M.darkSteel,.005)
    b.box([s*.306,1.248,.136],[.014,1.798,.054],grip,.002)
    for(let i=0;i<4;i++){
     const z=i===2?.159:.111
     b.box([s*.211,.545+.46*i,z+.006],[.059,.442,.011],M.rubber,.002)
    }
    for(let j=0;j<26;j++){
     const y=.47+j*.062,u=s*(.205+.012*rng())
     const z=y>1.24&&y<1.693?.159:.111
     const color=cords[s>0?j%5?0:3:j%3?4:7]
     b.box([u,y,z+.014],[.035,.029,.01],nickel)
     b.box([u,y,z+.022],[.024,.019,.014],grip)
     b.cylinder([u,y,z+.019],[u,y,z+.046],.0089,color,7,false,.006)
     // On the pulled-out tray bring the whole termination in front
     // of the slide. The last arc approaches the ferrule normally.
     const d=y>1.235&&y<1.735?.21:.166
     b.box([.303*s,y-.031,(.156+d)/2],[.013,.018,d-.134],slate,.002)
     b.cylinder([.282*s,y-.031,d],[.303*s,y-.031,d],.0082,M.abs,10)
     b.cable(flex([u,y,z+.044],[u,y-.012,z+.131],[s*.245,y-.031,d],[s*.285,y-.031,d]),.005,color,7)
    }
    for(const y of [.381,.94,1.531,2.09]){
     b.box([xx,y,.1667],[.064,.024,.009],M.lacquer,.002)
     for(const t of sides)b.box([xx+t*.029,y,.156],[.004,.021,.018],nickel,.001)
    }
    b.box([xx,.237,.131],[.067,.043,.069],M.abs,.004)
    b.box([xx,2.205,.136],[.067,.031,.059],grip,.004)
    for(let j=0;j<6;j++){
     const k=xx+.00864*(j-2.5)
     b.cable([[k,.257,.158],[k,.51,.158],[k,1.237,.1585],[k,2.19,.158]],.004,cords[s>0?0:4],6)
    }
   }
   b.box([0,2.246,.097],[.733,.048,.114],nickel,.007)
   b.box([0,2.219,.128],[.588,.012,.036],M.bright('#dcf3ff',3.7,'work'),.004)
   b.light([0,2.206,.154],[0,-1,.01],'#e7fbff',5,[.54,.044],2,'work',X)
  }
 })
}
function end(b:Model,s:number,id:number){
 b.at([s*W*.5,0,0],s*Math.PI/2,()=>{
  b.box([0,1.271,0],[D,2.439,.08],slate,.012)
  b.box([0,1.334,.042],[D-.061,2.191,.032],enamel,.008)
  b.face([0,1.324,.0589],1.186,2.146,M.photograph('wallService','#e9e3d6',.517,.337))
  b.box([0,.699,.066],[1.213,.984,.042],blue,.008)
  louver(b,[0,.473,.094],1.045,.348,M.darkSteel,12)
  b.face([0,.901,.08748],1.076,.375,M.portion(M.photograph('wallGuard','#abb6bf'),.01,s===1?.121:.723,.98,.228))
  const left=s*id>0
  b.box([0,1.622,.078],[1.079,.678,.09],oil,.011)
  if(left){
   for(const t of sides)driveBank(b,t*.254,1.625,.125,.499,.626,11,t+2)
   b.box([0,1.625,.132],[.007,.637,.018],nickel,.001)
   for(const v of sides)b.box([0,1.625+.319*v,.135],[1.033,.013,.027],M.darkSteel,.003)
  }else{
   b.face([0,1.622,.126],1.016,.613,M.portion(M.photograph('vaultPowerDoor','#a9aaad',.42,.443),.013,.124,.974,.332))
   b.box([-.114,1.653,.151],[.658,.451,.061],apron,.009)
   I.meter(b,[-.114,1.664,.194],.569,id>0?3:8,1.12)
   for(let j=0;j<4;j++){
    const y=1.47+j*.107
    b.box([.339,y,.141],[.118,.082,.035],M.lacquer,.007)
    b.box([.339,y,.163],[.068,.044,.019],nickel,.006)
    b.face([.339,y,.173],.042,.008,j===1?phosphor:M.bright('#e0ebdb',1.89,'server'))
   }
  }
  for(const t of sides){
   const x=t*.567
   b.box([x,1.303,.078],[.04,2.311,.093],M.patina,.004)
   for(const y of [.331,.803,1.497,2.223])K.bolt(b,[x,y,.12487],.011)
   I.handle(b,[x,1.298,.127],.432,.013,pin)
   b.box([t*.282,2.224,.081],[.492,.334,.062],M.darkSteel,.007)
   b.face([t*.282,2.224,.1124],.478,.323,t<0?power(.478,.323):faceFit(M.ports,.478,.323))
  }
 })
}
export function library(b:Model,side:number){
 const north=side<0,yaw=north?0:Math.PI
 const x=-12.061,z=-6.6+side*3.011
 const id=north?'atlas-north':'atlas-south'
 const stock=new Uint16Array(12).fill(north?0:300)
 const occupied=new Int16Array(42*54).fill(-1)
 b.part('vaults/'+id,()=>b.at([x,0,z],yaw,()=>{
  // Keep the end handles, front door pulls and rear service packs
  // within their own spans so a walker can turn around each corner.
  b.solid([0,1.28,0],[W+.388,H,D+.008])
  b.solid([0,1.28,.694],[W,H,.144])
  b.solid([0,1.28,-.701],[W-.13,H,.173])
  plinth(b,W,D,0,blue)
  // The lower rail sits in a rebate in the toe box. The brushed
  // door channel in front hides the moving rollers' lower studs.
  b.box([0,.247,0],[W,.114,D],blue,.011)
  b.box([0,.342,-.213],[W,.102,.85],blue,.011)
  b.box([0,.342,.599],[W,.102,.083],blue,.008)
  b.box([0,2.441,0],[W,.231,D],blue,.016)
  b.box([0,1.291,-.367],[W,2.209,.421],oil,.009)
  for(let i=0;i<6;i++){
   const xx=(i-2.5)*.863
   const base=(north?131:213)+i
   magazine(b,[xx,1.319,-.009],base,[.02,.173,.03,.09,.043,.055][(base+3)%6],stock,occupied,i*7)
   pack(b,xx,i,north)
   b.box([xx,2.431,.631],[.845,.172,.062],enamel,.009)
   b.face([xx,2.435,.66243],.769,.114,M.meshWire)
   b.box([xx,.278,.633],[.849,.146,.059],M.darkSteel,.005)
   b.face([xx,.265,.664],.781,.098,power(.781,.098))
   for(const t of sides){
    K.bolt(b,[xx+t*.393,2.426,.66245],.008)
    b.box([xx+t*.387,.274,.676],[.025,.124,.035],grip,.002)
   }
   if(i===1||i===4){
    breakout(b,xx+.072,3.115,-.009,-.1275,8,.043)
    b.box([xx,2.559,-.249],[.453,.093,.264],nickel,.007)
    for(let j=0;j<8;j++){
     const u=xx+.043*(j-3.5)
     b.cylinder([u,2.595,-.254],[u,2.633,-.254],.021,M.darkSteel,6)
     // The last straight passes through the clamp and upper gland.
     const run:Vec[]=[[u,2.63,-.254],
      ...flex([u,2.687,-.254],[u,2.814,-.254],[u+.072,2.797,-.009],[u+.072,2.921,-.009],.00071),
      [u+.072,2.997,-.009]]
     b.cable(run,.012,cords[(i+j)%5],8)
     if(j===3)cleat(b,run.map(([x,y,z])=>[x+.0215,y,z]),2.951,.301,.012)
    }
   }
  }
  picker(b,id)
  for(const s of sides){
   end(b,s,side)
   b.box([s*2.598,1.322,.241],[.089,1.982,.781],M.darkSteel,.012)
   b.box([s*2.602,1.322,.63],[.112,2.096,.089],skin,.01)
  }
  for(let i=0;i<3;i++){
   const xx=(i-1)*1.717
   b.box([xx,2.294,.073],[1.66,.071,.235],slate,.008)
   b.box([xx,2.252,.104],[1.614,.018,.096],M.bright('#faffff',4.53,'work'),.005)
   b.light([xx,2.235,.127],[0,-1,-.23],'#eff9ff',12.6,[1.59,.078],2.59,'work',X)
   b.face([xx,1.338,.641],1.694,1.934,M.clear)
   for(const t of sides){
    const u=xx+.846*t
    b.box([u,1.335,.648],[.022,1.968,.045],nickel,.003)
    b.box([u-t*.014,1.335,.643],[.01,1.942,.03],M.rubber,.002)
    b.box([xx,1.34+t*.962,.64],[1.689,.049,.072],M.darkSteel,.005)
    b.box([xx+.799,1.328+t*.414,.661],[.097,.115,.036],blue,.005)
    K.bolt(b,[xx+.794,1.328+t*.456,.6794],.009,pin)
   }
   I.handle(b,[xx+.785,1.328,.679],.821,.015,nickel)
   for(const y of [.618,1.323,2.062]){
    b.box([xx-.817,y,.661],[.1,.14,.031],slate,.005)
    b.cylinder([xx-.835,y-.087,.678],[xx-.835,y+.087,.678],.017,nickel,12)
    K.bolt(b,[xx-.796,y,.677])
   }
  }
 }))
}
