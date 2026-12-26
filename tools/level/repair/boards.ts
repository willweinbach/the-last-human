/** Two installed Mini-ITX systems, each with its own power unit, passive
 * heatsink, RAM, SATA paths and an independent rear I/O panel. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {Y,Z,nZ,bezier} from '../frame.ts'
import {pressed,slots,bezel} from './press.ts'
import {loom} from './loom.ts'
import {io} from './ports.ts'
import {press,round} from '../formed.ts'
import {fabric} from '../humans/shape.ts'
import * as M from '../material.ts'
import {cast,nickel,mined,resin,oxide,soot,insulator,pcb,edge,pan,sides} from './stock.ts'

const silk=M.photograph('repairMask','#f2f3de',.428,.13)
const edgePcb=M.surface('#726038',.567,.057,'edgeLaminate')
const trace=M.surface('#d6ae52',.274,.817,'drawnCopper')
const dimm=M.surface('#195c4f',.374,.101,'resistFilm')
const black=M.surface('#292c32',.635,.043,'abs',21.22)
const body=M.surface('#677783',.376,.527,'titan')
const dielectric=M.surface('#405471',.376,.041,'abs')
const copperplate=M.surface('#c07b55',.311,.792,'drawnCopper',14.3)
const silver=M.surface('#d1d4d6',.328,.815,'aluminum',9.17)
const line=M.surface('#ab3023',.477,.035,'ribbon')
const harness=['#e7bd45','#201d1d','#d45537','#1e1e21','#dd8847','#444245','#c43529','#777571'].map(c=>M.surface(c,.535,.025,'lead'))

function memory(b:Model,installed:boolean,i:number){
 const holder=i%2?resin:dielectric
 // Card guides and lever at each end. Both sides of a vacant socket read
 // distinctly at grazing angles.
 b.box([0,.0136,-.130],[.0071,.0072,.134],holder,.00052)
 for(const t of sides){
  b.box([0,.016,-.130+t*.068],[.006,.012,.0034],holder,.00041)
  b.at([0,.021,-.130+t*.0692],0,()=>{
   b.box([0,.0006,0],[.005,.0075,.0028],insulator,.0005)
   b.box([0,.0044,t*.001],[.006,.00184,.005],insulator,.0004)
  },t*(installed?.143:.733))
 }
 if(!installed){
  b.top([0,.01726,-.130],.00182,.131,soot)
  b.top([.00027,.01735,-.130],.00044,.129,trace)
  return
 }
 b.box([0,.03065,-.130],[.00137,.027,.13335],dimm)
 b.box([0,.0178,-.130],[.00152,.0012,.133],trace)
 for(const s of sides){
  b.plane([s*.00072,.0308,-.130],[0,0,-s*.1333],[0,.0261,0],M.portion(silk,.037,.171+i*.131,.932,.317))
  for(let j=0;j<9;j++){
   b.box([.00127*s,.031,-.189+j*.0147],[.00111,.011,.0118],black)
  }
 }
}
function sink(b:Model,x:number){
 b.box([x,.0128,-.126],[.053,.0056,.054],pcb,.00051)
 b.box([x,.0169,-.126],[.072,.0026,.071],copperplate,.00056)
 b.box([x,.020,-.126],[.063,.0036,.071],mined,.0005)
 // Fins run along the direction of forced air from the open front.
 for(let k=0;k<24;k++){
  const a=x+(k-11.5)*.0026
  b.box([a,.0384,-.126],[.00087,.0332,.07],k%5===0?mined:silver)
 }
 for(const s of sides){
  b.box([x+s*.034,.01695,-.126],[.0076,.0027,.063],copperplate,.00037)
  for(const t of sides){
   const xp=x+s*.0345,z=t*.027-.126
   b.cylinder([xp,.01832,z],[xp,.0233,z],.00263,oxide,10,false)
   pan(b,[xp,.0233,z],Y,.00276,nickel,xp*25+z)
  }
 }
}
// Pin one lands on the third plated hole of the registered 12-way row.
// Work in native sample coordinates until the final conversion to UV.
const pitch=.00254,scale=53/pitch
function printedBoard(b:Model,x:number,s:number){
 const w=.17*scale,reference=2378+3.5*53
 const x0=reference-(.085+.02825)*scale
 const u=(s===1?x0:x0+w)/3840
 const split=-.141,back=-.218,front=-.048
 const seam=215+(-.056-split)*scale
 b.bake(8,()=>{
  // Put the join between the two masked regions beneath the fin bank.
  const h=(split-back)*scale
  b.top([x,.010,(split+back)/2],.17,split-back,M.portion(silk,u,(seam-h)/2160,s*w/3840,h/2160))
  b.top([x,.010,(front+split)/2],.17,front-split,M.portion(silk,u,seam/2160,s*w/3840,(split-front)*scale/2160))
 })
}

function jumper(b:Model,s:number){
 // Three adjacent 0.1-inch posts on the same row as the fan header.
 // Each board has a shunt. The contacts bridged differ between nodes.
 const x=s*(.158+pitch*4.5)
 for(const i of [-1,0,1]){
  const q=x+pitch*i
  b.box([q,.01127,-.056],[.0025,.00254,.00252],resin,.00032)
  b.box([q,.01546,-.056],[.00064,.00584,.00064],trace,.00009)
 }
 const centre=x+pitch*.5
 b.box([centre,.015775,-.056],[.005,.00647,.0025],black,.00022)
 for(const side of sides){
  for(let i=0;i<3;i++)b.box([centre,.01725+i*.00051,-.056+side*.001305],[.0043,.00017,.000115],black)
 }
}

function controller(b:Model,s:number,z:number){
 // A dark moulded 17 mm package on a narrow substrate. A locator dot
 // identifies the pin-one corner. A row of 0805 parts flanks the package.
 const x=.086*s
 b.box([x,.01027,z],[.017,.00054,.017],dimm,.00012)
 b.box([x,.01136,z],[.01576,.00164,.01576],black,.00024)
 b.disc([x+.006*s,.01219,z+.006],Y,.00064,oxide,10)
 for(let j=0;j<8;j++){
  const p=z+(j-3.5)*.002
  b.box([s*.096,.01025,p],[.0013,.00047,.00125],black)
  for(const k of sides)b.box([s*.096+k*.000825,.01025,p],[.00035,.0005,.00125],nickel)
 }
}

function slot(b:Model,s:number){
 // Polarised 164-way edge connector. The molded key divides the two banks
 // of spring contacts. The latch remains parked against the forward end.
 const x=s*.069,z=-.138
 const banks=[[.036475,.01165,11],[-.006955,.07165,71]]
 const sockets=banks.map(([mid,length])=>round(0,mid,.00198,length,.00028,2))
 b.at([x,0,z],0,()=>{
  press(b,round(0,0,.0078,.089,.00068,2),sockets,.0201,.0101,dielectric,resin,.00031,.00019)
 },-Math.PI/2)
 for(const [mid,length,n] of banks){
  b.top([x,.0131,z-mid],.00198,length,soot)
  for(let j=0;j<n;j++)for(const t of sides){
   const p=z-mid+(j-(n-1)*.5)*.001
   b.plane([x+t*.000825,.01827,p],[.00033,t*.00177,0],[0,0,-.00032],trace)
  }
 }
 b.box([x,.0187,-.091],[.0065,.0061,.006],insulator,.00074)
}

function logic(b:Model,s:number){
 // Registered to brass standoffs on the tray. The photograph is bare
 // solder mask beneath the individual components.
 const x=s*.12975
 b.box([x,.00914,-.133],[.17,.0016,.17],edgePcb)
 printedBoard(b,x,s)
 jumper(b,s)
 for(const [u,v] of [[.051,-.183],[.049,-.054],[.208,-.208],[.207,-.053]]){
  b.cylinder([u*s,.0015,v],[u*s,.00834,v],.00302,trace,6,false)
  b.disc([u*s,.010071,v],Y,.00358,trace,10)
  pan(b,[u*s,.0102,v],Y,.00268,nickel)
 }
 sink(b,.1377*s)
 for(let j=0;j<4;j++){
  const px=s*(.1794+.0097*j)
  b.at([px,0,0],0,()=>memory(b,j%2===1||s===1,j))
 }
 io(b,s)
 // Regulator bank and radial aluminium capacitors.
 for(let j=0;j<6;j++){
  const px=(.1063+j*.0117)*s,z=-.1776
  b.box([px,.01327,z-.0107],[.0091,.00654,.0087],body,.00046)
  b.top([px,.01668,z-.0107],.00621,.0062,oxide)
  b.cylinder([px,.01,z],[px,.0193,z],.00344,dielectric,10,false)
  b.disc([px,.0193,z],Y,.00337,nickel,10)
  b.top([px,.01938,z],.0054,.00041,inkLine)
 }
 for(const z of [-.158,-.121])controller(b,s,z)
 slot(b,s)
 const coin=.0854*s
 b.cylinder([coin,.010,-.092],[coin,.0146,-.092],.01139,resin,16)
 b.cylinder([coin,.0146,-.092],[coin,.0158,-.092],.01006,nickel,18)
 b.box([coin,.01617,-.0832],[.0037,.0008,.0056],cast)
}
const inkLine=M.surface('#455066',.52,.31,'pigment')

function socket(b:Model,x:number,z:number,occupied:boolean){
 // The six positions share the short board-edge pitch of the array.
 // Empty positions expose the polarising tongue and all seven contacts.
 b.at([x,0,z],0,()=>{
  const mouth=round(0,0,.01064,.00458,.00041,2)
  press(b,round(0,0,.01183,.00668,.00052,2),[mouth],.01724,.00724,resin,resin,.00021,.00015)
 },-Math.PI/2)
 if(occupied){
  b.box([x,.01535,z],[.01031,.00378,.00414],oxide,.00021)
  b.box([x,.02081,z],[.01076,.00714,.0049],oxide,.00016)
  b.box([x,.0215,z-.00257],[.0068,.004,.00065],nickel,.00014)
  return
 }
 b.top([x,.01105,z],.01064,.00458,soot)
 b.box([x,.01393,z+.00034],[.00872,.00576,.00125],black,.00016)
 b.box([x-.00452,.01393,z-.00021],[.00093,.00576,.00235],black,.00016)
 for(let i=-3;i<=3;i++){
  const h=i%3===0?.00531:.00467
  b.box([x+.00127*i,.01105+h*.5,z+.00104],[.00041,h,.00015],trace)
 }
}

function satacables(b:Model,s:number){
 // Four independent flat red cables leave the locking sockets, splay
 // inward around the 80 mm frame and rise again to meet the backplane.
 for(let i=0;i<6;i++){
  const x=(.081+i*.01255)*s,z=-.057
  socket(b,x,z,i<4)
  if(i>=4)continue
  const y=.0253+i*.0084,dx=s*(.0439+.0105*i),fx=s*(.032+.0139*i)
  b.box([fx,y,.049018],[.0106,.00639,.012],resin,.00056)
  const path=[...bezier([x,.024,z],[x,.035+i*.014,z],[dx,y,-.045],[dx,y,-.012],8),
   ...bezier([dx,y,-.012],[dx,y,.017],[fx,y,.027],[fx,y,.04313],7).slice(1)]
  // Ribbon stock. The broad face stays horizontal through the bends.
  for(const a of sides){
   fabricTrack(b,path,a)
  }
 }
}
function fabricTrack(b:Model,path:Vec[],s:number){
 const strip=(u:number,v:number):Vec=>{
  const i=Math.round((path.length-1)*v),[x,y,z]=path[i]
  const prev=path[Math.max(i-1,0)],next=path[Math.min(i+1,path.length-1)]
  const a=Math.atan2(next[1]-prev[1],next[2]-prev[2])
  return [x+(u-.5)*.0077,y+Math.cos(a)*s*.00084,z-Math.sin(a)*s*.00084]
 }
 fabric(b,1,path.length-1,strip,line,false,s===1)
 fabric(b,1,path.length-1,(u,v)=>{
  const [x,y,z]=strip(.5+s*.5,v)
  const [,yy,zz]=path[Math.round((path.length-1)*v)]
  return [x,yy+(y-yy)*(u*2-1),zz+(z-zz)*(u*2-1)]
 },warningLine)
}
const warningLine=M.surface('#78271e',.48,.039,'ribbon')

function supply(b:Model,s:number){
 // The rolled upper jacket and the narrower end flanges are separate
 // pieces. One fold runs right past the rear fan, into the securing tabs.
 const cx=s*.02125
 const frame=M.surface('#c0c8d0',.437,.576,'aluminum',6.77)
 const shoe=M.surface('#a3a9ad',.493,.521,'swirls',5.3)
 const skin=M.photograph('repairPsu','#e8e9e5',.431,.536)
 b.at([cx,.083,-.146],-Math.PI/2,()=>{
  pressed(b,[0,0,-.00096],.1494,.0394,.08054,.00214,shoe,frame,.0018,4,shoe)
  pressed(b,[0,0,0],.1498,.0406,.00096,.00161,M.portion(skin,.001,s===1?.17:.266,.998,.478),frame,.00036,4)
  for(const t of sides){
   const y=t*.0168
   b.box([-.0003,t*.0199,-.0039],[.147,.00077,.00592],frame,.00028)
   b.box([.014,y,.00017],[.053,.00095,.00051],mined,.00016)
   pan(b,[.062,y,.00004],Z,.00222,nickel,s*.4+t)
   pan(b,[-.012,y,.00004],Z,.00222,cast,s*.04+t)
  }
  // Paired shallow louvers near the cable relief.
  for(const m of [-.004,.004]){
   pressed(b,[.034,m,.00072],.044,.0038,.00072,.00142,frame,shoe,.00031,3)
  }
 },-Math.PI/2)
 b.at([cx,.0538,-.22073],Math.PI,()=>{
  b.disc([0,0,.00012],Z,.01738,soot,18)
  b.disc([0,0,.00022],Z,.00897,body,14)
  for(const j of [-2,-1,0,1,2])b.box([0,j*.006,.00075],[.033-.003*j*j,.0011,.0011],cast)
  bezel(b,[0,-.031,.0022],.029,.021,.0021,.0034,.0026,resin)
  b.face([0,-.031,.00027],.0252,.0164,soot)
  for(const i of [-1,0,1])b.box([i*.007,-.032+(i===0?.004:0),.0013],[.00127,.0044,.002],nickel)
 })
 for(const t of sides)pan(b,[cx+t*.015,.076,-.22077],nZ,.0022,nickel)
 b.at([cx,.0647,-.07006],0,()=>{
  b.face([0,0,-.00096],.0291,.0189,soot)
  slots(b,[0,0,0],3,4,.0291,.0189,.0074,.0027,.00094,frame,shoe,true)
 })
 const collar:Vec=[cx,.039,-.0671]
 b.box([cx,.039,-.069],[.027,.029,.0049],oxide,.00112)
 bezel(b,collar,.025,.027,.0019,.0021,.0013,resin,3)
 loom(b,s)
 // Secondary backplane supply, below the ribbon folds.
 b.box([.01*s,.0172,.050018],[.017,.010,.01],insulator,.0012)
 for(let i=0;i<4;i++){
  const x=s*(.0043+.0038*i),v=cx+s*(i-1.5)*.0038
  b.cable(bezier([v,.028,-.06641],[v,.004,-.037],[x,.01,.019],[x,.0172,.04513],9),.00118,harness[i],6)
 }
}

export function boards(b:Model){
 for(const s of sides){
  logic(b,s)
  satacables(b,s)
  supply(b,s)
 }
}
