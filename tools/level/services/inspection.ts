/** Auxiliary distribution room. Open outer access door, intact clear dead front. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {O,X,Z,bezier} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import * as I from '../instrument.ts'
import {rectifier} from './shelf.ts'
import {pair,navy,gun,satin,warm,brass,stud,hinge,boltBase,mountingSheet,trunkInsert,telltale} from './hardware.ts'

const grey=M.surface('#919a99',.488,.237,'enamel')
const door=M.surface('#728585',.536,.251,'serviceEnamel')
const rail=M.surface('#bab8b1',.357,.72,'zinc')
const gasket=M.surface('#32302e',.588,.012,'rubberBoot')
const greyDuct=M.surface('#85867d',.51,.031,'abs')
const relay=M.surface('#d1cab8',.434,.031,'toughCase')
const blue=M.surface('#496ead',.512,.016,'lead')
const amber=M.surface('#e3952b',.413,.036,'lead')
const burgundy=M.surface('#852e21',.446,.015,'lead')
const cores=[blue,blue,M.rubber,amber,burgundy,M.rubber]
const quarter=Math.PI/2
const opening=-1.294
const depth=.593

/** Closed comb raceways leave finger mouths before each terminal. */
function channel(b:Model,x:number,y:number,w:number,vertical=false){
 b.at([x,y,.034],0,()=>{
  b.box([0,0,.012],[w,.077,.024],greyDuct,.002)
  b.box([0,0,.026],[w+.002,.079,.004],navy,.001)
  b.box([0,0,.068],[w+.004,.082,.016],M.putty,.003)
  const n=Math.floor(w/.026)
  for(let i=0;i<n;i++)b.box([(.5+i-n*.5)*.026,0,.044],[.013,.081,.032],greyDuct)
 },0,vertical?quarter:0)
}
function bank(b:Model,y:number,row:number){
 b.at([0,y,.049],0,()=>{
  b.box(O,[.748,.033,.008],rail,.002)
  for(const s of pair){
   b.box([0,s*.016,.011],[.751,.007,.016],satin,.002)
   b.box([s*.365,0,.017],[.016,.054,.034],gun,.003)
   K.bolt(b,[.364*s,0,.036],.005)
  }
  const count=row===1?9:12
  const pitch=.666/count
  for(let j=0;j<count;j++){
   const x=(j+.5-.5*count)*pitch
   const side=j<count*.5?-1:1
   const h=row===1?.154:row===0?.123:.103
   const w=pitch-.0028
   const top=h*.5,bottom=-top
   b.box([x,0,.067],[w,h,.102],row===1?navy:relay,.003)
   b.box([x,0,.118],[w-.004,h*.612,.032],row===1?M.abs:warm,.002)
   for(const s of pair){
    const wire=cores[(j+2*row+(s===1?2:1))%cores.length]
    // The 29 interleaved fingers leave 13 mm slots, centred on half
    // pitches. Enter through one of those slots, below the snap-on lid.
    const target=(Math.floor((x+side*.008)/.026)+.5)*.026
    const a:Vec=[x,s*(top+.012),.073]
    const z=.029+.0018*Math.sin(j*1.593)
    const pts=bezier(a,[x,s*(top+.029),.077],[target,s*.103,z],[target,s*.121,z],9)
    pts.push(...bezier([target,s*.14,z],[target,s*.151,z],[target,s*.154,.024],[target,s*.154,.012],4))
    b.cable(pts,.0041,wire,8)
    b.cylinder([x,s*(top-.004),.068],[x,s*(top+.014),.0735],.0061,j%4?M.rubber:blue,10)
    b.cylinder([x,s*(top-.012),.116],[x,s*(top-.012),.12],.009,gun,8)
    b.disc([x,s*(top-.012),.1205],Z,.0059,satin,8)
    b.face([x,s*(top-.012),.1209],.007,.0018,gun)
   }
   if(row===1){
    b.box([x,.008,.143],[w-.014,.061,.017],gun,.002)
    b.face([x,.014,.152],w-.026,.023,M.vent)
    b.face([x,bottom+.047,.135],.023,.009,j===3?M.amber:M.pilot)
   }else{
    const on=(row+j*3)%13!==2
    b.box([x,0,.135],[.028,.043,.006],M.obsidian,.002)
    b.at([x,on?.01:-.01,.146],0,()=>b.box(O,[.033,.018,.021],row===0?navy:gun,.002),on?-.31:.31)
    b.face([x+.017,.016,.1344],.004,.008,on?M.seal:M.pilot)
   }
  }
 })
}

function inspectionBay(b:Model){
 b.box([0,1.204,.019],[1.011,1.834,.027],grey,.008)
 mountingSheet(b,[0,1.211,.033],.78,1.769)
 for(const s of pair){
  channel(b,s*.427,1.211,1.758,true)
  trunkInsert(b,[s*.427,1.211,.1104],.074,1.719)
  for(let j=0;j<5;j++)b.box([s*.427,.483+j*.369,.114],[.085,.012,.01],M.loomTape,.001)
  b.box([s*.493,1.211,.137],[.026,1.789,.238],navy,.003)
 }
 for(let k=0;k<4;k++)channel(b,0,.675+k*.329,.764)
 for(let k=0;k<3;k++)bank(b,.8395+k*.329,k)
 // Upper slots receive the feeder harness from the closed top compartment.
 b.box([0,1.839,.064],[.747,.26,.083],gun,.004)
 for(const s of pair)rectifier(b,[s*.171,1.834,.1055],s>0)
 for(const s of pair)b.box([0,1.839+s*.115,.111],[.732,.018,.021],rail,.002)
 for(let i=0;i<8;i++){
  const x=(i-3.5)*.086
  b.cylinder([x,1.92,.105],[x,1.92,.168],.024,gun,6)
  b.cylinder([x,1.92,.161],[x,1.92,.18],.018,cores[i%6],10)
  b.cable([[x,1.92,.173],[x,1.92,.21],[x,1.996,.224],[x*.95,2.093,.191],[x*.95,2.183,.191]],.011,cores[i%6],7,.039)
  b.box([x,1.754,.121],[.067,.034,.041],M.abs,.003)
  b.face([x,1.754,.143],.034,.018,i===1?I.ledOrange:M.pilot)
 }
 b.box([0,.465,.07],[.76,.219,.084],gun,.007)
 mountingSheet(b,[0,.465,.1125],.745,.203)
 for(const s of pair){
  b.box([0,.463+s*.049,.124],[.684,.035,.024],M.copper,.003)
  for(let i=0;i<7;i++){
   const x=(i-3)*.102,y=.463+s*.049
   b.face([x,y,.1363],.053,.03,M.photograph('copperLug','#f5e3ce',.334,.735))
   stud(b,[x,y,.1366],.01)
  }
 }
 // Retained sheet is spaced far enough out for each cable sweep.
 b.box([0,1.194,.274],[.996,1.877,.008],M.clear,.002)
 for(const s of pair){
  for(const y of [.331,1.216,2.041]){
   b.cylinder([.476*s,y,.045],[.476*s,y,.278],.012,rail,8)
   stud(b,[.476*s,y,.279],.009)
  }
 }
 b.box([0,2.14,.308],[.897,.055,.111],navy,.008)
 b.box([0,2.11,.302],[.861,.017,.069],M.bright('#fff5dd',3.6,'work'),.003)
 b.light([0,2.095,.317],[0,-1,-.22],'#ffefdb',3.29,[.827,.057],2.389,'work',X)
}

function outerDoor(b:Model,left:boolean){
 const width=1.068,sign=left?1:-1
 const x=sign*width*.5
 b.box([x,1.195,.007],[width,2.031,.042],grey,.008)
 for(const s of pair){
  b.box([x+.493*s,1.195,-.025],[.027,1.958,.025],gasket,.005)
  b.box([x,1.195+.975*s,-.023],[1,.026,.028],gasket,.004)
  b.box([x+.519*s,1.195,-.012],[.012,2.017,.032],rail,.002)
 }
 if(left){
  b.solid([x,1.195,.004],[1.072,2.064,.153])
  // The inside of the swung door shows the returns, plunge rods and earth lead.
  b.at([x,1.195,-.015],Math.PI,()=>{
   b.face([0,0,.0005],.967,1.91,M.photograph('steelDoor','#e2ebe4'))
   for(const s of pair){
    b.box([s*.334,0,.018],[.053,1.809,.036],rail,.004)
    b.box([s*.334,0,.036],[.023,1.781,.007],door,.002)
    for(let k=0;k<7;k++)K.bolt(b,[s*.334,(k-3)*.268,.042],.008)
    b.box([0,s*.731,.029],[.639,.064,.041],satin,.004)
    for(const t of pair)stud(b,[t*.287,s*.729,.05],.008)
   }
   b.cylinder([-.436,-.939,.027],[-.436,.939,.027],.009,satin,10)
   for(let i=0;i<5;i++)b.box([-.436,(i-2)*.452,.026],[.057,.029,.054],gun,.003)
   b.box([-.436,0,.033],[.074,.267,.059],gun,.009)
   b.cylinder([-.436,.011,.061],[-.436,.011,.082],.026,satin,6)
   b.cylinder([.397,-.742,.001],[.397,-.742,.028],.019,brass,8)
  })
 }else{
  b.face([x,1.16,.0286],1.044,1.935,M.photograph('gearDoor','#ecf1ed'))
  for(const y of [.546,1.873]){
   b.box([x,y,.033],[.816,.391,.039],navy,.008)
   K.grille(b,[x,y,.069],.746,.314,true)
   for(const s of pair)for(const t of pair)K.bolt(b,[x+s*.388,y+t*.17,.052],.008)
  }
  b.box([x,1.228,.039],[.632,.479,.034],gun,.007)
  I.meter(b,[x,1.278,.086],.538,4,.951)
  for(const j of [-1,0,1])telltale(b,[x+j*.159,1.056,.061],.021,j===-1?M.pilot:j?M.obsidian:I.ledOrange)
 }
 b.box([sign,1.195,.034],[.072,.302,.026],gasket,.009)
 b.box([sign,1.202,.053],[.051,.272,.028],gun,.007)
 b.cylinder([sign,1.302,.061],[sign,1.302,.088],.016,M.polished,12)
 b.face([sign,1.302,.0885],.004,.018,gasket)
 I.handle(b,[sign,1.167,.061],.183,.012)
}
function enclosure(b:Model){
 b.solid([0,1.123,.312],[2.214,2.246,.726])
 b.box([0,.094,.296],[2.198,.185,.583],navy,.009)
 b.box([0,.116,.582],[2.157,.099,.026],gun,.003)
 for(const s of pair){
  b.box([s*1.085,1.194,.293],[.052,2.071,depth],door,.006)
  b.box([s*1.054,1.194,.556],[.051,2.037,.049],satin,.004)
  b.box([0,1.198+s*1.018,.298],[2.164,.054,depth],grey,.006)
  b.box([0,1.198+s*.991,.552],[2.078,.052,.056],satin,.003)
  for(const y of [.34,.958,1.537,2.073]){
   b.at([s*1.067,y,.598],s<0?0:Math.PI,()=>hinge(b,O,.136,.012))
   b.cylinder([s*1.07,y-.071,.61],[s*1.07,y+.071,.61],.011,M.ferrule,10)
  }
  b.box([s*.554,1.192,-.017],[1.09,2.012,.04],door,.005)
  for(let j=0;j<3;j++)boltBase(b,s*(.188+j*.421),.191,.583,.013)
  b.at([s*1.069,0,.605],s<0?opening:0,()=>outerDoor(b,s<0))
 }
 b.box([0,1.181,.305],[.058,1.973,.586],navy,.007)
 b.at([-.541,0,.014],0,()=>inspectionBay(b))
 b.cylinder([-.985,.519,.55],[-.985,.519,.598],.023,brass,8)
 const end:Vec=[-1.069+.137*Math.cos(opening)-.04*Math.sin(opening),.453,.605-.137*Math.sin(opening)-.04*Math.cos(opening)]
 b.cable(bezier([-.985,.519,.595],[-.94,.371,.646],[-.939,.369,.702],end,12),.009,M.braid,8)
 for(const s of pair){
  const x=s*.949
  b.box([x,2.25,.212],[.278,.028,.379],gun,.004)
  for(const i of [-1,0,1]){
   const z=.214+.09*i
   b.cylinder([x,2.263,z],[x,2.31,z],.039,satin,8)
   b.cable([[x,2.287,z],[x,2.36,z],[1.312*s,2.373,z],[1.452*s,2.294,z],[1.593*s,2.294,z]],.023,i===0?M.braid:M.conduit,9,.077)
  }
 }
}
/** Front faces the cart. Cabinet lies wholly below the clerestory. */
export function inspection(b:Model){
 b.part('Plant / inspection',()=>b.at([20.779,0,2.482],-quarter,()=>enclosure(b)))
}
