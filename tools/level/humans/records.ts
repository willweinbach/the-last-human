/** The night desk and the director's print station. Positive local Z always
 * points to the listener. Instruments are placed at the site focus heights. */
import type {Model} from '../geometry.ts'
import {stations,type Vec} from '../../../shared/site.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {meter,station,patch,ledOrange,handle} from '../instrument.ts'
import {Z,O,X,TAU,bezier} from '../frame.ts'
import {domeScrew} from '../wayplates.ts'
import {desk,top,gunmetal,flax,blue,felt,chair} from './furniture.ts'
import {telephone,mic} from './voice.ts'
import {display,keyboard,mouse,lamp} from './terminal.ts'
import {paper,note,coffee,kraft,pen,stack,pencilCup,green,credentials,print,form,souvenir,coral} from './traces.ts'
import {printer} from './printer.ts'
import {fabric} from './shape.ts'
import {triangulate} from '../formed.ts'
import {Vector2} from 'three'
import {bezel,push,lightSlot} from './switches.ts'

const bakelite=M.surface('#302826',.421,.16,'varnish')
const deck=M.surface('#a3a39a',.399,.579,'swirls')
const rim=M.surface('#bebcb6',.337,.76,'aluminum')
const oxide=M.surface('#402720',.34,.15,'magneticOxide')
const amber=M.surface('#bb702e',.477,.184,'enamel')
const cork=M.surface('#eae5dc',.824,.01,'officeCork')

/** Construct each punched window as a single loop. Root and shoulder
 * tangents meet the circular lands, and the front and back skins share
 * the exact vertices of the rolled cut wall. Angles run from +Y. */
function flange(b:Model,z:number,front:boolean,alloy:M.Paint){
 const t=front?.0034:.0027,inner=.106,hub=.049,sweep=TAU/3
 const web=16,gap=48,n=web+gap
 const uv=([x,y]:Vec):[number,number]=>[.5+x/.236,.5-y/.236]
 const polar=(r:number,a:number,h:number):Vec=>[r*Math.sin(a),r*Math.cos(a),h]
 // Cubics in radius and half-angle. The web is narrowest at midspan.
 const rows=[
  ...bezier([hub,.635,0],[hub,.466,0],[.054,.344,0],[.061,.302,0],14),
  ...bezier([.061,.302,0],[.071,.242,0],[.086,.202,0],[.096,.196,0],7).slice(1),
  // The final tangent interval spans two samples so the skin triangles
  // retain distinct half-float texture coordinates at the outer land.
  ...bezier([.096,.196,0],[.103,.1918,0],[inner,.201,0],[inner,.271,0],14).slice(1).filter((_,i)=>i!==12)
 ]
 const m=rows.length-1,root=rows[0][1],tip=rows[m][1]
 const arc=(i:number,width:number)=>i<=web?(2*i/web-1)*width:width+(sweep-2*width)*(i-web)/gap
 const edge=[[0,.117],[.13,.1176],[.31,.1179],[.72,.1179],[.91,.1175],[1,.117]]
 fabric(b,n*3,edge.length-1,(u,v)=>{
  const [d,r]=edge[Math.round(v*(edge.length-1))]
  return polar(r,u*TAU,z+d*t)
 },rim,true,true)
 fabric(b,n*3,1,(u,v)=>polar(.020,u*TAU,z+v*t),M.darkSteel,true)
 for(let k=0;k<3;k++){
  const a=k*sweep
  for(const back of [false,true]){
   const h=z+(back?0:t)
   const land=back?rim:alloy
   fabric(b,n,1,(u,v)=>{
    const i=Math.round(u*n)
    return polar(.020+(hub-.020)*v,a+(v?arc(i,root):(i-web/2)*sweep/n),h)
   },land,false,back,uv)
   fabric(b,n,1,(u,v)=>{
    const i=Math.round(u*n)
    return polar(inner+(.117-inner)*v,a+(v?(i-web/2)*sweep/n:arc(i,tip)),h)
   },land,false,back,uv)
   const spoke=(u:number,v:number)=>{
    const [r,w]=rows[Math.round(v*m)]
    const s=2*u-1
    const radius=r+.23*(hub+(inner-hub)*v-r)*(1-s*s)
    return polar(radius,a+s*w,h)
   }
   if(!front||back)fabric(b,web,m,spoke,land,false,back,uv)
   else{
    // Press the bead out of the face itself. A separate tube embedded in
    // a coarse fan left dark teeth between the irradiance samples.
    const count=72
    const die=[[-.00479,0],[-.00179,0],[-.0009,0],[-.00068,.00014],
     [-.00046,.00061],[-.00023,.00084],[0,.0009],[.00023,.00084],
     [.00046,.00061],[.00068,.00014],[.0009,0],[.00179,0],[.00479,0]]
    const ring=(i:number,j:number):Vec=>{
     const [offset,dz]=die[j]
     const theta=i*TAU/count
     const x=(.0093+offset)*Math.sin(theta),y=.078+(.021+offset)*Math.cos(theta)
     return [x*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-x*Math.sin(a),h+dz]
    }
    // Explicit 1 and 4 mm lands on either side carry light across the
    // stamped ridge. Match the untouched web, including all punched edges.
    fabric(b,count,die.length-1,(u,v)=>ring(Math.round(u*count)%count,Math.round(v*(die.length-1))),land,true,false,uv)
    const border:Vec[]=[]
    for(let j=0;j<m;j++)border.push(spoke(0,j/m))
    for(let i=0;i<web;i++)border.push(spoke(i/web,1))
    for(let j=m;j>0;j--)border.push(spoke(1,j/m))
    for(let i=web;i>0;i--)border.push(spoke(i/web,0))
    const hole=Array.from({length:count},(_,i)=>ring(i,die.length-1))
    const xy=([x,y]:Vec)=>new Vector2(x,y)
    const faces=triangulate(border.map(xy),[hole.map(xy)])
    const {s,style}=b.patchData(land)
    const [u0,v0,du,dv]=land.uv??[0,0,1,1]
    const put=(p:Vec)=>{
     const [u,v]=uv(p)
     s.put(b.frame.world(p),b.frame.axis(Z),u0+u*du,v0+v*dv,style)
    }
    s.reserve(border.length+2*count+1,(faces.length+count)*3)
    const base=s.vertices
    border.forEach(put);hole.forEach(put)
    for(const [a,b,c] of faces)s.tri(base+a,base+b,base+c)
    const center=s.vertices
    put(polar(.078,a,h))
    for(let i=0;i<count;i++)put(ring(i,0))
    for(let i=0;i<count;i++)s.tri(center,center+1+(i+1)%count,center+1+i)
   }
  }
  const hole:Vec[]=[]
  for(const [r,w] of rows)hole.push(polar(r,a+w,z))
  for(let j=1;j<gap;j++)hole.push(polar(inner,a+arc(web+j,tip),z))
  for(let j=m;j>=0;j--)hole.push(polar(rows[j][0],a+sweep-rows[j][1],z))
  for(let j=gap-1;j>=1;j--)hole.push(polar(hub,a+arc(web+j,root),z))
  const length=hole.length
  // A quarter-millimetre corner roll catches a continuous moving highlight
  // right around the opening, without a separate bead laid over the metal.
  const lip=[[0,0],[.00021,.00009],[.0003,.0003],[.0003,t-.0003],[.00021,t-.00009],[0,t]]
  fabric(b,length,lip.length-1,(u,v)=>{
   const i=Math.round(u*length)%length,[x,y]=hole[i]
   const [ax,ay]=hole[(i-1+length)%length],[bx,by]=hole[(i+1)%length]
   const from=Math.atan2(y-ay,x-ax),to=Math.atan2(by-y,bx-x)
   const dx=Math.sin(from)+Math.sin(to),dy=-Math.cos(from)-Math.cos(to)
   const [dr,dz]=lip[Math.round(v*(lip.length-1))],d=dr/Math.hypot(dx,dy)
   return [x+dx*d,y+dy*d,z+dz]
  },rim,true)
  if(front)b.at(O,0,()=>{
   // Retained pivot screw at the root of the stamped web.
   b.cylinder([0,.038,z+t],[0,.038,z+t+.0011],.005,M.darkSteel,32)
   domeScrew(b,[0,.038,z+t+.0011],.0033,.677*k)
   if(k===0){
    b.box([0,.107,z+t+.00031],[.0115,.015,.00052],M.amber)
    b.face([0,.106,z+t+.00068],.008,.008,M.tint(M.tape,'#eb8f32'))
   }
  },0,-k*TAU/3)
 }
}

/** One turned and slotted alloy keeper. The driver recess shares its
 * boundary with the brushed face and seats in a dark stamped cup. */
function keeper(b:Model){
 const face=.05612
 const slot=(u:number,r:number,z:number):Vec=>{
  const i=Math.round(u*96),j=i%48,s=i>=48&&i<96?-1:1
  if(j>=7&&j<=41)return [s*.0081*(1-2*(j-7)/34),s*r,z]
  const a=(j<7?j:j-34)*Math.PI/14
  return [s*((j<7?.0081:-.0081)+r*Math.cos(a)),s*r*Math.sin(a),z]
 }
 const circle=(u:number,r:number,z:number):Vec=>[r*Math.cos(TAU*u),r*Math.sin(TAU*u),z]
 const arc=[[.01332,.05492],[.01332,.05554],[.01318,.05589],[.01286,.05608],[.01264,face]]
 fabric(b,96,arc.length-1,(u,v)=>{
  const [r,z]=arc[Math.round(v*(arc.length-1))]
  return circle(u,r,z)
 },rim,true)
 fabric(b,96,1,(u,v)=>v?slot(u,.00162,face):circle(u,.01264,face),M.spun,true,false,
  ([x,y])=>[.5+x/.02664,.5-y/.02664])
 const bore=[[.00162,face],[.0014,.05602],[.00131,.05588],[.00131,.05518]]
 fabric(b,96,bore.length-1,(u,v)=>{
  const [r,z]=bore[Math.round(v*(bore.length-1))]
  return slot(u,r,z)
 },M.darkSteel,true)
 b.disc([0,0,.05518],Z,.0122,M.rubber,48)
}

function reel(b:Model,x:number,y:number,r:number,offset:number){
 b.at([x,y,.004],0,()=>{
  b.cylinder([0,0,-.004],[0,0,.011],.037,M.rubber,64)
  b.cylinder([0,0,.006],[0,0,.033],.021,M.patina,64)
  b.act(O,{type:'station',id:'call',part:'spool',packRadius:r},()=>b.at(O,0,()=>{
   const alloy=M.spun
   flange(b,.0114,false,alloy)
   b.cylinder([0,0,.0137],[0,0,.0278],.046,M.darkSteel,96)
   const wind=192
   fabric(b,wind,1,(u,v)=>[r*Math.cos(TAU*u),r*Math.sin(TAU*u),.017+.00635*v],oxide,true)
   fabric(b,wind,1,(u,v)=>{
    const radius=r-(r-.043)*v
    return [radius*Math.cos(TAU*u),radius*Math.sin(TAU*u),.017]
   },oxide,true,true)
   // Wound edge of the 6.35 mm recording layer. Sample concentric
   // oxide windings on their own annulus, with a slight unevenness across the pack.
   const u=r/.36,v=r/.2025
   const pack=M.portion(M.area('oxideWind','#82503a',.467,.108),.5-u,.5-v,2*u,2*v)
   fabric(b,wind,9,(u,v)=>{
    const radius=r-(r-.043)*v
    return [radius*Math.cos(TAU*u),radius*Math.sin(TAU*u),.02335+.00012*Math.sin(Math.PI*v)*Math.sin(22*v+2*Math.sin(TAU*u))]
   },pack,true,false,([x,y])=>[.5+x/(2*r),.5-y/(2*r)])
   flange(b,.0276,true,alloy)
   b.lathe([0,0,.031],[0,0,.036],[[0,.031],[.11,.03165],[.27,.032],[.61,.0316],[.84,.0308],[1,.029]],gunmetal,96)
   b.lathe([0,0,.035],[0,0,.055],[[0,.023],[.16,.02483],[.28,.025],[.73,.022],[.88,.02021],[.96,.01858],[1,.017]],bakelite,96)
   for(let j=0;j<16;j++)b.at(O,0,()=>{
    b.cylinder([0,.02455,.04],[0,.02187,.049],.00118,M.rubber,10)
   },0,j*TAU/16)
   keeper(b)
  },0,offset))
 })
}

/** The reel packs are 6.35 mm wide. Each run is tangent to both of its
 * guides. Keep the tape behind the retaining flanges and outside the screen. */
function tapeRun(b:Model){
 const path:Vec[]=[]
 for(const s of [-1,1]){
  const side:Vec[]=[]
  const r=s<0?.093:.077
  const angle=Math.acos((r-.0164)/Math.hypot(.093,.14))-Math.atan2(.14,.093)
  const point=(x:number,y:number,rad:number,t:number):Vec=>[s*(x+Math.cos(t)*rad),y+Math.sin(t)*rad,.024175]
  // Lead the tape a few millimetres under the
  // adjoining wrap. Even at mid-chord the rotating pack contacts the run.
  for(let i=4;i>=0;i--)side.push(point(.354,.037,r-.000115*(i/4)**2,angle+.016*i))
  for(let i=0;i<=36;i++)side.push(point(.447,-.103,.0164,angle-(Math.PI/2+angle)*i/36))
  for(let i=0;i<=32;i++)side.push(point(.259,-.1358,.0164,Math.PI/2+i*Math.PI/64))
  for(let i=0;i<=32;i++)side.push(point(.2305,-.1495,.0121,-i*Math.PI/64))
  path.push(...(s<0?side:side.reverse()))
  b.cylinder([s*.2305,-.1495,-.019],[s*.2305,-.1495,.031],.012066,M.rubber,64)
  b.cylinder([s*.2305,-.1495,.031],[s*.2305,-.1495,.034],.01336,rim,64)
  domeScrew(b,[s*.2305,-.1495,.034],.0028,s*.714)
  for(const i of [-1,1]){
   const x=s*.353+i*.024
   b.box([x,-.126,.019],[.019,.013,.016],rim,.002)
   b.box([x,-.121928,.024],[.01,.005,.007],bakelite,.001)
  }
 }
 // A 54 micron edge is visible in the front view. Give the ribbon
 // four faces, all sharing the same turns and the full 6.35 mm width.
 const end=path.length-1
 const tape=(u:number,d:number,w:number):Vec=>{
  const j=Math.round(u*end),[x,y,z]=path[j]
  const [ax,ay]=path[Math.max(0,j-1)],[bx,by]=path[Math.min(end,j+1)]
  const a=Math.atan2(y-ay,x-ax),c=Math.atan2(by-y,bx-x)
  const dx=Math.sin(a)+Math.sin(c),dy=Math.cos(a)+Math.cos(c)
  const scale=.000027*d/Math.hypot(dx,dy)
  return [x-dx*scale,y+dy*scale,z+w*.003175]
 }
 // Restart the millimetre-scale texture coordinates below the meter.
 // This prevents quantization of the short guide arcs in half precision.
 for(const q of [-1,1])for(const side of [0,1]){
  const count=path.length/2-side
  const local=(u:number)=>side?1-u*count/end:u*count/end
  fabric(b,count,1,(u,v)=>tape(local(u),q,2*v-1),oxide,false,(q>0)!==!!side)
  fabric(b,count,1,(u,v)=>tape(local(u),2*v-1,q),M.tint(oxide,'#996945'),false,(q<0)!==!!side)
 }
}
/** Thumb flutes are moulded into the perimeter. They die out at both
 * ends of the skirt so no separate ribs jut through the escutcheon. */
function transportDial(b:Model,x:number,angle:number){
 b.at([x,-.195,.012],0,()=>{
  b.lathe([0,0,-.00112],[0,0,.00544],
   [[0,.0341],[.18,.03495],[.35,.0351],[.74,.03481],[.94,.0341],[1,.0334]],M.rubber,72)
  b.cylinder([0,0,.0051],[0,0,.00634],.0288,M.iron,64)
  const rows=[[.00591,.0292,0],[.00714,.03018,0],[.00889,.03082,0],
   [.0102,.03095,.51],[.0117,.031,1],[.0205,.031,1],[.0219,.03092,.58],
   [.02281,.03055,0],[.02466,.02963,0],[.02604,.02792,0],[.02658,.026,0]]
  const n=144
  fabric(b,n,rows.length-1,(u,v)=>{
   const [z,r,a]=rows[Math.round(v*(rows.length-1))]
   const d=r-.00115*a*(.5-.5*Math.cos(18*u*TAU))**2
   return [d*Math.cos(TAU*u),d*Math.sin(TAU*u),z]
  },bakelite,true)
  b.disc([0,0,.02658],Z,.026,bakelite,n)
  push(b,[0,.0176,.02667],[.0024,.0134,.00039],.00111,.00016,M.ivory,{sides:4,rolls:2})
 },0,angle)
}

function transportLamp(b:Model,x:number,lens:M.Paint){
 b.at([x,.177,-.016],0,()=>{
  b.lathe([0,0,-.002],[0,0,.006],[[0,.00835],[.22,.00892],[.59,.00865],[.9,.00778],[1,.00719]],M.ferrule,44)
  b.cylinder([0,0,.0059],[0,0,.00796],.00723,M.abs,44)
  b.lathe([0,0,.00781],[0,0,.01117],[[0,.00639],[.41,.00586],[.72,.0047],[.94,.00267],[1,.00075]],lens,44)
 })
}

function voiceDeck(b:Model){
 const y=stations.call.p[1]
 b.at([0,y,0],0,()=>{
  b.block([0,-.035,-.209],[1.065,.48,.332],bakelite,.013)
  b.box([0,-.034,-.048],[1.034,.464,.028],gunmetal,.008)
  b.box([0,-.034,-.026],[1.006,.456,.019],deck,.006)
  for(const s of [-1,1]){
   const x=s*.529
   b.box([x,-.034,-.179],[.035,.477,.369],M.oak,.005)
   b.box([x,-.035,.008],[.031,.474,.011],rim,.004)
   handle(b,[x,-.025,.012],.272,.0087,bakelite)
   for(const t of [-1,1]){
    const a=x*.818,z=-.19+t*.123
    b.cylinder([a,-.307,z],[a,-.265,z],.031,M.rubber,14)
    b.cylinder([a,-.298,z],[a,-.28,z],.032,M.ferrule,14,false)
    domeScrew(b,[x,.147*t-.034,.014],.0055,t*.67)
   }
   b.box([s*.354,.031,-.009],[.269,.301,.017],M.iron,.006)
   b.disc([s*.354,.037,.0008],Z,.125,M.abs,192)
   reel(b,s*.354,.037,s===-1?.093:.077,s===1?.83:.24)
   for(const t of [-1,1]){
    const a=s*.353+t*.094
    const guideY=t===s?-.103:-.1358
    b.cylinder([a,guideY,-.004],[a,guideY,.031],.016366,M.rubber,80)
    b.cylinder([a,guideY,.031],[a,guideY,.035],.0174,rim,80)
    domeScrew(b,[a,guideY,.035],.0036,t*s*.51)
    b.box([s*.356+t*.031,-.124,-.008],[.038,.038,.031],M.iron,.004)
   }
   b.box([s*.353,-.144,.012],[.098,.026,.037],bakelite,.004)
   push(b,[s*.353,-.144,.03062],[.081,.016,.00076],.00247,.00031,rim,{sides:5,rolls:3})
   b.text([s*.353,-.144,.03106],.058,.006,s<0?'RECORD':'REPRO',K.char,'micro')
   b.box([s*.353,-.202,-.014],[.256,.082,.008],M.iron,.002)
   b.face([s*.353,-.202,-.009],.251,.077,M.meshWire)
   for(let j=0;j<7;j++)b.box([s*.353,-.231+j*.01,-.006],[.249,.003,.009],gunmetal,.001)
  }
  tapeRun(b)
  b.box([0,.008,.002],[.439,.292,.044],M.lacquer,.008)
  meter(b,[0,.008,.024],.381,'call',1.28)
  b.light([0,.019,.057],Z,'#ffcd91',.67,[.341,.193],1.13,'read',X)
  b.box([0,-.194,-.003],[.419,.104,.028],gunmetal,.003)
  for(const s of [-1,1]){
   transportDial(b,s*.159,-s*.52)
   b.text([s*.159,-.154,.01106],.061,.007,s<0?'MONITOR':'SHUTTLE',K.one,'micro')
   transportLamp(b,s*.204,s===1?M.pilot:ledOrange)
  }
  const keys=['REW','STOP','PLAY','FWD','REC']
  for(const [i,text] of keys.entries()){
   const x=(i-2)*.043
   bezel(b,[x,-.193,.015],[.041,.056,.009],.0062,.00138,6)
   b.box([x,-.193,.0137],[.025,.037,.0064],M.rubber)
   const tone=i===2?amber:i===4?M.seal:flax
   push(b,[x,-.193,.024],[.037,.052,.017],.00472,.00251,M.surface(tone.color,.474,.02,'keycap'),{
    sides:8,rolls:6,draft:.00059,holes:[lightSlot(.014,.016,.004,i===2?ledOrange:undefined)]
   })
   b.text([x,-.201,.03256],.026,.007,text,i===4?K.one:K.char,'micro')
  }
  // Recessed rack rear, with locking terminations and cable boots.
  b.at([0,-.018,-.377],Math.PI,()=>{
   b.box(O,[1.014,.399,.009],gunmetal,.003)
   K.grille(b,[.208,.039,.008],.428,.191)
   for(let j=0;j<5;j++){
    const x=-.397+j*.09
    patch(b,[x,-.096,.005],j<3,.012)
    if(j<3)b.cable(bezier([x,-.096,.087],[x,-.174,.166],[x+.07,-.356,.149],[x+.09,-.409,.004],12),.0056,M.rubber,7)
   }
  })
  K.rivets(b,[0,-.034,-.016],.987,.433,.0048)
 })
}

/** Folding sound baffles carry the dispatcher's own notes directly beside
 * the operator line, unobstructed by the screen or its spill light. */
function wings(b:Model){
 for(const s of [-1,1]){
  b.at([s*.805,0,-.112],-s*.192,()=>{
   b.block([0,1.083,-.024],[.478,.638,.04],gunmetal,.006)
   // Bookmatched panels cut from separate portions of a 1.16 m cork sheet.
   // Keep the manufactured edges and every bevel in the interior of the scan.
   b.box([0,1.083,-.009],[.464,.618,.018],{...cork,centerUV:[s<0?.25:.75,.5]},.003)
   for(const side of [-1,1])b.box([side*.173,top+.011,-.057],[.062,.022,.159],M.patina,.003)
   if(s<0){
    note(b,[.007,1.167,0],.369,.302,M.portion(M.photograph('juneArt','#f5eee2',.734,.014),.151,0,.698,1),-.037)
    note(b,[-.084,.921,0],.182,.139,M.portion(M.photograph('longNote','#fffcee',.713,.015),.168,.05,.664,.9),.074,true)
    note(b,[.124,.942,0],.138,.182,form(1),-.08,true)
   }else{
    note(b,[.032,1.218,0],.222,.174,M.portion(M.photograph('heldNote','#ffefeb',.714,.016),.14,0,.72,1),.076,true)
    note(b,[-.11,.968,0],.161,.217,form(2),-.047,true)
    b.box([.121,.954,.015],[.163,.176,.032],gunmetal,.006)
    b.face([.121,.954,.032],.148,.161,M.vent)
    for(let j=0;j<12;j++)b.box([.12,.89+.012*j,.033],[.145,.003,.005],M.darkSteel)
    b.disc([.12,.954,.036],Z,.033,M.rubber,14)
    b.disc([.12,.954,.037],Z,.028,M.meshWire,14)
   }
  })
 }
}
export function recording(b:Model){
 station(b,'call',()=>{
  desk(b,2.82,false,1,.128)
  voiceDeck(b)
  wings(b)
  lamp(b,[-1.204,top,-.148],.602,M.ochre,6.1,true)
  telephone(b,[-.779,top,.169],.016,true,true)
  keyboard(b,[-.086,top,.353],.025,false)
  mouse(b,[.219,top,.359],-.054,true,1,true)
  coffee(b,[.563,top,.34],-.74)
  mic(b,[.884,top,.288],-.205,false,true)
  stack(b,[1.176,top,.191],-.152,3,.012)
  pen(b,[1.223,top+.015,.214],.287)
  pencilCup(b,[1.211,top,-.086])
  credentials(b,[-1.267,top,.384],-.392)
 })
 b.part('041 / swivel',()=>b.at([-10.1,0,6.5],Math.PI/2,()=>{
  chair(b,[1.14,0,1.183],Math.PI+.506,1,felt)
 }))
}

function printStand(b:Model){
 const y=stations.order.p[1]
 b.box([0,top+.013,-.061],[.363,.025,.244],gunmetal,.005)
 b.box([0,.869,-.112],[.088,.197,.052],M.darkSteel,.005)
 b.cylinder([-.137,.98,-.06],[.137,.98,-.06],.023,M.ferrule,14)
 b.box([0,.967,-.071],[.097,.059,.126],gunmetal,.005)
 b.at([0,y,0],0,()=>{
  b.box([0,0,-.022],[.333,.449,.029],blue,.007)
  b.box([0,0,-.007],[.319,.435,.004],kraft,.002)
  b.box([0,0,-.004],[.293,.403,.003],paper,.001)
  fabric(b,10,12,(u,v)=>[(u-.5)*.286,(v-.5)*.394,
   -.00177+.00052*Math.sin(10*u+4*v)+.00123*Math.exp(-Math.abs(v-.36)*76)+.0042*Math.max(0,(u+v-1.82)*5.5)**2
  ],print('order041'))
  b.box([0,-.215,.009],[.328,.009,.04],M.ferrule,.002)
  b.box([0,-.211,.027],[.308,.012,.005],gunmetal,.002)
  b.box([0,.199,.003],[.142,.024,.014],M.darkSteel,.004)
  b.cylinder([-.074,.202,.014],[.074,.202,.014],.008,M.ferrule,15)
  b.tube([[-.054,.202,.014],[-.053,.171,.008],[.053,.171,.008],[.054,.202,.014]],.0027,M.ferrule,7,.007)
  for(const s of [-1,1])domeScrew(b,[s*.062,.196,.011],.003)
 },-.457)
}

export function order(b:Model){
 station(b,'order',()=>{
  desk(b,2.94,false,-1,.197)
  printStand(b)
  display(b,[.548,1.053,.007],-.25,.52,'order')
  printer(b,[-.926,top,-.091],.068)
  lamp(b,[-.433,top,-.154],.756,green,5.72,true)
  pencilCup(b,[-.518,top,.13])
  keyboard(b,[.585,top,.343],-.074,true)
  mouse(b,[.971,top,.36],-.213,true,2,true)
  stack(b,[-.092,top,.325],.078,2,.022,.205,.281,gunmetal)
  pen(b,[-.037,top+.026,.34],.493)
  stack(b,[-.375,top,.341],-.135,0,.006)
  souvenir(b,[1.138,top,-.045],-.317)
  coffee(b,[1.234,top,.245],.812,coral,.042)
  credentials(b,[-1.238,top,.383],-.113)
 })
 b.part('director / swivel',()=>chair(b,[-16.85,0,9.097],-.593,3))
}
