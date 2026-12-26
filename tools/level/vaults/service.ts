/** A cold plate kit has been opened next to the first liquid cabinet.
 * The couplers have their dust caps on. Nothing loose crosses the aisle. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,X,Y,Z,cross,sub,unit,bezier,offset,mul} from '../frame.ts'
import {form} from './fabrication.ts'
import {cart} from './trolley.ts'
import {grip,nickel,pin,sides,coal,slate} from './common.ts'

const film=M.surface('#c3c5c5',.367,.628,'bagFilm')
const seal=M.surface('#96949d',.444,.542,'vinyl')
const boot=M.surface('#30363d',.613,.025,'rubberBoot')
const tool=M.surface('#983627',.473,.061,'grip')
const brass=M.surface('#dcb580',.35,.73,'swirls')
const black=M.surface('#24272b',.468,.11,'abs')
const leg=M.surface('#393a3d',.542,.131,'nylon')
const block=M.surface('#e1ae88',.321,.692,'drawnCopper')
const tinted=[M.surface('#326daf',.438,.053,'abs'),M.surface('#b53b2a',.442,.053,'abs')]

/** Multiple sheets, side seams and a parted lip. Wedges of compression
 * at the seal give way to the loose irregular folds in the fingertips. */
function shield(b:Model){
 const {s:mesh,style:plain}=b.patchData(film)
 const n=24,r=28
 mesh.reserve((n+1)*(r+1)*3+24*r,n*r*18+42*r)
 const point=(u:number,v:number,t:number):Vec=>{
  const weigh=Math.max(0,Math.sin(Math.PI*u))
  const curl=.006*Math.pow(v,5)*(.5-.5*Math.cos(u*5.6))
  const crimp=.0011*Math.sin(39*u-27*v)+.0005*Math.sin(64*v+21*u)+.0008*Math.sin(13*u+15*v)
  const fold=.006*Math.exp(-190*(u-.24-v*.14)**2)+.004*Math.exp(-100*(v+.37*u-.83)**2)
  const rise=weigh*(.006+crimp+fold+.027*Math.pow(v,6)*(.9+.17*Math.sin(18*u)))*Math.min(1,v*10)
  return b.frame.world([.303*(u-.5)+v*.009,.0005+curl+t*(rise+.00037),(v-.5)*.393-.022*v*t*weigh+.001*Math.sin(u*12)*v*v])
 }
 const shut=b.patchData(seal).style
 const inside=b.patchData(M.surface('#f3f1e7',.572,.187,'foil')).style
 for(const side of [0,1,-1]){
  const t=Math.abs(side)
  for(let j=side<0?Math.floor(r*.57):0;j<=r;j++)for(let i=0;i<=n;i++){
   const u=i/n,v=j/r
   const N=unit(cross(sub(point(u,v+.001,t),point(u,v-.001,t)),sub(point(u+.001,v,t),point(u-.001,v,t))))
   const e=mesh.vertices
   const inner=side<0
   mesh.put(point(u,v,t),inner?mul(N,-1):N,u*.303*film.repeat,v*.393*film.repeat,inner?inside:plain)
   if(i&&j>(inner?Math.floor(r*.57):0)){
    if(inner)mesh.quad(e-n-1,e,e-1,e-n-2)
    else mesh.quad(e-n-2,e-1,e,e-n-1)
   }
  }
 }
 for(let j=0;j<=r;j++){
  const along=j/r
  for(const s of [0,1]){
   const u=s*.974+.013
   if(j===r)continue
   const outward=mul(b.frame.axis(X),s?1:-1),side=mesh.vertices
   for(const t of [0,1])for(const a of [0,1]){
    const v=(j+a)/r
    mesh.put(point(s,v,t),outward,t*.004,v*seal.repeat,shut)
   }
   if(s)mesh.quad(side,side+2,side+3,side+1)
   else mesh.quad(side,side+1,side+3,side+2)
   const x=point(u,along,1),y=point(u,along+1/r,1)
   const p=mesh.vertices
   const normal=b.frame.axis(Y)
   for(const [q,a] of [[x,0],[y,1]] as const){
    mesh.put(offset(offset(q,normal,.0004),b.frame.axis(X),-.00062),normal,0,along+a/r,shut)
    mesh.put(offset(offset(q,normal,.0004),b.frame.axis(X),.00062),normal,.01,along+a/r,shut)
   }
   mesh.quad(p,p+2,p+3,p+1)
  }
 }
}
/** Copper block with a separate top, collars, retained fasteners and
 * braided hose set. Both coupler bodies lie in the recess in the pad. */
function manifold(b:Model){
 b.at(O,0,()=>{
  form(b,O,.406,.373,[[.009,0],[.011,.002],[.011,.014],[.009,.016]],M.rubber,true,5,
   M.portion(M.photograph('vaultPad','#6b8288',.69,.033),.19,0,.616,1))
 },-Math.PI/2)
 for(const s of sides){
  const x=s*.088
  b.box([x,.023,-.109],[.134,.014,.117],block,.003)
  b.box([x,.033,-.109],[.137,.008,.12],M.surface('#ad784e',.395,.693,'annealed'),.002)
  b.box([x,.047,-.109],[.124,.024,.114],toolSteel,.005)
  b.box([x,.059,-.11],[.095,.007,.081],nickel,.003)
  for(let i=0;i<4;i++)b.box([x,.063,-.133+i*.015],[.086,.003,.003],grip,.0007)
  for(const u of sides)for(const v of sides){
   const p:Vec=[x+u*.053,.058,-.109+v*.046]
   b.cylinder(p,[p[0],p[1]+.006,p[2]],.0055,pin,10)
   b.disc([p[0],p[1]+.0062,p[2]],Y,.003,M.rubber,6)
  }
  const branch=x+s*.021
  b.cylinder([branch,.045,-.055],[branch,.045,-.009],.0142,brass,12)
  b.cylinder([branch,.045,-.049],[branch,.045,-.035],.019,nickel,6)
  b.cylinder([branch,.045,-.024],[branch,.045,-.013],.015,boot,12)
  // A circular return keeps the hose above a 43 mm bend radius and
  // gives the ferrule an axial entry with enough space for both cuffs.
  const tube:Vec[]=bezier([branch,.045,-.016],[branch,.045,.048],[branch,.035,.066],[branch,.035,.131],5)
  for(let j=1;j<=16;j++){
   const phase=j*Math.PI/16
   tube.push([s*(.066+.043*Math.cos(phase)),.035,.131+.043*Math.sin(phase)])
  }
  tube.push([s*.023,.035,.121])
  b.cable(tube,.0104,leg,9)
  b.at([s*.023,.035,.131],Math.PI,()=>{
   b.cylinder(O,[0,0,.019],.012,boot,10)
   b.cylinder([0,0,.013],[0,0,.057],.0134,M.ferrule,12)
   b.cylinder([0,0,.021],[0,0,.032],.016,brass,6)
   b.cylinder([0,0,.04],[0,0,.062],.018,tinted[s<0?0:1],14)
   b.cylinder([0,0,.061],[0,0,.073],.015,nickel,14)
   b.disc([0,0,.0733],Z,.013,M.abs,12)
  })
 }
 b.cylinder([-.031,.046,-.111],[.031,.046,-.111],.009,M.copper,12)
 for(const s of sides)b.cylinder([s*.025,.046,-.111],[s*.016,.046,-.111],.014,M.ferrule,6)
}
const toolSteel=M.surface('#87908e',.421,.557,'casting')
function driverKit(b:Model){
 b.box([0,.02,0],[.36,.04,.188],black,.01)
 b.box([0,.036,0],[.344,.018,.17],M.surface('#77766a',.736,.051,'foam'),.003)
 b.at([-.014,.056,-.038],0,()=>{
  b.cylinder([-.124,0,0],[-.014,0,0],.019,tool,12)
  b.cylinder([-.137,0,0],[-.112,0,0],.021,grip,12)
  b.cylinder([-.038,0,0],[-.018,0,0],.021,grip,12)
  b.cylinder([-.015,0,0],[.013,0,0],.013,M.abs,10)
  b.cylinder([.012,0,0],[.141,0,0],.005,M.ferrule,10)
  b.cylinder([.139,0,0],[.15,0,0],.004,M.darkSteel,6,false,.002)
 })
 for(let j=0;j<11;j++){
  const x=.028*(j-5)
  b.box([x,.046,.041],[.021,.007,.067],M.obsidian,.003)
  if(j===6||j===7)continue
  b.cylinder([x,.051,.011],[x,.051,.07],.005,M.ferrule,6)
  b.cylinder([x,.051,.019],[x,.051,.049],.006,tool,10)
  b.cylinder([x,.051,.068],[x,.051,.076],.0045,coal,6,false,.0017+j*.00016)
 }
}
export function repairCart(b:Model){
 b.room='compute'
 b.part('compute/repair',()=>b.at([10.717,0,-7.702],-.428,()=>{
  cart(b)
  b.at([-.161,.8545,.011],-.047,()=>manifold(b))
  b.at([.232,.8545,-.009],-.131,()=>shield(b))
  b.at([-.163,.1905,.109],.034,()=>driverKit(b))
  b.box([0,.221,-.111],[.748,.061,.202],slate,.011)
  b.box([0,.254,-.113],[.691,.027,.169],grip,.008)
  for(const s of sides){
   b.box([s*.339,.285,-.108],[.021,.131,.182],pin,.003)
   b.box([s*.317,.305,-.107],[.071,.014,.185],nickel,.003)
  }
  for(let j=0;j<5;j++){
   const x=(j-2)*.119
   b.box([x,.337,-.106],[.116,.162,.152],black,.004)
   b.face([x,.337,-.02958],.106,.109,M.fan)
   b.box([x,.402,-.026],[.079,.014,.022],nickel,.002)
   b.box([x,.397,-.011],[.042,.012,.014],tinted[j%2],.001)
  }
 }))
}

