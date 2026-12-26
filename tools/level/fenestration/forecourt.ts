/** Views from the dry side of the facade. In this frame +Z points away
 * from the building. Individual lamp posts, turned collars, catch basins,
 * warning bands and road markings share the film's parking-lot survey. */
import type {Room} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,X,nY} from '../frame.ts'
import * as M from '../material.ts'
import {mould,section,prism} from './profiles.ts'
import {canopy} from './canopy.ts'
import {perimeter} from './boundary.ts'
import {van} from './van.ts'

const paving=M.surface('#d3d6da',.266,.043,'asphalt',.58)
const poured=M.surface('#b7bbc1',.538,.021,'concrete',.587)
const bevel=M.surface('#8a8c90',.395,.714,'aluminum')
const iron=M.surface('#65696c',.389,.625,'iron',1.817)
const curb=M.surface('#c2c3c6',.591,.019,'concrete',.441)
const yellow=M.surface('#d5a650',.357,.039,'pigment')
const white=M.surface('#dedbd1',.422,.029,'pigment')
const cover=M.surface('#5f6871',.496,.216,'machineSatin',1.747)
const collar=M.surface('#919799',.412,.745,'swirls',2.78)
const lens=M.surface('#9da1a3',.223,.181,'frost')
const tar=M.surface('#22242a',.537,.031,'asphalt')

function trench(b:Model,x:number,z:number,w=2.55){
 b.at([x,0,z],0,()=>{
  b.box([0,.003,0],[w+.048,.006,.442],tar)
  b.top([0,.0062,0],w,.401,M.obsidian)
  for(const sign of [-1,1]){
   b.box([0,.013,sign*.196],[w,.014,.033],bevel)
   b.box([0,.010,sign*.067],[w,.008,.023],iron)
  }
  // Break the grid into short sectors between its three tie-downs.
  for(const k of [-1,0,1]){
   const c=w*k/3,d=w/3
   b.box([c,.015,0],[.062,.017,.357],iron)
   b.cylinder([c,.0235,0],[c,.032,0],.019,bevel,6)
   const bars=Math.round((d-.062)/.051)
   for(let i=0;i<bars;i++){
    const u=.031+(i+.5)*(d-.062)/bars
    const x=c+(u<d/2?u:u-d)
    b.box([x,.018,0],[.019,.008,.357],M.iron)
   }
  }
 })
}

function lamppost(b:Model,x:number,z:number,h:number,yaw:number,warm=false){
 const color=warm?'#ffc388':'#cddff6'
 b.at([x,0,z],yaw,()=>{
  b.cylinder(O,[0,.628,0],.26,poured,16,true,.229)
  b.box([0,.668,0],[.318,.08,.319],iron,.0067)
  for(const u of [-.119,.119])for(const v of [-.119,.119]){
   b.cylinder([u,.708,v],[u,.718,v],.028,collar,10)
   b.cylinder([u,.718,v],[u,.747,v],.022,M.zinc,6)
   b.cylinder([u,.747,v],[u,.765,v],.013,bevel,8)
  }
  b.cylinder([0,.708,0],[0,h,0],.099,cover,14,true,.066)
  b.box([0,1.106,-.096],[.094,.222,.029],iron,.007)
  b.cylinder([0,h-.433,0],[0,h-.106,0],.083,iron,12)
  b.cylinder([0,h-.25,0],[.97,h+.035,0],.047,bevel,10)
  b.lathe([.932,h+.027,0],[1.169,h+.027,0],[[0,.048],[.21,.065],[.9,.061],[1,.048]],iron,10)
  b.at([1.472,h+.031,0],0,()=>{
   mould(b,0,0,[[-.082,.502,.227,.078],[-.075,.621,.313,.107],[-.041,.706,.397,.116],
    [-.003,.759,.434,.122],[.021,.751,.426,.125],[.039,.706,.389,.099]],cover,iron,3)
   mould(b,.049,0,[[.039,.574,.342,.043],[.052,.537,.326,.04]],lens,lens)
   prism(b,[.049,0,.0528],.46,.267,color,8.13)
  },Math.PI/2)
  b.light([1.521,h-.088,0],nY,color,warm?559:357,[.537,.326],19,'always',X)
 })
}
function lanes(b:Model){
 b.at([.66,0,9.37],.336,()=>{
  for(const s of [-1,1]){
   b.top([s*4.879,.001,18.5],.117,37,yellow)
   b.top([s*4.684,.001,18.5],.064,37,yellow)
  }
  for(let j=0;j<8;j++)b.top([0,.001,1.67+4.532*j],.111,1.683,white)
  b.top([-2.43,.001,30.013],4.359,.417,white)
  b.top([-2.43,.001,6.56],4.379,.294,yellow)
  for(let j=0;j<4;j++)trench(b,(j-1.5)*2.401,5.82,2.34)
 })
 for(let i=0;i<9;i++){
  const x=-8.14-i*2.97
  b.top([x,.001,9.82],.102,5.43,white)
  section(b,[x-1.47,0,7.893],1.722,[[0,-.0955],[.09,-.092],[.145,-.055],
   [.145,.055],[.09,.092],[0,.0955]],curb,poured)
 }
 for(let j=0;j<7;j++)b.at([12.3+1.11*j,0,7.86],-.53,()=>b.top([0,.001,0],.171,4.224,yellow))
 for(const x of [-8.87,7.9])trench(b,x,4.79)
 for(let j=0;j<8;j++)b.box([-15.431,.119,13.357+2.996*j],[.24,.238,2.96],curb,.017)
}
function driveway(b:Model){
 b.part('entry/apron',()=>{
  b.bake(.28,()=>{
   lanes(b)
   lamppost(b,-15.454,11.845,6.887,.28)
   lamppost(b,20.389,13.682,7.771,3.272,true)
  })
 })
}

/** Each room has its own frustum set. The paving spans the full
 * angular view from either jamb, including reflectance rays. */
function ground(b:Model,r:Room){
 const wide=r==='lobby'||r==='ops'
 const slope=wide?0:r==='plant'?-.018:-.037
 b.part('apron/'+r,()=>{
  // A compact lighting chart for the apron and a separate unlit edge
  // beyond the pool of the last luminaire.
  b.bake(.226,()=>b.top([0,0,9.5],44,19,paving))
  b.bake(.117,()=>{
   b.plane([0,slope*.5,38.5],[44,0,0],[0,-slope,-39],paving)
   for(const s of [-1,1])b.plane([s*46,slope*.5,29],[48,0,0],[0,-slope,-58],paving)
  })
 })
}

export function forecourt(b:Model,r:Room){
 b.at([0,-.18,0],Math.PI,()=>{
  ground(b,r)
  perimeter(b,r)
  if(r==='lobby'){
   canopy(b)
   driveway(b)
   van(b)
  }else b.part('approach/'+r,()=>b.bake(.36,()=>{
   const flight=r==='ops'?4.811:r==='staff'?3.242:2.613
   const x=r==='ops'?9.817:r==='staff'?-10.12:6.74
   lamppost(b,x,r==='ops'?13.604:10.303,6.45,r==='staff'?.81:3.04,r!=='staff')
   for(let i=-5;i<=5;i++){
    const u=2.34*i
    b.box([u,.066,flight/2],[2.331,.132,flight],poured,.007)
    b.box([u,.077,flight+.108],[2.330,.154,.216],curb,.012)
   }
   for(const s of [-1,1])trench(b,6.26*s,flight+.535,1.718)
   b.top([0,.001,flight+1.35],27.1,.086,yellow)
  }))
 })
}
