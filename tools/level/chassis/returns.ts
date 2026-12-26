/** Replaceable floor returns. The room sees the dusty pleats between
 * folded blades. Each cassette can be removed independently. */
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {formed} from './formed.ts'
import {airRotor} from './extraction.ts'
import {cap,lip,grip,barrel,stainless,sides,zinc,elastomer} from './hardware.ts'
const mat=M.photograph('louverReturn','#b6b5ae',.781,.023)
const bronze=M.surface('#73767a',.435,.503,'iron')
const blade=M.surface('#657078',.447,.356,'titan')
const hem=M.surface('#82878b',.391,.596,'swirls')
const shroud=M.surface('#404345',.588,.273,'enamel')
const film=M.photograph('caseScratch','#b5b9c3',.477,.284)
const gasket=M.surface('#242629',.692,.015,'rubberBoot')

function folded(b:Model,x:number,y:number,z:number,width:number,h:number,n:number,angle:number){
 const spacing=h/n
 const d=Math.min(.033,spacing*1.04)
 // The thin folds take light at their vertices. A long blade sampled
 // only at the two concealed ends would stay black under a work light.
 const pieces=Math.max(3,Math.min(8,Math.ceil(width/.108)))
 const length=width/pieces
 for(let j=0;j<n;j++){
  const t=y-h*.5+(j+.5)*spacing
  b.at([x,t,z],0,()=>{
   // A brake-formed 1.2 mm leading return catches a slender reflection.
   for(let i=0;i<pieces;i++){
    const u=(i+.5-pieces*.5)*length
    const mask=28+(i===0?2:i===pieces-1?1:0)
    b.box([u,0,0],[length,.00155,d],j%7===2?bronze:blade,0,mask)
    b.plane([u,-.0013,d*.5+.00073],[length,0,0],[0,.0038,-.0016],hem)
   }
  },angle)
 }
 for(const s of sides){
  const x0=x+s*(width*.5+.0022)
  b.box([x0,y,z-.0007],[.00561,h+.009,.035],barrel,0,31)
  b.box([x0-s*.0023,y,z+.0169],[.0091,h+.009,.0045],blade,0,31)
 }
}
export function grille(b:Model,x:number,y:number,w:number,h:number,cross=false,index=0){
 const parity=(index+3)%4
 const rows=Math.round(h/.029)
 const count=w>.415?2:1
 const angle=.519+.021*parity
 for(let i=0;i<count;i++){
  const v=w/count,m=M.portion(mat,.06+parity*.081,.047,Math.min(.622,.918*v/(h*16/9)),.918)
  b.face([x+v*(i-(count-1)*.5),y,.0728],v,h,m)
 }
 folded(b,x,y,.0876,w-.019,h-.014,rows,angle)
 if(cross||w>.58)for(let j=0;j<3;j++){
  const v=x+(j-1)*w*.29
  formed(b,[v,y,.1081],.014,h+.009,.0125,.003,.00185,shroud,barrel,1)
  for(const s of sides)cap(b,v,y+s*(h*.5-.014),.1081,lip,true,.0038)
 }
 for(const d of sides){
  const z=.0877
  b.box([x,y+d*(h*.5-.003),z],[w,.007,.035],barrel,0,31)
  b.box([x,y+d*(h*.5-.003),z+.0184],[w,.009,.0033],blade,0,31)
 }
}
function boxFilter(b:Model,index:number){
 const selected=index===5?0:2
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.23
  const stained=i===selected
  formed(b,[x,.355,.089],.218,.469,.0179,.011,.0033,grip)
  const m=stained?M.portion(mat,.092+.093*i,.011,.287,.974):M.hepa
  b.face([x,.363,.08969],.196,.374,m)
  folded(b,x,.363,.1055,.187,.363,11,.527)
  for(const s of sides){
   b.box([x,.363+s*.188,.103],[.199,.017,.028],bronze,0,31)
   b.box([x+s*.052,.155,.112],[.014,.025,.039],barrel,0,31)
  }
  formed(b,[x,.155,.138],.122,.024,.016,.009,.0024,grip)
  for(const s of sides)for(const v of sides)cap(b,x+s*.087,.357+v*.215,.089,zinc,true,.0044)
 }
}
/** A return door left on its service stops. The filter stays on the fixed
 * frame while the grille pivots on two lower pins. The safety stays connect
 * to points on the actual rotated leaf. */
function serviceReturn(b:Model){
 const offset=.235,z0=.105,y0=.129,h=.438,width=.455,angle=.283
 const filter=M.surface('#b5ada0',.817,.035,'filter')
 const wire=M.surface('#80776c',.42,.734,'copperBraid',36)
 const rail=M.surface('#898789',.389,.638,'zinc')
 // Adjacent filter is undisturbed. A loaded insert remains behind its grille.
 grille(b,-offset,.348,width,h,true,0)
 b.at([offset,0,0],0,()=>{
  b.box([0,.348,.079],[width,h,.0139],barrel,0,31)
  const folds=19,step=.422/folds
  b.face([0,.348,.086],.432,.422,M.vent)
  for(let i=0;i<folds;i++){
   const c=(i+.5-folds*.5)*step
   for(const s of sides){
    const x=c+s*.25*step
    // The fixed filter is lit from inside the top rim. Maintain the
    // original weave continuously over the fold as illuminance falls away.
    const spans=9
    for(let j=0;j<spans;j++){
     const m=M.portion(filter,.048+(i*2+(s===1?1:0))*.023,.032+j*.906/spans,.023,.906/spans)
     const t=.548-(j+.5)*.4/spans
     b.plane([x,t,.095],[step*.5,0,-s*.015],[0,.4/spans,0],m)
    }
   }
  }
  for(const d of sides){
   b.box([d*.219,.348,.093],[.015,.438,.023],rail,.0017)
   b.box([0,.348+d*.211,.093],[.423,.014,.023],rail,.0017)
   b.box([d*.225,.348,.101],[.006,.424,.009],gasket,0,31)
   for(const v of sides)cap(b,d*.22,.348+v*.204,.1045,zinc,true,.0034)
  }
  // A short, shielded service lamp nests beneath the top channel.
  b.box([0,.587,.103],[.363,.019,.064],shroud,.0024)
  for(const s of sides)b.box([s*.167,.585,.122],[.012,.02,.058],rail,.0018)
  b.box([0,.582,.143],[.333,.014,.018],barrel,.002)
  b.box([0,.575,.142],[.306,.006,.013],M.bright('#ffeace',1.95,'work'),.0015)
  b.light([0,.571,.141],[0,-.912,-.41],'#ffeace',.48,[.306,.013],.65,'work',[1,0,0])
  b.at([0,y0,z0],0,()=>{
   folded(b,0,h*.5,.021,width-.014,h-.015,15,.488)
   for(const d of sides){
    b.box([0,h*.5+d*(h*.5-.005),.022],[width,.012,.037],bronze,.0018)
    b.box([d*.214,h*.5,.039],[.025,h-.012,.007],blade,0,31)
    b.box([d*.215,h*.5,.041],[.003,h-.014,.004],hem,0,31)
    cap(b,d*.211,h-.017,.0425,zinc,false,.0048)
    // A fixed upper eye, crimp sleeve and the cable running out to the door.
    const t=.343,p=d*.216
    const u=y0+t*Math.cos(angle),v=z0+t*Math.sin(angle)
    const y=.516,z=.105
    b.box([p,t,.006],[.013,.023,.013],rail,0,31)
    b.at([0,0,0],0,()=>{
     const yy=y-y0,zz=z-z0
     b.cylinder([p,yy,.102-z0],[p,yy,zz+.007],.006,stainless,10)
     b.tube([[p,yy,zz+.006],[p,yy-.003,zz+.017],[p,u-y0+.004,v-z0-.008],[p,u-y0,v-z0+.002]],.0018,wire,6)
     b.cylinder([p,yy-.001,zz+.006],[p,yy-.005,zz+.021],.0033,lip,8,false)
    },-angle)
   }
  },angle)
  for(const s of sides){
   const x=.149*s
   b.box([x,.124,.096],[.063,.025,.041],barrel,.003)
   b.cylinder([x-.033,y0,.117],[x+.033,y0,.117],.007,stainless,12)
   b.cylinder([x-.019,y0,.117],[x+.019,y0,.117],.0095,shroud,12,false)
   for(const v of sides)cap(b,x+v*.025,.119,.1165,zinc,true,.003)
  }
 })
}

export function intake(b:Model,index:number){
 formed(b,[0,.34,.061],1.027,.623,.048,.014,.0033,M.vent,shroud)
 formed(b,[0,.342,.0715],.968,.51,.011,.009,.0021,elastomer,barrel)
 if(index===0)serviceReturn(b)
 else if(index%3===1){
  b.face([0,.345,.072],.949,.463,M.meshWire)
  for(let j=0;j<3;j++)b.at([(j-1)*.317,.346,.104],0,()=>airRotor(b,index,j))
 }else if(index%3===2)boxFilter(b,index)
 else{
  grille(b,0,.349,.951,.467,true,index)
 }
 formed(b,[0,.066,.08],1.036,.092,.028,.009,.0038,M.portion(film,.021,.716,.957,.162),shroud)
 b.box([0,.051,.086],[.96,.023,.014],gasket,.004)
 for(const s of sides)for(const v of sides){
  cap(b,s*.4925,.356+v*.271,v<0?.08:.061,stainless,false,.0081)
 }
}
