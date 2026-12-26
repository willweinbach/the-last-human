/** Closed die-cast ends. The rear packing seals the whole section of
 * the extrusion, including the small ledge seen from beneath a fitting. */
import {ShapeUtils,Vector2} from 'three'
import type {Paint} from '../material.ts'
import type {Model} from '../geometry.ts'
import {Z,nZ,unit} from '../frame.ts'
import {pt,mm,sides,captive,dark,stock,type Point} from './shop.ts'
import {circle} from '../formed.ts'

/** Keep the physical contour and drilled edges fixed. Ear clipping can
 * connect a bore to a far corner with a 0.04 mm high sliver over 148 mm.
 * Swap interior diagonals of convex pairs until the worse triangle stops
 * improving. This preserves the material mapping after half-float packing. */
function triangulate(outline:Vector2[],holes:Vector2[][]){
 const faces=ShapeUtils.triangulateShape(outline,holes)
 const p=[...outline,...holes.flat()]
 const score=(a:number,b:number,c:number)=>{
  const u=p[a],v=p[b],w=p[c]
  const area=(v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x)
  return area/(u.distanceToSquared(v)+v.distanceToSquared(w)+w.distanceToSquared(u))
 }
 let changed=true
 while(changed){
  changed=false
  const edge=new Map<number,[number,number]>()
  scan:for(let i=0;i<faces.length;i++)for(let j=0;j<3;j++){
   const f=faces[i],a=f[j],b=f[(j+1)%3],c=f[(j+2)%3]
   const pair=edge.get(b*p.length+a)
   if(!pair){edge.set(a*p.length+b,[i,c]);continue}
   const [k,d]=pair
   const now=Math.min(score(a,b,c),score(b,a,d))
   if(Math.min(score(c,d,b),score(d,c,a))<=now+1e-8)continue
   faces[i]=[c,d,b]
   faces[k]=[d,c,a]
   changed=true
   break scan
  }
 }
 return faces
}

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
  const triangles=triangulate(outer,cutouts)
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
