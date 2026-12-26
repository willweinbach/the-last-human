/** Serviceable starter bay. One 418 x 743 reference grid for the panel,
 * individual inserts, slotted ducts and the wire exits on both sides of each pole. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {bezier,Z} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,gun,satin,stud,dinRail,mountingSheet} from './hardware.ts'

const bone=M.surface('#c9c9c1',.467,.091,'consoleCream')
const blue=M.surface('#96abc5',.453,.061,'abs')
const grey=M.surface('#646968',.457,.179,'varnish')
const red=M.surface('#a54338',.46,.044,'lead')
const dark=M.surface('#363536',.482,.035,'lead')
const neutral=M.surface('#446191',.453,.047,'lead')
const board=M.photograph('wiringBay','#e2e4df',.517,.222)
const pitch=1.101/743
const point=(x:number,y:number,z:number):Vec=>[(x-209)*pitch,(371.5-y)*pitch,z]

type Extent=[number,number,number,number]
function crop(b:Model,[l,t,r,d]:Extent,z:number){
 if(r-l<.045||d-t<.045)return
 b.face(point((l+r)*.5,(t+d)*.5,z),(r-l)*pitch,(d-t)*pitch,
  M.portion(board,l/418,t/743,(r-l)/418,(d-t)/743))
}

/** Subtract the apertures occupied by raised switches before printing the
 * face. The original and its hardware then agree at oblique camera angles. */
function part(b:Model,left:number,top:number,right:number,bottom:number,m:M.Paint,z:number,front=.021,open:Extent[]=[]){
 const x=(left+right)*.5,y=(top+bottom)*.5,w=(right-left)*pitch,h=(bottom-top)*pitch
 const bevel=Math.min(.0016,(z-front)*.2)
 b.box(point(x,y,(z+front)*.5),[w,h,z-front],m,bevel)
 const pad=bevel/pitch
 let pieces:Extent[]=[[left+pad,top+pad,right-pad,bottom-pad]]
 for(const [a,c,e,f] of open)pieces=pieces.flatMap<Extent>((rect)=>{
  const [l,t,r,d]=rect
  if(e<=l||a>=r||f<=t||c>=d)return [rect]
  const u=Math.max(t,c),v=Math.min(d,f)
  return [[l,t,r,u],[l,v,r,d],[l,u,a,v],[e,u,r,v]]
 })
 for(const rect of pieces)crop(b,rect,z+.00017)
}

/** Keep the photographed wiring between the rail courses, but suppress all
 * images of terminals, screws and switches behind their physical counterparts. */
function backing(b:Model){
 mountingSheet(b,[0,0,.0208],.624,1.106)
 function course(left:number,top:number,right:number,bottom:number){
  crop(b,[left,top,right,bottom],.0212)
 }
 for(const [l,r] of [[0,23],[391,418]])course(l,0,r,743)
 for(const [t,d] of [[0,53],[173,211],[415,441],[498,527],[545,589],[705,743]])course(23,t,391,d)
 course(339,230,388,277)
 course(339,345,388,397)
}

function starter(b:Model,i:number){
 // Four wells follow a straight moulded pitch. Average each end pair from
 // the measured image to remove optical skew before fitting the screw axes.
 const [first,last]=[[47.5,82.8],[123.7,157.9],[197.8,232.1],[269.8,303.6]][i]
 const x=(first+last)*.5,spacing=(last-first)/3,step=spacing*pitch
 const shell=step*4
 const front=.0912,depth=.0034
 const t=282.75,d=338.2
 const edge=step/(2*pitch)
 b.box(point(x,(t+d)/2,.0549),[shell+.001,(d-t)*pitch+.029,.0658],bone,.0021)
 part(b,x-22,t+edge,x+22,d-edge,bone,.0922,.0878,[[x-11,295,x+11,325]])
 part(b,x-11,295,x+11,325,blue,.103,.0922)
 for(const s of pair){
  const y=s<0?t:d
  // Thin terminal masks with a radiused lip and a dark wall around the
  // screwdriver opening. The screws sit inside these wells below flush.
  b.box(point(x,y,front-depth*.5),[shell,step,depth],bone,0,15)
  b.punched(point(x,y,front),4,1,step,.00645,depth,bone,grey,16)
  const side=y+s*edge
  b.box(point(x,side+s*1.48,.08945),[shell,2.96*pitch,.0033],bone,.0008)
  for(let k=0;k<4;k++){
   const u=first+k*spacing
   domeScrew(b,point(u,y,.0879),.0047,(i+1)*.313+k*.789+s*.121,satin)
   const aux=k===3,mat=aux?grey:[dark,red,neutral][(i+2*k+(s<0?0:1))%3]
   const edgeY=s<0?272:349,rail=s<0?225:400
   const x1=u+(s===1?4:-6)+i
   // Connector boot, short white wire marker and jacket each have a real
   // diameter. The elbow begins after the white sleeve ends.
   const z=.057
   b.cylinder(point(u,edgeY-s*1.4,z),point(u,edgeY+s*5,z),aux?.0051:.0068,gun,12)
   b.cylinder(point(u,edgeY+s*5,z),point(u,edgeY+s*9,z),aux?.004:.0056,mat,12)
   b.cylinder(point(u,edgeY+s*9,z),point(u,edgeY+s*19,z),aux?.0038:.0052,bone,14)
   const wire=bezier(point(u,edgeY+s*18,z),point(u,edgeY+s*30,z),point(x1,rail-s*10,.032),point(x1,rail,.032),9)
   b.cable(wire,aux?.0027:.0041,mat,10)
  }
 }
}

export function lineCard(b:Model){
 b.box([0,0,0],[.808,1.164,.041],gun,.008)
 backing(b)
 for(const side of pair){
  b.box([.341*side,0,.046],[.063,1.138,.057],grey,.004)
  for(let k=0;k<4;k++)b.box([.341*side,-.441+k*.294,.077],[.064,.017,.011],satin,.003)
  for(const sign of pair){
   b.cylinder([side*.369,sign*.504,.041],[side*.369,sign*.504,.141],.015,satin,16)
   stud(b,[side*.369,sign*.504,.141],.009)
  }
 }
 for(const y of [112,310,469,647])dinRail(b,point(209,y,.022),.621)
 for(const [a,c] of [[211,230],[397,415],[527,545]]){
  part(b,44,a,390,c,grey,.048)
  for(let j=0;j<4;j++)b.box(point(70+j*96,(a+c)/2,.05),[.009,.035,.008],bone,.002)
 }
 for(const [a,c] of [[27,102],[109,236]]){
  const n=a===27?4:6
  const keys=Array.from({length:n},(_,j):Extent=>{
   const x=a+(j+.5)*(c-a)/n
   return [x-6,105,x+6,120]
  })
  part(b,a,67,c,160,bone,.081,.021,keys)
  for(const rect of keys)part(b,...rect,blue,.095,.081)
 }
 part(b,241,55,343,171,grey,.091)
 part(b,346,58,379,108,gun,.064)
 part(b,337,279,389,343,bone,.068)
 for(let i=0;i<4;i++)starter(b,i)
 for(const [a,c] of [[25,49],[58,103],[105,152],[154,194],[196,235],[236,277],[278,304],[306,346],[354,389]]){
  part(b,a,443,c,496,a===105||a===278||a===354?blue:bone,.07+.003*(a%3))
 }
 for(const [a,c] of [[34,91],[100,135],[149,162],[168,240],[253,344],[348,381]]){
  part(b,a,591,c,694,a===168?grey:bone,a===168?.093:.078,.021,a===168?[[177,649,224,672]]:[])
 }
 part(b,177,649,224,672,blue,.109,.093)
 for(const x of [179,201,224])for(const y of [594,693]){
  b.cylinder(point(x,y,.073),point(x,y,.095),.009,satin,16)
  b.disc(point(x,y,.0952),Z,.006,M.spun,16)
 }
 b.box([0,0,.136],[.791,1.111,.008],M.clear,.002)
}
