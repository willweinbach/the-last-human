/** Side rails carry the rungs. A separate open wireway at the back of
 * each North Hall ladder lets rack risers pass without crossing the rungs. */
import {rooms,seeded,type Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import * as M from '../material.ts'
import {bezier,TAU,unit} from '../frame.ts'
import {brush,jacketFilm,pile} from '../wiring/stock.ts'
import {jumpers} from './hooks.ts'
import {castBox} from './enclosure.ts'
import {bolt} from '../sitekit.ts'
import {epdm,liner,rolled,signs,zincPlate,stock,fold} from './metal.ts'
import {bayPositions,channel,clearRegister,crossing,ductSeat,hallBays,hanger,stockH,stop,trayBottom} from './support.ts'

const web=M.surface('#e7e8e6',.456,.535,'zinc',1.38)
const wrap=pile
const copper=M.tint(M.braid,'#cca98a')
const black=M.surface('#323434',.541,.061,'lead')
const blue=M.surface('#2d4b67',.527,.086,'lead')
const vault=(b:Model)=>b.room==='compute'||b.room==='archive'

function expansion(b:Model,x:number,z:number,k:number,flex:boolean,h:number){
 // The 76 mm crossovers have a shallower web between their folded returns.
 // Keep the washer seats and the whole plate between those returns.
 const shallow=h<.1,center=shallow?(h-.0045)*.5:.061
 const height=shallow?.058:.092,row=shallow?.0155:.025
 b.at([x,center,z],k*Math.PI*.5,()=>{
  b.box([0,0,.01],[.253,height,.007],zincPlate)
  b.face([0,0,.0137],.003,height-.001,M.iron)
  for(const dx of signs)for(const dy of signs){
   const u=.093*dx,v=row*dy
   b.disc([u,v,.0138],[0,0,1],.013,rolled,8)
   bolt(b,[u,v,.014],.0092,M.darkSteel,false)
  }
  if(!flex)return
  // Mount each lug above the obround cutouts. The braid runs straight
  // into the side of each ferrule and stops short of its captive bolt.
  const lug=.0235
  const bow=bezier([-.169,lug,.014],[-.111,-.042,.069],[.111,-.042,.069],[.169,lug,.014],10)
  b.cable([[-.1835,lug,.014],...bow,[.1835,lug,.014]],.0062,copper,6)
  for(const s of signs){
   b.box([s*.197,lug,.014],[.037,.021,.014],M.ferrule)
   bolt(b,[s*.197,lug,.021],.0083,M.darkSteel)
  }
 })
}

/** Punched ladder rail. The opposing sides of the zinc web are 2 mm
 * apart. Each obround is empty space with a separate burnished cut wall. */
function pierce(b:Model,x:number,z:number,l:number,h:number){
 const {s,style}=stock(b,web)
 const cut=stock(b,rolled).style
 const count=Math.max(1,Math.round(l/.409))
 const stride=l/count,d=stride*.5,a=.043,r=.011,c=r*.7071
 const low=-.0065,hi=h+.002,y=(hi+low)*.5
 // Each point on the opening has a matching point on the outside of
 // this section of sheet. Walking both loops preserves a continuous UV.
 const w=d*.72
 const inside=[[-a,-r],[a,-r],[a+c,-c],[a+r,0],[a+c,c],[a,r],[-a,r],[-a-c,c],[-a-r,0],[-a-c,-c]]
 const outside=[[-w,low],[w,low],[d,low],[d,y],[d,hi],[w,hi],[-w,hi],[-d,hi],[-d,y],[-d,low]]
 const n=inside.length
 s.reserve(count*n*8,count*n*18)
 const nx=b.frame.axis([1,0,0]),mx=b.frame.axis([-1,0,0])
 for(let j=0;j<count;j++){
  const t=z+(j+.5)*stride-d*count
  const loops=[-.001,.001].map(q=>inside.map(([u,v],i)=>{
   const U=t+u,V=y+v,A=t+outside[i][0],B=outside[i][1]
   const p=b.frame.world([x+q,V,U]),a=b.frame.world([x+q,B,A])
   const k=s.vertices
   s.put(p,q>0?nx:mx,U*web.repeat,V*web.repeat,style)
   s.put(a,q>0?nx:mx,A*web.repeat,B*web.repeat,style)
   return {p,k}
  }))
  for(let i=0;i<n;i++){
   const k=(i+1)%n,p=loops[0][i],q=loops[0][k],j0=loops[1][i],j1=loops[1][k]
   s.quad(p.k,p.k+1,q.k+1,q.k)
   s.quad(j0.k,j1.k,j1.k+1,j0.k+1)
   const u=inside[k][0]-inside[i][0],v=inside[k][1]-inside[i][1]
   const N=b.frame.axis(unit([0,u,-v]))
   const d=Math.hypot(u,v)*rolled.repeat,k0=s.vertices
   s.put(p.p,N,0,0,cut);s.put(q.p,N,d,0,cut)
   s.put(j1.p,N,d,.002*rolled.repeat,cut);s.put(j0.p,N,0,.002*rolled.repeat,cut)
   s.quad(k0,k0+1,k0+2,k0+3)
  }
 }
}

function rail(b:Model,x:number,L:number,h:number,welded:boolean,perforated:boolean){
 const k=Math.sign(x),m=Math.max(1,Math.ceil(L/3.062))
 const lip:[number,number][]=[
  [-.022,0],[-.022,-.0085],[-.020,-.0105],[.020,-.0105],[.022,-.0085],
  [.022,0],[.018,0],[.018,-.0065],[-.018,-.0065],[-.018,0],[-.022,0]
 ]
 const top=lip.map(([u,v])=>[x+u,h-.0045-v] as [number,number]).reverse()
 const bottom=lip.map(([u,v])=>[x+u,v] as [number,number])
 for(let j=0;j<m;j++){
  const z=L*((j+.5)/m-.5),l=L/m-.002,c=x+k*.006
  if(perforated)pierce(b,c,z,l,h)
  else b.box([c,(h-.0045)*.5,z],[.002,h+.0085,l],web,0,51)
  fold(b,top,z-l*.5,z+l*.5,M.zinc)
  fold(b,bottom,z-l*.5,z+l*.5,M.zinc)
  if(!welded&&j)expansion(b,x,L*(j/m-.5),k,j%3===1,h)
 }
}

/** Preserve the original opening between the two walls. The recessed
 * firestop is visible around, rather than on top of, the ladder ends. */
function sleeves(b:Model,L:number,w:number){
 const [x1,z1,x2,z2]=rooms[b.room].bounds
 for(const s of signs){
  const [x,,z]=b.frame.world([0,0,s*L*.5])
  const clearance=Math.min(x-x1,x2-x,z-z1,z2-z)
  if(clearance>.41)continue // The plant's positive end bends into an existing riser.
  // The two crossovers pass through a lined doorway. Keep the face of
  // the firestop in front of its upper return panel at either end.
  const d=Math.max(.041,clearance-.035),lip=Math.max(.028,.125-clearance)
  b.at([0,.06,s*(L*.5-lip)],s<0?0:Math.PI,()=>{
   castBox(b,[0,0,-d*.5],w+.148,.227,d,.004,M.darkSteel,2)
   castBox(b,[0,0,.006],w+.072,.164,.016,.003,liner,2)
   for(const k of signs)for(const t of signs)bolt(b,[k*(w*.5+.054),t*.082,0],.0081,rolled)
  })
 }
}

function exit(b:Model,side:number,L:number){
 // The riser centre lines occupy |world X| 2.224..2.285. The two soft
 // brushes close against their outside edges. No solid spans this slot.
 for(const k of signs){
  const x=side*(.216+k*.066)
  // Match the 3.0263 m bearing face of the shared rack and hub headers.
  b.box([x,.0079,0],[.009,.0328,L],rolled,0,15)
  b.box([x-side*k*.005,.006,0],[.006,.027,L],epdm,0,15)
  b.box([x-side*k*.015,.002,0],[.015,.018,L],brush,0,15)
 }
 // A closed crossmember only between neighboring boxes.
 for(const [center,n] of [[-10.356,6],[0,14],[10.356,6]]){
  for(let j=0;j<=n;j++){
   const z=center+(j-.5*n)*.706
   b.box([side*.225,.001,z],[.154,.022,.034],web,0,60)
  }
 }
}

export const bed=-(stockH+trayBottom)

function support(b:Model,p:Vec,L:number,w:number,hall:number,cross:boolean){
 const secondary=b.room==='compute'&&Math.abs(p[2]+6.6)>1
 const central=vault(b)&&Math.abs(p[2]+6.6)<.02
 const slots=hall?hallBays:cross?crossing:bayPositions(secondary?17.45:L)
 if(central){
  const z=-Math.sign(p[0])*6.488
  slots[slots.indexOf(slots.reduce((a,c)=>Math.abs(z-c)<Math.abs(a-z)?c:a))]=z
 }
 for(const slot of slots){
  const z=clearRegister(b,slot,w*.5+.052)
  channel(b,0,bed,z,w+.164)
  for(const s of signs){
   const x=s*(w/2+.052)
   const beneathHall=hall&&s!==hall
   const beneathCompute=secondary&&s===-Math.sign(p[2]+6.6)
   const hi=beneathHall?ductSeat-p[1]:beneathCompute?4.08-.451*.5-.014-stockH-p[1]:stop(b,x,z)
   hanger(b,x,z,bed,hi)
   // Claw returns over the exposed toe of the ladder.
   b.box([s*(w/2+.027),-.002,z],[.013,.023,.03],zincPlate)
   b.box([s*(w/2+.018),.009,z],[.027,.006,.03],rolled)
  }
 }
}

/** Find tangent lines to the actual jackets at this rung gap. Intersections
 * of adjacent tangents produce a tensioned strap, even if one cable sags.
 * Both edges are closed and the lining and outer face share a continuous UV. */
function band(b:Model,z:number,group:Vec[]){
 const n=12,{s,style}=stock(b,wrap)
 const tangent=Array.from({length:n},(_,i)=>{
  const a=i*TAU/n,u=Math.cos(a),v=Math.sin(a)
  return {u,v,h:Math.max(...group.map(([x,y,r])=>x*u+y*v+r))+.00018}
 })
 const point=(i:number,d:number):Vec=>{
  const a=tangent[i%n],c=tangent[(i+1)%n],det=a.u*c.v-a.v*c.u
  return [((a.h+d)*c.v-(c.h+d)*a.v)/det,((c.h+d)*a.u-(a.h+d)*c.u)/det,0]
 }
 const sides=[-1,1] as const
 const width=.017,thickness=.00108
 let u=0
 s.reserve((n+1)*8,n*24)
 for(let i=0;i<=n;i++){
  const a=(i+.5)*TAU/n,x=Math.cos(a),y=Math.sin(a)
  const inside=point(i,0),outside=point(i,thickness)
  if(i){
   const p=point(i-1,thickness)
   u+=Math.hypot(outside[0]-p[0],outside[1]-p[1])*wrap.repeat
  }
  for(const k of sides){
   const edge=z+k*width*.5,v=(k>0?width:0)*wrap.repeat
   const outer=b.frame.world([outside[0],outside[1],edge])
   const inner=b.frame.world([inside[0],inside[1],edge])
   s.put(outer,b.frame.axis([x,y,0]),u,v,style)
   s.put(inner,b.frame.axis([-x,-y,0]),u,v,style)
   s.put(outer,b.frame.axis([0,0,k]),u,v,style)
   s.put(inner,b.frame.axis([0,0,k]),u,v+k*thickness*wrap.repeat,style)
  }
  if(!i)continue
  const j=s.vertices-8
  s.quad(j-8,j,j+4,j-4)
  s.quad(j-3,j+5,j+1,j-7)
  s.quad(j-2,j+6,j+7,j-1)
  s.quad(j-5,j+3,j+2,j-6)
 }
 const [left,bottom]=point(8,thickness)
 b.box([left+.013,bottom-.0018,z],[.024,.004,.019],M.abs,0,59)
 b.box([left+.024,bottom-.0051,z],[.035,.003,.015],M.loomTape,0,59)
}

function bundles(b:Model,p:Vec,L:number,w:number,style:number,hall:number,rungs:number){
 const rnd=seeded(Math.round(L*1006+p[2]*296+p[0]*48))
 const bend=b.room==='plant',half=w*.5
 const lo=hall<0?-.134:-half+.025,hi=hall>0?.134:half-.025
 const n=bend?Math.floor(w/.035):Math.max(2,Math.floor((hi-lo)/.027))
 const pitch=bend?.033:(hi-lo)/n
 const radius=Array.from({length:n},(_,i)=>bend?.0163:i%5===0?.0067:i%5===2?.0087:Math.min(.01191,.0094+.0031*rnd()))
 const x=(i:number)=>(i-(n-1)*.5)*pitch+(bend?0:(hi+lo)*.5-((i%4)-1.5)*.002)
 const paths:Vec[][]=[]
 for(let i=0;i<n;i++){
  const r=radius[i],phase=rnd()*TAU,group=Math.floor(i/4)
  const points:Vec[]=[]
  // A horizontal run has bottom vertices directly on the lip of each
  // C-section. At the Plant turn, match the seven-sided vertical bundle.
  // Its lowest vertex is a quarter sector away from the downward normal.
  const count=bend?5:i===0?rungs*2:Math.max(2,Math.round(rungs/7))
  const slack=.00248+.00045*Math.cos(phase)
  const seat=trayBottom+(bend?Math.cos(Math.PI/14):1)*r
  for(let j=0;j<=count;j++){
   if(bend){
    // The free tails fan into the turn AFTER the final rung. The next
    // run starts 33 mm short of the tray end, already level at that point.
    const z=j===0?-L*.5:L*.5-[0,.123,.099,.075,.05,.033][j]
    const t=[0,0,.256,.733,1,1][j],end=.028+.005*Math.cos((n-1-i)*1.461)
    const drift=.0016*(group-(Math.ceil(n/4)-1)*.5)
    points.push([x(i)+drift*(1-t),seat+(end-seat)*t,z])
    continue
   }
   const z=j/count*L-L*.5
   const swing=.00053*Math.sin(z*2+phase)+.0014*Math.sin(z+group*.25)
   // A fine lead sags between supports. Lift its centre over each hollow
   // rung so both outer edges of the 32 mm channel carry the load.
   const sag=i!==0?0:j%2===0?slack:-slack*.016/(L/count-.016)
   points.push([x(i)+swing,seat-sag,z])
  }
  const tone=style===0?[1,1,0,1,4,4,5,4,3,3,5,1,2,1,0,1,3]:style===1?[0,1,1,0,5,4,5,5,1,2,2,1,3,3,9,3]:[4,4,7,5,1,4,4,0,5]
  const color=bend?((n-1-i)%3?black:blue):jacketFilm(tone[i%tone.length],r)
  paths.push(points)
  b.cable(points,r,color,bend?7:8)
 }
 const spaces=Math.max(1,Math.floor(L/1.58))
 for(let i=0;i<spaces;i++){
  const g=(i*3+style)%Math.max(1,Math.floor(n/4)),j=g*4,k=Math.min(n-1,j+3)
  const z=(Math.round((i+.54)*rungs/spaces)/rungs-.5)*L
  const group:Vec[]=[]
  for(let h=j;h<=k;h++){
   const path=paths[h],q=path.findIndex(p=>p[2]>z)
   const a=path[q-1],c=path[q],t=(z-a[2])/(c[2]-a[2])
   group.push([a[0]+t*(c[0]-a[0]),a[1]+t*(c[1]-a[1]),radius[h]])
  }
  band(b,z,group)
 }
}

/** The office and operations rig supplies its own matching splice and
 * sleeve geometry. In the plant the three eastern ends feed cableDrop. */
export function tray(b:Model,p:Vec,L:number,w=.5,a=0,style=0){
 const hall=b.room==='spine'&&Math.abs(a)<.01?Math.sign(p[0]):0
 const cross=b.room==='spine'&&!hall
 const custom=b.room==='staff'||b.room==='ops'
 b.at(p,a,()=>{
  for(const k of signs)rail(b,k*w*.5,L,cross?.076:.122,custom,!!hall&&k!==hall||cross)
  const n=Math.max(1,Math.round(L/.3048))
  const left=hall<0?-.147:-w*.5-.005,right=hall>0?.147:w*.5+.005
  for(let i=0;i<n;i++){
   const z=(i+.5)*L/n-L*.5,x=(left+right)/2
   // The open C is formed from a single strip. Two shoulders carry the
   // wire jackets. The lower return reflects the surrounding machinery.
   const half=(right-left)*.5
   b.at([x,0,z],Math.PI/2,()=>fold(b,[
    [-.016,trayBottom],[-.016,-.003],[-.014,-.005],[.014,-.005],
    [.016,-.003],[.016,trayBottom],[.014,trayBottom],[.014,-.003],
    [-.014,-.003],[-.014,trayBottom],[-.016,trayBottom]
   ],-half,half,M.zinc))
  }
  if(hall){exit(b,hall,L);jumpers(b,hall,w,L)}
  support(b,p,L,w,hall,cross)
  if(!custom)sleeves(b,L,w)
  bundles(b,p,L,w,style,hall,n)
 })
}
