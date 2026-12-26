/** Bench stock in metres. The last turn grows by exactly one layer and
 * peels off on its tangent. All four edges meet at the skew cut. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {TAU} from '../frame.ts'
import * as M from '../material.ts'
import {patch} from '../suspension/metal.ts'

const radius=.038,bore=.019,core=.021,height=.019,divisions=96
export function tapeRoll(b:Model,p:Vec,yaw:number,colour:M.Paint,marked=false){
 const gauge=marked?.00018:.000178,scale=colour.repeat
 const free=marked?.0184:.0287,curl=marked?.117:.053
 const cut=marked?-.0014:.00093
 const edge={...colour,rough:colour.rough+.091}
 const glue=M.tint({...edge,rough:.28},marked?'#c69951':'#4b453d')
 b.at(p,yaw,()=>{
  const lathe=(u:number,r:number,y:number):Vec=>[Math.sin(TAU*u)*r,y,Math.cos(TAU*u)*r]
  const outside=(u:number)=>radius-gauge*(1-u)
  patch(b,colour,divisions,1,(u,v)=>lathe(u,outside(u),v*height),[TAU*radius*scale,height*scale])
  // Only the last few windings spiral. The remaining grooves close on
  // themselves, with a short flat land meeting the top edge of the flap.
  const rim=radius-.00036
  patch(b,edge,divisions,1,(u,v)=>lathe(u,outside(u)+(rim-outside(u))*v,height),
   [TAU*radius*scale,(radius-rim-gauge*.5)*scale])
  const profile=[
   [0,0],[.042,.000024],[.056,-.000047],[.067,.000016],[.195,.000052],[.231,.000009],
   [.363,.000023],[.379,.00009],[.503,.000067],[.634,.000122],[.653,.000072],
   [.734,.00008],[.873,.000149],[.892,.000106],[1,.000136]
  ]
  for(let i=1;i<profile.length;i++){
   const [v0,h0]=profile[i-1],[v1,h1]=profile[i]
   const m=h1-h0<-.00004?{...edge,rough:.61}:edge
   patch(b,m,divisions,1,(u,v)=>lathe(u,rim+(core-rim)*(v0+v*(v1-v0)),height+h0+v*(h1-h0)),
    [TAU*(rim+(core-rim)*(v0+v1)*.5)*scale,(v1-v0)*(rim-core)*scale])
  }
  const paper=M.carton,ink=paper.repeat
  patch(b,paper,divisions,1,(u,v)=>lathe(u,core+(bore-core)*v,height+.000136+v*.00015),
   [TAU*.020*ink,(core-bore)*ink])
  patch(b,paper,divisions,1,(u,v)=>lathe(u,bore,v*(height+.000286)),[TAU*bore*ink,(height+.000286)*ink],true)
  // The back of the little flap has the sheen of adhesive. Across the
  // torn end the two corners rise independently above the bench mat.
  function flap(u:number,v:number,w:number):Vec{
   const t=u*(free+cut*(v-.5)+.000062*v*Math.sin(v*41))/curl
   const r=curl-w*gauge
   return [r*Math.sin(t),v*height+u*u*(.00043+.00028*v),radius-curl+r*Math.cos(t)]
  }
  const n=24,h=12
  patch(b,colour,n,h,(u,v)=>flap(u,v,0),[free*scale,height*scale])
  patch(b,glue,n,h,(u,v)=>flap(u,v,1),[free*scale,height*scale],true)
  for(const v of [0,1])patch(b,edge,n,1,(u,w)=>flap(u,v,w),[free*scale,gauge*scale],!v)
  patch(b,edge,h,1,(v,w)=>flap(1,v,w),[height*scale,gauge*scale],true)
 })
}
