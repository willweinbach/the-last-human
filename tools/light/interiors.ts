/** Secondary lighting on the inside of open task shades, and rejection of
 * buried light samples at the exposed edge of a sheet. Work in the bake's
 * per-corner representation. No extra renderer state or draw calls. */
import {openSync,readSync,closeSync,readFileSync} from 'node:fs'
import {ATTR,STRIDE,type LevelIndex,type Light,sheets} from '../../shared/level.ts'
import {PRINT,plates} from '../../shared/plates.ts'
import {finish} from '../../shared/finish.ts'
import {sheetID,surfaceID} from '../../shared/surface-id.ts'
import type {Vec} from '../../shared/site.ts'

const frost=sheetID(sheets.indexOf('frost')),ceramic=sheetID(sheets.indexOf('pearlCeramic'))
const paper=new Set(plates.map((_,j)=>j+PRINT).filter(i=>finish(i).image==='paper'))
const dot=(a:Vec,b:Vec)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const minus=(a:Vec,b:Vec):Vec=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
type Lining={index:number,p:Vec,n:Vec}
type Shade={light:Light,low:number,high:number,radius:number,emission:Vec,lining:Lining[]}

// The rectangular light is below the rim to avoid self-shadow on the desk.
// In the lining, its only source is the actual milky ellipsoid. The usual
// capped gather protects remote surfaces against fireflies but loses that
// local return. Add a finite source term from the bulb's projected area.
function illuminate(shade:Shade,rgba:Uint8Array){
 const {low,high,radius:r,emission,lining,light}=shade
 const h=(high-low)/2
 if(r<=.001||h<=.001||r>light.size[0]/2||h>light.size[0]/2)return 0
 const center=light.p.map((v,j)=>v-light.n[j]*(low+h)) as Vec
 let count=0
 for(const {index,p,n} of lining){
  const d=minus(center,p),r2=dot(d,d),dist=Math.sqrt(r2)
  if(dist<=r||dist>light.size[0])continue
  const axis=dot(d,light.n)/dist,cos=dot(d,n)/dist
  // Stop at the socket and admit only inward-facing ceramic.
  if(axis*dist>=h||cos<=0)continue
  const projected=r*Math.sqrt(h*h*(1-axis*axis)+r*r*axis*axis)
  // The residual after the existing gather and scene gain. Calibrated
  // against the corresponding Cycles fixture without changing the bulb.
  const scale=.5*Math.min(1,cos*projected/r2)
  for(let ch=0;ch<3;ch++){
   const k=4*index+ch,q=(rgba[k]/255)**2
   const linear=q/Math.max(1-q,1e-6)+scale*emission[ch]
   rgba[k]=Math.round(255*Math.sqrt(linear/(1+linear)))
  }
  count++
 }
 return count
}

// The backing and tape are physically present. A sample trapped 0.36 mm
// beneath adhesive must not darken an exposed 61 mm triangle. Only replace
// a single blocked boundary vertex bracketed by two collinear lit samples
// on the same vertical sheet. Keep broad shadows and interior contacts.
function paperEdges(indices:Uint32Array,hidden:Map<number,Set<number>>,rgba:Uint8Array,point:(i:number)=>Vec,layer:(i:number)=>number){
 for(let j=0;j<indices.length;j+=3)for(let k=0;k<3;k++){
  const adj=hidden.get(indices[j+k])
  if(adj)adj.add(indices[j+(k+1)%3]).add(indices[j+(k+2)%3])
 }
 let count=0
 for(const [i,adj] of hidden){
  if(adj.size<3||adj.size>4)continue
  const o=point(i),near=[...adj]
  if(near.some(j=>layer(j)!==layer(i)||rgba[4*j+3]<175||rgba[4*j+1]<2.5*rgba[4*i+1]))continue
  const edge=near.map(j=>minus(point(j),o)),length=edge.map(d=>Math.sqrt(dot(d,d)))
  let pair=-1,other=-1
  for(let a=0;a<edge.length&&pair<0;a++)for(let b=a+1;b<edge.length;b++){
   if(dot(edge[a],edge[b])<-.995*length[a]*length[b]){pair=a;other=b;break}
  }
  if(pair<0)continue
  if(Math.min(length[pair],length[other])<.01)continue
  const t=length[pair]/(length[pair]+length[other])
  for(let ch=0;ch<4;ch++)rgba[4*i+ch]=Math.round((1-t)*rgba[4*near[pair]+ch]+t*rgba[4*near[other]+ch])
  count++
 }
 return count
}

/** An axial interpolation of two hidden pipe ends can turn a whole run
 * black. Use only an open neighbour at the same angle on the same part.
 * A dark *open* point under a bracket is still a legitimate shadow. */
export function lightCollars(runs:Uint32Array,rgba:Uint8Array){
 let recovered=0
 if(runs.length%3!==0)throw Error('Partial lighting run')
 for(let j=0;j<runs.length;j+=3){
  const first=runs[j],pitch=runs[j+1],rings=runs[j+2]
  if(pitch<2||rings<2||4*(first+pitch*rings)>rgba.length)throw Error('Invalid lighting run')
  for(let r=0;r<rings;r++)for(let a=0;a<pitch;a++){
   const i=4*(first+r*pitch+a)
   if(rgba[i+3]>=62||Math.max(rgba[i],rgba[i+1],rgba[i+2])>55)continue
   for(let d=1;d<=3;d++){
    const before=r>=d?i-4*pitch*d:-1,after=r+d<rings?i+4*pitch*d:-1
    const p=before>=0&&rgba[before+3]>=136?before:after>=0&&rgba[after+3]>=136?after:-1
    if(p<0)continue
    if(rgba[p+1]>rgba[i+1]*1.65){
     // Keep the contact in the occlusion channel. Do not let a repaired
     // point become a donor and carry that light across a long shadow.
     rgba.copyWithin(i,p,p+3)
     rgba[i+3]=Math.min(128,rgba[p+3])
     recovered++
    }
    break
   }
  }
 }
 return recovered
}

export function fixtureCorners(root:string,d:LevelIndex,rgba:Uint8Array){
 if(d.stride!==STRIDE||rgba.length!==d.nVerts*4)throw Error('Incompatible lighting data')
 const shades:Shade[]=d.lamps.filter(l=>l.circuit==='work'&&l.size[0]===l.size[1]&&l.size[0]<.16)
  .map(light=>({light,low:Infinity,high:-Infinity,radius:0,emission:[0,0,0],lining:[]}))
 const batches=d.batches.filter(b=>b.mode==='surface'&&b.actor===undefined)
 const v=Buffer.allocUnsafe(STRIDE*Math.max(...batches.map(b=>b.vertices),0))
 const verts=openSync(root+'vertices.bin','r')
 let pages=0,idx=-1
 try{
  idx=openSync(root+'indices.bin','r')
  for(const b of batches){
   const near=shades.filter(({light:l})=>b.room===l.room&&l.p.every((x,k)=>x>=b.bounds[0][k]-.17&&x<=b.bounds[1][k]+.17))
   const size=b.vertices*STRIDE
   if(readSync(verts,v,0,size,b.start*STRIDE)!==size)throw Error('Truncated vertex batch')
   const base=(i:number)=>(i-b.start)*STRIDE
   const layer=(i:number)=>surfaceID(v[base(i)+ATTR.layer],v[base(i)+ATTR.properties+2])
   const point=(i:number):Vec=>[v.readFloatLE(base(i)),v.readFloatLE(base(i)+4),v.readFloatLE(base(i)+8)]
   const hidden=new Map<number,Set<number>>()
   for(let j=0;j<b.vertices;j++){
    const k=j*STRIDE,i=b.start+j
    if(v.readUInt16LE(k+ATTR.light))continue
    const id=layer(i),normal=k+ATTR.normal
    if(paper.has(id)&&rgba[4*i+3]<54&&rgba[4*i+1]<42&&Math.abs(v.readInt8(normal+1))<24)hidden.set(i,new Set())
    if((id!==ceramic&&id!==frost)||!near.length)continue
    const p=point(i)
    for(const shade of near){
     const delta=minus(shade.light.p,p),dist2=dot(delta,delta)
     if(dist2>.17*.17)continue
     if(id===ceramic){
      shade.lining.push({index:i,p,n:[v.readInt8(normal)/127,v.readInt8(normal+1)/127,v.readInt8(normal+2)/127]})
     }else if(v[k+ATTR.properties+1]){
      const axial=dot(delta,shade.light.n)
      shade.low=Math.min(shade.low,axial)
      shade.high=Math.max(shade.high,axial)
      shade.radius=Math.max(shade.radius,Math.sqrt(Math.max(0,dist2-axial*axial)))
      for(let ch=0;ch<3;ch++)shade.emission[ch]=(v[k+ATTR.color+ch]/255)**2.2*(v[k+ATTR.properties+1]*16/255)
     }
    }
   }
   if(hidden.size){
    const tris=new Uint32Array(b.count)
    if(readSync(idx,tris,0,tris.byteLength,b.first*4)!==tris.byteLength)throw Error('Truncated index batch')
    pages+=paperEdges(tris,hidden,rgba,point,layer)
   }
  }
 }finally{closeSync(verts);if(idx>=0)closeSync(idx)}
 const liners=shades.reduce((total,shade)=>total+illuminate(shade,rgba),0)
 return {pages,liners}
}

export function fixtureRuns(root:string,d:LevelIndex,rgba:Uint8Array){
 const runs=readFileSync(root+'runs.bin'),header=Buffer.from(d.manifest,'hex')
 if(!header.length||!runs.subarray(0,header.length).equals(header)||(runs.length-header.length)%12!==0)
  throw Error('Rebuild lighting runs for this geometry')
 return lightCollars(new Uint32Array(runs.buffer,runs.byteOffset+header.length,(runs.length-header.length)/4),rgba)
}
