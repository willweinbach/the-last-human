import {building,type Bundle,type Progress} from './assets.ts'

export type SceneMessage={bundle:Bundle}|{fraction:number}|{unsupported:true}|{error:string}

/** Keep the title, opening film, subtitles and skip controls responsive
 * while inflating and unpacking the original scene. One decoder owns the
 * buffers and transfers them to the game after all checks pass. */
export function openScene(on:Progress):Promise<Bundle>{
 let last=0
 function report(fraction:number){
  const tick=Math.floor(fraction*10)
  if(tick<=last||tick>10)return
  last=tick
  on((4+tick)/100,'Opening Kestrel')
 }
 const direct=()=>building(report)
 let worker:Worker
 try{
  worker=new Worker(new URL('./scene-worker.ts',import.meta.url),{type:'module',name:'Kestrel 07'})
 }catch{return direct()}
 return new Promise<Bundle>((resolve,reject)=>{
  function close(){
   worker.onmessage=worker.onerror=worker.onmessageerror=null
   worker.terminate()
  }
  // Older browsers or static hosts can lack module worker support.
  function fallback(){close();resolve(direct())}
  worker.onerror=event=>{event.preventDefault();fallback()}
  worker.onmessageerror=fallback
  worker.onmessage=({data}:MessageEvent<SceneMessage>)=>{
   if('fraction' in data){report(data.fraction);return}
   if('unsupported' in data){fallback();return}
   close()
   // A corrupt or missing facility is a real error. Do not issue the same
   // requests again on the main thread.
   if('error' in data)reject(new Error(data.error))
   else resolve(data.bundle)
  }
 })
}
