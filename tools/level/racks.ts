import {numberPlate} from './wayplates.ts'
import {rooms,seeded,type Vec,type Room} from '../../shared/site.ts'
import {Model} from './geometry.ts'
import {X,Y,Z,nX,nY,nZ,TAU,O,mul,offset,fillet,bezier,catenary,deg} from './frame.ts'
import type {Circuit} from '../../shared/level.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
import {cords,cable,switches,rise} from './looms.ts'
import {compute,accelerator,liquid,powerStack} from './carriers.ts'
export {cords,cable}
const cap=M.surface('#25282b',.42,.55,'enamel')
const coal=M.surface('#13161b',.49,.44,'iron')
const edge=M.surface('#424953',.3,.67,'titan')
const loom=M.area('rackback','#c1cfd9',.41,.35)
const magazines=M.area('drives','#c1cbd1',.42,.46)
const panelMat=M.surface('#0f1318',.27,.46,'screen')
const lamps=[M.bright('#64fec1',3.45,'blink'),M.bright('#a6ff70',2.32,'server'),M.bright('#82cfff',2.4,'chase'),M.bright('#ffc044',2.94,'idle'),M.bright('#40f2ab',2.28,'blink')]
export type Type='data'|'gpu'|'switch'|'storage'|'patch'|'liquid'|'legacy'|'fiber'|'power'
const H=2.346
export function rack(b:Model,p:Vec,yaw:number,n:number,code:string,style:Type='data',width=.665){
 const rnd=seeded(4037*n+code.charCodeAt(0)*885)
 const w=width-.007,d=1.095
 const tag=code+' '+String(n).padStart(2,'0')
 const front=d/2,base=style==='storage'?M.ebony:cap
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
    if(style==='patch'||style==='switch'||style==='fiber')switches(b,rnd,n,style)
    else if(style==='gpu')accelerator(b,rnd,n)
    else if(style==='liquid')liquid(b,rnd,n)
    else if(style==='power')for(let i=0;i<4;i++)powerStack(b,.424+i*.499)
    else if(style==='storage')tapeBank(b,rnd)
    else compute(b,rnd,n,code,style==='legacy')
   })
   const cover=['power','gpu','storage','data'].includes(style)&&n%3===2
   if(cover){
    b.face([0,1.17,.069],w-.103,2.074,M.clear)
    for(let i=0;i<4;i++)b.box([w/2-.075,.298+i*.56,.076],[.029,.102,.033],M.ebony,.006)
   }
   // Lock spindle with a real inset and small badge.
   const left=-w*.5+.038
   b.box([left,1.107,.071],[.044,.278,.028],edge,.009)
   b.box([left,1.116,.087],[.029,.213,.01],M.rubber,.003)
   b.box([left,1.127,.099],[.022,.173,.027],M.ebony,.005)
   b.disc([left,1,.091],Z,.011,M.polished,10)
   b.face([left,1,.0916],.0035,.012,M.obsidian)
   b.box([0,H-.067,.036],[w-.073,.115,.057],K.graphite,.006)
   if((code==='A'||code==='B')&&n<=26)numberPlate(b,[-.067,H-.068,.067],n,code)
   else {
    b.face([-.084,H-.069,.066],.288,.079,M.labelWhite)
    b.text([-.127,H-.069,.0665],.144,.054,tag,K.char,'label')
    b.label([.013,H-.069,.0666],.071,.056,{text:tag,face:'barcode',color:'#111314'})
   }
   for(const x of [-.28,.28])K.bolt(b,[x,H-.069,.065],.007,M.aluminum)
   const alert=n%9===3
   b.box([.19,H-.068,.068],[.138,.06,.008],M.rubber,.003)
   b.box([.19,H-.069,.074],[.095,.019,.006],alert?M.faultLED:M.bright('#66eab1',1.52,'server'),.001)
   if(b.room==='spine'&&n%3===0){
    b.light([.19,H-.065,.12],Z,alert?'#ff3145':'#4feabd',alert?1.23:.49,[.075,.02],1.1,alert?'hazard':'server')
   }
   b.near(4.7,()=>{
    for(let i=0;i<12;i++)for(let side of [-1,1]){
     b.disc([side*.248,.208+.178*i,.031],Z,.0074,M.darkSteel,6)
     b.disc([side*.248,.208+.178*i,.0316],Z,.0036,M.obsidian,6)
    }
    b.face([left,1.65,.066],.026,.178,M.labelWhite)
    b.label([left,1.65,.067],.018,.147,{text:tag,face:'barcode',color:K.char,turn:Math.PI/2})
    for(let y of [.155,2.197])b.box([0,y,.042],[w-.064,.036,.045],edge,.003)
   })
  })
  if(back)b.at([0,0,-front],Math.PI,()=>{
   if(n%4===1||n%5===2)switches(b,rnd,n,'patch')
   else{
    for(const v of [.668,1.669])b.face([0,v,.024],.514,1.0,loom)
    for(const sign of [-1,1])for(let i=0;i<5;i++){
     const x=sign*(.207+.011*i)
     b.cable([[x,.151,.044],[x+.004,.4,.061],[x,1.121,.052],[x-.006,1.8,.064],[x,2.18,.049]],.007,cords[(i%2)+(sign<0?4:0)],6)
    }
    for(const x of [-.233,.233])for(let i=0;i<4;i++)b.box([x,.433+.455*i,.072],[.079,.023,.005],M.loomTape)
   }
   for(let i of [-1,1])b.box([i*(w/2-.028),1.16,.017],[.055,2.286,.083],cap,.006)
   b.box([0,.995,.066],[w,.025,.043],M.ebony,.004)
   b.face([0,H-.073,.016],.27,.061,M.labelWhite)
   b.text([0,H-.073,.017],.21,.042,tag,K.char,'wide')
  })
  rise(b,n,w,code,style,H,rnd)
 })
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
