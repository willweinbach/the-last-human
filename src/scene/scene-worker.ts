import {building} from './assets.ts'
import {planVisibility,visibilityTransfers,type Renderer} from './visibility.ts'
import type {SceneMessage} from './open-scene.ts'

const port=globalThis as unknown as {postMessage:(value:SceneMessage,transfer?:Transferable[])=>void}
async function read({archive,renderer}:{archive?:string|Blob,renderer:Renderer}){
 if(typeof fetch!=='function'||typeof DecompressionStream!=='function'||typeof WebAssembly==='undefined'){
  port.postMessage({unsupported:true});return
 }
 let previous=0
 const bundle=await building(fraction=>{
  const tick=Math.floor(fraction*10)
  if(tick<=previous)return
  previous=tick
  port.postMessage({fraction})
 },images=>port.postMessage({images}),archive)
 const plan=planVisibility(bundle,renderer)
 bundle.visibilityPlan=plan
 const {vertices,indices,corners}=bundle
 port.postMessage({bundle},[vertices.buffer,indices.buffer,corners.buffer,...(bundle.depth?[bundle.depth.buffer]:[]),...visibilityTransfers(plan)])
}
self.addEventListener('message', ({data}:MessageEvent<Parameters<typeof read>[0]>)=>{
 void read(data).catch(error=>port.postMessage({error:error instanceof Error?error.message:'Unable to load the facility.'}))
},{once:true})
