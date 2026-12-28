/** Repeatable, field-serviceable components for the monitoring and archiving equipment.
 * All of the pan-heads, cable reliefs and latches are actual millimetre-scale solids. */
import {stations,stationNames,type StationID,type Vec} from '../../shared/site.ts'
import type {Circuit} from '../../shared/level.ts'
import type {Model} from './geometry.ts'
import * as M from './material.ts'
import * as K from './sitekit.ts'
import {domeScrew} from './wayplates.ts'
import {X,Y,Z,nX,nY,nZ,O,TAU,deg,bezier} from './frame.ts'
export const body=M.surface('#393f43',.42,.21,'abs')
export const cap=M.surface('#17191a',.36,.19,'varnish')
export const amber=M.surface('#ee8119',.358,.181,'varnish')
export const aluminum=M.surface('#d6d3ce',.4,.733,'swirls')
export const painted=M.surface('#a7a598',.427,.27,'enamel')
export const ledOrange=M.bright('#ffb337',2.59,'work')
export function station(b:Model,id:StationID,fn:()=>void){
 const {p,yaw,room}=stations[id]
 b.room=room
 b.part('equipment/'+id,()=>b.piece('station/'+id,()=>b.at([p[0],0,p[2]],yaw,fn)))
}
export function meter(b:Model,p:Vec,width:number,id:StationID|number,light=1.28,glass=true){
 const h=width*9/16,r=Math.min(.019,width*.062)
 b.at(p,0,()=>{
  b.box([0,0,-.012],[width+2.8*r,h+2.8*r,.031],M.lacquer,r*.49)
  b.box([0,0,.002],[width+r*1.59,h+r*1.59,.011],M.rubber,r*.25)
  b.face([0,0,.0079],width,h,typeof id==='string'?M.activePanel(stationNames.indexOf(id),light):M.screens(id,light))
  if(glass)b.face([0,0,.0102],width+r*.58,h+r*.58,M.clear)
  for(const sign of [-1,1]){
   b.box([0,sign*(h*.5+r*.61),.008],[width+1.7*r,.66*r,.009],cap,.0019)
   b.box([sign*(width*.5+r*.61),0,.008],[.66*r,h+1.63*r,.009],cap,.0019)
  }
 })
}
export function pilot(b:Model,p:Vec,rad:number,col:M.Paint=M.pilot){
 b.at(p,0,()=>{
  b.lathe([0,0,-.002],[0,0,.006],[[0,rad*1.31],[.46,rad*1.36],[1,rad*1.11]],M.ferrule,40)
  b.cylinder([0,0,.006],[0,0,.008],rad*1.125,M.abs,40)
  b.sphere([0,0,.008],[rad,rad,rad*.499],col,40,12)
  b.face([-rad*.37,rad*.231,.008+rad*.501],rad*.29,rad*.12,M.clear)
 })
}
export function roundKey(b:Model,p:Vec,rad:number,col:M.Paint=M.darkSteel,angle=.12,knurled=true){
 b.at(p,0,()=>{
  b.cylinder([0,0,-.001],[0,0,rad*.18],rad*1.14,M.rubber,20)
  b.lathe([0,0,.0],[0,0,rad*.855],[[0,rad*.91],[.32,rad],[.83,rad],[1,rad*.85]],col,24)
  if(knurled){
   for(let i=0;i<15;i++)b.at(O,0,()=>b.box([0,rad,.48*rad],[rad*.12,rad*.045,rad*.487],M.rubber,.00032),0,i*TAU/15)
   b.face([0,rad*.58,rad*.87],rad*.088,rad*.434,M.ivory)
  }
 },0,angle)
}
export function patch(b:Model,p:Vec,plugged=true,R=.014){
 b.at(p,0,()=>{
  b.cylinder([0,0,-.001],[0,0,.006],R*1.31,M.rubber,18)
  b.cylinder([0,0,.006],[0,0,.019],R*1.169,M.ferrule,6)
  b.cylinder([0,0,.019],[0,0,.0208],R*.86,M.brass,14)
  b.disc([0,0,.0213],Z,R*.73,M.obsidian,12)
  if(plugged){
   b.cylinder([0,0,.021],[0,0,.032],R*.88,M.ferrule,12)
   b.cylinder([0,0,.031],[0,0,.065],R*.91,M.abs,12)
   b.cylinder([0,0,.063],[0,0,.083],R*.48,M.rubber,12,false)
   for(let i=0;i<5;i++)b.cylinder([0,0,.064+i*.004],[0,0,.067+i*.004],R*(.86-i*.073),i%2?cap:M.rubber,10,false)
  }else for(let i=0;i<3;i++){
   const x=R*.352*Math.cos(TAU*i/3),y=R*.352*Math.sin(TAU*i/3)
   b.cylinder([x,y,.0215],[x,y,.024],R*.099,M.brass,6)
  }
 })
}
export function handle(b:Model,p:Vec,height:number,r=.01,mat:M.Paint=aluminum){
 b.at(p,0,()=>{
  const y=height/2
  for(const s of [-1,1]){
   b.cylinder([0,s*y,-.004],[0,s*y,.009],r*1.86,M.rubber,14)
   b.cylinder([0,s*y,.009],[0,s*y,.02],r*1.416,mat,12)
  }
  b.tube([[0,-y,0],[0,-y,r*5],[0,y,r*5],[0,y,0]],r,mat,12,2*r)
  b.cylinder([0,-y*.61,r*5],[0,y*.61,r*5],r*1.23,cap,16)
 })
}
export {cassette,tapeSocket} from './interlock/cartridge.ts'

/** Coaxial jack with opposed bayonet studs. The central bore is surrounded by
 * dielectric, independently from the locking collar and outer conductor. */
export function bnc(b:Model,p:Vec,plugged=true,R=.014){
 b.at(p,0,()=>{
  const r=R*.529
  b.cylinder([0,0,-.001],[0,0,.0014],r*1.46,M.rubber,20)
  b.cylinder([0,0,.0014],[0,0,.0041],r*1.34,M.ferrule,6)
  b.cylinder([0,0,.0041],[0,0,.017],r,M.ferrule,24)
  b.disc([0,0,.0171],Z,r*.847,M.obsidian,24)
  b.disc([0,0,.0172],Z,r*.748,M.ivory,20)
  b.disc([0,0,.0173],Z,r*.263,M.brass,14)
  b.disc([0,0,.0174],Z,r*.167,M.obsidian,12)
  for(const s of [-1,1])b.cylinder([s*r*.98,0,.011],[s*r*1.19,0,.011],r*.136,M.polished,10)
  if(!plugged)return
  b.cylinder([0,0,.0064],[0,0,.024],r*1.23,aluminum,24)
  for(let j=0;j<24;j++)b.at(O,0,()=>{
   b.box([r*1.227,0,.0154],[r*.057,r*.105,.011],M.polished)
  },0,j*TAU/24)
  b.lathe([0,0,.024],[0,0,.065],[[0,r*1.18],[.08,r*1.42],[.83,r*1.23],[1,r*.89]],M.abs,18)
  b.cylinder([0,0,.063],[0,0,.083],r*.55,M.rubber,12,false)
  for(let i=0;i<5;i++)b.cylinder([0,0,.064+i*.004],[0,0,.067+i*.004],r*(.94-i*.062),i%2?cap:M.rubber,12,false)
 })
}

