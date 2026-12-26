import {building} from './assets.ts'
import type {SceneMessage} from './open-scene.ts'

const port=globalThis as unknown as {postMessage:(value:SceneMessage,transfer?:Transferable[])=>void}
async function read(){
 if(typeof fetch!=='function'||typeof DecompressionStream!=='function'||typeof WebAssembly==='undefined'){
  port.postMessage({unsupported:true});return
 }
 let previous=0
 const bundle=await building(fraction=>{
  const tick=Math.floor(fraction*10)
  if(tick<=previous)return
  previous=tick
  port.postMessage({fraction})
 })
 const {vertices,indices,corners}=bundle
 port.postMessage({bundle},[vertices.buffer,indices.buffer,corners.buffer])
}
void read().catch(error=>port.postMessage({error:error instanceof Error?error.message:'Unable to load the facility.'}))
