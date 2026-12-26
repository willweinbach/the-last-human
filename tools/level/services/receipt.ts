/** A 102 mm direct thermal slip leaves the nip at y = 67.9 mm.
 * Local +Z is the output direction, and +Y is up. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,TAU} from '../frame.ts'
import * as M from '../material.ts'
import {domeScrew} from '../wayplates.ts'
import {patch} from '../suspension/metal.ts'
import {bezel,slots} from '../repair/press.ts'
import {form,turned} from './formed.ts'
import {black,ink,pewter} from './joinery.ts'
import {satin,vulcan,pair} from './hardware.ts'

const graphite=M.surface('#384044',.46,.078,'toughCase')
const bed=M.surface('#465053',.42,.12,'abs')
const runner=M.tint(satin,'#707978')
const key=M.surface('#414c51',.396,.053,'keycap')
const symbol=M.surface('#bdc2bb',.478,.03,'vinyl')
const reveal=M.surface('#171b1c',.579,.04,'charcoal')
const roll=M.surface('#2d3030',.615,.022,'rubberBoot')
const split=M.surface('#282f31',.302,.412,'swirls')

/** A removable lower tray, radiused cutaway for a thumb and narrow
 * anodized runners let a sheet slide without the broad plate rubbing it. */
export function receivingTray(b:Model){
 const width=.156,ground=.0444,top=.0643,start=.1026
 const finish=(u:number)=>{
  const x=(u-.5)*width
  return .2355-.0198*Math.exp(-Math.pow(x/.026,2))
 }
 // Skin and return use the same longitudinal datum. The rolled edge
 // follows the curved thumb notch at the free end of the tray.
 const x=(u:number)=>width*(u-.5)
 patch(b,bed,48,2,(u,v)=>[x(u),top,start+(finish(u)-start)*v],
  ([a,,c])=>[a*bed.repeat,(c-start)*bed.repeat],true)
 const radius=.00225
 patch(b,bed,48,6,(u,v)=>[x(u),top-radius+radius*Math.cos(v*TAU/4),finish(u)+radius*Math.sin(v*TAU/4)],
  ([a],u,v)=>[a*bed.repeat,(finish(u)-start+radius*v*TAU/4)*bed.repeat],true)
 patch(b,graphite,48,1,(u,v)=>[x(u),ground+(top-radius-ground)*v,finish(u)+radius],
  [width*graphite.repeat,(top-radius-ground)*graphite.repeat])
 // Rollers and the platen are retained outboard of the paper stripe.
 // Rubber tires sit on a common shaft, with flanged collars at each end.
 b.cylinder([-.072,.062,.095],[.072,.062,.095],.0042,pewter,28)
 b.cylinder([-.072,.075,.095],[.072,.075,.095],.0046,split,28)
 for(const side of pair){
  for(const [y,r] of [[.062,.00562],[.075,.00654]]){
   b.cylinder([side*.054,y,.095],[side*.0678,y,.095],r+.00023,black,32)
   b.cylinder([side*.0595,y,.095],[side*.0624,y,.095],r+.0007,pewter,36)
   for(const center of [.014,.041]){
    const a=center-.0129,z=center+.0129
    turned(b,[side*a,y,.095],[side*z,y,.095],[
     [0,r-.00052],[.009,r-.00017],[.022,r],[.978,r],[.991,r-.00017],[1,r-.00052]
    ],y>.07?roll:M.tint(vulcan,'#4d5352'),36)
   }
  }
  // Outside returns and the thin abutments that keep the sheet centered.
  form(b,[side*.082,.057,.159],[.011,.034,.151],graphite,.0051,.0028,{steps:5,end:.005})
  form(b,[side*.082,.0737,.152],[.0064,.0016,.124],black,.0031,.00063)
  for(const z of [.118,.199]){
   b.at([side*.082,.0745,z],0,()=>domeScrew(b,O,.00187,side*.9+z,pewter),-TAU/4)
  }
  form(b,[side*.057,.0675,.1655],[.0046,.0107,.126],black,.0021,.0017,{steps:4})
  for(const z of [.129,.205]){
   form(b,[side*.0585,.0677,z],[.0075,.0102,.0071],graphite,.0021,.0013)
  }
  form(b,[side*.068,.06415,.154],[.0083,.0017,.068],ink,.0039,.00057)
  for(let n=0;n<6;n++)form(b,[side*.068,.06506,.134+n*.007],[.006,.00053,.0016],bed,.00059,.00022,{steps:2,facets:1})
  // A retaining cheek spans the gap between the exit and the molded tray.
  form(b,[side*.072,.066,.0955],[.012,.025,.014],split,.0039,.0017)
 }
 for(let j=-3;j<=3;j++){
  const x=j*.015,end=finish(.5+x/width)-.0042
  const z=(start+end)*.5,length=end-start
  form(b,[x,.06494,z],[.0051,.00228,length],black,.00244,.00094,{steps:4,facets:2})
  // Aluminum faces and flanks are also the light samples for the moving slip.
  form(b,[x,.06652,z],[.00235,.0022,length-.0024],runner,.00088,.00056,{steps:4,facets:2})
 }
}

/** Opposed snap-in vent cassettes. The service screws sit on the straight
 * sides of the housing, inboard of the rear radii. */
export function pressVent(b:Model,s:number,plastic:M.Paint){
 b.at([.1045*s,.0945,-.021],s*TAU/4,()=>{
  b.at([0,0,.0001],0,()=>form(b,O,[.117,.001,.0308],reveal,.0063,.00026),TAU/4)
  // The backing is visible only through the eight apertures.
  b.face([0,0,.00068],.0696,.0206,M.tint(M.vent,'#303435'))
  bezel(b,[0,0,.00306],.075,.026,.0025,.0034,.0026,plastic,6)
  b.at([0,0,.00289],0,()=>slots(b,O,1,8,.0208,.0698,.0155,.00372,.00212,plastic,graphite),0,TAU/4)
  for(const side of pair){
   const x=side*.047
   b.at([x,0,.00114],0,()=>{
    b.cylinder([0,0,-.0007],[0,0,.00038],.00425,graphite,28)
    domeScrew(b,[0,0,.00031],.0025,(side+s)*.614,pewter)
   })
  }
 })
}

/** The top is the smoked roll window, with three tactile keys on the
 * shoulder. Symbols are narrow inlays on the cap, never floating decals. */
export function pressCover(b:Model){
 form(b,[0,.1546,-.022],[.166,.0057,.143],black,.017,.00255,{steps:9})
 form(b,[0,.1574,-.022],[.157,.00152,.135],split,.014,.00067,{steps:8})
 form(b,[0,.15785,-.022],[.151,.0019,.128],M.monitor,.012,.00085,{steps:8})
 for(const s of pair){
  form(b,[s*.069,.15883,-.022],[.0014,.00037,.091],graphite,.00066,.00016)
  form(b,[s*.069,.15902,.017],[.00135,.00036,.009],pewter,.00064,.00015)
 }
 const keys=[-.028,0,.028]
 for(const x of keys){
  form(b,[x,.15325,.057],[.024,.00265,.01165],reveal,.0055,.0011)
  form(b,[x,.15545,.057],[.0212,.0044,.00965],key,.00474,.00112,{steps:6})
 }
 const mark=(x:number,z:number,w:number,l:number,yaw=0)=>
  b.at([x,.157665,.057+z],yaw,()=>b.box(O,[w,.00013,l],symbol))
 // Power key with an interrupted ring and a short upright.
 const points:Vec[]=[]
 for(let j=0;j<=24;j++){
  const t=TAU*(.085+.83*j/24)
  points.push([keys[0]+.0025*Math.sin(t),.157543,.05742-.0025*Math.cos(t)])
 }
 b.tube(points,.000307,symbol,8)
 mark(keys[0],-.00159,.00064,.00319)
 for(const s of pair){
  mark(keys[1]+s*.00134,0,.0012,.0056)
  mark(keys[2]+s*.00142,.0008,.00396,.00076,s*.59)
 }
 mark(keys[2],-.00174,.0066,.00066)
 // The status pipe is flush in a recessed bezel. Only its lens emits.
 b.at([-.079,.088,.092],0,()=>{
  bezel(b,[0,0,.00076],.0148,.0049,.0019,.0022,.00081,reveal,5)
  b.at([0,0,.00039],0,()=>form(b,O,[.01321,.0012,.00334],M.bright('#9ae3c2',1.25,'work'),.00161,.00051,{steps:5}),TAU/4)
 })
}
