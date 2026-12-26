/** Objects left on the security counter. +Z is the visitor side, Y=0 is the worktop. */
import type {Vec} from '../../../shared/site.ts'
import type {Model} from '../geometry.ts'
import {O,Y,TAU,bezier,add,sub,unit,cross,mul,dot,len} from '../frame.ts'
import {stock} from '../suspension/metal.ts'
import * as M from '../material.ts'
import {satin,navy,vulcan,paper,ring,pair} from './hardware.ts'
const blue=M.surface('#243451',.24,.178,'varnish')
const coffeeSlip=M.surface('#9a6041',.343,.04,'pigment')
const oxblood=M.surface('#612a23',.46,.08,'hide')
const pageEdge=M.surface('#cbb99c',.795,.013,'paper')
const cupGlaze=M.tint(M.stoneware,'#bac6bb')
const thinGold=M.surface('#d4a04d',.288,.725,'swirls')
const clearSeal={...M.clear,rough:.16}

// Each profile ring is in millimetres. Its finish runs to the next ring.
// Enamel lines and grip grooves use adjacent sections of the same surface.
// The two sides of a change in material use the same positions and normals.
const coffeeRadius=37.84
type Course=[axial:number,radius:number,finish:M.Paint,stain?:number]
function turnProfile(b:Model,rings:Course[],n:number,cup=false){
 const last=rings.length-1
 const axis=(x:number,y:number,h:number):Vec=>cup?[x,h,-y]:[x,y,h]
 const slope:Vec[]=[],distance=[0]
 for(let j=0;j<last;j++){
  const h=rings[j+1][0]-rings[j][0],r=rings[j+1][1]-rings[j][1]
  slope.push(unit([h,-r,0]))
  distance.push(distance[j]+Math.hypot(h,r))
 }
 const phase=(b.frame.p[0]*.73+b.frame.p[2]*.44)%1
 for(let a=0,c=0;a<last;a=c){
  const [,radius,m]=rings[a],{s,style}=stock(b,m)
  let lo=radius,hi=radius
  do {
   const r=rings[++c][1]
   lo=Math.min(lo,r);hi=Math.max(hi,r)
  }while(c<last&&rings[c][2]===m)
  // Put the pen's seam underneath. Use whole scan periods at the mug's seam.
  const repeat=m.repeat*.001,span=TAU*Math.sqrt(lo*hi)*repeat
  const width=cup?Math.max(1,Math.round(span)):span
  s.reserve((n+1)*(c-a+1),n*(c-a)*6)
  for(let j=a;j<=c;j++){
   const [h,r,,stain]=rings[j],q=unit(add(slope[Math.max(0,j-1)],slope[Math.min(j,last-1)]))
   for(let i=0;i<=n;i++){
    const theta=TAU*((i%n)/n-(cup?0:.25)),x=Math.cos(theta),y=Math.sin(theta)
    const rise=stain?1.26*Math.sin(2.28+theta+phase)+.41*Math.cos(5*theta)+stain*.32*Math.sin(9*theta+phase):0
    const p=axis(r*x,r*y,h+rise)
    const normal=axis(x*q[0],y*q[0],q[1])
    const k=s.vertices
    const u=m===M.coffee?(coffeeRadius+p[0])*repeat:phase+width*(i/n-.5)
    const v=m===M.coffee?(coffeeRadius+p[2])*repeat:(rise-distance[j])*repeat
    s.put(b.frame.world(mul(p,.001)),b.frame.axis(normal),u,v,style)
    if(j>a&&i)s.quad(k-n-2,k-n-1,k,k-1)
   }
  }
 }
}

// A rolled handle with flared roots. At each root follow the turned wall,
// including the individual facets, so the flared clay ends within the glaze.
function handle(b:Model,rings:Course[],facets:number){
 const a=bezier([.049,.087,0],[.069,.087,0],[.085,.085,0],[.079,.062,0],20)
 const d=bezier([.079,.062,0],[.073,.039,0],[.063,.029,0],[.046,.029,0],20)
 const path=[...a,...d.slice(1)],last=path.length-1,n=20
 const rows:Vec[][]=[]
 const flare=[[-.19,2.69],[.08,2.21],[.35,1.34],[.85,.69],[1.71,.26],[2.69,.075]]
 function foot(upper:boolean){
  for(const [depth,rise] of upper?flare:flare.slice().reverse()){
   rows.push(Array.from({length:n},(_,k)=>{
    const theta=TAU*(k/n+.5)
    const y=(upper?87:29)+(upper?1:-1)*Math.cos(theta)*(6.4+rise)
    const z=(7.9+rise)*Math.sin(theta)
    const i=rings.findIndex(([h])=>h>=y)
    const [h,r]=rings[i-1],[h1,r1]=rings[i],R=r+(r1-r)*(y-h)/(h1-h)
    const step=TAU/facets,angle=(Math.floor(Math.asin(z/R)/step)+.5)*step
    const x=(R*Math.cos(step/2)-z*Math.sin(angle))/Math.cos(angle)
    return mul([x+depth,y,z],.001)
   }))
  }
 }
 foot(true)
 for(let j=0;j<=last;j++){
  const p=path[j],before=path[Math.max(0,j-1)],after=path[Math.min(last,j+1)]
  const dir=j===0?[1,0]:j===last?[-1,0]:unit(sub(after,before))
  rows.push(Array.from({length:n},(_,k)=>{
   const angle=TAU*(k/n+.5),x=Math.cos(angle)*.0064
   return add(p,[-dir[1]*x,dir[0]*x,.0079*Math.sin(angle)])
  }))
 }
 foot(false)
 const {s,style}=stock(b,cupGlaze)
 s.reserve(rows.length*(n+1),(rows.length-1)*n*6)
 let arc=0
 for(let j=0;j<rows.length;j++){
  const lo=rows[Math.max(0,j-1)],hi=rows[Math.min(rows.length-1,j+1)],row=rows[j]
  for(let k=0;k<n;k++)arc+=len(sub(row[k],lo[k]))/n
  for(let k=0;k<=n;k++){
   const t=k%n,p=row[t],run=sub(hi[t],lo[t]),across=sub(row[(t+1)%n],row[(t+n-1)%n])
   const normal=unit(cross(across,run))
   const i=s.vertices
   s.put(b.frame.world(p),b.frame.axis(normal),.045*k/n*cupGlaze.repeat,-arc*cupGlaze.repeat,style)
   if(j&&k)s.quad(i-n-2,i-n-1,i,i-1)
  }
 }
}

export function mug(b:Model,p:Vec,yaw:number,fill=.082){
 b.at(p,yaw,()=>{
  const n=72,body=cupGlaze,lip=M.stoneware,wet=M.tint(body,'#d9c6ad'),tide=M.tint(coffeeSlip,'#b38359')
  const level=fill*1000
  const rings:Course[]=[
   [2.1,28,lip],[1.76,29.1,lip],[.28,30.06,lip],[0,30.73,lip],[.09,32.65,lip],[.62,33.13,lip],
   [2.74,33.31,body],[3.5,34.26,body],[5.3,36.92,body],[8,38.67,body],
   [12.51,40.1,body],[20.4,41.13,body],[40.34,42.63,body],[69.3,44,body]
  ]
  // Gilt and cobalt on a continuous taper.
  for(const y of [91,92,94,95,97,98])rings.push([y,44+(y-69.3)/39.6,y===94?navy:y===91||y===97?thinGold:body])
  rings.push([108.9,45,body],[110.26,44.92,lip],[111.33,44.42,lip],
   [112.19,43.63,lip],[112.7,42.64,lip],[112.77,41.59,lip],[112.42,40.57,lip],
   [111.71,39.78,lip],[110.73,39.31,lip],[109.53,39.2,lip],
   [101.49,39.2,tide,1],[100.56,39.2,wet,-1],[level+.7,39.2,coffeeSlip],
   [level+.26,38.97,coffeeSlip],[level+.04,38.52,M.coffee],[level,coffeeRadius,M.coffee])
  turnProfile(b,rings,n,true)
  // Keep the cap in local axes. A world-aligned disc leaves crescents
  // between the rotating vertices of the cup and a fixed polygon.
  function cap(y:number,r:number,mat:M.Paint,dir:number){
   const {s,style}=stock(b,mat),i=s.vertices,q=mat.repeat
   const normal=b.frame.axis([0,dir,0])
   s.reserve(n+1,n*3)
   s.put(b.frame.world([0,y,0]),normal,r*q,r*q,style)
   for(let j=0;j<n;j++){
    const angle=TAU*j/n*dir,x=Math.cos(angle)*r,z=-Math.sin(angle)*r
    s.put(b.frame.world([x,y,z]),normal,(r+x)*q,(r+dir*z)*q,style)
    s.tri(i,i+j+1,i+(j+1)%n+1)
   }
  }
  cap(.0021,.028,lip,-1)
  cap(fill,coffeeRadius*.001,M.coffee,1)
  handle(b,rings,n)
  // A displaced coffee ring marks where the mug was before the call.
  const {s,style}=stock(b,coffeeSlip)
  s.reserve(82,240)
  for(let j=0;j<=40;j++){
   const a=.36+j*.1176,r=.032+.00039*Math.cos(a*7)
   const w=.00018+.00067*Math.pow(Math.sin(j*Math.PI/40),.4)*(.8+.24*Math.cos(a*16))
   for(const side of pair){
    const R=r+side*w
    s.put(b.frame.world([-.029+Math.sin(a)*R,.000056,.024+Math.cos(a)*R]),b.frame.axis(Y),a*.08,side*w*coffeeSlip.repeat,style)
   }
   const k=s.vertices
   if(j)s.quad(k-4,k-3,k-1,k-2)
  }
  for(let i=0;i<6;i++)b.disc([-.044-i*.0051,.000053,.048+Math.sin(i*7.32)*.006],Y,.00044+.00132*Math.abs(Math.cos(i*4.39)),coffeeSlip,10)
 })
}

// The high point of the rubber grip and the rear collar are the two
// bearing circles. Tilt once so both are tangent to the support plane.
const gripZ=.03335,gripR=.00593,collarZ=.128,collarR=.0057
const penPitch=Math.atan2(gripR-collarR,collarZ-gripZ)
const seatHeight=gripZ*Math.sin(penPitch)+gripR*Math.cos(penPitch)
const gripContactZ=gripZ*Math.cos(penPitch)-gripR*Math.sin(penPitch)

// Pressed pocket clip. The curled tip turns back into the lacquer.
function clip(b:Model){
 const profile=[
  [125.6,4.44,1.9],[125.6,6.1,1.94],[125.35,7.06,2.23],[124.73,7.63,2.48],
  [123.7,7.95,2.61],[121.3,8.05,2.54],[104.8,8.28,1.86],[96.12,8.15,1.74],
  [94.13,7.91,2.21],[93.36,7.46,2.4],[93.15,6.94,2.22],[93.37,6.13,1.71],
  [93.69,5.67,1.4],[94.41,5.28,1.16],[95,4.72,.93]
 ]
 const {s,style}=stock(b,satin),n=12
 s.reserve((n+1)*profile.length,6*n*(profile.length-1))
 let distance=0
 for(let j=0;j<profile.length;j++){
  const [z,y,w]=profile[j],[z0,y0]=profile[Math.max(0,j-1)],[z1,y1]=profile[Math.min(profile.length-1,j+1)]
  const d=unit([0,y1-y0,z1-z0])
  distance+=Math.hypot(z-z0,y-y0)
  for(let k=0;k<=n;k++){
   const theta=TAU*(k%n)/n,x=Math.cos(theta),h=Math.sin(theta)
   const p:Vec=[x*w,y+d[2]*h*.36,z-d[1]*h*.36]
   const normal=unit([x*.36,d[2]*h*w,-d[1]*h*w])
   const i=s.vertices
   s.put(b.frame.world(mul(p,.001)),b.frame.axis(normal),k/n*.008*satin.repeat,-distance*.001*satin.repeat,style)
   if(j&&k)s.quad(i-n-2,i-n-1,i,i-1)
  }
 }
}

/** The supplied height is the supporting surface. The point faces local −Z. */
export function pen(b:Model,p:Vec,yaw:number,barrel=blue){
 b.at(add(p,[0,seatHeight,0]),yaw,()=>{
  const nib=M.tint(M.polished,'#9c9b94'),tip=M.polished
  const rings:Course[]=[
   [0,.24,nib],[.12,.33,nib],[.31,.39,tip],[1.85,.414,tip],[2.05,.52,tip],
   [3.84,.72,tip],[4.28,1.08,tip],[19.7,4.21,tip],[22,4.66,tip],[22.79,4.68,vulcan],
   [23.14,5.08,vulcan],[23.82,5.39,vulcan],[25.1,5.51,vulcan]
  ]
  for(let j=0;j<11;j++){
   const z=gripZ*1000+(j-2)*2,r=gripR*1000-.028*Math.abs(j-2)
   rings.push([z-.67,5.47,M.abs],[z-.38,r-.09,M.abs],[z,r,M.abs],[z+.39,r-.09,M.abs],[z+.67,5.47,vulcan])
  }
  rings.push([56.66,5.44,vulcan],[57.3,5.32,vulcan],[57.75,5.23,thinGold],
   [58.18,5.57,thinGold],[59.47,5.57,thinGold],[59.82,5.19,barrel],
   [61.05,5.11,barrel],[91,5.28,barrel],[122.1,5.34,barrel],[126.71,5.32,thinGold],
   [127.18,5.62,thinGold],[collarZ*1000,collarR*1000,thinGold],[128.89,5.53,barrel],
   [129.23,5.19,barrel],[131.12,4.99,barrel],[131.73,4.69,barrel],[132.08,4.15,M.abs],
   [132.08,3.76,M.abs],[131.92,3.68,M.abs],[131.63,3.65,M.abs],[131.63,3.52,satin],
   [139.81,3.52,satin],[140.65,3.34,satin],[141,2.92,satin])
  turnProfile(b,rings,24)
  b.disc(O,[0,0,-1],.00024,nib,24)
  b.disc([0,0,.141],[0,0,1],.00292,satin,24)
  b.at(O,0,()=>clip(b),0,.32)
 },penPitch)
}

/** Each leaf arcs into the binding. One chart per strip keeps the photographed log continuous. */
const controls=[[0,.017],[.008,.021],[.023,.025],[.044,.027],[.079,.026],[.139,.0227],[.19,.0218],[.202,.0226]]
const repairLeft=.129,repairRight=.171,repairTop=-.132,repairBottom=-.063
function leaf(b:Model,s:number,m:M.Paint){
 for(let i=1;i<controls.length;i++){
  const [x,y]=controls[i-1],[x1,y1]=controls[i]
  const slope=(y1-y)/(x1-x)
  function zone(a:number,c:number,t:number,d:number,taped=false){
   if(c-a<.000001)return
   const w=(c-a)/.202,u=s>0?a/.202:1-c/.202
   const finish=taped?M.portion(M.tape,.2+(repairRight-c)*.283/.042,.1,(c-a)*.283/.042,.528)
    :M.portion(m,u,(t+.142)/.284,w,(d-t)/.284)
   b.plane([s*(a+c)*.5,y+slope*((a+c)*.5-x),(t+d)*.5],[c-a,s*slope*(c-a),0],[0,0,t-d],finish)
  }
  if(s>0||x1<=repairLeft||x>=repairRight){
   zone(x,x1,-.142,.142)
   continue
  }
  // The translucent tape replaces part of the paper surface. Only the
  // folded-back tab is raised, so the adhesive casts no separate shadow.
  const a=Math.max(repairLeft,x),c=Math.min(x1,repairRight)
  zone(x,a,-.142,.142)
  zone(c,x1,-.142,.142)
  zone(a,c,-.142,repairTop)
  zone(a,c,repairTop,repairBottom,true)
  zone(a,c,repairBottom,.142)
  const mid=(a+c)*.5,Y=y+slope*(mid-x)
  b.plane([-mid,Y+.0011,repairBottom+.003],[c-a,-slope*(c-a),0],[0,-.0022,-.006],
   M.portion(M.tape,.2+(repairRight-c)*.283/.042,.628,(c-a)*.283/.042,.047))
 }
}
export function logbook(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.box([0,.0024,0],[.422,.0048,.304],oxblood,.0023)
  b.box([0,.0065,0],[.408,.005,.291],pageEdge,.001)
  for(const s of pair){
   b.box([s*.102,.014,0],[.202,.0144,.287],paper,.001)
   for(let j=0;j<5;j++)b.box([s*.101,.009+j*.0021,0],[.205-j*.00044,.00042,.289-.00068*j],pageEdge)
   leaf(b,s,s>0?M.photograph('shiftLog','#fffcf0',.671,.007):paper)
  }
  b.cylinder([0,.01,-.152],[0,.01,.152],.009,oxblood,16)
  // The bookmark rests on the curved page before dropping to the counter.
  webbing(b,[[-.013,.0231,-.139],[-.014,.0235,-.082],[-.015,.0237,.059],[-.016,.0243,.118],[-.016,.0243,.144],[-.016,.0236,.151],[-.016,.019,.156],[-.016,.006,.1563],[-.015,.002,.159],[-.01,.001,.166],[.016,.0007,.201]],.0088,M.surface('#912e24',.66,.06,'nylon'))
  // The front rib and rear collar sit on opposite page crests.
  const [x,y]=controls[3]
  const angle=Math.asin(-2*x/Math.hypot(collarZ-gripZ,gripR-collarR))
  pen(b,[x-Math.sin(angle)*gripContactZ,y,-.01],angle,blue)
 })
}

/** Flat weave with two selvedges. Carry the cross section over sharp drops
 * and advance the weave in metres from clasp to clasp, including the turn. */
function webbing(b:Model,pts:Vec[],w:number,mat:M.Paint){
 const {s,style}=stock(b,mat)
 const outline:[Vec[],Vec[]]=[[],[]]
 let arc=0,last:Vec=[1,0,0]
 s.reserve(pts.length*8,pts.length*24)
 for(let i=0;i<pts.length;i++){
  const p=pts[i],a=pts[Math.max(0,i-1)],d=pts[Math.min(pts.length-1,i+1)]
  const tangent=unit(add(unit(sub(p,a)),unit(sub(d,p))))
  let across=cross(tangent,Y)
  if(len(across)<.31)across=sub(last,mul(tangent,dot(last,tangent)))
  across=unit(across)
  if(i&&dot(last,across)<0)across=mul(across,-1)
  last=across
  arc+=len(sub(p,a))
  const normal=unit(cross(across,tangent))
  const sides=[mul(across,-.5*w),mul(across,.5*w)]
  const [left,right]=sides.map(v=>add(p,v))
  outline[0].push(left)
  outline[1].push(right)
  const half=mul(normal,.000315)
  const strip=(a:Vec,d:Vec,n:Vec)=>{
   const k=s.vertices
   s.put(b.frame.world(a),b.frame.axis(n),arc*mat.repeat,0,style)
   s.put(b.frame.world(d),b.frame.axis(n),arc*mat.repeat,len(sub(d,a))*mat.repeat,style)
   if(i)s.quad(k-8,k-7,k+1,k)
  }
  strip(add(left,half),add(right,half),normal)
  strip(sub(right,half),sub(left,half),mul(normal,-1))
  strip(sub(left,half),add(left,half),mul(across,-1))
  strip(add(right,half),sub(right,half),across)
 }
 for(const edge of outline)b.tube(edge,.000375,mat,6)
}
export function pass(b:Model,p:Vec,yaw:number,tether=true){
 b.at(p,yaw,()=>{
  b.box([0,.0013,0],[.095,.0025,.065],M.rubber,.001)
  b.box([0,.0026,0],[.092,.001,.062],M.ivory,.00045)
  b.top([0,.0033,0],.09,.06,M.photograph('servicePass','#faf7ec',.397,.08))
  b.top([0,.0036,0],.093,.062,clearSeal)
  b.box([0,.003,-.036],[.027,.004,.011],M.abs,.0012)
  b.cylinder([0,.0038,-.039],[0,.0038,-.051],.0037,M.ferrule,12)
  b.at([0,.0037,-.056],0,()=>ring(b,O,.0073,.0012,M.ferrule,20),-Math.PI/2)
  if(!tether)return
  const a=bezier([0,.003,-.061],[-.068,.00062,-.172],[-.207,.0006,-.012],[-.229,.00055,-.121],32)
  const c=bezier([-.229,.00055,-.121],[-.245,.00061,-.194],[-.056,.00065,-.179],[0,.004,-.061],31)
  webbing(b,[...a,...c.slice(1)],.012,M.lanyard)
  b.box([0,.0055,-.073],[.024,.007,.024],M.rubber,.002)
  b.box([0,.009,-.074],[.015,.0016,.016],satin,.0006)
 })
}

/** Pillow wrap. At the two seals the film tapers to a stack under half
 * a millimetre thick. Each serration and crimp continues through the edge.
 * The laminated band shares the wrapper's folds around both long sides. */
export function loosePacket(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  const n=40,phase=13*p[0]+20*yaw,foil=M.foil
  // Distance from centre, fraction drawn flat, impression of the sealing jaws.
  const end=[[60,0,0],[65,.15,0],[69,.46,0],[72,.89,0],[74,1,0],
   [75,1,.26],[76.4,1,-.21],[77.7,1,.24],[79,1,-.22],[80.4,1,.24],
   [81.8,1,-.23],[83.13,1,.21],[84.6,1,0],[87,1,0]]
  const stations=[...end.map(([x,m,d])=>[-x,m,d]).reverse(),
   ...[-58.5,-48,-37,-23,-10,2,13,23,32.5,43,53].map(x=>[x,0,0]),...end]
  const point=(i:number,j:number,upper:boolean):Vec=>{
   const [x,m,d]=stations[i],t=j*2/n-1,q=t*(1+.21*(1-m)*(1-t*t)),a=Math.abs(q)
   const side=Math.sign(x),crease=Math.sin(x*.29+q*9+phase)+.42*Math.cos(x*.44-q*15)
   const width=31.4+m*2.78+.4*Math.sin(x*.129+phase)+.19*crease*(1-m)
   const cut=Math.abs(x)===87?(j%2 ? .49 : -.49):0
   const tip=side*(cut+.49*q+.37*Math.sin(3*q+phase))*m
   const flat=16.98+.42*Math.sin(.107*x+phase)-.00023*x*x+.28*Math.cos(3*q+.02*x)
   const back=5.38*Math.pow(Math.max(0,(a-.59)/.41),2)
   const fold=Math.abs(j-n/2)===n/4&&(x===-48||x===32.5)?0:.15+.08*Math.cos(.27*x+q*7)
   // The film gathers diagonally where the packed bar ends. A shallow
   // lengthwise seam lies folded against the underside between the feet.
   const pinch=4*m*(1-m)*Math.cos((a-.38-.45*m)*19+.6*side)
   const lap=Math.abs(q+.26)<.08 ? .045 : Math.abs(q+.26)<.14 ? .32 : 0
   const body=upper?flat-7.74*a**6+(.05+.43*a**3)*crease+1.57*pinch:back+fold+lap
   const corner=side*q>.51?Math.pow((side*q-.51)*2.04,2)*Math.max(0,(Math.abs(x)-77)/10):0
   const crimp=4.68+side*.77+q*.93+1.03*Math.sin(q*2.4+phase+side)+.15*crease+d
    +corner*(3.8+2*Math.sin(phase))
   return [(x+tip)*.001,((1-m)*body+m*(crimp+(upper ? .19 : -.19)))*.001,-q*width*.001]
  }
  const top=stations.map((_,i)=>Array.from({length:n+1},(_,j)=>point(i,j,true)))
  const bottom=stations.map((_,i)=>Array.from({length:n+1},(_,j)=>point(i,j,false)))
  const finish=(i:number)=>{
   const x=(stations[i][0]+stations[i+1][0])*.5
   if(Math.abs(x)>80&&Math.abs(x)<81.8)return satin
   if(Math.abs(x)<23)return M.carton
   return x>=-58.5&&x<=32.5?greenPaper:foil
  }
  // Trim serrations out of the same print. Bend the UVs round the edges.
  function skinOf(rows:Vec[][],mat:(i:number)=>M.Paint,flip=false){
   const last=rows.length-1,w=rows[0].length,mid=Math.floor(w*.5)
   let material:M.Paint|undefined,u=0
   for(let i=0;i<=last;i++){
    const lo=rows[Math.max(0,i-1)],row=rows[i],hi=rows[Math.min(i+1,last)]
    u+=len(sub(row[mid],lo[mid]))
    const edge=w===2?len(sub(row[1],row[0])):0
    const next=i<last?mat(i):undefined
    for(const m of [material,next!==material?next:undefined]){
     if(!m)continue
     const {s,style}=stock(b,m)
     s.reserve(w,6*(w-1))
     for(let j=0;j<w;j++){
      const du=sub(hi[j],lo[j]),dv=sub(row[Math.min(j+1,w-1)],row[Math.max(j-1,0)])
      const normal=unit(flip?cross(dv,du):cross(du,dv)),k=s.vertices
      const across=w>2?row[j][0]:u,along=w>2?row[j][2]:j===0?edge:0
      s.put(b.frame.world(row[j]),b.frame.axis(normal),across*m.repeat+phase%1,(flip?-1:1)*along*m.repeat,style)
      if(m===material&&j){
       if(flip)s.quad(k-w-1,k-w,k,k-1)
       else s.quad(k-w-1,k-1,k,k-w)
      }
     }
    }
    material=next
   }
  }
  skinOf(top,finish)
  skinOf(bottom,finish,true)
  for(const side of pair){
   const j=side<0?n:0,i=side<0?0:stations.length-1
   skinOf(stations.map((_,k)=>[bottom[k][j],top[k][j]]),finish,side<0)
   skinOf(top[i].map((p,k)=>[bottom[i][k],p]),()=>satin,side<0)
  }
 })
}
const greenPaper=M.surface('#466655',.43,.081,'packing')
