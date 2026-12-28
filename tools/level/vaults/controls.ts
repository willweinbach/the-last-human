import {stations,type Vec} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,Z,TAU} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import * as I from '../instrument.ts'
import {bush,ring,rebate,enamel,nickel,slate,coal,blue,sides,pin,plum,indigo,grip,oxidized,skin} from './common.ts'
import {elbows,form} from './fabrication.ts'
import {turned} from '../optics/shop.ts'
import {faceFit} from './faces.ts'
import {recordFields,pulseSymbols,pulses} from '../../../shared/story/evidence.ts'

export type Writer='recorder'|'cradle'

/** Bent round bar on a pair of flanged sockets. The bore ends at the
 * same circle as the uncapped bar. All socket profiles are in mm. */
function guard(b:Model,x:number){
 const n=28
 for(const y of [.966,1.058])b.at([x,y,0],0,()=>{
  turned(b,[[7.68,23],[8.1,23.37],[8.1,24.28],[7.64,24.65]],n,grip)
  turned(b,[[7.64,24.65],[7.64,28.62],[7.38,29.25],[6.84,29.45],[6.22,29.45]],n,M.darkSteel)
  turned(b,[[6.22,29.45],[6,29.85],[5.58,30],[5.2,29.7]],n,grip)
 },Math.PI/2)
 const path:Vec[]=[[x,.966,.0297],[x,.966,.058],[x,1.058,.058],[x,1.058,.0297]]
 b.tube(elbows(path,.014,12),.0052,nickel,n)
}

/** A chrome shoulder and two compressed seals retain the coloured pilot.
 * The meridians meet at the same radius and height in millimetres.
 * Local +Y points towards the operator. */
function indicator(b:Model,tint:string,lamp:M.Paint){
 const n=72
 turned(b,[[46.4,23],[46.85,23.17],[47,23.58],[47,24.55],
  [46.74,25.25],[44.8,27.6],[44.3,27.93],[43.76,28]],n,nickel)
 turned(b,[[43.76,28],[43.64,28.65],[43.1,29.06],[42,29.06],[41.28,28.56],[41.12,28]],n,grip)
 turned(b,[[41.12,28],[39.42,28],[39.13,28.13],[39,28.52],[38.98,30.55],
  [38.65,31.97],[33.26,40.47],[32.7,41.58],[32.25,42]],n,M.ferrule)
 turned(b,[[32.25,42],[32.2,42.87],[31.56,43.77],[30.38,44.2],
  [29,44.2],[27.88,43.68],[27.47,42.9],[27,42.86]],n,grip)
 turned(b,[[27,42.86],[26.86,47.72],[26.32,49.84],[25.18,51.78],
  [23.32,53.35],[22,54]],n,M.surface(tint,.237,.015,'plexi'))
 const frost={...lamp,rough:.247,metal:.018}
 turned(b,[[22,54],[20.64,54.64],[17.82,55.22],[15.47,55.38]],n,{...frost,emit:lamp.emit*.67})
 turned(b,[[15.47,55.38],[15,55.58],[14.57,55.42]],n,{...frost,emit:lamp.emit*.41})

 // The lip masks 0.43 mm of the 30 mm diffuser on each side. A shallow
 // crown uses planar UVs through the pole to keep the frost grain even.
 const r=.01457,h=.00058,R=(r*r+h*h)/(2*h)
 const {s,style}=b.patchData(frost),root=s.vertices
 s.reserve(3*n+1,15*n)
 s.put(b.frame.world([0,.056,0]),b.frame.v,.5,.28,style)
 for(let i=1;i<=3;i++){
  const a=r*i/3,y=Math.sqrt(R*R-a*a),start=s.vertices
  for(let j=0;j<n;j++){
   const x=a*Math.sin(TAU*j/n),z=a*Math.cos(TAU*j/n)
   const normal=b.frame.axis([x/R,y/R,z/R])
   s.put(b.frame.world([x,.056-R+y,z]),normal,.5+x*frost.repeat,.28+z*frost.repeat,style)
  }
  for(let j=0;j<n;j++){
   const k=start+j,l=start+(j+1)%n
   if(i===1)s.tri(root,k,l)
   else s.quad(k-n,k,l,l-n)
  }
 }
}

/** The writing deck is a field-replaceable unit shared by the two machines.
 * The keycaps are in the same order as the fields on the instrument LCD. */
export function deck(b:Model,id:Writer){
 const audit=id==='recorder',mat=audit?blue:indigo
 const body=audit?enamel:M.service
 const ink=audit?'#80d5fb':'#c6afe3'
 const signal=audit?'ratlas':'reve'
 const sx=-.165
 // Bent cassette module. The perimeter casting projects around a
 // continuous black seal, leaving a fine clearance at the service panel.
 form(b,[0,1.197,0],1.103,.77,[
  [.014,-.144],[.023,-.142],[.03,-.132],[.032,-.041],
  [.032,-.029],[.03,-.025],[.026,-.024]
 ],coal,true)
 form(b,[0,1.197,0],1.103,.77,[
  [.024,-.04],[.037,-.039],[.039,-.036],[.039,-.013],[.037,-.01],
  [.034,-.009],[.032,-.01],[.031,-.026]
 ],nickel)
 form(b,[0,1.197,0],1.103,.77,[[.031,-.028],[.031,-.012],[.03,-.011],[.026,-.011],[.025,-.023]],M.rubber)
 form(b,[0,1.197,0],1.103,.77,[[.023,-.026],[.024,-.023],[.024,-.011],[.023,-.008],[.02,-.0065]],body,true)
 form(b,[sx,1.373,0],.687,.418,[[.012,-.007],[.016,-.004],[.016,.003],[.014,.006]],mat,true)
 form(b,[sx,1.367,0],.664,.391,[[.011,.005],[.015,.011],[.015,.014],[.013,.017],[.007,.017],[.005,.008]],M.rubber)
 I.meter(b,[sx,1.367,.02],.622,id,1.25)
 for(const v of sides)for(const t of sides)domeScrew(b,[sx+v*.349,1.371+t*.209,.0062],.0047,v*t*.93)
 form(b,[.367,1.366,0],.296,.414,[[.013,-.008],[.016,-.004],[.016,.007],[.013,.0105]],mat,true)
 form(b,[.367,1.381,0],.292,.245,[[.01,.01],[.015,.012],[.015,.018],[.012,.02],[.007,.02],[.006,.01]],M.rubber)
 I.tapeSocket(b,[.367,1.374,.029],id)
 b.face([.367,1.559,.0111],.281,.034,M.obsidian)
 b.punched([.367,1.559,.014],20,2,.013,.0042,.0021,M.darkSteel,pin,8)
 for(const j of sides){
  const x=.367+j*.134
  b.box([x,1.559,.0129],[.01,.029,.005],slate,.001)
  domeScrew(b,[x,1.559,.0156],.0032,j*.39)
 }
 for(const j of sides){
  I.pilot(b,[.367+j*.117,1.188,.011],.008,j<0?I.ledOrange:M.bright(ink,2.33,signal))
  b.text([.367+j*.05,1.188,.0117],.079,.016,j<0?'WRITE':'LOCK',K.one,'micro')
 }
 form(b,[sx,1.004,0],.689,.216,[[.013,-.008],[.015,-.004],[.015,.004],[.013,.0065]],mat,true)
 b.face([sx,1.09,.00693],.633,.023,M.meshWire)
 const n=audit?recordFields.length:pulseSymbols.length
 const step=.62/n
 for(let index=0;index<n;index++){
  const x=sx+(index-(n-1)/2)*step
  const p:Vec=[x,.991,.007]
  const shape=step*.815
  // 6 mm stroke inside an actual open collar. Face and legend move
  // together. The actuator never crosses the steel opening at full throw.
  form(b,p,shape-.02,.079,[[.013,-.001],[.017,.002],[.017,.009],[.016,.012],[.012,.012],[.011,.002]],nickel,false,4)
  form(b,p,shape-.02,.079,[[.012,-.001],[.012,.009],[.011,.014],[.009,.014],[.009,.001]],M.rubber,false,4)
  // A sliding stud remains engaged with the carrier over all 6 mm.
  b.act(p,{type:'key',id,index},()=>{
   b.cylinder([x,.991,.003],[x,.991,.011],.019,M.abs,12,false)
   form(b,p,shape-.02,.079,[[.007,.001],[.007,.021],[.006,.025],[.004,.028]],M.abs,true,4)
   form(b,p,shape-.026,.073,[
    [.006,.025],[.008,.026],[.008,.034],[.007,.039],[.005,.042],[.002,.044]
   ],audit?skin:M.ivory,true,4)
   b.text([x,.986,.0519],audit?(index===4?.067:.063):.084,audit?.021:.032,audit?['NAME','TIME','ADDR','PATH','VOICE'][index]:pulseSymbols[index],K.char,audit?'wide':'number')
   b.face([x,1.017,.05156],.031,.006,M.bright(ink,1.37,signal))
  })
  b.text([x,.917,.0073],step*.82,audit?.014:.018,audit?recordFields[index].label:pulses[index],K.one,'micro')
 }
 form(b,[.365,1.003,0],.296,.217,[[.012,-.007],[.016,-.002],[.016,.007],[.014,.0115]],M.lacquer,true)
 for(const k of sides){
  const x=.365+.079*k
  form(b,[x,1.008,0],.095,.099,[
   [.015,.0115],[.0171,.0124],[.018,.0145],[.018,.020],[.0171,.0221],[.015,.023]
  ],mat,true,10)
  const pilot=k<0?M.bright(ink,1.33,signal):I.ledOrange
  b.at([x,1.012,0],0,()=>indicator(b,k<0?ink:'#ef9238',pilot),Math.PI/2)
  b.text([x,.916,.0124],.118,.018,k<0?(audit?'FILTER':'BRIDGE'):(audit?'SEAL':'FREEZE'),K.one,'label')
  for(const q of sides)guard(b,x+.053*q)
 }
 for(const t of sides){
  const x=.553*t
  for(const y of [.82,1.095,1.564])domeScrew(b,[x,y,-.0064],.008,t*6*y)
  I.handle(b,[x,1.322,-.008],.298,.011,pin)
 }
 b.box([0,.834,-.004],[1.04,.063,.032],mat,.004)
 b.face([-.43,.834,.0127],.121,.008,M.bright(ink,1.8,signal))
 b.face([.319,.834,.0127],.321,.037,M.meshWire)
 for(let k=0;k<11;k++)b.box([-.247+k*.04,.834,.013],[.023,.026,.007],M.rubber,.002)
 b.solid([0,1.185,-.045],[1.19,.859,.376])
}
// Use the measured clear aperture and sagittal height to describe the
// entire glass cap. The reflections can follow the viewpoint all the way
// to the centre, without seams at the poles or a fixed pinpoint of light.
function objective(b:Model){
 const radius=.042,sag=.0158,centre=.1453+sag
 const curvature=(radius**2+sag**2)/(2*sag)
 const circles=[0,.006,.012,.018,.024,.028,.033,.037,.04,.042]
 const n=48
 for(const [begin,end,paint] of [[0,2,M.monitor],[2,9,M.optic]] as const){
  const {s,style}=b.patchData(paint)
  const count=end-begin
  s.reserve((count+1)*n-(begin?0:n-1),6*count*n-(begin?0:3*n))
  const first=s.vertices
  for(let k:number=begin;k<=end;k++){
   const r=circles[k],a=Math.sqrt(curvature**2-r**2),p=s.vertices
   for(let j=0;j<(r?n:1);j++){
    const x=r*Math.cos(TAU*j/n),y=r*Math.sin(TAU*j/n)
    const normal=b.frame.axis([x/curvature,y/curvature,a/curvature])
    s.put(b.frame.world([x,y,centre-curvature+a]),normal,.5+x*paint.repeat,.28-y*paint.repeat,style)
   }
   if(k>begin)for(let j=0;j<n;j++){
    const i=p+j,h=p+(j+1)%n
    if(k===1)s.tri(first,i,h)
    else s.quad(i-n,i,h,h-n)
   }
  }
 }
 ring(b,[0,0,.1466],.042,.0021,grip,48,7)
 ring(b,[0,0,.15545],.027,.00083,M.lens,48)
}

export function sight(b:Model,id:Writer){
 const a=id==='recorder'
 const color=a?'#95dfef':'#d0c7fa'
 const signal=a?'ratlas':'reve'
 const p:Vec=[0,2.248,-.041]
 b.at(p,0,()=>{
  // Fixed thrust bearing. The moving fork turns about its centre
  // and carries the complete tilt axis above the pan seal.
  b.box([0,-.19,-.081],[.321,.047,.382],nickel,.008)
  b.lathe([0,-.167,0],[0,-.139,0],[
   [0,.106],[.11,.109],[.31,.109],[.44,.096],[.54,.093],[.86,.093],[1,.091]
  ],slate,48)
  b.cylinder([0,-.14,0],[0,-.137,0],.089,grip,48)
  for(const t of sides)for(const j of sides){
   b.at([.129*t,-.166,.077*j],0,()=>domeScrew(b,O,.009,t*.19+j*.63),-Math.PI/2)
  }
  b.act(O,{type:'camera',id:a?'atlas-view':'eve-view',baseAngle:stations[id].yaw},()=>{
   b.lathe([0,-.137,0],[0,-.116,0],[[0,.086],[.17,.093],[.85,.093],[1,.087]],pin,48)
   b.at([0,0,0],0,()=>form(b,O,.181,.042,[
    [.016,-.129],[.021,-.126],[.021,-.111],[.018,-.108]
   ],slate,true),-Math.PI/2)
   for(const t of sides)b.at(O,t*Math.PI/2,()=>{
    form(b,[0,-.045,0],.023,.105,[
     [.018,.098],[.022,.101],[.022,.113],[.016,.117]
    ],nickel,true,6)
    b.cylinder([0,0,.092],[0,0,.099],.034,grip,32)
    b.lathe([0,0,.113],[0,0,.129],[[0,.028],[.5,.03],[.873,.028],[1,.025]],slate,32)
    b.disc([0,0,.1292],Z,.021,faceFit(M.spun,1,1),32)
    domeScrew(b,[0,0,.1294],.009,.74*t)
    for(const y of [-.096,-.059])domeScrew(b,[0,y,.1171],.005,.23*t)
   })
   b.at(O,0,()=>{
    form(b,O,.144,.092,[
     [.013,-.091],[.02,-.086],[.022,-.078],[.022,.066],[.019,.071]
    ],a?slate:skin,true,6)
    form(b,O,.144,.092,[[.019,.069],[.021,.071],[.021,.076],[.018,.078]],grip,true)
    form(b,O,.144,.092,[
     [.019,.076],[.022,.078],[.022,.091],[.018,.097],[.014,.098]
    ],M.lacquer,true,6)
    for(const i of sides)for(const j of sides)domeScrew(b,[.076*i,.05*j,.098],.004,.36*i+j)
    b.lathe([0,0,.098],[0,0,.145],[
     [0,.061],[.056,.064],[.19,.064],[.22,.061],[.45,.058],[.56,.059],
     [.79,.059],[.85,.056],[.93,.056],[1,.054]
    ],M.darkSteel,40)
    b.lathe([0,0,.112],[0,0,.133],[[0,.058],[.12,.061],[.88,.061],[1,.058]],grip,56)
    for(let j=0;j<54;j++)b.at(O,0,()=>b.box([0,.061,.1225],[.003,.0017,.015],M.abs),0,j*Math.PI/27)
    b.cylinder([0,.06,.122],[0,.067,.122],.0042,nickel,12)
    b.at([0,.067,.122],0,()=>domeScrew(b,O,.0044,.25),-Math.PI/2)
    b.disc([0,0,.1453],Z,.051,M.obsidian,44)
    objective(b)
    b.cylinder([.073,.031,.097],[.073,.031,.1],.0072,nickel,24)
    b.disc([.073,.031,.1003],Z,.0054,M.bright(color,2.17,signal),24)
   },.223)
  })
 })
}
const insulator=M.surface('#eee7d9',.242,.077,'pearlCeramic')
function feedthrough(b:Model,u:number){
 const z=-.047
 // A ribbed porcelain body with a separate shouldered brass termination.
 b.box([u,2.408,-.065],[.081,.038,.09],M.abs,.004)
 b.cylinder([u,2.389,z],[u,2.395,z],.03,nickel,6)
 b.lathe([u,2.353,z],[u,2.39,z],[
  [0,.019],[.049,.021],[.089,.021],[.12,.023],
  [.164,.028],[.211,.0294],[.246,.029],[.292,.021],
  [.402,.021],[.452,.028],[.497,.0294],[.526,.029],[.58,.021],
  [.694,.021],[.748,.028],[.791,.0294],[.833,.029],[.871,.021],
  [.93,.021],[1,.019]
 ],insulator,28)
 b.cylinder([u,2.348,z],[u,2.354,z],.0185,M.brass,12)
 b.lathe([u,2.344,z],[u,2.348,z],[[0,.022],[.27,.024],[.75,.024],[1,.023]],oxidized,28)
 b.cylinder([u,2.342,z],[u,2.344,z],.0205,pin,28)
 for(const s of sides)domeScrew(b,[u+s*.027,2.407,-.0198],.0053,.27*s)
}
export function authority(b:Model,id:Writer){
 const audit=id==='recorder',m=audit?blue:plum
 const c=audit?'#9ee3ee':'#d3adff',k=audit?'ratlas':'reve'
 const who=audit?'atlas':'eve'
 // The moving carriage withdraws 220 mm. Recessed stops just below
 // its sweep receive the lower edges without crossing the brass fins.
 const x=.986
 form(b,[x,2.199,0],.523,.467,[
  [.013,-.372],[.018,-.367],[.022,-.349],[.022,-.121],[.02,-.11]
 ],coal,true)
 // The isolator sits behind a deep hinged viewing frame. Return the
 // section to the back pan so the front gasket bears all the way round.
 form(b,[x,2.199,0],.497,.44,[
  [.023,-.12],[.032,-.116],[.033,-.104],[.033,-.009],[.031,.005],
  [.026,.009],[.011,.009],[.009,.006],[.009,-.115]
 ],m,false,5)
 form(b,[x,2.199,0],.497,.44,[
  [.025,-.002],[.032,-.001],[.033,.005],[.032,.007],[.021,.007],[.02,-.002]
 ],M.rubber,false,4)
 for(const s of sides){
  const y=2.199+s*.151
  b.box([x-.283,y,-.013],[.018,.077,.051],nickel,.003)
  b.cylinder([x-.291,y-.041,.009],[x-.291,y+.041,.009],.009,grip,14)
  b.cylinder([x-.291,y-.033,.009],[x-.291,y+.033,.009],.01,pin,14)
  b.box([x-.281,y,.017],[.029,.059,.009],nickel,.002)
  b.box([x+.282,y,.003],[.023,.043,.076],slate,.003)
  b.box([x+.282,y,.037],[.02,.024,.021],pin,.003)
 }
 b.face([x,2.201,-.109],.542,.484,faceFit(M.busbar,.542,.484))
 rebate(b,[x,2.199,.027],.499,.442,m,.043)
 b.face([x,2.199,.03],.496,.441,M.clear)
 for(const s of sides){
  const X=x+s*.193
  b.cylinder([X,1.986,-.045],[X,2.412,-.045],.014,M.polished,32)
  const u=x+s*.122
  feedthrough(b,u)
  b.box([u,2.011,-.064],[.063,.059,.094],slate,.006)
  for(let i=0;i<5;i++)b.box([u,2.001+.007*i,-.055],[.068,.003,.08],M.brass,.0008)
  b.box([u,2.037,-.048],[.063,.008,.076],M.rubber,.0015)
  K.bolt(b,[u,2.016,-.0151],.007,pin)
  b.box([X,2.001,-.063],[.067,.026,.096],M.darkSteel,.004)
  b.box([X,2.396,-.063],[.063,.034,.096],nickel,.005)
  for(const yy of [2.011,2.382])b.cylinder([X,yy-.003,-.045],[X,yy+.003,-.045],.023,grip,24)

 }
 const center:Vec=[x,2.297,-.041]
 b.act(center,{type:'uplink',id:who},()=>{
  form(b,center,.317,.048,[[.01,-.026],[.014,-.023],[.014,.021],[.012,.025],[.01,.026]],m,true)
  b.box([x,2.297,-.012],[.301,.037,.014],grip,.002)
  b.face([x,2.297,-.00457],.144,.009,M.bright(c,2.74,k))
  for(const s of sides){
   const X=x+s*.193
   bush(b,[X,2.291,-.045],.102,.027,nickel)
   for(const t of sides){
    bush(b,[X,2.291+t*.054,-.045],.006,.025,grip)
    bush(b,[X,2.291+t*.046,-.045],.004,.0288,slate)
   }
   b.box([x+s*.122,2.315,-.047],[.059,.037,.084],oxidized,.007)
   b.cylinder([x+s*.122,2.333,-.047],[x+s*.122,2.34,-.047],.024,M.brass,28)
   b.cylinder([x+s*.122,2.34,-.047],[x+s*.122,2.342,-.047],.0205,pin,28)
   K.bolt(b,[x+s*.122,2.319,-.005],.011,pin)
  }
 })
}
