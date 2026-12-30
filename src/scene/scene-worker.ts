import {building} from './assets.ts'
import {planVisibility,visibilityTransfers} from './visibility.ts'
import type {SceneMessage} from './open-scene.ts'

const port=globalThis as unknown as {postMessage:(value:SceneMessage,transfer?:Transferable[])=>void}
async function read({phoneURL,native}:{phoneURL?:string,native:boolean}){
 if(typeof fetch!=='function'||typeof DecompressionStream!=='function'||typeof WebAssembly==='undefined'){
  port.postMessage({unsupported:true});return
 }
 let previous=0
 const bundle=await building(fraction=>{
  const tick=Math.floor(fraction*10)
  if(tick<=previous)return
  previous=tick
  port.postMessage({fraction})
 },images=>port.postMessage({images}),phoneURL)
 const plan=planVisibility(bundle,!native)
 bundle.visibilityPlan=plan
 const {vertices,indices,corners}=bundle
 port.postMessage({bundle},[vertices.buffer,indices.buffer,corners.buffer,...(bundle.depth?[bundle.depth.buffer]:[]),...visibilityTransfers(plan)])
}
self.addEventListener('message', ({data}:MessageEvent<Parameters<typeof read>[0]>)=>{
 void read(data).catch(error=>port.postMessage({error:error instanceof Error?error.message:'Unable to load the facility.'}))
},{once:true})
