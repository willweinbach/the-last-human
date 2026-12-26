/** Maintenance tools. Distinct parts at hand scale, physical pages and bent wire probes. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {patch} from '../suspension/metal.ts'
import {form} from './formed.ts'
import {O,Y,Z,TAU} from '../frame.ts'
import * as M from '../material.ts'
import {domeScrew} from '../wayplates.ts'
import {pair,satin,gun,navy,ring,paper} from './hardware.ts'
import {pen} from './personal.ts'

const boot=M.surface('#d29823',.538,.074,'grip')
const orange=M.surface('#bd521d',.373,.159,'toughCase')
const rubber=M.surface('#181818',.657,.039,'grip')
const metal=M.surface('#a0a8a4',.394,.691,'fingerprint')
const shell=M.surface('#313437',.361,.184,'toughCase')
const plastic=M.surface('#4e5050',.558,.175,'abs')
const testRed=M.surface('#d83c31',.449,.03,'lead')
const graphite=M.surface('#302e2d',.574,.097,'lead')
const grip=M.surface('#272327',.548,.02,'grip')

export function clipBoard(b:Model,p:Vec,yaw:number,duty=true){
 b.at(p,yaw,()=>{
  b.box([0,.003,0],[.246,.006,.342],metal,.0028)
  b.box([0,.0068,.01],[.222,.0016,.303],paper,.0006)
  const first=.008,step=.0006,face=.00045
  for(let j=0;j<3;j++)b.at([0,first+j*step,.013],.014*(j-1),()=>{
   b.box(O,[.207,.0005,.296],paper,.0002)
   if(j===2)b.top([0,face,0],.206,.295,M.photograph(duty?'dutyCard':'serviceDocket','#f3e8d4',.732,.006))
  })
  b.box([0,.013,-.144],[.132,.008,.036],satin,.002)
  b.cylinder([-.065,.019,-.139],[.065,.019,-.139],.006,M.polished,12)
  b.tube([[-.055,.019,-.14],[-.058,.014,-.113],[.058,.014,-.113],[.055,.019,-.14]],.0036,M.ferrule,10,.008)
  for(const s of pair){
   b.box([s*.05,.014,-.112],[.023,.009,.012],M.rubber,.003)
   b.at([s*.041,.017,-.152],0,()=>domeScrew(b,O,.0037,.462*s),-Math.PI/2)
  }
  if(!duty)pen(b,[-.064,first+2*step+face,.028],.969)
 })
}
function driver(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.cylinder([0,0,-.131],[0,0,.006],.0058,metal,12)
  b.cylinder([0,0,-.156],[0,0,-.13],.0038,gun,6)
  b.cylinder([0,0,-.159],[0,0,-.144],.0038,satin,6,true,.0014)
  b.lathe([0,0,0],[0,0,.111],[[0,.01],[.028,.018],[.096,.018],[.268,.015],[.65,.019],[.931,.017],[1,.013]],boot,18)
  b.lathe([0,0,.016],[0,0,.104],[[0,.017],[.33,.019],[.728,.0198],[1,.017]],rubber,18)
  for(let j=0;j<9;j++)b.at(O,0,()=>b.box([0,.018,.062],[.003,.006,.063],M.rubber,.001),0,j*TAU/9)
  b.cylinder([0,0,.109],[0,0,.114],.012,gun,24)
 },-.0887)
}
function torch(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.lathe([0,0,-.071],[0,0,.079],[[0,.023],[.109,.021],[.159,.017],[.65,.017],[.79,.025],[1,.025]],grip,18)
  for(let i=0;i<9;i++)b.cylinder([0,0,-.038+i*.007],[0,0,-.035+i*.007],.0188,rubber,16,false)
  b.cylinder([0,0,.059],[0,0,.079],.026,orange,18)
  b.disc([0,0,.08],Z,.022,M.spun,20)
  b.disc([0,0,.0805],Z,.004,M.labelWhite,12)
  b.disc([0,0,.081],Z,.021,M.clear,20)
  ring(b,[0,0,.081],.022,.0027,M.ferrule,24)
  b.box([0,.016,.026],[.015,.006,.023],orange,.002)
  b.tube([[0,0,-.071],[.009,-.008,-.11],[.026,-.019,-.109],[.043,-.0204,-.092],[.036,-.0216,-.038],[.017,-.02,-.055],[0,-.011,-.071]],.002,M.lanyard,6,.014)
 },-.02273)
}
function multimeter(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  form(b,[0,.018,0],[.108,.036,.191],boot,.018,.009)
  form(b,[0,.032,0],[.109,.004,.192],orange,.018,.0015)
  form(b,[0,.036,0],[.108,.007,.191],boot,.018,.003)
  form(b,[0,.035,0],[.096,.019,.181],shell,.011,.0035)
  // Fitted crop of the 2160 × 3840 instrument face. Scale and plug centres
  // follow the photographed part, with separate glazing and moulded dial.
  const face=M.photograph('multiFace','#e8e8e2',.438,.083)
  b.top([0,.0448,0],.09,.172,face)
  form(b,[0,.0458,-.052],[.079,.004,.038],shell,.004,.0013)
  b.top([0,.048,-.052],.072,.029,M.portion(face,.105,.112,.798,.169))
  b.top([0,.0483,-.052],.072,.029,M.clear)
  b.at([.0007,.045,.0139],0,()=>{
   b.cylinder(O,[0,0,.0045],.0263,plastic,32)
   b.cylinder([0,0,.004],[0,0,.007],.0247,gun,32)
   for(let j=0;j<24;j++)b.at([0,0,.0035],0,()=>b.box([0,.025,0],[.0015,.0029,.006],rubber,.0006),0,j*TAU/24)
   b.at([0,0,.011],0,()=>{
    b.box(O,[.014,.049,.013],plastic,.004)
    b.box([0,0,.006],[.012,.045,.002],rubber,.0009)
    b.face([0,.016,.0073],.0029,.0084,M.ivory)
   },0,.806)
  },-Math.PI/2)
  for(let k=-1;k<=1;k++){
   const x=k*.0287
   b.cylinder([x,.044,.07],[x,.047,.07],.0069,k===0?rubber:M.seal,16)
   b.disc([x,.0473,.07],Y,.0057,M.obsidian,16)
   if(k===1)continue
   const m=k===0?graphite:testRed
   b.cylinder([x,.047,.07],[x,.063,.07],.0064,m,12)
   b.cylinder([x,.059,.069],[x,.059,.096],.0065,m,12)
   const red=k!==0,r=.00277
   const px=red?.222:.185,pz=red?.086:.071
   const path:Vec[]=[
    [x,.059,.091],[x,.059,.122],
    [x-(red?.012:0),r,red?.226:.193],[.048,r,red?.239:.192],
    [red?.158:.135,r,red?.211:.181],[red?.158:.135,r,.067],
    [red?.158:.135,r,red?-.095:-.063],[red?.058:.081,r,red?-.103:-.068],
    [red?.061:.084,r,.034],[red?.072:.09,r,red?.143:.115],
    [red?.105:.106,r,red?.155:.111],
    // The return rests over the outbound strand, then turns through the probe boot.
    [red?.133:.13,.00965,red?.159:.115],[red?.17:.166,.0086,red?.156:.114],
    [px,.0081,red?.149:.107],[px,.00827,pz]
   ]
   b.cable(path,r,m,8,.065)
   b.at([px,.00827,pz],red?-.051:.033,()=>{
    b.lathe([0,0,.008],[0,0,-.118],[[0,.0041],[.063,.005],[.083,.0073],[.39,.0077],[.712,.0081],[1,.0061]],m,20)
    for(let i=0;i<6;i++)b.cylinder([0,0,-.01-i*.006],[0,0,-.013-i*.006],.0083,rubber,16,false)
    b.lathe([0,0,-.091],[0,0,-.1],[[0,.008],[.221,.011],[.782,.011],[1,.007]],m,20,false)
    b.cylinder([0,0,-.118],[0,0,-.157],.0019,M.ferrule,12,true,.0006)
   },.0294)
  }
  for(const s of pair)for(const k of pair)b.at([.041*s,.0449,.081*k],0,()=>domeScrew(b,O,.0029,s*k+.27),-Math.PI/2)
 })
}
/** One continuously curved optical shield. Raised nose opening, radiused
 * lower edge and two independent spring arms with moulded rubber inserts. */
function glasses(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  const lens=(u:number,v:number,d:number):Vec=>{
   const t=2*u-1,a=t*.887,r=.106+d-.005*(1-v)
   const lower=.00099+.029*Math.exp(-38*t*t)+.021*t**6
   const upper=.047+.003*Math.cos(5*t)-.008*t**6
   return [r*Math.sin(a),lower+(upper-lower)*v,.025+r*Math.cos(a)-.106]
  }
  patch(b,M.clear,54,7,(u,v)=>lens(u,v,0),[.188*M.clear.repeat,.047*M.clear.repeat])
  patch(b,M.clear,54,7,(u,v)=>lens(u,v,-.0018),[.188*M.clear.repeat,.047*M.clear.repeat],true)
  for(const v of [0,1]){
   const edge=Array.from({length:55},(_,i)=>lens(i/54,v,-.0009))
   b.tube(edge,v?.0033:.00115,v?rubber:metal,8)
  }
  for(const s of pair){
   b.tube([[0,.031,.02],[s*.007,.029,.018],[s*.012,.018,.013],[s*.012,.012,.01]],.0025,gun,8,.005)
   b.sphere([s*.012,.016,.009],[.0039,.008,.005],rubber,12,8)
   const x=s*.079
   b.at([x,.034,-.015],s*Math.PI/2,()=>{
    form(b,O,[.026,.015,.009],plastic,.003,.002)
    b.cylinder([0,-.008,0],[0,.008,0],.002,satin,12)
   })
   b.tube([[x,.036,-.015],[s*.077,.036,-.05],[s*.072,.027,-.101],[s*.062,.006,-.142]],.0041,plastic,10,.02)
   b.tube([[x,.03,-.015],[s*.077,.029,-.05],[s*.072,.021,-.101],[s*.062,.0054,-.142]],.0037,rubber,10,.02)
   b.tube([[x,.033,-.022],[s*.077,.033,-.05],[s*.072,.024,-.1]],.0024,boot,8,.018)
   b.tube([[s*.072,.024,-.099],[s*.066,.012,-.121],[s*.062,.0056,-.142]],.0056,rubber,12,.017,true)
   b.sphere([s*.062,.0056,-.142],[.0056,.0056,.0056],rubber,12,6)
  }
 })
}
function cartWheel(b:Model,p:Vec,a:number){
 b.at(p,a,()=>{
  b.box([0,.131,0],[.098,.017,.11],gun,.003)
  b.cylinder([0,.104,0],[0,.127,0],.039,satin,14)
  b.cylinder([-.023,.054,.029],[.023,.054,.029],.054,M.rubber,18)
  b.cylinder([-.026,.054,.029],[.026,.054,.029],.036,metal,16)
  for(const s of pair){
   b.box([s*.027,.083,.017],[.009,.084,.059],satin,.004)
   b.cylinder([s*.03,.054,.029],[s*.042,.054,.029],.013,gun,6)
  }
  b.box([0,.086,-.038],[.047,.014,.061],M.abs,.004)
 })
}

export function cart(b:Model){
 b.part('Plant / tools',()=>b.at([17.497,0,4.422],-.28,()=>{
  // The push handle and half-open drawer leave both corners free.
  b.solid([0,.551,.0195],[1.21,1.101,.713])
  b.solid([.656,.827,0],[.158,.064,.506])
  b.solid([0,.702,.399],[1.02,.204,.18])
  b.box([0,.524,0],[1.129,.771,.596],gun,.018)
  b.box([0,.156,0],[1.174,.052,.619],M.patina,.008)
  b.box([0,.908,0],[1.19,.069,.663],M.wood,.008)
  b.box([0,.943,0],[1.173,.007,.642],rubber,.002)
  b.top([0,.947,0],1.168,.635,M.walkmat)
  for(const s of pair){
   for(const k of pair)cartWheel(b,[s*.47,0,k*.229],.31+s*k)
   b.box([s*.551,.527,0],[.032,.696,.619],navy,.006)
   b.box([s*.571,.52,0],[.013,.574,.453],M.darkSteel,.003)
   b.box([s*.589,.953,0],[.016,.048,.665],M.patina,.003)
   b.box([s*.529,.542,.302],[.031,.683,.042],metal,.005)
   b.cylinder([.558,.826,.229*s],[.619,.826,.229*s],.026,satin,12)
  }
  b.tube([[.602,.826,-.229],[.706,.826,-.229],[.706,.826,.229],[.602,.826,.229]],.017,metal,12,.035)
  b.cylinder([.706,.826,-.162],[.706,.826,.162],.023,grip,18)
  for(let j=0;j<6;j++){
   const y=.226+.114*j,z=j===4?.417:.303
   if(j===4)b.box([0,y,.334],[.987,.085,.149],M.zinc,.004)
   b.box([0,y,z],[1.016,.107,.038],j===4?M.service:navy,.005)
   b.box([0,y+.023,z+.02],[.944,.038,.021],M.rubber,.004)
   b.box([0,y+.033,z+.043],[.932,.018,.051],satin,.004)
   if(j===5)b.cylinder([.487,y+.005,z+.017],[.487,y+.005,z+.033],.017,M.polished,14)
  }
  b.bake(2.3,()=>{
   clipBoard(b,[-.343,.947,-.028],-.118)
   multimeter(b,[-.037,.947,-.046],-.117)
   driver(b,[.272,.96438,.117],-.158)
   torch(b,[.38,.97126,.111],.293)
   glasses(b,[.309,.947,-.119],-.313)
  })
 }))
}
