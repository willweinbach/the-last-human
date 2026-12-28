import {seeded,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,bezier} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {domeScrew} from '../wayplates.ts'
import {gunmetal,blue,slate} from './furniture.ts'
import {plug} from '../wiring/links.ts'
import {blockX,jackGroup,socket} from '../wiring/terminals.ts'
import {join,rolled} from './shape.ts'
import {deck} from '../envelope.ts'

const caseMetal=M.surface('#697580',.419,.512,'iron')
const black=M.surface('#262b2f',.572,.208,'ventDust')
const serviceBlue=M.surface('#215591',.465,.101,'lead')
const rubberYellow=M.surface('#ecb65c',.49,.034,'lead')
const grey=M.surface('#bfbab0',.56,.09,'lead')
const bronze=M.surface('#fff8ea',.306,.726,'brassPull')

/** Small distributed communications and circuit enclosures. Each feed has
 * a conduit riser and gland, physical service access, or a connected jumper. */
export function cabinet(b:Model,p:Vec,yaw:number,kind:'data'|'power'|'cool'|'shut',id:number){
 const h=kind==='power'?1.809:2.076,w=kind==='power'?.918:.762
 const depth=.626,half=w*.5
 const railH=deck[b.room]
 const random=seeded(4416+id)
 b.at(p,yaw,()=>{
  // Extend the body to the fixed harnesses, switch guard or pull.
  // Keep the rear plane against the wall in each of the four orientations.
  const overhang=kind==='data'?.124:kind==='power'?.148:.105
  b.solid([0,h*.5,overhang*.5],[w,h,depth+overhang])
  b.box([0,h*.5,0],[w,h,depth],gunmetal,.012)
  b.box([0,.074,.005],[w-.037,.12,depth+.031],black,.004)
  b.box([0,h+.016,0],[w+.016,.038,depth+.016],caseMetal,.005)
  for(const s of [-1,1]){
   b.at([s*half,h*.531,0],s*Math.PI/2,()=>{
    b.face([0,0,.001],depth-.047,h*.886,M.photograph('baySkin','#dedfe1',.444,.332))
    for(const j of [-1,1]){
     rolled(b,[j*.207,0,.005],[.021,h*.901,.013],caseMetal,.002)
     rolled(b,[j*.273,h*.317,.011],[.023,.162,.025],M.rubber,.004)
    }
   })
   rolled(b,[s*(half-.03),h*.533,.328],[.049,h*.897,.047],caseMetal,.004)
   for(const y of [.24,.52,1.02,h-.117])K.bolt(b,[s*(half-.03),y,.351],.007,M.ferrule)
   const u=s*w*.191
   const x=u+(s===1?.062:-.023)
   b.tube([[u,h-.008,-.066],[u,h+.253,-.066],[x,h+.364,-.084],[x,railH,-.084]],.038,M.zinc,10,.083)
   b.cylinder([u,h+.026,-.066],[u,h+.117,-.066],.051,M.ferrule,8)
   b.box([x,railH-.041,-.084],[.137,.084,.137],caseMetal,.006)
   for(const v of [h+.493,railH-.168])b.cylinder([x,v,-.084],[x,v+.021,-.084],.053,bronze,10)
   if(kind==='shut'||kind==='cool')continue
   for(let j=0;j<4;j++){
    const u0=s*(.025+j*.024),lead=j===2?rubberYellow:j===3?serviceBlue:M.loomTape
    b.cable([[u0,h+.017,.114],[u0,h+.147+.045*random(),.119],[x+.022*s,h+.304+.03*j,.031],[x+.047*s,h+.402,.016+j*.022],[x+.049*s,railH-.013,.016+j*.022]],.0093,lead,6,.049)
    b.cylinder([u0,h+.031,.114],[u0,h+.061,.114],.012,M.rubber,8)
   }
   b.box([x+.047*s,railH-.047,.053],[.087,.092,.144],gunmetal,.004)
  }
  b.box([0,h*.533,.314],[w-.083,h-.214,.032],M.rubber,.005)
  const a=w-.112,d=h-.264,y=h*.536,z=.336
  if(kind==='shut'||kind==='cool'){
   b.box([0,y,z],[a,d,.029],gunmetal,.004)
   const face=M.photograph(kind==='shut'?'baySkin':'bayPerforated','#e0e3e6',.528,.261)
   const u=(a-.009)/(d-.01)*16/9
   b.face([0,y,z+.0156],a-.009,d-.01,kind==='cool'?M.portion(face,(1-u)/2,0,u,1):face)
   if(kind==='cool'){
    for(const s of [-1,1])b.box([0,y+s*.164*d,.357],[a,.021,.027],black,.003)
   }else K.grille(b,[0,.433,.36],a*.814,.309)
   for(const v of [.367,y,h-.236]){
    b.cylinder([-.48*a,v-.064,.353],[-.48*a,v+.064,.353],.011,M.ferrule,9)
    b.box([-.459*a,v,.351],[.041,.105,.009],M.darkSteel,.002)
   }
   b.box([.393*a,y,.357],[.087,.283,.022],M.abs,.005)
   b.box([.393*a,y,.369],[.073,.247,.009],black,.003)
   b.cylinder([.393*a,y,.371],[.393*a,y,.396],.023,M.ferrule,10)
   b.box([.393*a,y+.044,.405],[.038,.173,.026],M.lacquer,.008)
   b.cylinder([.393*a,y-.092,.372],[.393*a,y-.092,.378],.016,bronze,12)
   b.face([.393*a,y-.092,.379],.004,.019,M.obsidian)
  }else{
   const skin=M.photograph(kind==='data'?'bayLoops':'wiringBay','#ebe9e6',.502,.224)
   b.face([0,y,z-.004],a,d,skin)
   if(kind==='data')patchField(b,y,d,z,id)
   else breakers(b,a,y,d,z)
   for(const s of [-1,1]){
    b.box([s*(a/2-.012),y,.34],[.021,d,.022],rail,.001)
    for(let j=0;j<14;j++)b.face([s*(a/2-.012),y+(j-6.5)*.069,.3514],.009,.031,M.vent)
   }
  }
 })
}
const rail=M.surface('#929aa0',.417,.637,'swirls')
function patchField(b:Model,y:number,h:number,z:number,id:number){
 const rnd=seeded(211+id)
 for(let j=0;j<3;j++){
  const v=y+(.343-j*.342)*h
  // Six four-way copper jack modules share the contact dimensions used
  // by the hall. The lower 1U plate carries 24 ports. The dark upper
  // strip is open along the brush edge for incoming slack.
  const row=v-.0263,origin=-.5*(blockX(0)+blockX(5))
  const plate=M.surface('#676d71',.461,.334,'fieldPlate')
  b.box([0,v,z+.002],[.499,.089,.037],M.abs,.002)
  b.box([0,v-.0223,z+.021],[.478,.0435,.006],plate,.001)
  b.box([0,v+.0223,z+.019],[.479,.0435,.009],gunmetal,.002)
  b.box([0,v+.021,z+.024],[.424,.025,.003],M.surface('#464545',.791,.024,'brushFilament'))
  b.box([0,v+.022,z+.0259],[.423,.003,.001],black)
  for(const side of [-1,1]){
   b.box([side*.212,v-.021,z+.024],[.053,.019,.004],M.vent,.001)
   for(const dy of [-.032,.032])domeScrew(b,[side*.227,v+dy,z+.024],.004,side*dy*4)
  }
  b.at([origin,0,z],0,()=>{
   for(let c=0;c<6;c++)jackGroup(b,blockX(c),row,.0282,false)
  })
  for(const s of [-1,1]){
   const path=[s*.238,v-.052,z+.067] as Vec
   b.tube([[s*.227,v+.038,z+.003],[s*.245,v+.037,z+.084],path,[s*.244,v-.052,z+.004]],.006,M.ferrule,7,.019)
   for(let i=0;i<5;i++){
    const col=s>0?14+2*i:9-2*i
    const [cx,cy,cz]=socket('network',row,col),x=cx+origin
    const color=i===0?3:i===4&&id%2?6:i===1?0:5
    const start=plug(b,[x,cy,cz+z],'RJ',color,0,false,i===1,.0038)
    // Longer inner loops pass in front of the shorter outer ones.
    // Each lead has a dedicated slot on 13 mm pitch at the return.
    const xd=s*(.272+(i-2)*.013),neck:Vec=[xd,v-.153,z+.055]
    const route=join(bezier(start,[x,cy,z+.235-.024*i+.004*rnd()],
     [xd,v-.077+i*.005,z+.11],neck,12),
     bezier(neck,[xd,v-.1834-i*.002,z+.033],[xd,v-.191,z+.019],[xd,v-.191,z-.008],6))
    const m=i===0?rubberYellow:i===4&&id%2?grey:i===1?serviceBlue:M.conduit
    b.cable(route,.0038,m,7)
   }
   b.at([s*.272,v-.145,z+.0665],0,()=>b.box(O,[.072,.015,.004],M.loomTape,.001),.571)
   for(let i=0;i<6;i++)b.box([s*(.272+(i-2.5)*.013),v-.145,z+.031],[.004,.012,.073],M.darkSteel,.001)
   b.box([s*.272,v-.191,z-.002],[.071,.019,.01],M.rubber,.003)
  }
 }
}
function breakers(b:Model,w:number,y:number,h:number,z:number){
 for(const t of [.237,.447,.741]){
  const v=y+h*(.5-t)
  b.box([0,v,z+.006],[w-.059,.027,.036],M.ferrule,.002)
  b.box([0,v,z+.021],[w-.092,.013,.019],M.iron,.002)
 }
 for(let j=0;j<4;j++){
  const x=w*((j*.232+.114)-.5),v=y+h*.071
  b.box([x,v,z+.011],[.134,.192,.039],M.patina,.004)
  b.face([x,v,z+.032],.129,.184,M.portion(M.photograph('wiringBay'),.032+.232*j,.36,.166,.141))
  b.box([x,v+.005,z+.046],[.081,.051,.033],M.darkSteel,.003)
  b.at([x,v+.011,z+.065],0,()=>b.box(O,[.064,.021,.051],M.rubber,.004),j===3?.558:-.433)
  for(const s of [-1,1]){
   b.cable(bezier([x+s*.022,v+.079,z+.009],[x+s*.022,v+.193,z+.063],[x+s*.063,v+.207,z+.041],[x+s*.061,v+.212,z-.01],7),.0064,s===1?serviceBlue:M.rubber,6)
   domeScrew(b,[x+s*.05,v-.072,z+.033],.0047,s*j)
  }
 }
 // Inspection pane sits in front of live breaker mechanisms.
 b.face([0,y,z+.109],w-.033,h-.013,M.clear)
 for(const s of [-1,1]){
  b.box([s*(w*.5-.012),y,z+.059],[.023,h,.133],caseMetal,.003)
  b.box([0,y+s*h*.5,z+.059],[w,.034,.133],caseMetal,.003)
 }
}

/** Framed divider between shift supervisor and the service aisle. */
export function returnGlass(b:Model){
 const L=3.527,H=2.64,w=L/3
 b.at([-15.269,0,11.258],Math.PI/2,()=>{
  b.solid([0,H/2,0],[L,H,.115],'glass')
  b.box([0,.394,0],[L,.788,.08],blue,.004)
  b.box([0,.089,0],[L,.161,.124],gunmetal,.004)
  for(const y of [.775,H])b.box([0,y,0],[L,.059,.117],M.ferrule,.006)
  for(const s of [-1,1]){
   b.box([s*(L/2-.016),H*.5,0],[.053,H,.102],gunmetal,.005)
   b.box([s*(L/2-.016),H*.5+.306,0],[.043,H-.828,.109],M.darkSteel,.003)
  }
  for(let i=0;i<3;i++){
   const x=w*(i-1)
   b.box([x,1.709,0],[w-.008,1.821,.012],M.clear)
   b.box([x+w*.5-.004,1.709,0],[.008,1.852,.017],M.rubber)
   for(const s of [-1,1]){
    b.box([x,.391,.047*s],[w-.019,.663,.018],slate,.005)
    b.box([x,.82,.011*s],[w-.021,.016,.015],M.rubber)
    b.box([x,1.31,.007*s],[w-.009,.018,.002],M.patina)
    b.box([x,1.353,.007*s],[w-.009,.009,.002],M.patina)
   }
  }
 })
}
export function matting(b:Model,p:Vec,yaw:number,w:number,d:number){
 b.at(p,yaw,()=>{
  b.box([0,.003,0],[w,.006,d],M.rubber,.002)
  b.box([0,.006,0],[w-.061,.006,d-.061],M.walkmat,.002)
  for(const s of [-1,1]){
   b.top([0,.0067,s*(d*.5-.016)],w-.037,.009,black)
   b.top([s*(w*.5-.016),.0067,0],.009,d-.037,black)
  }
 })
}
