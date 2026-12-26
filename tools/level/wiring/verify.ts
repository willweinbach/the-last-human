/** Isolated CPU diagnostic. Run node tools/level/wiring/verify.ts [variants].
 * The chassis diagnostic covers mesh topology and source images. Here the
 * actual outgoing jackets, their assembly interfaces and clearances matter. */
import {strict as assert} from 'node:assert'
import {seeded,type Vec} from '../../../shared/site.ts'
import {Model} from '../geometry.ts'
import {add,cross,dot,len,mul,sub} from '../frame.ts'
import {rise,switches} from '../looms.ts'
import {outer} from './links.ts'
import {brush,jacketFilm} from './stock.ts'
import {parseMat} from '../material.ts'

type Feed='switch'|'patch'|'fiber'|'roof'
type Bounds={lo:Vec,hi:Vec}
type Span=Bounds&{p:Vec,d:Vec}
type Cord=Bounds&{r:number,s:Span[]}
const axes=[0,1,2] as const
const clamp01=(x:number)=>Math.max(0,Math.min(1,x))
const overlap=(a:Bounds,b:Bounds)=>axes.every(k=>a.lo[k]<=b.hi[k]&&a.hi[k]>=b.lo[k])
const film=jacketFilm(0,.005).sheet
function bounds(points:Vec[],r:number):Bounds{
 const lo:Vec=[Infinity,Infinity,Infinity],hi:Vec=[-Infinity,-Infinity,-Infinity]
 for(const p of points)for(const k of axes){
  lo[k]=Math.min(lo[k],p[k]-r)
  hi[k]=Math.max(hi[k],p[k]+r)
 }
 return {lo,hi}
}
// Closest points on two finite segments. Clamp one parameter then
// reproject on the other axis when a segment ends before the crossing.
function gap(a:Span,b:Span){
 const r=sub(a.p,b.p)
 const aa=dot(a.d,a.d),bb=dot(b.d,b.d),ab=dot(a.d,b.d),ar=dot(a.d,r),br=dot(b.d,r)
 const det=aa*bb-ab*ab
 let s=det<1e-18?0:clamp01((ab*br-bb*ar)/det)
 const t=(ab*s+br)/bb
 if(t<0||t>1)s=clamp01((ab*clamp01(t)-ar)/aa)
 return len(sub(add(r,mul(a.d,s)),mul(b.d,clamp01(t))))
}
function radiusLimit(r:number,roof:boolean){
 if(roof)return 20*r
 return r===outer.LC?.015:8*r
}
function inspect(feed:Feed,index:number){
 const id=feed+' '+index,roof=feed==='roof'
 const b=new Model(),cords:Cord[]=[]
 const fittings:{p:Vec,r:number,sides:number,axis:Vec}[]=[],sleeves:Bounds[]=[]
 const rnd=seeded(index*1732)
 let minRatio=Infinity
 b.box=(p,d,mat)=>{
  const m=parseMat(mat)
  if(m.sheet!==brush.sheet)return
  const half=mul(d,.5)
  sleeves.push(bounds([b.frame.world(sub(p,half)),b.frame.world(add(p,half))],0))
 }
 b.lathe=(p,q,profile,_,sides=20)=>{
  const axis=b.frame.axis(sub(q,p))
  // Molded boots end in a ring shared with the jacket. Roof glands
  // are intentionally deeper than the first sample on the free span.
  if(roof){
   const [t,r]=profile.at(-1)!
   if(t===1&&Math.abs(q[1]-p[1]-.015)<1e-7)
    fittings.push({p:b.frame.world([q[0],q[1]-.003,q[2]]),r,sides,axis})
  }else fittings.push({p:b.frame.world(q),r:profile.at(-1)![1],sides,axis})
 }
 b.cable=(points,r,material,sides=7,rounding=0)=>{
  assert.equal(rounding,0,id+' unresolved fillet')
  const jacket=parseMat(material),wraps=2*Math.PI*r*jacket.repeat
  assert.equal(jacket.sheet,film,id+' missing jacket')
  assert(Math.abs(wraps-Math.round(wraps))<1e-7,id+' open texture seam')
  const path=points.map(p=>b.frame.world(p))
  const mounted=(p:Vec,next:Vec)=>fittings.some(q=>{
   if(Math.abs(q.r-r)>1e-8||len(sub(q.p,p))>1e-7)return false
   if(roof)return true
   const d=sub(next,p)
   return q.sides===sides&&dot(d,q.axis)>len(d)*len(q.axis)*.99999
  })
  const covered=(p:Vec)=>sleeves.some(q=>axes.every(k=>q.lo[k]<=p[k]&&p[k]<=q.hi[k]))
  const first=path[0],last=path.at(-1)!
  assert(r===.00494?covered(first):mounted(first,path[1]),id+' loose end at '+first)
  assert(covered(last)||mounted(last,path.at(-2)!),id+' loose return at '+last)
  if(roof&&last[1]>3){
   assert(Math.abs(last[1]-3.05)<1e-6,id+' tray height')
   assert(last[2]-r>=-.076&&last[2]+r<0,id+' tray width')
   assert(Math.abs(last[0])+r<.329,id+' tray support')
  }
  const spans:Span[]=[]
  for(let i=1;i<path.length;i++){
   const p=path[i-1],q=path[i],d=sub(q,p)
   assert(len(d)>1e-6,id+' duplicate point')
   spans.push({...bounds([p,q],r),p,d})
   if(i<2)continue
   const u=spans[i-2].d
   const radius=len(u)*len(d)*len(add(u,d))/(2*len(cross(u,d)))
   assert(radius>=radiusLimit(r,roof),id+' bend of '+radius+' m')
   minRatio=Math.min(minRatio,radius/(2*r))
  }
  const item={...bounds(path,r),r,s:spans}
  for(const other of cords){
   if(!overlap(item,other))continue
   for(const a of spans)for(const c of other.s){
    if(!overlap(a,c))continue
    assert(gap(a,c)>=r+other.r-1e-6,id+' intersecting jackets')
   }
  }
  cords.push(item)
 }
 if(feed==='roof')rise(b,index,.699,index%2?'A':'B',index%4===0?'gpu':'power',2.346,rnd)
 else switches(b,rnd,index,feed)
 assert(cords.length>=(roof?5:50),id+' empty cabinet')
 return {routes:cords.length,minRatio}
}
export function verifyWiring(variants=24){
 assert(Number.isInteger(variants)&&variants>=1)
 return (['switch','patch','fiber','roof'] as const).map(feed=>{
  let routes=0,bend=Infinity
  for(let i=1;i<=variants;i++){
   const check=inspect(feed,i)
   routes+=check.routes
   bend=Math.min(bend,check.minRatio)
  }
  return {feed,variants,routes,minimumBendDiameters:+bend.toFixed(2)}
 })
}
if(import.meta.main)console.table(verifyWiring(Number(process.argv[2]??24)))
