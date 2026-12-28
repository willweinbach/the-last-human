/** KS-07 panel. In the Plant camera file its datum is (-.692, -.076, 1.409)
 * in metres. The game uses the same station origin with Y up, Z forward. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,Z} from '../frame.ts'
import * as M from '../material.ts'
import {domeScrew} from '../wayplates.ts'
import {form} from './formed.ts'
import {gun,pair,satin,oxide} from './hardware.ts'

const epoxy=M.surface('#46545b',.435,.084,'servicemetal')
const enamel=M.surface('#34424b',.401,.165,'enamel')
const key=M.surface('#59686f',.378,.141,'abs')
const enter=M.surface('#b12618',.406,.131,'abs')
const dark=M.surface('#181014',.426,.207,'screen')
const inactive=M.bright('#6a2225',.091,'read')
const hot=M.bright('#ff3419',4.4,'read')
const label='#eee9dd'

function blank(b:Model,p:Vec,w:number,h:number,d:number,r:number,lip:number,finish:M.Paint) {
 b.at(p,0,()=>form(b,O,[w,d,h],finish,r,lip,{steps:4}),Math.PI/2)
}

function window(b:Model,channel:0|1|2){
 const x=(channel-1)*.1115
 b.text([x,.236,.0065],.082,.0131,['ADA','ATLAS','EVE'][channel],label,'wide',.31,'read')
 blank(b,[x,.17,.012],.106,.095,.002,.0087,.0008,satin)
 blank(b,[x,.17,.0138],.0985,.0875,.0018,.0049,.00037,M.rubber)
 b.face([x,.17,.01496],.094,.083,dark)
 for(const s of pair){
  b.box([x+s*.0503,.17,.0155],[.0046,.084,.0046],satin,.001)
  b.box([x,.17+s*.045,.0155],[.099,.0046,.0046],satin,.001)
 }
 // The film shows a nine-row matrix, 37 bright elements per channel.
 // It records that a digit was entered, without printing the secret code.
 const dies:Vec[]=[]
 for(let row=-4;row<=4;row++)for(let col=-5;col<=5;col++){
  const sx=x+col*.00675,sy=.174+row*.00675
  b.disc([sx,sy,.01532],Z,.0023,inactive,8)
  if(Math.hypot(row,col)<=3.49)dies.push([sx,sy,.015971])
 }
 b.act([x,.174,.015971],{type:'codeWindow',id:'kill',channel},()=>{
  for(const p of dies)b.disc(p,Z,.00234,hot,12)
 })
 b.face([x,.17,.01792],.094,.083,M.clear)
 for(const s of pair)for(const t of pair)b.disc([x+s*.04162,.17+t*.034,.01532],Z,.0017,M.copper,10)
}

function keycap(b:Model,row:number,col:number,text:string){
 const x=(col-1)*.1115,y=.035-.084*row
 b.at([x,y,0],0,()=>{
  blank(b,[0,0,.0148],.104,.074,.0079,.0101,.002,gun)
  blank(b,[0,0,.0226],.097,.067,.0106,.008,.0028,M.rubber)
  blank(b,[0,0,.0287],.0846,.0566,.0101,.0066,.0017,M.abs)
  blank(b,[0,0,.0324],.0922,.0622,.0031,.0067,.001,satin)
  blank(b,[0,0,.036697],.09081,.06081,.005446,.006,.0025,text==='ENTER'?enter:text==='CLR'?gun:key)
  b.text([0,.0014,.03973],text.length>1?.071:.031,text.length>1?.0152:.0262,text,label,'number',.38,'read')
  if(text==='5')b.box([0,-.0198,.0401],[.015,.0026,.0018],satin,.00063)
 })
}

export function keypad(b:Model){
 b.at([-.692,1.409,.076],0,()=>{
  for(const s of pair){
   b.box([s*.19,-.052,-.11],[.024,.649,.075],epoxy,.0039)
   blank(b,[0,-.052+s*.395,-.136],.429,.0458,.022,.006,.0028,satin)
   for(const t of pair){
    b.box([s*.188,-.052+t*.348,-.1124],[.028,.129,.042],epoxy,.0038)
    domeScrew(b,[s*.188,-.052+t*.4005,-.0913],.00627,.368+s*t*.813)
   }
  }
  blank(b,[0,0,-.055],.414,.667,.076,.019,.005,M.rubber)
  blank(b,[0,0,-.029],.404,.663,.055,.016,.004,epoxy)
  blank(b,[0,0,-.00385],.393,.647,.0091,.011,.0037,satin)
  blank(b,[0,0,.0022],.387,.641,.0036,.011,.00084,gun)
  blank(b,[0,0,.0047],.373,.618,.0028,.0157,.0009,enamel)
  for(const s of pair){
   b.box([s*.189,0,.004],[.0093,.615,.0057],satin,.0012)
   for(let j=0;j<6;j++)domeScrew(b,[s*.189,.286-j*.114,.00685],.0037,.517*j+.195*s)
   for(const t of pair)domeScrew(b,[s*.163,t*.281,.0062],.0078,s*t*.383+.136*t)
   b.box([s*.111,-.282,.00635],[.079,.0016,.00045],oxide,.0001)
  }
  b.text([0,.275,.00646],.282,.0257,'SHUTDOWN CODE',label,'wide',.36,'read')
  b.face([0,.249,.00645],.328,.00124,satin)
  b.text([0,-.282,.00645],.124,.0096,'K E S T R E L',label,'wide',.11,'read')
  blank(b,[0,.171,.0086],.344,.110,.005,.009,.001,M.rubber)
  for(const index of [0,1,2] as const)window(b,index)
  b.box([0,.094,.0084],[.344,.0041,.0047],satin,.0009)
  blank(b,[0,-.091,.0088],.344,.343,.0054,.009,.001,M.rubber)
  const rows=[['1','2','3'],['4','5','6'],['7','8','9'],['CLR','0','ENTER']]
  rows.forEach((keys,row)=>keys.forEach((text,col)=>keycap(b,row,col,text)))
 })
}
