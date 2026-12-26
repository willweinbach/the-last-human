/** Short auxiliary harness runs carried on rounded J hooks. Each starts
 * and ends at a real punched opening in the parent cable ladder. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {bezier,catenary} from '../frame.ts'
import {bolt} from '../sitekit.ts'
import * as M from '../material.ts'
import {epdm,rolled,stock,zincPlate,signs} from './metal.ts'

const wire=['#37526b','#567888','#b99b5f','#252a30','#9f875e','#344049','#a0a099'].map(c=>M.surface(c,.524,.021,'cordFilm',1/(Math.PI*.006)))
const sleeving=M.surface('#363634',.653,.107,'clothTape')

function hook(b:Model,k:number,z:number){
 // The two tangential rolls use radial normals. The cut ends and sides
 // retain a crisp edge. A single UV follows each face around both bends.
 type Edge=[number,number,number,number]
 const quarter=(x:number,y:number,r:number,turn:number)=>Array.from({length:10},(_,j):Edge=>{
  const a=(turn+j/9)*Math.PI*.5,nx=k*Math.cos(a),ny=Math.sin(a)
  return [k*x+r*nx,y+r*ny,nx,ny]
 })
 const leaf=(t:number):Edge[]=>[
  [k*(.027+t),.054,-k,0],...quarter(.057,-.068,.030-t,2),
  ...quarter(.109,-.080,.018-t,3),[k*(.127-t),-.063,k,0]
 ]
 const a=leaf(0),c=leaf(.004)
 const {s,style}=stock(b,zincPlate),skin=stock(b,rolled).style
 s.reserve(a.length*8,(a.length-1)*24)
 for(const q of signs){
  const row=q===1?a:c
  let u=0
  for(const [j,[x,y,nx,ny]] of row.entries()){
   if(j)u+=Math.hypot(x-row[j-1][0],y-row[j-1][1])*rolled.repeat
   const i=s.vertices,N=b.frame.axis([q*nx,q*ny,0])
   for(const d of signs)s.put(b.frame.world([x,y,z+d*.013]),N,u,(d+1)*.013*rolled.repeat,skin)
   if(j)q===k?s.quad(i-2,i,i+1,i-1):s.quad(i-1,i+1,i,i-2)
  }
 }
 // The sheared sides follow both bend radii, exposing actual thickness.
 for(const q of signs){
  const N=b.frame.axis([0,0,q])
  let u=0
  for(const [j,p] of a.entries()){
   const i=s.vertices
   if(j)u+=Math.hypot(p[0]-a[j-1][0],p[1]-a[j-1][1])*zincPlate.repeat
   s.put(b.frame.world([p[0],p[1],z+q*.013]),N,u,0,style)
   s.put(b.frame.world([c[j][0],c[j][1],z+q*.013]),N,u,.004*zincPlate.repeat,style)
   if(j)q===k?s.quad(i-2,i,i+1,i-1):s.quad(i-1,i+1,i,i-2)
  }
 }
 for(const j of [0,a.length-1]){
  b.plane([.5*(a[j][0]+c[j][0]),a[j][1],z],[.004,0,0],[0,0,-.026],zincPlate)
 }
 b.box([k*.017,.05,z],[.021,.052,.035],zincPlate)
 b.at([k*.031,.052,z],k*Math.PI/2,()=>bolt(b,[0,0,0],.0066,M.darkSteel))
 b.box([k*.082,-.091,z],[.051,.006,.033],epdm)
 b.box([k*.077,-.071,z],[.095,.004,.016],sleeving)
 b.box([k*.124,-.068,z],[.009,.011,.018],M.abs)
}

function bushing(b:Model,k:number,z:number){
 const path:Vec[]=[]
 for(let i=0;i<=24;i++){
  const a=(i-6)*Math.PI/12
  path.push([k*.0076,.05875+.0109*Math.sin(a),z+.0109*Math.cos(a)+(i<13?.043:-.043)])
 }
 // The long portions of the trim connect the tangent ends of the two arcs.
 path.splice(13,0,[k*.0076,.06965,z-.043])
 path.push(path[0])
 b.tube(path,.0025,epdm,8)
 b.box([-k*.014,.059,z],[.028,.026,.061],M.abs,.002)
}

function run(b:Model,k:number,z0:number,z1:number,index:number){
 const first=z0+.183,last=z1-.186
 hook(b,k,first)
 hook(b,k,last)
 bushing(b,k,z0)
 bushing(b,k,z1)
 // Seat the jacket on its lower chord. This accounts for the small
 // compression of the rubber cushion while keeping the conductor round.
 const radius=.003,facets=8,height=-.088+radius*Math.cos(Math.PI/facets)
 const count=3+(index%3)
 for(let i=0;i<count;i++){
  const offset=(i-(count-1)*.5)*.0086
  const x=k*(.082+offset)
  const elbow=(z:number,t:number,d:number)=>{
   const a:Vec=[k*-.006,.05875,z+d*offset]
   const m:Vec=[x,-.011,z+d*(offset+.028)]
   const c1=bezier(a,[k*.058,.05875,z+d*offset],[x,.039,z+d*(offset+.009)],m,9)
   const c2=bezier(m,[x,-.075,z+d*(offset+.052)],[x,height,t-.024*d],[x,height,t],9)
   return [...c1,...c2.slice(1)]
  }
  // The lead lies flat across the entire 33 mm pad. Only the clear span
  // can sag. The extra millimetre allows for the rounded edge of the wire.
  const lip=.0175,a=elbow(z0,first-lip,1),c=elbow(z1,last+lip,-1)
  const sag=Math.min(.087,(last-first-2*lip)*(.063+i*.0067))
  const span=catenary([x,height,first+lip],[x,height,last-lip],sag,11)
  const jacket=wire[(i+index*2)%wire.length]
  b.cable([...a,...span,...c.reverse()],radius,jacket,facets)
 }
}

export function jumpers(b:Model,hall:number,w:number,L:number){
 const k=-hall,m=Math.max(1,Math.ceil(L/3.062)),span=L/m-.002
 const n=Math.max(1,Math.round(span/.409))
 const opening=(j:number)=>L*((Math.floor(j/n)+.5)/m-.5)+span*(((j%n)+.5)/n-.5)
 const table=hall>0?[[3,5],[16,18],[35,37],[54,58]]:[[8,11],[21,23],[41,44]]
 if(m*n!==63)return
 b.at([k*w*.5,0,0],0,()=>{
  for(const [i,[j,h]] of table.entries())run(b,k,opening(j),opening(h),i+(hall<0?1:0))
 })
}
