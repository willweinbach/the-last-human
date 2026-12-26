/** Ground visibility on the lower exterior slab. The regular 74 px/m indoor
 * receiver ends at row 3455. Use an empty strip of that same alpha channel for
 * the apron, leaving the RGB probe bitstream and every indoor sample intact. */
import {openSync,readSync,closeSync} from 'node:fs'
import type {LevelIndex} from '../../shared/level.ts'
import sharp from 'sharp'

const W=3200,H=4160,top=3520,rows=H-top
const contactW=3008,stormW=160
const plane=-.178
// The four rain populations in Cinema/src/outside/rainfall.py, in m/s.
// The interactive apron has its Z axis opposite the film's Y axis.
const storm=[[7.46,2.06],[8.03,2.41],[7.78,1.88],[8.35,1.93]]
type Point=[number,number,number]

// A parallel shadow map for each cosine-weighted direction is equivalent to
// tracing a ray from every road sample. Interpolate height, not view depth.
// The closest obstruction wins even where a tread, rim and axle overlap.
function projection(root:string,site:LevelIndex,rain=false){
 // Rotate the coarser rain catchment map into the right-hand gutter.
 const W=rain?640:contactW,rows=rain?stormW:640,X=rain?13:64,Z=rain?7:30
 const n=rain?48:256,reach=rain?9.5:.86
 const fd=openSync(root+'vertices.bin','r'),fi=openSync(root+'indices.bin','r')
 const triangles:number[]=[]
 try{
  for(const b of site.batches){
   const [lo,hi]=b.bounds
   if(b.mode!=='surface'||b.actor!==undefined||lo[2]>44||hi[2]<22.2||
      hi[0]<-26||lo[0]>26||lo[1]>plane+reach||hi[1]<=plane)continue
   const v=new Float32Array(b.vertices*site.stride/4),i=new Uint32Array(b.count)
   if(readSync(fd,v,0,v.byteLength,b.start*site.stride)!==v.byteLength||
      readSync(fi,i,0,i.byteLength,b.first*4)!==i.byteLength)throw Error('Incomplete apron geometry')
   const point=(k:number):Point=>{
    const j=(i[k]-b.start)*(site.stride/4)
    return [W*.5+v[j]*X,(v[j+2]-22.2)*Z+(rain?8:0),v[j+1]-plane]
   }
   for(let j=0;j<i.length;j+=3){
    const a=point(j),m=point(j+1),c=point(j+2)
    if(Math.min(a[2],m[2],c[2])>=reach)continue
    if(Math.max(a[1],m[1],c[1])<-Z||Math.min(a[1],m[1],c[1])>rows+Z)continue
    // A 2 mm bias clears the stripes. Down-facing soles just below that
    // plane still seal the contact patch. Otherwise the ray starts inside
    // the tyre, opening a pale slot under a compressed rubber tread.
    const up=(m[1]-a[1])*(c[0]-a[0])-(m[0]-a[0])*(c[1]-a[1])
    if(Math.max(a[2],m[2],c[2])<=0&&up>=0)continue
    for(const p of [a,m,c])triangles.push(p[0],p[1],Math.max(.0001,p[2]))
   }
  }
 }finally{closeSync(fd);closeSync(fi)}
 const t=new Float32Array(triangles)
 const hits=new Float32Array(W*rows).fill(Infinity),sum=new Float32Array(W*rows)
 const active=new Uint32Array(W*rows)
 const weight=(r:number,span:number)=>{
  const v=Math.min(1,r/span)
  return 1-v*v*(3-2*v)
 }
 for(let q=0;q<n;q++){
  const r=(q+.5)/n,phi=q*2.399963229728653
  const slope=Math.sqrt(r/(1-r)),ray=rain?1:Math.sqrt(1-r)
  const [speed,drift]=storm[q%4]
  const sx=rain?-X*(drift+.3276*Math.cos(phi))/speed:X*slope*Math.cos(phi)
  const sz=rain?Z*.24/speed:Z*slope*Math.sin(phi)
  const ox=(.5+q*.7548776662467)%1,oz=(.5+q*.5698402909981)%1
  let len=0
  for(let j=0;j<t.length;j+=9){
   const h=t[j+2],k=t[j+5],m=t[j+8]
   if(Math.min(h,k,m)>=reach*ray)continue
   const ax=t[j]-sx*h-ox, az=t[j+1]-sz*h-oz
   const bx=t[j+3]-sx*k-ox, bz=t[j+4]-sz*k-oz
   const cx=t[j+6]-sx*m-ox, cz=t[j+7]-sz*m-oz
   const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)))
   const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(rows-1,Math.floor(Math.max(az,bz,cz)))
   if(x0>x1||z0>z1)continue
   const ux=bx-ax,uz=bz-az,vx=cx-ax,vz=cz-az,det=ux*vz-uz*vx
   if(Math.abs(det)<1e-10)continue
   for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const u=((x-ax)*vz-(z-az)*vx)/det
    if(u<0||u>1)continue
    const v=((z-az)*ux-(x-ax)*uz)/det
    if(v<0||u+v>1)continue
    const dist=(h+u*(k-h)+v*(m-h))/ray,p=x+W*z
    if(dist<=0||dist>=hits[p]||dist>=reach)continue
    if(hits[p]===Infinity)active[len++]=p
    hits[p]=dist
   }
  }
  for(let j=0;j<len;j++){
   const p=active[j],d=hits[p]
   sum[p]+=rain?.8:.62*weight(d,.255)+.22*weight(d,reach)
   hits[p]=Infinity
  }
 }
 const a=Buffer.alloc(sum.length)
 for(let p=0;p<a.length;p++){
  const edge=rain?32:Math.min(p%W,W-1-p%W,rows-1-Math.floor(p/W))
  a[p]=Math.round(255*(1-sum[p]/n*Math.min(1,edge/32)))
 }
 return a
}

// Preserve the compressed colour plates verbatim. The new ALPH chunk uses
// lossless coding of the *decoded* interior to avoid a second quantisation.
function alphaChunk(data:Buffer){
 for(let i=12;i+8<=data.length;){
  const bytes=data.readUInt32LE(i+4),end=i+8+bytes+(bytes&1)
  if(data.toString('ascii',i,i+4)==='ALPH'&&end<=data.length)return [i,end] as const
  i=end
 }
 throw Error('Missing gloss alpha')
}
export async function apron(root:string,site:LevelIndex,gloss:Buffer){
 // Isolated rooms can be previewed without the exterior batches.
 if(!site.batches.some(b=>b.room==='lobby'&&b.mode==='surface'&&b.bounds[1][2]>23))return gloss
 const {data,info}=await sharp(gloss).extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
 if(info.width!==W||info.height!==H||data.subarray(W*top).some(v=>v!==255))
  throw Error('Exterior contact atlas no longer free')
 const visibility=projection(root,site)
 // Spray and runoff soften the edge over about 150 mm. Never write zero
 // alpha under the RGB probes, even on a perfectly sheltered footprint.
 const rain=await sharp(projection(root,site,true),{raw:{width:rows,height:stormW,channels:1}})
  .blur(1.18).greyscale().raw().toBuffer()
 for(let y=0;y<rows;y++){
  const dst=W*(y+top)
  visibility.copy(data,dst,y*contactW,(y+1)*contactW)
  for(let x=0;x<stormW;x++)data[dst+W-stormW+x]=rain[x*rows+y]
 }
 const raw=Buffer.alloc(W*H*4,128)
 for(let i=0;i<data.length;i++)raw[4*i+3]=data[i]
 const fresh=await sharp(raw,{raw:{width:W,height:H,channels:4}})
  .webp({quality:70,alphaQuality:100,effort:4}).toBuffer()
 const [a,b]=alphaChunk(gloss),[c,d]=alphaChunk(fresh)
 const merged=Buffer.concat([gloss.subarray(0,a),fresh.subarray(c,d),gloss.subarray(b)])
 merged.writeUInt32LE(merged.length-8,4)
 return merged
}
