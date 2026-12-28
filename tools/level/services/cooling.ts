/** Two redundant centrifugal loops with flanged check valves and flexible couplings. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,Z,TAU,bezier} from '../frame.ts'
import * as M from '../material.ts'
import {fold} from '../suspension/metal.ts'
import {form,turned} from './formed.ts'
import {pipeReturn} from './distribution.ts'
import {pair,scarlet,brass,green,warm,gun,satin,navy,tread,boltBase,ring,stud} from './hardware.ts'
import {dial} from './standby.ts'

const jacket=M.surface('#7195a2',.419,.476,'serviceEnamel')
const wet=M.surface('#396779',.366,.476,'enamel')
const motorBody=M.surface('#466471',.532,.473,'iron')
const hot=M.surface('#a55034',.493,.237,'enamel')
const iron=M.surface('#5e605a',.486,.633,'casting')
const lead=M.surface('#393b3e',.63,.083,'conduit')

/** Flange centered at p, normal along local +Y by default. */
function flange(b:Model,p:Vec,r:number,m:M.Paint,horizontal=false){
 b.at(p,0,()=>{
  const shell=r*1.75
  b.cylinder([0,-.0027,0],[0,.0027,0],r*1.64,M.rubber,72,false)
  for(const s of pair){
   b.cylinder([0,.0025*s,0],[0,.033*s,0],shell,m,72)
   b.cylinder([0,.033*s,0],[0,.074*s,0],r*1.26,m,72,false,r)
   b.cylinder([0,.071*s,0],[0,.079*s,0],r*1.052,iron,72,false)
  }
  // The through-bolt has a head on the underside and enough exposed
  // thread above its nut. Omit the invisible shank inside the gasket.
  for(let j=0;j<8;j++){
   const a=(j+.5)*TAU/8,x=r*1.492*Math.cos(a),z=r*1.492*Math.sin(a)
   b.cylinder([x,-.033,z],[x,-.047,z],.018,satin,6)
   b.cylinder([x,.033,z],[x,.036,z],.021,iron,12,false)
   b.cylinder([x,.0355,z],[x,.052,z],.019,gun,6)
   b.cylinder([x,.052,z],[x,.057,z],.011,satin,10)
  }
 },0,horizontal?Math.PI/2:0)
}

function wheel(b:Model,p:Vec,r:number,mat:M.Paint){
 b.at(p,0,()=>{
  b.cylinder([0,0,-.179],[0,0,.027],.021,M.polished,32)
  b.cylinder([0,0,-.101],[0,0,-.064],.034,brass,6)
  b.cylinder([0,0,-.071],[0,0,-.056],.028,gun,40)
  turned(b,[0,0,-.04],[0,0,.023],[[0,.031],[.13,.041],[.4,.045],[.85,.043],[.97,.039],[1,.035]],mat,72)
  ring(b,O,r,.014,mat,96,16)
  for(let j=0;j<5;j++)b.at(O,0,()=>{
   turned(b,[.034,0,-.017],[r-.007,0,.001],
    [[0,.017],[.13,.014],[.39,.0099],[.7,.0095],[.89,.0116],[1,.015]],mat,12,false)
  },0,j*TAU/5)
  stud(b,[0,0,.023],.019)
  b.cylinder([0,r,-.018],[0,r,.023],.016,iron,16)
  b.cylinder([0,r,.014],[0,r,.099],.008,M.polished,16)
  turned(b,[0,r,.022],[0,r,.096],[[0,.014],[.09,.018],[.38,.015],[.8,.018],[.94,.019],[1,.017]],lead,40)
  b.cylinder([0,r,.096],[0,r,.1],.011,satin,16)
 },0,.34)
}
function stem(b:Model,p:Vec,m:M.Paint,flag:boolean){
 b.at(p,0,()=>{
  turned(b,[0,-.209,0],[0,.209,0],
   [[0,.109],[.153,.114],[.237,.126],[.331,.159],[.406,.176],[.49,.181],[.59,.177],[.681,.165],[.761,.137],[.84,.117],[1,.109]],m,72,false)
  for(const s of pair)flange(b,[0,s*.221,0],.113,m)
  turned(b,[0,0,.12],[0,0,.218],[[0,.122],[.242,.106],[.59,.087],[.91,.087],[1,.096]],m,72,false)
  b.cylinder([0,0,.206],[0,0,.219],.112,iron,72)
  b.cylinder([0,0,.219],[0,0,.225],.107,M.rubber,72,false)
  b.cylinder([0,0,.225],[0,0,.248],.112,m,72)
  for(let k=0;k<6;k++){
   const a=k*TAU/6
   stud(b,[.091*Math.cos(a),.091*Math.sin(a),.248],.011,iron)
  }
  b.cylinder([0,0,.247],[0,0,.265],.069,gun,28)
  b.cylinder([0,0,.264],[0,0,.31],.057,brass,6)
  wheel(b,[0,0,.399],.169,flag?scarlet:green)
 })
}
function motor(b:Model){
 // Aligned drive, bearing shoulders and radial ribs, moulded apart from the air hood.
 turned(b,[.165,0,0],[1.13,0,0],[[0,.157],[.009,.18],[.03,.242],[.11,.292],[.9,.292],[1,.274]],motorBody,56)
 for(const x of [.258,.315,1.065])turned(b,[x-.017,0,0],[x+.017,0,0],
  [[0,.28],[.121,.305],[.19,.311],[.79,.311],[.92,.305],[1,.283]],wet,52,false)
 for(let j=0;j<36;j++){
  const a=(j+.5)*TAU/36
  if(Math.cos(a)>.858)continue
  b.at(O,0,()=>{
   b.box([.681,.305,0],[.794,.034,.012],wet,.003)
  },a)
 }
 for(const s of pair)for(const side of pair){
  const x=.679+.289*s
  b.box([x,-.277,.19*side],[.184,.195,.078],motorBody,.011)
  b.box([x,-.365,.212*side],[.226,.047,.172],wet,.007)
  boltBase(b,x,-.341,.265*side,.022)
 }
 hood(b)
 coupling(b)
 // Gasketed terminal cover, three flexible tails descending into compression
 // glands on their own service plate. The tread plate is at local y = -.5376.
 form(b,[.634,.347,0],[.421,.201,.332],wet,.033,.012)
 form(b,[.634,.446,0],[.428,.008,.341],M.rubber,.033,.002)
 form(b,[.634,.464,0],[.442,.029,.356],jacket,.036,.007)
 for(const s of pair)for(const t of pair)boltBase(b,.634+s*.186,.478,t*.144,.009)
 form(b,[.674,-.53,-.487],[.434,.016,.128],iron,.012,.002)
 for(const s of pair)for(const t of pair)boltBase(b,.674+s*.202,-.522,-.487+t*.046,.006)
 for(let i=0;i<3;i++){
  const x=.495+i*.125,a=x+.054
  b.cylinder([x,.366,-.161],[x,.366,-.192],.044,gun,6)
  b.cylinder([x,.366,-.192],[x,.366,-.206],.036,satin,24)
  b.cylinder([x,.366,-.205],[x,.366,-.233],.043,satin,6)
  b.cylinder([x,.366,-.232],[x,.366,-.244],.033,M.rubber,20)
  const drop=bezier([x,.366,-.24],[x,.366,-.373],[x,.241,-.472],[x,.111,-.474],11)
  drop.push(...bezier([x,.111,-.474],[x,-.031,-.476],[a,-.189,-.487],[a,-.462,-.487],12).slice(1))
  b.cable(drop,.026,lead,12)
  b.cylinder([a,-.525,-.487],[a,-.504,-.487],.044,gun,6)
  b.cylinder([a,-.505,-.487],[a,-.484,-.487],.036,satin,24)
  b.cylinder([a,-.487,-.487],[a,-.461,-.487],.042,satin,6)
  b.cylinder([a,-.464,-.487],[a,-.451,-.487],.032,M.rubber,20)
 }
}

function hood(b:Model){
 b.at([1.049,0,0],Math.PI/2,()=>{
  turned(b,O,[0,0,.245],[[0,.333],[.013,.34],[.057,.341],[.081,.338],[.764,.337],[.851,.333],[.922,.321],[.967,.307],[1,.283]],wet,60,false)
  b.cylinder([0,0,.219],[0,0,.243],.294,M.obsidian,56)
  b.disc([0,0,.2433],Z,.275,M.fan,56)
  // Rolled concentric guard on eight narrow radial struts.
  for(let i=0;i<9;i++){
   const r=.069+i*.0264
   ring(b,[0,0,.252],r,.0058,jacket,Math.max(28,Math.ceil(r*215)),6)
  }
  for(let i=0;i<8;i++)b.at(O,0,()=>{
   b.box([.162,0,.251],[.236,.015,.016],wet,.002)
   if(i%2===0)stud(b,[.289,0,.24],.01)
  },0,i*TAU/8)
  turned(b,[0,0,.241],[0,0,.266],[[0,.065],[.8,.064],[.98,.061],[1,.059]],wet,40)
  b.disc([0,0,.2664],Z,.041,M.spun,36)
 })
}

function coupling(b:Model){
 b.cylinder([-.328,0,0],[.252,0,0],.077,M.ferrule,24)
 b.cylinder([-.234,0,0],[.139,0,0],.125,M.rubber,28)
 // Two interlocking folded halves. Open underside and paired feet secured
 // to a bridge spanning both raised steel rails, with a side fixing on each leaf.
 b.box([-.055,-.417,0],[.235,.033,.69],navy,.004)
 for(const s of pair){
  b.box([-.055,-.427,.301*s],[.231,.024,.091],iron,.003)
  boltBase(b,-.055,-.401,.301*s,.014)
  b.box([-.055,-.39,.191*s],[.093,.021,.121],satin,.004)
  b.box([-.055,-.235,.156*s],[.093,.306,.02],iron,.005)
  boltBase(b,-.055,-.38,.231*s,.011)
 }
 b.at(O,Math.PI/2,()=>{
  const a:[number,number][]=[[.191,-.123],[.171,-.123],[.168,-.12],[.168,.079],[.165,.086],[.085,.166],[.079,.169],[-.079,.169],[-.085,.166],[-.165,.086],[-.168,.079],[-.168,-.12],[-.171,-.123],[-.191,-.123]]
  for(const j of [0,1]){
   const k=j?.005:0
   const outer=a.map(([x,y]):[number,number]=>[x+Math.sign(x)*k,y+k])
   const inner=outer.map(([x,y]):[number,number]=>[x-Math.sign(x)*.0026,y-.0026]).reverse()
   const start=j?-.056:-.206,end=j?.136:-.041
   fold(b,outer,start,end,M.ochre)
   fold(b,inner,start,end,M.caution)
   for(let i=0;i<outer.length-1;i++){
    const [x,y]=outer[i],[x2,y2]=outer[i+1]
    const depth:Vec=[.0026*Math.sign(x),.0026,0]
    for(const t of pair)b.plane([(x+x2-depth[0])*.5,(y+y2-depth[1])*.5,t<0?start:end],[(x-x2)*t,(y-y2)*t,0],depth,M.ochre)
   }
  }
 })
 for(const s of pair)b.at([-.055,0,0],s>0?0:Math.PI,()=>{
  for(const x of [-.017,.019])stud(b,[x,-.097,.173],.011,satin)
  b.tube([[-.111,-.121,.18],[.11,-.121,.18]],.0028,M.ochre,8)
 })
}
/** End suction casing. The casting runs out into a separate back plate with
 * an exposed gasket line and a narrow machined shoulder at the bearing frame. */
function volute(b:Model,y:number){
 b.at([0,y,0],0,()=>{
  turned(b,[-.827,0,0],[-.421,0,0],[
   [0,.137],[.067,.14],[.153,.16],[.222,.195],[.26,.243],[.317,.292],
   [.398,.334],[.492,.361],[.59,.38],[.713,.392],[.843,.393],[1,.38]
  ],wet,112)
  turned(b,[-.423,0,0],[-.214,0,0],[
   [0,.378],[.11,.361],[.201,.349],[.321,.317],[.432,.26],[.574,.221],
   [.691,.179],[.856,.158],[.955,.142],[1,.14]
  ],motorBody,112)
  b.cylinder([-.438,0,0],[-.424,0,0],.395,M.rubber,112,false)
  b.cylinder([-.457,0,0],[-.438,0,0],.411,jacket,112)
  b.cylinder([-.424,0,0],[-.394,0,0],.41,wet,112)
  for(let j=0;j<14;j++){
   const a=TAU*(j+.5)/14,Y=.383*Math.cos(a),z=.383*Math.sin(a)
   if(Y<-.305&&Math.abs(z)<.35)continue
   b.cylinder([-.473,Y,z],[-.39,Y,z],.013,iron,12)
   b.at([-.457,Y,z],-Math.PI/2,()=>stud(b,O,.015))
   b.at([-.394,Y,z],Math.PI/2,()=>stud(b,O,.015))
  }
  for(let i=0;i<8;i++)b.at(O,0,()=>{
   b.tube([[-.776,.143,0],[-.727,.215,0],[-.683,.282,0],[-.641,.329,0]],.018,wet,10,.021)
  },TAU*i/8)
  turned(b,[-.526,.342,0],[-.526,.527,0],[[0,.144],[.31,.134],[.71,.115],[1,.113]],wet,40,false)
  b.cylinder([-.526,.499,0],[-.526,.517,0],.124,iron,36,false)
  b.cylinder([-.581,0,.365],[-.581,0,.409],.022,brass,16)
  b.cylinder([-.581,0,.406],[-.581,0,.425],.025,gun,6)
  for(const s of pair){
   b.box([-.547,-.293,s*.249],[.154,.089,.115],wet,.011)
   b.box([-.547,-.315,s*.258],[.218,.023,.19],jacket,.005)
   for(const t of pair)boltBase(b,-.547+t*.084,-.303,s*.326,.014)
  }
 })
}
function skid(b:Model,p:Vec,index:number){
 // Local +Z points into the walkway. Both trunk pipes cross overhead at 3.34.
 b.part('Plant / circulating '+index,()=>b.at(p,Math.PI,()=>{
  b.block([0,.122,0],[3.152,.244,1.176],M.concrete,.014)
  b.solid([0,.828,0],[3.093,1.636,1.233])
  b.box([0,.259,0],[3.116,.046,1.139],tread,.006)
  for(let col=0;col<5;col++)for(let row=0;row<3;row++){
   const plate=M.photograph('oilScuff','#e0e7e3',.385,.59)
   b.plane([(col-2)*.62,.2824,(row-1)*.375],[0,0,-.373],[-.618,0,0],(col+row)%2?M.portion(plate,1,1,-1,-1):plate)
  }
  for(const s of pair){
   b.box([0,.316,.312*s],[2.943,.095,.163],navy,.005)
   b.box([0,.369,.312*s],[2.951,.036,.208],satin,.002)
   for(const sign of pair)boltBase(b,1.361*sign,.387,.312*s,.019)
  }
  b.box([-.521,.429,0],[.45,.16,.713],motorBody,.009)
  b.box([.68,.39,0],[1.181,.087,.794],wet,.009)
  const y=.82
  b.at([0,y,0],0,()=>motor(b))
  volute(b,y)
  b.tube([[-.758,y,0],[-1.303,y,0],[-1.303,2.861,0],[-1.303,3.12,-.4],[-1.303,3.347,-.48]],.112,hot,22,.233)
  b.tube([[-.526,1.008,0],[-.526,2.86,0],[-.526,3.16,.298],[-.526,3.347,.386]],.112,jacket,22,.209)
  flange(b,[-.961,y,0],.13,hot,true)
  for(const s of pair){
   const x=s<0?-1.303:-.526,m=s<0?hot:jacket
   stem(b,[x,s<0?1.426:1.716,0],m,s<0)
   b.cylinder([x,2.242,0],[x,2.486,0],.12,navy,18,false)
   b.cylinder([x,2.483,0],[x,2.522,0],.122,satin,18,false)
   b.cylinder([x,2.116,0],[x+.26,2.116,0],.027,brass,10)
   b.cylinder([x+.223,2.116,0],[x+.223,2.116,.141],.042,brass,6)
   dial(b,[x+.223,2.116,.147],.055,'bar',(s===1?-.175:.561)+index*.091)
  }
 }))
}

/** Independent glass, liquid meniscus, gland nuts and paired guard rods.
 * A light enamel backing keeps the liquid line visible against the vessel. */
function sightGlass(b:Model,n:number){
 const level=[1.851,1.592,1.665][n-1]
 const fluid=M.surface('#6396a9',.247,.07,'glass')
 const grit=M.surface('#48695f',.39,.417,'serviceEnamel')
 b.at([.352,0,.662],0,()=>{
  const lower=.533,upper=2.316
  for(const s of pair){
   const y=s===1?lower:upper
   b.cylinder([0,y,-.261],[0,y,-.007],.033,brass,20)
   b.cylinder([0,y,-.095],[0,y,-.065],.045,satin,6)
   b.cylinder([0,y-.049,0],[0,y+.049,0],.046,iron,24)
   b.cylinder([0,y+.044*s,0],[0,y+.061*s,0],.039,grit,24)
   b.cylinder([0,y+.061*s,0],[0,y+.086*s,0],.037,brass,6)
   b.cylinder([0,y+.086*s,0],[0,y+.097*s,0],.029,gun,24)
   form(b,[.022,y+.056*s,-.005],[.158,.011,.109],satin,.018,.002)
   for(const side of pair)boltBase(b,.041*side,y+.061*s,.028,.006)
   b.cylinder([0,y,.03],[0,y,.064],.024,brass,6)
   b.cylinder([0,y,.064],[0,y,.079],.014,iron,8)
  }
  for(const side of pair)b.cylinder([.041*side,.588,.028],[.041*side,2.265,.028],.0053,satin,12)
  b.box([.016,1.4245,-.042],[.154,1.683,.009],warm,.002)
  b.box([.075,1.4245,-.033],[.061,1.683,.01],warm,.002)
  for(let j=0;j<41;j++){
   const w=j%5===0?.046:.021
   b.face([.046+w*.5,1.4245+(j-20)*.039,-.0279],w,.003,gun)
  }
  b.cylinder([0,.621,0],[0,2.231,0],.025,M.clear,24,false)
  b.cylinder([0,.625,0],[0,level,0],.021,fluid,24)
  turned(b,[0,level-.003,0],[0,level+.004,0],[[0,.0211],[.58,.0219],[1,.022]],grit,24,false)
 })
}
function treatment(b:Model,x:number,n:number){
 // Vertical buffer vessel on four steel shoes. Top return line reaches the upper header.
 b.part('Plant / expansion '+n,()=>b.at([x,0,11.993],Math.PI,()=>{
  b.solid([0,1.283,.07],[1.31,2.566,1.399])
  b.box([0,.069,0],[1.331,.138,1.313],M.concrete,.012)
  for(const side of pair)for(const s of pair){
   const x=.35*side,z=.35*s
   b.box([x,.17,z],[.201,.061,.228],iron,.005)
   b.box([x,.431,z],[.093,.513,.096],jacket,.009)
   for(const t of pair)boltBase(b,x,.203,z+t*.078,.018)
  }
  turned(b,[0,.258,0],[0,2.882,0],[[0,.097],[.018,.302],[.047,.474],[.098,.574],[.16,.603],[.832,.603],[.906,.574],[.951,.474],[.982,.302],[1,.097]],M.zinc,144,true,4)
  for(const y of [.673,1.387,2.441]){
   b.cylinder([0,y-.038,0],[0,y+.038,0],.615,satin,144,false)
   b.cylinder([0,y-.007,0],[0,y+.007,0],.618,gun,144,false)
  }
  b.cylinder([0,1.672,0],[0,2.069,0],.609,wet,144,false)
  for(const y of [1.767,1.961]){
   turned(b,[0,y-.014,0],[0,y+.014,0],[[0,.608],[.16,.614],[.32,.616],[.76,.616],[1,.608]],satin,144,false)
  }
  b.cylinder([0,2.872,0],[0,3.096,0],.09,iron,16)
  flange(b,[0,2.996,0],.086,jacket)
  b.tube([[0,3.063,0],[0,3.347,0],[0,3.347,1.643]],.079,jacket,18,.215)
  b.cylinder([0,.927,.535],[0,.927,.732],.052,brass,8)
  dial(b,[0,.927,.735],.073,'bar',-.18*n)
  sightGlass(b,n)
 }))
}
export function cooling(b:Model){
 b.part('Plant / mains',()=>{
  for(const s of pair){
   const z=s<0?9.484:10.35
   pipeReturn(b,z,3.347,.136,s<0?jacket:hot)
   for(const x of [4.371,7.01,10.553,14.759,19.11])flange(b,[x,3.347,z],.136,gun,true)
  }
 })
 skid(b,[12.763,0,9.87],1)
 skid(b,[16.849,0,9.87],2)
 for(const [j,x] of [11.7,13.316,15.242].entries())treatment(b,x,j+1)
}
