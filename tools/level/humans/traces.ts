import type {Model} from '../geometry.ts'
import {type Vec,seeded} from '../../../shared/site.ts'
import type {Plate} from '../../../shared/plates.ts'
import * as M from '../material.ts'
import {Y,Z,O,TAU,bezier,unit,sub,offset,add,len} from '../frame.ts'
import {fabric,join,mould} from './shape.ts'
import {gunmetal} from './furniture.ts'

export const paper=M.surface('#f3f0ed',.83,.01,'paper')
export const kraft=M.surface('#e6b979',.74,.017,'paper')
export const green=M.surface('#618174',.39,.094,'enamel')
export const china=M.surface('#33454b',.27,.047,'pearlCeramic')
export const coral=M.surface('#ad4f3d',.31,.063,'pearlCeramic')
export const penInk=M.surface('#203c59',.317,.081,'varnish')
const wine=M.surface('#944428',.29,.11,'varnish')
export const print=(id:Plate)=>M.photograph(id,'#f7f6ef',.674,.017)
export const form=(index:number)=>M.portion(print('deskForms'),.19375+.3125*(index%2),.008+.5*Math.floor(index/2),.3,.484)

/** A glued note bends outward from the strip. Distinct curves keep the
 * free edge out of the backing even at the oblique phone camera. */
export function note(b:Model,p:Vec,w:number,h:number,photo:M.Paint,angle:number,pinned=false,curl=.008){
 b.at(p,0,()=>{
  const sheet=(u:number,v:number):Vec=>[(u-.5)*w,(v-.5)*h,.00072+curl*((1-v)**2)*(.55+.48*u+.21*Math.cos(6*u))]
  fabric(b,6,6,sheet,photo)
  fabric(b,6,6,(u,v)=>offset(sheet(u,v),Z,-.00031),paper,false,true)
  b.tube(Array.from({length:7},(_,j)=>sheet(j/6,0)),.00019,paper,4)
  if(pinned){
   const a:Vec=[-.03*w,.442*h,.001]
   b.cylinder(a,offset(a,Z,.008),.0041,M.ferrule,8)
   b.sphere(offset(a,Z,.008),[.0063,.0063,.0048],M.amber,10,6)
  }else if(w>.13)for(const s of [-1,1])b.at([s*w*.379,h*.492,.0014],0,()=>b.box(O,[.041,.016,.00064],M.tape),.0,.089*s)
 },0,angle)
}
/** The folded spring steel bears against the short end of one packet.
 * One wire bail is folded forward. The other has been pushed behind by the
 * desk. Each wire is captured in two separate rolled hinge sleeves. */
function foldback(b:Model,p:Vec,gap:number,finish:M.Paint){
 b.at(p,0,()=>{
  const half=.009525,x=.0053,z=.0062,mid=gap/2
  b.box([0,mid,-.0058],[half*2,.015,.00039],finish,.0001)
  for(const s of [-1,1]){
   const y=mid+s*(gap*.5+.00014)
   const height=.00738-gap*.5,dz=.012
   b.at([0,y+s*height*.5,.0002],0,()=>{
    b.box(O,[half*2,.00041,Math.hypot(height,dz)],finish,.00011)
   },s*Math.atan2(height,dz))
   const v=y+s*.00104
   for(const q of [-1,1])b.cylinder([x*q,v,z],[half*q,v,z],.00117,finish,10)
   // The handle opens outside the side of the clip and curls round,
   // allowing it to fold back past the spring without cutting the packet.
   const a=v+(s>0?.0002:-.0043),e=s>0?.029:-.015
   const wire:Vec[]=[[.0058,v,z],[.01075,v,z],[.0109,v,z+s*.0035],
    [.0044,a,e-s*.011],[.0062,a,e-s*.004],[.0052,a,e-s*.0006],[.003,a,e]]
   b.tube([...wire,...wire.slice().reverse().map(([x,y,z]):Vec=>[-x,y,z])],.000535,M.ferrule,7,.0028)
  }
 })
}
export function stack(b:Model,p:Vec,yaw:number,index:number,thickness=.009,w=.205,h=.281,clip?:M.Paint){
 b.at(p,yaw,()=>{
  const sections=Math.max(1,Math.ceil(thickness/.007)),step=thickness/sections
  const overhang=clip?-.018:0
  const edge=M.photograph('foldEdges','#ffeeda',.763,.013)
  for(let k=0;k<sections;k++){
   const f=k/sections
   b.at([.0027*Math.sin(k*1.63),step*(k+.5),.0024*Math.cos(k*3.56)+(k===sections-1?overhang:0)],.021*f*Math.sin(k*4.8+index),()=>{
    b.box(O,[w,step,h],paper,.00048)
    const r=.021+((index*.243+k*.143)%1)*.83
    for(const s of [-1,1]){
     b.at([0,0,s*(h/2+.00019)],s===1?0:Math.PI,()=>b.face(O,w-.001,step-.00041,M.portion(edge,.02,r,.937,step/w*1.778)))
     b.at([s*(w/2+.00019),0,0],s*Math.PI/2,()=>b.face(O,h-.001,step-.00041,M.portion(edge,.01,r,.713,step/h*1.778)))
    }
   })
  }
  if(clip)foldback(b,[-w*.31,thickness-step,overhang-h*.5],step+.00304,clip)
  for(let j=1;j<=3;j++){
   const d=j*.00078
   b.at([d,thickness+d-.00039,overhang],.026*Math.sin(index+j*4.21),()=>{
    b.box(O,[w,.00079,h],paper)
    if(j===3){
     const page=(u:number,v:number):Vec=>{
      // A bound packet lies flat under the spring. Only the free part
      // of the rear edge can lift, with a soft return at each shoulder.
      const t=clip?Math.min(1,Math.max(0,(Math.abs(u-.18)-.141)/.16)):1
      const curl=t*t*(3-2*t)*(.0015*Math.sin(7*u)*v**9+.002*v**7)
      return [(u-.5)*w,.00104+(.006+.00088*index)*u**8*(1-v)**9+curl,
       (.5-v)*h+.0011*u**5*(1-v)**3]
     }
     fabric(b,10,10,page,form(index%4))
     fabric(b,10,10,(u,v)=>offset(page(u,v),Y,-.00019),paper,false,true)
    }
   })
  }
 })
}
/** Retractable pen at the handover. Both ends of the barrel rest on
 * the page slope. Dimensions in the turning profiles are millimetres. */
function ballpoint(b:Model,col:M.Paint){
 b.at([0,.005044,0],0,()=>{
  const turn=(rows:[number,number][],m:M.Paint,n=32,caps=false)=>{
   const start=rows[0][0],end=rows.at(-1)![0]
   b.lathe([0,0,start*.001],[0,0,end*.001],rows.map(([z,r])=>[(z-start)/(end-start),r*.001]),m,n,caps)
  }
  turn([[-66,2.43],[-65.81,2.82],[-65.49,3.04],[-65,3.12],[-61.2,3.12]],col,24,true)
  turn([[-62,3.22],[-62,4.3],[-61.85,4.71],[-61.5,4.92],[-60.9,4.96],[-49.7,4.96],[-49.4,4.82],[-49.2,4.67]],M.ferrule)
  turn([[-49.2,4.67],[-48.91,4.58],[-48.4,4.66],[-46.7,4.7],[25.5,4.7],[26,4.72]],col)
  const grip=M.surface('#75828f',.36,.78,'steel',4.6)
  for(let j=0;j<3;j++){
   const z=26+j*4
   turn([[z,4.72],[z+.14,4.86],[z+.37,4.89],[z+1.74,4.89],[z+1.9,4.83],[z+2,4.72]],grip)
   turn([[z+2,4.72],[z+4,4.72]],col)
  }
  turn([[38,4.72],[49,4.72],[49.8,4.6],[50,4.48]],col)
  turn([[50,4.48],[50.3,4.64],[50.98,4.64],[51.35,4.51],[59,2.68],[64,1.48],[64.38,1.18],[64.4,.84]],M.ferrule)
  turn([[64.27,.89],[66.77,.84],[67.75,.38]],M.patina,18,true)
  b.sphere([0,0,.0677],[.000354,.000354,.000354],M.surface('#353945',.29,.67,'chrome',12),12,7)
  b.tube(join(bezier([.0025,.0037,-.055],[.0035,.0076,-.054],[.0033,.0074,-.05],[.0033,.0074,-.046],7),
   bezier([.0033,.0074,-.046],[.0033,.0074,-.025],[.0033,.0074,-.017],[.0033,.0041,-.016],12)),.00078,M.ferrule,12)
  b.sphere([.00327,.00395,-.016],[.00107,.00116,.00123],M.ferrule,14,7)
 },.0039)
}
export function pen(b:Model,p:Vec,yaw:number,col=penInk,close=false){
 b.at(p,yaw,()=>{
  if(close)return ballpoint(b,col)
  b.cylinder([0,.0047,-.059],[0,.0047,.052],.0047,col,10)
  b.cylinder([0,.0047,.05],[0,.0047,.065],.0048,M.ferrule,10,true,.0014)
  b.cylinder([0,.0047,.064],[0,.0047,.068],.0013,M.blackInk,7)
  b.cylinder([0,.0047,-.062],[0,.0047,-.049],.005,M.ferrule,10)
  b.cylinder([0,.0047,-.066],[0,.0047,-.062],.0032,col,8)
  b.tube([[.003,.008,-.049],[.004,.011,-.046],[.004,.011,-.016],[.003,.007,-.014]],.00087,M.ferrule,5,.0026)
  for(let j=0;j<3;j++)b.cylinder([0,.0047,.026+.004*j],[0,.0047,.028+.004*j],.00491,M.darkSteel,10,false)
 })
}
/** A sharpened woodcase pencil. The point and unfinished cut cone are
 * separate from the flat lacquer facets, ridged ferrule and used eraser. */
export function pencil(b:Model,p:Vec,yaw:number,tilt=0){
 const ochre=M.surface('#dc9a2c',.421,.014,'enamel')
 const graphite=M.surface('#333336',.251,.54,'charcoal')
 const cedar=M.surface('#e1bc8b',.71,.012,'beechDesk')
 const eraser=M.surface('#bb796b',.86,.023,'rubberBoot')
 b.at(p,yaw,()=>{
  b.cylinder([0,.0001,0],[0,.0037,0],.00019,graphite,7,true,.00089)
  b.cylinder([0,.0036,0],[0,.017,0],.0008,cedar,10,false,.0034)
  fabric(b,1,12,(u,v)=>{
   const r=.00364-.00278*u
   return [r*Math.cos(TAU*v),.017-.0134*u,-r*Math.sin(TAU*v)]
  },M.photograph('derwent','#ffedcd',.731,.027),false)
  b.cylinder([0,.0169,0],[0,.151,0],.00382,ochre,6)
  for(let k=0;k<3;k++)b.at(O,TAU*k/3,()=>{
   b.box([0,.084,.00342],[.0017,.131,.00021],M.iron)
  })
  b.cylinder([0,.149,0],[0,.1618,0],.00388,M.ferrule,12)
  for(let i=0;i<4;i++)b.cylinder([0,.15+.0031*i,0],[0,.151+.0031*i,0],.00406,M.patina,10,false)
  b.lathe([0,.1615,0],[0,.167,0],[[0,.00347],[.6,.0034],[1,.00256]],eraser,10)
  b.sphere([.00049,.1662,-.00024],[.00271,.00117,.00271],eraser,10,4)
 },tilt)
}
export function pencilCup(b:Model,p:Vec){
 b.at(p,0,()=>{
  b.cylinder(O,[0,.087,0],.038,M.meshWire,20,false)
  fabric(b,20,1,(u,v)=>[.036*Math.cos(TAU*u),.088-v*.079,-.036*Math.sin(TAU*u)],M.abs,true)
  b.cylinder(O,[0,.008,0],.039,gunmetal,20)
  b.cylinder([0,.085,0],[0,.089,0],.04,M.darkSteel,20,false)
  b.tube(Array.from({length:25},(_,j):Vec=>[.038*Math.cos(j*TAU/24),.088,.038*Math.sin(j*TAU/24)]),.0022,M.ferrule,6)
  // Plant nibs on the inner floor, then incline the barrels to touch the
  // inside of the rolled lip. The gaps between leaning tips are unequal.
  const pens=[[-.152,.014],[.604,.021],[1.295,.016],[2.666,.019],[-2.87,.012]]
  pens.forEach(([a,r],j)=>b.at(O,a,()=>{
   const theta=Math.atan((.0308-r)/.080),c=Math.cos(theta),s=Math.sin(theta)
   b.at([0,.008+.068*c+.0047*s,r+.068*s-.0047*c],0,()=>{
    pen(b,O,0,[M.amber,M.navyInk,wine,M.abs,penInk][j])
   },Math.PI/2+theta)
  }))
  for(const [a,r] of [[-1.74,.018],[-.83,.021]])pencil(b,[r*Math.sin(a),.008,r*Math.cos(a)],a,Math.atan((.0319-r)/.08))
 })
}

/** The glaze continues across the handle. At each root a quarter round
 * blends the oval section into the local taper of the ceramic wall. */
function cupHandle(b:Model,glaze:M.Paint,close:boolean){
 const wall=(y:number)=>y<.065?.039+.004*(y-.0113)/.0537:.043+(y-.065)*.00072/.019
 const y0=.0753,y1=.0321,fillet=.00265
 const ends=[wall(y0)+.00525,wall(y1)+.00525]
 const steps=close?6:2
 const curve=join(
  bezier([ends[0],y0,0],[.0527,y0,0],[.0547,.07655,0],[.0588,.07655,0],steps+1),
  bezier([.0588,.07655,0],[.0689,.07655,0],[.0744,.0704,0],[.0744,.0615,0],steps*3),
  bezier([.0744,.0615,0],[.0744,.0492,0],[.0634,y1,0],[ends[1],y1,0],steps*5)
 )
 const tangent=curve.map((p,k)=>k===0?[1,0]:k===curve.length-1?[-1,0]:unit(sub(curve[k+1],curve[k-1])))
 const length=curve.length-1,pitch=steps+1
 fabric(b,close?32:12,length+pitch*2,(u,v)=>{
  const i=Math.round(v*(length+pitch*2))-pitch
  const cs=Math.cos(TAU*u),sn=Math.sin(TAU*u)
  if(i<0||i>length){
   const j=i<0?0:1,a=(steps+1-Math.abs(i-j*length))/steps*Math.PI/2
   const dr=fillet*(1-Math.sin(a))
   const y=(j?y1:y0)+(j?-1:1)*(.00588+dr)*cs,z=(.00733+dr)*sn
   const r=wall(y)
   return [Math.sqrt(r*r-z*z)+fillet*(1-Math.cos(a))-(close?.00014:.00032),y,z]
  }
  const [x,y]=curve[i],[dx,dy]=tangent[i],belly=Math.sin(Math.PI*i/length)**2
  const r=(.00588+.00056*belly)*cs
  return [x-dy*r,y+dx*r,(.00733-.00045*belly)*sn]
 },glaze,true)
}

/** One die-pressed mat. Roll both shoulders of the cork stock and keep
 * the damp arc inside the recessed seat, flush with the rest of the face.
 * The left and right halves of the source are different cuts. */
export function coasterMat(b:Model,p:Vec,second:boolean){
 const dry=M.surface('#f7f0e7',.803,0,'trivetGranules')
 const {style,s}=b.patchData(dry)
 const damp=b.patchData({...dry,color:'#bc9275',rough:.612}).style
 const drying=b.patchData({...dry,color:'#d5bda6',rough:.707}).style
 // Radius and height, in mm. A short flat at each foot protects the desk.
 const rows=[
  [43.5,0],[45,0],[46.3,.23],[48.41,.99],[49.42,1.8],[49.94,2.76],
  [50,3.57],[50,7.48],[49.9,8.25],[49.52,8.81],[48.94,9],
  [47.02,9],[46.46,8.85],[46.09,8.42],[45.94,7.43],
  [45.62,6.54],[45.1,6.13],[44.35,6],[43.09,6],[41.31,6],[40.04,6]
 ]
 const spokes=112,u0=second?.75:.25,v0=.5*9/16
 // Unroll the top face over the outer edge. Leave the only cut under the foot.
 const run=rows.map(pair=>pair[0])
 for(let j=16;j>=0;j--)run[j]=run[j+1]+Math.hypot(rows[j][0]-rows[j+1][0],rows[j][1]-rows[j+1][1])
 const point=(j:number,i:number,finish:typeof style=style)=>{
  const t=TAU*(i%spokes)/spokes,c=Math.cos(t),z=-Math.sin(t)
  let [r,h]=rows[j]
  const shift=second?1.968:0
  if(j===18||j===19)r+=.37*Math.sin(4*t+shift)+.126*Math.cos(19*t)
  const radius=j>16?r:run[j]
  const a=rows[Math.max(0,j-1)],d=rows[Math.min(rows.length-1,j+1)]
  const N=unit([c*(d[1]-a[1]),a[0]-d[0],z*(d[1]-a[1])])
  s.put(b.frame.world(add(p,[r*c*.001,h*.001,r*z*.001])),b.frame.axis(N),
   u0+c*radius*.001*dry.repeat,v0+z*radius*.001*dry.repeat,finish)
 }
 const center=(h:number,up:number)=>{
  const index=s.vertices
  s.put(b.frame.world(add(p,[0,h,0])),b.frame.axis([0,up,0]),u0,v0,style)
  return index
 }
 s.reserve((rows.length+4)*spokes+2,6*rows.length*spokes)
 const bottom=center(0,-1),top=center(.006,1)
 const first=s.vertices
 for(let j=0;j<rows.length;j++)for(let i=0;i<spokes;i++)point(j,i)
 for(let i=0;i<spokes;i++){
  const next=(i+1)%spokes
  s.tri(bottom,first+next,first+i)
  for(let j=0;j<rows.length-1;j++){
   const k=first+j*spokes
   const a=(i+(second?25:0))%spokes
   if(j===18&&a<74){
    // Use a hard material boundary around the absorbed imprint. The
    // shared positions stay coincident, without overlaying a floating decal.
    const mark=a<3||a>69||a===16||a===52?drying:damp,f=s.vertices
    point(j,i,mark);point(j,next,mark);point(j+1,next,mark);point(j+1,i,mark)
    s.quad(f,f+1,f+2,f+3)
   }else s.quad(k+i,k+next,k+next+spokes,k+i+spokes)
  }
  const last=first+(rows.length-1)*spokes
  s.tri(top,last+i,last+next)
 }
}

export function coffee(b:Model,p:Vec,yaw=0,glaze=M.stoneware,level=.066,coaster=false){
 const close=coaster&&glaze===china,n=close?112:36
 if(coaster)coasterMat(b,p,close)
 b.at(offset(p,Y,coaster?.006:0),yaw,()=>{
  const ring=glaze===M.stoneware?china:M.stoneware
  b.lathe(O,[0,.084,0],[[0,.032],[.032,.033],[.058,.037],[.092,.0385],[.0113/.084,.039],
   [.065/.084,.043],[1,.04372]],glaze,n,false)
  // Colour bands share the same circumference as the vessel at every
  // boundary. There is no sleeve standing off from the glazed surface.
  const heights=[.084,.086,.089,.09]
  const radius=(y:number)=>.04372+(y-.084)*.00072/.019
  for(let i=0;i<3;i++){
   const y=heights[i],h=heights[i+1]
   b.cylinder([0,y,0],[0,h,0],radius(y),i===1?glaze:ring,n,false,radius(h))
  }
  b.lathe([0,.09,0],[0,.099,0],[[0,radius(.09)],[.58,.04409],[.78,.04402],[.89,.04372],
   [.966,.04318],[.995,.04258],[1,.04195]],glaze,n,false)
  const wall=[[.099,.04195],[.09892,.04136],[.09854,.04078],[.09786,.04038],[.09648,.04022],
   [.07942,.0398],[.01623,.035],[.01185,.03384],[.01052,.032],[.01,.03]]
  fabric(b,n,wall.length-1,(u,v)=>{
   const [y,r]=wall[Math.round((wall.length-1)*v)]
   return [r*Math.cos(TAU*u),y,-r*Math.sin(TAU*u)]
  },M.stoneware,true)
  b.disc([0,.01,0],Y,.03,M.stoneware,n)
  if(level>.01){
   const r=.035+.0048*(level-.01623)/.06319
   b.disc([0,level,0],Y,r-.00058,M.portion(M.area('coffee','#eef1df',.247,.012),.21875,0,.5625,1),n)
   b.cylinder([0,level+.00097,0],[0,level,0],r+.00027,M.coffee,n,false,r-.00058)
  }
  cupHandle(b,glaze,close)
 })
}
export function flask(b:Model,p:Vec,coat=green,close=false){
 b.at(p,0,()=>{
  const n=close?64:20
  if(close){
   b.lathe(O,[0,.015,0],[[0,.037],[.04,.03885],[.185,.0407],[.321,.0412],[.92,.0412],[.99,.04107],[1,.04065]],M.darkSteel,n)
   b.lathe([0,.0145,0],[0,.216,0],[[0,.04049],[.008,.041],[.835,.041],[.889,.04075],[.955,.0395],[1,.0375]],coat,n,false)
  }else{
   b.lathe(O,[0,.226,0],[[0,.038],[.04,.041],[.835,.041],[.925,.039],[1,.034]],coat,n)
   b.cylinder(O,[0,.015,0],.0412,M.darkSteel,n)
  }
  b.cylinder([0,.212,0],[0,.232,0],.038,M.ferrule,n)
  b.cylinder([0,.232,0],[0,.266,0],.039,M.abs,n)
  b.box([0,.267,.009],[.042,.007,.039],M.rubber,.002)
  for(let j=0;j<20;j++)b.at(O,j*TAU/20,()=>b.box([0,.245,.039],[.003,.019,.003],M.iron))
 })
}
export function souvenir(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  const a=-.219,c=Math.cos(a),s=Math.sin(a),h=.064*c-.007*s
  const Y=.024,Z=-.0115
  b.at([0,h,.008],0,()=>{
   b.box(O,[.178,.128,.014],M.wood,.00084)
   b.face([0,0,.0074],.164,.114,paper)
   b.face([0,0,.0079],.151,.101,M.portion(print('deskPhoto'),.112,.025,.8,.95))
   b.face([0,0,.0088],.161,.113,M.clear)
   // Section across a bead. Rail lengths change through the profile to
   // create real 45° mitres on all four corners, including the lower return.
   const section=[[.0084,.007],[.0084,.009],[.006,.0112],[.002,.0121],[.00054,.0119],[0,.011],[0,.0063]]
   for(let k=0;k<4;k++)b.at(O,0,()=>{
    const W=k%2?.064:.089,H=k%2?.089:.064
    fabric(b,1,section.length-1,(u,v)=>{
     const [d,z]=section[Math.round(v*(section.length-1))]
     return [(W-d-.00012)*(2*u-1),H-d,z]
    },M.oak)
   },0,k*Math.PI/2)
   b.box([0,0,-.0073],[.158,.108,.0012],kraft,.00044)
   for(const dx of [-.036,.036]){
    b.box([dx,Y,-.0093],[.018,.019,.0046],M.patina,.0015)
    b.cylinder([dx-.0087,Y,Z],[dx+.0087,Y,Z],.0041,M.brass,10)
    for(const t of [-1,1])b.disc([dx,Y+.0066*t,-.0118],[0,0,-1],.0016,gunmetal,8)
   }
   for(const t of [-1,1])for(const d of [-1,1])b.box([t*.056,d*.053,-.008],[.011,.014,.0017],M.iron,.00068)
  },a)
  const y=h+Y*c-Z*s,z=.008+Y*s+Z*c
  b.tube([[-.0445,y,z],[-.036,y,z],[-.036,.00235,-.061],[.036,.00235,-.061],[.036,y,z],[.0445,y,z]],.00235,M.darkSteel,8,.0057)
 })
}
/** Steamed grains have soft shoulders, a shallow bend and an unequal
 * pair of ends. Sample different areas of the same starch across the meal. */
function grain(b:Model,half:number,starch:M.Paint,t:number){
 const bend=.00032*Math.sin(1.17*t)
 const spread=.00207+.00023*Math.cos(2.35*t)
 const offset=.00012*Math.cos(.88*t)
 const skin={...starch,uv:[.04+.58*(.5+.5*Math.cos(t)),.026+.155*(.5+.5*Math.sin(1.71*t)),spread*2.75*starch.repeat,2.28*half*starch.repeat] as [number,number,number,number]}
 b.at([0,.00014,0],0,()=>mould(b,[
  [-half,spread*.29,.00052,bend,offset],
  [-half*.962,spread*.51,.00091,bend*.92,offset*.89],
  [-half*.76,spread*.812,.00154,bend*.61,offset*.66],
  [-half*.48,spread*.93,.00172,bend*.23,offset*.41],
  [0,spread,.00182],[half*.49,spread*.982,.00175,bend*.24,-offset*.29],
  [half*.74,spread*.852,.00162,bend*.57,-offset*.66],
  [half*.926,spread*.641,.00118,bend*.85,-offset*.91],
  [half,spread*.32,.00068,bend,-offset]
 ],skin,14,.933),Math.PI/2)
}

/** Match grain size and locations to the 640 × 360 top view. Small,
 * rounded heaps trail off into the bare lower-right corner of the liner. */
function meal(b:Model){
 const roll=seeded(413284)
 const height=(u:number,v:number)=>{
  const hill=(x:number,z:number,s:number,t:number)=>Math.exp(-(((u-x)/s)**2+((v-z)/t)**2))
  return .00647+.013*hill(.276,.833,.22,.18)+.009*hill(.52,.68,.187,.207)+.011*hill(.161,.396,.137,.164)
   +.012*hill(.782,.695,.169,.144)+.004*hill(.431,.436,.155,.168)+.00059*Math.cos(23*u+8*v)*Math.sin(21*v)
  }
 const point=(u:number,v:number):Vec=>{
  const y=height(u,v)
  return [(u-.5)*(.123+.027*(y-.002)/.071),y,(.5-v)*(.105+.027*(y-.002)/.071)]
 }
 fabric(b,34,23,point,M.photograph('saltRice','#fffaf2',.616,.025))
 const pea=M.surface('#779633',.436,0,'peaSkin')
 for(const [x,y,r] of [[119,85,.0034],[156,134,.0032],[313,181,.0031],[522,120,.0035],[468,36,.0022]]){
  b.at(point(x/640,1-y/360),x*.072,()=>{
   // The hilum pulls one cheek inward as a pea cools.
   mould(b,[
    [-r*.88,r*.51,r*.47],[-r*.655,r*1.48,r*1.36],[-r*.35,r*1.912,r*1.81],
    [.03*r,2*r,1.922*r],[.34*r,1.836*r,1.74*r,.047*r],
    [.59*r,r*1.456,1.363*r,.077*r],[.744*r,1.01*r,.957*r,.107*r],
    [.82*r,.667*r,.64*r,.15*r],[.845*r,.4*r,.358*r,.184*r],[.797*r,.196*r,.156*r,.206*r]
   ],pea,22,.957)
  },.12+.27*Math.sin(y))
 }
 const carrot=M.surface('#ea922b',.448,0,'carrotFibre')
 for(const [x,y,t] of [[206,312,-.32],[206,72,-.55],[288,65,1.21],[288,249,.02],[107,59,1.48]]){
  b.at(point(x/640,1-y/360),t,()=>mould(b,[
   [-.00573,.00168,.00132,-.00018],[-.00545,.00221,.0018,-.00017],
   [-.002,.00231,.00191,.00004],[.002,.00235,.00209,.00017],
   [.00491,.00208,.00189,.00029],[.00526,.00156,.00141,.00038]
  ],carrot,14,.557),Math.PI/2+.018*Math.cos(y))
 }
 const rice=['#f7dca4','#dec297','#e3bd8c','#c89763','#efcf95'].map(c=>M.surface(c,.462,0,'riceStarch'))
 // Offset groups inside the corresponding food clusters. The long axes
 // of neighbouring grains turn slightly around one common direction.
 for(const [x,y,dx,dy,count] of [[.184,.843,.13,.08,22],[.337,.746,.132,.153,34],[.485,.601,.126,.121,32],[.745,.775,.143,.104,30],[.17,.374,.094,.142,21],[.583,.557,.103,.096,16],[.331,.426,.087,.094,14]]){
  const angle=roll()*Math.PI
  for(let i=0;i<count;i++){
   const r=Math.sqrt((i+.5)/count),a=i*2.39996
   const p=point(x+dx*r*Math.cos(a),y+dy*r*Math.sin(a))
   b.at(p,angle+roll()*1.68,()=>{
    grain(b,.00239+.00079*roll(),rice[i%5],i+x*17)
   },roll()*.441-.217)
  }
 }
}
function fork(b:Model){
 const pp=M.surface('#e8deca',.303,.017,'abs',9.1)
 b.at([-.034,.0477,.035],-.42,()=>{
  b.at(O,0,()=>{
   mould(b,[[-.025,.024,.0029,0,-.001],[-.019,.025,.0037,0,-.002],[-.012,.022,.0044,0,-.0027],[-.006,.014,.0045,0,-.0018],
    [.003,.009,.0038,0,-.0009],[.032,.011,.0032],[.081,.016,.0033],[.099,.017,.0039],[.104,.012,.0036],[.106,.005,.0028]],pp,14,.625)
   for(let k=0;k<4;k++){
    const x=k-1.5
    mould(b,[[-.054,.0012,.00091,x*.0056,-.0016],[-.052,.0021,.00146,x*.0057,-.001],[-.042,.0031,.0022,x*.006,.0008],
     [-.034,.0037,.0025,x*.0063,.0006],[-.028,.0042,.0027,x*.0064,-.0005],[-.024,.0055,.0032,x*.00638,-.001]],pp,8,.754)
   }
  },Math.PI/2)
  for(const side of [-1,1])b.tube([[side*.0032,.0017,.012],[side*.004,.0015,.06],[side*.0055,.0015,.096]],.00063,pp,6)
 },-.68)
}

/** Disposable folded carton. Reverse-tapered walls and four turned-out
 * flaps expose the foil lining, food, and an abandoned plastic fork. */
export function lunch(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  const wax=M.photograph('cartonKraft','#fffcf4',.539,.018)
  const kraft=M.surface('#e3c095',.712,.014,'paper')
  b.box([0,.00275,0],[.124,.0055,.106],kraft,.001)
  for(let i=0;i<4;i++)b.at(O,i*Math.PI*.5,()=>{
   const u=i%2?.106:.124,v=i%2?.124:.106
   const wall=(x:number,y:number):Vec=>[(x-.5)*(u+.027*y),.002+.071*y,v*.5+.0135*y+.0011*Math.sin(Math.PI*x)*Math.sin(Math.PI*y)]
   fabric(b,6,3,wall,kraft)
   fabric(b,6,3,(x,y)=>offset(wall(x,y),Z,-.0007),M.portion(wax,i%2?.98:.014,.21,i%2?-.896:.968,.78),false,true)
   b.tube(Array.from({length:7},(_,k)=>wall(k/6,1)),.00077,paper,6)
   // Overlap the gusset along the end folds. Only the front pair is
   // stapled. Both halves return to the same crease at the foot.
   if(i%2)for(const s of [0,1]){
    const join=(a:number,t:number):Vec=>offset(wall(s+(1-2*s)*a*(.021+.199*t),.071+.901*t),Z,.00071+.002*Math.sin(a*Math.PI)*t)
    fabric(b,2,4,join,kraft,false,!!s)
    b.tube(Array.from({length:5},(_,k)=>join(1,k/4)),.00053,paper,5)
    b.cylinder(join(.41,.758),join(.77,.753),.00067,M.ferrule,6)
   }
   const depth=i%2?.032:.043
   const flap=(x:number,y:number):Vec=>{
    const d=(x-.5)*2,fold=y**4
    return [d*((u+.026)*.5-.006*y-.007*fold),depth*y-.0048*fold*d**6,
     .0019*Math.sin(x*4.9+.53*i)*y+.0013*Math.sin(y*4)]
   }
   b.at([0,.073,v*.5+.0135],0,()=>{
    fabric(b,12,5,flap,kraft)
    fabric(b,12,5,(x,y)=>offset(flap(x,y),Z,-.00073),M.portion(wax,i*.155,.142,.52,.243),false,true)
    b.tube(Array.from({length:13},(_,k)=>flap(k/12,1)),.00046,paper,5)
    for(const t of [0,1])b.tube(Array.from({length:6},(_,k)=>flap(t,k/5)),.00045,paper,5)
    if(i===2)b.tube([[-.014,.035,-.002],[.013,.035,-.002]],.00052,gunmetal,5)
   },[1.314,1.121,.82,1.453][i])
  })
  meal(b)
  b.tube([[-.069,.045,0],[-.081,.042,0],[-.083,.006,-.075],[.083,.006,-.075],[.081,.042,0],[.069,.045,0]],.00093,M.ferrule,6,.007)
  for(const s of [-1,1])b.cylinder([s*.067,.045,0],[s*.073,.045,0],.0037,M.patina,8)
  fork(b)
  b.at([.138,0,-.029],.16,()=>{
   b.box([0,.003,0],[.084,.006,.118],paper,.002)
   b.box([.009,.007,.012],[.063,.002,.088],M.foil)
   for(const s of [-1,1])for(let j=0;j<4;j++){
    b.box([.009,.008,.012+s*(.042-.0013*j)],[.061,.0014,.00067],M.patina)
   }
   fabric(b,12,7,(u,v)=>[(u-.5)*.053+.009,.0084+.008*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),(.5-v)*.072+.012],wine)
   fabric(b,5,3,(u,v)=>[(u-.5)*.023+.009,.00859+.008*Math.sin(Math.PI*(.5+.43*(u-.5)))*Math.sin(Math.PI*(.5+.46*(v-.5))),(.5-v)*.033+.012],M.redPaint)
  })
 })
}
export function credentials(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.box([0,.0018,0],[.062,.0036,.096],M.abs,.0015)
  b.top([0,.0038,0],.055,.086,paper)
  b.top([.017,.00403,0],.011,.086,M.abs)
  b.top([-.01,.00415,-.017],.0134,.0123,M.brass)
  for(let i=0;i<3;i++)b.top([-.01,.00428,-.021+i*.004],.0128,.00043,M.rubber)
  b.top([-.01,.00434,-.017],.00041,.0119,M.rubber)
  for(const s of [-1,1])b.box([s*.0295,.004,0],[.0016,.001,.091],M.iron)
  b.top([0,.0048,0],.058,.091,M.clear)
  // Punched header above the card. The ring passes under the outer bridge
  // and up through the 14 x 4 mm slot in the sleeve.
  for(const s of [-1,1])b.box([s*.018,.003,-.0515],[.022,.0018,.0075],M.abs,.00061)
  for(const z of [-.0545,-.0485])b.box([0,.003,z],[.015,.0018,.002],M.iron,.00049)
  const split:Vec[]=Array.from({length:27},(_,i)=>{
   const a=i*TAU/24
   return [.0017*Math.sin(a)+.000051*i,.0037+.00279*Math.sin(a),-.0576+.0061*Math.cos(a)]
  })
  b.tube(split,.00092,M.ferrule,6)
  b.tube([[.001,.005,-.077],[-.005,.005,-.069],[-.004,.005,-.061],[.002,.005,-.058],[.006,.005,-.062],[.005,.005,-.066]],.00162,M.ferrule,7,.002)
  b.cylinder([.001,.005,-.077],[.005,.005,-.065],.00093,gunmetal,7)
  b.cylinder([0,.005,-.084],[0,.005,-.074],.0031,M.ferrule,10)
  // A swivel clevis captures the webbing around a transverse pin. The
  // return is sewn to the outer face behind the crease at the pin.
  const seam=M.tint(M.lanyard,'#55657a')
  b.cylinder([-.0102,.0036,-.089],[.0102,.0036,-.089],.00165,M.ferrule,10)
  b.tube([[-.0094,.0036,-.089],[-.0094,.0039,-.082],[.0094,.0039,-.082],[.0094,.0036,-.089]],.00122,M.iron,8,.0019)
  const crease=(u:number,v:number):Vec=>{
   const t=Math.max(0,Math.min(1,(v-.25)*2))*Math.PI,d=.018*Math.max(0,Math.abs(v-.5)*4-1)
   return [(u-.5)*.01588,.0036-.00235*Math.cos(t),-.089+.00235*Math.sin(t)-d]
  }
  for(const back of [true,false])fabric(b,1,16,(u,v)=>{
   const a=Math.max(0,Math.min(1,(v-.25)*2))*Math.PI,r=back?-.00032:.00032
   return add(crease(u,v),[0,-r*Math.cos(a),r*Math.sin(a)])
  },M.lanyard,false,back)
  for(const i of [0,1])b.tube(Array.from({length:17},(_,j)=>crease(i,j/16)),.00034,seam,5)
  for(const z of [-.096,-.102])for(let i=0;i<8;i++)b.cylinder([-.0072+.0019*i,.00635,z],[-.006+.0019*i,.00635,z],.00021,seam,5)
  // Both passes of a folded 36 inch strap, minus the sewn return.
  for(const s of [-1,1]){
   const n=64
   const curve=(scale:number):Vec[]=>Array.from({length:n+1},(_,i)=>{
    const t=i/n,a=TAU*t,h=Math.min(t,1-t),k=Math.min(1,h*9),f=k*k*(3-2*k)
    const x=f*(scale*(.075*Math.sin(a)-.011*(1-Math.cos(a))+.006*Math.sin(2*a))+s*.0036)
    const z=scale*(.067*(Math.cos(a)-1)+f*(.006*Math.sin(2*a)+s*.003*Math.sin(3*a))-.021*Math.sin(Math.PI*k*.5))-.107
    const y=s<0?.00125+.0027*Math.exp(-203*(t-.94)**2)*f:.00595+.005*Math.exp(-160*(t-.927)**2)*f+.011*Math.exp(-84*(t-.385)**2)
    return [x,y,z]
   })
   const arc=(path:Vec[])=>path.slice(1).reduce((sum,q,i)=>sum+len(sub(q,path[i])),0)
   const target=(.9144-.036-Math.PI*.00235)/2
   let scale=target/arc(curve(1))
   scale*=target/arc(curve(scale))
   const path=curve(scale)
   const ribbon=(u:number,v:number):Vec=>{
    const i=Math.round(v*n)
    const [x,,z]=unit(sub(path[Math.min(i+1,n)],path[Math.max(0,i-1)]))
    if(i===0||i===n)return add(path[i],[(u-.5)*(i===0?-1:1)*.01588,0,0])
    const d=(u-.5)*.01588
    const angle=s>0?.949*Math.exp(-95*(v-.385)**2):0
    return add(path[i],[z*d*Math.cos(angle),d*Math.sin(angle),-x*d*Math.cos(angle)])
   }
   for(const back of [false,true])fabric(b,2,n,(u,v)=>offset(ribbon(u,v),Y,back?.00029:-.00029),M.lanyard,false,back)
   for(const edge of [0,1])b.tube(path.map((_,i)=>ribbon(edge,i/n)),.00046,M.tint(M.lanyard,'#486489'),4)
   if(s>0){
    const j=47,[x,,z]=unit(sub(path[j+1],path[j-1]))
    b.at(path[j],Math.atan2(x,z),()=>{
     b.box(O,[.02,.006,.022],M.abs,.0013)
     b.box([0,.001,.005],[.022,.007,.014],gunmetal,.002)
     b.box([0,.004,.001],[.01,.003,.008],M.rubber,.001)
     for(const k of [-1,1])b.box([0,.003,k*.012],[.019,.002,.003],M.iron)
    })
   }
  }
 })
}
