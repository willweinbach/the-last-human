/** Surface treatments, fasteners and marked equipment shared by Plant and Intake. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,TAU} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {domeScrew} from '../wayplates.ts'

export const pair=[-1,1]
export const scarlet=M.surface('#f3e3d9',.359,.234,'tripPatina')
export const oxide=M.surface('#92261c',.53,.39,'iron')
export const signal=M.surface('#ef3921',.389,.036,'pushBoot')
export const satin=M.surface('#b3bfbe',.372,.735,'aluminum')
export const gun=M.surface('#454e54',.39,.691,'iron')
export const vulcan=M.surface('#252427',.607,.043,'grip')
export const paper=M.surface('#faf6eb',.75,.023,'paper')
export const warm=M.surface('#d7d2bd',.415,.158,'enamel')
export const body=M.surface('#95a3a3',.522,.275,'enamel')
export const green=M.surface('#316455',.465,.223,'enamel')
export const brass=M.surface('#ffedd9',.329,.723,'brassPull')
export const navy=M.surface('#394951',.492,.32,'enamel')
export const tread=M.surface('#afb7b9',.374,.524,'diamond')
export const printInk='#1e2628'
export const fingerprint=M.surface('#cdd3d8',.26,.67,'fingerprint')
export function ring(b:Model,p:Vec,r:number,wire:number,m:M.Paint,N=32,steps=6){
 const pts:Vec[]=[]
 for(let i=0;i<=N;i++)pts.push([p[0]+r*Math.cos(TAU*i/N),p[1]+r*Math.sin(TAU*i/N),p[2]])
 b.tube(pts,wire,m,steps)
}
export function panelScrews(b:Model,p:Vec,w:number,h:number,r=.005,m=M.ferrule){
 for(const a of pair)for(const s of pair)
  domeScrew(b,[p[0]+s*w*.5,p[1]+a*h*.5,p[2]],r,p[0]*9.71+s*3.11+a*1.06+p[1]*.27,m)
}
/** Hexagonal head on a separate flat washer, shaft peeking through nut. */
export function stud(b:Model,p:Vec,r=.014,m=satin){
 const [x,y,z]=p
 b.cylinder([x,y,z-.001],[x,y,z+r*.16],r*1.44,M.darkSteel,12)
 b.cylinder([x,y,z+r*.155],[x,y,z+r*.84],r,m,6)
 b.cylinder([x,y,z+r*.83],[x,y,z+r],r*.536,M.ferrule,8)
}
export function boltBase(b:Model,x:number,y:number,z:number,r=.015){
 b.at([x,y,z],0,()=>stud(b,O,r),-Math.PI/2)
}
export function outletLead(b:Model,p:Vec,r=.014,m=M.abs){
 const [x,y,z]=p
 b.cylinder([x,y,z-.004],[x,y,z+.011],r*1.66,M.rubber,16)
 b.cylinder([x,y,z+.01],[x,y,z+.028],r*1.5,M.ferrule,6)
 b.cylinder([x,y,z+.023],[x,y,z+.059],r*1.26,m,12)
 for(let j=0;j<4;j++)b.cylinder([x,y,z+.058+j*.006],[x,y,z+.063+j*.006],r*(1.16-.06*j),M.rubber,10)
}
/** Two leaves of a field-replaceable pintle hinge. p lies tangent to the door face. */
export function hinge(b:Model,p:Vec,h=.14,r=.011){
 b.at(p,0,()=>{
  b.cylinder([0,-h*.54,r],[0,h*.54,r],r*.56,M.darkSteel,10)
  for(let j=0;j<3;j++){
   const y=(j-1)*h*.332,side=j===1?1:-1
   b.cylinder([0,y-.16*h,r],[0,y+.16*h,r],r,M.ferrule,10)
   b.box([side*r*1.87,y,.003],[r*3.65,h*.315,.007],satin,.0015)
   K.bolt(b,[side*2.78*r,y,.0068],r*.415)
  }
 })
}
export function conduitSet(b:Model,x:number,y:number,z:number,w:number,h:number,n:number){
 for(let i=0;i<n;i++){
  const dx=x+(i+.5-n*.5)*w/n,r=Math.min(.022,w/n*.35)
  b.cylinder([dx,y,z],[dx,y+h,z],r,i===n-1?M.conduit:M.zinc,10,false)
  for(const t of [y,y+h-.059])b.cylinder([dx,t,z],[dx,t+.059,z],r*1.39,satin,8)
 }
 for(let i=0;i<Math.ceil(h/1.1);i++){
  const yy=y+h*(i+.5)/Math.ceil(h/1.1)
  b.box([x,yy,z+.025],[w+.058,.031,.015],satin,.002)
  for(const side of pair)K.bolt(b,[x+side*(w*.5+.015),yy,z+.033],.008)
 }
}

/** 35 mm top hat rail. Origin at the bolted rear face. */
export function dinRail(b:Model,p:Vec,length:number){
 b.at(p,0,()=>{
  b.box([0,0,.001],[length,.027,.002],M.zinc,.0006)
  for(const s of pair){
   b.box([0,s*.012,.005],[length,.002,.008],M.aluminum,.0007)
   b.box([0,s*.015,.008],[length,.006,.002],satin,.0005)
   domeScrew(b,[s*(length*.5-.008),0,.002],.0049,s*length)
  }
 })
}

/** A 4K sample of galvanized mounting stock. Keep its punch pitch round even
 * across the 6:1 aspect of a relay bank. Each cell crops the same physical sheet. */
export function mountingSheet(b:Model,p:Vec,w:number,h:number){
 const plate=M.photograph('perfoZinc','#a4aeac',.494,.542)
 const width=.4352,height=.2448
 for(let a=0;a<w-.0001;a+=width)for(let j=0;j<h-.0001;j+=height){
  const dx=Math.min(width,w-a),dy=Math.min(height,h-j)
  b.face([p[0]-w*.5+a+dx*.5,p[1]+h*.5-j-dy*.5,p[2]],dx,dy,M.portion(plate,0,0,dx/width,dy/height))
 }
}
export function trunkInsert(b:Model,p:Vec,w:number,h:number){
 const wire=M.photograph('loomStand','#c8cbce',.546,.128)
 // Preserve the actual jacket diameter in the portrait survey. Reverse
 // alternate sections so even the outermost strands meet at each joint.
 const rise=h*.468*(9/16)/w,count=Math.ceil(rise/.98)
 for(let i=0;i<count;i++){
  const dv=rise/count*(i%2?-1:1)
  b.face([p[0],p[1]+(i+.5-count*.5)*h/count,p[2]],w,h/count,M.portion(wire,.266,.5-dv/2,.468,dv))
 }
}

/** Rolled retaining bezel with the dark pressure washer peeking below the lens.
 * The annular coloured shoulder is separate from the illuminated diffuser. */
export function telltale(b:Model,p:Vec,r:number,lit:M.Paint){
 const lens=M.surface(lit.color,.23,.067,'optical')
 b.at(p,0,()=>{
  b.cylinder([0,0,-.002],[0,0,.0011],r*1.33,M.rubber,32)
  b.lathe([0,0,.001],[0,0,.008],[[0,1.31*r],[.24,1.34*r],[.52,1.33*r],[.87,1.21*r],[1,1.158*r]],satin,36)
  b.cylinder([0,0,.0078],[0,0,.0087],r*1.08,M.lacquer,32)
  b.lathe([0,0,.0086],[0,0,.0116],[[0,r],[.31,.99*r],[.73,.938*r],[1,.87*r]],lens,32)
  b.lathe([0,0,.0115],[0,0,.0148],[[0,.863*r],[.39,.795*r],[.76,.596*r],[.967,.298*r],[1,.121*r]],{...lit,emit:lit.emit*.86},32)
 })
}
