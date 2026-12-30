import type {Renderer} from './visibility.ts'
import {building,type Bundle,type ImageSources,type EntryImages,type Progress} from './assets.ts'

export type SceneMessage={bundle:Bundle}|{images:EntryImages}|{fraction:number}|{unsupported:true}|{error:string}

/** Keep the title, opening film, subtitles and skip controls responsive
 * while inflating and unpacking the original scene. One decoder owns the
 * buffers and transfers them to the game after all checks pass. */
export function openScene(on:Progress,early?:(files:EntryImages)=>()=>Promise<void>,archive?:string|Blob,renderer:Renderer='paged'):Promise<Bundle>{
 let last=0
 function report(fraction:number){
  const tick=Math.floor(fraction*10)
  if(tick<=last||tick>10)return
  last=tick
  on((4+tick)/100,'Opening Kestrel')
 }
 const direct=()=>building(report,undefined,archive)
 let worker:Worker
 try{
  worker=new Worker(new URL('./scene-worker.ts',import.meta.url),{type:'module',name:'Kestrel 07'})
 }catch{return direct()}
 return new Promise<Bundle>((resolve,reject)=>{
  let reset:(()=>Promise<void>)|undefined
  function close(){
   worker.onmessage=worker.onerror=worker.onmessageerror=null
   worker.terminate()
  }
  // Older browsers or static hosts can lack module worker support.
  function fallback(){close();resolve(reset?reset().then(direct):direct())}
  worker.onerror=event=>{event.preventDefault();fallback()}
  worker.onmessageerror=fallback
  worker.onmessage=({data}:MessageEvent<SceneMessage>)=>{
   if('fraction' in data){report(data.fraction);return}
   if('images' in data){
    try{reset??=early?.(data.images)}
    catch(error){close();reject(error)}
    return
   }
   if('unsupported' in data){fallback();return}
   close()
   // A corrupt or missing facility is a real error. Do not issue the same
   // requests again on the main thread.
   if('error' in data)reject(new Error(data.error))
   else resolve(data.bundle)
  }
  try{worker.postMessage({archive,renderer})}catch{fallback()}
 })
}

export function startEarly(direct:boolean,hidden:boolean,context:Navigator){
 const {connection,deviceMemory}=context as Navigator&{connection?:{saveData?:boolean;effectiveType?:string};deviceMemory?:number}
 if(!direct||hidden||connection?.saveData||deviceMemory&&deviceMemory<=4)return false
 return !['slow-2g','2g','3g'].includes(connection?.effectiveType??'')
}

function sameScene(images:EntryImages,b:Bundle){
 if(images.stage!==b.level.manifest||images.used.size!==b.used.size)return false
 for(const id of b.used)if(!images.used.has(id))return false
 return true
}

/** Work on the same images while the scene worker runs. Never reuse a
 * preview across a failed worker transfer, stale catalog or changed set. */
export async function prepareScene<T>(on:Progress,cached:Bundle|undefined,early:boolean,
 start:(source:ImageSources,controller:AbortController,report:Progress)=>Promise<T>,discard:(stale?:T)=>void,
 verified?:(bundle:Bundle)=>void,archive?:string|Blob,renderer:Renderer='paged'
):Promise<[Bundle,T]>{
 let job:{images:EntryImages;controller:AbortController;result:Promise<T>;release:()=>void}|undefined
 let floor=.04,picture=0,last=.04
 const report=(label:string)=>{
  const progress=floor+picture
  if(progress>last){last=progress;on(progress,label)}
 }
 const images:Progress=(v,m)=>{picture=Math.max(0,v-.15);report(m)}
 const building:Progress=(v,m)=>{floor=v;report(picture?'Loading physical surfaces':m)}
 async function reset(){
  const current=job
  if(!current)return
  job=undefined
  current.controller.abort()
  current.release()
  discard(await current.result.catch(()=>undefined))
  picture=0
 }
 function begin(source:EntryImages){
  const controller=new AbortController()
  let release!:()=>void
  const fullRate=new Promise<void>(resolve=>{release=resolve})
  const result=start({...source,fullRate},controller,images)
  // Report an early image failure only if this is still the right scene.
  void result.catch(()=>{})
  job={images:source,controller,result,release}
  return reset
 }
 try{
  const b=cached??await openScene(building,early?begin:undefined,archive,renderer)
  if(job&&!sameScene(job.images,b))await reset()
  verified?.(b)
  job?.release()
  building(.15,'Reading the floor plan')
  return [b,await (job?.result??start(b,new AbortController(),images))]
 }catch(error){
  await reset()
  throw error
 }
}
