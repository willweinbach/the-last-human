import {createHash} from 'node:crypto'
import type {LevelIndex} from '../../shared/level.ts'

// Legacy reels identify only the vertex and index buffers. A lamp, actor,
// atlas or collision edit can also move the probe field or shadow a surface.
// Hash the complete serialized level, omitting only its own identifier.
export function fingerprint(data: LevelIndex, vertices: Uint8Array, indices: Uint8Array) {
 const h=createHash('sha256').update(vertices).update(indices)
 if(data.fingerprint==='stage'){
  h.update(JSON.stringify({...data,manifest:undefined}))
 }else if(data.fingerprint!==undefined){
  throw Error('Unsupported stage identifier')
 }
 return h.digest('hex').slice(0,16)
}
