import {decodePage,temporaryPageError} from './paging.ts'
import type {PageJob,PageResult} from './page-thread.ts'

type Send=(message:PageResult,transfer?:Transferable[])=>void

/** Keep both planes together. A browser without transferable bitmaps can
 * still hand back the same response body, with no additional request. */
export function pageReader(send:Send){
 let bitmaps=typeof createImageBitmap==='function'
 return async({id,url}:PageJob)=>{
  // A missing worker API should return all work to the main thread.
  if(typeof fetch!=='function')throw Error('Worker fetch unavailable')
  // An HTTP error is a property of this page. A rejected fetch can
  // instead mean that the worker cannot reach local assets. In that
  // case return all pending work to the main thread, once.
  const response=await fetch(url)
  if(!response.ok){
   send(temporaryPageError(response)?{id,unavailable:true,temporary:true}:{id,unavailable:true})
   return
  }
  const raw=await response.arrayBuffer()
  if(bitmaps){
   // Keep the original decode path available for unsupported worker codecs.
   const pair=await decodePage(raw).catch(()=>undefined)
   if(pair){
    const {color,finish}=pair
    try{
     send({id,bytes:raw.byteLength,color,finish},[color,finish])
     return
    }catch{
     color.close();finish.close()
     bitmaps=false
    }
   }
  }
  send({id,raw},[raw])
 }
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 const port=globalThis as unknown as {postMessage:(message:PageResult|{unsupported:true},transfer?:Transferable[])=>void;onmessage:(event:MessageEvent<PageJob>)=>void}
 const read=pageReader((message,transfer)=>port.postMessage(message,transfer??[]))
 port.onmessage=({data})=>{void read(data).catch(()=>port.postMessage({unsupported:true}))}
}
