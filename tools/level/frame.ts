/** Right handed, +Y up, +Z points at a viewer looking north. */
import type {Vec} from '../../shared/site.ts'
export const add=(a:Vec,b:Vec):Vec=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const sub=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const mul=(a:Vec,k:number):Vec=>[a[0]*k,a[1]*k,a[2]*k]
export const len=(a:Vec)=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2])
export const unit=(a:Vec)=>mul(a,1/(len(a)||1))
export const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a:Vec,b:Vec):Vec=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const offset=(p:Vec,a:Vec,k:number):Vec=>[p[0]+a[0]*k,p[1]+a[1]*k,p[2]+a[2]*k]
export const two=(p:Vec,a:Vec,k:number,b:Vec,j:number):Vec=>[p[0]+a[0]*k+b[0]*j,p[1]+a[1]*k+b[1]*j,p[2]+a[2]*k+b[2]*j]
export const tri=(a:Vec,b:Vec,c:Vec,k:Vec):Vec=>[a[0]*k[0]+b[0]*k[1]+c[0]*k[2],a[1]*k[0]+b[1]*k[1]+c[1]*k[2],a[2]*k[0]+b[2]*k[1]+c[2]*k[2]]
export const O:Vec=[0,0,0],X:Vec=[1,0,0],Y:Vec=[0,1,0],Z:Vec=[0,0,1]
export const nX:Vec=[-1,0,0],nY:Vec=[0,-1,0],nZ:Vec=[0,0,-1]
export const TAU=Math.PI*2,deg=Math.PI/180
export function basis(n:Vec){
 const up=Math.abs(n[1])>.97?nZ:Y
 const u=unit(cross(up,n)),v=cross(n,u)
 return [u,v]
}
export class Frame {
 p:Vec;u:Vec;v:Vec;n:Vec
 constructor(p:Vec=O,u:Vec=X,v:Vec=Y,n:Vec=Z){
  this.p=p;this.u=u;this.v=v;this.n=n
 }
 axis(d:Vec){return tri(this.u,this.v,this.n,d)}
 world(d:Vec){return add(this.p,this.axis(d))}
 next(p:Vec=[0,0,0],yaw=0,pitch=0,roll=0) {
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch),e=Math.cos(roll),f=Math.sin(roll)
  const u:Vec=[a,0,-b],v:Vec=[b*d,c,a*d],z:Vec=[b*c,-d,a*c]
  return new Frame(this.world(p),this.axis(two(O,u,e,v,f)),this.axis(two(O,u,-f,v,e)),this.axis(z))
 }
}
export const fixed=(a:number,n=1e5)=>Math.round(a*n)/n
export const vFixed=(a:Vec):Vec=>[fixed(a[0]),fixed(a[1]),fixed(a[2])]
export function catenary(a:Vec,b:Vec,sag:number,steps=12,dir:Vec=nY){
 const line:Vec[]=[]
 for(let i=0;i<=steps;i++){
  const u=i/steps,w=4*u*(1-u)*sag
  line.push(two(a,sub(b,a),u,dir,w))
 }
 return line
}
export function bezier(a:Vec,b:Vec,c:Vec,d:Vec,steps=12){
 const line:Vec[]=[]
 for(let i=0;i<=steps;i++){
  const t=i/steps,h=1-t
  line.push(add(tri(a,b,c,[h*h*h,3*h*h*t,3*h*t*t]),mul(d,t*t*t)))
 }
 return line
}
export function fillet(points:Vec[],r=.055,steps=4):Vec[]{
 if(points.length<=2)return points
 const out:Vec[]=[points[0]]
 for(let j=1;j<points.length-1;j++){
  const p=points[j],a=sub(points[j-1],p),b=sub(points[j+1],p)
  if(len(a)<1e-6||len(b)<1e-6)continue
  const radius=Math.min(r,.49*len(a),.49*len(b))
  const start=offset(p,unit(a),radius),end=offset(p,unit(b),radius)
  for(let k=0;k<=steps;k++){
   const u=k/steps
   out.push(tri(start,p,end,[(1-u)**2,2*u*(1-u),u*u]))
  }
 }
 out.push(points.at(-1)!)
 return out
}
