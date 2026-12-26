import {type Vec} from '../../../shared/site.ts'
import {type Model} from '../geometry.ts'
import * as M from '../material.ts'
import * as K from '../sitekit.ts'
import {O,X,Z,nY,TAU,basis,offset,two,sub,unit,bezier} from '../frame.ts'
import {form,flex} from './fabrication.ts'
import {domeScrew} from '../wayplates.ts'
import * as I from '../instrument.ts'
import {cleat,nickel,slate,coal,blue,sides,pin,grip,skin,plinth,paper,paperEdge} from './common.ts'

const tobacco=M.surface('#986646',.497,.047,'hide')
const hide=M.surface('#663c2b',.532,.012,'hide')
const file=M.surface('#edc895',.908,.012,'paper')
const blueBiro=M.surface('#245cac',.377,.08,'abs')
const stampRed=M.surface('#883227',.597,.02,'pigment')
const ink='#283039'

// The record and release are separate sheets. A small lift near the
// binding and curled free corners let the underlying stock show along
// the edges. Both sides and all four cut edges share the same contour.
function leaf(b:Model,release:boolean){
 const w=release?.171:.219,h=.304,x0=release?.006:0
 const stock=release?M.photograph('consentForm','#fffdfa',.911,.01)
  :M.portion(M.photograph('vaultLedger','#fffbea',.893,.014),.007,.014,.986,.769)
 const {s,style:print}=b.patchData(stock),back=b.patchData(paper).style,cut=b.patchData(paperEdge).style
 const [u0,v0,du,dv]=stock.uv??[0,0,1,1]
 const nx=20,ny=24
 const lift=(u:number,v:number)=>{
  const free=release?u:1-u
  const spine=(1-free)**9
  const thumb=release?v:1-v
  return .00002+spine*(.00052+.00023*Math.cos(8*v))+
   (.0048*thumb**9+.0026*(1-thumb)**15)*free**7+
   .00018*(1+Math.sin(5*v+2*u))*free**3
 }
 const pos=(u:number,v:number,t:number)=>b.frame.world([x0+(u-.5)*w,(v-.5)*h,lift(u,v)+t*.00022])
 s.reserve(2*(nx+1)*(ny+1)+8*(nx+ny),12*(nx*ny+nx+ny))
 for(const t of [1,0]){
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const u=i/nx,v=j/ny,k=s.vertices
   const a=(lift(u-.001,v)-lift(u+.001,v))/(.002*w)
   const c=(lift(u,v-.001)-lift(u,v+.001))/(.002*h)
   const N=b.frame.axis(unit(t?[a,c,1]:[-a,-c,-1]))
   s.put(pos(u,v,t),N,t?u0+u*du:u*w*paper.repeat,t?v0+(1-v)*dv:(1-v)*h*paper.repeat,t?print:back)
   if(i&&j){
    if(t)s.quad(k-nx-2,k-nx-1,k,k-1)
    else s.quad(k-nx-1,k-nx-2,k-1,k)
   }
  }
 }
 for(const t of [0,1])for(const vertical of [true,false]){
  const n=vertical?ny:nx
  const N=b.frame.axis(vertical?[2*t-1,0,0]:[0,2*t-1,0])
  for(let i=0;i<n;i++){
   const k=s.vertices
   for(const [d,f] of [[0,0],[1,0],[1,1],[0,1]]){
    const u=(i+d)/n
    s.put(vertical?pos(t,u,f):pos(u,t,f),N,u*4,f*.01,cut)
   }
   if(vertical===!!t)s.quad(k,k+1,k+2,k+3)
   else s.quad(k+1,k,k+3,k+2)
  }
 }
}
function binder(b:Model){
 // Ring binder opened at the guardian's form. Both stacks retain the uneven
 // leaves and registration tabs one can see at the foot of the stand.
 b.at([-.128,1.134,.026],0,()=>{
  form(b,[0,.015,-.073],.569,.406,[[.01,-.0245],[.014,-.022],[.015,.017],[.014,.022],[.011,.0245]],M.oak,true)
  for(const s of sides)for(const y of [-.157,.122]){
   const x=s*.143
   b.box([x,y,-.104],[.056,.055,.013],nickel,.003)
   b.cylinder([x-.032,y,-.11],[x+.032,y,-.11],.011,slate,16)
   b.cylinder([x-.034,y,-.11],[x+.034,y,-.11],.007,M.ferrule,14)
  }
  b.box([0,0,-.043],[.562,.397,.014],hide,.006)
  b.box([0,0,-.037],[.06,.391,.016],tobacco,.004)
  b.box([0,0,-.025],[.031,.351,.012],nickel,.004)
  for(const s of sides){
   const x=s*.134
   b.box([x,0,-.036],[.25,.371,.012],tobacco,.004)
   b.box([x,0,-.019],[.235,.32,.023],paperEdge,.001)
   for(let i=0;i<6;i++)b.at([x,.0009*Math.cos(3*i),-.007+i*.0013],0,()=>{
    b.box(O,[.233,.316,.00125],i===4?file:paper,.0004)
   },0,.0049*Math.sin(1.7*i))
   for(let j=0;j<5;j++){
    const y=.112-j*.055
    b.box([x+s*.129,y,-.0054*j],[.025,.046,.001],j===2?M.ochre:skin,.0004)
    b.label([x+s*.131,y,.0007-.0054*j],.011,.017,{text:String(j+2),face:'number',turn:-s*Math.PI/2,color:ink})
   }
   b.at([x,0,.00021],0,()=>leaf(b,s>0))
   b.box([x,-.183,-.014],[.213,.009,.042],hide,.003)
  }
  for(const y of [-.125,-.044,.044,.125]){
   for(const s of sides){
    const eyelet=M.surface('#ddd7c2',.569,.022,'vinyl')
    b.cylinder([s*.026,y,.00009],[s*.026,y,.00141],.0072,eyelet,24)
    b.disc([s*.026,y,.00153],Z,.0043,coal,20)
   }
   const line:Vec[]=[]
   for(let k=0;k<=20;k++){
    const f=(k/20)*Math.PI
    line.push([.026*Math.cos(f),y,-.009+.042*Math.sin(f)])
   }
   b.tube(line,.0024,pin,8)
   b.cylinder([0,y-.004,.032],[0,y+.004,.032],.0034,nickel,8)
  }
  b.box([0,-.205,-.026],[.582,.023,.093],M.darkSteel,.004)
  b.box([0,-.197,.013],[.594,.013,.028],pin,.003)
  for(const k of sides)K.bolt(b,[k*.266,-.202,.021],.008)
 },-.653)
 // The heel bears on the mat, with two shallow pivot ears at the
 // bottom of the panel. A bent rest locks into the rear stops.
 b.at([-.128,0,-.125],0,()=>{
  for(const s of sides){
   b.box([s*.167,.9125,0],[.058,.005,.323],M.rubber,.002)
   const x=.143*s
   b.box([x,.935,.156],[.046,.025,.026],slate,.003)
   b.box([x,.938,-.125],[.064,.025,.043],slate,.003)
   b.cylinder([x-.036,.947,-.125],[x+.036,.947,-.125],.0088,nickel,12)
  }
  b.at(O,0,()=>form(b,O,.421,.306,[[.017,.915],[.021,.917],[.021,.923],[.018,.927]],M.patina,true),-Math.PI/2)
  const z=.151-.122*Math.sin(.653)-.11*Math.cos(.653)
  const y=1.134+.122*Math.cos(.653)-.11*Math.sin(.653)
  b.tube([[-.143,y,z],[-.143,.947,-.125],[.143,.947,-.125],[.143,y,z]],.0085,M.ferrule,12,.022)
 })

}
/** An open date stamp, ink pad, loose pen and manila folder left on the counter. */
function stamp(b:Model){
 b.at([.449,0,.031],-.117,()=>{
  b.box([0,.013,0],[.158,.024,.091],M.lacquer,.007)
  b.box([0,.022,0],[.14,.012,.077],stampRed,.005)
  b.box([0,.028,0],[.13,.004,.067],M.surface('#752120',.84,0,'fabric'),.002)
  for(const s of sides)b.cylinder([s*.054-.014,.019,-.046],[s*.054+.014,.019,-.046],.006,M.darkSteel,8)
  b.at([0,.057,-.067],0,()=>{
   b.box(O,[.157,.087,.014],M.lacquer,.006)
   b.face([0,0,.0074],.144,.075,M.tint(M.patina,'#736762'))
   b.face([0,0,.0079],.128,.06,M.surface('#7d4b3e',.776,.05,'residue'))
  },-.33)
 })
 b.at([.383,0,.108],.177,()=>{
  b.box([0,.005,0],[.082,.01,.038],M.rubber,.003)
  b.box([0,.015,0],[.087,.015,.043],M.oak,.002)
  b.face([0,.015,.0218],.077,.012,M.labelWhite)
  b.text([0,.015,.0222],.064,.0088,'RECEIVED',ink,'display')
  b.lathe([0,.021,0],[0,.095,0],[
   [0,.014],[.046,.0178],[.078,.018],[.12,.0169],[.18,.0141],
   [.245,.0122],[.323,.011],[.392,.0106],[.46,.011],[.53,.0125],
   [.63,.0173],[.70,.0197],[.76,.0207],[.82,.021],[.87,.0204],
   [.914,.0189],[.95,.0165],[.979,.0122],[.995,.0075],[1,.0027]
  ],M.tint(M.wood,'#603823'),40)
  b.cylinder([0,.023,0],[0,.031,0],.016,M.brass,16)
 })
 b.at([.416,-.0297,.242],-.236,()=>{
  b.cylinder([-.066,0,0],[.071,0,0],.0051,blueBiro,12)
  b.cylinder([-.076,0,0],[-.066,0,0],.001,pin,12,false,.0051)
  b.cylinder([.027,0,0],[.074,0,0],.0063,M.lacquer,12)
  b.box([.048,.006,0],[.042,.0016,.004],nickel,.0007)
  b.cylinder([.074,0,0],[.081,0,0],.0038,nickel,10)
 })
}
function folder(b:Model,p:Vec,yaw:number,h:number,label:string){
 b.at(p,yaw,()=>{
  b.box([0,.001,0],[.242,.002,.328],file,.001)
  b.box([0,h/2+.001,0],[.225,h,.315],paperEdge,.0004)
  b.box([0,h+.002,0],[.241,.002,.328],file,.001)
  b.box([-.117,h/2+.001,0],[.009,h+.003,.328],file,.001)
  b.box([-.041,.002,-.168],[.119,.002,.016],file,.001)
  b.at([0,h+.0035,-.025],0,()=>{
   b.face(O,.132,.087,M.labelWhite)
   b.text([0,.022,.0005],.111,.014,label,ink,'display')
   b.label([0,-.009,.0005],.101,.03,{text:label,color:ink,face:'barcode'})
  },-Math.PI/2)
 },0)
}
export function consent(b:Model){
 I.station(b,'consent',()=>{
  b.solid([0,.46,-.059],[1.566,.92,.858])
  plinth(b,1.448,.721,-.08,blue)
  b.box([0,.527,-.081],[1.441,.679,.711],blue,.011)
  const face=M.photograph('vaultFace','#efede9',.485,.27)
  for(let i=0;i<3;i++){
   const x=(i-1)*.472
   for(let j=0;j<2;j++){
    const y=.352+j*.33
    // Hollow sheet-metal fronts with a returned rear edge, recessed
    // dark compression pad and separately hemmed pressed face.
    const z=.3125+[0,-.001,.002,.0005,-.002,0][2*i+j]
    form(b,[x,y,.275],.443,.302,[[.009,0],[.01,.008],[.007,.016]],coal,true,3)
    form(b,[x,y,.287],.436,.296,[[.009,0],[.011,.004],[.011,.009],[.009,.011]],slate,true,3)
    form(b,[x,y,z],.432,.292,[
     [.006,-.017],[.01,-.017],[.011,-.015],[.011,-.004],
     [.0106,-.002],[.009,-.0005],[.007,0]
    ],skin,true,4,M.portion(face,[.016,.251,.63,.847,.18,.696][i+j*3],.014+(i+j*3)*.165,.113,.139))
    for(const k of sides)domeScrew(b,[x+k*.188,y-.118,z+.00035],.0055,.46+i)
    for(const a of sides)b.cylinder([x+a*.092,y-.026,z],[x+a*.092,y-.026,z+.0025],.018,M.darkSteel,20)
    b.at([x,y-.026,z+.003],0,()=>I.handle(b,O,.184,.008),0,Math.PI/2)
    I.roundKey(b,[x+.173,y+.101,z+.001],.013,nickel,0,false)
    b.face([x+.173,y+.101,z+.0125],.003,.009,coal)
   }
  }
  b.at([0,0,-.059],0,()=>{
   form(b,O,1.503,.776,[[.016,.849],[.021,.851],[.022,.855],[.022,.888],[.021,.891]],M.oak,true)
   form(b,O,1.503,.776,[[.02,.891],[.021,.893],[.021,.899],[.02,.902],[.016,.905],[.013,.906]],M.wood,true)
  },-Math.PI/2)
  b.at([0,0,-.012],0,()=>{
   form(b,O,1.391,.647,[[.014,.906],[.015,.907],[.015,.909],[.014,.91]],M.surface('#46595a',.715,.046,'hide'),true)
  },-Math.PI/2)
  for(const s of sides){
   b.box([s*.693,.9105,-.012],[.037,.004,.675],hide,.0015)
   b.box([s*.676,.9122,-.012],[.002,.0015,.656],tobacco,.0005)
  }
  b.at([0,.91,0],0,()=>{
   folder(b,[.397,0,-.008],.067,.018,'CASE 039')
   folder(b,[.415,.021,-.012],-.097,.012,'CASE 040')
   b.at([0,.036,0],0,stamp.bind(null,b))
  })
  binder(b)
  readingLamp(b)
  b.cylinder([-.577,.921,-.377],[-.577,.921,-.392],.0086,grip,16,true,.0071)
  b.cable([...flex([-.577,.921,-.39],[-.577,.921,-.428],[-.615,.966,-.517],[-.611,.817,-.517]),
   ...flex([-.611,.817,-.517],[-.604,.606,-.518],[-.539,.518,-.64],[-.5372,.518,-.538]).slice(1)],.006,M.rubber,9)
  b.box([-.61,.793,-.48],[.064,.029,.047],slate,.004)
  cleat(b,flex([-.611,.817,-.517],[-.604,.606,-.518],[-.539,.518,-.64],[-.5372,.518,-.538]).reverse(),.793,0,.006)

  b.at([0,0,-.446],Math.PI,()=>{
   b.box([0,.51,0],[1.392,.609,.025],slate,.005)
   for(const x of [-.617,0,.617])for(const y of [.252,.766])K.bolt(b,[x,y,.013],.009)
   K.outlet(b,[.517,.518,.018])
   b.box([.5372,.518,.0555],[.034,.032,.031],grip,.007)
   b.cylinder([.5372,.518,.068],[.5372,.518,.088],.012,M.rubber,9,false,.008)
   b.cylinder([.5372,.518,.087],[.5372,.518,.094],.009,grip,8)
  })
 })
}

/** A wound extension spring, captured by the off-axis pivot lugs. */
function extension(b:Model,a:Vec,z:Vec){
 const v=sub(z,a),[u,t]=basis(unit(v))
 const start=offset(a,v,.18),end=offset(a,v,.77)
 const path:Vec[]=[]
 const axis=sub(end,start),D=unit(v)
 const travel=unit([D[0],D[1],0]),radial:Vec=[-travel[1],travel[0],0]
 const tangent=unit(offset(axis,t,.0071*15*TAU))
 const contact=(p:Vec,f:number)=>two(p,radial,.0066*Math.cos(f),travel,.0066*Math.sin(f))
 for(let i=-22;i<=0;i++)path.push(contact(a,i*.206))
 const first=offset(start,u,.0071),last=offset(end,u,.0071)
 path.push(...bezier(contact(a,0),offset(contact(a,0),D,.019),offset(first,tangent,-.009),first,16).slice(1))
 for(let i=1;i<=360;i++){
  const f=i/360,A=TAU*15*f
  path.push(two(offset(start,axis,f),u,.0071*Math.cos(A),t,.0071*Math.sin(A)))
 }
 path.push(...bezier(last,offset(last,tangent,.01),offset(contact(z,0),D,-.018),contact(z,0),17).slice(1))
 for(let i=1;i<=22;i++)path.push(contact(z,i*.206))
 b.tube(path,.00168,M.ferrule,7,0,true)
 for(const p of [a,z]){
  b.cylinder(offset(p,Z,-.024),offset(p,Z,.005),.005,nickel,14)
  b.cylinder(offset(p,Z,.003),offset(p,Z,.006),.0087,nickel,18)
  b.disc(offset(p,Z,.0064),Z,.003,M.abs,6)
 }
}
/** Counterbalanced reading lamp at the back corner. */
function readingLamp(b:Model){
 const x=-.577,z=-.302
 b.cylinder([x,.91,z],[x,.932,z],.079,M.darkSteel,24)
 b.cylinder([x,.927,z],[x,.996,z],.033,nickel,20)
 const pts:Vec[]=[[x,.979,z],[x-.067,1.343,z-.064],[-.311,1.584,-.237]]
 for(let i=0;i<2;i++){
  for(const s of sides){
   const [xx,y0,z0]=pts[i],[u,v,w]=pts[i+1]
   b.cylinder([xx,y0,z0+s*.017],[u,v,w+s*.017],.0097,i?M.brass:nickel,10)
  }
  const d=sub(pts[i+1],pts[i])
  const lugs=[.102,.671].map(t=>offset(offset(pts[i],d,t),Z,.044))
  extension(b,lugs[0],lugs[1])
  const [x0,y,z0]=pts[i]
  b.cylinder([x0,y,z0-.032],[x0,y,z0+.031],.031,grip,18)
  K.bolt(b,[x0,y,z0+.031],.014,pin)
 }
 b.cylinder([-.308,1.583,-.288],[-.308,1.583,-.299],.012,M.ferrule,6)
 b.cylinder([-.308,1.583,-.299],[-.308,1.583,-.312],.009,grip,12,true,.0064)
 b.cylinder([x,.931,z-.055],[x,.94,z-.055],.011,M.ferrule,6)
 b.cylinder([x,.94,z-.055],[x,.957,z-.055],.0091,grip,14,true,.0063)
 // Leave a loop behind the swivel, clear of both sides of the hinge.
 b.cable([...flex([x,.955,z-.055],[x,.993,z-.055],[x-.025,1.006,z-.06],[x-.036,1.066,z-.07]),
  ...flex([x-.036,1.066,z-.07],[x-.062,1.208,z-.094],[x-.126,1.331,z-.136],[x-.031,1.401,z-.111]).slice(1),
  ...flex([x-.031,1.401,z-.111],[-.462,1.508,-.375],[-.308,1.583,-.384],[-.308,1.583,-.31]).slice(1)],.0058,M.rubber,12)
 b.box([-.308,1.583,-.212],[.051,.053,.152],M.darkSteel,.009)
 b.at([-.12,1.564,-.124],0,()=>{
  b.box(O,[.531,.081,.155],blue,.033)
  b.box([0,-.029,0],[.529,.039,.154],M.brass,.014)
  b.box([0,-.044,0],[.487,.017,.132],M.obsidian,.006)
  b.box([0,-.053,0],[.453,.018,.096],M.bright('#ffe2b7',4.7,'work'),.006)
  b.light([0,-.074,0],nY,'#ffe7cd',5.4,[.42,.105],1.86,'work',X)
 },-.39)
 b.solid([-.6,1.161,-.304],[.113,.47,.172])
}
