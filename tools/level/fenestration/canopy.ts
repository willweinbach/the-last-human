/** Intake portico, using the same column centres, deck pans and lamp
 * schedule as Cinema/src/outside/structure.py. +Z faces the driveway,
 * y=0 is the asphalt. The finished lobby floor is 180 mm higher. */
import type {Model} from '../geometry.ts'
import {X,Y,nY,O,unit} from '../frame.ts'
import * as M from '../material.ts'
import {section,mould,fixing,drawnCap,prism} from './profiles.ts'

const iron=M.surface('#535c63',.417,.674,'iron')
const trim=M.surface('#858d93',.379,.773,'aluminum',1.66)
const zinc=M.surface('#bcc0c2',.429,.584,'zinc')
const drip=M.surface('#949ba3',.324,.735,'swirls',.926)
const pan=M.surface('#bcc1c7',.529,.227,'servicemetal',.687)
const cap=M.surface('#d5d7dc',.394,.416,'machineSatin',.579)
const seal=M.surface('#26292a',.795,.042,'rubberBoot')
const lens=M.surface('#d5d4c9',.334,.023,'frost')
const step=M.surface('#a0a7aa',.513,.023,'concrete',.541)
const slab=M.surface('#c3c8cd',.682,.014,'concrete',.437)
const plate=M.surface('#bebcb6',.432,.633,'serviceEnamel')
const tape=M.surface('#e0c587',.429,.131,'pigment')

/** Four hold-downs, with the fixing stack kept clear of both flanges. */
function post(b:Model,x:number){
 b.at([x,0,2.653],0,()=>{
  b.box([0,.401,0],[.654,.442,.630],step,.028)
  b.box([0,.635,0],[.474,.026,.479],slab,.007)
  b.box([0,.709,0],[.499,.122,.500],zinc,.007)
  for(const s of [-1,1])for(const t of [-1,1]){
   const u=s*.198,v=t*.198
   b.cylinder([u,.770,v],[u,.777,v],.0275,trim,14)
   b.cylinder([u,.777,v],[u,.801,v],.0217,iron,6)
   b.cylinder([u,.801,v],[u,.816,v],.0115,zinc,10)
  }
  const y=(.770+3.903)/2,h=3.903-.770
  b.box([0,y,0],[.043,h,.292],M.ebony,.0021)
  for(const s of [-1,1])b.box([0,y,s*.164],[.335,h,.036],iron,.004)
  b.box([0,3.9705,0],[.491,.135,.56],trim,.006)
  // The mitered knee bears against the south flange and the soffit.
  section(b,O,.15,[[3.217,.182],[3.437,.182],[4.038,.689],[4.038,.874]],iron,trim)
  b.box([0,4.029,.777],[.225,.018,.323],iron,.003)
  // Gutter leader in the open side of the web. Each band returns to
  // the web and finishes with an axial screw at the ear.
  const u=.097
  b.cylinder([u,.795,0],[u,3.879,0],.0615,zinc,20,false)
  for(const a of [.770,3.853])b.cylinder([u,a,0],[u,a+.050,0],.070,trim,18)
  for(const a of [1.067,2.492,3.542]){
   b.cylinder([u,a-.017,0],[u,a+.017,0],.0649,drip,16,false)
   b.box([.031,a,0],[.019,.028,.034],zinc,.0024)
   b.box([u,a,-.069],[.039,.024,.013],trim,.0019)
   b.cylinder([u,a,-.0755],[u,a,-.083],.0087,iron,6)
  }
  b.box([0,1.653,.223],[.189,.344,.082],M.graphite,.009)
  b.box([0,1.653,.279],[.181,.329,.03],iron,.0053)
  b.box([0,1.751,.296],[.093,.020,.004],seal,.0016)
  b.box([0,1.751,.300],[.081,.012,.004],M.bright('#f6a767',1.39))
 })
}

function light(b:Model,x:number){
 b.at([x,4.038,2.724],0,()=>{
  // Replaceable lens in a rounded wet-location tray. Folded catches
  // hold the gasket along both sides of the lens.
  mould(b,0,0,[[0,1.64,.16,.036],[.007,1.68,.204,.039],[.025,1.7,.21,.038],
   [.039,1.69,.196,.032]],iron,seal,3)
  mould(b,0,0,[[.039,1.623,.168,.024],[.052,1.617,.158,.022],
   [.056,1.598,.141,.019]],lens,lens,3)
  prism(b,[0,0,.0568],1.551,.136,'#fff5ec',5.81)
  for(const sign of [-1,1]){
   mould(b,.831*sign,0,[[.015,.038,.211,.017],[.029,.044,.213,.020],
    [.05,.039,.187,.017]],trim,zinc,2)
   fixing(b,[sign*.831,0,.0501],.005,1.23*x)
   for(let i=0;i<4;i++){
    const u=(i-1.5)*.425
    for(const j of [-1,1]){
     const a=u+j*.014
     b.tube([[a,sign*.102,.011],[a,sign*.113,.026],[a,sign*.104,.044],
      [a,sign*.079,.046]],.0024,trim,5,.004)
    }
    b.box([u,.079*sign,.0435],[.033,.013,.005],zinc,.001)
   }
  }
 },Math.PI/2)
 b.light([x,3.956,2.724],nY,'#fff5ee',63,[1.612,.141],6.4,'always',X)
}
function roof(b:Model){
 // Snap-on caps meet the folded bottom edge of the perimeter gutter.
 b.box([1,4.344,1.957],[13.96,.47,3.644],iron,.012)
 for(let i=0;i<17;i++){
  const x=-5.45+i*.804
  b.box([x,4.0735,1.875],[.788,.071,3.48],pan,.0039)
  b.box([x,4.373,3.827],[.791,.479,.086],trim,.004)
  b.box([x,4.058,3.697],[.788,.102,.164],iron,.005)
 }
 for(const sign of [-1,1])b.box([1+6.966*sign,4.086,1.957],[.046,.147,3.644],drip,.003)
 b.box([1,4.126,3.876],[14.09,.059,.026],iron,.004)
 b.box([1,4.597,3.882],[14.12,.059,.041],drip,.004)
 b.box([1,4.048,.172],[13.945,.122,.113],cap,.004)
 for(const x of [-4.91,6.91])post(b,x)
 for(const x of [-3.54,-1.34,.86,3.06,5.26])light(b,x)
}
function bollard(b:Model,x:number){
 const z=3.94
 b.lathe([x,0,z],[x,.174,z],[[0,.156],[.19,.156],[.27,.149],[.68,.134],[1,.116]],iron,20)
 b.cylinder([x,.174,z],[x,.662,z],.112,trim,20,false)
 b.cylinder([x,.662,z],[x,.759,z],.114,tape,20)
 b.cylinder([x,.759,z],[x,.855,z],.112,trim,20,false)
 b.cylinder([x,.855,z],[x,.883,z],.112,seal,20,true,.097)
 drawnCap(b,[x,.883,z],Y,[[0,.097],[.00972,.092],[.01971,.066],[.02619,.032],[.027,.004]],zinc)
}
function landing(b:Model){
 // Nine panels across so an uninterrupted landing centres on the door.
 b.box([0,.065,1.553],[22.94,.13,2.894],step)
 for(let i=-4;i<=4;i++){
  const run=22.94/9
  b.box([i*run,.155,1.553],[run-.008,.05,2.894],slab,.0036)
  if(i<4)b.box([(i+.5)*run,.154,1.553],[.008,.048,2.894],seal)
 }
 for(let j=0;j<2;j++){
  const top=.18-.09*j,z=3.177+j*.354
  b.box([0,top/2,z],[16.7,top,.354],step,.012)
  b.box([0,top+.0016,z+.13],[16.5,.0032,.032],plate,.00063)
 }
 for(const x of [-6.33,-3.48,-1.91,1.91,3.48,5.05,7.94])bollard(b,x)
}

/** The west end sits under the mechanical shaft. A deep lintel bears
 * on the four surveyed piers. Fixed internal backpans remain dry. */
function tower(b:Model){
 const rear=-.1145
 const lintel=3.438
 b.box([-8.35,3.753,.4],[6.50,.570,.636],step,.012)
 b.box([-8.35,3.453,.4],[6.51,.030,.643],iron,.004)
 for(const [x,w] of [[-10.729,1.365],[-9.401,.289],[-7.671,.319],[-5.678,.319]]){
  b.box([x,1.809,.3765],[w,lintel-.18,.589],slab,.009)
  b.box([x,.361,.694],[w+.009,.362,.046],zinc,.006)
  b.box([x,3.399,.678],[w+.009,.078,.016],drip,.003)
  b.box([x,1.987,rear-.0115],[w-.0024,3.274,.023],iron,.003)
  b.box([x,1.987,rear-.030],[w-.018,3.265,.014],M.paint,.003)
  b.box([x,3.637,rear-.0185],[w,.026,.037],zinc,.002)
  for(const side of [-1,1])b.box([x+side*(w*.5-.006),1.987,rear-.022],[.012,3.274,.029],trim,.001)
 }
 // The external board is fixed between the middle piers. A shallow
 // folded sill protects the interior return above the panel radiator.
 const x=-8.5435,w=1.426
 b.box([x,1.343,.36],[w,2.326,.557],step,.011)
 b.box([x,2.525,.374],[w,.038,.585],zinc,.004)
 b.box([x,1.584,rear-.0115],[w,2.468,.023],iron,.002)
 b.box([x,1.584,rear-.030],[w-.009,2.456,.014],M.paint,.003)
 section(b,[x,2.818,0],w,[[0,-.1145],[0,-.186],[.006,-.194],[.016,-.194],
  [.018,-.19],[.018,-.1145]],trim,drip)
 for(const [u,width] of [[-9.7245,.358],[-6.6595,1.674]]){
  b.box([u,.261,.365],[width,.162,.572],zinc)
  b.box([u,.358,.566],[width,.033,.263],drip,.002)
 }
}

/** Shielded commercial wall packs. The casting leaves a visible hinge
 * on both sides of the tapered mounting shoe. */
function pack(b:Model,x:number,z:number,warm=false){
 const color=warm?'#ffcb91':'#d4e5f8'
 b.at([x,3.945,z],0,()=>{
  mould(b,0,0,[[0,.253,.181,.021],[.014,.253,.181,.021],[.045,.246,.177,.023],
   [.102,.201,.147,.028],[.184,.177,.111,.031]],iron,trim)
  for(const s of [-1,1]){
   fixing(b,[.099*s,.012,.045],.007,3.1*s)
   b.cylinder([.184*s,.026,.157],[.218*s,.026,.157],.037,iron,12)
   b.cylinder([.218*s,.026,.157],[.225*s,.026,.157],.022,zinc,10)
  }
  b.at([0,.015,.235],0,()=>{
   mould(b,0,0,[[-.083,.286,.151,.04],[-.068,.341,.175,.035],[-.015,.419,.234,.035],
    [.026,.434,.242,.031],[.044,.419,.228,.027]],cover,seal,3)
   for(let i=0;i<13;i++){
    const h=.095-Math.abs(i-6)*.0041
    b.box([(i-6)*.027,0,-.063],[.012,.155,h],iron,.003)
   }
   mould(b,0,0,[[.044,.387,.194,.015],[.056,.374,.182,.013]],lens,lens)
   prism(b,[0,0,.05672],.351,.172,color,5.3)
  },Math.PI/2-.31)
  b.light([0,-.106,.294],unit([0,-3.894,1.646]),color,x<0?113:67,[.381,.172],12.7,'always',X)
 })
}
const cover=M.surface('#929ca0',.409,.657,'casting')
export function canopy(b:Model){
 b.part('entry/portico',()=>{
  b.bake(.66,()=>roof(b))
  b.bake(.87,()=>landing(b))
  b.bake(1.04,()=>tower(b))
  pack(b,-9.25,.718)
  for(const x of [8.30,10.62]){
   b.box([x,3.945,.1525],[.28,.202,.075],trim,.007)
   pack(b,x,.19,x>10)
  }
  // Broad, cool overcast above the driveway. The opaque roof shades
  // the landing while the vehicle and wet tarmac catch sky bounce.
  b.light([.42,8.8,9.17],nY,'#a9bdd8',187,[18.9,14.2],17.8,'always',X)
 })
}
