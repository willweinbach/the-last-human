import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,unit} from '../frame.ts'
import {nickel,sides} from './common.ts'

const seal=M.surface('#313338',.673,.05,'rubberBoot')
const fold=M.surface('#cfd2ce',.46,.592,'zinc')
const cleat=M.surface('#e4e3e0',.328,.689,'aluminum')
const zinc=M.photograph('ductFold','#e8e9e6',.445,.47)

// Form a cross brake with four planes cut from a single piece of sheet.
// Each flat has its own normal. The centre crease is close to imperceptible
// in diffuse light and picks up the long reflected strips above the aisle.
function panel(b:Model,w:number,h:number,turn:number){
 const {s,style}=b.patchData(zinc),rise=.0046
 s.reserve(12,12)
 const corners=[[1,-1],[1,1],[-1,1],[-1,-1]]
 for(let i=0;i<4;i++){
  const a=corners[i],c=corners[(i+1)%4]
  const N=b.frame.axis(unit([(a[0]+c[0])*rise/w,(a[1]+c[1])*rise/h,1]))
  const first=s.vertices
  for(const [x,y] of [a,c,[0,0]]){
   const u=turn%2?y:-y,v=turn>1?x:-x
   s.put(b.frame.world([x*w*.5,y*h*.5,x||y?0:rise]),N,.5+u*h*9/(32*w),.5+.5*v,style)
  }
  s.tri(first,first+1,first+2)
 }
}

const w=.734,d=.81
function section(b:Model,lo:number,hi:number){
 const h=hi-lo
 for(let i=0;i<4;i++){
  b.at([0,lo+h*.5,0],i*Math.PI/2,()=>{
   const a=i%2?d:w,r=(i%2?w:d)*.5
   b.at([0,0,r],0,()=>panel(b,a,h,i))
   b.box([-a*.5,0,r],[.011,h,.009],fold,.0016)
   b.box([.5*a-.006,0,r+.002],[.013,h,.004],nickel)
  })
 }
}

function joint(b:Model,y:number){
 const a=w+.052,h=d+.052
 b.box([0,y,0],[a-.006,.012,h-.006],seal,0,51)
 for(const s of sides){
  b.box([0,y+s*.012,0],[a,.012,h],fold,.002)
  for(const k of sides){
   const x=(w*.5+.012)*k,z=(d*.5+.012)*s
   b.cylinder([x,y-.029,z],[x,y+.024,z],.0065,M.ferrule,8)
   b.cylinder([x,y-.026,z],[x,y-.018,z],.0102,nickel,6)
   b.box([s*(a*.5+.001),y,d*.265*k],[.005,.042,.255],cleat,.001)
   b.box([w*.265*k,y,s*(h*.5+.001)],[.221,.042,.005],cleat,.001)
  }
 }
}

export function riser(b:Model,x:number){
 b.at([x,0,-.032],0,()=>{
  b.box([0,2.54,0],[w+.08,.024,d+.081],seal,.004)
  for(const y of [2.568,3.346,4.318])joint(b,y)
  section(b,2.586,3.328)
  section(b,3.364,4.3)
  section(b,4.336,4.565)
  b.box([0,4.565,0],[w+.018,.04,d+.018],M.zinc,.004)
  b.box([0,4.586,0],[w+.112,.013,d+.112],nickel,.003)
  b.box([0,4.597,0],[w+.099,.009,d+.099],seal,.001)
  b.box([0,4.624,0],[w+.05,.053,d+.05],fold,0,51)
  for(const s of sides)for(const t of sides){
   b.at([s*(w*.5+.035),4.58,t*(d*.5+.035)],0,()=>{
    b.cylinder([0,-.009,0],O,.011,cleat,6)
   })
  }
 })
}
