/** Closed die-cast ends. The rear packing seals the whole section of
 * the extrusion, including the small ledge seen from beneath a fitting. */
import {ShapeUtils,Vector2} from 'three'
import type {Paint} from '../material.ts'
import type {Model} from '../geometry.ts'
import {Z,nZ,unit} from '../frame.ts'
import {pt,mm,sides,captive,dark,stock,type Point} from './shop.ts'
import {circle} from '../formed.ts'

export function die(b:Model,rim:Point[],skin:Paint,packing:Paint,depth:number,bevel:number,screw:number){
 const outline=rim.map(([x,y])=>new Vector2(x,y))
 const count=rim.length
 const [roll,slice]=stock(b.frame.p)
 const edges=outline.map((q,i)=>{
  const d=outline[(i+1)%count].clone().sub(q)
  return new Vector2(d.y,-d.x)
 })
 // Weight the normal toward the longer flat on either side of a roll.
 const corner=edges.map((e,i)=>{
  const a=edges[(i+count-1)%count]
  const N=e.clone().add(a).normalize()
  const m=e.clone().normalize().add(a.clone().normalize()).normalize()
  const inset=outline[i].clone().addScaledVector(m,-bevel*e.length()/m.dot(e))
  return {N,inset}
 })
 const wall=(m:Paint,levels:number[])=>{
  const {s,style}=b.patchData(m)
  const step=count+1
  s.reserve(step*levels.length,count*6*(levels.length-1))
  for(const [j,z] of levels.entries()){
   let arc=0
   const row=s.vertices
   for(let i=0;i<=count;i++){
    const {N,inset}=corner[i%count]
    const v=z===depth?inset:outline[i%count]
    const tilt=z===depth?.964:z===depth-bevel?.156:0,weight=Math.sqrt(1-tilt*tilt)
    const normal=b.frame.axis([N.x*weight,N.y*weight,tilt])
    s.put(b.frame.world(pt(v.x,v.y,z)),normal,.13+.46*roll+arc*mm*m.repeat,.31+.45*slice-z*mm*m.repeat,style)
    arc+=edges[i%count].length()
    if(i&&j){
     const a=row+i
     s.quad(a-step-1,a-step,a,a-1)
    }
   }
  }
 }
 const h=1.436
 wall(packing,[0,h])
 wall(skin,[h,depth-bevel,depth])
 const bore=5.28,lip=5.82,n=12
 const holes=screw===0?[]:sides.map(sign=>circle(sign*screw,34.6,lip,n))
 for(const front of [true,false]){
  const m=front?skin:packing
  const outer=front?corner.map(c=>c.inset):outline
  const cutouts=front?holes:[]
  const triangles=ShapeUtils.triangulateShape(outer,cutouts)
  const {s,style}=b.patchData(m),base=s.vertices
  const N=b.frame.axis(front?Z:nZ)
  s.reserve(outer.length+n*cutouts.length,triangles.length*3)
  for(const {x,y} of [...outer,...cutouts.flat()]){
   s.put(b.frame.world(pt(x,y,front?depth:0)),N,.19+.62*roll+x*mm*m.repeat,.16+.55*slice-y*mm*m.repeat,style)
  }
  for(const [a,c,d] of triangles){
   if(front)s.tri(base+a,base+c,base+d)
   else s.tri(base+a,base+d,base+c)
  }
 }
 for(const [j,opening] of holes.entries()){
  const x=sides[j]*screw,h=depth-2.25
  const {s,style}=b.patchData(skin)
  const first=s.vertices
  s.reserve(2*n,n*6)
  for(const [i,rim] of opening.entries()){
   const a=(rim.x-x)/lip,c=(rim.y-34.6)/lip
   for(const [r,z,t] of [[lip,depth,.62],[bore,h,.08]]){
    const p=pt(x+r*a,34.6+r*c,z)
    s.put(b.frame.world(p),b.frame.axis(unit([-a,-c,t])),.48+a*r*.01,.62-c*r*.01,style)
   }
   const p=first+i*2,q=first+((i+1)%n)*2
   s.quad(p,q,q+1,p+1)
  }
  b.disc(pt(x,34.6,h),Z,bore*mm,dark,n)
  captive(b,x,34.6,h,.72*sides[j])
 }
}
