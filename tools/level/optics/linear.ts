/**
 * Formed trunk, lens and retaining assembly. The aperture's length and
 * width are independent of its flanges. Sections run along local Z.
 * The light source and the mounting datum match the architectural rig.
 */
import type {Circuit} from '../../../shared/level.ts'
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {nY,X,Z,O,TAU,unit} from '../frame.ts'
import {die} from './die.ts'
import {bench,entry} from './service.ts'
import {type Point,pt,mm,sides,stock,turned,captive,natural,burnished,anodised,nylon,
 silicone,seal,graphite,enamel,stripPowder,dark,poly,satinBronze,warmBlack,zinc} from './shop.ts'

type Paint=M.Paint
type Band=[number,number,Paint]
type Family='industrial'|'sealed'|'commercial'|'task'|'architectural'
const intakeCassetteLength=1780
const factors=(b:Model,mode:Circuit):Family=>
 mode==='work'?'task':b.room==='lobby'?'architectural':b.room==='plant'?'sealed':
 b.room==='staff'||b.room==='ops'?'commercial':'industrial'

/** A strip of constant section, swept between two stations. The surface
 * direction follows the hand of the fold, including on the reverse side. */
function section(b:Model,side:number,u:number,y:number,v:number,h:number,z:number,length:number,m:Paint){
 b.plane(pt((u+v)*side*.5,(y+h)*.5,z),pt(v-u,(h-y)*side,0),pt(0,0,length),m)
}
function casing(b:Model,a:number,L:number,family:Family){
 const office=family==='commercial'
 const dry=family==='architectural'
 const wet=family==='sealed'
 const metal=dry?satinBronze:office?enamel:wet?nylon:natural
 const cover=dry?warmBlack:office?stripPowder:wet?nylon:enamel
 const returned:Band[]=dry?[
  [1,-10.2,dark],[2,-13.9,seal],[4.5,-16.8,metal],[11,-16.8,metal],
  [12.4,-15.4,burnished],[12.4,1.9,cover],[11.2,2.1,dark],[11.2,3.3,dark],
  [12.4,3.5,cover],[12.4,78.9,cover],[10.6,81.8,metal],[7.3,83.5,metal]
 ]:wet?[
  [1,-10.7,silicone],[2,-6,silicone],[8,-4.8,metal],[10,-4.2,metal],
  [14,2.5,metal],[16.6,4,metal],[21.5,4.5,metal],[22,6.5,metal],
  [22,12,metal],[20,12.6,silicone],[20,15.9,silicone],[22,16.4,metal],
  [22,20,metal],[20.5,22,cover],[17.5,22,metal],[16.1,23.7,metal],
  [13.8,59,metal],[12,65.5,metal],[3,80.9,cover],[-4,83.5,cover]
 ]:[
  [1.2,-10.2,silicone],[1.5,-14.5,silicone],[2.7,-15.3,seal],[3.1,-16.4,metal],
  [4.6,-17.3,metal],[16.6,-17.3,metal],[18,-16.5,burnished],[19.3,-14.6,metal],
  [20,-12.7,metal],[20,-7.1,metal],[18.1,-7.1,cover],[18.1,-4.6,silicone],
  [20.3,-4.2,metal],[21.6,-2.7,metal],[21.6,2.4,metal],[19,5,cover],
  [19,47.15,cover],[17.3,48.05,metal],[17.3,49.65,anodised],[19,50.5,metal],[19,52,cover],[16.5,53.8,metal],[15,53.8,metal],[15,57.6,seal],
  [18.9,57.6,metal],[18.9,66.4,metal],[16.3,69.7,metal],[11.6,70,cover],
  [11.6,80.3,cover],[8.4,83.5,metal]
 ]
 for(const k of sides){
  let x=a,y=-10.5
  for(const [u,h,m] of returned){
   section(b,k,x,y,a+u,h,0,L,m)
   x=a+u;y=h
  }
 }
 const span=2*(a+returned[returned.length-1][0])
 b.plane(pt(0,83.5,0),pt(span,0,0),pt(0,0,-L),cover)
}

/** A sheet of K12-class microprisms. The master has 18 by 32 periods.
 * Adjacent cuts meet at the same prism phase. Edge pieces are bent into
 * the capture groove and the end few millimetres see less LED spill. */
function luminous(b:Model,a:number,L:number,stop:number,family:Family,col:string,mode:Circuit,emit:number){
 const wet=family==='sealed',opal=family==='architectural'||family==='commercial'
 const architectural=family==='architectural'
 const centre=wet?-26.8:opal?-12.6:-14.9
 const wing=wet?-21.3:architectural?-10.65:opal?-12.4:-14.1
 const front=wet?a*.81:a-(architectural?5.75:2.8)
 const width=2*front,start=-L*.5
 const cover=stop-start
 const scan=opal?M.photograph('lampPrism',col,.351,.016):M.photograph('lightCell',col,.398,.01)
 const sheet={...scan,circuit:mode,emit:emit*(architectural?.41:opal?.747:1.14)}
 // The native pictures have slightly different axial pitches. End each
 // mirrored cut at a measured valley, never through half a prism.
 const pitch=opal?2.96:4.7625
 const nx=architectural?Math.max(2,2*Math.round(front/7.8)):Math.max(2,2*Math.ceil(front/(pitch*(opal?36:16))))
 const nz=Math.ceil(cover/(pitch*(opal?64:30)))
 const dx=width/nx,dz=cover/nz
 const cx=Math.round(dx/pitch),cz=Math.round(dz/pitch)
 const ux=cx*(opal?50:120)/2160,vy=cz*(opal?48:118.46)/3840
 const [roll,slice]=stock(b.frame.p)
 const register=(centre:number,period:number,cells:number,pixels:number,location:number)=>{
  const lo=Math.ceil((2-centre)/period)
  const hi=Math.floor((pixels-2-centre)/period)-cells
  const cut=lo+Math.floor(location*(hi-lo+1))
  return (centre+period*cut+.5)/pixels
 }
 const startX=register(opal?1087:1077,opal?50:120,cx,2160,roll)
 const startY=register(opal?1935:1884,opal?48:118.46,cz,3840,slice)
 const {s,style}=b.patchData(sheet),step=nx+1
 const shade={...style,emit:Math.round(style.emit*.832)}
 const lensProfile=Array.from({length:step},(_,i):Point=>{
  const x=i*dx-front,t=x/front
  const groove=architectural&&i%2===1&&i!==nx/2?.38:0
  return [x,centre+(wing-centre)*(architectural?t*t:Math.abs(t))-groove]
 })
 const lightProfile=lensProfile.map(([x])=>architectural
  ?Math.round(style.emit*(1-.56*(x/front)**2))
  :style.emit)
 const edge=Math.min(.34,19/dz)
 const lines=[0,edge,...Array.from({length:nz-1},(_,i)=>1+i),nz-edge,nz]
 s.reserve(step*lines.length,6*nx*(lines.length-1))
 for(const [j,t] of lines.entries()){
  const row=s.vertices
  const z=start+t*dz
  const v=startY+Math.abs(1-t%2)*vy
  for(let i=0;i<=nx;i++){
   const [x,y]=lensProfile[i]
   const slope=(architectural?2*x/front:Math.sign(i-nx/2))*(wing-centre)/front
   const N=b.frame.axis(unit([slope,-1,0]))
   const end=j===0||j===lines.length-1
   const surface=architectural?{...style,emit:Math.round(lightProfile[i]*(end?.832:1))}:end?shade:style
   s.put(b.frame.world(pt(x,y,z)),N,startX+(i%2)*ux,v,surface)
   if(i&&j)s.quad(row+i-step-1,row+i-step,row+i,row+i-1)
  }
 }
 const returnFilm={...poly,color:col,emit:emit*(wet?.407:architectural?.112:.285),circuit:mode}
 for(const hand of sides){
  const z=(start+stop)*.5
  if(wet){
   const corner=front+(a-front)*.61
   section(b,hand,front,wing,corner,-17.5,z,cover,returnFilm)
   section(b,hand,corner,-17.5,a,-10.5,z,cover,{...returnFilm,emit:emit*.218})
  }else section(b,hand,front,wing,a,-10.5,z,cover,returnFilm)
 }
 // Use pressed joiners only where two rigid optical cassettes actually meet.
 const joins=Math.ceil(L/(architectural?intakeCassetteLength:opal?2286:1518))
 for(let j=1;j<joins;j++){
  const z=L*(j/joins-.5)
  const rim=wet?1.7:architectural?1.47:1.06
  const jointWidth=wet?5.8:architectural?7.8:3.18
  const chrome=opal?warmBlack:anodised
  const p:Point[]=[[-a,-10.5],...(architectural?lensProfile:[[-front,wing],[0,centre],[front,wing]] as Point[]),[a,-10.5]]
  if(wet){
   const c=front+(a-front)*.61
   p.splice(1,0,[-c,-17.5]);p.splice(p.length-1,0,[c,-17.5])
  }
  for(let k=1;k<p.length;k++){
   const [u,y]=p[k-1],[v,h]=p[k]
   section(b,1,u,y-rim,v,h-rim,z,jointWidth,chrome)
   for(const d of sides)b.plane(pt((u+v)/2,(y+h-rim)/2,z+jointWidth*.5*d),pt((v-u)*d,(h-y)*d,0),pt(0,rim,0),natural)
  }
 }
}

function architecturalMount(b:Model,a:number,length:number){
 const spliceCount=Math.ceil(length/intakeCassetteLength)
 const joints=Array.from({length:spliceCount-1},(_,i)=>length*((i+1)/spliceCount-.5))
 for(const hand of sides){
  section(b,hand,a+5.34,-16.94,a+9.28,-16.94,0,length-17,natural)
  for(const z of [-length*.5+26,...joints,length*.5-26]){
   b.box(pt(hand*(a+7.6),-16.76,z),pt(8.1,2.47,25.5),warmBlack,.0008)
   b.at(pt(hand*(a+7.6),-18,z),0,()=>captive(b,0,0,0,z*.024),Math.PI/2)
  }
 }
}
/** Injection-moulded plug. The cutout has walls and a separate, recessed
 * floor. Give the blade slots the small rotations of individually tightened
 * caps. The angular position is deterministic in the two renderers. */
function plug(b:Model,z:number){
 const [u,v,w]=b.frame.p
 const theta=Math.sin(u*1.738+v*17.53+w*3.982)*1.43
 b.at(pt(0,34.6,z),0,()=>{
  const n=20,r=9.56
  b.at(O,0,()=>{
   turned(b,[[11.97,0],[11.84,1.19]],n,silicone)
   turned(b,[[11.84,1.19],[10.91,3.62],[r,4.28]],n,nylon)
  },Math.PI/2)
  const {s,style}=b.patchData(nylon),base=s.vertices,N=b.frame.axis(Z)
  s.reserve(n+4,3*(n+4))
  const vertex=(x:number,y:number)=>s.put(b.frame.world(pt(x,y,4.28)),N,.42+x*.011,.65-y*.011,style)
  for(let i=0;i<n;i++)vertex(r*Math.cos(TAU*i/n),r*Math.sin(TAU*i/n))
  const x=7.16,y=1.03
  vertex(x,-y);vertex(x,y);vertex(-x,y);vertex(-x,-y)
  let j=0
  for(let i=0;i<n;i++){
   const a=base+i,c=base+n+j
   if(i===0||i===n/2-1||i===n/2||i===n-1){
    j=(j+1)%4
    s.tri(a,base+n+j,c)
   }
   s.tri(a,base+(i+1)%n,base+n+j)
  }
  for(const k of sides){
   b.plane(pt(k*x,0,3.42),pt(0,0,k*1.72),pt(0,2*y,0),graphite)
   b.plane(pt(0,k*y,3.42),pt(2*x,0,0),pt(0,0,k*1.72),graphite)
  }
  b.face(pt(0,0,2.56),2*x*mm,2*y*mm,seal)
 },0,theta)
}
function closure(b:Model,a:number,family:Family){
 const wet=family==='sealed',dry=family==='architectural',office=family==='commercial'
 const fit=dry?13.3:23.5
 const lip=wet?-28.9:dry?-18.3:-19.5
 const end:Point[]=wet?[
  [a*.49,lip],[a*.87,lip+4],[a+4,-18],[a+11,-7],[a+19,1],[a+fit,5],
  [a+fit,21],[a+18,28],[a+14.7,62],[a+6,79],[a+4.2,81.05],[a-2.3,83.5]
 ]:dry?[
  [a+9.9,lip],[a+12.37,lip+1.06],[a+fit,lip+3.54],[a+fit,79.45],
  [a+11.82,82.12],[a+8.58,83.5]
 ]:[
  [a+fit-6,lip],[a+fit-2,lip+1.25],[a+fit,lip+5.8],[a+fit,61],
  [a+fit-1,69],[a+fit-10.9,81.2],[a+fit-14.22,83.5]
 ]
 const rim=[...end,...end.slice().reverse().map(([x,y]):Point=>[-x,y])]
 const skin=wet?nylon:dry?satinBronze:office?enamel:natural
 const flange=wet?silicone:dry?warmBlack:seal
 const inset=dry?4:15.2
 die(b,rim,skin,flange,inset,dry?1.05:1.9,dry?0:a-6.5)
 if(dry)return
 if(!office)plug(b,inset)
}

/** Fold spring stock along its measured length, including both sheared
 * edges. A complete section at each station keeps the gauge continuous. */
function leaf(b:Model,a:number,z:number,section:Point[],w:number,gauge:number,m:Paint){
 for(const hand of sides){
  const {s,style}=b.patchData(m),base=s.vertices
  s.reserve(5*section.length+8,24*(section.length-1)+12)
  let d=0
  const z0=w*.5*hand
  const [roll,slice]=stock(b.frame.world(pt(a*hand,0,z)))
  const rim=[0,w,w+gauge,2*w+gauge,2*(w+gauge)]
  const caps:{p:Vec[],N:Vec}[]=[]
  for(const [i,[x,y]] of section.entries()){
   const [x0,y0]=section[i?i-1:i],[x1,y1]=section[i===section.length-1?i:i+1]
   const r=Math.hypot(x1-x0,y1-y0),nx=(y1-y0)/r,ny=(x0-x1)/r
   d+=Math.hypot(x-x0,y-y0)
   const edge=i===0?-1:i===section.length-1?1:0
   const cap:Vec[]=[]
   // Unroll both faces and both cut edges. Duplicate the first corner at
   // the end of the perimeter so even the back edge samples the real gauge.
   for(let j=0;j<=4;j++){
    const inside=j===2||j===3,far=j===1||j===2,t=inside?-gauge:0
    const wide=(inside?-1:1)*Math.sqrt(.84)
    const N=b.frame.axis([nx*wide*hand,ny*wide,(far?-.4:.4)*hand])
    const p=b.frame.world(pt((a+x+t*nx)*hand,y+t*ny,z+(far?-z0:z0)))
    s.put(p,N,roll+.007*d,slice+rim[j]*.007,style)
    if(edge&&j<4)cap.push(p)
   }
   if(edge)caps.push({p:cap,N:b.frame.axis([-ny*edge*hand,nx*edge,0])})
   if(i)for(let j=0;j<4;j++){
    const q=base+5*i+j
    s.quad(q-5,q-4,q+1,q)
   }
  }
  for(const [i,{p,N}] of caps.entries()){
   const q=s.vertices
   for(let j=0;j<4;j++)s.put(p[j],N,roll+(j>=2?gauge:0)*.007,slice+(j===1||j===2?w:0)*.007,style)
   if(i)s.quad(q,q+1,q+2,q+3)
   else s.quad(q+3,q+2,q+1,q)
  }
 }
}
function spring(b:Model,a:number,z:number){
 leaf(b,a,z,[[11.1,-17.28],[13.7,-18.87],[19.9,-18.87],[22.58,-15.5],
  [22.58,12.3],[23.94,16.8],[23.94,21.4],[20.38,25.4],[20.38,53.18],[18.4,55.58],[15,55.58]],21.7,.72,zinc)
}
function catchPair(b:Model,a:number,z:number){
 // The 12.7 mm draw tongue hooks under the lower flange. The broader
 // lever has a raised thumb return. Their common pin bears on a saddle.
 leaf(b,a,z,[[15.3,3.35],[17.1,2.04],[23.48,3.02],[24.6,5.3],
  [26.64,27.5],[25.9,31.4],[23.8,34.5]],12.7,1.22,natural)
 leaf(b,a,z,[[24.8,31.78],[27.2,34.2],[26.87,38.59],[21,51.9],
  [19.73,63.5],[21.4,66.2],[24.6,67.14]],27.4,1.16,zinc)
 for(const s of sides){
  const x=s*(a+23.85)
  b.box(pt(s*(a+19.18),37,z),pt(8.63,9.8,23.1),anodised)
  b.cylinder(pt(x,34.5,z-15.5),pt(x,34.5,z+15.5),.00232,burnished,8)
 }
}
/** The sealed lens rises into a moulded terminal. A 1.6 mm silicone
 * band transitions continuously from the lens crown to the flat PIR seat. */
function mouldedTerminal(b:Model,a:number){
 const edge=a*.81+(a-a*.81)*.61
 const profile=[
  [0,-26.8,-23.55],[a*.37,-26.8+5.5*.37/.81,-23.55],
  [a*.81,-21.3,-20.9],[edge,-17.5,-17.25],[a,-10.5,-10.5]
 ]
 for(const hand of sides){
  const {s,style}=b.patchData(silicone)
  s.reserve(2*profile.length,6*(profile.length-1))
  for(const [i,[x,lens,pod]] of profile.entries()){
   const [left,,low]=profile[i?i-1:i],[right,,high]=profile[Math.min(profile.length-1,i+1)]
   const N=b.frame.axis(unit([hand*(high-low)/(right-left),-1,(pod-lens)/1.6]))
   const q=s.vertices
   for(const [y,z] of [[lens,-55],[pod,-53.4]]){
    s.put(b.frame.world(pt(hand*x,y,z)),N,.22+x*.009,.34-(55+z)*.009,style)
   }
   if(i){
    if(hand>0)s.quad(q-2,q,q+1,q-1)
    else s.quad(q,q-2,q-1,q+1)
   }
  }
  for(let i=1;i<profile.length;i++){
   const [left,,low]=profile[i-1],[x,,pod]=profile[i]
   section(b,hand,left,low,x,pod,.8,108.4,nylon)
  }
 }
}
function controls(b:Model,a:number,z:number,family:Family){
 const wet=family==='sealed',office=family==='commercial'
 const epoxy=office?enamel:wet?nylon:natural
 const x=office?12:21,c=wet?23.55:18.77
 const center=z+55
 b.at(pt(0,0,center),0,()=>{
  if(wet)mouldedTerminal(b,a)
  else{
   b.box(pt(0,(-7-c)/2,0),pt(a*2+.8,c-7,110),epoxy,.00175)
   b.box(pt(0,(-8-c)/2,-54.4),pt(a*2.01,c-8,1.44),silicone,0,59)
  }
  b.at(pt(0,-c,-4),0,()=>{
   const scale=x/21
   turned(b,[[22,-3.69],[24.87,-1.78],[25,.08]],24,silicone,scale)
   turned(b,[[16,-4.13],[19,-4.28],[22,-3.69]],24,nylon,scale)
   // Orthographic lens coordinates follow the Fresnel window across the
   // shallow cap instead of squeezing the crown to a singular pole.
   const map=M.portion(M.photograph('controlFacet','#f4f2eb',.632,.018),.222,0,.562,1)
   const {s,style}=b.patchData(map)
   const n=24,r=16*mm*scale
   const rows=[[1,-4.13],[.84,-8.39],[.51,-11.29]]
   s.reserve(n*rows.length+1,n*(2*rows.length-1)*3)
   const base=s.vertices
   for(const [j,[h,y]] of rows.entries()){
    const row=s.vertices
    for(let i=0;i<n;i++){
     const u=Math.cos(i*TAU/n),v=Math.sin(i*TAU/n)
     const a=h*(1-j*.093)
     s.put(b.frame.world([u*r*h,y*mm*scale,v*r*h]),b.frame.axis([u*a,-Math.sqrt(1-a*a),v*a]),.504+u*h*.279,.5+v*h*.492,style)
     if(j){
      const p=row+i,q=row+(i+1)%n
      s.quad(p-n,q-n,q,p)
     }
    }
   }
   const end=s.vertices
   s.put(b.frame.world(pt(0,-12.28*scale,0)),b.frame.axis(nY),.504,.5,style)
   for(let i=0;i<n;i++)s.tri(end-n+i,end-n+(i+1)%n,end)
   if(s.vertices-base!==n*rows.length+1)throw Error('Sensor register')
  })
  // Form the short annular shoulders against the pod. Separate sockets
  // keep the pilot and photocell clear of overlapping faces at a distance.
  b.at(pt(0,-c,34),0,()=>{
   turned(b,[[3.35,-.76],[4.8,0]],12,seal)
   b.disc(pt(0,-.76,0),nY,.00335,M.optic,12)
  })
  b.at(pt(0,-c,-39),0,()=>{
   turned(b,[[1.61,-.68],[3,0]],8,silicone)
   b.disc(pt(0,-.68,0),nY,.00161,M.bright('#a1e7a8',1.55,'server'),8)
  })
 })
}

export function strip(b:Model,p:Vec,len:number,w:number,col:string,power:number,mode:Circuit='house',emit=7,range=7){
 if(w>len){b.at(p,Math.PI/2,()=>strip(b,O,w,len,col,power,mode,emit,range));return}
 const family=factors(b,mode),a=w*500,L=len*1000
 if(power)b.light([p[0],p[1]-.045,p[2]],nY,col,power,[w,len],range,mode,X)
 b.at(p,0,()=>{
  const controlled=mode==='house'&&len>2.19&&len<3.8&&w>.087
  casing(b,a,L,family)
  luminous(b,a,L,L*.5-(controlled?110:0),family,col,mode,emit)
  if(family==='architectural')architecturalMount(b,a,L)
  for(const k of sides){
   b.at(pt(0,0,k*L*.5),k>0?0:Math.PI,()=>closure(b,a,family))
   if(family==='industrial'||family==='task')spring(b,a,k*L*.339)
  }
  if(family==='sealed')for(let k=0;k<4;k++)catchPair(b,a,(k-1.5)*660)
  if(family==='sealed')entry(b,-L/2+69,true)
  if(family==='commercial')entry(b,-L*.422,false)
  if(family==='task'&&b.room==='plant')bench(b,a,L)
  if(controlled)controls(b,a,L*.5-110,family)
 })
}
