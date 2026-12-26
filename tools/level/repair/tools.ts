import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,Z,nZ,TAU} from '../frame.ts'
import {fabric} from '../humans/shape.ts'
import * as M from '../material.ts'
import {facets,driverTip} from './drive.ts'
import {amber,cast,edge,pan,rubber,sides} from './stock.ts'

const tan=M.surface('#eee5c6',.783,.013,'paper')
const cedar=M.surface('#ffeee5',.597,.015,'wood',37)
const black=M.surface('#171718',.478,.038,'toughCase')
const red=M.surface('#ae2821',.365,.071,'enamel')
const dark=M.surface('#151922',.45,.249,'titan')
const grip=M.surface('#2b2e32',.749,.019,'grip')
const tip=M.surface('#7d8790',.369,.771,'titan',17.8)
const torch=M.surface('#d9dbd3',.242,.813,'chrome')
const point=M.surface('#333333',.347,.214,'pigment')

/** A T10 ESD driver with a 50 mm exposed shaft. Two high points of the
 * moulded handle touch the mat. The bit is suspended between them. */
function driver(b:Model){
 b.at([.160,.009096,.168],.163,()=>{
  const p=(z:number):Vec=>[0,0,z]
  b.cylinder(p(-.0716),p(-.025),.0015,torch,facets,false)
  driverTip(b,tip)
  b.lathe(p(-.025),p(-.016),[[0,.004],[.218,.00535],[1,.0068]],amber,16)
  b.lathe(p(-.016),p(.061),[[0,.0067],[.059,.0072],[.159,.006],[.25,.00562],[.48,.0073],[.742,.009],[.823,.009],[.95,.0084],[1,.00678]],grip,20)
  for(let k=0;k<6;k++)b.at(O,0,()=>{
   const sample=(u:number,v:number):Vec=>{
    const t=(u-.5)*.38*Math.sqrt(1-(1.87*(v-.5))**2)
    const r=[.00598,.00753,.00911,.00911,.00856][Math.round(v*4)]
    const z=[.0035,.021,.041,.047,.057][Math.round(v*4)]
    return [Math.sin(t)*r,Math.cos(t)*r,z]
   }
   fabric(b,3,4,sample,amber,false,true)
  },0,k*TAU/6)
  b.cylinder(p(.061),p(.064),.00651,dark,16)
  b.lathe(p(.064),p(.075),[[0,.0073],[.142,.00896],[.44,.009],[.83,.00767],[1,.0048]],amber,20)
  b.disc(p(.07507),Z,.00393,rubber,14)
  for(let i=0;i<3;i++)b.cylinder(p(-.014+i*.002),p(-.0133+i*.002),.00721,black,18,false,.0071)
 })
}
function tweezers(b:Model){
 b.at([.218,.005,-.062],-1.457,()=>{
  for(const side of sides){
   const width=[.008,.010,.010,.0094,.0045,.00122,.00059]
   const profile=[-.0599,-.057,-.033,.017,.041,.051,.0601]
   const gap=[0,0,0,.0042,.005,.0056,.0057]
   const mid=(u:number,v:number,sign:number):Vec=>{
    const j=Math.round(v*6),h=width[j]
    return [side*(gap[j]+u*.00152),sign*h*.5,profile[j]]
   }
   for(const sign of sides){
    fabric(b,1,6,(u,v)=>mid(u,v,sign),dark,false,sign*side===1)
    const peel=(u:number,v:number):Vec=>{
     const j=Math.round(v*6)
     return [side*(gap[j]+(sign+1)*.00076),(u-.5)*width[j],profile[j]]
    }
    fabric(b,1,6,peel,dark,false,sign*side<0)
   }
   b.box([.00076*side,0,-.05995],[.00152,.008,.00012],tip,.000034)
   b.box([.00646*side,0,.06015],[.00152,.00059,.0001],tip)

   for(let i=0;i<7;i++){
    const a=i*.0021
    b.box([(.0028+a*.084)*side,0,-.016+a],[.00037,.0076,.00062],tip)
   }
  }
 })
}

// A continuous annulus joins the thread root to the flat bearing face.
const around=24
function seat(b:Model,root:number){
 const {s,style}=b.patchData(edge),k=s.vertices
 const n=b.frame.axis(nZ),multiple=facets/around
 s.reserve(around+facets,(around+facets)*3)
 for(const [count,r] of [[around,root],[facets,.0028*.951]]){
  for(let j=0;j<count;j++){
   const a=j*TAU/count,x=r*Math.cos(a),y=r*Math.sin(a)
   s.put(b.frame.world([x,y,0]),n,-x*edge.repeat,-y*edge.repeat,style)
  }
 }
 for(let i=0;i<around;i++){
  const j=k+(i+1)%around,a=k+around+i*multiple
  for(let d=0;d<multiple;d++)s.tri(k+i,k+around+((i*multiple+d+1)%facets),a+d)
  s.tri(k+i,j,k+around+((i+1)*multiple%facets))
 }
}

/** Four released M3 x 6 mm pan screws. A single cut surface follows the
 * 0.5 mm lead, with flattened crests, a tapered lead-in and a short neck. */
function loose(b:Model){
 for(const [x,z,a] of [[.278,.079,1.48],[.287,.069,-.79],[.297,.081,2.23],[.316,.071,.37]]){
  // A common tangent meets both the full head diameter and the first load-bearing turn.
  b.at([x,.002610755073,z],a,()=>{
   const root=.0011935,depth=.0015-root,flank=depth/Math.sqrt(3)/.0005
   fabric(b,around,144,(u,v)=>{
    const turns=v*12,phase=turns-u
    const d=Math.abs(phase-Math.round(phase))
    const profile=Math.max(0,Math.min(1,(.0625+flank-d)/flank))
    const lead=Math.min(1,turns/.7,(12-turns)/.83)
    const r=root+depth*profile*lead
    return [r*Math.cos(u*TAU),r*Math.sin(u*TAU),-.006+v*.006]
   },cast,true)
   b.disc([0,0,-.006],nZ,root,cast,around)
   // The bearing face is exposed only on the removed screws.
   seat(b,root)
   pan(b,O,Z,.0028,edge,x*11,true)
  },-.20444226336)
 }
}

function paperback(b:Model){
 // The photographed 4K ticket has additional blank graph paper either side.
 // Centre crop retains the technician's actual drawing at 5 mm grid pitch.
 const paper=M.portion(M.photograph('fixNote','#f9f6ea',.682,.019),.202,.011,.596,.978)
 b.at([.266,0,.170],-.154,()=>{
  const slip=(u:number,v:number):Vec=>{
   const crease=.0068*Math.pow(v,8)*Math.pow(u,5)
   const wrinkle=.00059*Math.pow(1-u,6)*Math.sin(Math.PI*v)
   return [(u-.5)*.111,.000145+crease+wrinkle,(.5-v)*.103]
  }
  fabric(b,12,10,slip,paper)
  fabric(b,12,10,(u,v)=>{const [x,y,z]=slip(u,v);return [x,y-.000145,z]},tan,false,true)
  for(const s of [0,1]){
   fabric(b,12,1,(u,v)=>{const [x,y,z]=slip(u,s);return [x,y-v*.000145,z]},tan,false,s===0)
   fabric(b,10,1,(u,v)=>{const [x,y,z]=slip(s,u);return [x,y-v*.000145,z]},tan,false,s===1)
  }
 })
 b.at([.36,.00317,.147],-.137,()=>{
  // A short hexagonal graphite pencil. Six lacquered facets, one chipped
  // at the wood cone. A flat facet sits on the mat.
  for(let i=0;i<6;i++)b.at(O,0,()=>{
   b.plane([0,.00317,.0062],[-.00366,0,0],[0,0,.1114],i%2?black:red)
  },0,i*TAU/6)
  b.cylinder([0,0,-.0642],[0,0,-.0495],.00091,cedar,6,false,.00366)
  b.cylinder([0,0,-.0679],[0,0,-.0642],.00026,point,8,true,.00091)
  b.cylinder([0,0,.0619],[0,0,.0679],.00366,red,6)
  b.cylinder([0,0,.0679],[0,0,.0701],.00366,black,6,true,.00302)
  b.disc([0,0,.07017],Z,.00194,cedar,10)
  b.disc([0,0,.07024],Z,.00086,point,10)
 })
}

function antistaticPouch(b:Model){
 const silver=M.portion(M.photograph('repairShield','#d9dbe4',.378,.517),.038,0,.962,1)
 const film=M.surface('#ecedf7',.36,.462,'bagFilm')
 b.at([.251,0,-.1615],-.106,()=>{
  // 5 × 7 inch flattened pouch. Between the two seals there is room
  // for an 80 mm fan plus its 25.4 mm depth. The right end was slit.
  const gauge=.000071
  const sheet=(u:number,v:number,side:number):Vec=>{
   const ridge=(Math.sin((u*.7+v)*21)+1)*.00068*Math.sin(u*Math.PI)
   const buckle=.00408*Math.sin(v*Math.PI)*Math.pow(.5+.5*Math.sin(u*9.23+v*.71),3)
   const corner=.0032*Math.pow(u,7)*Math.pow(1-v,3)
   const lift=.00286*Math.pow(Math.max(0,1-u*5),2)*Math.sin(Math.PI*v)**2
   const y=ridge+buckle+corner+gauge*(side===3?2:side===0?0:1)+(side>=2?lift:0)
   return [(.5-u)*.1778,y,(v-.5)*.127]
  }
  fabric(b,20,12,(u,v)=>sheet(u,v,3),silver)
  fabric(b,20,12,(u,v)=>sheet(u,v,0),film,false,true)
  // Interior faces only span the mouth. The other three edges are sealed.
  for(const s of [0,1]){
   fabric(b,4,12,(u,v)=>sheet(u*.2,v,s+1),film,false,s===1)
   fabric(b,12,1,(v,t)=>sheet(0,v,2*s+t),film,false,true)
   fabric(b,20,1,(u,t)=>sheet(u,s,3*t),film,false,s===1)
  }
  fabric(b,12,1,(v,t)=>sheet(1,v,3*t),film)
 })
}
export function tools(b:Model){
 driver(b)
 tweezers(b)
 loose(b)
 paperback(b)
 antistaticPouch(b)
}
