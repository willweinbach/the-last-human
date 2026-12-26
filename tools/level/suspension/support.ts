/** A common trapeze under the hall ducts catches the conduit, the inner
 * ladder-rail hanger and the camera mount. Rods stop at the trapeze web. */
import {rooms} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {deck} from '../envelope.ts'
import {O,TAU} from '../frame.ts'
import {castBox} from './enclosure.ts'
import {signs,fold,patch,zincPlate,rolled,epdm} from './metal.ts'

export const ductSeat=3.660
export const trayBottom=.0105
export const stockH=.0413
export const hallBays=[-12.474,-10.356,-8.944,-7.6,-4.942,-2.824,-.706,.706,2.824,4.942,7.6,8.944,10.356,12.474]
export const crossing=[-2.448,-.941,.941,2.448]

const suspended=(b:Model)=>b.room==='ops'||b.room==='staff'||b.room==='archive'

/** Trapeze and pipe drops may share a suspended ceiling grid. Clear the
 * entire air register, including its rolled trim, before placing a rod.
 * The local run axis on all three suspended ceilings is world X. */
export function clearRegister(b:Model,z:number,arm=0){
 if(!suspended(b))return z
 const [x1,z1,x2,z2]=rooms[b.room].bounds
 for(const k of signs){
  const [x,,v]=b.frame.world([arm*k,0,z])
  for(let row=z1+3;row<z2+.2;row+=4.8){
   if(Math.abs(row-v)>.284)continue
   for(let center=x1+1.5;center<x2-.2;center+=4.8){
    if(Math.abs(center-x)<.295)return z+(center-x+(x>center?.321:-.321))*b.frame.n[0]
   }
  }
 }
 return z
}

/** Find the first surface the threaded drop reaches, including the beam's
 * flange or the flute of the deck. This is shared with envelope.roof. */
export function stop(b:Model,x:number,z:number){
 const [px,py,pz]=b.frame.world([x,0,z])
 const H=deck[b.room]-py
 const [x1,z1,x2,z2]=rooms[b.room].bounds
 if(suspended(b)){
  const grid=(p:number)=>Math.abs(p-.6-1.2*Math.round((p-.6)/1.2))
  if(grid(px-x1)<.023)return H-.0185
  if(grid(pz-z1)<.0235)return H-.017
  return H
 }
 const lengthwise=b.room==='spine'
 const dist=lengthwise?z2-z1:x2-x1,across=lengthwise?x2-x1:z2-z1
 const u=lengthwise?px-x1:z2-pz,t=lengthwise?pz-z1:px-x1
 const inc=dist/Math.ceil(dist/3.66),j=Math.round(t/inc-.52)
 if(Math.abs(t-inc*(j+.52))<.094)return H-.2345
 const edge=Math.abs(u-.19-.38*Math.round((u-.19)/.38))
 if(u<across&&edge<.0695){
  if(edge<=.0455)return H-.05
  // At a flute edge a small spreader plate bears on the rib and gives the
  // full circumference of the coupler a flat mounting surface.
  b.box([x,H-.053,z],[.048,.006,.048],zincPlate,.0009)
  return H-.056
 }
 return H
}

/** Square washer under the web, rod, retaining nut and head coupler.
 * The rod continues through the washer ending a few threads below the nut. */
export function hanger(b:Model,x:number,z:number,low:number,hi=stop(b,x,z),thick=.006){
 if(hi<=low+.045)throw Error('Trapeze lacks clearance in '+b.room)
 const dia=thick*2
 b.cylinder([x,low-.028,z],[x,hi-.015,z],thick,M.ferrule,6,false)
 b.box([x,low-.002,z],[.035,.004,.035],zincPlate,0,59)
 b.cylinder([x,low-.016,z],[x,low-.004,z],dia,M.darkSteel,6,false)
 b.disc([x,low-.016,z],[0,-1,0],dia,M.darkSteel,6)
 b.disc([x,low-.028,z],[0,-1,0],thick,rolled,6)
 b.cylinder([x,hi-.032,z],[x,hi,z],dia,zincPlate,6,false)
 b.disc([x,hi-.032,z],[0,-1,0],dia,zincPlate,6)
}

/** P1000 size hollow channel, bottom web, open top with folded lips.
 * Runs along local X. Cut ends visibly show the profile and dark cavity. */
export function channel(b:Model,x:number,y:number,z:number,L:number){
 b.at([x,y,z],Math.PI*.5,()=>{
  const h=stockH,d=.02065,t=.00265
  const outer:[number,number][]=[[-.011,h-.008],[-.011,h],[-d,h],[-d,0],[d,0],[d,h],[.011,h],[.011,h-.008]]
  const inner:[number,number][]=[[.011,h-.008],[.0135,h-.008],[.0135,h-t],[d-t,h-t],[d-t,t],[-d+t,t],[-d+t,h-t],[-.0135,h-t],[-.0135,h-.008],[-.011,h-.008]]
  fold(b,outer,-L*.5,L*.5,M.zinc)
  fold(b,inner,-L*.5,L*.5,M.darkSteel)
  // A pair of cut lips at the exposed ends catches the light.
  for(const s of signs){
   const end=s*L/2
   b.plane([0,t*.5,end],[s*stockH,0,0],[0,t,0],rolled)
   for(const j of signs){
    b.plane([j*(d-t*.5),(h+t)*.5,end],[s*t,0,0],[0,h-t,0],rolled)
    b.plane([j*.0145,h-t*.5,end],[s*.007,0,0],[0,t,0],rolled)
   }
  }
 })
}

/** Full-width independent support for a rectangular duct. An isolating
 * rubber strip sits under each side seam. Pipes, lights and camera mounts
 * attach to the steel channel, without penetrating the skin of the duct. */
export function ductSupport(b:Model,w:number,h:number,z:number,height=.014){
 const y=-h*.5-height-stockH
 const offset=w*.5+.055
 channel(b,0,y,z,w+.168)
 for(const k of signs){
  hanger(b,k*offset,z,y)
  b.box([k*(w*.5-.036),-h*.5-height*.5,z],[.072,height,.035],epdm,0,51)
 }
}

export function bayPositions(L:number,spacing=2.55){
 const n=Math.max(1,Math.ceil(L/spacing))
 return Array.from({length:n},(_,i)=>(i+.5)*L/n-L*.5)
}

/** North Hall luminaire feed. Four short rods land on the crossover's
 * lower strut, directly under the tray. The other drops reach the deck.
 * A short conduit passes above the pipe and lands on a tray-mounted box. */
export function lampFeed(b:Model,s:number,z:number,y:number){
 const x=s*.942
 const luminaire=y+.0835
 for(const k of signs){
  const v=z+k*1.04
  const over=Math.abs(Math.abs(v)-6.6)<.21
  const top=over?3.615-stockH-trayBottom:stop(b,x,v)
  b.cylinder([x,luminaire,v],[x,top,v],.0059,M.ferrule,7,false)
  b.cylinder([x,top-.038,v],[x,top,v],.0115,zincPlate,6)
  b.box([x,luminaire+.004,v],[.118,.01,.036],rolled,.001)
  b.cylinder([x,luminaire+.008,v],[x,luminaire+.034,v],.012,M.patina,6)
 }
 const side=z<0?-1:1
 const j=z+side*.795,t=z+side*.945
 const end=s*1.746
 b.box([end,3.155,t],[.105,.05,.144],M.cast,.006)
 b.box([end,3.181,t],[.11,.007,.149],zincPlate,.002)
 for(const k of signs){
  b.cylinder([end+k*.037,3.184,t+.058],[end+k*.037,3.188,t+.058],.005,M.ferrule,6)
  b.box([s*1.701,3.134,t+k*.049],[.024,.015,.019],M.darkSteel)
 }
 b.cylinder([x,luminaire,j],[x,luminaire+.017,j],.019,anodizedSleeve,6)
 b.cylinder([x,luminaire+.016,j],[x,luminaire+.04,j],.014,zincPlate,9,false)
 b.cylinder([end,3.184,t],[end,3.199,t],.019,anodizedSleeve,6)
 b.cylinder([end,3.196,t],[end,3.221,t],.014,zincPlate,9,false)
 const rise=.432+.014*Math.cos(z*1.384+s)
 b.cable([[x,luminaire+.039,j],[x,3+rise,j],[s*1.143,3+rise-.01,j+side*.028],
  [s*1.438,3.378,j+side*.086],[s*1.625,3.414,t],[end,3.4,t],[end,3.22,t]],.0104,M.conduit,7,.113)
}
const anodizedSleeve=M.surface('#676c72',.44,.613,'titan')

/** Hollow-section brace on two welded shoes. The exposed return panels
 * above the wall cap project 118 mm from the wall axis. The two shoes
 * fill the resulting 22 mm space behind the ends of the transverse tube. */
export function transverse(b:Model,z:number){
 const y=3.604,seat=rooms.spine.bounds[2]-.118
 b.at([0,y,z],Math.PI/2,()=>castBox(b,O,.098,.076,5.72,.0065,M.zinc,3))
 b.cylinder([-2.721,y-.03755,z+.023],[2.721,y-.03755,z+.023],.0012,rolled,6)
 for(const k of signs)b.at([k*seat,y,z],-k*Math.PI/2,()=>{
  // Steel backplate over a thin elastomer pad. Each fixing has a washer.
  b.box([0,0,.0015],[.174,.159,.003],epdm)
  b.box([0,0,.008],[.178,.163,.01],zincPlate,.0016)
  for(const v of signs)for(const h of signs){
   const x=v*.070,u=h*.057
   b.cylinder([x,u,.013],[x,u,.016],.012,rolled,16)
   b.lathe([x,u,.016],[x,u,.025],[[0,.009],[.82,.009],[1,.0078]],M.darkSteel,6)
  }
  castBox(b,[0,0,.0175],.098,.076,.009,.0015,anodizedSleeve,2)
  // Two cheeks capture the tube above the bearing shelf. The retaining
  // pin is accessible from either aisle and is clear of the wall anchors.
  b.box([0,-.041,.086],[.111,.006,.146],M.patina,.0012)
  for(const v of signs){
   b.box([v*.052,0,.081],[.006,.076,.136],zincPlate,.0012)
   b.cylinder([v*.055,0,.097],[v*.058,0,.097],.015,rolled,20)
   b.lathe([v*.058,0,.097],[v<0?-.071:.066,0,.097],[[0,.011],[.85,.011],[1,.0096]],anodizedSleeve,6)
   if(v<0){
    b.cylinder([-.071,0,.097],[-.077,0,.097],.00528,M.ferrule,12)
    // The exposed tail has 2.7 turns at a 1.75 mm pitch. The flanks
    // slope into the core of the bolt, with the thread crest at 6 mm.
    patch(b,rolled,36,2,(u,h)=>{
     const a=TAU*2.7*u,r=.006-.00078*Math.abs(2*h-1)
     return [-.07164-.00175*2.7*u-.0012*(h-.5),r*Math.cos(a),.097+r*Math.sin(a)]
    },[.366,.008],true)
   }
  }
 })
}

