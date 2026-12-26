/** Sprinkler takeoffs for the red-painted suppression mains. These are
 * scenic models. Location and pitch are specific to this fictional set. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {nY,Y,TAU,unit} from '../frame.ts'
import {anodized,epdm,signs,stock} from './metal.ts'

const enamel=M.surface('#a04635',.496,.36,'enamel')
const body=M.surface('#dfded6',.37,.66,'steel')
const bulb=M.surface('#a41218',.141,.19,'plexi')
const retainer=M.tint(M.brass,'#e7ce97')
const wrap=M.surface('#dadad1',.68,.12,'clothTape')

/** The deflector is a thin stamping. The longer fingers and the recessed
 * roots are part of the rim silhouette, even when the lamp is behind it. */
function deflector(b:Model,y:number){
 const {s,style}=stock(b,retainer)
 const n=12*4,step=TAU/12
 const points=Array.from({length:n},(_,k)=>{
  const j=k%4,r=j===1||j===2?.0174:.0113
  const a=step*(Math.floor(k/4)+[.043,.054,.946,.957][j])
  return [Math.cos(a)*r,Math.sin(a)*r]
 })
 s.reserve(6*n+2,12*n)
 for(const face of signs){
  const center=s.vertices,N=b.frame.axis(face===1?Y:nY)
  const h=y+(face===1?.00067:0)
  s.put(b.frame.world([0,h,0]),N,.1,.1,style)
  for(const [k,[x,z]] of points.entries()){
   s.put(b.frame.world([x,h,z]),N,.1+x*retainer.repeat,.1+z*retainer.repeat,style)
   const u=center+1+k,v=center+1+(k+1)%n
   if(face===1)s.tri(center,v,u)
   else s.tri(center,u,v)
  }
 }
 for(let k=0;k<n;k++){
  const [x,z]=points[k],[u,v]=points[(k+1)%n],i=s.vertices
  const N=b.frame.axis(unit([v-z,0,x-u]))
  s.put(b.frame.world([x,y,z]),N,0,0,style)
  s.put(b.frame.world([x,y+.00067,z]),N,0,.01,style)
  s.put(b.frame.world([u,y+.00067,v]),N,.03,.01,style)
  s.put(b.frame.world([u,y,v]),N,.03,0,style)
  s.quad(i,i+1,i+2,i+3)
 }
}

/** Saddle, threaded drop, collar, frangible bulb and two forged arms.
 * The head is about 55 mm long while the dry barrel varies by service. */
export function pendent(b:Model,z:number,r:number,drop:number,side:number){
 b.at([0,0,z],0,()=>{
  b.cylinder([0,0,-.029],[0,0,.029],r+.008,enamel,14)
  for(const s of signs){
   const x=s*(r+.017)
   b.box([x,0,0],[.025,.013,.041],enamel)
   b.cylinder([x,-.014,0],[x,.009,0],.0084,anodized,6,false)
   b.disc([x,-.014,0],nY,.0084,M.ferrule,6)
  }
  b.cylinder([0,-r,0],[0,-r-.032,0],.0254,enamel,10)
  b.cylinder([0,-r-.031,0],[0,-r-.038,0],.019,wrap,9,false)
  b.cylinder([0,-r-.037,0],[0,-drop+.078,0],.0159,body,10,false)
  b.cylinder([0,-r-.037,0],[0,-r-.056,0],.0201,anodized,6)
  b.lathe([0,-drop+.099,0],[0,-drop+.078,0],[[0,.0159],[.234,.0179],[1,.0179]],epdm,12,false)
  b.cylinder([0,-drop+.079,0],[0,-drop+.057,0],.0192,body,12)
  b.cylinder([0,-drop+.064,0],[0,-drop+.061,0],.0197,M.ferrule,12,false)
  b.cylinder([0,-drop+.057,0],[0,-drop+.043,0],.0147,retainer,6)
  b.cylinder([0,-drop+.043,0],[0,-drop+.036,0],.0088,M.brass,8,false)
  b.lathe([0,-drop+.036,0],[0,-drop+.009,0],[[0,.0018],[.17,.0029],[.81,.0027],[1,.0015]],bulb,8,false)
  b.cylinder([0,-drop+.01,0],[0,-drop+.0004,0],.0053,M.brass,7,false)
  b.at([0,0,0],side*.269+z*.173,()=>{for(const k of signs){
   b.tube([[k*.012,-drop+.045,0],[k*.014,-drop+.032,0],[k*.014,-drop+.022,0],[k*.007,-drop+.011,0],[0,-drop+.007,0]],.0024,retainer,5)
  }})
  deflector(b,-drop)
  b.disc([0,-drop-.0002,0],nY,.0031,M.ferrule,6)
 },0,0)
}

export function takeoffs(b:Model,p:[number,number,number],L:number,r:number,hardware:number[]){
 if(b.room==='spine'&&Math.abs(Math.abs(p[0])-.518)<.002){
  for(const k of signs)for(const z of [1.82,5.49,9.11,12.58])pendent(b,z*k,r,p[1]-3.107,k)
  return
 }
 const plant=b.room==='plant'&&(Math.abs(p[2]-1.527)<.015||Math.abs(p[2]-11.98)<.015)
 const ops=b.room==='ops'&&Math.abs(p[2]+21.173)<.015
 if(!plant&&!ops)return
 const n=Math.ceil(L/3.7)
 for(let j=0;j<n;j++){
  const base=((j+.5)/n-.5)*L
  const dz=[0,.308,-.308,.482,-.482].find(d=>hardware.every(t=>Math.abs(base+d-t)>.13))
  if(dz===undefined)continue
  pendent(b,base+dz,r,p[1]-(plant?3.114:3.081),1)
 }
}
