/** Front of an inset electrical enclosure and a separately fabricated service
 * riser. Dimensions are in metres, measured from the face of the wall.
 * A service cap carries the ends of each conduit through the lining. */
import type {Model} from './geometry.ts'
import * as M from './material.ts'
import {domeScrew} from './wayplates.ts'
import {O,Z} from './frame.ts'

const hairline=M.surface('#a9acab',.325,.79,'swirls')
const satin=M.surface('#bec4c3',.41,.68,'aluminum')
const cast=M.surface('#c2c0b9',.48,.56,'casting')
const oil=M.surface('#353939',.39,.38,'iron')
const flexible=M.surface('#727570',.43,.43,'conduit',17)
const brush=M.surface('#2e3337',.545,.087,'grip')
const flange=M.surface('#a1a8ac',.46,.66,'titan')
const insert=M.surface('#202529',.48,.48,'machineSatin')
const soft=M.surface('#25272b',.71,.014,'rubberBoot')

export function quarterTurn(b:Model,x:number,y:number,z:number,theta:number){
 b.at([x,y,z],0,()=>{
  b.cylinder([0,0,-.0004],[0,0,.0017],.0164,soft,16)
  b.lathe([0,0,.0017],[0,0,.0062],[[0,.0156],[.72,.0156],[1,.0136]],hairline,16)
  b.disc([0,0,.0064],Z,.0108,insert,16)
  b.cylinder([0,0,.0065],[0,0,.0071],.0091,satin,16)
  b.disc([0,0,.0073],Z,.0043,M.obsidian,10)
  for(const s of [-1,1])b.face([s*.0048,0,.00735],.0036,.0026,M.voidMat)
  b.face([0,.01195,.0067],.0014,.0029,oil)
 },0,theta)
}

export function knuckle(b:Model,x:number,y:number,z:number,s=1){
 b.at([x,y,z],0,()=>{
  // The leaves lap onto the reveal on opposite sides of a stainless pin.
  b.box([.017*s,0,.0018],[.032,.055,.0045],satin,.001)
  b.box([-.006*s,0,-.011],[.005,.063,.033],M.darkSteel,.0011)
  for(let i=-1;i<=1;i++){
   b.cylinder([0,.022*i-.01035,.005],[0,.022*i+.01035,.005],.0077,i===0?hairline:satin,12)
  }
  b.cylinder([0,-.033,.005],[0,.033,.005],.0048,oil,10)
  for(const t of [-1,1]){
   b.cylinder([0,t*.032,.005],[0,t*.035,.005],.0068,cast,10)
   domeScrew(b,[.022*s,.0154*t,.004],.0037,t*x*27)
  }
 })
}

function ferrule(b:Model,x:number,y:number,z:number,r:number,side:number){
 b.cylinder([x,y,z],[x,y+side*.009,z],r*1.57,hairline,6)
 b.cylinder([x,y+side*.008,z],[x,y+side*.023,z],r*1.32,satin,12)
 b.cylinder([x,y+side*.023,z],[x,y+side*.026,z],r*1.295,oil,12)
 b.cylinder([x,y+side*.026,z],[x,y+side*.035,z],r*1.41,flange,8)
 b.cylinder([x,y+side*.035,z],[x,y+side*.038,z],r*1.177,hairline,12)
}
function saddle(b:Model,x:number,y:number,z:number,r:number){
 const d=z+r+.0011
 for(const sign of [-1,1]){
  b.box([x+sign*(r+.011),y,z-r+.002],[.022,.017,.0035],hairline,.001)
  b.box([x+sign*(r+.0009),y,z],[.0027,.017,r*2],satin)
  domeScrew(b,[x+sign*(r+.013),y,z-r+.0038],.0044,y*14)
 }
 b.box([x,y,d],[r*2+.0046,.017,.0033],satin,.0012)
}

/** Insulated, removable filter bank. Outer lip and vanes project on separate
 * planes. The folded lips catch the ceiling strip when crossing an aisle. */
function grille(b:Model,width:number,y:number,z:number,n:number){
 const span=Math.min(.346,width*.621),h=n*.018+.032
 b.at([-.008,y,z],0,()=>{
  b.box([0,0,.0014],[span+.012,h+.012,.0032],oil,.0011)
  b.box([0,0,.004],[span,h,.007],cast,.002)
  // Registered centres of the nineteen slots in the 4K face, in 1080ths.
  const first=101,pitch=47.54
  const opening=M.photograph('breakerDuct','#b7bdbe',.487,.45)
  b.face([0,0,.0077],span-.021,n*.018,M.portion(opening,0,(first-.5*pitch)/1080,1,n*pitch/1080))
  b.near(8,()=>{
   for(let i=0;i<n;i++){
    const u=(i-(n-1)/2)*.018
    b.face([0,u,.0087],span-.044,.0041,M.surface('#373b40',.71,.12,'filter'))
    b.at([0,u+.0055,.0121],0,()=>b.box(O,[span-.044,.0023,.0111],satin,.0007),.46)
   }
   for(const x of [-1,1])for(const v of [-1,1])
    domeScrew(b,[x*(span/2-.0083),v*(h/2-.0075),.0076],.00345,x+y*v)
  })
 })
}
export function distributionDoor(b:Model,x:number,y:number,z:number,a:number,i:number,cap:number){
 b.at([x,y,z],0,()=>{
  b.solid([0,0,.033],[a+.064,1.196,.067])
  b.box([0,0,.009],[a+.064,1.196,.021],M.darkSteel,.004)
  b.box([0,0,.022],[a+.048,1.179,.014],flange,.002)
  b.box([0,0,.029],[a+.013,1.151,.011],soft,.0025)
  b.box([0,0,.039],[a,1.14,.018],cast,.0045)
  b.face([0,0,.04845],a-.009,1.131,M.photograph('breakerDoor',i%3===1?'#ccd2d9':'#aaaeb0',.473,.24))
  grille(b,a,-.408,.0485,i%2===0?8:6)
  if(i%3)grille(b,a,.409,.0485,6)
  for(const v of [-.392,.035,.408])knuckle(b,-a*.5,v,.0482)
  for(const v of [-.349,.318])quarterTurn(b,a/2-.058,v,.0484,v*.11+i%2*1.56)
  for(const side of [-1,1]){
   const X=.157*side,z0=.015,r=.0128
   const top=cap-y-.024
   b.cylinder([X,.596,z0],[X,top,z0],r,side===-1?satin:M.zinc,14,false)
   ferrule(b,X,.596,z0,r,1)
   b.box([X,top+.012,.017],[.091,.024,.045],oil,.002)
   ferrule(b,X,top,z0,r,-1)
   if(top>.92)saddle(b,X,(top+.596)/2,z0,r)
   for(const t of [-1,1])domeScrew(b,[side*(a/2+.015),.575*t,.0294],.005,side*t)
  }
 })
}

/** Recessed boxes and full-height conduit. The tubing ends at the box
 * entries, leaving space for the glands and removable four-screw lids. */
export function riser(b:Model,x:number,z:number,base:number,cap:number,variant:number){
 const half=(cap-base)/2
 b.at([x,base,z],0,()=>{
  b.solid([0,half,.049],[.509,2*half,.104])
  b.box([0,half,.009],[.509,2*half,.023],M.darkSteel,.004)
  b.box([0,half,.026],[.479,2*half-.022,.016],M.zinc,.003)
  b.face([0,half,.0344],.468,2*half-.029,M.photograph('riserBack','#c8ccd1',.498,.618))
  for(const y of [.037,2*half-.037]){
   b.box([0,y,.052],[.482,.072,.074],oil,.005)
   b.box([0,y,.09],[.456,.056,.011],satin,.004)
   for(const s of [-1,1])domeScrew(b,[s*.217,y,.096],.005,s+y)
  }
  for(let i=0;i<4;i++){
   const X=(i-1.5)*.116,r=i===0?.018:i===1?.015:.0125
   const D=.035+r,top=2*half-.073
   const j=(variant+i)%3
   const Y=half*(.75+.13*j)
   const box=i<2||i===3,lower=box?Y-.058:top,mat=i===0?flexible:i===3?brush:satin
   b.cylinder([X,.073,D],[X,lower,D],r,mat,12,false)
   ferrule(b,X,.073,D,r,1)
   ferrule(b,X,top,D,r,-1)
   if(box){
    b.cylinder([X,Y+.058,D],[X,top,D],r,mat,12,false)
    ferrule(b,X,lower,D,r,-1)
    ferrule(b,X,Y+.058,D,r,1)
    b.box([X,Y,.063],[.101,.116,.058],cast,.004)
    b.box([X,Y,.093],[.104,.114,.0034],soft,.001)
    b.box([X,Y,.097],[.106,.116,.006],satin,.0018)
    for(const s of [-1,1])for(const t of [-1,1])
     domeScrew(b,[X+.043*s,Y+.047*t,.1],.00415,s*t*.61+i)
    if(i===1)b.disc([X,Y,.10045],Z,.0145,hairline,16)
   }
   for(const u of [.246,.776])saddle(b,X,u*2*half,D,r)
  }
 })
}
