import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {unpackPlanes} from '../../shared/vertex-planes.ts'
import {LEVEL_VERSION,LEVEL_BLOCKS,LEVEL_PLANES,VERTICES_PER_BLOCK,INDICES_PER_BLOCK,STRIDE,type LevelIndex} from '../../shared/level.ts'

/** Hosts may deliver a .lh file as raw gzip bytes or already decompressed.
 * Inspect only the first two bytes, even if split across network chunks.
 * Cancel the probe before reading the payload so it cannot retain a second copy.
 */
export async function unpackBody(r:Response){
 if(!r.body)throw Error('Missing building response')
 const [prefix,body]=r.body.tee()
 const probe=prefix.getReader()
 let magic=0,n=0
 try{
  while(n<2){
   const {done,value}=await probe.read()
   if(done)throw Error('Missing building signature')
   for(let i=0;i<value.byteLength&&n<2;i++,n++)magic=magic*256+value[i]
  }
 }finally{
  // Cancelling one tee branch can wait for its sibling. Never await it here.
  void probe.cancel().catch(()=>{})
 }
 return magic===0x1f8b?body.pipeThrough(new DecompressionStream('gzip')):body
}

const word=(data:Uint8Array,offset=0)=>new DataView(data.buffer,data.byteOffset,data.byteLength).getUint32(offset,true)
type Decode=(out:Uint8Array,n:number,size:number,input:Uint8Array)=>void

/** Stream into the final typed arrays. Neither a compressed archive nor
 * a second full uncompressed mesh needs to be kept around on the client. */
export async function readScene(response:Response,report?:(fraction:number)=>void){
 const reader=(await unpackBody(response)).getReader()
 let held:Uint8Array=new Uint8Array(0)
 async function take(size:number){
  if(held.length>=size){
   const out=held.subarray(0,size)
   held=held.subarray(size)
   return out
  }
  const out=new Uint8Array(size)
  for(let at=0;at<size;){
   if(!held.length){
    const next=await reader.read()
    if(next.done)throw Error('Incomplete building package')
    held=next.value
   }
   const length=Math.min(size-at,held.length)
   out.set(held.subarray(0,length),at)
   held=held.subarray(length)
   at+=length
  }
  return out
 }
 try{
  const head=await take(16),format=word(head)
  const legacy=format===0x3037484c
  if(!legacy&&format!==LEVEL_BLOCKS&&format!==LEVEL_PLANES)throw Error('Unknown building package')
  const header=word(head,4),v=word(head,8),i=word(head,12)
  if(header===0||header>16*1024*1024)throw Error('Invalid building header')
  const level:LevelIndex=JSON.parse(new TextDecoder().decode(await take(header)))
  const {nVerts,nIndices}=level
  if(level.version!==LEVEL_VERSION||level.stride!==STRIDE||!Number.isSafeInteger(nVerts)||!Number.isSafeInteger(nIndices)||
     nVerts<=0||nIndices<=0||nIndices%3||nVerts*STRIDE+nIndices*4>0x7fffffff||v===0||i===0)
   throw Error('Invalid building dimensions')
  await MeshoptDecoder.ready
  let processed=0
  async function decode(target:Uint8Array,size:number,rows:number,budget:number,unpack:Decode){
   const step=legacy?target.length:rows*size
   for(let at=0;at<target.length;at+=step){
    const output=target.subarray(at,at+step)
    const bytes=legacy?budget:word(await take(4))
    budget-=bytes+(legacy?0:4)
    if(!bytes||bytes>output.length*2+1024||budget<0)throw Error('Invalid building block length')
    const input=await take(bytes)
    unpack(output,output.length/size,size,input)
    processed+=bytes+(legacy?0:4)
    report?.(processed/(v+i))
   }
   if(budget!==0)throw Error('Unexpected building block')
  }
  const vertices=new Uint8Array(nVerts*STRIDE)
  await decode(vertices,STRIDE,VERTICES_PER_BLOCK,v,format===LEVEL_PLANES?unpackPlanes:MeshoptDecoder.decodeVertexBuffer)
  const indices=new Uint32Array(nIndices)
  await decode(new Uint8Array(indices.buffer),4,INDICES_PER_BLOCK,i,legacy?MeshoptDecoder.decodeIndexBuffer:MeshoptDecoder.decodeIndexSequence)
  // Wait for the gzip trailer, including its checksum. Extra bytes and
  // midstream failures are errors even after both buffers have been filled.
  if(held.length)throw Error('Trailing building data')
  for(;;){
   const tail=await reader.read()
   if(tail.done)break
   if(tail.value.length)throw Error('Trailing building data')
  }
  return {level,vertices,indices}
 }finally{
  void reader.cancel().catch(()=>{})
 }
}
