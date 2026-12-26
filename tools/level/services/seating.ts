/** Sculpted upholstered surfaces. The face, lower band and welt share one
 * boundary, including at the waterfall edge and the upper back corners. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import type {Paint} from '../material.ts'
import * as M from '../material.ts'
import {O,add,sub,unit,cross,len} from '../frame.ts'
import {stock} from '../suspension/metal.ts'
import {form} from './formed.ts'
import {pair,gun} from './hardware.ts'
import {black,pewter} from './joinery.ts'

const weave=M.surface('#e1ecea',.621,.031,'textileSeat')
const nylon=M.surface('#243333',.636,.031,'nylon')
const arm=M.surface('#20282a',.522,.062,'hide')
const lining=M.surface('#1d2426',.478,.034,'abs')
const cord=M.surface('#667975',.608,.023,'nylon')
const underside=M.surface('#344144',.634,.024,'carry')
type Point=(x:number,z:number)=>Vec

/** Stretch a square into a rounded outline. Input is signed -1..1 and
 * corner reduction affects the outer portion of the panel only. */
function round(x:number,z:number,a:number,c:number,r:number){
 const dx=Math.max(0,r+a*(Math.abs(x)-1))/r
 const dz=Math.max(0,r+c*(Math.abs(z)-1))/r
 const u=a*x-r*Math.sign(x)*dx*(1-Math.sqrt(1-dz*dz*.5))
 const v=c*z-r*Math.sign(z)*dz*(1-Math.sqrt(1-dx*dx*.5))
 return [u,v]
}

/** Signed u runs left to right, v runs from the front edge to the back.
 * This uses the exact crop supplied by the upholstery scan on both sides. */
function membrane(b:Model,m:Paint,n:number,p:Point){
 const {s,style}=stock(b,m)
 const [u0,v0,w,d]=m.uv??[0,0,1,1]
 const P=Array.from({length:n+1},(_,j)=>-Math.cos(Math.PI*j/n))
 const grid=P.map(v=>P.map(u=>p(u,v)))
 // Share a measured centreline for the seat plane. Across the waterfall
 // edge a short run in plan can represent several times as much cloth.
 const dir=grid[0][n][0]>grid[0][0][0]?1:-1
 function run(row:Vec[]){
  const a=[0]
  for(let i=1;i<=n;i++)a.push(a[i-1]+len(sub(row[i],row[i-1])))
  return a.map((v,i)=>.75*v/a[n]+.125*(1+P[i]))
 }
 const left=m.local?run(grid[n/2]):[]
 const up=m.local?run(grid.map(row=>row[n/2])):[]
 s.reserve((n+1)*(n+1),6*n*n)
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=P[i],z=P[j],at=s.vertices
  const a=sub(grid[j][Math.min(n,i+1)],grid[j][Math.max(0,i-1)])
  const c=sub(grid[Math.min(n,j+1)][i],grid[Math.max(0,j-1)][i])
  const nrm=unit(cross(a,c))
  // The upholstery wraps onto the curved top corners. Measure the sling
  // in its actual plane, reversing the back piece to face its viewer.
  // Keep a quarter of the flat cutting pattern for the last few stitches
  // where the tangent turns nearly perpendicular to the sling.
  const u=m.local?u0+left[i]*w:(.74*dir*grid[j][i][0]+.26*x*.243)*m.repeat
  const v=m.local?v0+(1-up[j])*d:-(.74*grid[j][i][1]+.26*z*.243)*m.repeat
  s.put(b.frame.world(grid[j][i]),b.frame.axis(nrm),u,v,style)
  if(i&&j)s.quad(at-n-2,at-n-1,at,at-1)
 }
 const border:Vec[]=[]
 for(let i=0;i<n;i++)border.push(grid[0][i])
 for(let i=0;i<n;i++)border.push(grid[i][n])
 for(let i=0;i<n;i++)border.push(grid[n][n-i])
 for(let i=0;i<n;i++)border.push(grid[n-i][0])
 border.push(border[0])
 return border
}

function band(b:Model,edge:Vec[],mate:(p:Vec)=>Vec,m:Paint){
 const {s,style}=stock(b,m)
 s.reserve(edge.length*2,edge.length*6)
 let arc=0
 for(let i=0;i<edge.length;i++){
  const hi=edge[i],lo=mate(hi),k=s.vertices
  const t=sub(edge[i===edge.length-1?1:i+1],edge[i===0?edge.length-2:i-1])
  const n=b.frame.axis(unit(cross(t,sub(hi,lo))))
  if(i)arc+=len(sub(hi,edge[i-1]))
  s.put(b.frame.world(hi),n,arc*m.repeat,0,style)
  s.put(b.frame.world(lo),n,arc*m.repeat,len(sub(hi,lo))*m.repeat,style)
  if(i)s.quad(k-2,k-1,k+1,k)
 }
}
function fall(x:number,start:number){
 const u=Math.max(0,(Math.abs(x)-start)/(1-start))
 return 1-Math.sqrt(Math.max(0,1-u*u))
}

export function seat(b:Model,wear:number,beam=false){
 const a=beam?.269:.252,c=beam?.262:.241,r=beam?.068:.082
 const pitch=beam?.007:.013
 const top=beam?.5:.514,base=beam?.423:.435
 const tone=wear===1?'#e9e2d9':'#f5f8f5'
 const cloth=M.portion(M.photograph('chairWear',tone,.668,.013),.05+.113*wear,.012,.54,.976)
 const rim=membrane(b,cloth,beam?14:20,(x,v)=>{
  const z=-v, [u,w]=round(x,z,a,c,r)
  const basin=Math.exp(-((x*x*3.3)+(z+.29)**2*4.4))
  const leftThigh=Math.exp(-((x+.377)**2*45+(z-.424)**2*9))
  const puckering=.00093*Math.sin(z*29+wear)*Math.exp(-((Math.abs(x)-.845)**2*37))
  const y=top+.007*x*x-pitch*basin-.0037*leftThigh-.011*z*z+.003*z+puckering
   -.035*fall(x,.82)-.037*fall(z,z>0?.735:.79)+.029*fall(x,.82)*fall(z,z>0?.735:.79)
  return [u*(1-.044*(1-z)),y,w]
 })
 band(b,rim,([x,,z])=>[.975*x,base,.97*z],weave)
 b.tube(rim,.0021,nylon,6)
 form(b,[0,base+.002,0],[a*1.98,.035,c*1.952],arm,r,.008,{steps:7})
 if(!beam){
  form(b,[0,.418,-.012],[.471,.044,.433],lining,.081,.009,{steps:7})
  for(const s of pair){
   b.tube([[.178*s,.427,-.077],[.302*s,.427,-.076],[.302*s,.637,-.036]],.018,gun,12,.033)
   form(b,[s*.302,.669,-.032],[.048,.086,.084],black,.015,.006)
   form(b,[s*.302,.709,-.014],[.073,.026,.272],lining,.034,.007)
   form(b,[s*.302,.723,-.014],[.077,.032,.274],arm,.036,.014,{steps:7,facets:4})
   form(b,[s*.303,.674,.013],[.028,.022,.012],pewter,.005,.003)
  }
 }
}

/** A dished flexing back. The side rails terminate at the actual edge of
 * the sling, with a contrasting welt around the loaded face. */
export function back(b:Model,beam=false){
 const a=beam?.263:.234,h=beam?.233:.258,r=beam?.059:.074
 const shape:Point=(x,y)=>{
  const [u,v]=round(x,y,a,h,r)
  const lumbar=Math.exp(-((y+.46)**2)*6.24)
  const z=(beam?.033:.049)*x*x+.033*lumbar*(1-.59*x*x)-.009*y*y
  return [u*(1-(beam?.02:.045)*Math.cos((y+.15)*Math.PI)),v,z]
 }
 const depth=beam?.044:.012
 const rim=membrane(b,weave,beam?14:22,shape)
 membrane(b,beam?arm:underside,beam?14:22,(x,y)=>add(shape(-x,y),[0,0,-depth]))
 band(b,rim,p=>sub(p,[0,0,depth]),nylon)
 b.tube(rim.map(p=>sub(p,[0,0,depth*.75])),beam?.016:.014,lining,8)
 b.tube(rim.map(p=>add(p,[0,0,.002])),.0026,cord,6)
 if(beam){
  b.at([0,0,-.055],0,()=>form(b,O,[.503,.043,.435],pewter,.062,.013,{steps:6}),Math.PI*.5)
 }else{
  for(const side of pair){
   const [x,y,z]=shape(side,-.334)
   b.tube([[0,-.178,-.042],[side*.104,-.129,-.038],[x*.896,y,.004],[x,y,z-.012]],.019,gun,12,.057)
   const edge=shape(side,-.33)
   b.cylinder(sub(edge,[0,0,.048]),sub(edge,[0,0,.007]),.021,black,20)
   b.cylinder(sub(edge,[0,0,.051]),sub(edge,[0,0,.047]),.012,pewter,18)
  }
  b.at([0,-.18,-.049],0,()=>form(b,O,[.144,.047,.156],black,.039,.009,{steps:7}),Math.PI*.5)
 }
}

