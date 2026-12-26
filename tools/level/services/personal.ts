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

export function mug(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.cylinder([0,0,0],[0,.004,0],.033,M.stoneware,26)
  b.lathe([0,.003,0],[0,.111,0],[[0,.033],[.046,.038],[.161,.041],[.614,.044],[.981,.045],[1,.044]],cupGlaze,40,false)
  // A revolved solid is culled from the inside. Give the well its own inward
  // facing ceramic wall down to the drink, and split the glaze at the stain.
  const n=56,r=.0392,span=2*r*Math.tan(Math.PI/n),delta=TAU/n
  for(let j=0;j<n;j++)b.at(O,j*delta,()=>{
   const stain=.1008+.00135*Math.sin(2.28+j*delta)+.00056*Math.cos(5*j*delta)
   const band=.00038+.00049*(1+Math.sin(7*j*delta))
   const strip=(lo:number,hi:number,mat:M.Paint)=>{
    b.plane([0,(lo+hi)*.5,r],[-span,0,0],[0,hi-lo,0],M.portion(mat,j*span*mat.repeat,.52-(hi-.08)*mat.repeat,span*mat.repeat,(hi-lo)*mat.repeat))
   }
   strip(stain+band,.1109,M.stoneware)
   strip(stain,stain+band,j%17<3?M.stoneware:coffeeSlip)
   strip(.08,stain,M.tint(cupGlaze,'#c8b698'))
  })
  b.at([0,.11,0],0,()=>ring(b,O,.042,.00283,M.stoneware,40),-Math.PI/2)
  // A tide mark from the first, hotter pour.
  b.cylinder([0,.079,0],[0,.082,0],.0398,M.coffee,56)
  b.at([0,.082,0],0,()=>ring(b,O,.0387,.00073,coffeeSlip,56,6),-Math.PI/2)
  const a=bezier([.04,.089,0],[.083,.103,0],[.084,.08,0],[.079,.062,0],12)
  const d=bezier([.079,.062,0],[.073,.039,0],[.064,.024,0],[.038,.029,0],12)
  b.tube([...a,...d.slice(1)],.0072,cupGlaze,12)
  for(const y of [.028,.09])b.sphere([.042,y,0],[.009,.009,.011],cupGlaze,16,8)
  for(let j=0;j<3;j++)b.cylinder([0,.091+j*.003,0],[0,.092+j*.003,0],.0451,j===1?navy:thinGold,36,false)
  // A faint incomplete circle on the stone.
  const arc:Vec[]=[]
  for(let j=0;j<33;j++)arc.push([-.029+Math.sin(.36+j*.147)*.033,.00052,.024+Math.cos(.36+j*.147)*.033])
  b.tube(arc,.00047,coffeeSlip,4)
  for(let i=0;i<6;i++)b.disc([-.044-i*.0051,.00033,.048+Math.sin(i*7.32)*.006],Y,.00044+.00132*Math.abs(Math.cos(i*4.39)),coffeeSlip,7)
 })
}
/** Retractable steel-tipped pen. The body aligns to +Z, with the point at the origin. */
export function pen(b:Model,p:Vec,yaw:number,barrel=blue){
 b.at(p,yaw,()=>{
  b.lathe([0,0,0],[0,0,.024],[[0,.00033],[.14,.00047],[.19,.0011],[.88,.0045],[1,.0046]],M.polished,12)
  b.cylinder([0,0,.023],[0,0,.132],.0051,barrel,18)
  b.cylinder([0,0,.023],[0,0,.058],.0055,vulcan,18)
  for(let j=0;j<11;j++)b.cylinder([0,0,.029+.002*j],[0,0,.0297+.002*j],.00593,M.abs,12,false)
  for(const z of [.058,.127])b.cylinder([0,0,z],[0,0,z+.002],.0057,thinGold,16)
  b.cylinder([0,0,.132],[0,0,.141],.0036,satin,12)
  b.tube([[0,.004,.128],[0,.008,.128],[0,.009,.097],[0,.006,.092]],.0013,satin,7,.003)
  b.sphere([0,.006,.092],[.002,.0014,.0022],satin,10,6)
 },-.004,.32)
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
  pen(b,[.071,.0324,-.01],-.981,blue)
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

/** Half a meal put down between calls with the wrapper still folded under the bread. */
export function loosePacket(b:Model,p:Vec,yaw:number){
 b.at(p,yaw,()=>{
  b.box([0,.008,0],[.147,.016,.066],M.foil,.0076)
  for(const s of pair){
   b.box([s*.079,.004,0],[.013,.003,.068],M.foil,.0014)
   for(let i=0;i<8;i++)b.box([s*.083,.006,-.027+i*.0075],[.009,.001,.003],satin,.0003)
  }
  b.box([-.013,.011,0],[.091,.014,.065],greenPaper,.0041)
  b.box([0,.019,0],[.046,.003,.063],M.carton,.001)
 })
}
const greenPaper=M.surface('#466655',.43,.081,'packing')
