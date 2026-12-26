import {form,elbows} from './fabrication.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import {O,Z,TAU,unit,sub,cross} from '../frame.ts'
import {nickel,coal,sides,grip} from './common.ts'
import {cart} from './trolley.ts'
import {stocked} from './picker.ts'
import {reelCan} from './compact.ts'

const gunmetal=M.surface('#28292d',.437,.372,'iron')
const edge=M.surface('#bfc6c9',.367,.642,'swirls')
const mold=M.surface('#474b40',.572,.042,'abs')
const guard=M.surface('#3b4035',.525,.073,'grip')
const shadow=M.surface('#525456',.799,.023,'foam')
const felt=M.surface('#fcfbec',.772,.038,'dustJacket')
const mesh=M.surface('#212423',.871,.035,'nylon')

/** The convoluted insert rises from a flat pad. The physical valleys and
 * rolls continue around the perimeter under the lid's return. */
function waffle(b:Model){
 const {s:part,style:mat}=b.patchData(felt)
 const nx=72,ny=44,dx=.454/nx,dy=.274/ny
 part.reserve((nx+1)*(ny+1),nx*ny*6)
 const relief=(x:number,y:number)=>.0044*(Math.cos(x*TAU/6)+Math.cos(y*TAU/6))+.0007*Math.cos(x*.77+y*.29)
 const pos=(x:number,y:number)=>b.frame.world([(x-nx/2)*dx,(y-ny/2)*dy+.162,-.022+relief(x,y)])
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const normal=unit(cross(sub(pos(i+.1,j),pos(i-.1,j)),sub(pos(i,j+.1),pos(i,j-.1))))
  const k=part.vertices
  part.put(pos(i,j),normal,i*dx*felt.repeat,j*dy*felt.repeat,mat)
  if(i&&j)part.quad(k-nx-2,k-nx-1,k,k-1)
 }
}
function shell(b:Model){
 // Taper and a double return around the mouth of the injection moulding.
 // The mating lid has a groove deep enough to receive the raised O-ring.
 b.at(O,0,()=>{
  form(b,O,.442,.254,[
   [.016,0],[.022,0],[.026,.0015],[.028,.004],[.029,.009],[.033,.097],
   [.033,.101],[.04,.103],[.041,.105],[.041,.113],[.04,.116],[.038,.117],
   [.028,.117],[.026,.114],[.023,.114],[.021,.117],[.015,.117],[.013,.115],
   [.01,.023],[.009,.019],[.007,.018]
  ],mold,true)
  form(b,O,.442,.254,[[.027,.113],[.028,.118],[.027,.12],[.025,.121],[.023,.12],[.022,.118],[.022,.113]],M.rubber)
  form(b,O,.442,.254,[[.033,.074],[.035,.076],[.035,.08],[.032,.082]],guard)
  form(b,O,.442,.254,[[.009,.018],[.01,.019],[.01,.0255]],shadow,true)
 },-Math.PI/2)
 for(const s of sides){
  b.box([s*.2145,.074,0],[.031,.1,.245],shadow,.0015)
  b.box([s*.0715,.074,0],[.031,.1,.245],shadow,.0015)
  b.box([0,.074,s*.1295],[.459,.1,.016],shadow,.0015)
 }
 for(let j=0;j<7;j++)b.box([0,.074,(j-3)*.031],[.425,.1,.006],shadow,.001)
 for(const s of sides){
  for(let j=0;j<3;j++){
   b.at([s*.243,.056,(j-1)*.073],s*Math.PI/2,()=>{
    form(b,O,.017,.084,[[.009,.002],[.009,.016],[.008,.019],[.005,.021]],guard,true,3)
   })
  }
  const x=s*.181
  form(b,[x,.072,.153],.042,.069,[[.012,0],[.012,.015],[.01,.02],[.007,.022]],guard,true)
  form(b,[x,.089,.172],.031,.051,[[.007,0],[.007,.012],[.005,.017]],M.abs,true,3)
  b.cylinder([x-.027,.076,.191],[x+.027,.076,.191],.005,M.ferrule,10)
  // Released latch hangs away from its catch. Shoe below the hinge
  // rotates out, exposing the bright pin and the indented finger pad.
  b.at([x,.076,.191],0,()=>{
   form(b,[0,-.024,0],.036,.038,[[.008,-.007],[.009,-.003],[.008,.005],[.005,.008]],gunmetal,true,4)
   b.box([0,-.036,.009],[.046,.018,.005],M.rubber,.002)
   for(let i=0;i<3;i++)b.box([0,-.031-i*.004,.012],[.037,.0015,.0016],grip)
  },-.318)
  b.box([x,.096,-.16],[.073,.054,.018],guard,.004)
  for(const k of sides)b.cylinder([x+k*.018,.119,-.161],[x+k*.039,.119,-.161],.012,guard,12)
  b.cylinder([x-.043,.119,-.161],[x+.043,.119,-.161],.009,nickel,10)
  form(b,[s*.094,.057,.153],.015,.026,[[.014,0],[.013,.026],[.01,.032]],guard,true)
  b.cylinder([s*.07,.057,.183],[s*.114,.057,.183],.008,gunmetal,12)
  b.box([s*.131,.106,.166],[.024,.024,.014],nickel,.004)
  b.disc([s*.131,.106,.1733],Z,.006,coal,10)
 }
 b.tube(elbows([[-.094,.057,.181],[-.094,.044,.213],[.094,.044,.213],[.094,.057,.181]],.019),.011,mold,14)
 b.lathe([-.073,.044,.213],[.073,.044,.213],[[0,.011],[.04,.014],[.11,.014],[.15,.013],[.85,.013],[.89,.014],[.96,.014],[1,.011]],grip,14,false)
 b.cylinder([0,.087,.159],[0,.087,.173],.019,M.abs,16)
 b.disc([0,.087,.1734],Z,.014,M.meshWire,14)
 b.at([0,.119,-.162],0,()=>{
  // Z=2 mm lip closes at 117 mm. Rigid carrier is recessed to
  // Z=-32 mm, leaving 131 mm clear under the foam at its high point.
  form(b,[0,.162,-.019],.442,.254,[
   [.011,-.039],[.02,-.039],[.027,-.036],[.031,-.03],[.034,.001],
   [.04,.004],[.041,.006],[.041,.019],[.039,.021],[.03,.021],[.029,.015],
   [.023,.015],[.022,.021],[.015,.021],[.013,.019],[.011,-.021],[.009,-.023]
  ],mold,true)
  form(b,[0,.162,0],.442,.254,[[.012,-.042],[.012,-.036],[.01,-.034]],mesh,true)
  form(b,[0,.162,0],.442,.254,[[.006,-.034],[.006,-.032]],felt,true)
  waffle(b)
  for(const s of sides){
   b.cylinder([s*.164,0,0],[s*.198,0,0],.012,mold,12)
   b.box([s*.181,.018,-.019],[.03,.032,.046],guard,.004)
   b.box([s*.181,.317,-.014],[.051,.018,.021],M.abs,.004)
   for(let i=0;i<3;i++){
    const x=s*(.052+i*.087)
    b.box([x,.162,-.06],[.019,.263,.012],guard,.004)
    for(const y of [.042,.281])b.box([x,y,-.063],[.023,.032,.014],guard,.004)
   }
   b.box([s*.239,.176,-.055],[.014,.242,.021],guard,.005)
  }
 },-.182)
}
function flight(b:Model){
 shell(b)
 for(let col=0;col<3;col++){
  const x=(col-1)*.143
  for(let j=0;j<8;j++){
   const z=(j-3.5)*.031
   b.box([x,.026,z],[.112,.002,.025],M.obsidian)
   if((col===2&&j>4)||(col===1&&j===5))continue
   const kind=(col+3*j+Math.floor(j/3))%12
   const lifted=j===5&&col===0
   if(lifted){
    b.box([x,.0365,z],[.101,.019,.021],shadow,.002)
    b.box([x,.084,z+.011],[.016,.111,.0015],M.loomTape)
   }
   b.at([x,.129+(lifted?.019:0),z],0,()=>stocked(b,O,kind,.102,true,600+col*8+j),-Math.PI/2)
  }
 }
}
export function cartArchive(b:Model){
 b.room='archive'
 b.part('archive/dispatch',()=>b.at([-6.51,0,-4.16],2.073,()=>{
  cart(b)
  b.at([-.112,.8545,-.009],.027,()=>flight(b))
  for(let i=0;i<3;i++)reelCan(b,[.291+i*.005,.8545+i*.046,.021],true)
  for(let i=0;i<3;i++){
   const count=[4,3,7][i]
   for(let k=0;k<count;k++)reelCan(b,[(i-1)*.283+Math.sin(k)*.004,.1905+k*.046,-.062+.036*i],k===count-1,i===0?M.satin:edge)
  }
 }))
}

