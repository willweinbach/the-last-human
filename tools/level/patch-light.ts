/** Machined holes and curved perimeter mouldings make objects that can be
 * perfectly planar without being rectangular. Give each connected plane
 * its own lightmap. In particular, do not interpolate shadowing from the
 * centre of a triangle fan to a rim tucked away under a retaining lip. */
import {STRIDE} from '../../shared/level.ts'
import type {Vec} from '../../shared/site.ts'
import type {Segment,Chart} from './geometry.ts'
import {two,dot,sub,mul,unit,cross,len,basis} from './frame.ts'

export function planarFaces(s:Segment):Chart[]{
 const n=s.vertices,bytes=new Uint8Array(s.buffer),words=new Uint32Array(s.buffer),p=new Float32Array(s.buffer),st=STRIDE/4
 if(n<5||s.mode!=='surface')return []
 const root=new Int32Array(n).fill(-1),next=new Int32Array(n)
 // Negative values are set sizes. Blocks already registered by box() and
 // surface patches with normal interpolation are not candidates.
 for(const c of s.charts){
  if(c.patch)for(const vertex of c.patch)root[vertex]=0
  else root.fill(0,c.v,c.v+4)
 }
 const top=(v:number)=>{
  while(root[v]>0)v=root[v]-1
  return v
 }
 const join=(a:number,b:number)=>{
  a=top(a);b=top(b)
  if(a===b)return
  if(root[a]>root[b]){const t=a;a=b;b=t}
  root[a]+=root[b];root[b]=a+1
 }
 for(let i=0;i<s.count;i+=3){
  const a=s.ids[i],b=s.ids[i+1],c=s.ids[i+2]
  if(!root[a]||!root[b]||!root[c]||bytes[a*STRIDE+29])continue
  const N=words[a*st+3]
  if(N!==words[b*st+3]||N!==words[c*st+3])continue
  join(a,b);join(b,c)
 }
 // Iterate groups without allocating millions of temporary JS arrays.
 next.fill(-1)
 for(let i=0;i<n;i++)if(root[i]>0){
  const base=top(i)
  if(root[base]<-4){next[i]=next[base];next[base]=i}
 }
 const results:Chart[]=[]
 const pos=(j:number):Vec=>[p[j*st],p[j*st+1],p[j*st+2]]
 for(let i=0;i<n;i++){
  if(root[i]>-5)continue
  const a=pos(i)
  let maxL=0,long=i
  for(let k=next[i];k!==-1;k=next[k]){
   const dx=p[k*st]-a[0],dy=p[k*st+1]-a[1],dz=p[k*st+2]-a[2]
   const l=dx*dx+dy*dy+dz*dz
   if(l>maxL){maxL=l;long=k}
  }
  if(maxL<.010)continue
  const line=sub(pos(long),a)
  let sec=0,second=i
  for(let k=next[i];k!==-1;k=next[k]){
   const area=len(cross(sub(pos(k),a),line))
   if(area>sec){sec=area;second=k}
  }
  if(sec<.004)continue
  let N=unit(cross(line,sub(pos(second),a)))
  const v=i*STRIDE+12
  const normal:Vec=[s.data.getInt8(v),s.data.getInt8(v+1),s.data.getInt8(v+2)]
  if(Math.abs(dot(N,normal))<125.8)continue
  if(dot(N,normal)<0)N=mul(N,-1)
  const [U,T]=basis(N)
  let l=0,r=0,b=0,t=0,flat=true
  for(let k=next[i];k!==-1;k=next[k]){
   const delta=sub(pos(k),a)
   if(Math.abs(dot(N,delta))>.000036){flat=false;break}
   const x=dot(delta,U),y=dot(delta,T)
   l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y)
  }
  const width=r-l,height=t-b
  if(!flat||Math.min(width,height)<.027||width*height<.005)continue
  const centre=two(a,U,(l+r)/2,T,(b+t)/2)
  const patch=new Uint32Array(-root[i])
  let j=0
  for(let k=i;k!==-1;k=next[k])patch[j++]=k
  results.push({v:i,p:centre,u:mul(U,width),t:mul(T,height),density:width*height<.08?3:width*height<.36?1.95:1.16,patch})
 }
 return results
}

export function projectLight(s:Segment,c:Chart,x:number,y:number,w:number,h:number,swap:boolean){
 const u=mul(c.u,1/dot(c.u,c.u)),t=mul(c.t,1/dot(c.t,c.t))
 const d=s.data
 for(const j of c.patch!){
  const k=j*STRIDE
  const delta:Vec=[d.getFloat32(k,true)-c.p[0],d.getFloat32(k+4,true)-c.p[1],d.getFloat32(k+8,true)-c.p[2]]
  const a=.5+dot(delta,u),b=.5-dot(delta,t)
  const U=x+(swap?b:a)*w,V=y+(swap?a:b)*h
  d.setUint16(k+20,Math.round(U*65535),true)
  d.setUint16(k+22,Math.round(V*65535),true)
 }
}
