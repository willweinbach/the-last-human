/** Manufactured equipment within a 44.45 mm rail pitch. Socket positions
 * refer to the component scans, not the distorted overview of a full rack. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {Z,TAU,unit} from '../frame.ts'
import {faceWidth,ears} from '../chassis/hardware.ts'
import {elevated} from '../carriers.ts'
import {hatch,plate,optic,busy,slow,U,brush,clamp} from './stock.ts'
import {steel,shield,blockX,well,powerX,podY,jackGroup,inlet,rearChannel,type Board} from './terminals.ts'

const pale=M.surface('#bcbcb6',.42,.287,'fieldPlate')
const dark=M.surface('#34363b',.412,.247,'fieldPlate')
const mid=M.surface('#636869',.436,.304,'fieldPlate')
const sw=M.area('switches','#e7e2de',.417,.308)
const vent=M.surface('#4d4e52',.572,.124,'ventDust')
const chassis=M.surface('#282c31',.448,.27,'iron')
const ferrule=M.surface('#78858b',.357,.784,'swirls')
const liner=M.surface('#14171c',.794,.016,'charcoal')
const stripe=M.surface('#676767',.63,.01,'clothTape')
const rearRows=[2,260,511,762,999,1226,1451]
const netRows=[3,241,481,720,960,1198,1439]
const adapters=[M.photograph('socketDetail','#e6e6e8',.451,.034),M.photograph('socketAqua','#bfc8cc',.455,.035)]
const caps=[M.surface('#d3d3c8',.477,.022,'abs'),M.surface('#87ac98',.454,.012,'abs')]
const cut=(m:M.Paint,x:number,y:number,w:number,h:number)=>M.portion(m,x/3840,y/2160,w/3840,h/2160)

// A six-way cassette holds a single polishing family. Populate different
// combinations without mixing its adapters or the corresponding jackets.
const layouts=[12,10,3,14,0,8,7,11,15,1]
export const housing=(col:number,row:number)=>(
 layouts[Math.round(row/U)%layouts.length]>>Math.floor(col/6)
)&1
function pan(b:Model,y:number,m:M.Paint){
 // Leave a dark 1.05 mm reveal between the rolled edges of adjacent pans.
 b.bake(1.36,()=>b.box([0,y,.014],[faceWidth,U-.00105,.02],m,0,31))
 b.plane([0,y+.0212,.0243],[faceWidth-.002,0,0],[0,.00082,-.0006],m)
 b.plane([0,y-.0212,.0243],[faceWidth-.002,0,0],[0,.00082,.0006],chassis)
 ears(b,y,1,.024)
}
function copper(b:Model,y:number,k:number,active:boolean){
 const a=netRows[k],h=netRows[k+1]-a
 const mm=k%2===0?dark:hatch
 pan(b,y,mm)
 // Six blocks. The bent sheet shield wraps around the two rows of contacts.
 b.face([.0225,y,.02416],.356,.0345,liner)
 for(let j=0;j<6;j++)jackGroup(b,blockX(j),y,.0282,true)
 // The grille is inset in a folded shroud. The sheet and fins are separate.
 b.box([-.188,y,.0254],[.0463,.034,.0038],mm,.00056)
 b.face([-.188,y,.02739],.0434,.0309,cut(sw,309,a+h*.166,300,h*.67))
 for(let j=-2;j<=2;j++)b.plane([-.188,y+j*.00515,.02796],[.042,0,0],[0,.00095,-.00115],steel)
 b.box([.211,y,.0255],[.01,.025,.003],chassis,.00067)
 b.face([.211,y+.007,.02721],.0039,.0032,active?M.pilot:M.monitor)
 b.face([.211,y,.02721],.0039,.0032,active?k%3?busy:slow:M.monitor)
 b.face([.211,y-.007,.02721],.0039,.0032,M.monitor)
}

function duplex(b:Model,y:number,k:number,ports:Set<number>,silver:boolean){
 pan(b,y,silver?pale:dark)
 // Each bank of six belongs to a removable cassette. The fastener ears
 // extend above and below the active duplex insert.
 const closed=new Set<number>()
 for(let j=0;j<4;j++){
  const x=(well(j*6)+well(j*6+5))*.5
  b.box([x,y,.0247],[.10305,.03355,.0018],silver?mid:steel,.0006)
  b.face([x,y,.02574],.101,.0287,liner)
  // Leave some cassette slots fitted with a protective blind. Push pins
  // secure both ears, even when the tray is only partially populated.
  if((Math.round(y/U)*7+5*j+k)%11>3)continue
  if([...ports].some(col=>Math.floor(col/6)===j))continue
  closed.add(j)
  b.box([x,y,.02757],[.0998,.0273,.0038],dark,.00088)
  b.box([x,y-.005,.0291],[.058,.0077,.0029],clamp,.00084)
  for(const sign of [-1,1]){
   const u=x+sign*.043
   b.cylinder([u,y,.0293],[u,y,.03173],.00365,chassis,9,false,.00327)
   b.disc([u,y,.03175],Z,.00327,chassis,9)
  }
 }
 for(let j=0;j<24;j++){
  if(closed.has(Math.floor(j/6)))continue
  const x=well(j),pair=housing(j,y),base=adapters[pair]
  const visible=(j+k)%3===2?.00019:0
  const shell=optic[pair]
  // Face, mounting ears and projecting flange share one registration.
  elevated(b,[x,y,.0277],.0146,.026,.0021,shell,base)
  elevated(b,[x,y,.0327],.01428,.01196,.005,shell,M.portion(base,.011,.252,.978,.46))
  if(ports.has(j))continue
  for(const side of [-1,1]){
   const cx=x+.00338*side
   const p:Vec=[cx,y+podY,.03268]
   const q:Vec=[cx,y+podY,.03496+visible]
   b.cylinder(p,q,.00281,caps[pair],12,false,.00266)
   const u=side<0?.264:.727
   b.disc(q,Z,.00266,M.portion(base,u-.181,.405,.362,.203),12)
  }
 }
}

function fanGrille(b:Model,x:number,y:number){
 // Bent wire has a silver edge in raking light. The two support wires
 // bridge the face of the guard and return into the flanged motor cover.
 b.cylinder([x,y,.0278],[x,y,.02884],.01729,ferrule,18,false,.01666)
 for(const v of [-1,1]){
  b.cylinder([x-.0125,y+v*.0125,.02884],[x+.0125,y-v*.0125,.02884],.00048,shield,4,false)
 }
}
// A folded release lever. The tongue stands proud of the spring carrier
// along its middle, and returns into the carrier at both ends.
function latch(b:Model,x:number,y:number){
 b.box([x,y,.02931],[.0064,.01829,.00274],ferrule,0,31)
 const u=x+.00087
 b.face([u,y,.03202],.0034,.0137,M.patina)
 for(const s of [-1,1]){
  b.plane([u,y+s*.00788,.03132],[.0034,0,0],[0,.00206,-s*.0014],M.patina)
  b.plane([u+s*.0017,y,.0313],[0,.0137,0],[0,0,s*.00144],steel)
 }
}
const exhausts=['#f6f2ea','#dededa','#ececf0'].map(tint=>M.photograph('returnPerforation',tint,.414,.388))
function perforated(b:Model,y:number,k:number){
 const x=.01625,w=.189,h=.03935,z=.0263
 const surface=exhausts[k%3]
 const face=cut(surface,2,680,3836,797)
 elevated(b,[x,y,z],w,h,z-.024,vent,k%2?M.portion(surface,3838/3840,1477/2160,-3836/3840,-797/2160):face)
 // A shallow projecting dish holds each screw head. The raised heads
 // carry the registered contact scan, including its recessed tool marks.
 for(const u of [-1,1])for(const v of [-1,1]){
  const cx=x+u*.09015,cy=y+v*.01549
  const sign=k%2?-1:1
  const cu=(1920+1832*u*sign)/3840,cv=(1079-314*v*sign)/2160
  const {s,style}=b.patchData(surface)
  const n=9,start=s.vertices
  s.reserve(n+1,3*n)
  s.put(b.frame.world([cx,cy,z+.00032]),b.frame.n,cu,cv,style)
  for(let j=0;j<n;j++){
   const dx=Math.cos(j*TAU/n),dy=Math.sin(j*TAU/n)
   const point=b.frame.world([cx+.00222*dx,cy+.00222*dy,z])
   const normal=b.frame.axis(unit([dx*.239,dy*.239,1]))
   s.put(point,normal,cu+sign*dx*45/3840,cv-sign*dy*45/2160,style)
   s.tri(start,start+1+j,start+1+(j+1)%n)
  }
 }
}
function exhaust(b:Model,y:number,k:number,ports:Set<number>){
 pan(b,y,steel)
 const a=rearRows[k],h=rearRows[k+1]-a
 // The power I/O, exhaust and network mezzanine have different face depths.
 for(let j=0;j<2;j++){
  const x=(j===0?127:692),w=571,c=powerX[j]
  elevated(b,[(x+w/2)/8000-.24,y,.028],w/8000-.001,.0415,.005,steel,cut(M.ports,x,a+.04*h,w,h*.926))
  fanGrille(b,c-.02916,y)
  latch(b,c+.01369,y)
  inlet(b,c,y,ports.has(j))
 }
 perforated(b,y,k)
 jackGroup(b,.16215,y+rearChannel,.0289,false)
 elevated(b,[.212,y-.00535,.027],.0296,.0158,.004,plate,cut(M.ports,3502,a+h*.444,232,h*.332))
 b.face([.1223,y+.002,.0246],.0025,.0025,ports.size?k%2?busy:M.pilot:M.monitor)
 b.box([.1396,y+.011,.025],[.014,.0042,.00225],steel,0,31)
 b.face([.1396,y+.011,.02628],.009,.00194,ports.size?M.pilot:M.monitor)
}

export function mount(b:Model,y:number,type:Board,sample:number,ports:Set<number>,silver:boolean){
 if(type==='network')copper(b,y,sample,ports.size>0)
 else if(type==='duplex')duplex(b,y,sample,ports,silver)
 else exhaust(b,y,sample,ports)
}

/** Unoccupied rack positions. Brush entry, blanking plates and a rail-mounted
 * hinged trough use distinct silhouettes and return lips. */
export function reserve(b:Model,y:number,kind:number){
 pan(b,y,kind===1?mid:dark)
 if(kind===0){
  b.box([0,y,.0258],[.434,.034,.0048],chassis,.0011)
  b.face([0,y,.02836],.426,.0276,liner)
  for(const s of [-1,1]){
   b.plane([0,y+s*.00694,.02901],[.424,0,0],[0,.0132,s*.0014],brush)
   b.box([0,y+s*.01446,.02949],[.427,.0027,.00439],clamp,0,31)
  }
 }else if(kind===1){
  b.face([0,y,.02423],.429,.0283,M.meshWire)
  for(let j=-2;j<=2;j++){
   b.plane([0,y+.00544*j,.0261],[.429,0,0],[0,.00154,-.00341],steel)
   b.box([j*.086,y,.026],[.0044,.0291,.00425],dark,0,19)
  }
 }else if(kind===2){
  b.box([0,y,.0295],[.431,.03257,.0115],chassis,.0024)
  b.box([0,y,.0367],[.421,.03213,.0081],hatch,.00175)
  b.face([0,y-.0119,.04091],.412,.00124,liner)
  for(const s of [-1,1]){
   b.cylinder([s*.2-.0097,y+.015,.033],[s*.2+.0097,y+.015,.033],.00326,clamp,8,false)
   b.box([s*.202,y-.012,.0415],[.012,.005,.0027],stripe,0,31)
  }
 }else{
  b.box([0,y-.014,.0249],[.431,.0037,.00235],steel,.00062)
  for(const s of [-1,1]){
   b.box([s*.205,y,.0257],[.0166,.00835,.00391],liner,.00119)
   b.face([s*.205,y,.02787],.012,.0027,chassis)
  }
 }
}
