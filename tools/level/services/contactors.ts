/** Serviceable starter bay. One 418 x 743 reference grid for the panel,
 * individual inserts, slotted ducts and the wire exits on both sides of each pole. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {bezier,Z} from '../frame.ts'
import {clampScrew} from './clamp.ts'
import {starterBody,termination,wellRow} from './starter.ts'
import {pair,gun,satin,stud,dinRail,mountingSheet} from './hardware.ts'

const bone=M.surface('#c9c9c1',.467,.091,'consoleCream')
const blue=M.surface('#96abc5',.453,.061,'abs')
const grey=M.surface('#646968',.457,.179,'machineSatin')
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

type Entry={x:number;r:number}

/** The two starter ducts have real windows through the lid and fingers
 * interrupting the side wall at the measured jacket crossings. */
function starterDuct(b:Model,t:number,d:number,entries:Entry[]){
 const side=t===211?-1:1,y=point(209,(t+d)*.5,0)[1]
 const left=point(44,0,0)[0],right=point(390,0,0)[0],w=right-left,c=(left+right)*.5
 const half=(d-t)*pitch*.5
 // The first upper lead meets the end fitting just outside the lid.
 const start=Math.min(left,entries[0].x-entries[0].r-.004)
 const width=right-start,mid=(start+right)*.5
 b.box([mid,y,.02245],[width,half*2,.0029],grey,.00054)
 b.box([mid,y-side*(half-.00145),.03395],[width,.0029,.0205],grey,.00043)
 b.box([mid,y-side*.00066,.0307],[width-.0032,half*2-.00548,.014],M.abs,.00083)
 for(const x of [start+.00096,right-.00096])b.box([x,y,.0339],[.0016,half*2-.0058,.0206],grey,.00034)
 if(start<left)b.box([(start+left)*.5,y,.0452],[left-start,half*2,.0024],gun,.00057)
 function fingers(a:number,d:number){
  const slots=Math.max(0,Math.round((d-a)/.0178)-1)
  const finger=(d-a-slots*.0084)/(slots+1)
  for(let j=0;j<=slots;j++)b.box([a+finger*.5+j*(finger+.0084),y+side*(half-.00145),.03395],
   [finger,.0029,.0205],grey,.00047)
 }
 let at=start
 for(const {x,r} of entries){
  fingers(at,x-r-.00188)
  at=x+r+.00188
 }
 fingers(at,right)
 // Three insulated core runs lie behind the open cover, clear of the
 // incoming conductors and clipped by the two end cheeks.
 for(let k=0;k<3;k++){
  const v=y+(k-1)*.00392
  b.cylinder([start+.00145,v,.04069],[right-.00145,v,.04069],.00182,[dark,side>0?red:neutral,dark][k],12,false)
 }
 for(const s of pair)b.box([c,y+s*(half+.0058)*.5,.046],[w,half-.0058,.004],grey,.0006)
 for(let j=0;j<=24;j++){
  const edge=j===0||j===24
  const x=left+j*w/24+(j===0?.00277:j===24?-.00277:0)
  b.box([x,y,.04586],[edge?.00554:.01108,.01212,.004],grey,.00044)
 }
}

function starter(b:Model,i:number,entries:Entry[][]){
 // Four wells follow a straight moulded pitch. Average each end pair from
 // the measured image to remove optical skew before fitting the screw axes.
 const [first,last]=[[47.5,82.8],[123.7,157.9],[197.8,232.1],[269.8,303.6]][i]
 const x=(first+last)*.5,spacing=(last-first)/3,step=spacing*pitch
 const shell=step*4
 const t=282.75,d=338.2
 const span=(d-t)*pitch
 b.at(point(x,(t+d)*.5,0),0,()=>starterBody(b,shell,span+.029,span-step,((t+d)*.5-310)*pitch,22*pitch,30*pitch))
 for(const s of pair){
  const y=s<0?t:d
  b.at(point(x,y,.0912),0,()=>wellRow(b,step,-s))
  for(let k=0;k<4;k++){
   const u=first+k*spacing
   const drive=(i+1)*.313+k*.789+s*.121+.372*Math.sin(4.971*u+y+b.frame.p[0])
   clampScrew(b,point(u,y,.0879),.0047,drive)
   const aux=k===3,mat=aux?grey:[dark,red,neutral][(i+2*k+(s<0?0:1))%3]
   const edgeY=s<0?272:349,rail=s<0?225:400
   const x1=u+(s===1?4:-6)+i
   // Connector boot, short white wire marker and jacket each have a real
   // diameter. The elbow begins after the white sleeve ends.
   const z=.057
   termination(b,point(u,edgeY-s*1.4,z),point(u,edgeY+s*5,z),point(u,edgeY+s*9,z),point(u,edgeY+s*19,z),mat,aux)
   const wire=bezier(point(u,edgeY+s*18,z),point(u,edgeY+s*30,z),point(x1,rail-s*10,.032),point(x1,rail,.032),9)
   const r=aux?.0027:.0041
   b.cable(wire,r,mat,18)
   const lip=point(209,s<0?230:397,0)[1]
   const j=wire.findIndex(v=>s*(v[1]-lip)<=0),a=wire[j-1],c=wire[j]
   entries[s<0?0:1].push({x:a[0]+(c[0]-a[0])*(lip-a[1])/(c[1]-a[1]),r})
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
 const entries:Entry[][]=[[],[]]
 for(let i=0;i<4;i++)starter(b,i,entries)
 for(const [a,c] of [[211,230],[397,415],[527,545]]){
  if(a===527)part(b,44,a,390,c,grey,.048)
  else starterDuct(b,a,c,entries[a===211?0:1])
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
 // The inspection window sits on four spacers and seals against a
 // removable folded frame. Keep the window edge fully under the retainer.
 b.face([0,0,.137],.774,1.075,M.clear)
 for(const side of pair){
  b.box([side*.385,0,.134],[.024,1.099,.014],M.rubber,.002)
  b.box([side*.388,0,.143],[.024,1.104,.012],gun,.0024)
  b.box([0,side*.544,.134],[.76,.025,.014],M.rubber,.002)
  b.box([0,side*.546,.143],[.756,.023,.012],gun,.0024)
  for(const y of [-.517,.517])stud(b,[side*.385,y,.149],.0041)
 }
}
