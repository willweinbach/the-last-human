/** B21 cold repair. Dimensions in metres. Surface scans, including their
 * independent second finish, are shared by the web and film pipelines. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,TAU,add,mul,offset,len,sub,basis,dot,two} from '../frame.ts'
import * as M from '../material.ts'
import {circle,press} from '../formed.ts'
import {facets,star} from './drive.ts'
import {fabric} from '../humans/shape.ts'

export const lower=.264, deck=.890, bench=deck+.0016
export const sides=[-1,1]
export const bed=M.surface('#b5bcc1',.424,.148,'enamel',4.26)
export const edge=M.surface('#888f97',.354,.51,'swirls',6.53)
export const cast=M.surface('#8c979e',.409,.733,'annealed',8.41)
export const nickel=M.surface('#c1ccd7',.299,.795,'chrome',6.61)
export const mined=M.surface('#dbe3eb',.397,.69,'aluminum')
export const rubber=M.surface('#212428',.694,.02,'rubberBoot')
export const resin=M.surface('#25282a',.453,.033,'abs')
export const oxide=M.surface('#1e2022',.466,.46,'iron')
export const soot=M.surface('#0a0c0f',.742,.08,'charcoal')
export const wet=M.surface('#212528',.421,.403,'enamel',7.66)
export const pcb=M.surface('#1b5843',.394,.111,'resistFilm')
export const amber=M.surface('#eab842',.445,.037,'grip')
export const warning=M.surface('#be3728',.41,.038,'abs')
export const insulator=M.surface('#e6decc',.625,.024,'abs')
export const copper=M.surface('#c38254',.31,.84,'drawnCopper')

export function along(b:Model,a:Vec,c:Vec,fn:(length:number)=>void){
 const [x,y,z]=sub(c,a)
 b.at(mul(add(a,c),.5),Math.atan2(x,z),()=>fn(len(sub(c,a))),-Math.atan2(y,Math.hypot(x,z)))
}
export function strut(b:Model,a:Vec,c:Vec,w:number,d:number,m:M.Paint,r=.0003){
 along(b,a,c,L=>b.box(O,[w,d,L],m,r))
}
/** Pan head, with a broached drive and an actual recess. Use the same
 * angular basis as the lathe so that the outer rim closes cleanly. */
export function pan(b:Model,p:Vec,n:Vec,r=.0028,m=nickel,twist?:number,t10=false){
 const tip=r*.743,segments=t10?facets:twist===undefined?12:24
 b.lathe(p,offset(p,n,tip),[[0,r*.951],[.31,r],[.783,r*.882],[1,r*.616]],m,segments,false)
 const local=(d:Vec):Vec=>[dot(d,b.frame.u),dot(d,b.frame.v),dot(d,b.frame.n)]
 const [u,v]=basis(b.frame.axis(n)).map(local)
 function drive(t:number,wall:number,depth:number){
  const a=t*TAU,k=Math.round(t*segments)
  const rim=r*.616
  const radius=t10?star(a+Math.round((twist??0)*facets/TAU)*TAU/facets):r*(twist===undefined?(k%2?.373:.43):.384+.09*Math.cos(6*(a+twist)))
  const R=rim+(radius-rim)*wall
  return two(offset(p,n,tip-depth*r*.317),u,R*Math.cos(a),v,R*Math.sin(a))
 }
 fabric(b,segments,1,(t,w)=>drive(t,w,0),m,true)
 fabric(b,segments,1,(t,h)=>drive(t,1,h),oxide,true)
 // Close the bottom on exactly the same lobes as the bore.
 const {s,style}=b.patchData(soot),start=s.vertices,N=b.frame.axis(n)
 s.reserve(segments+1,segments*3)
 const centre=offset(p,n,tip-r*.317)
 s.put(b.frame.world(centre),N,.5,.5,style)
 for(let i=0;i<segments;i++){
  const point=drive(i/segments,1,1),delta=sub(point,centre)
  s.put(b.frame.world(point),N,.5+dot(delta,u)*soot.repeat,.5-dot(delta,v)*soot.repeat,style)
  s.tri(start,start+i+1,start+(i+1)%segments+1)
 }
}
export function fastener(b:Model,p:Vec,n:Vec,r=.0054){
 b.lathe(p,offset(p,n,r*.181),[[0,r*1.26],[.22,r*1.34],[.78,r*1.34],[1,r*1.28]],edge,20,false)
 b.disc(offset(p,n,r*.181),n,r*1.28,cast,20)
 b.at(p,Math.atan2(n[0],n[2]),()=>{
  press(b,circle(0,0,r,6),[circle(0,0,r*.437,6)],r*.876,r*.695,nickel,edge,r*.056,r*.039)
  b.disc([0,0,r*.218],[0,0,1],r*.437,oxide,6)
 },-Math.asin(n[1]),p[0]+p[2])
}
