/** Flexible supply harness. Keep plug pitch, wire gauge and the blank cavity
 * visible in the model, including the front-on approach to the bench. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {X,Z,nY,bezier,len,unit,sub,dot,cross,mul,add,two,offset,TAU} from '../frame.ts'
import {fabric} from '../humans/shape.ts'
import * as M from '../material.ts'
import {insulator,resin,soot} from './stock.ts'
import {press,round} from '../formed.ts'

const jacket=['#202126','#d17532','#a63328','#ba9b3d','#384969','#27654d','#7c7f80','#693963'].map(c=>M.surface(c,.51,.021,'lead',14.7))
const tie=M.surface('#bab49e',.515,.036,'abs')
// Orange +3.3, blue −12, black return, red +5, grey power-good,
// violet standby, green on, yellow +12. Position 20 is unpopulated.
const colors=[1,1,0,2,0,2,0,6,7,3,3,1,1,4,0,5,0,0,0,-1,2,2,2,0]
const mirror=(p:Vec,s:number):Vec=>[p[0]*s,p[1],p[2]]
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(t:number)=>t*t*(3-2*t)
function curve(s:number){
 const k=s<0?.0037:0,z=s>0?.0028:0
 // A short dip at the grommet carries the bundle's weight before the
 // service loop rolls over. Allow clearance for the lid and the next loom.
 const path=[...bezier([.02125,.041,-.06655],[.02125,.041,-.0552],[.016,.0353-k,-.02+z],[.0269,.0561-k,-.02+z],8),
  ...bezier([.0269,.0561-k,-.02+z],[.0378,.0769-k,-.02+z],[.0453,.0722-k,-.042],[.048,.068-k,-.060],7).slice(1),
  ...bezier([.048,.068-k,-.060],[.059,.062-k,-.085],[.054,.063,-.122],[.054,.02724,-.122],8).slice(1)]
 const tangents=path.map((_,i)=>i===0?Z:i===path.length-1?nY:unit(sub(path[i+1],path[i-1])))
 // Parallel transport keeps the jacket of each wire continuous through
 // the shoulder. Only the residual twist from the socket is distributed.
 let axis=X
 const rails=tangents.map(t=>{
  const up=unit(cross(t,axis))
  axis=unit(cross(up,t))
  return [axis,up]
 })
 const [lastX,lastY]=rails.at(-1)!
 const rotation=Math.atan2(dot(lastY,Z),dot(lastX,Z))
 return rails.map(([x,y],i)=>{
  const u=i/(path.length-1),a=u*rotation,c=Math.cos(a),v=Math.sin(a)
  const dx=add(mul(x,c),mul(y,v)),dy=add(mul(x,-v),mul(y,c))
  // Cup the two rows into a U at the supply, and progressively unfold
  // them onto the actual 4.2 mm centers at the crimp housing.
  const fan=smooth(clamp((u-.61)/.39))
  const angle=.249*(1-fan),pitch=.00218+fan*.00202
  const pins=colors.map((_,j)=>{
   const q=j%12-5.5,r=Math.floor(j/12)-.5
   if(!angle)return two(path[i],dx,q*pitch,dy,r*pitch)
   const theta=q*angle,inner=pitch/angle,rad=inner+pitch*(r+.5)
   const d=rad*Math.sin(theta),h=rad*Math.cos(theta)-inner*.5*(1+Math.cos(5.5*angle))-pitch*.5
   return two(path[i],dx,d,dy,h)
  })
  return {p:path[i],pins,dx,dy,t:tangents[i]}
 })
}

type Frame=ReturnType<typeof curve>[number]
/** A 2.5 mm nylon strap is taut over the outermost wires. Wrap its ends
 * around the bundle without snaking back through the inner channel. */
function tieAt(b:Model,s:number,{p,dx,dy,t,pins}:Frame){
 const a=.00125
 // The tie surrounds the convex hull of the bend, with a slight clearance.
 const shape=(u:number,r:number):Vec=>{
  const theta=u*TAU,c=Math.cos(theta),d=Math.sin(theta)
  const dir=add(mul(dx,c),mul(dy,d))
  const tangent=pins.reduce((best,next)=>dot(best,dir)<dot(next,dir)?next:best)
  return offset(tangent,dir,r)
 }
 for(const q of [-1,1]){
  fabric(b,36,1,(u,v)=>mirror(offset(shape(u,.00148+.000285*q),t,(2*v-1)*a),s),tie,true,q*s<0)
  fabric(b,36,1,(u,v)=>mirror(offset(shape(u,.00148+.000285*(2*v-1)),t,q*a),s),tie,true,q*s>0)
 }
 const anchor=shape(.75,.00162)
 const centre=mirror(offset(p,dy,dot(sub(anchor,p),dy)-.00111),s)
 const ax=mirror(t,s),ux=unit(cross([0,1,0],ax)),uy=cross(ax,ux)
 const broad=mirror(mul(dx,s),s)
 b.at(centre,Math.atan2(ax[0],ax[2]),()=>{
  b.box([0,0,0],[.0036,.0032,.0038],tie,.00051)
  b.box([.0012,0,-.00194],[.00141,.0022,.00063],insulator,.00026)
 },-Math.asin(ax[1]),Math.atan2(dot(broad,uy),dot(broad,ux)))
}

/** Interpolate a tangent-matched midpoint only on the compressed inner
 * radius. The contact points at the plugs and cinch must stay fixed. */
function soften(path:Vec[]){
 const tangent=path.map((p,i)=>{
  if(!i)return unit(sub(path[1],p))
  if(i===path.length-1)return unit(sub(p,path[i-1]))
  return unit(add(unit(sub(path[i+1],p)),unit(sub(p,path[i-1]))))
 })
 const curve=[path[0]]
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],u=tangent[i-1],v=tangent[i]
  if(i>1&&i<path.length-1&&dot(u,v)<.959){
   curve.push(offset(mul(add(a,b),.5),sub(u,v),len(sub(b,a))*.125))
  }
  curve.push(b)
 }
 return curve
}
// The contact pattern is shared between the moulding and the harness.
// Leave the twentieth cavity visible through the strain-relief slots.
function connector(b:Model,s:number,end:Frame){
 const centre=s*.054
 b.box([centre,.0153,-.122],[.011,.0106,.052],insulator,.00059)
 const seats=end.pins.map(pin=>mirror(pin,s))
 // Keep collinear die edges exact after the final parallel transport.
 const snap=(v:number)=>Math.round(v*1e6)/1e6
 const wells=seats.map(([x,,z])=>round(snap(x-centre),snap(-z-.122),.00266,.00266,0))
 b.at([centre,0,-.122],0,()=>{
  press(b,round(0,0,.0107,.0518,.00041,2),wells,.02724,.00664,resin,resin,.00021,.00018)
 },-TAU/4)
 for(const [i,[x,y,z]] of seats.entries()){
  b.top([x,y-(colors[i]===-1?.0064:.00153),z],.00266,.00266,soot)
 }
 // Flexible thumb release and the two hinges moulded into the housing.
 for(const k of [-1,1]){
  b.box([s*.06025,.02284,-.122+k*.00436],[.0018,.0021,.00107],resin,.00021)
 }
 b.box([s*.06118,.02233,-.122],[.00114,.01145,.00978],resin,.00028)
 b.box([s*.060035,.0174,-.122],[.00118,.00146,.005],resin,.00016)
 for(let i=0;i<4;i++)b.box([s*.0619,.02531+i*.00068,-.122],[.0003,.00034,.00813],resin)
}

export function loom(b:Model,s:number){
 const rails=curve(s)
 connector(b,s,rails.at(-1)!)
 for(const [i,id] of colors.entries())if(id!==-1){
  const path=rails.map(r=>mirror(r.pins[i],s))
  path.splice(1,0,offset(path[0],Z,.00151))
  path.splice(-1,0,offset(path.at(-1)!,nY,-.00177))
  path.push(offset(path.at(-1)!,nY,.00153))
  b.cable(soften(path),.000957,jacket[id],6)
 }
 tieAt(b,s,rails[s>0?11:12])
}

