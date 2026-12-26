import {type Vec} from '../../../shared/site.ts'
import {elbows} from './fabrication.ts'
import {circle,press} from '../formed.ts'
import {riser} from './return.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,Z,TAU,bezier} from '../frame.ts'
import * as I from '../instrument.ts'
import {cords} from '../looms.ts'
import {cleat,ring,nickel,coal,sides,pin,grip,louver,plinth} from './common.ts'

const sideFrame=M.surface('#65737b',.482,.536,'iron')
const mint=M.surface('#386264',.456,.371,'enamel')
const iso=M.surface('#1e2123',.684,.168,'grip')
const bore=M.surface('#aeb6bc',.319,.713,'swirls')
const hot=M.surface('#8a463c',.533,.239,'enamel')
const cold=M.surface('#3d6282',.486,.391,'enamel')
const duct=M.area('heatexchanger','#d5dad9',.46,.48)
const clinker=M.surface('#8b8981',.41,.47,'casting')
const brass=M.surface('#eee2cf',.31,.74,'annealed')
const dust=M.surface('#cbc8c1',.849,0,'dustJacket')

/** Bottom-connected pressure gauge, separated glass and zero-stop. */
function gauge(b:Model,p:Vec,phase:number){
 const source=M.photograph('gaugeFace','#e8e6e3',.543,.037)
 const dial=M.portion(source,.203,.009,.594,.982)
 b.at(p,0,()=>{
  b.cylinder([0,-.182,-.036],[0,-.082,-.036],.014,brass,12)
  b.cylinder([0,-.147,-.036],[0,-.106,-.036],.022,M.ferrule,6)
  b.lathe([0,0,-.079],[0,0,.016],[[0,.093],[.12,.101],[.63,.101],[.67,.109],[.95,.109],[1,.104]],M.darkSteel,32)
  b.disc([0,0,.0164],Z,.098,M.rubber,32)
  b.disc([0,0,.017],Z,.093,dial,40)
  // Fold the bezel back to the seat. The pointer rotates behind
  // the cover glass, on a brass post passing through the dial.
  press(b,circle(0,0,.108,48),[circle(0,0,.096,48)],.033,.0173,pin,M.darkSteel,.002,.0014)
  ring(b,[0,0,.031],.097,.0018,grip,48,7)
  b.at(O,0,()=>{
   b.box([0,.027,.021],[.003,.104,.004],M.abs,.001)
   b.box([0,-.019,.021],[.009,.017,.004],coal,.001)
  },0,phase)
  b.cylinder([0,0,.015],[0,0,.0286],.011,brass,24)
  b.disc([0,0,.02885],Z,.004,M.obsidian,12)
  b.disc([0,0,.0303],Z,.097,M.clear,48)
 })
}
function isolate(b:Model,p:Vec,r:number,m:M.Paint,s:number){
 b.at(p,0,()=>{
  b.cylinder([0,-.089,0],[0,.089,0],r*1.19,clinker,16)
  for(const t of sides){
   const h=t*.091
   b.cylinder([0,h-.029,0],[0,h+.029,0],r*1.48,M.darkSteel,16)
   b.cylinder([0,h-.004,0],[0,h+.004,0],r*1.49,M.boot,16,false)
   for(const k of sides){
    b.box([r*1.481*k,h,0],[r*.52,.065,.047],nickel,.004)
    b.cylinder([r*1.48*k,h,-.043],[r*1.48*k,h,.042],.009,pin,8)
    K.bolt(b,[r*1.48*k,h,.039],.014,M.ferrule)
   }
  }
  b.box([0,0,r+.018],[.138,.134,.122],m,.018)
  b.cylinder([0,0,r+.073],[0,0,r+.214],.024,pin,14)
  b.cylinder([0,0,r+.084],[0,0,r+.121],.044,brass,8)
  ring(b,[0,0,r+.213],.153,.014,m,34,8)
  for(let i=0;i<4;i++)b.at(O,0,()=>{
   b.cylinder([0,0,r+.19],[0,.148,r+.211],.011,clinker,7)
   b.box([0,.057,r+.194],[.026,.095,.014],M.darkSteel,.004)
  },0,TAU*i/4+s*.21)
  b.cylinder([0,0,r+.173],[0,0,r+.23],.042,clinker,12)
  K.bolt(b,[0,0,r+.231],.026,nickel)
 })
}
function exchanger(b:Model){
 b.at([0,1.098,.009],0,()=>{
  b.box([0,0,-.304],[.747,1.32,.608],M.darkSteel,.013)
  for(let j=0;j<40;j++){
   const z=-.589+j*.0146
   b.box([0,0,z],[.78,1.36,.005],j%3?bore:clinker,0,15)
   if(j%4===2)b.box([0,0,z+.006],[.769,1.346,.003],M.rubber,0,15)
  }
  for(const z of [-.652,-.012])b.box([0,0,z],[.867,1.49,.097],mint,.017)
  for(const s of sides){
   for(let j=0;j<5;j++){
    const x=s*.401,y=(j-2)*.307
    b.cylinder([x,y,-.761],[x,y,.129],.019,nickel,12)
    b.cylinder([x,y,.034],[x,y,.056],.038,bore,12)
    b.cylinder([x,y,.056],[x,y,.101],.032,M.ferrule,6)
    b.disc([x,y,.1294],Z,.012,M.darkSteel,10)
   }
   b.box([s*.312,-.822,-.365],[.117,.161,.789],sideFrame,.008)
   b.box([s*.312,-.915,-.365],[.248,.031,.938],bore,.005)
   for(const t of sides){
    const x=s*.239,y=t*.526
    b.cylinder([x,y,.031],[x,y,.26],.083,M.darkSteel,18)
    b.cylinder([x,y,.108],[x,y,.154],.121,nickel,20)
    b.lathe([x,y,.12],[x,y,.129],[[0,.12],[.17,.122],[.83,.122],[1,.12]],M.rubber,20,false)
    for(let i=0;i<8;i++)K.bolt(b,[x+.103*Math.cos(i*TAU/8),y+.103*Math.sin(i*TAU/8),.155],.012,pin,false)
    const mast=s*(t<0?1.339:.778)
    const color=t<0?cold:hot
    const z=t<0?.496:.255
    b.tube(elbows([[x,y,.201],[x,y,z+.122],[mast,y,z+.122],[mast,1.556,z+.122]],.115,12),.076,color,24)
    b.cylinder([x+s*.136,y,z+.122],[x+s*.182,y,z+.122],.086,pin,12)
    isolate(b,[mast,t<0?-.063:.968,z+.122],.077,t<0?cold:hot,s)
    if(t<0)gauge(b,[s*.571,y+.235,z+.154],s>0?-.28:.53)
   }
  }
 })
}

function pump(b:Model,s:number){
 const x=s*1.339
 b.at([x,1.737,.627],0,()=>{
  b.cylinder([0,-.198,0],[0,.195,0],.099,clinker,14)
  b.cylinder([0,-.139,0],[0,.131,0],.122,cold,20)
  b.cylinder([0,0,-.057],[0,0,.104],.156,clinker,24)
  b.cylinder([0,0,.083],[0,0,.127],.172,M.darkSteel,28)
  b.cylinder([0,0,.107],[0,0,.294],.107,mint,22)
  for(let i=0;i<16;i++)b.at(O,0,()=>{
   b.box([0,.112,.204],[.011,.028,.149],mint,.003)
   if(i%2===0)K.bolt(b,[0,.147,.128],.014,pin)
  },0,TAU*i/16)
  b.cylinder([0,0,.277],[0,0,.332],.125,sideFrame,24)
  b.disc([0,0,.3324],Z,.108,M.meshWire,40)
  b.disc([0,0,.33285],Z,.051,M.spun,32)
  b.box([s*.119,.024,.216],[.073,.111,.13],grip,.008)
  b.cylinder([s*.145,.031,.222],[s*.18,.031,.222],.023,nickel,6)
  b.cable(bezier([s*.171,.031,.222],[s*.393,.121,.206],[s*.322,.167,-.357],[s*.322,.312,-.357],25),.016,M.conduit,10)
 })
}
function header(b:Model,s:number){
 for(const t of sides){
  const x=s*(t<0?1.339:.778),z=t<0?.627:.386
  const end=s*(2.105+.16*t)
  const y=t<0?3.087:3.351
  b.tube(elbows([[x,2.665,z],[x,y,z],[end,y,z],[end,3.679,z]],.124,12),.076,t<0?cold:hot,24)
  b.cylinder([end,3.522,z],[end,3.67,z],.105,M.darkSteel,18)
  // The lower swage covers the slip joint between the mast and
  // upper return. Both turned shoulders close down onto the pipe.
  for(const h of [2.66,y-.159]){
   b.lathe([x,h-.029,z],[x,h+.03,z],[
    [0,.075],[.073,.087],[.16,.093],[.225,.094],[.779,.094],[.87,.092],[1,.075]
   ],nickel,24,false)
   b.lathe([x,h-.008,z],[x,h+.008,z],[
    [0,.0938],[.11,.095],[.89,.095],[1,.0938]
   ],iso,24,false)
  }
  b.box([x,2.493,(z+.211)/2],[.118,.069,z-.184],sideFrame,.005)
 }
}
function skid(b:Model){
 b.solid([0,1.385,.102],[3.816,2.77,1.909])
 plinth(b,3.812,1.748,.071,sideFrame)
 b.box([0,1.342,-.726],[3.692,2.376,.163],sideFrame,.012)
 for(const s of sides){
  b.box([s*.937,1.351,-.642],[1.829,2.286,.032],M.zinc,.005)
  b.face([s*.941,1.365,-.624],1.814,2.238,M.portion(M.photograph('wallGuard','#818c91'),.006,s<0?.039:.271,.988,.686))
  const x=1.841*s
  for(const z of [-.642,.796]){
   b.box([x,1.387,z],[.105,2.47,.108],sideFrame,.009)
   b.box([x,1.387,z+.043],[.079,2.394,.043],M.zinc,.004)
   for(let k=0;k<5;k++)K.bolt(b,[x,.337+.522*k,z+.0648],.011)
  }
  b.box([x,2.562,.082],[.112,.127,1.431],M.darkSteel,.009)
  b.box([x,2.207,.081],[.074,.116,1.336],sideFrame,.008)
  b.at([s*1.025,1.376,-.372],0,()=>{
   b.box(O,[.714,1.719,.577],sideFrame,.014)
   b.box([0,0,.276],[.679,1.687,.064],bodyMetal,.009)
   b.face([0,0,.309],.633,1.643,M.portion(M.photograph('wallService','#9faaa9'),s>0?.381:.033,.014,.561,.972))
   I.handle(b,[.245*s,-.146,.312],.292,.01,nickel)
  })
  pump(b,s)
  header(b,s)
  // Auxiliary cabinet receives the five loom entries, the pump flex and
  // the tap for the two overhanging service lights. All move with the skid.
  b.box([s*1.584,2.196,.331],[.429,.256,.351],sideFrame,.014)
  b.box([s*1.584,2.196,.506],[.406,.238,.019],M.zinc,.006)
  b.face([s*1.584,2.196,.516],.394,.225,M.portion(M.photograph('wallGuard','#9cacae'),.01,.216,.98,.373))
  b.cylinder([s*1.661,2.042,.27],[s*1.661,2.089,.27],.027,nickel,6)
  for(const t of sides)for(const u of sides)K.bolt(b,[s*1.584+t*.173,2.196+u*.091,.5164],.01)
  b.cylinder([s*1.689,2.491,.671],[s*1.689,2.491,.715],.019,nickel,6)
  b.cylinder([s*1.543,2.323,.389],[s*1.543,2.352,.389],.018,M.darkSteel,8)
  b.cable(bezier([s*1.543,2.348,.389],[s*1.543,2.474,.389],[s*1.689,2.491,.513],[s*1.689,2.491,.678]),.011,M.conduit,9)
  b.box([s*1.554,.186,-.159],[.321,.044,.109],grip,.006)
  for(let i=0;i<5;i++){
   const x=s*(1.463+.048*i)
   b.cylinder([x-s*.021,2.214,.125],[x-s*.021,2.214,.168],.023,nickel,6)
   b.cylinder([x,.195,-.159],[x,.234,-.159],.022,M.darkSteel,6)
   b.cable([[x,.228,-.159],[x,.386,-.159],[x-.052*s,.516,-.171],[x-.052*s,1.961,-.171],[x-.021*s,2.214,.02],[x-.021*s,2.214,.14]],.015,cords[[4,4,0,6,7][i]],7,.077)
  }
  for(const v of [.629,1.434,1.846]){
   cleat(b,[[s*1.507,.516,-.171],[s*1.507,1.961,-.171]],v,.192,.015)
   b.box([s*1.507,v,-.429],[.054,.027,.474],M.zinc,.003)
   b.box([s*1.51,v,-.628],[.121,.114,.033],nickel,.003)
  }
 }
 b.box([0,2.482,.211],[3.733,.103,.124],M.zinc,.011)
 // Leave a rebate for each 1,374.96 mm long task fitting. The
 // extrusion bears on the spring rails at y=2.5265. Retain a half
 // millimetre at each end for the lip on the aluminium end cap.
 b.box([0,2.549,.774],[3.57,.045,.123],M.darkSteel,.004)
 b.box([0,2.4955,.774],[.482,.062,.123],sideFrame,.004)
 for(const s of sides){
  // The outboard pad ends against the transverse channel at 1.785 m.
  // It carries the feed gland and remains clear of the spring catch.
  b.box([s*1.701,2.4955,.774],[.168,.062,.123],sideFrame,.004)
  for(const t of sides)K.bolt(b,[s*1.701+t*.057,2.495,.8356],.008,nickel)
  K.bolt(b,[s*.208,2.495,.8356],.008,nickel)
 }
 b.box([0,2.229,.44],[.697,.432,.391],sideFrame,.019)
 b.box([0,2.222,.622],[.651,.394,.083],M.service,.006)
 I.meter(b,[0,2.223,.689],.513,10,1.21)
 b.box([0,2.463,.499],[.241,.116,.161],nickel,.012)
 for(const s of sides){
  b.at([s*.929,2.443,.766],Math.PI/2,()=>K.strip(b,O,1.336,.079,'#f6f7fb',12,'work',4,3.24))
 }
 exchanger(b)
}
const bodyMetal=M.surface('#b8c2c7',.463,.385,'servicemetal')
function downflow(b:Model,s:number){
 const w=2.23
 plinth(b,w,1.052,0,sideFrame)
 b.block([0,1.333,-.008],[w,2.34,1.008],sideFrame,.026)
 b.solid([0,1.333,.542],[w,2.283,.217])
 b.box([0,2.396,0],[w+.017,.264,1.048],bodyMetal,.016)
 b.box([0,.414,.513],[2.118,.477,.062],M.darkSteel,.011)
 louver(b,[0,.423,.544],2.026,.387,M.darkSteel,13)
 b.box([0,1.455,.512],[2.103,1.551,.053],oil,.009)
 for(const t of sides){
  const x=t*.506
  b.box([x,1.436,.541],[.964,1.474,.041],M.service,.009)
  b.face([x,1.426,.564],.931,1.432,M.photograph('wallService','#e3e3de'))
  b.box([x,1.399,.568],[.833,1.204,.033],M.darkSteel,.011)
  if(s<0&&t>0){
   b.face([x,1.399,.58494],.783,1.161,dust)
   for(const a of sides){
    b.face([x,1.399+a*.278,.58537],.721,.52,M.hepa)
    b.box([x,1.398+a*.266,.592],[.737,.016,.023],nickel)
   }
   for(const k of [-.347,-.116,.116,.347])b.box([x+k,1.399,.607],[.017,1.125,.024],M.zinc)
  }else{
   b.face([x,1.4,.58495],.771,1.15,M.portion(duct,t<0?.008:.328,.005,.664,.99))
   for(let i=0;i<23;i++)b.box([x,.85+i*.05,.60055],[.778,.012,.033],sideFrame,0,31)
   for(const k of sides)b.box([x+k*.274,1.399,.619],[.019,1.158,.026],nickel)
  }
  for(const y of [.876,1.391,1.931])b.cylinder([x+t*.46,y-.076,.563],[x+t*.46,y+.077,.563],.016,nickel,9)
  I.handle(b,[x-t*.432,1.49,.568],.264,.009)
  b.box([x,2.379,.521],[.959,.163,.026],M.darkSteel,.005)
  b.face([x,2.379,.53448],.927,.141,M.meshWire)
  for(const k of sides)K.bolt(b,[x+k*.467,2.38,.5344],.009)
  riser(b,x)
 }
 b.box([0,2.112,.578],[.408,.199,.064],grip,.009)
 I.meter(b,[0,2.117,.625],.249,s<0?4:8,1.24,false)
 I.pilot(b,[.173,2.128,.6106],.012)
}
const oil=M.surface('#232528',.439,.228,'machineSatin')
export function cooling(b:Model){
 b.room='compute'
 b.part('compute/exchanger',()=>b.at([19.842,0,-6.6],-Math.PI/2,()=>skid(b)))
 for(const s of sides)b.part('compute/return/'+s,()=>b.at([20.104,0,-6.6+s*4.753],-Math.PI/2,()=>downflow(b,s)))
}
