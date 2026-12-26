import type {Vec} from '../../../shared/site.ts'

/** A quarter-turn on either side of a hanging bight. Use the oblique
 * plane of the two endpoints, with the tangent aligned to each connector.
 * Gravity changes the silhouette most where the span is longest. */
export function jumper(start:Vec,end:Vec,r:number,reach:number,sag:number){
 const [x,y]=start,dx=end[0]-x,dy=end[1]-y
 const d=Math.hypot(dx,dy),c=d*.5
 const h=Math.min(c*c/r,Math.max(Math.sqrt(r*c),reach))
 const takeoff=Math.max(start[2],end[2])
 const path:Vec[]=[start]
 if(takeoff>start[2]+.0005)path.push([x,y,takeoff])
 // Bound the transverse deviation from the true ellipse by about
 // 0.4 mm. The widest spans need more samples than short round loops.
 const steps=Math.max(12,Math.ceil(Math.PI*Math.sqrt(Math.max(c,h)/.0032)))
 for(let j=1;j<steps;j++){
  const a=j*Math.PI/steps,u=(1-Math.cos(a))*.5,bow=Math.sin(a)
  path.push([x+dx*u,y+dy*u-bow*bow*sag,takeoff+bow*h])
 }
 if(takeoff>end[2]+.0005)path.push([end[0],end[1],takeoff])
 path.push(end)
 return path
}

/** A longer duplex jumper between two live ports. Dress surplus below the
 * lower socket in a service loop. Both halves leave the bight horizontally. */
export function serviceLoop(a:Vec,b:Vec,depth:number,extra:number){
 const x=(a[0]+b[0])*.5,r=(b[0]-a[0])*.5
 const bottom=Math.min(a[1],b[1])-extra+r
 const quarter=(p:Vec)=>{
  const R=Math.min(.05,p[1]-bottom-.005)
  const points=[p]
  for(let j=0;j<=10;j++){
   const t=j*Math.PI/20
   points.push([p[0],p[1]-R*(1-Math.cos(t)),depth-R*(1-Math.sin(t))])
  }
  return points
 }
 const path=quarter(a)
 for(let j=0;j<=20;j++){
  const t=j*Math.PI/20
  path.push([x-r*Math.cos(t),bottom-r*Math.sin(t),depth])
 }
 // A little stored twist changes the plane of the free loop. Keep the
 // first and last spans straight so the two plugs stay fully seated.
 path.push(...quarter(b).reverse())
 const lean=(extra-.133)*.247
 for(let i=2;i<path.length-2;i++){
  const t=(i-1)/(path.length-3),ease=Math.sin(Math.PI*t)**2
  path[i][0]+=ease*lean
  path[i][2]+=ease*(-.008+.004*Math.sin(Math.PI*2*t))
 }
 return path
}
