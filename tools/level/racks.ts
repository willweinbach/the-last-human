import {rooms,seeded,type Vec,type Room} from '../../shared/site.ts'
import {Model} from './geometry.ts'
import {X,Y,Z,nX,nY,nZ,TAU,O,mul,offset,fillet,bezier,catenary,deg} from './frame.ts'
import type {Circuit} from '../../shared/level.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
export const cable=(s:string)=>M.surface(s,.46,.02,'lead')
export const cords=[cable('#1b4e8a'),cable('#123461'),cable('#2669a6'),cable('#c49016'),cable('#20252d'),cable('#111112'),cable('#b6c1c2'),cable('#8e2421')]
const cap=M.surface('#25282b',.42,.55,'enamel')
const coal=M.surface('#13161b',.49,.44,'iron')
const edge=M.surface('#424953',.3,.67,'titan')
const drive=M.area('servers','#dfebf5',.38,.4)
const accelerator=M.area('accelerators','#d8e4ef',.4,.41)
const switchPanel=M.area('switches','#d7dfe1',.41,.37)
const loom=M.area('rackback','#c1cfd9',.41,.35)
const magazines=M.area('drives','#c1cbd1',.42,.46)
const panelMat=M.surface('#0f1318',.27,.46,'screen')
const lamps=[M.bright('#64fec1',3.45,'blink'),M.bright('#a6ff70',2.32,'server'),M.bright('#82cfff',2.4,'chase'),M.bright('#ffc044',2.94,'idle'),M.bright('#40f2ab',2.28,'blink')]
type Type='data'|'gpu'|'switch'|'storage'|'patch'
const H=2.346
export function rack(b:Model,p:Vec,yaw:number,n:number,code:string,style:Type='data',width=.665,hero=false){
 const rnd=seeded(4037*n+code.charCodeAt(0)*885)
 const w=width-.007,d=1.095
 const tag=code+' '+String(n).padStart(2,'0')
 const front=d/2,base=style==='storage'?M.ebony:cap
 const fine=hero||n%4===1
 const back=b.room!=='spine'
 b.at(p,yaw,()=>{
  b.solid([0,H/2,0],[width,H,d+.11])
  b.bake(.64,()=>{
   b.box([0,H/2,0],[w-.014,H-.022,d-.018],coal,.009)
   for(const end of [-1,1]){
    b.box([end*(w/2-.025),H/2,0],[.05,H,d],base,.005)
    b.box([end*(w/2-.01),H/2,0],[.018,H-.155,d-.083],cap,.004)
   }
   for(const y of [.091,H-.069])b.box([0,y,0],[w,.128,d+.025],base,.009)
  })
  b.at([0,0,front],0,()=>{
   b.box([0,.071,0],[w-.043,.091,.034],M.rubber,.006)
   for(const sign of [-1,1]){
    const x=sign*(w/2-.028)
    b.box([x,1.16,.017],[.055,2.286,.083],cap,.008)
    b.box([x+sign*.016,1.16,.061],[.008,2.26,.005],edge)
    b.box([sign*.248,1.17,.012],[.021,2.05,.035],M.patina)
   }
   // An actual rack is built up from bays. Insert a panel into each recessed carrier.
   b.bake(.86,()=>{
    if(style==='patch')wireBack(b,fine,rnd)
    else if(style==='gpu')gpuBank(b,rnd)
    else if(style==='switch')switchBank(b,rnd,fine)
    else if(style==='storage')tapeBank(b,rnd)
    else computeBank(b,rnd,fine)
   })
   const cover=style!=='switch'&&style!=='patch'&&n%3===2
   if(cover){
    b.face([0,1.17,.046],w-.103,2.074,M.clear)
    for(let i=0;i<4;i++)b.box([w/2-.075,.298+i*.56,.059],[.029,.102,.033],M.ebony,.006)
   }
   // Lock spindle with a real inset and small badge.
   const left=-w*.5+.038
   b.box([left,1.107,.071],[.044,.278,.028],edge,.009)
   b.box([left,1.116,.087],[.029,.213,.01],M.rubber,.003)
   b.box([left,1.127,.099],[.022,.173,.027],M.ebony,.005)
   b.disc([left,1,.091],Z,.011,M.polished,10)
   b.face([left,1,.0916],.0035,.012,M.obsidian)
   b.box([0,H-.067,.036],[w-.073,.115,.057],K.graphite,.006)
   b.face([-.12,H-.069,.066],.244,.08,n%7===3?M.caution:M.labelWhite)
   b.text([-.155,H-.069,.0665],.16,.054,tag,K.char,'wide')
   b.label([-.031,H-.069,.0666],.046,.05,{text:code,face:'barcode',color:'#111314'})
   b.label([.197,H-.07,.0665],.047,.045,{text:'logo',face:'logo',color:'#b5c2cb'})
   const alert=n%9===3
   b.box([.093,H-.067,.068],[.088,.013,.009],alert?M.faultLED:M.bright('#66eab1',1.52,'server'),.001)
   if(fine&&b.room==='spine'){
    b.light([.093,H-.065,.12],Z,alert?'#ff3145':'#4feabd',alert?1.23:.49,[.075,.02],1.1,alert?'hazard':'server')
   }
   b.near(4.7,()=>{
    for(let i=0;i<12;i++)for(let side of [-1,1]){
     b.disc([side*.248,.208+.178*i,.031],Z,.0074,M.darkSteel,6)
     b.disc([side*.248,.208+.178*i,.0316],Z,.0036,M.obsidian,6)
    }
    b.face([left,1.65,.066],.026,.178,M.labelWhite)
    b.label([left,1.65,.067],.11,.018,{text:tag,face:'barcode',color:K.char,turn:Math.PI/2})
    for(let y of [.155,2.197])b.box([0,y,.042],[w-.064,.036,.045],edge,.003)
   })
  })
  if(back)b.at([0,0,-front],Math.PI,()=>{
   b.face([0,1.17,.014],w-.092,2.074,M.area('rackback','#c1cdd8',.48,.34))
   for(let i of [-1,1])b.box([i*(w/2-.028),1.16,.017],[.055,2.286,.083],cap,.006)
   b.box([0,.995,.066],[w,.025,.043],M.ebony,.004)
   b.face([0,H-.073,.016],.27,.061,M.labelWhite)
   b.text([0,H-.073,.017],.21,.042,tag,K.char,'wide')
  })
  if(hero||n%3===0){
   b.box([0,H-.012,0],[w-.127,.058,d-.184],M.meshWire,.006)
   for(let j=0;j<(hero?5:3);j++){
    const x=-.22+.09*j,z=(rnd()-.5)*.5
    const hi=.47+rnd()*.27,shift=.07+rnd()*.25
    const pts=bezier([x,H,z],[x,H+hi,z],[x+shift,H+hi,z-.13],[x+shift,H+.723,-.16+rnd()*.26],9)
    b.tube(pts,(j%3===0?.028:.018),cords[(j+n)%5],6)
   }
  }
 })
}
function wireBack(b:Model,hero:boolean,rnd:()=>number){
 for(let i=0;i<2;i++)b.face([0,.673+i*1.01,.033],.546,1.014,loom)
 for(let j=0;j<9;j++){
  const x=(j>4?-1:1)*(.216+.012*(j%5)),z=.071+.009*rnd()
  b.tube([[x-.005,.142,z],[x,.75,z],[x-.011,1.1,z],[x,1.7,z],[x+.009,2.18,z]],.009,cords[j>=4?4:j%4],5)
 }
 const total=hero?17:9
 b.near(8.7,()=>{
  for(let i=0;i<total;i++){
   const y=.237+(i+.5)*1.846/total
   const back=.05+rnd()*.096,side=i%5===0?-1:1
   for(let j=0;j<(hero?4:2);j++){
    const x=side*(.066+j*.019)
    const p:Vec=[x,y,.042]
    b.box(p,[.018,.017,.039],K.graphite)
    b.tube(bezier(p,[x,y,back+.09],[.21*side,y-.05,.12],[.245*side,y-.097+.018*j,.074],7),.0056,cords[side===1?(i%4===2&&j===0?3:2):4],5)
   }
  }
 })
 for(let k=0;k<5;k++)for(let sign of [-1,1])b.box([.236*sign,.29+k*.412,.098],[.086,.022,.019],M.rubber,.004)
}
function rail(b:Model,x:number,y:number,w:number,h:number,z=.022){
 b.box([x,y,z],[w,h,.034],edge,.002)
 b.box([x,y,z+.016],[w+.003,h*.8,.017],cap,.002)
}
function gpuBank(b:Model,rnd:()=>number){
 for(let row=0;row<6;row++){
  const y=.336+row*.333
  b.face([0,y,.019],.481,.328,accelerator)
  for(let j=0;j<2;j++){
   const t=y+(j-.5)*.164
   b.box([0,t-.08,.022],[.486,.005,.02],coal)
   b.face([-.12,t-.061,.023],.012,.004,lamps[(row+j)%3])
   for(const x of [-.225,.225])b.box([x,t,.039],[.014,.086,.041],edge,.003)
  }
 }
}
function computeBank(b:Model,rnd:()=>number,fine:boolean){
 for(let i=0;i<4;i++){
  const y=.424+i*.499
  const start=Math.floor(rnd()*4)
  for(let j=0;j<5;j++){
   const t=y+(j-2)*.0998
   const h=(j+start)%5
   if(i===3&&j===4&&rnd()<.39){
    b.face([0,t,.015],.48,.098,M.portion(switchPanel,0,0,1,.21))
   }else if(rnd()<.046){
    b.box([0,t,.01],[.487,.098,.031],M.meshWire)
    continue
   }else b.face([0,t,.014],.484,.098,M.portion(drive,0,.2*h,1,.2))
   b.box([0,t-.046,.021],[.48,.004,.019],panelMat)
   const col=lamps[Math.floor(rnd()*lamps.length)]
   b.face([-.207,t+.026,.016],.006,.0049,col)
   b.face([-.179,t+.026,.016],.012,.004,lamps[1])
   if(rnd()<.61)for(let i=0;i<3;i++)b.face([.17-.074*i,t-.027,.016],.005,.004,lamps[i===1?0:2])
   if(fine||j%2===1)for(const x of [-.231,.231])b.box([x,t,.029],[.012,.064,.023],cap,.002)
   b.near(3.55,()=>{
    if(fine){
     for(let x=-.121;x<.204;x+=.0385)b.box([x,t-.003,.017],[.002,.052,.007],coal)
     b.box([-.168,t+.001,.021],[.042,.008,.014],K.graphite)
    }
   })
  }
 }
}
function switchBank(b:Model,rnd:()=>number,hero:boolean){
 for(let j=0;j<4;j++){
  const y=.425+j*.4975
  b.face([0,y,.024],.48,.49,switchPanel)
  b.box([0,y-.246,.045],[.48,.014,.054],cap,.002)
  for(let k=0;k<12;k++){
   const x=-.13+Math.floor(rnd()*20)*.014,y0=y-.225+.05*Math.floor(rnd()*10)
   b.face([x,y0+.005,.026],.008,.0035,lamps[Math.floor(rnd()*3)])
  }
 }
 const count=hero?6:3
 for(let n=0;n<count;n++){
  const y=.34+n*1.87/count
  const dir=n%2===1?-1:1
  for(let i=0;i<5;i++){
   const x=(.031+.018*i)*dir
   const depth=rnd()*.085+.081
   const end=y+.10+.15*rnd()
   const tip=dir*.255
   const m=cords[(n%3)*2+(i===0?1:0)]
   b.tube(bezier([x,y,.03],[x,y,depth],[.17*dir,end,depth],[tip,end,.048],8),.0051,m,5)
   b.near(6,()=>b.box([x,y,.046],[.012,.014,.031],m,.002))
  }
 }
}
function tapeBank(b:Model,rnd:()=>number){
 for(let j=0;j<3;j++){
  const y=.503+j*.67
  b.face([0,y,.021],.489,.664,magazines)
  b.box([0,y-.331,.034],[.511,.016,.06],K.graphite,.003)
  for(let k=0;k<12;k++){
   b.box([0,y-.3+k*.055,.031],[.49,.004,.018],M.rubber)
   b.face([-.144+.098*Math.floor(4*rnd()),y-.295+k*.055,.033],.009,.009,lamps[k%3])
  }
 }
}
