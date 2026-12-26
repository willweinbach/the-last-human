/** Noninteractive working desks, cable distribution and acoustic separation.
 * The caller and radio remain the only machines on the direct entrance axes. */
import type {Model} from '../geometry.ts'
import {type Vec,seeded} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {Z,O,X,bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {desk,top,gunmetal,blue,slate,chair,felt} from './furniture.ts'
import {rolled} from './shape.ts'
import {telephone,mic} from './voice.ts'
import {display,keyboard,mouse,lamp} from './terminal.ts'
import {coffee,pen,stack,pencilCup,green,flask,china,coral,credentials,souvenir} from './traces.ts'

const denim=M.surface('#526674',.76,.01,'chair')
const oxblood=M.surface('#66352b',.674,.014,'textileSeat')
const cord=M.surface('#393532',.54,.048,'lead')
const wool=M.surface('#626565',.859,.03,'chair')
const rye=M.surface('#82765e',.84,.026,'chair')
const filing=M.surface('#3c4548',.478,.268,'enamel')
const cableBlue=M.surface('#234774',.527,.078,'lead')
const cableWhite=M.surface('#bcbfb1',.594,.027,'lead')

/** Raised tack panels with an open lower raceway. Use pressure-fit
 * brackets at the ends of each panel, plus a clear return-air gap. */
export function screen(b:Model,p:Vec,yaw:number,w:number,h:number,m:M.Paint,twoSided=true){
 b.at(p,yaw,()=>{
  const bottom=.242
  b.block([0,(h+bottom)/2,0],[w,h-bottom,.061],gunmetal,.007)
  // The horizontal raceway lips and mounting tabs sit outside the core.
  b.solid([0,.69,0],[w,.218,.14],'trim')
  for(const d of twoSided?[1,-1]:[1])b.at(O,d<0?Math.PI:0,()=>{
   b.box([0,(.837+h)/2,.036],[w-.037,h-.858,.029],M.surface(m.color,.871,.013,'cubicleWeave'),.008)
   b.box([0,.554,.035],[w-.034,.552,.019],filing,.003)
   b.box([0,.753,.045],[w-.016,.066,.039],M.darkSteel,.003)
   b.box([0,.79,.061],[w-.012,.008,.016],M.patina,.002)
   b.box([0,.697,.054],[w-.042,.011,.02],M.rubber)
   for(const side of [-1,1]){
    const x=(w/2-.061)*side
    b.box([x,.687,.057],[.042,.159,.017],M.ferrule,.003)
    K.bolt(b,[x,.621,.066],.006)
    K.bolt(b,[x,.733,.066],.006)
    b.box([x,.49,.044],[.062,.034,.021],M.abs,.002)
   }
  })
  b.box([0,h,.001],[w+.007,.018,.112],M.patina,.003)
  for(const s of [-1,1]){
   const x=s*(w*.5-.01)
   b.box([x,h/2,0],[.031,h,.102],gunmetal,.005)
   b.box([x,.018,0],[.097,.036,.216],M.patina,.006)
   b.box([x,.067,0],[.047,.083,.126],M.darkSteel,.003)
  }
 })
}
/** Power and comms from ladder to the floor grommet, inside a two-part
 * service pole with visible patch loops at both ends. */
export function column(b:Model,p:Vec,yaw:number,h:number,tint=M.patina){
 b.at(p,yaw,()=>{
  b.block([0,h*.5,0],[.162,h,.124],gunmetal,.004)
  for(const side of [-1,1]){
   b.box([side*.082,h*.5,0],[.019,h-.025,.134],tint,.003)
   b.box([side*.051,h*.5,.066],[.007,h-.027,.012],M.ferrule,.002)
  }
  b.box([0,.061,0],[.218,.122,.18],tint,.006)
  b.box([0,h-.087,0],[.217,.161,.175],M.darkSteel,.007)
  for(const d of [1,-1])b.at(O,d===-1?Math.PI:0,()=>{
   rolled(b,[0,h*.494,.062],[.126,h-.387,.012],tint,.003)
   for(const y of [.21,.628,h-.271]){
    b.box([0,y,.067],[.134,.077,.014],gunmetal,.002)
    b.box([0,y,.074],[.116,.059,.013],M.iron,.002)
    for(const s of [-1,1])K.bolt(b,[s*.055,y,.082],.0046)
   }
  })
  for(let j=0;j<4;j++){
   const x=(j-1.5)*.028
   b.box([x,h-.269,.084],[.021,.031,.012],M.abs)
   b.cable([[x,h-.269,.083],[x,h-.269,.142],[x,h-.174,.159],[x,h+.056,.174],[x+.041,h+.071,.108],[x+.147,h+.043,-.073]],.009,[cableWhite,cableBlue,cord,M.conduit][j],7,.042)
   b.box([x,.622,.08],[.018,.027,.024],M.abs)
   b.cable(bezier([x,.622,.092],[x,.595,.15],[x-.029,.245,.139],[x,.017,.123],13),.0058,j%2?cord:cableBlue,6)
  }
  b.box([0,.012,.106],[.186,.023,.087],gunmetal,.004)
  for(const y of [.32,.507])b.box([0,y,.128],[.119,.018,.037],M.loomTape,.004)
 })
}

function cpu(b:Model,p:Vec,variant:number){
 b.at(p,0,()=>{
  for(const i of [-1,1])for(const k of [-1,1])b.cylinder([i*.073,0,k*.139],[i*.073,.029,k*.139],.017,M.rubber,8)
  b.block([0,.235,0],[.188,.428,.383],filing,.006)
  // A front mask wraps around the perforated intake. The spring tabs
  // grip the stamped chassis behind it. Both removable sides have a lip.
  b.box([0,.239,.193],[.183,.4,.018],M.abs,.004)
  b.face([0,.16,.20235],.159,.221,M.meshWire)
  for(const s of [-1,1]){
   b.box([s*.083,.163,.205],[.014,.242,.021],gunmetal,.0035)
   b.box([s*.074,.16,.205],[.005,.227,.009],M.rubber,.001)
   b.box([0,.162+s*.117,.205],[.157,.014,.023],gunmetal,.003)
   b.at([s*.094,.225,0],s*Math.PI/2,()=>{
    b.box([0,.01,0],[.359,.404,.0022],M.darkSteel,.0007)
    b.box([0,.01,.001],[.354,.398,.0023],filing,.0008)
    b.face([-.021,.01,.00253],.22,.207,M.vent)
    b.box([.126,.123,.003],[.035,.058,.004],M.iron,.0018)
    for(let j=0;j<7;j++)b.box([-.117+.031*j,-.123,.003],[.023,.013,.003],M.abs,.001)
    for(const c of [-.163,.163])domeScrew(b,[s*.166,c+.01,.0022],.0037,c)
   })
  }
  for(let j=0;j<3;j++){
   const v=.39-.029*j
   b.box([0,v,.204],[.168,.028,.009],M.rubber,.001)
   b.box([0,v,.208],[.164,.024,.006],gunmetal,.001)
   if(!j){
    b.box([-.007,v+.002,.2116],[.134,.0027,.002],M.vent,.0006)
    b.box([.065,v-.005,.212],[.013,.005,.003],M.abs,.001)
   }
  }
  b.cylinder([.041,.294,.202],[.041,.294,.21],.013,M.ferrule,14)
  b.disc([.041,.294,.2103],Z,.008,variant%2?M.pilot:M.status,14)
  for(let i=0;i<3;i++){
   const x=-.055+.021*i
   b.box([x,.294,.203],[.016,.008,.003],M.ferrule,.001)
   b.box([x,.294,.204],[.014,.006,.002],M.rubber)
   b.box([x,.293,.205],[.012,.0014,.001],i===2?blue:M.patina)
  }
  b.at([0,.25,-.193],Math.PI,()=>{
   const w=.177,h=.266,y=.041
   const X=(px:number)=>w*(px/426-.5),Y=(px:number)=>y+h*(.5-px/640)
   b.box([0,y,-.001],[w+.004,h+.004,.006],M.patina,.002)
   const rear=M.photograph('deskRear','#eaeae9',.557,.641)
   b.face([0,y,.0022],w,h,rear)
   // Match the pressed rib and retaining tab of each removable expansion
   // cover to the edges in the original photograph. The relief catches
   // grazing light and the separate slot folds back into the return.
   for(const v of [372,416,461,505]){
    b.box([X(173),Y(v),.0028],[.134,.016,.0021],M.iron,.0007)
    b.face([X(173),Y(v),.004],.132,.015,M.portion(rear,14/426,(v-18)/640,.132/w,.015/h))
    b.box([X(204),Y(v),.0043],[.111,.011,.0018],M.patina,.00051)
    b.face([X(204),Y(v),.00535],.109,.0099,M.portion(rear,73/426,(v-12)/640,.109/w,.0099/h))
    b.box([X(361),Y(v),.004],[.012,.012,.004],M.iron,.0009)
   }
   for(const x of [X(165),X(382)])for(const cy of [Y(49),Y(284)]){
    b.cylinder([x,cy,.002],[x,cy,.0038],.005,M.iron,10)
    domeScrew(b,[x,cy,.0038],.0038,x)
   }
   b.box([0,-.155,-.0013],[.167,.104,.0054],gunmetal,.0018)
   b.face([0,-.155,.00178],.161,.098,M.vent)
   for(const x of [-.082,.082])for(const cy of [Y(15),Y(623)])domeScrew(b,[x,cy,.0024],.0034)
   const ports=[[106,582,.027,.022],[78,153,.024,.012],[67,262,.013,.014],[53,101,.006,.014]]
   for(const [j,[u,v,w1,h1]] of ports.entries()){
    const x=X(u),cy=Y(v)
    b.box([x,cy,.014],[w1,h1,.029],j===1?blue:M.rubber,.002)
    const jacket=j===1?blue:M.rubber
    if(j===1)for(const s of [-1,1]){
     // Captive jack screws sit at 24.99 mm centres.
     const dx=x+s*.012495
     b.cylinder([dx,cy,.002],[dx,cy,.009],.0034,M.iron,6)
     b.cylinder([dx,cy,.008],[dx,cy,.026],.0029,jacket,10)
     b.cylinder([dx,cy,.025],[dx,cy,.032],.00335,M.ferrule,10)
    }
    b.cylinder([x,cy,.026],[x,cy,.042],.0058,jacket,9,true,.0043)
    for(let l=0;l<3;l++)b.cylinder([x,cy,.031+.004*l],[x,cy,.0324+.004*l],.0063-.00039*l,jacket,9,false)
    // Each lead turns behind the tower, then enters its own strain sleeve
    // under the desk basket. The cable carrier moves clear on the right.
    const slot=[-.025,-.053,-.039,-.067][j]
    b.cable(bezier([x,cy,.04],[x,cy,.127+j*.006],[slot,.193,.151],[slot,.318,.156],15),.0037,[M.rubber,cord,cableBlue,cord][j],7)
    b.cylinder([slot,.304,.1555],[slot,.32,.156],.0059,M.rubber,9)
    b.cylinder([slot,.314,.156],[slot,.319,.156],.0067,M.patina,9)
   }
  })
 })
}

type Position={p:Vec;yaw:number;width:number;number:number;drift:number;angle:number;feed:number;second?:number;wires?:boolean}
function working(b:Model,o:Position){
 const {p,yaw,width:w,number:i,drift,angle,feed,second}=o
 const ops=b.room==='ops'
 const rand=seeded(113*i)
 const ext=w/2
 b.part((ops?'dispatch':'office')+'/position '+i,()=>b.at(p,yaw,()=>{
  desk(b,w,ops,ops&&i%2?0:i%2?1:-1)
  const dual=second!==undefined
  const h=1.085+.024*(i%4)
  display(b,[dual?-.317:.017,h,-.053],dual?.137:.07-rand()*.147,.552,feed,-.079,.941)
  if(dual)display(b,[.307,h-.016,-.038],-.166,.549,second,-.118,1.036)
  const offset=(rand()-.62)*.24
  keyboard(b,[offset,top,.319],rand()*.217-.091,i%3===0,false)
  mouse(b,[offset+(i===9?.349:.328),top,.319],rand()*.292-.288,i%3===2,i%2===1?3:0)
  if(i%2===0){
   cpu(b,[ext-.438,0,-.016],i)
   // Inspection strip fitted under the tray behind the tower. Its small
   // shield hides the source above normal knee height, leaving the leads lit.
   b.at([ext-.502,.561,-.418],0,()=>{
    b.box(O,[.376,.017,.029],gunmetal,.002)
    b.box([0,-.007,.014],[.371,.018,.004],M.darkSteel,.001)
    b.box([0,-.009,-.002],[.344,.006,.016],M.bright('#f3e2ce',.84,'work'),.002)
    for(const side of [-1,1])b.box([side*.181,-.002,0],[.015,.024,.032],M.abs,.003)
    b.cable(bezier([-.183,0,0],[-.211,0,0],[-.229,-.007,.017],[-.237,.013,.019],9),.0032,M.rubber,7)
    b.cylinder([-.237,.003,.019],[-.237,.01,.019],.006,M.abs,8)
    b.light([0,-.015,0],[0,-.834,.551],'#e6eafd',.44,[.342,.021],.831,'work',X)
   })
  }
  if(ops||i===2){
   if(i%2===0)telephone(b,[-ext+.232,top,.157],.14+rand()*.28,false,i===2)
   else mic(b,[-ext+.226,top,.235],.23)
  }
  if(i===3||i===6||i===9){
   lamp(b,[ext-.159,top,-.203],-.886,ops?filing:green,3.86)
  }else pencilCup(b,[ext-.176,top,-.093])
  if(i===8||i===2||i===5)flask(b,[ext-.13,top,.367],i===8?M.darkSteel:green)
  else coffee(b,[ext-.152,top,.33],-1.27+rand()*2.4,[coral,china,M.stoneware][i%3],.023+.055*rand())
  if(i===3||i===5){
   stack(b,[-.587,top,.226],-.223,1,.027,.223,.247,i===5?blue:undefined)
   pen(b,[-.567,top+.03,.293],.638)
  }else if(i%3===0)credentials(b,[.536,top,.352],.262)
  else{
   stack(b,[.621,top,.218],-.134+rand()*.19,i%4,.007,.169,.217)
   pen(b,[.631,top+.011,.228],.394+rand())
  }
  if(i===4)pen(b,[-.405,top,.373],-.75)
  if(i===11)souvenir(b,[.838,top,-.037],-.526)
  chair(b,[drift,0,.966+rand()*.369],Math.PI+angle,i,[denim,felt,oxblood,slate,wool][i%5])
 }))
}

export function officeIsland(b:Model){
 b.room='staff'
 b.part('office / audio partition',()=>{
  const x=-10.753
  for(const [z,w,h] of [[3.395,1.591,1.345],[4.853,.788,1.367],[5.922,1.336,1.238],[7.26,1.33,1.248]])screen(b,[x,0,z],Math.PI/2,w,h,z<5?rye:wool)
  column(b,[-10.753,0,4.323],Math.PI/2,2.969)
 })
 for(const unit of [
  {p:[-10.1,0,3.809],yaw:Math.PI/2,width:2.343,number:2,drift:.376,angle:.322,feed:1,second:6},
  {p:[-11.387,0,3.953],yaw:-Math.PI/2,width:2.556,number:3,drift:-.364,angle:-.614,feed:12},
  {p:[-11.387,0,6.588],yaw:-Math.PI/2,width:2.608,number:5,drift:-.301,angle:-.872,feed:10,second:11}
 ] as Position[])working(b,unit)
}
export function dispatchFloor(b:Model){
 b.room='ops'
 for(const unit of [
  {p:[-3.936,0,-19.375],yaw:.039,width:2.627,number:6,drift:-.218,angle:.361,feed:8,second:5},
  {p:[3.831,0,-19.416],yaw:-.078,width:2.565,number:8,drift:.823,angle:-.658,feed:11,second:6},
  {p:[7.202,0,-19.718],yaw:-.191,width:2.973,number:9,drift:.037,angle:.048,feed:12,second:14},
  {p:[-5.113,0,-15.676],yaw:Math.PI-.161,width:2.824,number:10,drift:.387,angle:.279,feed:2,second:13},
  {p:[5.214,0,-15.601],yaw:Math.PI+.108,width:2.792,number:11,drift:-.481,angle:-.729,feed:4,second:1}
 ] as Position[])working(b,unit)
 b.part('dispatch / acoustic returns',()=>{
  screen(b,[-5.012,0,-15.052],-.161,2.866,1.216,denim)
  screen(b,[5.148,0,-14.995],.108,2.805,1.181,wool)
  for(const x of [-5.609,-2.291,2.294,5.47]){
   column(b,[x,0,-20.726],0,3.419,gunmetal)
  }
 })
}
