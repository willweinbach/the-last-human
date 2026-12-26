/** Flanged LC duplex inserts. Positions on the two registered 2160 × 3840
 * plates are measured in source pixels. Both use the same ferrule pitch. */
import {seeded,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {TAU,unit} from '../frame.ts'
import {U,datum,type Rand} from './stock.ts'
import {podY} from './terminals.ts'

const flange=.0277,mouth=.0327,offset=.00338
const scans=[M.photograph('socketDetail','#e6e6e8',.451,.034),M.photograph('socketAqua','#bfc8cc',.455,.035)]
const colours=[['#e5e4de','#e9e8e8','#e1e2e4'],['#bfcac7','#bdc5c5','#c5cbc8']]
const edge=[[-1,-1],[1,-1],[1,1],[-1,1]]

// The die wall meets the front on a short roll. Keep a separate normal on
// each side of the corner, with the front tangent shared across the lip.
function mould(b:Model,x:number,y:number,z:number,w:number,h:number,depth:number,lip:number,m:M.Paint,rnd:Rand){
 const {s,style}=b.patchData(m)
 s.reserve(24,48)
 for(let j=0;j<4;j++){
  const start=s.vertices,a=edge[j],c=edge[(j+1)%4]
  const normal=b.frame.axis([(c[1]-a[1])*.5,(a[0]-c[0])*.5,0])
  // Cut the returns from the polymer on either side of the fasteners.
  // Leave scratches at the same scale across the roll and straight wall.
  const span=j%2?h:w,texels=486/span,dx=rnd()<.5?-1:1
  const u0=rnd()<.5?421:1732,v0=(rnd()<.5?357:3424)+(rnd()-.5)*228
  for(const [i,k] of [a,c]){
   const u=(u0+243*dx*(j%2?k:i))/2160
   const side=i*w*.5,up=k*h*.5
   s.put(b.frame.world([x+side,y+up,z-depth]),normal,u,(v0+depth*.5*texels)/3840,style)
   s.put(b.frame.world([x+side,y+up,z-lip]),normal,u,(v0+(lip-depth*.5)*texels)/3840,style)
   s.put(b.frame.world([x+side-i*lip,y+up-k*lip,z]),b.frame.n,u,(v0-(depth*.5+(Math.SQRT2-1)*lip)*texels)/3840,style)
  }
  s.quad(start,start+3,start+4,start+1)
  s.quad(start+1,start+4,start+5,start+2)
 }
 return {width:w-2*lip,height:h-2*lip}
}

// The two ears have different seat offsets on the scan. Register each to
// its own clamping axis, independently of the patch and its keyed opening.
function ear(b:Model,x:number,y:number,sign:number,m:M.Paint,rnd:Rand,face:{width:number,height:number}){
 const at=sign>0?.01036:.01005,outer=face.height*.5
 const top=rnd()<.5,cy=top?390:3400
 const dy=(top?-365:406)/(outer-at)
 const u=(rnd()<.5?-1:1)*(958+20*rnd())
 const v=cy+dy*((sign>0?outer:0)-at)
 b.face([x,y+sign*outer*.5,flange],face.width,outer,
  M.portion(m,(1078-u)/2160,v/3840,2*u/2160,-sign*dy*outer/3840))
 // A shallow button covers the old drive. Its dark steel carries the
 // photographed tool marks at a different tightening angle on every ear.
 const head={...m,color:rnd()<.7?'#c8c9c7':'#aaafb1',metal:.68,rough:.32+.076*rnd()}
 const {s,style}=b.patchData(head)
 const n=12,start=s.vertices,angle=TAU*rnd(),yy=y+sign*at
 s.reserve(n+1,n*3)
 s.put(b.frame.world([x,yy,flange+.00045]),b.frame.n,1078/2160,cy/3840,style)
 for(let j=0;j<n;j++){
  const t=j*TAU/n,c=Math.cos(t),d=Math.sin(t)
  const p=b.frame.world([x+c*.00183,yy+d*.00183,flange])
  const normal=b.frame.axis(unit([c*.72,d*.72,1]))
  s.put(p,normal,(1078+237*Math.cos(t+angle))/2160,(cy-237*Math.sin(t+angle))/3840,style)
  s.tri(start,start+1+j,start+1+(j+1)%n)
 }
}

// Project the cap scan across the roundover and end. Unroll a strip cut
// from the same polymer around the drafted skirt, with its seam underneath.
function cap(b:Model,x:number,y:number,m:M.Paint,rnd:Rand,n:number){
 const {s,style}=b.patchData(m)
 const start=s.vertices,angle=rnd()*TAU
 const cosine=Math.cos(angle),sine=Math.sin(angle)
 const end=.03496+.00019*rnd(),shoulder=end-.00022
 const [cx,cy]=rnd()<.5?[574,1948]:[1574,1941]
 const slope=(.00281-.00266)/(shoulder-mouth)
 const put=(p:Vec,normal:Vec,u:number,v:number)=>s.put(b.frame.world(p),b.frame.axis(normal),
  (cx+u*cosine-v*sine)/2160,(cy-u*sine-v*cosine)/3840,style)
 s.reserve(4*n+2,3*(5*n-2))
 for(let j=0;j<=n;j++){
  const t=TAU*(j%n)/n,c=Math.sin(t),d=-Math.cos(t)
  const u=618*(j/n-.5),wall=unit([c,d,slope])
  const rim:Vec=[x+c*.00266,y+d*.00266,shoulder]
  put([x+c*.00281,y+d*.00281,mouth],wall,u,-39)
  put(rim,wall,u,39)
  if(j===n)break
  put(rim,wall,380*c,380*d)
  put([x+c*.00244,y+d*.00244,end],unit([c*.063,d*.063,1]),346*c,346*d)
  const a=start+4*j,k=start+4*((j+1)%n)
  s.quad(a,a+4,a+5,a+1)
  s.quad(a+2,k+2,k+3,a+3)
  if(j>0&&j<n-1)s.tri(start+3,a+3,k+3)
 }
}

export function receiver(b:Model,x:number,y:number,pair:number,loaded:boolean){
 // Derive local variation from the installed position. Never advance the
 // cabinet's routing generator when adjusting a finish or seating depth.
 const [i,j,k]=b.frame.world([x,y,0])
 const rnd=seeded(Math.round(i*1e5)+Math.round(j*1e5)*331+Math.round(k*1e5)*997)
 const m=M.tint(scans[pair],colours[pair][Math.floor(3*rnd())])
 const plate=mould(b,x,y,flange,.0146,.026,.0021,.00014,m,rnd)
 for(const sign of [-1,1])ear(b,x,y,sign,m,rnd,plate)
 const {width,height}=mould(b,x,y,mouth,.01428,.01196,mouth-flange,.00019,m,rnd)
 // Both white circles must sit inside the actual cap roots. The latch
 // remains above the paired ports even if the moulding is mirrored.
 const u=width*.5*500/offset*(rnd()<.5?-1:1)
 b.face([x,y,mouth],width,height,M.portion(m,(1074-u)/2160,
  (1945-(height*.5-podY)*153000)/3840,2*u/2160,height*153000/3840))
 if(loaded)return
 // Across all racks give the 1.35 m service rows the tightest chord
 // tolerance. Keep the full profile and sector count at every distance.
 const row=Math.round((y-datum)/U-.5)
 const n=Math.max(15,32-4*Math.abs(row-26))
 for(const sign of [-1,1]){
  const tint=colours[pair][Math.floor(rnd()*3)]
  cap(b,x+sign*offset,y+podY,{...m,color:tint,rough:.48+.082*rnd(),metal:.012},rnd,n)
 }
}
