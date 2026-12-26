/** Terminations on the rear face of the fitting, plus the built-in
 * switch and dimmer on the repair bench. Dimensions are millimetres. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {circle,press,round} from '../formed.ts'
import {Y,nZ,O,TAU} from '../frame.ts'
import {turned,pt,mm,captive,sides,nylon,seal,silicone,graphite,anodised,
 burnished,enamel,button} from './shop.ts'

// The casting drawing gives both the wrench opening and the maximum
// diameter over corners. A perfect hexagon would overshoot the latter.
function nut(b:Model,y:number,h:number,flats:number,m:M.Paint){
 const across=flats===29?31.9:flats===46?51.6:27.6
 const d=Math.PI/6-Math.acos(flats/across),r=across*.5*mm
 const outline=circle(0,0,r,12)
 for(const [i,v] of outline.entries()){
  const t=Math.floor(i/2)*TAU/6+(i%2?d:-d)
  v.set(Math.cos(t)*r,Math.sin(t)*r)
 }
 b.at(pt(0,y,0),0,()=>{
  press(b,outline,[],h*mm,h*mm,m,m,.00077)
  const {s,style}=b.patchData(m),base=s.vertices
  s.reserve(12,30)
  for(const [j,v] of outline.entries()){
   s.put(b.frame.world([v.x,v.y,0]),b.frame.axis(nZ),.18+v.x*m.repeat,.23-v.y*m.repeat,style)
   if(j>1)s.tri(base,base+j,base+j-1)
  }
 },-Math.PI/2)
}
export function entry(b:Model,z:number,wet:boolean){
 const size=wet?46:25,k=size/25
 // 22 mm jacket and M40 gland over the Plant, 12 mm and M20
 // on office pendants. Distance to first bend exceeds the body height.
 b.at(pt(0,83.5,z),0,()=>{
  const h=wet?40.5:26
  const m=wet?graphite:nylon
  b.cylinder(O,pt(0,2,0),.0138*k,silicone,12,false)
  nut(b,2,h*.25,size,m)
  b.cylinder(pt(0,2+h*.25,0),pt(0,h*.44,0),.0108*k,silicone,12,false)
  nut(b,h*.44,h*.33,size,m)
  turned(b,[[12.37*k,h*.77],[11*k,h*.91],[8.6*k,h*.96]],12,m)
  turned(b,[[8.6*k,h*.96],[6*k,h]],12,seal)
 })
}

/** Knurled 19.05 × 15.88 handwheel turned around the switch panel normal.
 * Alternating ridges and shallow valleys meet the smooth machined rims. */
function dial(b:Model){
 b.cylinder(pt(0,.1,0),pt(0,4.82,0),.00685,burnished,18,false)
 const {s,style}=b.patchData(M.surface('#393b3d',.384,.78,'titan'))
 const n=64
 const ring=[[6.74,4.82,-1],[9.15,4.82,-.69],[9.525,5.86,0],
  [9.525,19.84,0],[8.83,20.7,.899]]
 s.reserve((n+1)*ring.length,n*(ring.length-1)*6)
 // Travel around the bevel and across the annular shoulder, where two
 // adjacent courses have identical depth but different axial radii.
 let travel=0
 for(const [j,[r,y,ny]] of ring.entries()){
  if(j)travel+=Math.hypot(r-ring[j-1][0],y-ring[j-1][1])
  const row=s.vertices
  for(let i=0;i<=n;i++){
   const t=i*TAU/n,x=Math.sin(t),z=Math.cos(t)
   const tooth=j===2||j===3
   const d=r-((i&1)&&tooth?.394:0)
   const slope=tooth?(i&1?-.31:.31):0
   const v=Math.sqrt(1-ny*ny-slope*slope)
   const normal=b.frame.axis([x*v+z*slope,ny,z*v-x*slope])
   s.put(b.frame.world(pt(x*d,y,d*z)),normal,.236+.311*i/n,.53-.0052*travel,style)
   if(i&&j){
    const q=row+i
    s.quad(q-n-2,q-n-1,q,q-1)
   }
  }
 }
 b.disc(pt(0,20.7,0),Y,.00883,anodised,32)
 // A filled witness cut continues over the face and down the skirt.
 b.at(O,-.54,()=>{
  b.box(pt(0,20.7,-5.6225),pt(.849,.119,6.445),enamel)
  b.plane(pt(0,20.26975,-9.23025),pt(.849,0,0),pt(0,-.9795,-.7705),enamel)
  b.box(pt(0,13.03,-9.32),pt(.849,13.5,.591),enamel)
 })
}
function panel(b:Model){
 const plate=round(0,0,.097,.0356,.0046,3)
 const key=round(-.014,0,.0301,.0111,.001,2)
 const spindle=circle(.018,0,.0076,20)
 b.face(pt(0,0,.07),.067,.022,seal)
 press(b,plate,[key,spindle],.0035,.0035,graphite,seal,.00078,.00034)
 for(const sign of sides)captive(b,40*sign,0,3.49,sign*.34)
 // The rocker is physically tilted into the opening on its trunnion.
 b.at(pt(-14,0,3.74),.129,()=>{
  press(b,round(0,0,.0272,.0096,.0019,3),[],.00253,.00415,M.abs,seal,.00075)
  b.box(pt(-8.1,0,2.55),pt(1.57,5.61,.41),
   {...M.surface('#f6a14f',.249,.012,'plexi'),emit:1.53,circuit:'work'},.000155)
  for(const dx of [5.6,8.035])b.box(pt(dx,0,2.55),pt(.94,6.66,.71),graphite,.00029)
 })
 b.at(pt(18,0,0),0,()=>dial(b),Math.PI/2)
}

export function bench(b:Model,a:number,L:number){
 b.at(pt(-a-19,26,L/2-98),-Math.PI/2,()=>panel(b))
 // The service lead comes into the back at a compound angle. Keep
 // the hexagon seated flat and let the rubber sleeve follow the cable.
 const lead=(d:number)=>pt(a+13.5+d,27-11*d/143,L/2-28+35*d/143)
 const start=5.5
 b.at(lead(start),0,()=>{
  b.cylinder(O,pt(0,2.4,0),.0173,silicone,18,false)
  nut(b,2.4,8.6,29,button)
 },0,-Math.PI/2)
 const profile:[number,number][]=[[0,.0121],[.13,.01209],[.217,.0116]]
 for(let j=0;j<4;j++){
  const t=.238+j*.164,r=.0115-j*.00074
  profile.push([t,r],[t+.049,r],[t+.083,r-.0012],[t+.154,r-.00142])
 }
 profile.push([.969,.00852],[1,.0072])
 b.lathe(lead(start+6.8),lead(start+52),profile,silicone,16,false)
}
