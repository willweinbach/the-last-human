/** Axial transformer cooler. A round opening through the mounting plate
 * leaves the exchanger fins visible between the blades. The hub, vanes and
 * screw circle move. The motor carrier, flared ring and grille do not. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,TAU,Z} from '../frame.ts'
import {bolt} from '../sitekit.ts'
import {anodized,epdm,patch,rolled,signs,stock,zincPlate} from './metal.ts'

const blade=M.surface('#4d5053',.421,.226,'machineSatin')
const tip=M.surface('#737272',.382,.663,'swirls')
const motor=M.surface('#c3c6c4',.51,.588,'casting')
const burnished=M.surface('#c1c6c5',.335,.725,'trayPolish')
const wire=M.surface('#707577',.397,.545,'iron')

function vanes(b:Model,R:number){
 const n=7
 for(let j=0;j<n;j++){
  const at=(span:number,chord:number,face:number):Vec=>{
   const t=2*chord-1,u=span
   const r=R*(.203+.759*u-.018*t*t*u**5)
   // Progressively reduce pitch and narrow the working chord towards the tip.
   const angle=TAU*j/n+.115*u+.293*u*u+t*(.31-.163*u+.05*Math.sin(Math.PI*u))
   const center=.024+t*(.033-.011*u)+(.012+.005*u)*(1-t*t)+.008*u**6
   const thickness=(.00215-.00082*u)*(1.21-.41*t*t)
   return [r*Math.cos(angle),r*Math.sin(angle),center+face*thickness]
  }
  for(const face of signs)patch(b,blade,10,6,(u,v)=>at(u,v,face),[R*.76*blade.repeat,R*.285*blade.repeat],face<0)
  for(const k of [0,1])patch(b,k?blade:tip,10,1,(u,v)=>at(u,k,v*2-1),[R*.76*tip.repeat,.031],k===1)
  patch(b,tip,6,1,(u,v)=>at(1,u,v*2-1),[R*.282*tip.repeat,.027])
 }
}

function shroud(b:Model,R:number){
 const plane=(z:number,back=false)=>patch(b,zincPlate,1,96,(u,v)=>{
  const a=TAU*v,c=Math.cos(a),s=Math.sin(a)
  const r=R*(1.039*(1-u)+u*1.086/Math.max(Math.abs(c),Math.abs(s)))
  return [c*r,s*r,z]
 },[.31,R*TAU*zincPlate.repeat],back)
 plane(-.053);plane(-.0625,true)
 for(const s of signs){
  b.box([s*1.083*R,0,-.0577],[.006,2.174*R,.012],anodized)
  b.box([0,s*1.083*R,-.0577],[2.154*R,.006,.012],anodized)
  b.box([s*1.032*R,0,-.066],[.085,.129,.015],zincPlate)
  for(const h of signs)bolt(b,[s*.977*R,h*.971*R,-.052],.013,M.ferrule)
 }
 b.lathe([0,0,-.063],[0,0,.083],[[0,R*1.054],[.172,R*1.025],[.824,R*1.012],[1,R*1.042]],M.patina,96,false)
 // Reverse the winding of the interior skin so the bellmouth is lit inside.
 b.lathe([0,0,.083],[0,0,-.063],[[0,R*1.033],[.175,R*.989],[.837,R*.998],[1,R*1.042]],anodized,96,false)
 b.cylinder([0,0,.073],[0,0,.084],R*1.04,epdm,96,false)
 patch(b,rolled,1,96,(u,v)=>[R*(1.018+u*.022)*Math.cos(v*TAU),R*(1.018+u*.022)*Math.sin(v*TAU),.084],[.025,R*TAU*rolled.repeat])
 for(const s of signs){
  const x=1.057*R*s
  b.box([x,0,-.003],[.028,.041,.109],M.darkSteel,.004)
  bolt(b,[x,0,.051],.011,M.ferrule)
 }
}

// Keep the weld lines continuous through the closing joint. The maximum
// departure of the wire axis from a circle is 0.22 mm, even on the rim.
function ring(b:Model,r:number){
 const {s,style}=stock(b,wire)
 const n=8*Math.ceil(Math.PI/Math.acos(1-.00022/r)/8),sides=6,w=.0024
 s.reserve((n+1)*(sides+1),n*sides*6)
 for(let j=0;j<=n;j++){
  const a=j*TAU/n,x=Math.cos(a),y=Math.sin(a)
  for(let k=0;k<=sides;k++){
   const v=k*TAU/sides,c=Math.cos(v),d=Math.sin(v),i=s.vertices
   const p=b.frame.world([x*(r+w*c),y*(r+w*c),.104+w*d])
   s.put(p,b.frame.axis([x*c,y*c,d]),a*r*wire.repeat,v*w*wire.repeat,style)
   if(j&&k)s.quad(i-sides-2,i-1,i,i-sides-1)
  }
 }
}

function cage(b:Model,R:number){
 for(let j=0;j<14;j++)ring(b,R*(.211+j*.0618))
 for(let j=0;j<8;j++)b.at(O,0,()=>{
  b.cylinder([R*.174,0,.108],[R*1.017,0,.108],.004,wire,6,false)
  b.cylinder([R*1.017,0,.078],[R*1.017,0,.108],.005,wire,6,false)
  b.cylinder([R*1.017,0,.107],[R*1.017,0,.114],.007,M.ferrule,6)
 },0,j*TAU/8)
 b.lathe([0,0,.078],[0,0,.111],[[0,.177*R],[.16,.183*R],[.894,.183*R],[1,.174*R]],motor,48)
 b.lathe([0,0,.111],[0,0,.112],[[0,.159*R],[.48,.159*R],[1,.156*R]],burnished,48,false)
 b.disc([0,0,.112],Z,R*.156,M.spun,48)
 for(let j=0;j<3;j++)bolt(b,[R*.123*Math.cos(j*TAU/3),R*.123*Math.sin(j*TAU/3),.112],.005,M.darkSteel)
}

// The right-hand edge of the mounting bar is clear of the fin bank.
// Route power under the rail and into the bottom gland with a drip loop.
function feed(b:Model){
 const x=.519
 b.box([x,0,-.0455],[.062,.092,.034],motor,.005)
 b.box([x,0,-.0275],[.061,.091,.002],epdm)
 b.box([x,0,-.0235],[.062,.092,.006],anodized,.002)
 for(const h of signs)for(const v of signs)bolt(b,[x+h*.022,v*.037,-.0205],.004,M.ferrule)
 for(const [xx,y,z] of [[x,-.046,-.0455],[.463,-.0695,-.091]]){
  b.cylinder([xx,y,z],[xx,y-.01,z],.0145,anodized,6)
  b.lathe([xx,y-.009,z],[xx,y-.025,z],[[0,.0116],[.66,.0116],[1,.008]],epdm,10)
 }
 b.cable([[.463,-.092,-.091],[.463,-.165,-.091],[x,-.165,-.0455],[x,-.069,-.0455]],.0053,epdm,8,.037)
}

export function exhaust(b:Model,p:Vec,R:number,id:string,angle=0,rate=13){
 b.at(p,angle,()=>{
  shroud(b,R)
  feed(b)
  b.cylinder([0,0,-.063],[0,0,.082],R*.119,motor,36)
  // Identical motor ratings do not imply phase-locked impellers.
  const phase=(.5+.5*Math.sin(b.frame.p[0]*2.145+b.frame.p[2]))*TAU/7
  b.act(O,{type:'fan',id,axis:'z',rate},()=>b.at(O,0,()=>{
   b.lathe([0,0,-.037],[0,0,.075],[[0,.202*R],[.123,.241*R],[.881,.241*R],[1,.219*R]],anodized,48)
   vanes(b,R)
   for(let i=0;i<7;i++){
    const a=TAU*i/7
    bolt(b,[.202*R*Math.cos(a),.202*R*Math.sin(a),.075],.0054,rolled)
   }
  },0,phase))
  cage(b,R)
 })
}
