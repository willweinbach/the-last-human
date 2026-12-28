/** Nested downlight engine, reflector, snap trim and pendant adapter.
 * Radii are measured from the common optical axis, all distances in mm. */
import type {Circuit} from '../../../shared/level.ts'
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {X,nY,Y,TAU,cross,offset,unit} from '../frame.ts'
import {press,round} from '../formed.ts'
import {mm,pt,turned,seal,silicone,satinBronze,anodised,natural,dark,
 burnished,enamel,graphite,captive} from './shop.ts'

/** Pressed optical flutes become shallower where the reflector seats. */
function flutedBowl(b:Model,lens:number,throat:number){
 const finish=M.surface('#dedbd1',.271,.802,'aluminum',5.91)
 const profile=[[lens+3.2,5.35,0],[lens+7.25,.79,.71],
  [lens+12.3,-9.5,1.56],[throat-8.16,-19.2,1.63],
  [throat-3.06,-28.9,.64],[throat,-30.8,0]]
 const flutes=28,slices=flutes*6,stride=slices+1
 const {s,style}=b.patchData(finish)
 s.reserve(profile.length*stride,(profile.length-1)*slices*6)
 for(const [row,[radius,y,depth]] of profile.entries()){
  const [lo,loY,loDepth]=profile[Math.max(0,row-1)]
  const [hi,hiY,hiDepth]=profile[Math.min(profile.length-1,row+1)]
  const start=s.vertices
  for(let i=0;i<=slices;i++){
   const theta=i*TAU/slices,phase=theta*flutes
   const x=Math.sin(theta),z=Math.cos(theta),flute=.5-.5*Math.cos(phase)
   const r=radius+depth*flute,dr=.5*flutes*depth*Math.sin(phase)
   const axial=hi-lo+(hiDepth-loDepth)*flute
   const normal=unit(cross([z*r+x*dr,0,-x*r+z*dr],[x*axial,hiY-loY,z*axial]))
   s.put(b.frame.world(pt(x*r,y,z*r)),b.frame.axis(normal),
    .24+theta*throat*mm*finish.repeat,.43+y*mm*finish.repeat,style)
   if(row&&i)s.quad(start-stride+i-1,start-stride+i,start+i,start+i-1)
  }
 }
}

export function can(b:Model,p:Vec,r:number,col:string,power:number,circuit:Circuit='house',reach=6){
 const R=r/mm,n=64,office=b.room==='staff',lobby=b.room==='lobby',pendant=lobby&&R>120
 const bezel=pendant?satinBronze:office?natural:anodised
 b.at(p,0,()=>{
  const lens=R*.583,throat=R*.806
  // A 9:16 diffusion shot cut to a square before mapping the circular optic.
  const prism=M.portion(M.photograph('lampPrism',col,.37,.02),.046,.218,.908,.51075)
  b.disc(pt(0,8.6,0),nY,mm*(lobby?lens-3.9:lens),{...prism,emit:lobby?2.45:5.2,circuit},n)
  if(lobby){
   turned(b,[[lens-3.9,8.6],[lens-2.55,7.7],[lens-1.12,7.7],[lens,8.6]],n,M.bright(col,1.24,circuit))
  }
  turned(b,[[lens,8.6],[lens+1.5,6.27]],n,
   {...M.bright(col,lobby?.94:1.74,circuit),rough:.44})
  turned(b,[[lens+1.5,6.27],[lens+3.2,5.35]],n,seal)
  // The shallow annular lip contains the top of the reflector. The rolled
  // flare faces inward so reflections run all the way down the bright bowl.
  if(lobby)flutedBowl(b,lens,throat)
  else turned(b,[[lens+3.2,5.35],[lens+7.25,.79],
   [throat-8.16,-19.2],[throat-3.06,-28.9],[throat,-30.8]],n,
   M.surface('#e8e6df',.234,.852,'aluminum',5.91))
  turned(b,[[throat,-30.8],[throat+3.5,-31.42]],n,burnished)
  turned(b,[[throat+3.5,-31.42],[throat+6.25,-31.03]],n,seal)
  turned(b,[[throat+6.25,-31.03],[R-4.25,-31.42],[R,-28.3],[R,-24.6]],n,bezel)
  turned(b,[[R,-24.6],[R-.94,-23.73],[R,-22.4]],n,silicone)
  if(lobby){
   turned(b,[[R-2.1,-29.77],[R-1.22,-28.9],[R-1.81,-27.6],[R-.74,-26.74]],n,dark)
   for(let i=0;i<3;i++){
    const theta=(i+.23)*TAU/3,seat=R-8.3
    const position=pt(Math.sin(theta)*seat,-31.48,Math.cos(theta)*seat)
    b.disc(position,nY,.0053,dark,24)
    b.at(position,0,()=>captive(b,0,0,.14,theta),Math.PI/2)
   }
  }
  // Lobby cups seat in the dark cylinders mounted by the intake fit-out.
  // The office version has its own reduced-diameter T-grid neck.
  if(office){
   turned(b,[[R,-22.4],[R,42.2],[R-4,50.9],[R-10,53.4],[98,53.4]],n,enamel)
   turned(b,[[98,53.4],[98,74],[101,77.2]],n,graphite)
   b.disc(pt(0,77.2,0),Y,.101,graphite,n)
  }else{
   const shoulder=pendant?20:16
   turned(b,[[R,-22.4],[R-.7,shoulder-5.7]],n,dark)
   turned(b,[[R-.7,shoulder-5.7],[R-.7,shoulder-2],[R,shoulder]],n,bezel)
  }
 })
 if(power)b.light([p[0],p[1]-.04,p[2]],nY,col,power,[r*1.62,r*1.62],reach,circuit,X)
}

/** Surface light with an internal channel. The supplied position is the
 * front of the optical insert. Work in the actual normal of the plate so
 * the interior, return and illumination share an axis. */
export function bar(b:Model,p:Vec,size:[number,number],face:Vec,col:string,power=120,mode:Circuit='house',emit=6,reach=7){
 const [w,h]=size
 const N=unit(face),yaw=Math.atan2(N[0],N[2]),pitch=-Math.asin(N[1])
 const lip=Math.min(.004,w*.13,h*.13)
 b.at(p,yaw,()=>{
  // A stamped mounting plate closes the back of the shallow housing.
  // Both returns follow the corner radius of the snap-in optical panel.
  const body=round(0,0,w+3*lip,h+3*lip,1.4*lip,4)
  const rebate=round(0,0,w+.38*lip,h+.38*lip,.91*lip,4)
  const lens=round(0,0,w,h,.72*lip,4)
  b.box([0,0,-3.84*lip],[w+2.45*lip,h+2.45*lip,.84*lip],dark,lip*.345)
  press(b,body,[rebate],-lip*.22,3.55*lip,anodised,anodised,.31*lip,.107*lip)
  b.face([0,0,-lip*.84],w+lip,h+lip,seal)
  const film={...M.bright(col,emit,mode),rough:.41,metal:.014}
  // Centre the image around the origin. Half-precision UVs then retain
  // the short horizontal steps on the radiused ends of a long lens.
  const u=w*film.repeat,v=h*film.repeat*16/9
  const optic=M.portion(film,-u/2,-v/2,u,v)
  press(b,lens,[],0,lip*.84,optic,{...film,emit:emit*.429},lip*.21)
 },pitch)
 if(power)b.light(offset(p,N,.026),N,col,power,[w,h],reach,mode,[Math.cos(yaw),0,-Math.sin(yaw)])
}
