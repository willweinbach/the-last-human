/** Service pipe. Each pipe has its own clamp run, rubber liner, support
 * rods and mechanical joints. Chilled lines have a lapped jacket instead. */
import {rooms,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {takeoffs} from './takeoff.ts'
import {castBox} from './enclosure.ts'
import {TAU} from '../frame.ts'
import {anodized,epdm,rolled,signs,zincPlate,stock} from './metal.ts'
import {bayPositions,clearRegister,crossing,ductSeat,hallBays,stop} from './support.ts'

const whiteVinyl=M.surface('#9d9b86',.497,.05,'vinyl')
const ochreVinyl=M.surface('#c29444',.474,.035,'vinyl')
const insulation=M.tint(M.foil,'#989da1')
const blackIron=M.surface('#858589',.517,.521,'casting')
const redOxide=M.surface('#a14631',.527,.325,'enamel')

/** Rotate the steel strap and the two beveled rubber lips together.
 * Axial edges return into the pipe, closing the view through the ring
 * from either end. The sleeves share the pressed steel's outer edge. */
function band(b:Model,z:number,r:number,t:number,n:number){
 const shell=r+.0085,root=r-.002
 const radius=Math.hypot(shell-root,.0044)
 const {s,style}=stock(b,M.zinc),edge=stock(b,epdm).style
 const step=n+1
 s.reserve(6*step,18*n)
 for(const k of signs){
  const j=s.vertices
  for(let i=0;i<=n;i++){
   const a=TAU*i/n,x=Math.cos(a),y=Math.sin(a)
   const u=a*shell
   s.put(b.frame.world([shell*x,shell*y,z+k*t]),b.frame.axis([x*.996,y*.996,.088*k]),u*M.zinc.repeat,t*k*M.zinc.repeat,style)
   if(i&&k>0)s.quad(j+i-step-1,j+i-step,j+i,j+i-1)
  }
 }
 for(const k of signs){
  for(let i=0;i<=n;i++){
   const a=TAU*i/n,x=Math.cos(a),y=Math.sin(a),u=a*shell*epdm.repeat
   const normal=b.frame.axis([x*.0044/radius,y*.0044/radius,k*(shell-root)/radius])
   const j=s.vertices
   s.put(b.frame.world([shell*x,shell*y,z+k*t]),normal,u,0,edge)
   s.put(b.frame.world([root*x,root*y,z+k*(t+.0044)]),normal,u,radius*epdm.repeat,edge)
   if(i&&k>0)s.quad(j-2,j,j+1,j-1)
   else if(i)s.quad(j-1,j+1,j,j-2)
  }
 }
}

/** A two-piece split ring. The central rib covers the wider EPDM liner.
 * The end pads take the fixing screw on one side and hinge on the other. */
function clamp(b:Model,z:number,r:number,hi:number,angle:number,lower:boolean){
 const n=lower?28:r>.08?18:12
 const t=r>.08?.019:.014
 band(b,z,r,t,n)
 b.at([0,0,z],0,()=>{
  const x=r+.0175
  for(const side of signs){
   b.box([side*x,0,0],[.026,.009,t*1.84],zincPlate,0,side>0?61:62)
   if(side<0)b.cylinder([-x-.009,0,-t],[-x-.009,0,t],.007,anodized,6)
   else{
    b.cylinder([x+.001,-.011,0],[x+.001,.004,0],.0076,anodized,6,false)
    b.disc([x+.001,-.011,0],[0,-1,0],.0076,rolled,6)
   }
  }
 },0,angle)
 b.cylinder([0,r+.006,z],[0,r+.031,z],.0125,M.patina,6,false)
 b.disc([0,r+.031,z],[0,1,0],.0125,M.patina,6)
 b.cylinder([0,r+.03,z],[0,hi-.018,z],.0058,M.ferrule,6,false)
 b.cylinder([0,hi-.023,z],[0,hi,z],.011,M.zinc,6,false)
 b.disc([0,hi-.023,z],[0,-1,0],.011,M.zinc,6)
}

/** A small amount of daylight between the pads and a different finish
 * at the part line distinguish cast fittings from stamped hanger steel. */
function grooved(b:Model,z:number,r:number,paint:M.Paint,angle:number){
 const t=r>.078?.039:.029,flange=r+.014
 const n=r>.078?20:14
 b.cylinder([0,0,z-t-.004],[0,0,z+t+.004],r+.002,blackIron,n,false)
 b.lathe([0,0,z-t],[0,0,z+t],[[0,r+.001],[.18,flange],[.82,flange],[1,r+.001]],paint,n,false)
 b.at([0,0,z],0,()=>{
  for(const sign of signs){
   const x=sign*(flange+.012)
   b.box([x,0,0],[.036,.026,2*t-.009],paint,.0029)
   b.box([x,.001,0],[.0365,.0027,2*t-.0086],M.iron)
   b.cylinder([x,-.023,0],[x,-.012,0],.011,M.ferrule,6)
   b.cylinder([x,.011,0],[x,.021,0],.012,zincPlate,8,false)
   b.disc([x,.021,0],[0,1,0],.012,zincPlate,8)
  }
 },0,angle)
}

/** The jacket's narrow buckle is tightened around the circumferential lap.
 * Its longitudinal edge runs just below the horizontal on the visible side. */
function jacketing(b:Model,z:number,r:number,k:number){
 b.cylinder([0,0,z-.028],[0,0,z+.028],r+.0014,insulation,22,false)
 b.cylinder([0,0,z-.012],[0,0,z+.012],r+.003,rolled,22,false)
 b.at([0,0,z],0,()=>{
  castBox(b,[0,-r-.0054,0],.046,.007,.032,.001,M.ferrule,2)
  b.box([-.007,-r-.009,0],[.006,.002,.027],M.darkSteel)
 },0,k*.79)
}

export function pipe(b:Model,p:Vec,r:number,L:number,m:M.Paint,a=0,clad=true){
 const inHall=b.room==='spine',across=inHall&&a!==0
 const lower=inHall&&!across&&Math.abs(Math.abs(p[0])-1.521)<.03
 const central=inHall&&!across&&Math.abs(p[0])<1
 const externalFlanges=b.room==='plant'&&r>.13
 const jacket=!externalFlanges&&r>=.1&&m.metal<.7
 const wall=rooms[b.room].bounds
 const side=Math.sign(p[0])||1
 const n=lower?28:r>.085?24:18
 const tilt=central?.78:(p[2]>0?.17:-.28)
 const spacing=clad?2.58:2.82
 const values=lower?hallBays:across?crossing:bayPositions(L,spacing)
 const row=central?Math.round((Math.abs(p[0])-.37)/.148):0
 // On the Plant water mains the first flange projects 79 mm either side
 // of the joint. Stagger both hanger rows clear of it and the duct strut.
 const phase=externalFlanges?-.16:central?.164*(row-1.5):inHall&&r>.09?.204:0
 const tint=M.colorInt(m.color)
 const color=(tint>>16)>((tint>>8)&255)*1.4?redOxide:blackIron
 b.at(p,a,()=>{
  b.cylinder([0,0,-L*.5],[0,0,L*.5],r,m,n,false)
  if(jacket)b.box([-.8*side*r,-.6*r,0],[.003,.003,L],M.foil,0,15)
  const supports=values.map(z=>clearRegister(b,z+phase))
  const hardware=[...supports]
  for(const z of supports){
   const hi=lower?ductSeat-p[1]:stop(b,0,z)
   clamp(b,z,r,hi,tilt,lower)
  }
  if(!externalFlanges){
   const span=jacket?1.27:5.9
   const count=Math.ceil(L/span)
   for(let i=1;i<count;i++){
    let z=L*(i/count-.5)+phase
    if(supports.some(s=>Math.abs(s-z)<.096))z+=.189
    hardware.push(z)
    if(jacket)jacketing(b,z,r,side)
    else grooved(b,z,r,color,tilt)
   }
  }
  takeoffs(b,p,L,r,hardware)
  if(r>.057&&clad&&!externalFlanges){
   const tape=jacket?whiteVinyl:ochreVinyl
   for(const k of signs){
    const z=k*(.5*L-.451)
    b.cylinder([0,0,z-.029],[0,0,z+.029],r+.0012,tape,n,false)
   }
  }
  for(const s of signs){
   const [x,,z]=b.frame.world([0,0,s*L*.5])
   const gap=Math.min(x-wall[0],wall[2]-x,z-wall[1],wall[3]-z)
   if(gap>.4)continue
   const u=s*(L/2-Math.max(.03,.125-gap)),v=s*(L/2+Math.max(.005,gap-.05))
   b.cylinder([0,0,u],[0,0,v],r+(central?.011:.023),M.darkSteel,n,false)
   b.cylinder([0,0,u],[0,0,u-s*.012],r+(central?.014:.029),M.zinc,n)
   b.cylinder([0,0,u-s*.012],[0,0,u-s*.021],r+.009,epdm,n,false)
  }
 })
}
