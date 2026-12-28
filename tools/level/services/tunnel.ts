/** Checkpoint scanner and nesting trays. +X follows the belt. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,TAU,Y,Z,unit} from '../frame.ts'
import * as M from '../material.ts'
import {stock,patch} from '../suspension/metal.ts'
import {domeScrew} from '../wayplates.ts'
import {form} from './formed.ts'
import {pair,gun,satin,telltale} from './hardware.ts'
import {trayDisplay} from './trayDisplay.ts'

const soft=M.surface('#272826',.458,.036,'rubberBoot')

/** Section through the flared wall, rolled outer grip and inner return.
 * Constant corner centres give the correct taper while keeping the wall
 * gauge steady at each turn. The dark inset is a separate non-slip pad. */
export function bin(b:Model,p:Vec,yaw:number,shade:M.Paint){
 b.at(p,yaw,()=>{
  const plastic=M.surface(shade.color,.368,.085,'trayPolish')
  form(b,[0,.0075,0],[.514,.015,.354],shade,.038,.0035,{steps:9})
  form(b,[0,.0156,0],[.476,.002,.311],M.mat,.026,.00079,{steps:7,omitBottom:true})
  const section:[number,number,number,number][]=[
   [.036,.007,1,-.08],[.038,.013,1,-.125],[.053,.13,1,-.125],
   [.054,.133,.57,-.82],[.064,.133,0,-1],[.065,.1305,-.96,-.28],
   [.065,.126,-.97,-.26],[.066,.1245,0,-1],[.069,.125,.92,-.38],
   [.069,.14,1,0],[.068,.143,.71,.71],[.066,.144,0,1],
   [.05,.144,0,1],[.047,.143,-.71,.71],[.046,.14,-1,.07],
   [.030,.023,-1,.125],[.027,.017,-.707,.707],[.023,.0148,-.07,1]]
  const N=10,count=(N+1)*4
  const {s,style}=stock(b,plastic)
  s.reserve(section.length*(count+1),section.length*count*6)
  let v=0
  for(const [j,[r,y,rad,up]] of section.entries()){
   if(j)v+=Math.hypot(section[j-1][0]-r,section[j-1][1]-y)
   let arc=0
   for(let i=0;i<=count;i++){
    const q=Math.floor(i/(N+1))%4,k=i%(N+1)
    const a=(q+k/N)*TAU/4,x=Math.cos(a),z=Math.sin(a)
    if(i)arc+=k?.05*TAU/(N*4):q%2?.438:.278
    const at=s.vertices
    s.put(b.frame.world([(q===0||q===3?.219:-.219)+x*r,y,(q<2?.139:-.139)+z*r]),
     b.frame.axis(unit([x*rad,up,z*rad])),arc*plastic.repeat,v*plastic.repeat,style)
    if(i&&j)s.quad(at-count-2,at-1,at,at-count-1)
   }
  }
  for(const sign of pair){
   // Thumb pads sit below the curled rim. Narrow gussets carry stacking loads.
   b.at([0,.114,sign*.192],sign===1?0:Math.PI,()=>{
    b.at(O,0,()=>form(b,O,[.171,.012,.032],soft,.014,.003),Math.PI/2)
    form(b,[0,.009,.007],[.169,.011,.009],shade,.004,.002)
   })
   for(let j=0;j<6;j++)b.at([sign*.265,.077,(j-2.5)*.042],0,()=>{
    b.box(O,[.009,.109,.0035],plastic,.0013)
   },0,-sign*.127)
  }
 })
}


// XIS-6040 cabinet and tunnel dimensions in metres. The hoods and folding
// tables follow the photographed extended configuration.
const width=.846,height=1.245,beltHeight=.716
const mouthWidth=.600,mouthHeight=.400
const caseEnd=.523,hoodLength=.235,beltEnd=.850
const blue=M.surface('#214275',.425,.174,'enamel')
const slate=M.surface('#696e72',.52,.18,'powder')
const consoleEdge=M.surface('#a7a7a4',.456,.183,'consoleCream')
const keyBed=M.surface('#1e2124',.511,.086,'abs')
const keyTop=M.surface('#e7e5dc',.542,.062,'abs')
const keyAlt=M.surface('#828588',.511,.081,'keycap')
const curtain=M.surface('#17191f',.703,.062,'rubberBoot')
const yellow=M.surface('#f2cb36',.411,.095,'abs')
const conveyorBelt=M.surface('#22272a',.535,.124,'matting')
const red=M.surface('#d41c26',.377,.148,'abs')

function mushroom(b:Model,x:number,z:number,r:number,color:M.Paint){
 b.cylinder([x,0,z],[x,.002,z],r*1.31,M.rubber,32)
 b.lathe([x,.002,z],[x,.013,z],[[0,r*1.16],[.24,r*1.16],[.7,r*.96],[1,r*.88]],keyBed,32)
 b.cylinder([x,.012,z],[x,.019,z],r*.56,gun,24)
 b.lathe([x,.016,z],[x,.034,z],[[0,.80*r],[.21,.97*r],[.56,r],[.83,.96*r],[1,.81*r]],color,32)
}

function topLegend(b:Model,x:number,z:number,w:number,h:number,line:string,ink='#faf9f3',y=.014){
 b.at([x,y,z],0,()=>b.text(O,w,h,line,ink,'label',.23),-Math.PI/2)
}

/** The physical AOCP Rev. 2 layout. Coordinates come from the front-on
 * manufacturer photo. The terminal in this prop is scenery. */
function operatorPad(b:Model){
 b.at([0,.755,.502],0,()=>{
  form(b,[0,-.015,0],[.544,.052,.334],slate,.010,.004,{steps:7})
  form(b,[0,.011,.012],[.514,.004,.273],keyBed,.007,.0015,{steps:6})
  const x=(px:number)=>(px-599)*.00112
  const z=(py:number)=>(py-426)*.00110
  const key=(px:number,py:number,legend:string,w=.023,h=.020,alt=false)=>{
   const dx=x(px),dz=z(py)
   form(b,[dx,.0137,dz],[w+.0045,.0024,h+.0045],M.rubber,.0025,.0006,{steps:3,facets:1})
   form(b,[dx,.0161,dz],[w,.006,h],alt?keyAlt:keyTop,.0021,.0011,{steps:4,facets:2})
   topLegend(b,dx,dz,w*.83,h*.72,legend,alt?'#fffef4':'#1c242b',.0195)
  }
  b.top([0,.0134,z(337)],.491,.005,blue)
  for(const [i,line] of ['TIP','L1','L2','L3','X-RAY'].entries())key(478+i*36,361,line,.027,.012,true)

  const numberKeys=[['1','2','3'],['4','5','6'],['7','8','9'],['NUM','0','DEL']]
  const imageKeys=[
   ['COLOR','B/W','SAVE'],
   ['HIGH','ORG','INORG'],
   ['MONO','EDGE','INVERT'],
   ['TEST','MENU','CLEAR']
  ]
  numberKeys.forEach((row,j)=>row.forEach((line,i)=>key(399+26.9*i,397+25.2*j,line)))
  imageKeys.forEach((row,j)=>row.forEach((line,i)=>key([561,588,615][i],397+25.2*j,line)))
  for(const [px,py,legend] of [[660,419,'ZOOM +'],[660,454,'ZOOM −'],[799,419,'DARK'],[799,454,'LIGHT']] as const)
   key(px,py,legend,.023,.021)

  const touchX=x(727),touchZ=z(440)
  form(b,[touchX,.0145,touchZ],[.101,.004,.073],M.rubber,.0027,.001,{steps:4})
  form(b,[touchX,.0168,touchZ],[.094,.004,.067],gun,.0027,.001,{steps:4})
  form(b,[touchX,.0182,touchZ],[.086,.001,.058],keyBed,.0018,.00043,{
   steps:5,top:M.photograph('digitizer','#50565c',.439,.069)
  })
  b.top([touchX,.01885,touchZ+.011],.079,.00055,keyAlt)
  b.top([touchX,.01886,touchZ+.020],.00055,.018,keyAlt)
  for(const [px,color,name] of [[421,red,'EMERGENCY STOP'],[723,yellow,'SUSPECT']] as const){
   b.at([x(px),.012,z(352)],0,()=>mushroom(b,0,0,.0175,color))
   topLegend(b,x(px),z(325),.062,.018,name)
  }
  const keyX=x(804),keyZ=z(358)
  b.cylinder([keyX,.012,keyZ],[keyX,.016,keyZ],.014,satin,6)
  b.lathe([keyX,.016,keyZ],[keyX,.024,keyZ],[[0,.0108],[.23,.0117],[.86,.0117],[1,.0099]],M.polished,24)
  b.at([keyX,.028,keyZ],-.44,()=>{
   b.box(O,[.027,.009,.008],gun,.002)
   b.box([-.006,.006,0],[.009,.003,.005],satin,.0008)
   b.top([.005,.005,0],.005,.003,keyBed)
  })
  topLegend(b,x(799),z(326),.052,.017,'SYSTEM POWER')
  topLegend(b,keyX-.024,keyZ+.019,.022,.010,'OFF')
  topLegend(b,keyX+.022,keyZ+.019,.017,.010,'ON')
  for(const [i,name] of ['LEFT','STOP','RIGHT'].entries()){
   const dx=x(539+56*i),dz=z(510)
   b.cylinder([dx,.012,dz],[dx,.016,dz],.0135,i===1?satin:gun,16)
   b.cylinder([dx,.016,dz],[dx,.021,dz],.009,keyBed,18)
   b.sphere([dx,.021,dz],[.0085,.0045,.0085],i===1?red:consoleEdge,14,6)
   topLegend(b,dx,z(541),.036,.014,name)
  }
  for(const sx of pair)for(const sz of pair)b.at([sx*.245,.0131,sz*.124+.012],0,
   ()=>domeScrew(b,O,.0037,.62*sx*sz),-Math.PI/2)
 },.146)
}

function hood(b:Model){
 const cover=M.surface('#414449',.517,.218,'powder')
 const centre=beltHeight+mouthHeight/2
 const rimWidth=.759
 const edge=(rimWidth-mouthWidth)/2
 const skin=(x:number,y:number,w:number,h:number)=>b.box([x,y,.024],[w,h,.083],cover,.003)
 for(const s of pair)skin(s*(mouthWidth+edge)/2,centre+.002,edge,mouthHeight+.029)
 skin(0,beltHeight+mouthHeight+.012,rimWidth,.030)
 b.box([0,beltHeight+mouthHeight+.024,.025],[rimWidth,.008,.091],slate,.002)

 // The screw-retained strips overlap across the mouth in two offset rows.
 for(let layer=0;layer<2;layer++)for(let i=0;i<12;i++){
  const x=(i-5.5)*.0494
  const depth=.054-layer*.049
  const drop=mouthHeight-.014+.0016*Math.sin(i*2.35)
  const curve=(u:number,v:number,back:number):Vec=>[
   x+(u-.5)*.052,
   beltHeight+mouthHeight-.012-drop*v,
   depth+.004*(i%2)+.007*v*v+.0035*Math.sin(Math.PI*u)+back,
  ]
  patch(b,curtain,4,6,(u,v)=>curve(u,v,0),[.052,.40],true)
  patch(b,curtain,4,6,(u,v)=>curve(u,v,-.004),[.052,.40])
  for(const side of [0,1])patch(b,curtain,1,6,(u,v)=>curve(side,v,-.004*u),[.004,.40],side===0)
 }
}

function endPanel(b:Model,exit:boolean){
 const centre=beltHeight+mouthHeight/2
 for(const s of pair)b.box([s*.347,centre,hoodLength/2],[.080,.431,hoodLength],slate,.004)
 b.box([0,beltHeight+mouthHeight+.006,hoodLength/2],[.774,.027,hoodLength],slate,.004)
 const grip=.387
 for(const s of pair){
  for(const y of [.792,1.015])b.cylinder([s*.365,y,.059],[s*.404,y,.059],.014,gun,12)
  b.tube([[s*grip,.787,.058],[s*.425,.812,.065],[s*.425,.990,.065],[s*grip,1.022,.060]],.009,satin,14,.026)
 }
 b.at([0,0,hoodLength],0,()=>hood(b))

 const y=1.186
 for(const s of pair){
  b.face([s*.32,y,.005],.073,.038,yellow)
  b.text([s*.32,y,.0055],.066,.033,'CAUTION','#1c2525','label')
 }
 const indicator=(x:number,color:string,legend:string)=>{
  b.box([x,y,.008],[.081,.032,.017],consoleEdge,.004)
  b.box([x,y,.018],[.064,.019,.005],M.bright(color,exit?1.25:.27,'work'),.002)
  b.text([x,y,.021],.059,.018,legend,'#faf8f4','label')
 }
 indicator(-.206,'#2e9964','POWER')
 indicator(.204,'#bd512b','X-RAY')
 b.at([.020,y,.006],0,()=>{
  b.cylinder([0,0,0],[0,0,.005],.027,yellow,24)
  b.at([0,0,.006],0,()=>mushroom(b,0,0,.017,red),Math.PI/2)
 })
 for(let i=-6;i<=6;i++){
  const half=Math.sqrt(.043**2-(i*.0057)**2)
  b.box([-.251+i*.0057,.351,.004],[.003,2*half,.005],keyBed,.001)
 }
}

export function tunnel(b:Model){
 const main=caseEnd*2
 b.solid([0,height/2,0],[main,height,width])
 b.solid([0,.738,.502],[.544,.10,.334])
 b.box([0,.375,0],[main,.628,width],blue,.007)
 b.box([0,.079,0],[main,.039,width],blue,.005)
 b.box([0,1.190,0],[main,.110,width],blue,.004)
 b.top([0,height+.0005,0],main-.10,width-.01,slate)
 b.box([0,beltHeight-.027,0],[2*(beltEnd-.046),.053,.636],conveyorBelt,.003)
 for(const s of pair){
  b.solid([s*(caseEnd+hoodLength/2),.570,0],[hoodLength,1.14,.834])
  b.box([0,.880,s*.337],[main,.551,.073],blue,.003)
  b.at([0,0,s*(width/2)],s>0?0:Math.PI,()=>{
   const panel=(x:number,lower:number,w:number,upper:number)=>
    b.box([x,(lower+upper)/2,.001],[w,upper-lower,.018],slate,.0013)
   if(s>0){
    const faceWidth=.948,recessWidth=.506,post=(faceWidth-recessWidth)/2
    panel(0,.080,faceWidth,.712)
    panel(0,.981,faceWidth,1.242)
    for(const t of pair)panel(t*(recessWidth+post)/2,.713,post,.980)
    b.box([0,.851,-.051],[.478,.295,.009],slate,.003)
    b.box([0,.968,-.026],[.475,.014,.054],slate,.002)
    for(const t of pair)b.box([t*.237,.826,-.026],[.012,.286,.053],slate,.002)
    telltale(b,[0,1.018,.003],.009,M.bright('#c6cf9f',.8,'work'))
   }else{
    panel(0,.080,.948,1.242)
    b.box([-.126,.498,.012],[.496,.643,.007],gun,.004)
    b.box([-.126,.498,.017],[.478,.63,.008],slate,.004)
    for(const v of pair){
     for(let i=0;i<10;i++){
      const y=.497+v*.149+(i-4.5)*.018
      b.box([-.126,y,.021],[.322,.009,.004],soft,.002)
      b.at([-.126,y+.006,.027],0,()=>b.box([0,0,0],[.324,.003,.014],slate,.001),.526)
     }
     for(const t of pair)domeScrew(b,[-.126+t*.217,.498+v*.292,.021],.005,t-v)
    }
   }
   for(const t of pair){
    for(const y of [.096,1.213])domeScrew(b,[t*.443,y,.010],.005,t+y)
    const wheelX=t*.318
    b.cylinder([wheelX,.041,-.081],[wheelX,.041,-.038],.040,soft,28)
    b.cylinder([wheelX,.041,-.040],[wheelX,.041,-.036],.024,consoleEdge,20)
    b.box([wheelX,.075,-.058],[.065,.018,.053],satin,.004)
    domeScrew(b,[wheelX,.041,-.035],.005,t)
   }
  })
  b.at([s*caseEnd,0,0],s*Math.PI/2,()=>endPanel(b,s>0))

  const rollerX=s*(beltEnd-.042)
  b.cylinder([rollerX,beltHeight-.042,-.318],[rollerX,beltHeight-.042,.318],.042,conveyorBelt,36)
  for(const t of pair)b.at([0,0,t*.332],t>0?0:Math.PI,()=>{
   const x=s*t*(beltEnd-.091)
   b.box([x,beltHeight-.043,0],[.147,.070,.019],blue,.008)
   const end=x+s*t*.049
   b.cylinder([end,beltHeight-.043,.005],[end,beltHeight-.043,.013],.035,blue,22)
   domeScrew(b,[x,beltHeight-.043,.012],.005,t*s)
  })
 }
 operatorPad(b)
 b.at([0,height,-.035],0,()=>{
  for(const s of pair)
   b.tube([[s*.101,.008,.067],[s*.018,.010,0],[s*.086,.008,-.082]],.008,keyBed,12,.033,true)
  b.box([0,.054,-.009],[.043,.099,.028],keyBed,.004)
  b.cable([[.153,.011,-.083],[.082,.010,-.050],[.131,.012,.037],[.080,.065,.019],[.059,.101,-.023]],.0035,keyBed,8,.012)
  b.at([0,.241,.010],0,()=>trayDisplay(b),-.038)
 })
}
