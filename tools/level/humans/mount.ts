import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,Y,X,bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {top,gunmetal,gland} from './furniture.ts'
import {join} from './shape.ts'

const railZ=-.37
const anodized=M.surface('#505c66',.378,.566,'aluminum')
const sliding=M.surface('#242527',.398,.231,'abs')
const seam=M.surface('#0c1015',.72,.062,'ventDust')

/** Extruded slat rail shared by several VESA swing arms. Clamp jaws
 * straddle the rear of the table and the mounting bolts sit below. */
export function consoleRail(b:Model,left:number,right:number,height:number){
 const span=right-left,x=(left+right)*.5
 b.at([x,top,railZ],0,()=>{
  const y=height-top
  const clamps=[-span*.5+.124,span*.5-.124]
  if(span>2.1)clamps.splice(1,0,-.292)
  for(const a of clamps){
   b.box([a,.012,-.013],[.113,.024,.133],gunmetal,.005)
   b.box([a,-.025,-.079],[.108,.078,.014],gunmetal,.004)
   b.box([a,-.063,-.034],[.106,.014,.099],gunmetal,.003)
   b.cylinder([a,-.085,-.024],[a,-.051,-.024],.009,M.patina,8)
   b.cylinder([a,-.092,-.024],[a,-.078,-.024],.016,sliding,8)
   b.cylinder([a,-.055,-.024],[a,-.045,-.024],.019,M.ferrule,10)
   b.box([a,y*.5+.033,-.043],[.069,y+.064,.049],anodized,.006)
   b.box([a,y*.5+.02,-.068],[.019,y+.025,.003],seam)
   b.box([a,y*.41,-.042],[.075,.031,.054],sliding,.003)
   for(const s of [-1,1]){
    b.box([a+.028*s,y*.5,-.017],[.006,y-.048,.008],M.iron,.002)
    b.tube([[a+s*.023,y-.113,-.041],[a+s*.029,y-.101,-.041],[a+s*.082,y-.048,-.041],[a+s*.098,y-.032,-.016]],.0094,anodized,8,.019)
   }
   b.box([a,y,-.024],[.078,.143,.034],gunmetal,.003)
   b.box([a,y+.065,-.044],[.071,.011,.05],sliding,.003)
   for(const s of [-1,1])b.at([a+.038*s,.025,.032],0,()=>domeScrew(b,O,.006,s),-Math.PI/2)
   b.at([a,y,-.067],Math.PI,()=>{
    for(const h of [-.036,.036])domeScrew(b,[.023,h,0],.005,h*14)
   })
  }
  b.box([0,y,0],[span,.145,.037],gunmetal,.0021)
  for(let j=-2;j<=2;j++){
   const h=y+j*.029
   b.box([0,h,.022],[span,.023,.014],anodized,.001)
   b.box([0,h,-.019],[span,.018,.004],sliding)
   b.box([0,h-.01,.029],[span,.002,.002],M.patina)
  }
  for(const s of [-1,1]){
   // A shielded service light sits in the upper slot of the rail and
   // grazes the rear connectors. End clips and cord stay below the hood.
   const short=height<1,u=(short?.175:span*.158)*s
   const width=short?.305:.445,end=width*.5-.0025,feed=short?-s:s
   b.at([u,y+.061,.029],0,()=>{
    b.box([0,0,.009],[width-.004,.027,.019],gunmetal,.003)
    b.box([0,.014,.014],[width,.004,.033],anodized,.0012)
    b.box([0,0,.019],[width-.033,.017,.006],M.bright('#fff0ce',1.2,'work'),.002)
    for(const k of [-1,1])b.box([k*(end-.006),0,.011],[.017,.029,.025],sliding,.003)
    b.cable(bezier([feed*end,0,.011],[feed*(end+.018),0,.011],[feed*(end+.019),-.019,.004],[feed*(end+.019),-.029,-.008],8),.0029,M.rubber,7)
    b.light([0,0,.025],[0,-.342,.9397],'#f1e6d4',.927,[width-.034,.018],.779,'work',X)
   })
   b.box([s*span*.5,y,.005],[.015,.147,.052],sliding,.004)
   // Leave the upright through a strain-relief collar and return
   // vertically into the desktop ferrule, inside its centre opening.
   const upright=s*(span*.5-.124),port=s*(span*.5-.211)
   const bow=port-s*Math.min(.099,span*.036)
   b.cylinder([upright-s*.032,.157,-.032],[upright-s*.048,.157,-.032],.00725,M.abs,16,true,.0052)
   b.cable(join(
    bezier([upright-s*.046,.157,-.032],[upright-s*.097,.157,-.032],[bow,.092,-.013],[bow,.065,.012],18),
    bezier([bow,.065,.012],[bow,.039,.036],[port,.042,.034],[port,.011,.034],19),
    [[port,.011,.034],[port,-.002,.034]]
   ),.0041,M.rubber,12)
   gland(b,[port,0,.034],.014,.0041)
  }
 })
}
/** The arm terminates exactly at the tilt yoke, even for the angled screens.
 * Inputs x,y,z are the face centre in desk space. */
export function swingArm(b:Model,x:number,y:number,z:number,yaw:number,level:number){
 const reach=(z-railZ-.071)/Math.cos(yaw)
 if(reach<.155)throw Error('Short pivot arm')
 b.at([x-reach*Math.sin(yaw),y,railZ+.071],0,()=>{
  const rise=level-y
  b.box([0,rise,-.03],[.112,.15,.023],sliding,.004)
  b.box([0,rise*.5,-.017],[.071,.121+Math.abs(rise),.026],anodized,.004)
  for(const s of [-1,1]){
   b.box([0,rise+.058*s,-.041],[.114,.009,.019],M.ferrule,.001)
   domeScrew(b,[.046*s,rise,-.017],.0042)
  }
  b.cylinder([0,-.052,0],[0,.052,0],.029,gunmetal,14)
  b.cylinder([0,.048,0],[0,.054,0],.024,M.ferrule,12)
  b.disc([0,.0546,0],Y,.016,M.rubber,12)
  b.at(O,yaw,()=>{
   const span=reach-.121
   b.box([0,0,span*.5],[.048,.048,span],anodized,.007)
   b.box([0,-.022,span*.5],[.032,.013,span],sliding,.002)
   b.box([0,0,span*.689],[.056,.057,.031],M.abs,.004)
  })
 })
}

/** A through-bolted socket carries the front of the cantilever at full
 * extension. Its elastomer pad bears on the desk and the clamp below bears
 * on the desk frame on the same axis. The stem slides inside the collar. */
export function post(b:Model,height:number,onFrame:boolean){
 b.at([0,0,-.122],0,()=>{
  b.cylinder(O,[0,.005,0],.061,M.rubber,28)
  b.lathe([0,.004,0],[0,.019,0],[[0,.059],[.27,.059],[.41,.057],[.83,.043],[1,.038]],anodized,28)
  b.cylinder([0,.016,0],[0,.032,0],.035,sliding,24)
  b.cylinder([0,.031,0],[0,height,0],.026,M.ferrule,22)
  b.cylinder([0,height-.013,0],[0,height-.007,0],.029,gunmetal,22)
  for(const s of [-1,1])b.at([s*.041,.013,.024],0,()=>domeScrew(b,O,.004,s),-Math.PI/2)
  const clamp=onFrame?-.1185:-.0465
  b.cylinder([0,clamp-.003,0],[0,.003,0],.006,M.iron,10)
  b.box([0,clamp-.003,0],[.086,.006,onFrame?.073:.052],anodized,.002)
  b.cylinder([0,clamp-.024,0],[0,clamp-.006,0],.012,M.iron,6)
  b.cylinder([0,clamp-.036,0],[0,clamp-.019,0],.023,sliding,14)
 })
}
