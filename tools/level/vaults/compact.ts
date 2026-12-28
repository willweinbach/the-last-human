import {type Vec,seeded} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,Y,Z,nY,TAU} from '../frame.ts'
import {nickel,slate,coal,sides,pin,grip} from './common.ts'
import {Vector2} from 'three'
import {press,circle,round} from '../formed.ts'
import {domeScrew} from '../wayplates.ts'
import {faceFit} from './faces.ts'
import {form,flex} from './fabrication.ts'
import {deck} from '../envelope.ts'

const carcass=M.surface('#a6ada6',.411,.334,'enamel')
const ash=M.surface('#999991',.469,.307,'servicemetal')
const verde=M.surface('#326464',.402,.321,'machineSatin')
const silicate=M.surface('#bbc2bd',.428,.614,'zinc')
const stripe=M.surface('#cbad84',.29,.663,'brassPull')
const scuffed=M.surface('#cdd2cf',.501,.327,'serviceEnamel')
const reelPrint=M.photograph('reelCan','#eeefec',.373,.63)
const metalLid=M.portion(reelPrint,.234,.021,.527,.937)
const board=['#e7e4db','#c5cdcf','#a9bdbf','#efe5db','#999e97'].map((c,i)=>
 M.surface(c,.86+i*.012,.013,'archiveBox'))
const cw=.646,depth=2.565,top=2.279,dy=.301
const centers=[-4.186,-3.515,-2.844,-1.005,-.334,.337,1.008,2.847,3.518,4.189]

/** The cover film registers to the physical rim. The adhesive mark's
 * bearing varies independently of the nested stack beneath the lid. */
function lid(b:Model,p:Vec){
 const paint=metalLid,{s:seg,style:mat}=b.patchData(paint)
 const [x,y,w,h]=paint.uv??[0,0,1,1]
 const seed=p[0]*18.1+p[1]*9.73+p[2]*57.456
 const n=48,first=seg.vertices
 const N=b.frame.axis(Y)
 seg.reserve(n+1,3*n)
 seg.put(b.frame.world([0,.046,0]),N,x+.5*w,y+.5*h,mat)
 for(let j=0;j<n;j++){
  const a=j*TAU/n
  seg.put(b.frame.world([.131*Math.cos(a),.046,-.131*Math.sin(a)]),N,x+(.5+.5*Math.cos(a+seed))*w,y+(.5-.5*Math.sin(a+seed))*h,mat)
  seg.tri(first,first+j+1,first+(j+1)%n+1)
 }
}
/** Ten-and-a-half-inch lab cans. The thinner nested press fit catches
 * the glancing work light along both the shoulder and bottom roll. */
export function reelCan(b:Model,p:Vec,openTop:boolean,tone=silicate){
 b.at(p,0,()=>{
  b.cylinder(O,[0,.022,0],.132,tone,48,false)
  b.disc(O,nY,.132,tone,48)
  b.lathe([0,.022,0],[0,.024,0],[[0,.132],[.24,.1334],[.8,.1334],[1,.135]],coal,48,false)
  b.lathe([0,.024,0],[0,.046,0],[[0,.135],[.84,.135],[1,.131]],nickel,48,false)
  if(openTop){
   lid(b,p)
  }
 })
}
/** Drop-front folders have narrow metal stays at the corners and
 * a separate deep overhanging lid. No glued-on facility labels. */
function fileBox(b:Model,p:Vec,i:number,turn:number,serial:number){
 b.at(p,turn,()=>{
  const w=.367,d=.254,h=.127
  b.box([0,.059,0],[w,.118,d],board[i],0,59)
  // Opposite the terminal, the missing call is still in the archive.
  // Sliding cards sit between folded steel rails. The tab is a cut
  // extension of the card; there is no printing on the outer box.
  const no=String(serial).padStart(3,'0')
  const tag=serial===41?M.seal:serial%17===0?verde:serial%9===0?M.ochre:null
  const date=serial===41?'01:12:54':String(1+Math.floor((serial-1)/84)).padStart(2,'0')+' / '+String((serial-1)%28+1).padStart(2,'0')
  b.box([0,.041,.128],[.154,.052,.004],nickel,0,31)
  b.face([0,.041,.1313],.145,.042,M.ivory)
  for(const t of sides){
   b.box([.074*t,.041,.131],[.005,.049,.006],pin,0,31)
   b.box([0,.041+.023*t,.131],[.15,.005,.006],pin,0,31)
  }
  if(tag)b.box([.085,.044,.13],[.016,.03,.002],tag,0,31)
  b.text([-.035,.041,.1326],.044,.018,no,K.char,'label')
  b.text([.031,.041,.1326],.059,.0093,date,K.char,'micro')
  b.box([0,h-.026,0],[w+.006,.052,d+.006],board[i],.0015)
  for(const s of sides){
   // Formed sheet wraps the corners of the box and its overhanging
   // lid independently so the joint still opens. Two staking teeth.
   for(const lid of [false,true]){
    const a=w*.5+(lid?.003:0),z=d*.5+(lid?.003:0)
    const y=lid?.101:.038,h=lid?.047:.071,m=lid?pin:scuffed
    b.box([s*(a-.0046),y,z+.00047],[.0094,h,.00094],m,0,s<0?29:30)
    b.box([s*(a+.00052),y,z-.0053],[.00104,h,.0124],m,0,s<0?30:29)
    for(const t of sides){
     b.face([s*(a-.005),y+h*.31*t,z+.00115],.0048,.0024,coal)
     b.at([s*(a-.005),y+h*.31*t,z+.00128],0,()=>b.face(O,.0048,.00185,nickel),.436)
    }
   }
  }
  b.box([0,.075,d*.5+.002],[w-.018,.002,.004],scuffed,0,24)
 })
}
function stack(b:Model,x:number,y:number,i:number,seed:number,first:number){
 const rand=seeded(seed)
 const n=i===3?7:6
 const parts=[carcass,ash,silicate,M.patina]
 for(let k=0;k<n;k++){
  const z=.154+rand()*.009
  const v=(k-(n-1)/2)*(n===7?.329:.39)
  // One or two stacks are being returned. Empty spaces reveal shelf depth.
  if(rand()<.132&&first+k*2!==41)continue
  if(n===7){
   const count=2+Math.floor(4*rand())
   for(let j=0;j<count;j++){
    reelCan(b,[x+v+rand()*.009,y+j*.046,z],j===count-1,parts[Math.floor(rand()*4)])
   }
  }else{
   const count=rand()<.18?1:2
   const ix=rand()>.78?Math.floor(rand()*5):i%5
   for(let j=0;j<count;j++){
    fileBox(b,[x+v+rand()*.009,y+j*.127,z+rand()*.003-.002],ix,rand()*.045-.022,first+k*2+j)
   }
  }
 }
}
function shelving(b:Model,face:number,i:number){
 b.at(O,face*Math.PI/2,()=>{
  b.box([0,1.201,.006],[depth,2.136,.021],ash,0,16)
  for(let k=0;k<=7;k++){
   const y=.145+k*dy
   b.box([0,y,.16],[depth,.024,.309],k===0?M.zinc:carcass)
   b.box([0,y-.005,.309],[depth,.035,.014],k===0?slate:ash,0,31)
   if(k<7){
    const id=(k===3||k===5&&i%3===1)?3:(k+i)%3
    const aisle=[3,6,2,7,0,9].indexOf(i)
    // June's tray is in the first open aisle. Skip the reel shelf
    // when numbering, but leave a missing box's number unassigned.
    const first=1+aisle*84+12*(k>3?k-1:k)
    stack(b,0,y+.012,id,15131+k*137+i*3457+face*179,first)
   }
  }
  for(const s of sides){
   const x=s*1.237
   b.box([x,1.193,.301],[.042,2.126,.041],slate,.004)
   for(let k=0;k<21;k++){
    const y=.217+k*dy/3
    b.face([x,y,.322],.01,.021,k%3===0?pin:coal)
   }
  }
 })
}
// A soft waist joins the gearbox to the rotating grip pin. Each end
// of the through hole returns to the grip boss, with the outward lip
// machined back for its washer. Dimensions relative to the crank axle.
const blank=[[-.042,.044],[-.04,.067],[-.029,.103],[-.024,.133],
 [-.022,.16],[-.025,.181],[-.028,.195]].map(([x,y])=>new Vector2(x,y))
const nose=Array.from({length:13},(_,i)=>new Vector2(-.029*Math.cos(Math.PI*i/12),.207+.029*Math.sin(Math.PI*i/12)))
const arm=[...blank,...nose,...blank.map(p=>new Vector2(-p.x,p.y)).reverse()]
const bore=circle(0,.207,.012,16)
const land=round(0,.131,.028,.11,.013,4)
const brass=M.surface('#cdab79',.332,.64,'annealed')
function wind(b:Model,i:number){
 b.at([0,1.033,depth*.5+.05],0,()=>{
  b.lathe([0,0,-.031],[0,0,.014],[
   [0,.127],[.59,.138],[.82,.139],[.96,.136],[1,.132]
  ],grip,44)
  b.lathe([0,0,.014],[0,0,.028],[[0,.119],[.35,.12],[.87,.119],[1,.116]],ash,44)
  b.cylinder([0,0,.028],[0,0,.081],.051,nickel,24)
  b.lathe([0,0,.038],[0,0,.074],[
   [0,.08],[.27,.087],[.77,.087],[.92,.081],[1,.072]
  ],coal,32)
  for(let j=0;j<3;j++){
   b.at(O,0,()=>{
    press(b,arm,[bore],.068,.022,verde,verde,.003,.0015)
    b.at([0,0,.039],Math.PI,()=>press(b,arm,[bore],0,.007,verde,verde,.002,.001))
    press(b,land,[],.07,.002,slate,ash,.00088)
    b.cylinder([0,.207,.034],[0,.207,.091],.0119,brass,16)
    b.cylinder([0,.207,.032],[0,.207,.039],.019,slate,16)
    b.cylinder([0,.207,.068],[0,.207,.073],.021,stripe,24)
    b.cylinder([0,.207,.073],[0,.207,.084],.016,nickel,18)
    b.lathe([0,.207,.082],[0,.207,.177],[
     [0,.023],[.043,.025],[.126,.0246],[.219,.022],[.31,.0214],
     [.727,.0242],[.84,.025],[.923,.0244],[.976,.0223],[1,.0188]
    ],grip,24)
    b.disc([0,.207,.1773],Z,.012,pin,18)
    domeScrew(b,[0,.207,.1774],.006,j*.73+i*.64)
    domeScrew(b,[0,.061,.0743],.005,j*.73+i*.24)
   },0,j*TAU/3+i*.76)
  }
  b.lathe([0,0,.073],[0,0,.092],[[0,.059],[.71,.055],[1,.051]],slate,28)
  b.disc([0,0,.0924],Z,.043,faceFit(M.spun,1,1),28)
  b.cylinder([0,0,.0925],[0,0,.095],.031,coal,26)
  b.lathe([0,0,.095],[0,0,i===3?.102:.109],[
   [0,.026],[.65,.026],[.93,.024],[1,.022]
  ],i===3?M.seal:grip,26)
  b.disc([0,0,i===3?.1022:.1092],Z,.021,i===3?M.redPaint:M.abs,24)
 })
}
function carriage(b:Model,i:number){
 const x=centers[i]
 b.at([x,0,0],0,()=>{
  b.solid([0,top/2,.064],[cw,top,depth+.224])
  b.box([0,.088,0],[cw,.095,depth+.104],slate,.009)
  b.box([0,top,0],[cw,.036,depth+.103],carcass,.005)
  for(const s of sides){
   b.box([0,.051,.943*s],[cw-.018,.064,.132],coal,.006)
   b.box([0,1.202,s*(depth/2+.018)],[cw-.012,2.132,.046],carcass,.009)
   const exposed=s<0?i===0||i===3||i===7:i===2||i===6||i===9
   if(exposed)shelving(b,s,i)
   else b.box([s*.163,1.185,0],[.309,2.115,depth],ash,0,s<0?2:1)
  }
  const z=depth*.5+.041
  b.face([0,1.202,z+.00054],.597,2.083,M.portion(M.photograph('wallService',i===5?'#a6b6ba':'#dadcd3',.431,.251),.026+(i%5)*.112,.017,.492,.966))
  form(b,[0,1.199,z],.078,2.129,[
   [.012,.0001],[.012,.005],[.008,.016],[.005,.019]
  ],verde,true,3)
  b.box([0,.179,z+.012],[cw-.023,.086,.031],scuffed,.005)
  for(const s of sides){
   const u=s*.288
   b.box([u,1.198,z+.005],[.027,2.149,.025],nickel,.003)
   for(const y of [.254,1.115,2.194])K.bolt(b,[u,y,z+.018],.007)
   b.box([s*.216,.109,z+.024],[.178,.064,.042],grip,.007)
  }
  wind(b,i)
 })
}
export function compact(b:Model){
 b.room='archive'
 b.part('archive/compact',()=>b.at([-19.08,0,-6.6],Math.PI/2,()=>{
  for(const s of sides){
   const z=s*.943
   b.box([0,.005,z],[9.131,.012,.176],M.zinc,.004)
   b.box([0,.012,z],[9.13,.012,.067],coal,.003)
   b.box([0,.017,z],[9.132,.011,.035],M.ferrule,.002)
   for(let j=0;j<19;j++){
    const x=(j-9)*.497
    b.box([x,.011,z+.065*s],[.031,.003,.021],M.darkSteel)
   }
  }
  // The lamps hang from the roof so the manually driven files can move.
  for(const x of [-1.9245,1.9275]){
   b.at([x,2.645,0],0,()=>{
    K.strip(b,O,2.37,.101,'#fff2d6',22,'work',3.7,3.95)
    for(const s of sides){
     const z=.923*s
     b.cylinder([0,.064,z],[0,deck.archive-2.645,z],.0085,M.darkSteel,8)
     b.cylinder([0,.083,z],[0,.102,z],.027,nickel,6)
     b.box([0,deck.archive-2.679,z],[.074,.068,.096],M.zinc,.006)
    }
    b.cylinder([0,.082,.733],[0,.101,.733],.0135,M.ferrule,8)
    const top=deck.archive-2.713
    b.cylinder([.014,top-.014,.947],[.014,top,.947],.0135,M.ferrule,6)
    b.cylinder([.014,top-.028,.947],[.014,top-.014,.947],.0105,grip,12,true,.012)
    b.cable([...flex([0,.099,.733],[0,.276,.733],[.032,.367,.947],[.023,.629,.947]),
     ...flex([.023,.629,.947],[.0185,.76,.947],[.014,.858,.947],[.014,top-.041,.947]).slice(1),
     [.014,top-.025,.947]],.008,M.conduit,9)
   })
  }
  b.bake(.66,()=>centers.forEach((_,i)=>b.part('archive/mobile/'+i,()=>carriage(b,i))))
 }))
}

