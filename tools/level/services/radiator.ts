/** Welded two-sheet radiator elements between upper and lower manifolds. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import {bezier,cross,unit,sub,len,TAU} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {exhaust} from '../overhead.ts'
import {satin,gun,pair} from './hardware.ts'

const weld=M.surface('#697577',.424,.734,'steel')
const liner=M.surface('#27393e',.487,.337,'iron')

/** Six pressed channels in a 226 mm sheet. The tapered ends close around
 * the manifold. The visible edge returns into a folded seam at the front. */
function panels(b:Model,m:M.Paint){
 const contour:[number,number][]=[]
 const inner=.057,span=.113
 for(let i=0;i<=12;i++)contour.push([i%2?.0096:.005,-.104+i*.208/12])
 contour.push([.004,.111],[.0026,span],[-.0026,span],[-.004,.111])
 for(let i=12;i>=0;i--)contour.push([i%2?-.0096:-.005,-.104+i*.208/12])
 contour.push([-.003,-span],[.003,-span])
 const rows=[[-.689,.22],[-.625,.945],[-.597,1],[.597,1],[.625,.945],[.689,.22]]
 const points=rows.map(([y,w])=>contour.map(([x,z]):Vec=>[x,y,inner+z*w]))
 const {s,style}=b.patchData(m),N=contour.length
 // Lay out each pressed half from its centre line. The two charts meet
 // under the folded seams. At full width each starts in the same place
 // as the uncut blank. The crimp therefore loses no texture to shearing.
 const runs=points.map(row=>{
  const arc=[0]
  for(let k=1;k<=N;k++)arc.push(arc[k-1]+len(sub(row[k%N],row[k-1])))
  return arc
 })
 const offsets=runs.map(run=>{
  const front=runs[2][6]-run[6],back=runs[2][23]-run[23]
  return [front,back,front+runs[2][N]-run[N]]
 })
 const cols=N+3,K=25
 s.reserve(K*cols*rows.length,K*N*(rows.length-1)*6)
 for(let i=0;i<K;i++){
  const x=(i-(K-1)*.5)*.045
  for(const [j,row] of points.entries()){
   for(let k=0;k<=N;k++){
    const idx=k%N,p=row[idx]
    const along=sub(row[(idx+1)%N],row[(idx+N-1)%N])
    const vertical=sub(points[Math.min(rows.length-1,j+1)][idx],points[Math.max(0,j-1)][idx])
    const normal=b.frame.axis(unit(cross(vertical,along)))
    const position=b.frame.world([p[0]+x,p[1],p[2]])
    const point=(panel:number)=>{
     const u=x*.694+runs[j][k]+offsets[j][panel]
     const v=s.vertices
     s.put(position,normal,u*m.repeat,(x*.316-p[1])*m.repeat,style)
     return v
    }
    const v=point(k<=14?0:k<=31?1:2)
    if(j&&k)s.quad(v-cols-1,v-1,v,v-cols)
    if(k===14||k===31)point(k===14?1:2)
   }
  }
 }
}

function manifold(b:Model,y:number,m:M.Paint){
 b.lathe([-.627,y,.057],[.627,y,.057],[[0,.035],[.004,.048],[.009,.053],[.991,.053],[.996,.048],[1,.035]],m,24)
 for(const sign of pair){
  const x=.517*sign
  b.cylinder([x,y,-.09],[x,y,.056],.043,m,16)
  b.cylinder([x,y,-.058],[x,y,-.038],.071,gun,18)
  b.cylinder([x,y,-.038],[x,y,-.033],.068,M.rubber,18)
  b.cylinder([x,y,-.033],[x,y,-.019],.071,m,18)
  for(let j=0;j<4;j++){
   const a=TAU*(j+.5)/4
   K.bolt(b,[x+.056*Math.cos(a),y+.056*Math.sin(a),-.018],.008,satin)
  }
  b.cylinder([sign*.608,y,.057],[sign*.614,y,.057],.0547,weld,24,false)
  b.cylinder([sign*.626,y,.057],[sign*.638,y,.057],.017,satin,6)
  b.box([sign*.584,y*.5,.073],[.026,.708,.177],m,.004)
  b.box([sign*.584,y*.5,.164],[.033,.71,.011],satin,.003)
 }
}

/** The fan carrier uses two metal straps and isolated feet. No sheet closes
 * the path through the radiator behind the fan. */
export function radiator(b:Model,m:M.Paint,id:string,fan:boolean){
 panels(b,m)
 for(const s of pair){
  manifold(b,s*.698,m)
  b.box([0,s*.55,.177],[1.196,.036,.017],satin,.002)
  for(const t of pair)K.bolt(b,[t*.584,s*.55,.187],.008,gun)
 }
 if(fan){
  b.box([0,0,.19],[1.227,.139,.069],m,.008)
  for(const s of pair){
   b.box([s*.409,0,.214],[.098,.147,.013],liner,.003)
   for(const t of pair)K.bolt(b,[s*.502,t*.042,.225],.01,satin)
  }
  exhaust(b,[0,0,.287],.397,id,0,8.12)
 }else for(const s of pair)b.box([0,.199*s,.179],[1.184,.04,.019],m,.003)
}

/** A tinned flat ground braid bent down toward the floor connection.
 * Both surfaces, the crimp palms and the folded edge are visible. */
export function earthBond(b:Model,sign:number){
 const x=sign*.981
 const path=bezier([x,.336,.54],[x+.042*sign,.121,.567],[x+.248*sign,.268,.721],[x+.27*sign,.062,.737],21)
 const {s,style}=b.patchData(M.braid)
 const rows=path.length
 s.reserve(rows*8,24*rows)
 let arc=0
 for(let j=0;j<rows;j++){
  const p=path[j],prev=path[Math.max(j-1,0)]
  const t=unit(sub(path[Math.min(j+1,rows-1)],prev))
  const n=unit(cross(t,[1,0,0])),w=unit(cross(n,t))
  arc+=len(sub(p,prev))
  const sample=(i:number,k:number):Vec=>[0,1,2].map(a=>p[a]+w[a]*i*.017+n[a]*k*.0024) as Vec
  const band=(a:Vec,d:Vec,normal:Vec)=>{
   const q=s.vertices
   s.put(b.frame.world(a),b.frame.axis(normal),arc*M.braid.repeat,.1,style)
   s.put(b.frame.world(d),b.frame.axis(normal),arc*M.braid.repeat,.1+len(sub(a,d))*M.braid.repeat,style)
   if(j)s.quad(q-8,q,q+1,q-7)
  }
  const inverse=(a:Vec):Vec=>[-a[0],-a[1],-a[2]]
  band(sample(-1,1),sample(1,1),n)
  band(sample(1,-1),sample(-1,-1),inverse(n))
  band(sample(-1,-1),sample(-1,1),inverse(w))
  band(sample(1,1),sample(1,-1),w)
 }
 b.box([x,.332,.535],[.051,.069,.015],satin,.005)
 b.box([x+.27*sign,.059,.737],[.061,.013,.051],satin,.004)
}

