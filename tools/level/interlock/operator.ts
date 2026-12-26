/** Bay operator screens, the time base, physical adapter and maintenance rails.
 * Nothing on the frame is a wayfinding graphic. Functional numbers and latch
 * states come from the same clock and negotiation used by the simulation. */
import type {Model} from '../geometry.ts'
import {stationNames} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {Z,O,bezier} from '../frame.ts'
import {round,press,circle} from '../formed.ts'
import {cap} from '../chassis/hardware.ts'
import {tapeSocket,handle,bnc} from '../instrument.ts'
import {hands,rim,panel,ash,baked,screw,grey,zinc,lock,casting,lens,gas,dark,rail,copper,wire,grab,orange,pad,port} from './form.ts'

function display(b:Model,id:'tape'|'vote'|'clock',y:number,w:number){
 const clock=id==='clock',h=w*(clock?.3663:.5625)
 const outer=w+.082,total=h+.073,glass=M.tint(M.clear,clock?'#a45e59':'#66798c')
 b.at([0,y,-.002],0,()=>{
  const zero=clock?.014:.032
  b.box([0,0,-.049],[outer-.018,total-.022,.081],ash,.009)
  rim(b,[0,0,-.001],outer+.004,total+.004,.015,.012,.018,gas)
  const holes=[round(0,0,w+.003,h+.003,.006)]
  for(const s of hands)for(const t of hands)holes.push(circle(s*(outer*.5-.017),t*(total*.5-.019),.0048,12))
  press(b,round(0,0,outer,total,.016,6),holes,zero,zero+.011,panel,ash,.0027,.0016)
  rim(b,[0,0,zero+.0016],w+.025,h+.025,.012,.009,.012,ash,dark)
  rim(b,[0,0,zero-.0007],w+.005,h+.005,.004,.015,.005,gas)
  b.box([0,0,zero-.021],[w+.002,h+.002,.014],M.monitor,.002)
  const m=M.activePanel(clock?13:stationNames.indexOf(id),clock?1.89:1.32)
  b.face([0,0,zero-.0137],w,h,m)
  b.face([0,0,zero-.0032],w+.002,h+.002,{...glass,rough:.155})
  for(const s of hands){
   for(const t of hands)cap(b,s*(outer*.5-.017),t*(total*.5-.019),zero+.00028,screw,true,.006)
   if(!clock)b.box([s*(outer*.5-.019),0,zero+.0007],[.003,total-.09,.002],zinc,.00063)
  }
  if(!clock){
   // Three protective tactile boots under the display, flanked by a status lens.
   for(let j=0;j<3;j++){
    const x=w*.5-.016-j*.03
    b.box([x,-h*.5-.024,zero+.00083],[.024,.014,.003],gas,.0014)
    b.box([x,-h*.5-.024,zero+.0031],[.019,.0097,.0038],baked,.0016)
   }
   b.cylinder([-.181,-h*.5-.023,zero],[ -.181,-h*.5-.023,zero+.0027],.0054,gas,14)
   b.disc([-.181,-h*.5-.023,zero+.00289],Z,.0035,M.pilot,14)
  }
 })
}
function bars(b:Model,y:number,h:number){
 // Enclose both sides of the 19-inch devices. A cold rolled mounting
 // angle bears the front and a folded return runs into the cabinet.
 for(const s of hands){
  b.box([s*.29,y,-.142],[.042,h,.264],zinc,.002)
  b.box([s*.29,y,-.007],[.039,h-.002,.01],ash,.002)
  b.face([s*.291,y,-.00187],.03,h-.011,M.portion(rail,.148,.064,.114,.872))
  b.box([s*.3121,y,-.062],[.004,h,.119],gas,.001)
  const n=Math.floor(h/.04445)
  for(let i=0;i<n;i++){
   const y1=y+.04445*(i+.5-n*.5)
   if((i+2)%5===0)cap(b,.291*s,y1,-.0017,screw,false,.0058)
   else{
    b.box([s*.291,y1,-.0014],[.011,.011,.0012],M.iron,.00029)
    b.face([s*.291,y1,-.00064],.0075,.0075,M.obsidian)
   }
  }
 }
}
export function console(b:Model,id:'tape'|'vote'){
 const vote=id==='vote'
 if(vote){
  b.box([0,1.583,-.196],[.586,.688,.214],gas,.003)
  b.box([0,1.59,-.035],[.545,.686,.051],baked,.004)
  display(b,'vote',1.464,.442)
  display(b,'clock',1.801,.428)
  bars(b,1.589,.678)
  // Mechanism and control plate are separated by an edged cable channel.
  b.box([0,1.242,-.014],[1.087,.016,.042],ash,.002)
  for(const s of hands)b.box([s*.545,1.245,-.062],[.02,1.34,.124],baked,.003)
  return
 }
 b.box([0,1.259,-.206],[.607,1.359,.23],gas,.005)
 b.box([0,1.259,-.049],[.548,1.348,.077],zinc,.005)
 b.face([0,1.259,-.01034],.539,1.336,M.portion(M.photograph('hubEnamel','#ece9de',.435,.181),.122,.05,.615,.909))
 bars(b,1.26,1.36)
 display(b,'tape',1.703,.419)
 b.box([0,1.32,-.002],[.416,.328,.017],ash,.005)
 // A recessed optical dock mounted inside the service cover.
 b.face([0,1.32,.00661],.399,.313,M.portion(panel,.09,.065,.757,.873))
 rim(b,[0,1.32,.0129],.376,.284,.018,.014,.018,gas)
 rim(b,[0,1.32,.0162],.36,.27,.011,.012,.013,zinc)
 tapeSocket(b,[0,1.315,.024],'tape')
 for(const s of hands){
  for(const t of hands)cap(b,.19*s,1.32+.145*t,.00675,screw,false,.0054)
  grab(b,[s*.236,1.319,-.0101],.341)
 }
 b.box([0,1.115,-.006],[.497,.059,.015],ash,.004)
 for(const k of hands){
  lens(b,[.195*k,1.115,.0016],k<0?M.pilot:M.status,.0066)
  for(let i=0;i<8;i++)b.box([(.054+i*.012)*k,1.115,.0024],[.004,.026,.0026],gas,.0008)
 }
 // The external calibration BNCs are looped back in idle operation.
 b.solid([0,.853,.121],[.218,.278,.114],'trim')
 b.box([0,.855,-.004],[.494,.404,.015],casting,.006)
 b.face([0,.855,.0038],.472,.378,M.portion(panel,.1,.03,.77,.948))
 for(const s of hands){
  b.box([.104*s,.883,.008],[.191,.272,.009],zinc,.003)
  b.face([.104*s,.883,.0127],.183,.264,M.portion(rail,.287+s*.189,.071,.31,.828))
  for(const i of hands)for(const t of hands)cap(b,.104*s+t*.084,.883+i*.124,.01295,gas,true,.004)
  for(const y of [.791,.887,.979])bnc(b,[.103*s,y,.015],y!==.887,.017)
 }
 for(const i of hands){
  const y=i<0?.791:.979
  const line=wire(i>0?'#98692c':'#26272b')
  b.tube(bezier([-.103,y,.096],[-.103,y-.089,.193],[.103,y-.093,.202],[.103,y,.096],24),.0053,line,9)
 }
 for(const x of [-.19,-.13,.13,.19])cap(b,x,.688,.004,screw,false,.0048)
 handle(b,[0,.697,.004],.049,.0048,screw)
}
