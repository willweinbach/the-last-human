/** Carrier dimensions are registered to the photographed front elevations. The
 * lips are separate solids, so the gap and the side wall survive oblique views. */
import type {Vec} from '../../shared/site.ts'
import type {Model} from './geometry.ts'
import {X,Y,Z,O,TAU,bezier} from './frame.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
const drive=M.area('servers','#f4f3f1',.449,.293)
const blade=M.area('accelerators','#e7e4df',.446,.351)
const clip=M.surface('#35353a',.54,.21,'varnish')
const steel=M.surface('#76797d',.37,.62,'swirls')
const base=M.surface('#1e2225',.46,.29,'iron')
const insert=M.surface('#161918',.51,.107,'abs')
const flash=M.bright('#9bff71',3.36,'blink'),cold=M.bright('#92cef4',2.17,'chase'),idle=M.bright('#eebc69',2.1,'idle')
const colors=[M.surface('#184c7c',.48,.05,'lead'),M.surface('#272727',.48,.05,'lead'),M.surface('#88251f',.48,.05,'lead'),M.surface('#dfaf2a',.48,.05,'lead')]
type Rand=()=>number
export function elevated(b:Model,p:Vec,w:number,h:number,depth:number,metal:M.Paint,photo:M.Paint){
 const [x,y,z]=p
 b.box([x,y,z-depth/2],[w,h,depth],metal,0,15)
 b.face(p,w,h,photo)
}
function driveFace(b:Model,y:number,which:number,rnd:Rand,no:number,code:string){
 const w=.481,h=.0987,z=.015
 const sample=(x:number,v:number,a:number,d:number)=>M.portion(drive,x/1024,(which+v/205)*.2,a/1024,d/1024*.2)
 b.face([0,y,z],w,h,sample(0,0,1024,205))
 // Nineteen individual hot-swappable 2.5" carriers in the 2U unit.
 const left=-.5*w
 const loose=rnd()<.035?Math.floor(rnd()*19):-1
 b.near(6.5,()=>{
  for(let j=0;j<19;j++){
   const x=207.35+j*39.58
   const high=which===2&&j<4
   const front=z+.0065+.0008*rnd()+(high?-.004:j===loose?.023:0)
   const center=left+(x+18)*w/1024
   elevated(b,[center,y-.0141,front],.01725,.0619,front-z,insert,sample(x,67,36.64,129.3))
   if(!high){
    // A forged cam tab is slightly proud of the perforated face.
    b.box([center,y+.0114,front+.00185],[.0097,.0037,.0039],clip,0,23)
    if(rnd()<.21)b.face([center-.0056,y+.0108,front+.00044],.0021,.00245,rnd()<.6?flash:cold)
   }
  }
  const px=(a:number)=>left+a*w/1024
  for(const side of [-1,1]){
   const x=.229*side
   b.box([x,y,z+.013],[.009,.047,.009],clip,.002)
   for(const v of [-1,1]){
    b.box([x,y+v*.024,z+.006],[.012,.007,.016],insert,0,31)
    K.bolt(b,[.231*side,y+v*.0402,z+.0005],.00386,steel)
   }
  }
  // Indicators are seated at the power rocker and activity windows.
  b.disc([px(84),y+.0275,z+.00056],Z,.0067,M.rubber,10)
  b.disc([px(84),y+.0275,z+.00066],Z,.00424,M.patina,10)
  b.disc([px(84),y+.0275,z+.00083],Z,.00352,M.abs,10)
  b.disc([px(116),y+.0275,z+.00065],Z,.00224,rnd()<.85?M.pilot:idle,8)
  b.disc([px(132),y+.0275,z+.00059],Z,.00195,rnd()<.63?flash:M.monitor,8)
  for(const i of [125,167])if(rnd()<.69)b.face([px(i),y+.0101,z+.00062],.003,.00137,rnd()<.66?M.pilot:idle)
  if(no%4===0)b.label([px(130),y-.0359,z+.00043],.043,.0119,{face:'barcode',text:code+no,bg:'#dadcd4',color:'#212125'})
 })
 b.box([0,y-.0493,.016],[w,.0022,.007],base)
}
function archiveFace(b:Model,y:number,which:number,rnd:Rand) {
 const w=.481,h=.0989,z=.015
 b.face([0,y,z],w,h,M.portion(M.storage,0,.2*which,1,.2))
 b.near(8.6,()=>{
  for(let i=0;i<3;i++)for(let k=0;k<2;k++){
   const a=59+308*i,d=19+k*89
   const x=w*((a+145)/1024-.5),t=y+h*(.5-(d+39)/205)
   const tab=x+.0392,r=z+.006+.001*rnd()
   elevated(b,[x,t,r],.136,.03825,r-z+.001,base,M.portion(M.storage,a/1024,(which+d/205)*.2,289/1024,79/1024))
   b.box([tab,t,r+.0021],[.0043,.0164,.0045],M.amber,.0012)
   b.box([tab+.0135,t,r+.0021],[.0055,.0098,.0047],M.ferrule,.001)
   b.face([tab+.0135,t,r+.0048],.0022,.0065,M.darkSteel)
   if(rnd()<.55)b.disc([x-.053,t-.012,r+.0007],Z,.00185,rnd()<.12?idle:flash,6)
  }
  for(const side of [-1,1])K.bolt(b,[.231*side,y-.011,z+.0007],.0041,M.ferrule)
 })
}
export function powerStack(b:Model,mid:number,h=.496){
 b.face([0,mid,.013],.48,h,M.PDU)
 b.box([0,mid-h/2,.02],[.506,.014,.041],base,.003)
 for(let i=0;i<6;i++){
  const y=mid+(i-2.5)*h/6
  b.box([0,y+h/12,.023],[.48,.003,.018],base)
  for(const d of [-1,1])b.box([d*.22,y,.024],[.014,h/9,.024],M.lacquer,.003)
  if(i%2)b.disc([.194,y-.004,.016],Z,.003,M.pilot,8)
 }
}
export function compute(b:Model,rnd:Rand,n:number,code:string,legacy=false){
 for(let i=0;i<4;i++){
  const y=.424+i*.499
  const mode=legacy?i===0&&n%4===0?'reserve':'storage':i===0&&n%3===0?'reserve':i===1&&n%5===2?'storage':'blade'
  if(mode==='reserve'){powerStack(b,y);continue}
  for(let j=0;j<5;j++){
   const t=y+(j-2)*.0998
   const h=4-j
   if(i===3&&j===4&&n%4===2){
    b.face([0,t,.018],.487,.098,M.portion(M.ports,0,.1*Math.floor(rnd()*8),1,.2))
   }else if(rnd()<.032){
    b.box([0,t,.01],[.487,.098,.031],M.vent,.001)
    b.face([0,t,.026],.46,.078,M.meshWire)
    continue
   }else if(mode==='storage')archiveFace(b,t,h,rnd)
   else driveFace(b,t,h,rnd,5*i+j,code+n)
  }
 }
}
export function accelerator(b:Model,rnd:Rand,n:number){
 for(let row=0;row<6;row++){
  const y=.336+row*.333
  b.face([0,y,.019],.481,.328,blade)
  for(let j=0;j<2;j++){
   const t=y+(j-.5)*.164
   b.box([0,t-.08,.022],[.486,.004,.02],base)
   b.face([-.119,t-.052,.0202],.012,.004,rnd()>.6?cold:M.pilot)
   for(const x of [-.222,.222]){
    b.box([x,t,.039],[.014,.086,.019],steel,.003)
    for(const k of [-1,1])b.box([x,t+k*.045,.029],[.017,.014,.036],clip,.002)
    for(const k of [-1,1])b.near(6,()=>K.bolt(b,[x,t+k*.066,.021],.005,steel))
   }
   b.box([0,t,.026],[.021,.019,.015],clip,.003)
   b.box([0,t,.034],[.013,.005,.0033],steel)
   if(j===0){
    for(const dir of [.66,-.66])b.at([0,t,.021],0,()=>b.box(O,[.236,.011,.007],clip),0,dir)
   }
   if(row===3&&j===0)b.label([.114,t-.052,.0202],.06,.013,{text:'A'+n,face:'barcode',color:'#1a1919',bg:'#f0ede4'})
  }
 }
}
export function liquid(b:Model,rnd:Rand,n:number){
 for(const side of [-1,1]){
  const x=side*.252
  b.cylinder([x,.218,.061],[x,2.17,.061],.017,side===1?M.brass:M.ferrule,10)
  for(const y of [.22,.69,1.31,1.82,2.162])b.cylinder([x,y-.012,.061],[x,y+.012,.061],.021,M.aluminum,10,false)
 }
 for(let row=0;row<6;row++){
  const y=.336+row*.333
  b.face([0,y,.019],.481,.328,M.manifold)
  for(const y0 of [y-.082,y+.082]){
   b.box([0,y0-.082,.022],[.48,.004,.018],base)
   for(const side of [-1,1]){
    const x=.204*side,mat=colors[side<0?2:0]
    const p:Vec=[x,y0-.054,.066],end:Vec=[.253*side,y0-.010,.071]
    b.cylinder([x,p[1],.018],p,.012,M.ferrule,8)
    b.cylinder([x,p[1],.044],[x,p[1],.058],.014,mat,8,false)
    b.cylinder([end[0],end[1],.056],[end[0],end[1],.088],.012,M.brass,8)
    b.cable(bezier(p,[x,p[1],.18],[end[0],end[1],.143+.047*rnd()],end,10),.0085,M.braid,7)
   }
   if(rnd()<.73)b.disc([-.13,y0+.014,.026],Z,.003,flash,7)
  }
 }
}
