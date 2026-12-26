/**
 * Lossless prefilter for gzip on the four baked lighting bytes per vertex.
 * Nearby samples have a similar colour even when their intensity changes.
 * Store differences of (R-G, G, B-G, A) in four short planes. Each plane
 * starts over every block, so decoding can run in place with 256 KiB scratch.
 * Wraparound of each byte is intentional. No channel loses precision.
 */
const block=65536
const layout=0x3130434c // LC01
export function packCorners(source:Uint8Array){
 if(source.length%4)throw Error('Incomplete light sample')
 const out=new Uint8Array(4+source.length)
 new DataView(out.buffer).setUint32(0,layout,true)
 for(let i=0;i<source.length;){
  const n=Math.min(block,(source.length-i)/4),base=i+4
  let u=0,y=0,v=0,w=0
  for(let j=base;j<base+n;j++,i+=4){
   const g=source[i+1],r=source[i]-g,b=source[i+2]-g,a=source[i+3]
   out[j]=r-u;out[j+n]=g-y;out[j+2*n]=b-v;out[j+3*n]=a-w
   u=r;y=g;v=b;w=a
  }
 }
 return out
}
export function unpackCorners(payload:Uint8Array<ArrayBuffer>,vertices:number){
 const bytes=vertices*4
 // The first release wrote unfiltered RGBA without a format word.
 if(payload.byteLength===bytes)return payload
 if(payload.length!==bytes+4||new DataView(payload.buffer,payload.byteOffset,4).getUint32(0,true)!==layout)
  throw Error('Invalid light samples')
 const out=payload.subarray(4)
 const tmp=new Uint8Array(Math.min(block*4,bytes))
 for(let i=0;i<bytes;){
  const n=Math.min(block,(bytes-i)/4)
  tmp.set(out.subarray(i,i+4*n))
  let u=0,y=0,v=0,w=0
  for(let j=0;j<n;j++,i+=4){
   u+=tmp[j];y+=tmp[j+n];v+=tmp[j+2*n];w+=tmp[j+3*n]
   out[i]=u+y;out[i+1]=y;out[i+2]=v+y;out[i+3]=w
  }
 }
 return out
}
