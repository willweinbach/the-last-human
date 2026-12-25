import {rooms,type Room,type Vec,type StationID} from '../../shared/site.ts'
import type {Circuit} from '../../shared/level.ts'
import {X,Y,Z,O,nX,nY,nZ,add,mul,offset,TAU,deg} from './frame.ts'
import type {Model} from './geometry.ts'
import * as M from './material.ts'
export const one='#edf1ed',char='#141922',verm='#e72639',silver='#d2dadd',gold='#efaf2a',mint='#8de4bf'
export const white=M.surface('#dedfd9',.62,.11,'pigment')
export const graphite=M.surface('#242930',.44,.55,'titan')
export const steel=M.surface('#6b747d',.49,.59,'iron')
export const line=M.surface('#c7983f',.45,.01,'pigment')
export const rust=M.surface('#a13223',.55,.36,'enamel')
export const channelColor=(r:Room)=>rooms[r].color
export const zoneTone=(r:Room)=>({
 spine:'#395466',ops:'#bb5f21',compute:'#8166a0',archive:'#208496',lobby:'#296c65',plant:'#af3629',staff:'#b08649'
} as const)[r]
export function bolt(b:Model,p:Vec,r=.008,m:M.Paint=M.darkSteel,slot=true){
 const [x,y,z]=p
 b.cylinder([x,y,z-.001],[x,y,z+r*.35],r,m,6,false)
 b.disc([x,y,z+r*.35],Z,r,m,6)
 if(slot)b.disc([x,y,z+r*.375],Z,r*.47,M.obsidian,6)
}
export function rivets(b:Model,p:Vec,w:number,h:number,r=.006,m=M.darkSteel){
 b.near(5,()=>{for(const i of [-1,1])for(const j of [-1,1])bolt(b,[p[0]+i*w/2,p[1]+j*h/2,p[2]],r,m)})
}
export function mark(b:Model,p:Vec,w:number,h:number,label:string,sub:string,redo=false){
 const [x,y,z]=p,base=redo?M.caution:M.labelWhite
 b.face(p,w,h,base)
 b.text([x-w*.075,y+h*.176,z+.0006],w*.71,h*.36,label,char,'wide')
 b.text([x-w*.075,y-h*.2,z+.0006],w*.71,h*.18,sub,char,'micro')
 b.label([x+w*.39,y,z+.0006],w*.125,h*.71,{text:'series',face:'barcode',color:char})
}
export function hazard(b:Model,p:Vec,width:number,h:number,light=false){
 const [x,y,z]=p
 const count=Math.max(2,Math.round(width/(1.25*h)))
 const w=width/count
 b.face(p,width,h,M.obsidian)
 for(let j=0;j<count;j++){
  const pos=x-width/2+(j+.45)*w
  b.plane([pos,y,z+.00045],[w*.43,0,0],[h*.5,h,0],light?M.ochre:M.caution)
 }
}
export function bar(b:Model,p:Vec,size:[number,number],face:Vec,col:string,power=120,mode:Circuit='house',emit=6,reach=7){
 const [w,h]=size
 const down=Math.abs(face[1])>.85
 const D=down?nZ:Y
 b.plane(p,mul(X,w),mul(D,down?-h:h),M.bright(col,emit,mode))
 if(power)b.light(offset(p,face,.026),face,col,power,[w,h],reach,mode)
}
export function strip(b:Model,p:Vec,len:number,w:number,col:string,power:number,mode:Circuit='house',emit=7,range=7){
 const [x,y,z]=p
 b.box([x,y+.047,z],[w+.072,.073,len+.11],M.patina,.011)
 b.box([x,y+.012,z],[w+.028,.036,len+.038],M.ebony,.007)
 b.box([x,y-.011,z],[w,.025,len],M.bright(col,emit,mode),.006)
 if(power)b.light([x,y-.052,z],nY,col,power,[w,len],range,mode,X)
 for(const i of [-1,1]){
  b.box([x,y+.014,z+i*(len/2+.024)],[w+.056,.08,.046],M.zinc,.006)
  b.near(10,()=>{for(const j of [-1,1])b.box([x+j*(w*.5+.016),y+.008,z+i*len*.37],[.021,.057,.065],M.aluminum,.002)})
 }
}
export function can(b:Model,p:Vec,r:number,col:string,power:number,circuit:Circuit='house',reach=6){
 const [x,y,z]=p
 b.cylinder([x,y-.02,z],[x,y+.072,z],r,M.graphite,18)
 b.disc([x,y-.021,z],nY,r*.86,M.bright(col,6,circuit),20)
 if(power)b.light([x,y-.04,z],nY,col,power,[r*1.78,r*1.78],reach,circuit,X)
}
export function outlet(b:Model,p:Vec,yaw=0){
 b.at(p,yaw,()=>{
  b.box([0,0,0],[.224,.108,.036],M.putty,.009)
  for(const i of [-1,1]){
   b.cylinder([i*.049,0,.018],[i*.049,0,.022],.04,M.ivory,14)
   for(const j of [-1,1])b.face([i*.049+.011*j,.003,.0224],.004,.014,M.obsidian)
   b.disc([i*.049,-.012,.0224],Z,.004,M.obsidian,6)
  }
 })
}
export function grille(b:Model,p:Vec,w:number,h:number,deep=false){
 const [x,y,z]=p
 b.box(p,[w+.03,h+.03,.03],M.patina,.004)
 b.face([x,y,z+.016],w,h,M.meshWire)
 const n=Math.max(4,Math.floor(h/.035))
 b.near(deep?15:8,()=>{for(let i=0;i<n;i++){
  b.at([x,y-h*.5+(i+.5)*h/n,z+.024],0,()=>b.box(O,[w-.014,.012,.032],M.darkSteel),-.47)
 }})
}
export function beacon(b:Model,p:Vec,id:string,mode:Circuit='hazard',color='#ff112b',scale=1){
 const [x,y,z]=p,k=scale,r=.068*scale
 b.cylinder([x,y,z],[x,y+.05*k,z],r,M.ebony,16)
 b.cylinder([x,y+.045*k,z],[x,y+.161*k,z],r*.83,M.surface('#8d0515',.23,.1,'plexi'),20)
 b.act([x,y,z],{type:'beacon',id,rate:4.62},()=>{
  b.box([x,y+.103*k,z+r*.83],[r*1.02,.096*k,.018*k],M.bright(color,8,mode),.006*k)
 })
 b.cylinder([x,y+.16*k,z],[x,y+.172*k,z],r*.8,M.seal,16)
 for(let i=0;i<4;i++)b.cylinder([x,y+.06*k+i*.029*k,z],[x,y+.064*k+i*.029*k,z],r*.86,M.seal,16,false)
}
