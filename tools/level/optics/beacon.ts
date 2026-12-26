/** Trip beacon. The exposed globe is fixed to its base. The two polished
 * shutters beneath it revolve with the existing game actor. */
import type {Vec} from '../../../shared/site.ts'
import type {Circuit} from '../../../shared/level.ts'
import type {Model} from '../geometry.ts'
import {O,Y,nY,TAU,unit,mul,offset} from '../frame.ts'
import * as M from '../material.ts'
import {turned,mm,seal,dark,anodised,graphite,claret,
 burnished,button,silicone,nylon,poly} from './shop.ts'

const ruby=M.photograph('turningLens','#ffefd9',.233,.061)
const glass:M.Paint={...ruby,mode:'glass',rough:.132,metal:.024}
const skin:M.Paint={...M.surface('#96231b',.127,.024,'plexi',3.9),mode:'glass'}
const prism=M.surface('#ad2e24',.217,.033,'plexi')
const dish=M.surface('#d57b62',.259,.87,'chrome')

// The smooth exterior and the axial prisms on the inner wall bend
// reflections differently. Keep the lens thickness below the dome seam
// and leave the full carrier sweep clear inside it.
function flutes(b:Model,k:number){
 const {s,style}=b.patchData(glass)
 const n=72
 const path=[[50.4,44.81],[113.72,43.68],[118.22,43.34],[122.1,42.01]]
 s.reserve(path.length*(n+1),6*n*(path.length-1))
 for(const [j,[y,r]] of path.entries()){
  const row=s.vertices
  const low=path[Math.max(0,j-1)],high=path[Math.min(path.length-1,j+1)]
  const slope=(high[1]-low[1])/(high[0]-low[0])
  for(let i=0;i<=n;i++){
   const a=TAU*i/n,x=Math.sin(a),z=Math.cos(a)
   const d=i%2?.36:0
   // Eighteen measured intervals of the 4K rib field on each semicircle.
   // Match the valleys between columns 987 and 2931 on the negative.
   const u=(987.5+1944*Math.abs(1-2*i/n))/3840
   const v=.5+(86.25-y)*1944/(Math.PI*44*2160)
   const turn=i%2?.094:-.094
   const normal=unit([-x+z*turn,slope,-z-x*turn])
   s.put(b.frame.world([(r-d)*x*k,y*k,(r-d)*z*k]),b.frame.axis(normal),u,v,style)
   if(i&&j){
    const p=row+i,q=p-n-1
    s.quad(q-1,p-1,p,q)
   }
  }
 }
}
function scoop(b:Model,scale:number,mode:Circuit,color:string){
 const k=mm*scale,W=26,H=30
 const mirror={...ruby,metal:.77,emit:2.17,circuit:mode}
 const u=10,v=4
 // The rolled edge encloses a pressed sheet with a different back surface.
 // It remains solid when the motor turns the unlit side toward the viewer.
 for(const front of [true,false]){
  const {s,style}=b.patchData(front?mirror:dish)
  s.reserve((u+1)*(v+1),u*v*6)
  for(let j=0;j<=v;j++)for(let i=0;i<=u;i++){
   const x=i/u*2-1,y=j/v*2-1
   const P:Vec=[x*W*k,(85+H*y)*k,(10.4+17.72*x*x+4.18*y*y)*k]
   const N=unit([-35.44*x/W,-8.36*y/H,1])
   const n=s.vertices
   if(front)s.put(b.frame.world(P),b.frame.axis(N),.244+.512*i/u,.965-.93*j/v,style)
   else s.put(b.frame.world(offset(P,N,-.48*k)),b.frame.axis(mul(N,-1)),.41+.077*x,.52-.088*y,style)
   if(i&&j){
    if(front)s.quad(n-u-2,n-u-1,n,n-1)
    else s.quad(n-u-2,n-1,n,n-u-1)
   }
  }
 }
 for(const side of [-1,1]){
  const rim:Vec[]=Array.from({length:u+1},(_,i)=>{
   const x=2*i/u-1
   return [W*k*x,(85+side*H)*k,(14.58+17.72*x*x)*k]
  })
  b.tube(rim,.72*k,dish,6)
  const edge:Vec[]=Array.from({length:v+1},(_,i)=>{
   const x=2*i/v-1
   return [W*k*side,(85+H*x)*k,(28.12+4.18*x*x)*k]
  })
  b.tube(edge,.67*k,dish,6)
 }
 // The LED column seats in a moulded insulated socket and a metallic
 // collar. Its heatsink bears on the same rotating platform as the dish.
 const z=27*k
 b.cylinder([0,54.9*k,z],[0,59*k,z],6.54*k,graphite,12)
 b.cylinder([0,59*k,z],[0,63*k,z],5.68*k,burnished,12)
 b.cylinder([0,63*k,z],[0,108*k,z],4.08*k,{...poly,color,circuit:mode,emit:6.49},16)
 for(let i=0;i<4;i++){
  const y=(68+i*10.7)*k
  b.cylinder([0,y,z],[0,y+.71*k,z],4.27*k,
   {...M.bright('#ffa572',3.66,mode),rough:.22},12,false)
 }
 b.cylinder([0,108*k,z],[0,110*k,z],4.22*k,dish,12)
}
export function beacon(b:Model,p:Vec,id:string,mode:Circuit='hazard',color='#ff112b',scale=1){
 b.at(p,0,()=>{
  const k=mm*scale,n=48
  // On the cabinet the rubber washer compresses onto the top plate,
  // 4.5 mm above the hinge datum. The mounting bosses sit within the rim.
  turned(b,[[51.52,3.15],[54.23,3.16],[54.8,3.88],[54.8,5.8]],n,silicone,scale)
  turned(b,[[54.8,5.8],[55,6.8],[55,12.54],[53.87,13.9],[50.07,14.3],
   [48.76,15.7],[48.1,30.5],[49.56,31.45],[49.56,33]],n,graphite,scale)
  turned(b,[[49.56,33],[49.8,34.2],[48.85,35.43],[48.82,37.38]],n,burnished,scale)
  turned(b,[[48.82,37.38],[48.66,38.63],[47.33,39.63],[46.81,42.1]],n,seal,scale)
  b.disc([0,41.8*k,0],Y,46.86*k,dark,n)
  for(let j=0;j<3;j++)b.at(O,j*TAU/3,()=>{
   b.cylinder([0,21.61*k,47.58*k],[0,21.61*k,49.29*k],3.7*k,seal,10)
   b.cylinder([0,21.61*k,49.29*k],[0,21.61*k,50.01*k],2.89*k,button,10)
   b.disc([0,21.61*k,50.12*k],[0,0,1],1.55*k,M.obsidian,6)
  })
  // An injection line, the coloured skirt and the Fresnel ribs are fixed.
  // Leave an unbroken transparent belt over the turning reflector.
  turned(b,[[46.8,39.89],[47.62,40.2],[48.07,42.75],[48.07,44.46],
   [46.93,45.21],[46.82,49.23],[45.64,50.4]],n,prism,scale)
  flutes(b,k)
  turned(b,[[45.64,50.4],[44.53,113.72],[44.14,118.22],[42.82,122.1]],n,skin,scale)
  turned(b,[[42.82,122.1],[40.26,126.1],[34.52,130.16],[26.05,132.98],
   [12.05,134.72]],n,claret,scale)
  b.disc([0,134.72*k,0],Y,12.05*k,prism,n)
  b.disc([0,122.1*k,0],nY,42.82*k,claret,n)
  for(const [y,r] of [[52.7,45.6],[56.9,45.6],[112,44.68],[116,44.45]]){
   turned(b,[[r-.25,y],[r+.63,y+1.13],[r-.25,y+2.05]],n,claret,scale)
  }
  // A static drive shaft engages the moving reflector carrier.
  b.cylinder([0,41.25*k,0],[0,119.4*k,0],7.85*k,anodised,20)
  b.cylinder([0,119.4*k,0],[0,132.73*k,0],9.11*k,nylon,16)
  b.act(O,{type:'beacon',id,rate:4.62},()=>{
   turned(b,[[8.2,44.1],[35.07,45.6],[39.16,46.36],[39.16,51.45],[8.2,51.62]],28,dish,scale)
   turned(b,[[8,51.62],[35.3,52.4],[35.48,55],[8,55]],28,claret,scale)
   turned(b,[[8.26,115.6],[35.3,115.6],[35.3,118.32],[9.23,118.32]],28,prism,scale)
   for(const yaw of [0,Math.PI])b.at(O,yaw,()=>scoop(b,scale,mode,color))
  })
 })
}
