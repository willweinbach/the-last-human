import sharp from 'sharp'
import {materialMaps,type Treatment} from './maps.ts'

/** The native ±1 / ±3 texel samples are physically closer together than the
 * samples in tools/materials.ts. Preserve the broad shapes seen at distance
 * while leaving the higher-frequency native grain in place. Derive both
 * scales independently from the same source, before either WebP encode. */
export const fit={resident:1024,field:512,broad:.86,steep:.56} as const

/** Apply only the difference in the shared spatial band. The wrap and
 * half-texel convention agree with the sampler's centres on both UV axes.
 * Do this on the entire image before cutting pages or transposing portraits. */
export function reconcile(data:Buffer,w:number,h:number,resident:Buffer,reduced:Buffer,n:number,slope:number){
 if(data.length!==3*w*h||resident.length!==n*n*3||reduced.length!==resident.length)throw Error('Misaligned slope fields')
 const left=new Int32Array(w),right=new Int32Array(w),dx=new Float32Array(w)
 for(let x=0;x<w;x++){
  const u=(x+.5)*n/w-.5,i=Math.floor(u)
  dx[x]=u-i;left[x]=3*((i+n)%n);right[x]=3*((i+1)%n)
 }
 const delta=Float32Array.from(resident,(a,i)=>a-reduced[i])
 const row=new Float32Array(n*3)
 const limit=126,max2=limit*limit
 // Perforated grilles and tall drops can already approach a tangent. Taper
 // the correction on steep media and preserve the unit-normal constraint.
 const gain=Math.min(fit.broad,fit.steep/Math.max(.001,slope))
 for(let y=0;y<h;y++){
  const v=(y+.5)*n/h-.5,i=Math.floor(v),dy=v-i,a=((i+n)%n)*3*n,b=((i+1)%n)*3*n
  for(let j=0;j<n*3;j++)row[j]=delta[a+j]+dy*(delta[b+j]-delta[a+j])
  for(let x=0;x<w;x++){
   const k=3*(y*w+x),l=left[x],r=right[x],f=dx[x]
   const u0=data[k]-128,v0=data[k+1]-128
   const strength=gain*Math.min(1,Math.max(0,(max2-u0*u0-v0*v0)/(max2-92*92)))
   const u1=u0+strength*(row[l]+f*(row[r]-row[l]))
   const v1=v0+strength*(row[l+1]+f*(row[r+1]-row[l+1]))
   const energy=u1*u1+v1*v1
   const scale=energy>max2?limit/Math.sqrt(energy):1
   data[k]=Math.round(128+u1*scale)
   data[k+1]=Math.round(128+v1*scale)
   const offset=row[l+2]+f*(row[r+2]-row[l+2])
   data[k+2]=Math.max(0,Math.min(255,Math.round(data[k+2]+fit.broad*offset)))
  }
 }
}

async function reduce(data:Buffer,width:number,height:number){
 return sharp(data,{raw:{width,height,channels:3}}).resize(fit.field,fit.field,{fit:'fill'}).raw().toBuffer()
}
export async function mapsFromSource(source:Buffer,w:number,h:number,t:Treatment){
 const raw=await sharp(source).removeAlpha().toColourspace('srgb').raw().toBuffer()
 const maps=materialMaps(raw,w,h,t)
 if(!t.sheet)return maps
 const n=fit.resident
 const coarse=await sharp(source).removeAlpha().resize(n,n,{fit:'fill',kernel:sharp.kernel.lanczos3}).toColourspace('srgb').raw().toBuffer()
 const resident=await reduce(materialMaps(coarse,n,n,t).detail,n,n)
 const reduced=await reduce(maps.detail,w,h)
 reconcile(maps.detail,w,h,resident,reduced,fit.field,t.slope)
 return maps
}
