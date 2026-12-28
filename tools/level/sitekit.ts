import {duplex} from './socket.ts'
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
// The same formed fittings serve the interactive and cinema models.
export {bar,can} from './optics/cylinder.ts'
export {strip} from './optics/linear.ts'
export {beacon} from './optics/beacon.ts'
export function outlet(b:Model,p:Vec,yaw=0){
 b.at(p,yaw,()=>duplex(b))
}
export function grille(b:Model,p:Vec,w:number,h:number,deep=false){
 const [x,y,z]=p
 const frame=M.tint(M.patina,'#a4a9ae')
 const blade=M.tint(M.vent,'#4e565d')
 const returnEdge=M.tint(M.darkSteel,'#7b858a')
 b.box(p,[w+.03,h+.03,.03],frame,.004)
 b.box([x,y,z+.014],[w+.005,h+.005,.006],M.rubber,.002)
 b.face([x,y,z+.0175],w,h,deep?M.meshWire:M.vent)
 for(const side of [-1,1]){
  const jamb=x+side*(w/2-.005)
  b.box([jamb,y,z+.025],[.011,h,.018],frame,.002)
  b.box([x,y+side*(h/2-.004),z+.023],[w-.016,.008,.014],frame,.0015)
  for(const end of [-1,1])bolt(b,[x+side*(w/2+.006),y+end*(h/2+.006),z+.0155],.0037,M.ferrule)
 }
 const n=Math.max(4,Math.floor(h/.035))
 const pitch=h/n,span=w-.019
 for(let i=0;i<n;i++){
  const mid=y-h*.5+(i+.5)*pitch
  // Pressed sheet with an inclined face and rolled lower lip. The lip
  // shares the blade's silhouette and leaves a dark opening between rows.
  const profile=[[.32*pitch,.022],[-.13*pitch,.037],[-.21*pitch,.039],[-.26*pitch,.036]]
  for(let j=1;j<profile.length;j++){
   const [a,d]=profile[j-1],[c,e]=profile[j]
   b.plane([x,mid+(a+c)*.5,z+(d+e)*.5],[span,0,0],[0,a-c,d-e],j===2?returnEdge:blade)
  }
 }
}
