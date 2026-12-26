/** The survey grid below is 1280 x 720. Coordinates were measured from
 * rectified 3840 x 2160 negatives. A lifted panel keeps its original crop. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import {barrel,faceWidth} from './hardware.ts'
export function elevated(b:Model,p:Vec,w:number,h:number,depth:number,metal:M.Paint,photo:M.Paint){
 const [x,y,z]=p
 b.box([x,y,z-depth/2],[w,h,depth],metal,0,15)
 b.face(p,w,h,photo)
}
export function register(b:Model,cy:number,h:number,z:number,photo:M.Paint,top=0,last=720,cx=0,w=faceWidth,front=.004){
 const dx=w/1280,dy=h/(last-top)
 const x=(u:number)=>cx+dx*(u-640),y=(v:number)=>cy+dy*((top+last)*.5-v)
 const slice=(u:number,v:number,r:number,d:number)=>M.portion(photo,u/1280,v/720,(r-u)/1280,(d-v)/720)
 const rise=(u:number,v:number,r:number,d:number,lift:number,side=barrel,override?:M.Paint)=>{
  elevated(b,[x((u+r)*.5),y((v+d)*.5),z+lift],(r-u)*dx,(d-v)*dy,lift,side,override||slice(u,v,r,d))
 }
 elevated(b,[cx,cy,z],w,h,z-front,barrel,slice(0,top,1280,last))
 return {x,y,rise,slice}
}
