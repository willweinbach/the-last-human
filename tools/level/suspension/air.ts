/** Flanged ventilation duct. The shallow cross-break is a folded sheet,
 * so reflections turn at the same position as the crease on the zinc. */
import {rooms,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {bolt} from '../sitekit.ts'
import {O,unit} from '../frame.ts'
import {anodized,epdm,fold,rolled,signs,stock,zincPlate} from './metal.ts'
import {fabricJoint,hatch,regulator} from './access.ts'
import {castBox} from './enclosure.ts'
import {bayPositions,ductSeat,ductSupport,hallBays,stockH} from './support.ts'

const skins=[
 M.photograph('ductFold','#f1f1ef',.444,.457),
 M.photograph('ductFold','#f3f4f1',.489,.449),
 M.photograph('ductFold','#ecefed',.464,.452)
]
const turn=M.surface('#6f7a82',.526,.536,'zinc')
const vanes=M.surface('#c1c3c6',.489,.51,'aluminum')

function crossBreak(b:Model,z:number,w:number,pitch:number,y:number,j:number){
 const {s,style}=stock(b,skins[j%skins.length])
 const a=w*.5,d=pitch*.5,rise=.0042+(j%3)*.00075,c=s.vertices
 s.reserve(12,12)
 const corners=[[a,-d],[a,d],[-a,d],[-a,-d]]
 for(let i=0;i<4;i++){
  const [u,v]=corners[i],[x,t]=corners[(i+1)%4]
  const hi=(u+x)*.5/a,lo=(v+t)*.5/d
  const N=b.frame.axis(unit([hi*rise/a,-1,lo*rise/d]))
  const du=j%2?-1:1,dv=j%4<2?1:-1
  s.put(b.frame.world([u,y,z+v]),N,.5+du*.5*v/d,.5+dv*.5*u/a,style)
  s.put(b.frame.world([x,y,z+t]),N,.5+du*.5*t/d,.5+dv*.5*x/a,style)
  s.put(b.frame.world([0,y-rise,z]),N,.5,.5,style)
  s.tri(c+i*3,c+i*3+1,c+i*3+2)
 }
}

function seam(b:Model,z:number,w:number,h:number){
 // Opposed return flanges. Corner plates are clamped across the joint,
 // accompanied by a slim continuous gasket and intermittent cleats.
 const W=w+.048,H=h+.048
 b.box([0,0,z],[W-.005,H-.005,.019],epdm,0,15)
 for(const q of signs){
  b.box([0,0,z+q*.0125],[W,H,.009],M.patina,0,q>0?31:47)
  for(const k of signs){
   const x=k*(w*.5+.011),y=q*(h*.5+.011)
   b.cylinder([x,y,z-.022],[x,y,z+.022],.0079,anodized,6)
  }
  b.box([q*(W*.5+.0015),0,z],[.005,h*.559,.044],rolled)
 }
 const n=w>.7?2:1
 for(let i=0;i<n;i++){
  const x=((i+.5)/n-.5)*w
  b.box([x,-H*.5-.0015,z],[w/n*.57,.005,.044],rolled)
 }
}

/** A separate frame and folded, sloped vanes in front of a dark screen.
 * A shadow gap separates the mounting flange from each adjustable bank. */
function grille(b:Model,w:number,angle:number){
 const h=.458,n=12
 b.box([0,0,.004],[w+.042,h+.042,.016],M.vent)
 b.face([0,0,.0127],w,h,M.meshWire)
 for(const s of signs){
  b.box([s*(w*.5+.01),0,.017],[.021,h+.042,.033],zincPlate,.002)
  b.box([0,s*(h*.5+.01),.017],[w,.021,.033],zincPlate,.002)
  for(const end of signs)bolt(b,[s*(w*.5+.01),end*(h*.5-.016),.0335],.0047,M.darkSteel)
 }
 for(let j=0;j<n;j++){
  const y=h*((j+.5)/n-.5)
  // A roll at the leading edge returns into a thin tapered trailing fin.
  b.at([0,y,.029],0,()=>b.at(O,Math.PI/2,()=>{
   fold(b,[[-.0168,-.0024],[-.015,-.0046],[-.011,-.0046],[-.009,-.0015],[.0148,-.0008]],-w*.5,w*.5,turn)
   fold(b,[[.0148,-.0008],[.0148,.0008],[-.012,.0023],[-.0157,.0013],[-.0168,-.0024]],-w*.5,w*.5,vanes)
  }),angle)
 }
 if(w>.49)b.box([0,0,.031],[.011,h,.037],rolled,.0012)
}

export function vent(b:Model,p:Vec,L:number,w=.68,h=.46,yaw=0) {
 const hall=b.room==='spine',main=hall&&Math.abs(p[0])<.4
 // Lower the central run below the bottom flange of the structural beams.
 const y=main?Math.min(p[1],4.21):p[1]
 const under=y-h/2
 const supports=hall&&!main?hallBays:bayPositions(L)
 const pad=hall&&!main?under-ductSeat-stockH:.014
 const n=Math.max(1,Math.round(L/1.22)),pitch=L/n
 // When there are exactly two panels per hanger, cutting the first and
 // last spools to different lengths keeps every cleat off the crossmembers.
 const allowance=n===supports.length*2?.082:0
 const edge=(i:number)=>L*(i/n-.5)+(i&&i<n?allowance:0)
 const [x1,z1,x2,z2]=rooms[b.room].bounds
 b.at([p[0],y,p[2]],yaw,()=>{
  b.box(O,[w,h,L],M.zinc,0,55)
  for(const s of signs){
   // Folded Pittsburgh seams and the sleeves at the wall penetrations.
   // Both sheets turn into the Pittsburgh lock. Continuous stock UVs
   // keep the grain straight along the 26 m edges at grazing angles.
   const lock:[number,number][]=[
    [-.007,-.004],[-.0055,-.0055],[.001,-.0055],[.003,-.0035],
    [.003,.0056],[0,.0056],[0,-.0025],[-.005,-.0025],[-.005,.0004],
    [-.007,.0004],[-.007,-.004]
   ]
   const profile=lock.map(([u,v])=>[s*(w*.5+u),-h*.5+v] as [number,number])
   fold(b,s>0?profile:profile.reverse(),-L*.5,L*.5,zincPlate)
   const [x,,z]=b.frame.world([0,0,s*L*.5])
   const gap=Math.min(x-x1,x2-x,z-z1,z2-z)
   if(gap<.4){
    const depth=Math.max(.048,gap-.018)
    castBox(b,[0,0,s*(L*.5+depth*.5-.054)],w+.101,h+.106,depth,.004,turn,2)
    castBox(b,[0,0,s*(L*.5-.059)],w+.042,h+.043,.019,.002,epdm,2)
   }
  }
  for(const z of supports)ductSupport(b,w,h,z,pad)
  const side=hall?p[0]>0?-1:1:p[2]>(z1+z2)*.5?1:-1
  const joint=[-.724,-1.066,-1.473].map(q=>q+L*.5).find(q=>supports.every(k=>Math.abs(k-q)>.15)&&Math.abs((L*.5+allowance-q)%pitch-pitch*.5)<pitch*.377)
  if(joint!==undefined)fabricJoint(b,joint,w,h)
  let outlet=-100,access=-100
  for(let j=0;j<n;j++){
   const start=edge(j),end=edge(j+1),z=.5*(start+end)
   crossBreak(b,z,w,end-start,-h*.5,j)
   if(j)seam(b,start,w,h)
   if(j===0||j===n-1||supports.some(v=>Math.abs(v-z)<.32))continue
   if(hall&&Math.abs(Math.abs(z)-6.6)<.62)continue
   if(z-outlet<3.57){
    if(z-access>8.6){
     b.at([side*w*.5,0,z],side*Math.PI*.5,()=>hatch(b,Math.min(.342,h*.689),.114))
     access=z
    }
    continue
   }
   // A sloped grille can alternate the throw into opposite aisles.
   const angle=outlet<0?-.41:.41
   b.at([0,-h*.5-.003,z],0,()=>grille(b,w*.684,angle),Math.PI/2)
   b.at([side*w*.5,-h*.232,z+.207],side*Math.PI*.5,()=>regulator(b,angle>0?1:-1))
   outlet=z
  }
 })
}
