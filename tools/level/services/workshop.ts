/** The west service alcove. All bench-top props are dimensioned from the maple surface. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,TAU} from '../frame.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {pair,satin,gun,vulcan,navy,green,ring,stud} from './hardware.ts'
import {patch} from '../suspension/metal.ts'
import {form} from './formed.ts'
import {toolbag} from './satchel.ts'
import {clipBoard} from './tooling.ts'

const enamel=M.surface('#5b786e',.378,.314,'enamel')
const lip=M.surface('#313539',.579,.253,'rubberBoot')
const bright=M.surface('#ccd0d0',.248,.787,'fingerprint')
const cast=M.surface('#443f39',.519,.504,'casting')
const jacket=M.surface('#e43c26',.467,.018,'grip')
const hiVis=M.surface('#e5ac39',.469,.041,'vinyl')
const tape=M.surface('#2c333b',.398,.021,'vinyl')
const pad=M.surface('#446b66',.575,.064,'grip')
const stain=M.surface('#cccec2',.426,.629,'swirls')
const angle=Math.PI*.5

/** Vinyl roll with a visible paper core. Both the winding and bore have real walls. */
function tapeRoll(b:Model,p:Vec,yaw:number,colour:M.Paint){
 b.at(p,yaw,()=>{
  const r=.038,ri=.019,N=28
  b.cylinder(O,[0,.019,0],r,colour,N,false)
  // Map the winding along its sloping face. Its rise alone is 0.1 mm
  // at the paper core and is too small for an axial half-float UV.
  function shoulder(r0:number,r1:number,y0:number,y1:number,m:M.Paint){
   patch(b,m,N,1,(u,v)=>{
    const r=r0+(r1-r0)*v
    return [Math.sin(u*TAU)*r,y0+(y1-y0)*v,Math.cos(u*TAU)*r]
   },[(r0+r1)*.5*TAU*m.repeat,Math.hypot(r1-r0,y1-y0)*m.repeat])
  }
  shoulder(r,.021,.019,.01925,colour)
  shoulder(.021,ri,.01925,.01935,M.carton)
  for(let i=0;i<N;i++)b.at(O,i*TAU/N,()=>{
   const span=2*ri*Math.tan(Math.PI/N)
   b.plane([0,.0095,ri],[-span,0,0],[0,.019,0],M.carton)
  })
  for(const radius of [.022,.033,.0367])b.at([0,.0192,0],0,()=>ring(b,O,radius,.0004,lip,N,4),-angle)
  b.tube([[-.011,.009,.036],[.016,.009,.038],[.034,.009,.034]],.002,colour,5)
 })
}

/** Offset joint with cutting faces opposite the two insulated handles. */
function cutters(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  for(const s of pair){
   const y=.011+s*.002
   b.tube([[s*.018,y,.128],[s*.027,y,.072],[s*.021,y,.036],[0,y,.001],[-s*.009,y,-.017]],.0074,gun,8,.017)
   b.tube([[s*.018,.011,.131],[s*.027,.011,.072],[s*.021,.011,.04]],.0107,jacket,12,.021,true)
   b.sphere([s*.018,.011,.13],[.0106,.0107,.0099],jacket,10,6)
   b.cylinder([-s*.008,y,-.009],[-s*.003,y,-.035],.0086,satin,8,true,.0029)
  }
  b.cylinder([0,.001,0],[0,.017,0],.016,bright,16)
  b.cylinder([0,.017,0],[0,.019,0],.006,cast,12)
 })
}

function drivers(b:Model,p:Vec){
 b.at(p,0,()=>{
  b.box([0,-.006,.035],[.34,.028,.074],gun,.006)
  for(let i=0;i<6;i++){
   const x=(i-2.5)*.053
   b.cylinder([x,.006,.042],[x,.012,.042],.011,lip,12)
   b.cylinder([x,-.024,.042],[x,-.018,.042],.009,cast,12)
   if(i===3)b.disc([x,.0124,.042],[0,1,0],.007,M.obsidian,12)
  }
  b.box([0,-.026,.008],[.34,.063,.016],M.patina,.003)
  for(const s of pair)K.bolt(b,[s*.152,-.041,.017],.008,stain)
  for(let i=0;i<6;i++){
   if(i===3)continue
   const x=(i-2.5)*.053
   const length=.18-.017*i,end=.137-.0045*i
   b.cylinder([x,-length,.042],[x,.025,.042],.0051,jacket,8)
   b.cylinder([x,-length-.019,.042],[x,-length,.042],.0034,bright,6,true,.0042)
   b.lathe([x,.009,.042],[x,end,.042],[[0,.018],[.113,.019],[.36,.014],[.68,.018],[.9,.018],[1,.014]],hiVis,14)
   b.cylinder([x,.011,.042],[x,.021,.042],.0198,jacket,14,false)
   for(let j=0;j<4;j++)b.at([x,0,.042],j*angle,()=>{
    b.cylinder([0,.048,.012],[0,end-.009,.013],.0056,jacket,7)
   })
   b.cylinder([x,end,.042],[x,end+.002,.042],.012,i%2?lip:jacket,12)
  }
 })
}

/** Actual 79 x 55 x 47 mm organiser cells. The front/rear walls taper
 * toward the floor independently of the rim, with a thick injection edge. */
function parts(b:Model){
 const clear={...M.clear,color:'#bac5bd',rough:.32}
 const rim=M.surface('#9ea8a2',.47,.021,'toughCase')
 const spade=M.surface('#ee7628',.419,.036,'pushBoot')
 const terminal=M.surface('#ebe9da',.365,.276,'consoleCream')
 const contacts=M.surface('#c88c54',.429,.704,'drawnCopper')
 function cell(p:Vec,turn:number,load:number){
  b.at(p,turn,()=>{
   form(b,[0,.0013,0],[.075,.0026,.051],rim,.004,.0009,{steps:3,facets:1})
   for(const s of pair){
    b.at([0,.023,s*.026],0,()=>b.box(O,[.075,.044,.0015],clear),s*.051)
    b.at([s*.038,.023,0],0,()=>b.box(O,[.0015,.044,.053],clear),0,-s*.051)
    b.box([0,.045,s*.026],[.078,.0034,.0035],rim,.001)
    b.box([s*.0378,.045,0],[.0034,.0034,.051],rim,.001)
   }
   if(load===0){
    for(const x of [-.022,.001,.023])for(const z of [-.011,.011])b.at([x,.0026,z],x*6+z*4,()=>{
     b.box([0,.004,0],[.0186,.008,.017],terminal,.0011)
     for(let i=-1;i<2;i++){
      const x=i*.0056
      b.box([x,.0079,-.0015],[.0045,.0029,.012],spade,.0008)
      b.cylinder([x,.003,.008],[x,.003,.0087],.0018,contacts,8)
      b.cylinder([x,.003,.0087],[x,.003,.00885],.0012,gun,8)
     }
    })
   }else if(load===1){
    for(let j=0;j<9;j++){
     const x=(j-4)*.0074
     b.at([x,.0056,.002],.04*Math.sin(2.14*j),()=>{
      b.cylinder([0,0,-.008],[0,0,.006],.00165,satin,8)
      b.cylinder([0,0,.005],[0,0,.012],.003,j%3?navy:spade,12)
      b.cylinder([0,0,.012],[0,0,.0121],.0019,gun,8)
     })
    }
   }else{
    for(let i=-1;i<=1;i++)for(const z of [-.011,.011]){
     const x=i*.022
     b.cylinder([x,.0026,z],[x,.0094,z],.008,stain,6)
     b.cylinder([x,.0094,z],[x,.0095,z],.0042,gun,12)
    }
   }
  })
 }
 cell([-.656,1.4945,-.249],.018,2)
 cell([-.57,1.4945,-.247],-.048,1)
 cell([-.477,1.4945,-.247],.031,0)
}
function pedestal(b:Model,p:Vec,left:boolean){
 b.at(p,0,()=>{
  b.box([0,.451,0],[.468,.72,.663],enamel,.008)
  b.box([0,.063,0],[.439,.123,.633],gun,.005)
  b.face([0,.065,.317],.431,.114,M.photograph('plinthRub',left?'#ebf2e8':'#b7cbcf',.491,.28))
  b.box([0,.448,.335],[.443,.678,.021],lip,.003)
  const heights=left?[.203,.172,.14,.081,.081]:[.274,.155,.13,.118]
  let y=.111
  for(const [i,h] of heights.entries()){
   const z=.353+(i===2&&left?.021:0)
   b.box([0,y+h*.5,z],[.433,h-.004,.038],i===3&&left?M.service:green,.006)
   b.box([0,y+h-.026,z+.019],[.416,.038,.009],lip,.002)
   b.box([0,y+h-.013,z+.028],[.422,.015,.026],stain,.003)
   b.box([0,y+h-.021,z+.038],[.42,.014,.007],bright,.002)
   y+=h
  }
  b.cylinder([.192,.792,.33],[.192,.792,.347],.013,M.ferrule,12)
  b.face([.192,.792,.3475],.003,.012,lip)
 })
}

function workbench(b:Model){
 const ht=.864
 b.box([0,ht-.027,0],[1.83,.054,.762],M.wood,.006)
 b.box([0,.769,0],[1.776,.085,.64],navy,.005)
 b.box([0,.41,-.305],[1.668,.643,.039],enamel,.003)
 b.box([0,.134,-.221],[1.654,.049,.067],gun,.006)
 b.solid([0,ht*.5,0],[1.834,ht,.81])
 for(const s of pair){
  pedestal(b,[s*.646,0,-.029],s===-1)
  b.box([s*.77,1.369,-.329],[.052,1.227,.059],enamel,.005)
  b.box([s*.77,1.954,-.092],[.05,.042,.531],satin,.004)
  b.tube([[s*.77,1.702,-.324],[s*.77,1.811,-.324],[s*.77,1.934,-.146],[s*.77,1.934,.08]],.015,gun,6,.014)
  for(const y of [1.134,1.746,1.939])stud(b,[s*.77,y,-.298],.009)
 }
 b.box([0,.958,-.294],[1.489,.122,.118],navy,.011)
 for(let j=0;j<4;j++)K.outlet(b,[-.541+j*.36,.959,-.235])
 b.box([0,1.363,-.348],[1.477,.601,.031],gun,.005)
 b.box([0,1.317,-.327],[1.438,.467,.021],navy,.004)
 for(const s of pair){
  b.box([s*.487,1.351,-.301],[.46,.548,.028],enamel,.006)
  b.face([s*.487,1.351,-.2866],.439,.527,M.vent)
  b.box([s*.487,1.479,-.259],[.458,.031,.095],satin,.002)
  b.box([s*.487,1.163,-.259],[.458,.031,.095],satin,.002)
 }
 // Return all four edges of the punched steel to the dark backing.
 // The wall of each 8 mm hole follows the 1.2 mm gauge of the face.
 const peg=M.surface('#516459',.656,.16,'enamel')
 b.punched([0,1.371,-.281],16,14,.029,.004,.0012,peg,cast,12)
 for(const side of pair){
  b.box([side*.2314,1.371,-.29875],[.0012,.406,.0355],peg,.0004)
  b.box([0,1.371+side*.2024,-.29875],[.4616,.0012,.0355],peg,.0004)
  b.box([side*.226,1.371,-.3135],[.011,.406,.006],gun,.001)
  for(const t of pair){
   b.cylinder([side*.225,1.371+t*.195,-.3105],[side*.225,1.371+t*.195,-.2822],.0047,gun,10)
   stud(b,[side*.225,1.371+t*.195,-.281],.0034)
  }
 }
 parts(b)
 defenders(b,[0,1.5015,-.184])
 drivers(b,[.471,1.488,-.21])
 b.box([0,1.668,-.213],[1.493,.039,.283],enamel,.004)
 b.box([0,1.687,-.065],[1.493,.055,.017],satin,.003)
 b.box([0,1.991,-.074],[1.677,.037,.546],green,.005)
 b.at([0,1.854,.109],angle,()=>K.strip(b,O,1.296,.083,'#fff0cf',15,'work',3.6,2.8))
 for(const s of pair)b.box([s*.512,1.951,.109],[.034,.055,.103],gun,.003)
 b.cable([[.62,1.881,.054],[.655,1.87,-.089],[.706,1.851,-.291],[.712,.981,-.29],[.713,.916,-.291],[.712,.904,-.475]],.0072,M.conduit,8,.036)
 b.at([0,ht,0],0,()=>{
  b.box([.108,.00085,0],[.879,.0017,.602],lip,.00065)
  b.box([.108,.0027,0],[.877,.0026,.6],pad,.001)
  b.top([.108,.00421,0],.874,.597,M.portion(M.photograph('rubberWear','#e5ebe8',.608,.038),.169,.005,.817,.991))
  b.cylinder([.499,.003,-.179],[.499,.009,-.179],.008,satin,12)
  b.cable([[.499,.006,-.179],[.542,.012,-.174],[.621,.005,-.223],[.657,.011,-.263],[.657,.09,-.274]],.0028,tape,6,.025)
  b.bake(2.2,()=>{
   clipBoard(b,[.321,.00421,.074],-.19,false)
   helmet(b,[.723,0,.071],-.608)
   toolbag(b,[-.583,0,.062],-.226)
   cutters(b,[-.044,.00391,.063],.721)
   tapeRoll(b,[-.196,.00421,-.082],.1,tape)
   tapeRoll(b,[-.091,.00421,-.11],-.76,hiVis)
  })
 })
}

export function workshop(b:Model){
 b.part('Plant / service bench',()=>b.at([3.573,0,10.44],angle,()=>workbench(b)))
}

/** Wire headband hanging over the return of the hook. Pads and shells are separate. */
function defenders(b:Model,p:Vec){
 b.at(p,0,()=>{
  const shell=M.surface('#c38837',.367,.046,'abs')
  const foam=M.surface('#32312d',.617,.015,'foam')
  const band=M.surface('#383532',.503,.09,'hide')
  // The twin arms pass through two actual openings on the 29 mm pitch.
  const hook:Vec[]=[[-.0145,.015,-.114],[-.0145,0,-.114],[-.0145,0,.04],[-.0145,.019,.045],[.0145,.019,.045],[.0145,0,.04],[.0145,0,-.114],[.0145,.015,-.114]]
  b.tube(hook,.0033,satin,12,.007,true)
  b.box([0,0,-.0915],[.054,.065,.011],gun,.003)
  for(const t of pair)K.bolt(b,[0,t*.021,-.085],.005)
  b.at([0,.0166,0],-.24,()=>{
   for(const s of pair)b.at([s*.092,-.155,0],s*angle,()=>{
    b.sphere([0,0,.003],[.043,.058,.024],lip,20,10)
    b.sphere([0,0,.018],[.041,.054,.02],shell,20,10)
    b.sphere([0,.002,.027],[.03,.043,.014],jacket,16,8)
    b.sphere([0,0,-.011],[.034,.053,.016],M.micfoam,16,8)
    const seal:Vec[]=[]
    for(let k=0;k<=24;k++)seal.push([.033*Math.cos(k*TAU/24),.047*Math.sin(k*TAU/24),-.022])
    b.tube(seal,.011,band,8)
    b.cylinder([0,.006,.038],[0,.006,.045],.009,gun,12)
    for(const t of pair){
     b.tube([[t*.024,.091,.002],[t*.02,.056,.028],[t*.017,.026,.043],[t*.011,.003,.045],[0,.003,.045]],.0027,bright,7,.013)
     b.cylinder([t*.024,.061,.003],[t*.024,.099,.003],.0058,vulcan,10)
    }
    b.box([0,.085,.002],[.058,.032,.015],foam,.006)
   })
   for(const z of [-.018,0,.018]){
    const arc:Vec[]=[]
    for(let i=0;i<=22;i++)arc.push([.094*Math.cos(i*Math.PI/22),-.076+.076*Math.sin(i*Math.PI/22),z])
    b.tube(arc,.0105,z?band:foam,8)
   }
  },.055)
 })
}

/** Low-profile shell. The brow continues into a pitched bill. The two
 * stiffeners flow into the wall before reaching the accessory sockets. */
function helmet(b:Model,p:Vec,yaw:number){
 const shell=M.surface('#e9e3d5',.323,.076,'abs')
 const edge=M.surface('#d6d5c3',.257,.053,'fingerprint')
 const socket=M.surface('#d9d5c6',.37,.037,'consoleCream')
 b.at(p,yaw,()=>{
  const shape=(a:number,t:number):Vec=>{
   const c=Math.cos(t),u=Math.sin(a),v=Math.cos(a),lift=Math.sin(t)
   return [.105*u*c**.82,.014+.127*lift+.005*u*u*c,-.006+.118*v*c**.8]
  }
  const crown=(u:number,v:number)=>shape(TAU*u,1.556*v)
  const tip=crown(0,1)
  // Polar layup around the crown leaves no vertical seam or compressed pole.
  patch(b,shell,64,21,crown,(_,u,v)=>{
   const r=((1-v)*.181+tip[2]+.006)*shell.repeat,a=TAU*(u%1)
   return [r*Math.sin(a),r*Math.cos(a)]
  })
  b.cylinder([0,tip[1]-.0005,-.006],[0,tip[1]+.0001,-.006],tip[2]+.006,shell,24)
  const bill=(u:number,v:number,h:number):Vec=>{
   const a=TAU*u,side=Math.sin(a),front=Math.cos(a)
   const f=Math.max(front,0)
   return [side*(.105+(.009+.033*f*f)*v),.014+.005*side**2+h-v*(.0118-.005*side*side),
    -.006+front*(.118+v*(.012+.047*f*f))]
  }
  const visor=(m:M.Paint)=>([x,,z]:Vec):[number,number]=>[x*m.repeat,-z*m.repeat]
  patch(b,shell,64,4,(u,v)=>bill(u,v,0),visor(shell),true)
  patch(b,edge,64,3,(u,v)=>bill(u,v,-.0021),visor(edge))
  b.tube(Array.from({length:65},(_,i)=>bill(i/64,1,-.0006)),.0016,edge,8)
  for(const s of pair){
   // Follow the ellipsoid across the crown in a vertical section.
   const rib=(u:number,v:number):Vec=>{
    const z=(v-.5)*.191,x=s*(.028+(u-.5)*.022+.004*Math.cos(v*Math.PI))
    const radial=Math.hypot(x/.105,z/.118),a=Math.atan2(x/.105,z/.118)
    const t=Math.acos(Math.min(1,radial**(1/.81)))
    const [px,y,pz]=shape(a,t)
    const bump=.0056*(1-Math.pow(2*u-1,4))*Math.sin(v*Math.PI)**.7
    return [px,y+bump-.0004,pz]
   }
   patch(b,shell,10,22,rib,[.025*shell.repeat,.233*shell.repeat],s===1)
   b.at([.102*s,.035,-.013],s*angle,()=>{
    form(b,[0,0,.004],[.062,.034,.018],socket,.008,.003)
    form(b,[0,.017,.005],[.041,.0012,.008],cast,.003,.0005)
    form(b,[0,.0178,.005],[.033,.0007,.004],lip,.0015,.0003)
   },-.122)
   for(let i=0;i<5;i++){
    const a=angle*s+(i-2)*.127,t=.604-.025*Math.abs(i-2)
    // Each vent lip is seated on the surface rather than a tangent plane.
    patch(b,lip,4,3,(u,v)=>{
     const [x,y,z]=shape(a+(u-.5)*.085,t+(v-.5)*.061)
     return [x*1.005,y+.00039,z*1.005]
    },[.009*lip.repeat,.006*lip.repeat])
   }
  }
  b.cylinder([0,.022,-.117],[0,.022,-.13],.015,lip,24)
  b.cylinder([0,.022,-.127],[0,.022,-.136],.012,vulcan,24)
 })
}
