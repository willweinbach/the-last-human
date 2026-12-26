/** Copper and power contact apertures measured on the original 4K plates. */
import type {Model} from '../geometry.ts'
import type {Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'

export type Board='rear'|'network'|'duplex'
export const steel=M.surface('#505357',.38,.42,'powder')
export const shield=M.surface('#8c8f91',.32,.735,'steel')
const slots=[170,442,710,982].map(u=>u/1152)
export const blockX=(index:number)=>-.125+index*.059
const width=.05775
const slot=(col:number)=>blockX(Math.floor(col/4))+(slots[col%4]-.5)*width
export const well=(col:number)=>.01715*(col-11.5)+.0014*(Math.floor(col/6)-1.5)
export const powerX=[-.17252,-.0994]
export const podY=-.00029

/** Bent shield around four empty cavities. Aperture edges share the same
 * 1152 × 648 survey grid as the 4K component. Recess the spring contacts
 * behind the shield, so the dark opening stays dark in glancing light. */
const shieldFace=M.photograph('copperBrick','#dcdedd',.379,.597)
const contact=M.photograph('copperBrick','#fff3dd',.424,.413)
const cavity=M.photograph('copperBrick','#bec1bd',.878,.017)
const wellEdge=M.surface('#26272b',.631,.079,'rubberBoot')
const pitchX=width/1152,pitchY=.03235/648
const rowHeight=324*pitchY
const rowPort=126*pitchY
export const rearChannel=-.01344
const webs=[[0,40],[298,316],[568,586],[836,854],[1112,1152]]
function row(b:Model){
 const depth=.00342,back=-depth
 const x=(u:number)=>pitchX*(u-576)
 const y=(v:number)=>pitchY*(324-v)
 const slice=(u:number,v:number,w:number,h:number,m:M.Paint)=>M.portion(m,u/1152,v/648,w/1152,h/648)
 const span=(v:number,d:number,m:M.Paint,z=0,end=z)=>{
  b.plane([0,y((v+d)*.5),(z+end)*.5],[width,0,0],[0,pitchY*(d-v),z-end],slice(0,v,1152,d-v,m))
 }
 // Zinc face and rolled lip. The machine-formed latch recess belongs on
 // the outside of both rows. Rotate the second bank as a complete unit.
 span(0,106,shieldFace)
 span(290,324,shieldFace)
 b.plane([0,y(106),back*.5],[width,0,0],[0,0,depth],wellEdge)
 b.plane([0,y(290),back*.5],[width,0,0],[0,0,back],wellEdge)
 span(106,205,cavity,back,-.0023)
 span(205,290,contact,-.0023,-.00032)
 for(const [a,c] of webs){
  const left=x(a),right=x(c),cy=y(198)
  b.face([(left+right)*.5,cy,0],right-left,184*pitchY,slice(a,106,c-a,184,shieldFace))
  if(a!==0)b.plane([left,cy,back*.5],[0,0,depth],[0,184*pitchY,0],wellEdge)
  if(c!==1152)b.plane([right,cy,back*.5],[0,0,back],[0,184*pitchY,0],wellEdge)
 }
}
export function jackGroup(b:Model,x:number,y:number,z:number,twin:boolean){
 const high=twin?rowHeight*2:rowHeight
 const center=twin?y:y+rowHeight*.5
 // The side walls meet the metal behind the opening. Keep the front open.
 b.box([x,center,(.024+z)*.5],[width,high,z-.024],shield,0,15)
 b.at([x,y,z],0,()=>row(b))
 if(twin)b.at([x,y,z],0,()=>row(b),0,Math.PI)
 const top=y+rowHeight
 b.plane([x,top-.00037,z+.00036],[width-.00052,0,0],[0,.00074,-.00072],shield)
 b.plane([x,top-.00074,z+.00036],[width-.00052,0,0],[0,0,.00072],steel)
 const low=twin?y-rowHeight:y
 b.plane([x,low+.00037,z+.00036],[width-.00052,0,0],[0,.00074,.00072],steel)
 b.plane([x,low+.00074,z+.00036],[width-.00052,0,0],[0,0,-.00072],steel)
}

export function socket(type:Board,t:number,col:number,lower=false):Vec{
 if(type==='duplex')return [well(col),t+podY,.0327]
 if(type==='network')return [slot(col),t+(lower?-rowPort:rowPort),.0282]
 if(col<2)return [powerX[col],t-.00028,.0291]
 return [.16215+(slots[col-2]-.5)*width,t+rearChannel+rowPort,.0289]
}

/** The exposed pin ends, dark molded recess and brushed return are
 * independent surfaces. Rotated into each appliance inlet after fitting. */
const socketRim=M.surface('#38383a',.409,.018,'abs')
const throat=M.photograph('inletBank','#616065',.71,.018)
const pins=M.photograph('inletBank','#ede8e2',.324,.558)
const brass=M.surface('#bd995a',.316,.702,'drawnCopper')
const contacts=[[.259,.359,.039,.205],[.733,.359,.039,.205],[.5,.619,.041,.241]]
// IEC housings key on two large shoulders. The mating plug clears these
// corners even when it sits flush in the socket. Dimensions are in metres.
type Corner=[number,number]
function key(w:number,h:number,top:number,bottom:number):Corner[]{
 const x=w*.5,y=h*.5
 return [[x,y-top],[x-top,y],[-x+top,y],[-x,y-top],
  [-x,-y+bottom],[-x+bottom,-y],[x-bottom,-y],[x,-y+bottom]]
}
const flange=key(.0297,.02044,.0012,.0012)
const keyed=key(.0269,.0165,.0043,.00126)
const nose=key(.0225,.0156,.00215,.00094)
function edge(b:Model,outline:Corner[],depth:number,material:M.Paint,inside=false){
 const d=inside?-depth:depth
 for(let i=0;i<8;i++){
  const [x,y]=outline[i],[u,v]=outline[(i+1)%8]
  b.plane([.5*(x+u),.5*(y+v),.5*depth],[u-x,v-y,0],[0,0,d],material)
 }
}
function rim(b:Model,depth:number){
 const {s,style}=b.patchData(socketRim)
 const first=s.vertices
 s.reserve(16,48)
 for(let i=0;i<8;i++){
  for(const [x,y] of [flange[i],keyed[i]]){
   s.put(b.frame.world([x,y,depth]),b.frame.n,.3+x*socketRim.repeat,.7-y*socketRim.repeat,style)
  }
 }
 for(let i=0;i<8;i++){
  const j=first+2*i,n=first+(2*i+2)%16
  s.quad(j,n,n+1,j+1)
 }
 edge(b,flange,depth,socketRim)
 edge(b,keyed,depth,wellEdge,true)
}
export function applianceNose(b:Model,p:Vec,material:M.Paint){
 b.at(p,0,()=>edge(b,nose,.00809,material),0,Math.PI*.5)
}
export function inlet(b:Model,x:number,y:number,loaded:boolean){
 b.at([x,y-.00028,.028],0,()=>{
  const w=.0269,h=.0165,depth=.00293
  rim(b,depth)
  b.face([0,0,.00013],w,h,loaded?wellEdge:throat)
  if(loaded)return
  for(const [u,v,a,c] of contacts){
   const cx=(u-.5)*w,cy=(.5-v)*h
   const z=v>.5?.00247:.00207
   b.box([cx,cy,z*.5],[.00143,c*h,z],brass,0,15)
   b.face([cx,cy,z],.00143,c*h,M.portion(pins,u-a*.5,v-c*.5,a,c))
  }
 },0,Math.PI*.5)
}
