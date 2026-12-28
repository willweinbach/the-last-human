import {SURFACE_CAPACITY,isSheet,encodedBus} from '../../shared/surface-id.ts'
import { clamp, type Vec, type Room } from '../../shared/site.ts'
import { circuits, STRIDE,LETTERS, type Batch,type Entry,type Solid,type Light,type Sign,type Component,type Circuit } from '../../shared/level.ts'
import { area, braid, badge, parseMat, colorInt, type Coating,type Mat,type Paint } from './material.ts'
import { Frame, X,Y,Z,O,nX,nY,nZ,add,basis,cross,dot,len,mul,offset,sub,tri,two,unit,vFixed,TAU,fillet } from './frame.ts'
export type Chart={v:number;p:Vec;u:Vec;t:Vec;density:number;patch?:Uint32Array}
export type Stamp={v:number;sign:Sign;w:number;h:number}
const round=Math.round,min=Math.min,max=Math.max
const bytes=(x:number)=>round(clamp(x)*255)
const MIN_F=1e-8
/** A print over an opaque face still needs clearance on 24-bit cameras. */
export function facing(base:number,face:number){
 if(face-base<.001-1e-9)throw Error('Printed layer is less than one millimetre off its backing')
 return face
}

/** Sample the field along a turned part. Preserve shoulders, the meridian
 * and the authored UV range. The first extra ring clears a buried collar. */
export function lightRings(profile:[number,number][],length:number,step=.4){
 const rings:[number,number][]=[profile[0]]
 for(let j=1;j<profile.length;j++){
  const [t0,r0]=profile[j-1],[t1,r1]=profile[j]
  const dist=Math.abs(t1-t0)*length
  if(dist>step){
   const insert=(u:number)=>rings.push([t0+(t1-t0)*u,r0+(r1-r0)*u])
   const edge=Math.min(.125,Math.min(step*.4,.047)/dist)
   insert(edge)
   const n=Math.ceil(dist*(1-2*edge)/step)
   for(let i=1;i<n;i++)insert(edge+i/n*(1-2*edge))
   insert(1-edge)
  }
  rings.push(profile[j])
 }
 return rings
}

export const sides={right:1,left:2,up:4,down:8,front:16,back:32,all:63,open:47}
const planes:[Vec,Vec,Vec,number,number,number][]=[
 [X,nZ,Y,0,2,1],[nX,Z,Y,0,2,1],[Y,X,nZ,1,0,2],[nY,X,Z,1,0,2],[Z,X,Y,2,0,1],[nZ,nX,Y,2,0,1]
]
// Corner bits used to stitch chamfers. Normals are weighted to the large faces.
const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
const bevel=(()=>{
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
 // Unfold each 45-degree bevel into the adjacent Z face, or the Y
 // face along Z edges. Duplicate only the opposite bank of the edge.
 // The original 24 vertices keep the original six faces entirely intact.
 const wrap=(vertex:number,axis:number)=>vertex>=axis*8?vertex:vertex+(axis===2?24:40)
 const rolled=triangles.map((v,i)=>{
  const j=i-i%3
  return wrap(v,Math.max(triangles[j],triangles[j+1],triangles[j+2])>>3)
 })
 const joints=[]
 for(const row of ids)for(let target=1;target<3;target++)for(let axis=0;axis<target;axis++){
  const src=row[axis],base=row[target],along=planes[base>>2][4]===axis?0:1
  const sign=corners[base&3][along]*(along===1?-1:1)
  joints.push({src,base,to:wrap(src,target),along,sign})
 }
 return {triangles,rolled,joints}
})()
const FloatBits=new Float32Array(1),IntBits=new Uint32Array(FloatBits.buffer)
export function half(x:number){
 FloatBits[0]=x
 const y=IntBits[0],sgn=(y>>>16)&32768,e=(y>>>23)&255,m=y&8388607
 if(e<113)return sgn|(e<103?0:((m|8388608)+(1<<(125-e)))>>>(126-e))
 if(e>=143)return sgn|31743
 return sgn|(((e-112)<<10)+((m+4096)>>>13))
}
function advanceHalf(u:number,d:number){
 const e=u>>10&31,m=u&1023
 const base=(u&32768?-1:1)*(e?(1024+m)*2**(e-25):m*2**-24)
 const v=half(base+d)
 if((v&32767)===0&&(u&32767)===0)return d<0?32769:1
 // Round to at least one representable fraction, even on a thin return
 // whose coating spans many metres.
 return v!==u?v:u+((u&32768?-1:1)*Math.sign(d))
}
function normalByte(x:number){return round(clamp(x,-1,1)*127)}
type Style={rgb:number;rough:number;metal:number;emit:number;sheet:number;signal:number;textureAspect?:number}
const styles=new WeakMap<Paint,Style>()
function style(m:Paint):Style{
 let s=styles.get(m)
 if(!s){
  s={rgb:colorInt(m.color),rough:bytes(m.rough),metal:bytes(m.metal),sheet:m.sheet,emit:bytes(m.emit/16),signal:circuits.indexOf(m.circuit),textureAspect:!m.local&&isSheet(m.sheet)?16/9:1}
  if(!(s.sheet>=1&&s.sheet<SURFACE_CAPACITY)||s.signal<0||s.signal>=32||!Number.isFinite(s.rgb))throw Error('Unmapped surface '+JSON.stringify(m))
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
 bevels:number[]=[]
 // Bake-only adjacency. Never sent to the game.
 lightingRuns:[number,number,number][]=[]
 finishBevels(){
  if(!this.bevels.length)return
  const words=new Uint32Array(this.buffer)
  for(const start of this.bevels)for(const {src,to} of bevel.joints){
   words[(start+to)*8+5]=words[(start+src)*8+5]
  }
 }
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
  d.setUint16(k+16,!isSheet(style.sheet)?round(clamp(u)*65535):half(u),true)
  d.setUint16(k+18,!isSheet(style.sheet)?round(clamp(v)*65535):half(v*(style.textureAspect??1)),true)
  d.setUint8(k+24,style.rgb>>16);d.setUint8(k+25,style.rgb>>8);d.setUint8(k+26,style.rgb)
  d.setUint8(k+27,style.rough);d.setUint8(k+28,style.metal);d.setUint8(k+29,style.emit);d.setUint8(k+30,encodedBus(style.sheet,style.signal));d.setUint8(k+31,255)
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
 // Long spans inside the guard need to clear their fasteners. At the
 // other stations sample a hand length, on the ceiling a pipe bracket.
 get lightPitch(){return this.object==='station/kill'?.015:this.object?.startsWith('station/')?.091:.32}
 #segment(m:Paint){
  const key=this.name+'/'+this.room+'/'+m.mode+'/'+(this.actorID??'')+'/'+this.distance
  let s=this.sections.get(key)
  if(!s){s=new Segment(this.room,this.actorID,m.mode,this.distance);this.sections.set(key,s)}
  return s
 }
 /** Reuse the binary layout, material and batching for individually formed parts. */
 patchData(m:Paint){return {s:this.#segment(m),style:style(m)}}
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
 light(p:Vec,n:Vec,color:string,watts:number,size:[number,number],range:number,circuit:Circuit='house',u?:Vec,liveOnly=false){
  const c=colorInt(color)
  const rgb:Vec=[((c>>16)/255)**2.2,(((c>>8)&255)/255)**2.2,((c&255)/255)**2.2]
  this.lamps.push({room:this.room,p:vFixed(this.frame.world(p)),n:vFixed(unit(this.frame.axis(n))),u:vFixed(unit(this.frame.axis(u??basis(n)[0]))),color:rgb,watts,size,range,circuit,...(liveOnly?{liveOnly}:{} )})
 }
 #face(seg:Segment,p:Vec,U:Vec,T:Vec,n:Vec,w:number,h:number,m:Paint,sty:Style) {
  const first=seg.vertices
  const r=m.repeat,wt=w*r,ht=h*r
  const su=dot(p,U)*r+.372,sv=-dot(p,T)*r+.628,ratio=sty.textureAspect??1
  const [u,v,du,dv]=m.uv??(m.local?[0,0,1,1]:
   m.centerUV?[m.centerUV[0]-wt*.5,m.centerUV[1]/ratio-ht*.5,wt,ht]:
   [su-Math.floor(su)-wt*.5,sv-Math.floor(sv*ratio)/ratio-ht*.5,wt,ht])
  const i=mul(U,.5*w),j=mul(T,.5*h)
  seg.put(two(p,i,-1,j,-1),n,u,v+dv,sty)
  seg.put(two(p,i,1,j,-1),n,u+du,v+dv,sty)
  seg.put(two(p,i,1,j,1),n,u+du,v,sty)
  seg.put(two(p,i,-1,j,1),n,u,v,sty)
  // Do not flatten a machined edge whose texture span is smaller than
  // the half-float step at its current phase. Leave the other faces alone.
  if(!m.local&&!m.uv&&isSheet(m.sheet)&&min(wt,ht*ratio)<.000977){
   const d=seg.data,a=first*STRIDE+16,t=a+2
   const u0=d.getUint16(a,true),v0=d.getUint16(t,true)
   if(u0===d.getUint16(a+STRIDE,true)){
    const u1=advanceHalf(u0,wt)
    d.setUint16(a+STRIDE,u1,true);d.setUint16(a+2*STRIDE,u1,true)
   }
   if(v0===d.getUint16(t+3*STRIDE,true)){
    const v1=advanceHalf(v0,-ht*ratio)
    d.setUint16(t+2*STRIDE,v1,true);d.setUint16(t+3*STRIDE,v1,true)
   }
  }
  if(m.tile)for(let i=0;i<4;i++){
   // A physical gap on the film set. Store corner sign and micrometre scale
   // for the pixel coverage calculation in the real-time camera.
   const code=(m.tile>.003?4:0)+(i===1||i===2?1:0)+(i<2?2:0)
   seg.data.setUint8((first+i)*STRIDE+31,code)
  }
  seg.quad(first,first+1,first+2,first+3)
  // A moving door's corner points may be wholly hidden by its stiles.
  // Give large panels the same spatially varying illumination as a static
  // surface. Store the local occlusion on the leaf so it travels with it.
  if(this.quality>0&&m.mode==='surface'&&!m.emit&&((min(w,h)>=.031&&w*h>.008)||(this.object==='station/kill'&&min(w,h)>=.006&&max(w,h)>=.064))){
   const motion=this.actorID===undefined?undefined:this.actors[this.actorID].spec.type
   if(!motion||motion==='gate'||motion==='chair'||motion==='station'||motion==='shutter'||motion==='uplink')
    seg.charts.push({v:first,p,u:mul(i,2),t:mul(j,2),density:this.quality})
  }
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
  const wrap=r&&!m.local&&!m.uv&&isSheet(m.sheet)
  seg.reserve(wrap?48:24,132)
  const first=seg.vertices
  for(let k=0;k<6;k++)if(mask&(1<<k)){
   const [n,u,v,a,b,f]=planes[k]
   const N=this.frame.axis(n),U=this.frame.axis(u),T=this.frame.axis(v)
   this.#face(seg,offset(c,N,d[a]*.5),U,T,N,d[b]-2*r,d[f]-2*r,m,sty)
  }
  if(!r)return
  if(wrap){
   const words=new Uint32Array(seg.buffer)
   const du=r*Math.SQRT2*m.repeat,dv=du*(sty.textureAspect??1)
   seg.bevels.push(first)
   for(const {src,base,to,along,sign} of bevel.joints){
    const a=first+src,b=first+base,c=first+to
    words.copyWithin(c*8,a*8,a*8+8)
    words[c*8+4]=words[b*8+4]
    const p=c*STRIDE+16+along*2
    seg.data.setUint16(p,advanceHalf(seg.data.getUint16(p,true),sign*(along?dv:du)),true)
   }
   seg.vertices+=24
  }
  const joins=wrap?bevel.rolled:bevel.triangles
  for(let i=0;i<joins.length;i+=3)seg.tri(first+joins[i],first+joins[i+1],first+joins[i+2])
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
  const pitch=this.lightPitch
  if(L>pitch&&m.mode==='surface'&&!m.emit){
   profile=lightRings(profile,L,pitch)
   seg.lightingRuns.push([seg.vertices,n+1,profile.length])
  }
  const [u,v]=basis(N)
  seg.reserve((n+1)*profile.length,n*6*(profile.length-1))
  // Radial shoulders can have negligible axial travel. Use the actual
  // meridian length for metric coatings, keeping authored face crops fixed.
  let meridian=0,lo=profile[0][1],hi=lo
  for(const [,r] of profile){lo=min(lo,r);hi=max(hi,r)}
  const width=m.local?1:TAU*(lo===hi?lo:lo>0?Math.sqrt(lo*hi):hi*.5)*m.repeat
  for(const [k,[t,r]] of profile.entries()){
   const center=offset(p,N,t*L),[x0,r0]=profile[max(0,k-1)],[x1,r1]=profile[min(k+1,profile.length-1)]
   if(k)meridian+=Math.hypot((t-x0)*L,r-r0)
   const along=m.local?1-t:1-meridian*m.repeat
   const du=(r1-r0)/max(.000001,(x1-x0)*L),first=seg.vertices
   for(let i=0;i<=n;i++){
    const theta=i*TAU/n,D=two(O,u,Math.cos(theta),v,Math.sin(theta))
    seg.put(offset(center,D,r),unit(offset(D,N,-du)),i/n*width,along,sty)
   }
   if(k)for(let i=0;i<n;i++)seg.quad(first+i-n-1,first+i-n,first+i+1,first+i)
  }
  if(caps){this.disc(a,mul(axis,-1),profile[0][1],m,n);this.disc(b,axis,profile.at(-1)![1],m,n)}
 }
 /** Punched sheet steel. Real openings with a burnished lip and a cut wall.
  * There are no alpha cards or clip textures over the hole fields. */
 punched(p:Vec,cols:number,rows:number,pitch:number,radius:number,depth:number,material:Mat,edge:Mat,segments=12){
  if(radius<=0||radius>=pitch*.488||depth<.0002||segments%4!==0||segments<8)throw Error('Check punched sheet stock dimensions')
  const m=parseMat(material),e=parseMat(edge),seg=this.#segment(m)
  if(e.mode!==m.mode||m.local||e.local)throw Error('Punched steel needs two tiling finishes')
  const face=style(m),bore=style(e)
  const N=this.frame.axis(Z),U=this.frame.axis(X),V=this.frame.axis(Y)
  const width=cols*pitch,height=rows*pitch,lip=Math.min(.00069,depth*.2,radius*.094)
  const origin=this.frame.world(p)
  const ring=Array.from({length:segments},(_,j)=>{
   const a=j/segments*TAU+Math.PI/4,x=Math.cos(a),y=Math.sin(a)
   const bearing=two(O,U,x,V,y)
   return {x,y,bearing,square:pitch*.5/Math.max(Math.abs(x),Math.abs(y)),rim:unit(offset(N,bearing,-.32)),inner:unit(two(O,N,.082,bearing,-1))}
  })
  seg.reserve(rows*cols*segments*4,rows*cols*segments*12)
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const x=(c+.5)*pitch-width*.5,y=(r+.5)*pitch-height*.5
   const center=two(origin,U,x,V,y)
   const a=seg.vertices
   for(const pt of ring){
    const {square,bearing,inner}=pt
    const corner=offset(center,bearing,square),rim=offset(center,bearing,radius+lip)
    const low=two(center,bearing,radius,N,-depth)
    const u=x+.372+.05*p[0],v=-y+.628-.07*p[1]
    seg.put(corner,N,(u+pt.x*square)*m.repeat,(v-pt.y*square)*m.repeat,face)
    seg.put(rim,pt.rim,(u+pt.x*(radius+lip))*m.repeat,(v-pt.y*(radius+lip))*m.repeat,face)
    seg.put(rim,unit(offset(inner,N,.51)),(u+pt.x*radius)*e.repeat,(v-pt.y*radius)*e.repeat,bore)
    seg.put(low,inner,(u+pt.x*(radius-depth))*e.repeat,(v-pt.y*(radius-depth))*e.repeat,bore)
   }
   for(let j=0;j<segments;j++){
    const u=a+4*j,v=a+4*((j+1)%segments)
    seg.quad(u,v,v+1,u+1)
    seg.quad(u+2,v+2,v+3,u+3)
   }
  }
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
  const path=(rounding?fillet(input,rounding):input).map(p=>this.frame.world(p))
  const points=[path[0]]
  for(let k=1;k<path.length;k++){
   const a=path[k-1],delta=sub(path[k],a),L=len(delta)
   const n=Math.ceil(L/this.lightPitch)
   for(let j=1;j<n;j++)points.push(offset(a,delta,j/n))
   points.push(path[k])
  }
  if(points.length>path.length&&m.mode==='surface'&&!m.emit)
   seg.lightingRuns.push([seg.vertices,n+1,points.length])
  const axis=unit(sub(points[1],points[0]))
  let [u,v]=basis(axis),arc=0
  // A woven grounding sleeve meets its own pattern at the join. Choose
  // a whole number of repeats around it, preferring the long grain along
  // the cable. Leave very small conductors at their physical pitch.
  const woven=m.sheet===braid.sheet&&!m.local&&!m.uv
  const around=TAU*radius*m.repeat,aspect=sty.textureAspect??1
  const across=Math.round(around*aspect)/aspect
  const longitudinal=woven&&Math.abs(across-around)<=.2*around
  const fitted=woven&&Math.abs(Math.round(around)-around)<=.2*around
  seg.reserve((n+1)*points.length,n*6*(points.length-1))
  for(const [k,p] of points.entries()){
   const prev=points[max(k-1,0)],next=points[min(k+1,points.length-1)]
   const dir=unit(add(unit(sub(p,prev)),unit(sub(next,p))))
   v=unit(cross(dir,u));u=cross(v,dir)
   arc+=len(sub(p,prev))
   const first=seg.vertices
   for(let i=0;i<=n;i++){
    const theta=i*TAU/n,N=two(O,u,Math.cos(theta),v,Math.sin(theta))
    const span=fitted?i/n*Math.round(around):theta*radius*m.repeat
    const run=arc*m.repeat
    seg.put(offset(p,N,radius),N,longitudinal?-run:span,longitudinal?i/n*across:run,sty)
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
   if(j)for(let i=0;i<n;i++){
    // Meridians meet at the poles. Their other triangle has zero area.
    if(j>1)seg.tri(first+i-n-1,first+i-n,first+i+1)
    if(j<h)seg.tri(first+i+1,first+i,first+i-n-1)
   }
  }
 }
}
