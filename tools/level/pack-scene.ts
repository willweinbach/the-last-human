import {gzipSync} from 'node:zlib'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
import {packPlanes} from '../../shared/vertex-planes.ts'
import {LEVEL_PLANES,VERTICES_PER_BLOCK,INDICES_PER_BLOCK,STRIDE,type LevelIndex} from '../../shared/level.ts'

/**
 * Keep the scene in one HTTP response. Each substream is independently
 * decodable with bounded scratch memory. The index-sequence codec preserves
 * all three vertex positions of every triangle, including the provoking one.
 */
export async function packScene(level:LevelIndex,vertices:Uint8Array,indices:Uint8Array,preserveOrder=false){
 if(vertices.length!==level.nVerts*STRIDE||indices.length!==level.nIndices*4||level.nIndices%3)
  throw Error('Invalid scene dimensions')
 await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
 const header=Buffer.alloc(16),meta=Buffer.from(JSON.stringify(level))
 const blocks:Uint8Array[]=[header,meta]
 function encode(input:Uint8Array,size:number,rows:number,pack:(p:Uint8Array,n:number,s:number)=>Uint8Array){
  let length=0
  for(let at=0;at<input.length;at+=size*rows){
   const source=input.subarray(at,at+size*rows)
   const data=pack(source,source.byteLength/size,size)
   const prefix=Buffer.alloc(4)
   prefix.writeUInt32LE(data.byteLength)
   blocks.push(prefix,data)
   length+=4+data.byteLength
  }
  return length
 }
 header.writeUInt32LE(LEVEL_PLANES,0)
 header.writeUInt32LE(meta.length,4)
 header.writeUInt32LE(encode(vertices,STRIDE,VERTICES_PER_BLOCK,packPlanes),8)
 // LH70 encoded the triangle list in one call. Its encoder may cyclically
 // rotate vertices, which can change flat per-face emission. Preserve that
 // exact GPU order offline. Encoding independent triangle lists instead
 // would reset history at every block and shift some shading boundaries.
 // A derivative of an already packed scene has that order already.
 let ordered=indices
 if(!preserveOrder){
  const old=MeshoptEncoder.encodeIndexBuffer(indices,level.nIndices,4)
  ordered=new Uint8Array(indices.byteLength)
  MeshoptDecoder.decodeIndexBuffer(ordered,level.nIndices,4,old)
 }
 header.writeUInt32LE(encode(ordered,4,INDICES_PER_BLOCK,MeshoptEncoder.encodeIndexSequence),12)
 return gzipSync(Buffer.concat(blocks),{level:6})
}
