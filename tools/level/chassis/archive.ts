/** Serviceable tape archive filling a 45U bay. The electronics occupy a
 * shallow rear compartment to leave 102 mm clear inside the media drawer. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {Z} from '../frame.ts'
import {U,boltX,center,blank,ears,ear,barrel,lip,guide,sides,grip,polish,elastomer,lightPipe,lock} from './hardware.ts'
import {formed} from './formed.ts'
import {register,elevated} from './register.ts'
import {environmental} from './cladding.ts'
import {rectifier,battery} from './power.ts'
const sleeve=M.photograph('rackLibrary','#c0c3c7',.46,.278)
const deck=M.photograph('libraryDeck','#eeeef1',.479,.118)
const mail=M.photograph('tapeSpines','#e6e3db',.52,.039)
const signal=M.bright('#95d5a1',1.23,'blink')
const hatch=M.surface('#191c1e',.392,.087,'toughCase')
const pressure=M.surface('#8c8882',.32,.512,'swirls')
const slot=M.surface('#171818',.776,.07,'grip')
const paint=M.surface('#404449',.418,.386,'powder')
const gripEdge=M.surface('#515455',.376,.351,'fingerprint')
const stock=['#292c2f','#22727e','#bbae96','#934637'].map(c=>M.surface(c,.51,.053,'abs'))
const paperStock=['#b6b6ae','#d5d3ca','#c7c2ae'].map(c=>M.surface(c,.632,.019,'paper'))
const cuts=[0,79,159,237,316,389,460,530,596,660,724,786,850]

function drawer(b:Model,low:number,index:number){
 const t=center(low,3),z=.0145
 const origin=index%2?362:2
 const {x,y,rise,slice}=register(b,t,3*U-.00184,z,sleeve,origin,origin+352,0,.438)
 b.box([0,t,.006],[.4826,3*U-.00166,.012],barrel,0,31)
 for(const d of sides){
  const left=d===1?702:5,L=.0076+(index===3&&d===1?.009:0)
  // Recessed hand well. A narrow separate die return gives a lit edge
  // on the outside of the grip and the installed release tab.
  rise(left,origin+5,left+571,origin+347,L,guide)
  const a=d===1?1178:14,top=origin+66
  const q=x(a+42)
  formed(b,[q,y(origin+177),z+L+.0012],.0307,.079,.0013,.008,.00082,slice(a,top,a+84,top+223),gripEdge)
  b.box([q+.009*d,t,z+L+.0027],[.003,.063,.0053],gripEdge,0,31)
  const catchX=d===1?705:551
  rise(catchX,origin+154,catchX+24,origin+212,L+.00194,pressure)
  if(d===1){
   const h=origin+185
   rise(829,h-20,1063,h+22,L+.0013,hatch)
   b.plane([x(946),y(h+16),z+L+.0026],[.078,0,0],[0,.0019,-.0023],polish)
  }
  const u=d*boltX
  b.box([u,t,.0127],[.017,3*U-.0027,.006],paint,0,31)
  for(const v of sides)ear(b,u,t+v*U,.0157)
 }
 rise(586,origin+4,694,origin+348,.0065,barrel)
 lightPipe(b,0,t+.046,z+.0066,index%4===0?signal:M.monitor,.0032,.003)
 if(index%2===0)lock(b,[0,t-.042,z+.00679],.0068,.125*index)
}

function tapeDrive(b:Model,low:number){
 const z=.0202,t=center(low,2)
 b.box([0,t,.0096],[.4826,.0872,.017],paint,0,31)
 for(const s of sides){
  const x=s*.0956
  formed(b,[x,t,z],.1485,.083,.0056,.004,.0017,deck,barrel)
  // Fit the shutter lip, vent returns and the plunger to the blade
  // positions in the drive study. The shutter sits inside the face.
  const fit=(u:number)=>x+.1451*(u/750-.5),at=(v:number)=>t+.0796*(.5-v/422)
  const e=fit(658)
  elevated(b,[e,at(122),z+.00237],.0156,.00947,.00243,gripEdge,M.portion(deck,.831,.229,.099,.116))
  b.plane([fit(300),at(234),z+.00096],[.086,0,0],[0,.00217,-.0019],hatch)
  for(const v of [310,335,360])b.plane([x,at(v),z+.0007],[.134,0,0],[0,.0012,-.00127],gripEdge)
  for(let i=0;i<3;i++){
   const light=i===0?s===1?M.pilot:signal:i===1&&low===23&&s===1?M.status:M.monitor
   b.disc([fit(662),at(176+34*i),z+.00027],Z,.00169,light,9)
  }
  b.face([s*.195,t,.01845],.037,.063,M.meshWire)
  for(const v of [-1,0,1])b.box([s*.195,t+v*.017,.0198],[.038,.0023,.0039],polish,0,31)
 }
 ears(b,t,2,.0181)
}
function cartridge(b:Model,x:number,t:number,z:number,id:number,cell:number){
 const m=stock[id%4]
 formed(b,[x,t,z],.1054,.02155,.102,.00171,.00064,m,m,2)
 b.face([x,t+.0084,z+.00019],.099,.00073,gripEdge)
 // Vary the barcode field independently of the write-inhibit slider.
 // Each cell gets a distinct pair of native crops from the paper stock.
 const row=(i:number)=>(cuts[i]+cuts[i+1])*.5/850
 const tab=M.portion(mail,.038,row(id)-.023,.076,.046)
 const tilt=Math.sin(x*401+t*119+id)
 b.at([x+.002*tilt,t+.00042*tilt,z],0,()=>{
  b.box([0,0,.00032],[.051,.0128,.00064],paperStock[id%3],0,31)
  for(let i=0;i<2;i++){
   const record=(cell*5+i*(7*Math.floor(cell/12)+9))%12
   const paper=M.portion(mail,.338+i*.148,row(record)-.017,.148,.034)
   b.face([-.0095+i*.019,0,.00069],.019,.0091,paper)
  }
 },0,.014*tilt)
 elevated(b,[x-.0427,t,z+.00095],.008,.011,.001,slot,tab)
 for(const d of sides)b.box([x+.042+d*.0034,t,z+.00038],[.00112,.0135,.00077],m,0,31)
}
function library(b:Model,low:number,rnd:()=>number){
 const t=center(low,5)
 b.box([0,t,-.117],[.465,.218,.019],slot,0,31)
 for(const s of sides){
  b.box([s*.229,t,-.042],[.023,.22,.132],paint,0,31)
  b.box([0,t+s*.105,-.041],[.436,.01,.139],barrel,0,31)
  b.box([0,t+s*.104,.032],[.436,.011,.009],gripEdge,0,31)
 }
 for(let k=0;k<4;k++){
  const x=(k-1.5)*.1088
  for(let j=0;j<8;j++){
   const y=t+(j-3.5)*.0249
   if((k*9+j+low)%13===0){
    b.face([x,y,-.1073],.102,.023,M.meshWire)
    continue
   }
   const tint=rnd()<.21?Math.floor(rnd()*4):k+low+(j>3?3:0)
   const id=(tint+Math.floor(rnd()*3)*4)%12
   const z=.0165+rnd()*.0023+(k===2&&j===6?.012:0)
   cartridge(b,x,y,z,id,k*8+j+(low===36?32:0))
  }
 }
 for(let j=-3;j<=3;j++)b.box([0,t+j*.0249,-.044],[.433,.0021,.126],lip,0,28)
 for(let k=-1;k<=1;k++)b.box([k*.1088,t,-.041],[.0022,.2,.134],grip,0,19)
 b.face([0,t,.0352],.435,.198,M.clear)
 for(const d of sides){
  const x=.2245*d
  b.box([x,t,.03],[.016,.22,.016],gripEdge,0,31)
  b.box([x-.0068*d,t,.035],[.004,.198,.0048],elastomer,0,31)
  for(const v of sides)ear(b,x+.004*d,t+v*.091,.038)
 }
 lock(b,[.225,t,.0384],.0066,low*.117)
}
function controller(b:Model){
 const t=center(18,3)
 b.box([0,t,.011],[.4826,3*U-.0018,.018],barrel,0,31)
 environmental(b,0,t,.03,.217,11)
 for(const s of sides){
  formed(b,[.166*s,t,.0235],.092,.113,.004,.004,.001,M.meshWire,grip)
  for(let j=0;j<8;j++)b.plane([.166*s,t+(j-3.5)*.013,.026],[.089,0,0],[0,.0035,-.005],lip)
 }
 ears(b,t,3,.02)
}
export function tapeBank(b:Model,rnd:()=>number){
 rectifier(b,center(0,3),3*U,1)
 battery(b,center(3,2),2*U,2)
 blank(b,5,1)
 for(let i=0;i<4;i++)drawer(b,6+i*3,i)
 controller(b)
 tapeDrive(b,21)
 tapeDrive(b,23)
 library(b,25,rnd)
 drawer(b,30,4)
 drawer(b,33,5)
 library(b,36,rnd)
 rectifier(b,center(41,3),3*U,3)
 blank(b,44,1)
}
