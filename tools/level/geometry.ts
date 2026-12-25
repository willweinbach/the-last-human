import { clamp, type Vec, type Room } from '../../shared/site.ts'
import { circuits, STRIDE,LETTERS, type Batch,type Entry,type Solid,type Light,type Sign,type Component,type Circuit } from '../../shared/level.ts'
import { area, badge, parseMat, colorInt, type Coating,type Mat,type Paint } from './material.ts'
import { Frame, X,Y,Z,O,nX,nY,nZ,add,basis,cross,dot,len,mul,offset,sub,tri,two,unit,vFixed,TAU,fillet } from './frame.ts'
export type Chart={v:number;p:Vec;u:Vec;t:Vec;density:number}
export type Stamp={v:number;sign:Sign;w:number;h:number}
const round=Math.round,min=Math.min,max=Math.max
const bytes=(x:number)=>round(clamp(x)*255)
const MIN_F=1e-8

export const sides={right:1,left:2,up:4,down:8,front:16,back:32,all:63,open:47}
const planes:[Vec,Vec,Vec,number,number,number][]=[
 [X,nZ,Y,0,2,1],[nX,Z,Y,0,2,1],[Y,X,nZ,1,0,2],[nY,X,Z,1,0,2],[Z,X,Y,2,0,1],[nZ,nX,Y,2,0,1]
]
// Corner bits used to stitch chamfers. Normals are weighted to the large faces.
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
const bevelTriangles=(()=>{
 const ids:number[][]=Array.from({length:8},()=>[])
 const coords:Vec[]=[]
 for(const [n,u,v,a] of planes)for(const [x,y] of corners){
  const q=two(n,u,x,v,y),index=+(q[0]>0)+2*+(q[1]>0)+4*+(q[2]>0)
  ids[index][a]=coords.length;coords.push(add(q,n))
 }
 const triangles:number[]=[]
 function push(a:number,b:number,c:number){
  const N=cross(sub(coords[b],coords[a]),sub(coords[c],coords[a]))
  if(dot(coords[a],N)>0)triangles.push(a,b,c);else triangles.push(c,b,a)
 }
 for(const [j,row] of ids.entries()){
  push(row[0],row[1],row[2])
  for(let i=0;i<3;i++)if(!(j&(1<<i))){
   const other=ids[j^(1<<i)],p=(i+1)%3,q=(i+2)%3
   push(row[p],row[q],other[q]);push(other[q],other[p],row[p])
  }
 }
 return triangles
})()
const FloatBits=new Float32Array(1),IntBits=new Uint32Array(FloatBits.buffer)
export function half(x:number){
 FloatBits[0]=x
 const y=IntBits[0],sgn=(y>>>16)&32768,e=(y>>>23)&255,m=y&8388607
 if(e<113)return sgn|(e<103?0:((m|8388608)+(1<<(125-e)))>>>(126-e))
 if(e>=143)return sgn|31743
 return sgn|(((e-112)<<10)+((m+4096)>>>13))
}
function normalByte(x:number){return round(clamp(x,-1,1)*127)}
type Style={rgb:number;rough:number;metal:number;emit:number;sheet:number;signal:number}
const styles=new WeakMap<Paint,Style>()
function style(m:Paint):Style{
 let s=styles.get(m)
 if(!s){
  s={rgb:colorInt(m.color),rough:bytes(m.rough),metal:bytes(m.metal),sheet:m.sheet,emit:bytes(m.emit/16),signal:circuits.indexOf(m.circuit)}
  if(!(s.sheet>=1&&s.sheet<256)||s.signal<0||!Number.isFinite(s.rgb))throw Error('Unmapped surface '+JSON.stringify(m))
  styles.set(m,s)
 }
 return s
}
export class Segment {
 ids=new Uint32Array(1536)
 buffer=new ArrayBuffer(STRIDE*768)
 data=new DataView(this.buffer)
 vertices=0;count=0
 west:Vec=[Infinity,Infinity,Infinity];east:Vec=[-Infinity,-Infinity,-Infinity]
 room:Room; actor?:number;mode:Coating;distance:number
 charts:Chart[]=[];stamps:Stamp[]=[]
 constructor(room:Room,actor:number|undefined,mode:Coating,distance:number){
  this.room=room;this.actor=actor;this.mode=mode;this.distance=distance
 }
 reserve(v:number,i:number){
  if(this.vertices+v>this.buffer.byteLength/STRIDE){
   const b=new ArrayBuffer(max((this.vertices+v)*STRIDE,this.buffer.byteLength*2))
   new Uint8Array(b).set(new Uint8Array(this.buffer));this.buffer=b;this.data=new DataView(b)
  }
  if(this.count+i>this.ids.length){
   const a=new Uint32Array(max(this.count+i,this.ids.length*2));a.set(this.ids);this.ids=a
  }
 }
 put(p:Vec,n:Vec,u:number,v:number,style:Style){
  const k=this.vertices++*STRIDE,d=this.data
  for(let a=0;a<3;a++){
   d.setFloat32(k+4*a,p[a],true);d.setInt8(k+12+a,normalByte(n[a]))
   if(p[a]<this.west[a])this.west[a]=p[a]
   if(p[a]>this.east[a])this.east[a]=p[a]
  }
  d.setUint8(k+15,style.sheet)
  d.setUint16(k+16,style.sheet>=LETTERS?round(clamp(u)*65535):half(u),true)
  d.setUint16(k+18,style.sheet>=LETTERS?round(clamp(v)*65535):half(v),true)
  d.setUint8(k+24,style.rgb>>16);d.setUint8(k+25,style.rgb>>8);d.setUint8(k+26,style.rgb)
  d.setUint8(k+27,style.rough);d.setUint8(k+28,style.metal);d.setUint8(k+29,style.emit);d.setUint8(k+30,style.signal);d.setUint8(k+31,255)
 }
 tri(a:number,b:number,c:number){
  const i=this.count;this.ids[i]=a;this.ids[i+1]=b;this.ids[i+2]=c;this.count+=3
 }
 quad(a:number,b:number,c:number,d:number){
  this.tri(a,b,c);this.tri(c,d,a)
 }
}
export class Model{
 frame=new Frame()
 room:Room='spine';name='building'
 actorID?:number
 sections=new Map<string,Segment>()
 actors:Entry[]=[];solids:Solid[]=[];lamps:Light[]=[]
 distance=0;quality=1
 leads=0;leadMetres=0
 object?:string
 #segment(m:Paint){
  const key=this.name+'/'+this.room+'/'+m.mode+'/'+(this.actorID??'')+'/'+this.distance
  let s=this.sections.get(key)
  if(!s){s=new Segment(this.room,this.actorID,m.mode,this.distance);this.sections.set(key,s)}
  return s
 }
 at(p:Vec,yaw:number,fn:()=>void,pitch=0,roll=0) {
  const prev=this.frame;this.frame=prev.next(p,yaw,pitch,roll);fn();this.frame=prev
 }
 part(name:string,fn:()=>void){
  const prev=this.name;this.name=name;fn();this.name=prev
 }
 piece(id:string,fn:()=>void){
  const p=this.object;this.object=id;fn();this.object=p
 }
 near(distance:number,fn:()=>void){
  const prev=this.distance;this.distance=distance;fn();this.distance=prev
 }
 bake(density:number,fn:()=>void){
  const previous=this.quality;this.quality=density;fn();this.quality=previous
 }
 act(p:Vec,spec:Component,fn:()=>void,rest=0){
  const old=this.actorID
  if(old!==undefined)throw Error('Nested actor')
  const i=this.actors.length;this.actorID=i
  this.actors.push({room:this.room,p:vFixed(this.frame.world(p)),spec,rest})
  fn();this.actorID=old;return i
 }
 solid(p:Vec,d:Vec,kind?:Solid['kind']) {
  const [x,y,z]=this.frame.world(p),[nx,,nz]=this.frame.n
  const a=Math.atan2(nx,nz)
  if(d.some(v=>!(v>0)))throw Error('Bad collision extents')
  this.solids.push({x,z,hw:d[0]*.5,hd:d[2]*.5,angle:a,low:y-d[1]*.5,high:y+d[1]*.5,kind,object:this.object})
 }
 light(p:Vec,n:Vec,color:string,watts:number,size:[number,number],range:number,circuit:Circuit='house',u?:Vec){
  const c=colorInt(color)
  const rgb:Vec=[((c>>16)/255)**2.2,(((c>>8)&255)/255)**2.2,((c&255)/255)**2.2]
  this.lamps.push({room:this.room,p:vFixed(this.frame.world(p)),n:vFixed(unit(this.frame.axis(n))),u:vFixed(unit(this.frame.axis(u??basis(n)[0]))),color:rgb,watts,size,range,circuit})
 }
 #face(seg:Segment,p:Vec,U:Vec,T:Vec,n:Vec,w:number,h:number,m:Paint,sty:Style) {
  const first=seg.vertices
  const r=m.repeat,wt=w*r,ht=h*r
  const su=dot(p,U)*r+.372,sv=-dot(p,T)*r+.628
  const [u,v,du,dv]=m.uv??(m.local?[0,0,1,1]:[su-Math.floor(su)-wt*.5,sv-Math.floor(sv)-ht*.5,wt,ht])
  const i=mul(U,.5*w),j=mul(T,.5*h)
  seg.put(two(p,i,-1,j,-1),n,u,v+dv,sty)
  seg.put(two(p,i,1,j,-1),n,u+du,v+dv,sty)
  seg.put(two(p,i,1,j,1),n,u+du,v,sty)
  seg.put(two(p,i,-1,j,1),n,u,v,sty)
  if(m.tile)for(let i=0;i<4;i++){
   // A physical gap on the film set. Store corner sign and micrometre scale
   // for the pixel coverage calculation in the real-time camera.
   const code=(m.tile>.003?4:0)+(i===1||i===2?1:0)+(i<2?2:0)
   seg.data.setUint8((first+i)*STRIDE+31,code)
  }
  seg.quad(first,first+1,first+2,first+3)
  if(this.actorID===undefined&&this.quality>0&&m.mode==='surface'&&!m.emit&&min(w,h)>=.043&&w*h>.014&&this.distance===0)
   seg.charts.push({v:first,p,u:mul(i,2),t:mul(j,2),density:this.quality})
  return first
 }
 plane(p:Vec,u:Vec,v:Vec,material:Mat){
  const m=parseMat(material),seg=this.#segment(m)
  const A=this.frame.axis(u),B=this.frame.axis(v)
  const w=len(A),h=len(B)
  if(w<=.000001||h<=.000001)throw Error('Zero area insert')
  seg.reserve(4,6)
  return this.#face(seg,this.frame.world(p),mul(A,1/w),mul(B,1/h),unit(cross(A,B)),w,h,m,style(m))
 }
 face(p:Vec,w:number,h:number,m:Mat){return this.plane(p,[w,0,0],[0,h,0],m)}
 top(p:Vec,w:number,d:number,m:Mat){return this.plane(p,[w,0,0],[0,0,-d],m)}
 label(p:Vec,w:number,h:number,sign:Sign,light=0,circuit:Circuit='always'){
  const m=badge('#ffffff',light,circuit),seg=this.#segment(m)
  const v=this.face(p,w,h,m)
  seg.stamps.push({v,sign,w,h})
 }
 text(p:Vec,w:number,h:number,text:string,color='#e6eaed',face:Sign['face']='label',light=0,circuit:Circuit='always',align:Sign['align']='center'){
  this.label(p,w,h,{text,color,face,align},light,circuit)
 }
 box(p:Vec,d:Vec,material:Mat,r=0,mask=63){
  if(!(d[0]>0&&d[1]>0&&d[2]>0))throw Error('Invalid box '+this.name+': '+JSON.stringify([p,d]))
  const m=parseMat(material),seg=this.#segment(m),sty=style(m)
  const c=this.frame.world(p)
  r=mask===63?min(r,min(...d)*.47):0
  seg.reserve(24,132)
  const first=seg.vertices
  for(let k=0;k<6;k++)if(mask&(1<<k)){
   const [n,u,v,a,b,f]=planes[k]
   const N=this.frame.axis(n),U=this.frame.axis(u),T=this.frame.axis(v)
   this.#face(seg,offset(c,N,d[a]*.5),U,T,N,d[b]-2*r,d[f]-2*r,m,sty)
  }
  if(r)for(let i=0;i<bevelTriangles.length;i+=3)
   seg.tri(first+bevelTriangles[i],first+bevelTriangles[i+1],first+bevelTriangles[i+2])
 }
 block(p:Vec,d:Vec,m:Mat,r=0,kind?:Solid['kind']){
  this.box(p,d,m,r);this.solid(p,d,kind)
 }
 disc(p:Vec,n:Vec,R:number,material:Mat,segments=16){
  const m=parseMat(material),seg=this.#segment(m),sty=style(m)
  const N=unit(this.frame.axis(n)),P=this.frame.world(p),[u,v]=basis(N)
  const [x,y,w,h]=m.uv??[0,0,m.local?1:R*2*m.repeat,m.local?1:R*2*m.repeat]
  seg.reserve(segments+1,segments*3)
  const first=seg.vertices;seg.put(P,N,x+w*.5,y+h*.5,sty)
  for(let j=0;j<segments;j++){
   const a=TAU*j/segments,U=Math.cos(a),V=Math.sin(a)
   seg.put(two(P,u,U*R,v,V*R),N,x+(.5+.5*U)*w,y+(.5-.5*V)*h,sty)
   seg.tri(first,first+j+1,first+(j+1)%segments+1)
  }
 }
 cylinder(a:Vec,b:Vec,r:number,m:Mat,n=12,caps=true,r2=r){
  this.lathe(a,b,[[0,r],[1,r2]],m,n,caps)
 }
 lathe(a:Vec,b:Vec,profile:[number,number][],material:Mat,n=20,caps=true){
  const m=parseMat(material),seg=this.#segment(m),sty=style(m)
  const axis=sub(b,a),L=len(axis),N=unit(this.frame.axis(axis)),p=this.frame.world(a)
  if(L<MIN_F||profile.length<2||n<3)throw Error('Bad cylinder')
  const [u,v]=basis(N)
  seg.reserve((n+1)*profile.length,n*6*(profile.length-1))
  for(const [k,[t,r]] of profile.entries()){
   const center=offset(p,N,t*L),[x0,r0]=profile[max(0,k-1)],[x1,r1]=profile[min(k+1,profile.length-1)]
   const du=(r1-r0)/max(.000001,(x1-x0)*L),first=seg.vertices
   for(let i=0;i<=n;i++){
    const theta=i*TAU/n,D=two(O,u,Math.cos(theta),v,Math.sin(theta))
    seg.put(offset(center,D,r),unit(offset(D,N,-du)),i/n*(m.local?1:TAU*profile[0][1]*m.repeat),1-t*(m.local?1:L*m.repeat),sty)
   }
   if(k)for(let i=0;i<n;i++)seg.quad(first+i-n-1,first+i-n,first+i+1,first+i)
  }
  if(caps){this.disc(a,mul(axis,-1),profile[0][1],m,n);this.disc(b,axis,profile.at(-1)![1],m,n)}
 }
 /** Measured installation record for individually routed physical cables. */
 cable(input:Vec[],radius:number,material:Mat,n=7,rounding=0,caps=false){
  if(input.length<2)throw Error('No route')
  const route=rounding?fillet(input,rounding):input
  this.leads++
  for(let i=1;i<route.length;i++)this.leadMetres+=len(sub(route[i],route[i-1]))
  this.tube(route,radius,material,n,0,caps)
 }
 /** Rotation-minimizing frame keeps a braided cable's weave continuous around a bend. */
 tube(input:Vec[],radius:number,material:Mat,n=7,rounding=0,caps=false){
  const m=parseMat(material),seg=this.#segment(m),sty=style(m)
  const points=(rounding?fillet(input,rounding):input).map(p=>this.frame.world(p))
  const axis=unit(sub(points[1],points[0]))
  let [u,v]=basis(axis),arc=0
  seg.reserve((n+1)*points.length,n*6*(points.length-1))
  for(const [k,p] of points.entries()){
   const prev=points[max(k-1,0)],next=points[min(k+1,points.length-1)]
   const dir=unit(add(unit(sub(p,prev)),unit(sub(next,p))))
   v=unit(cross(dir,u));u=cross(v,dir)
   arc+=len(sub(p,prev))
   const first=seg.vertices
   for(let i=0;i<=n;i++){
    const theta=i*TAU/n,N=two(O,u,Math.cos(theta),v,Math.sin(theta))
    seg.put(offset(p,N,radius),N,theta*radius*m.repeat,arc*m.repeat,sty)
   }
   if(k)for(let i=0;i<n;i++)seg.quad(first+i-n-1,first+i-n,first+i+1,first+i)
  }
  if(caps){
   this.disc(input[0],sub(input[0],input[1]),radius,m,n)
   this.disc(input.at(-1)!,sub(input.at(-1)!,input.at(-2)!),radius,m,n)
  }
 }
 sphere(p:Vec,r:Vec,material:Mat,n=12,h=8){
  const m=parseMat(material),seg=this.#segment(m),sty=style(m)
  seg.reserve((n+1)*(h+1),n*6*h)
  for(let j=0;j<=h;j++){
   const a=(j/h-.5)*Math.PI,f=Math.cos(a),y=Math.sin(a)
   const first=seg.vertices
   for(let i=0;i<=n;i++){
    const theta=TAU*i/n,x=f*Math.cos(theta),z=-f*Math.sin(theta)
    const pos:Vec=[p[0]+x*r[0],p[1]+y*r[1],p[2]+z*r[2]]
    const N=unit(this.frame.axis([x/r[0],y/r[1],z/r[2]]))
    seg.put(this.frame.world(pos),N,i/n*(m.local?1:TAU*r[0]*m.repeat),1-j/h*(m.local?1:Math.PI*r[1]*m.repeat),sty)
   }
   if(j)for(let i=0;i<n;i++)seg.quad(first+i-n-1,first+i-n,first+i+1,first+i)
  }
 }
}
