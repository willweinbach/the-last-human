/** Parts used in both the library and the continuity equipment. Dimensions in m.
 * All elevations face local +Z, pivoted on the finished floor. */
import {type Vec} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {TAU,X,O,bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {circle,press} from '../formed.ts'
import {form} from './fabrication.ts'
import {cords} from '../looms.ts'

export const enamel=M.surface('#e0ded0',.375,.178,'enamel')
export const indigo=M.surface('#353947',.436,.346,'machineSatin')
export const blue=M.surface('#235665',.404,.26,'enamel')
export const slate=M.surface('#44535b',.41,.375,'iron')
export const plum=M.surface('#6d5369',.432,.31,'enamel')
export const pin=M.surface('#d8dad4',.27,.74,'aluminum')
export const phosphor=M.bright('#fcb15b',2.06,'idle')
export const nickel=M.surface('#999791',.3,.75,'swirls')
export const paper=M.surface('#fffcee',.918,.012,'paper')
export const paperEdge=M.surface('#e0dac6',.908,.016,'paper',13)
export const coal=M.surface('#16191e',.53,.36,'iron')
export const oxidized=M.surface('#af7148',.387,.763,'drawnCopper')
export const grip=M.surface('#343337',.563,.018,'grip')
export const skin=M.surface('#d6d5c6',.443,.21,'machineSatin')
export const sides=[-1,1]

/** Formed bezel around a glass window. Inner lip is flush with the glass,
 * face of outer frame projects 23mm past it. */
export function rebate(b:Model,p:Vec,w:number,h:number,m:M.Paint,r=.039,screws=true){
 b.at(p,0,()=>{
  for(const s of sides){
   b.box([s*(w+r)/2,0,0],[r,h+2*r,.046],m,.0035)
   b.box([0,s*(h+r)/2,0],[w,r,.046],m,.0035)
   b.box([s*(w/2+.002),0,.004],[.014,h,.019],M.rubber,.002)
   b.box([0,s*(h/2+.002),.004],[w-.01,.014,.019],M.rubber,.002)
   if(screws)for(const t of sides)domeScrew(b,[s*(w+r)/2,t*(h+r)/2,.0231],.0058,s*t*.39)
  }
 })
}
export function ring(b:Model,p:Vec,r:number,t:number,m:M.Paint,count=40,profile=6){
 const line:Vec[]=[]
 for(let i=0;i<=count;i++)line.push([p[0]+r*Math.cos(TAU*i/count),p[1]+r*Math.sin(TAU*i/count),p[2]])
 b.tube(line,t,m,profile)
}
/** Slot with exposed, folded louvers. All vanes sit in channels. */
export function louver(b:Model,p:Vec,w:number,h:number,mat=M.darkSteel,count=Math.max(4,Math.round(h/.023))){
 b.at(p,0,()=>{
  b.box(O,[w+.034,h+.03,.03],coal,.006)
  b.face([0,0,.0156],w,h,M.vent)
  b.face([0,0,.0161],w-.011,h-.011,M.tint(M.meshWire,'#807d78'))
  for(const s of sides)b.box([s*w*.5,0,.024],[.012,h+.007,.024],mat,.002)
  for(let i=0;i<count;i++){
   b.at([0,(i-(count-1)/2)*h/count,.026],0,()=>b.box(O,[w-.009,.005,.022],mat,0,31),.48)
  }
 })
}
export function plinth(b:Model,w:number,d:number,z:number,mat:M.Paint){
 const f=z+d/2
 b.box([0,.031,z],[w-.097,.062,d-.074],M.rubber,.011)
 b.box([0,.087,z],[w-.069,.083,d-.053],K.graphite,.008)
 b.box([0,.16,z],[w,.069,d],mat,.006)
 b.box([0,.185,f-.004],[w-.024,.014,.011],pin,.003)
 for(const side of sides){
  const x=(w/2-.077)*side
  b.box([x,.078,f-.031],[.085,.104,.038],M.darkSteel,.005)
  K.bolt(b,[x,.085,f-.012],.011,M.ferrule)
 }
}
/** Neutral task light aimed down the control surface, with back entry flex. */
export function visor(b:Model,p:Vec,w:number,col:string,power:number,back:[number,number]=[.0195,-.034]){
 b.at(p,0,()=>{
  for(const s of sides){
   const x=s*(w/2-.061)
   b.box([x,0,.102],[.024,.031,.238],M.darkSteel,.004)
   b.box([x,-.02,0],[.044,.083,.021],nickel,.003)
   K.bolt(b,[x,-.04,.011])
  }
  // Extruded trough. Its prismatic strip is captured under both
  // longitudinal flanges. End blocks enclose the cable and the pivot.
  const prism={...M.photograph('lampPrism',col,.437,.062),emit:4.83,circuit:'work' as const}
  b.at([0,0,.228],0,()=>{
   form(b,O,w-.044,.063,[[.008,-.022],[.012,-.02],[.015,-.014],[.015,.013],[.013,.018]],nickel,true,4)
   form(b,O,w-.044,.063,[[.013,.016],[.012,.022],[.008,.024]],M.abs,true,4)
   b.box([0,0,.025],[w-.067,.061,.006],M.rubber,.002)
   for(const t of sides){
    b.box([0,.033*t,.027],[w-.066,.007,.012],pin,.0015)
    b.box([0,.043*t,.004],[w-.051,.008,.014],slate,.002)
    b.box([t*(w/2-.017),0,.002],[.033,.099,.048],M.abs,.006)
   }
   const n=Math.round((w-.077)/.031),pitch=(w-.077)/n
   for(let i=0;i<n;i++)b.face([pitch*(i-(n-1)*.5),0,.0283],pitch,.058,M.portion(prism,.038,.036,.924,.928))
  },Math.PI/2)
  b.cylinder([w*.38,.017,.24],[w*.38,.035,.24],.011,grip,9,false,.007)
  b.light([0,-.046,.225],[0,-1,-.29],col,power,[w-.085,.057],2.65,'work',X)
  const [h,d]=back
  b.cylinder([w*.4,h-.001,d],[w*.4,h+.008,d],.013,M.ferrule,8)
  b.cylinder([w*.4,h+.008,d],[w*.4,h+.019,d],.01,grip,14,true,.008)
  b.cable(bezier([w*.38,.032,.24],[w*.392,.121,.234],[w*.4,h+.129,d],[w*.4,h+.016,d],23),.0067,cords[4],9)
 })
}

/** Sealed cable break-out fixed below the longitudinal tray. Rack
 * entries stop at the compression glands, below the first transverse
 * support. Escape from the covered raceway is through the hidden back. */
export function breakout(b:Model,x:number,trayY:number,z:number,drop:number,count:number,pitch:number){
 const w=(count-1)*pitch+.089
 b.at([x,trayY,z],0,()=>{
  b.box([0,-.082,0],[w,.043,.116],slate,.005)
  b.box([0,-.104,0],[w-.009,.007,.106],nickel,.002)
  for(const t of sides){
   b.box([t*(w/2-.017),-.068,drop*.5],[.025,.016,.106+Math.abs(drop)],M.darkSteel,.003)
   b.box([t*(w/2-.017),-.038,drop],[.024,.055,.022],nickel,.002)
  }
  for(let i=0;i<count;i++){
   const u=(i-(count-1)/2)*pitch
   b.cylinder([u,-.119,0],[u,-.107,0],.0174,M.ferrule,6,false)
   b.cylinder([u,-.128,0],[u,-.119,0],count===8?.0115:.0128,grip,10,false,.0156)
  }
 })
}

/** Two plates with a resilient facing and bolts outside the jackets. Align
 * the jaws to the actual cable slope where the middle of the clamp sits. */
export function cleat(b:Model,path:Vec[],y:number,span:number,r:number){
 const j=path.findIndex(p=>p[1]>=y)
 if(j<1)throw Error('Clamp outside wire run')
 const [x0,y0,z0]=path[j-1],[x1,y1,z1]=path[j]
 const t=(y-y0)/(y1-y0),pitch=Math.atan2(z1-z0,y1-y0)
 b.at([x0+(x1-x0)*t,y,z0+(z1-z0)*t],0,()=>{
  const w=span+2*r+.044
  for(const sign of sides){
   b.box([0,0,sign*(r+.0022)],[w-.002,.029,.005],grip,.0012)
   b.box([0,0,sign*(r+.0065)],[w,.026,.004],nickel,.0013)
   const x=sign*(w*.5-.0105)
   b.box([x,0,0],[.018,.028,2*r],grip,.002)
   b.cylinder([x,0,-r-.011],[x,0,r+.011],.0072,pin,10)
   K.bolt(b,[x,0,r+.011],.0063,M.darkSteel)
  }
 },pitch)
}

// Press two halves of a turned sleeve toward each other. The moving
// seals and the guide bore retain 0.35 mm radial shaft clearance.
export function bush(b:Model,p:Vec,h:number,r:number,m:M.Paint,bore=.01435){
 b.at(p,0,()=>{
  for(const s of sides)b.at(O,0,()=>{
   press(b,circle(0,0,r,32),[circle(0,0,bore,32)],h*.5,h*.5,m,m,
     Math.min(.0013,h*.15),Math.min(.00058,h*.09))
  },s*Math.PI/2)
 })
}
