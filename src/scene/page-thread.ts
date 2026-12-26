export type PageJob={id:number;url:string}
export type PageResult=
 | {id:number;bytes:number;color:ImageBitmap;finish:ImageBitmap}
 | {id:number;raw:ArrayBuffer}
 | {id:number;unavailable:true;temporary?:true}
type Complete=(reply:PageResult|undefined)=>void

/** One dedicated page decoder. The owning pool enforces the request limit,
 * handles visibility changes and retains sole ownership of all GPU state. */
export class PageThread{
 private worker?:Worker
 private jobs=new Map<number,Complete>()
 decoded=0
 buffers=0
 get streaming(){return !!this.worker&&this.decoded>0}
 constructor(){
  try{
   const w=this.worker=new Worker(new URL('./page-worker.ts',import.meta.url),{type:'module',name:'Kestrel surfaces'})
   w.onerror=e=>{e.preventDefault();this.dispose()}
   w.onmessageerror=()=>this.dispose()
   w.onmessage=({data}:MessageEvent<PageResult|{unsupported:true}>)=>{
    if('unsupported' in data){this.dispose();return}
    const accept=this.jobs.get(data.id)
    if(!accept){
     if('color' in data){data.color.close();data.finish.close()}
     return
    }
    this.jobs.delete(data.id)
    if('color' in data)this.decoded++
    else if('raw' in data)this.buffers++
    accept(data)
   }
  }catch{this.dispose()}
 }
 read(id:number,url:string){
  const worker=this.worker
  if(!worker)return
  return new Promise<PageResult|undefined>(resolve=>{
   // A silent module, transfer or decoder can otherwise own the only
   // small-page slot through every camera turn. Use the existing fallback.
   const deadline=setTimeout(()=>this.dispose(),10_000)
   this.jobs.set(id,answer=>{clearTimeout(deadline);resolve(answer)})
   try{worker.postMessage({id,url} satisfies PageJob)}
   catch{this.dispose()}
  })
 }
 dispose(){
  const w=this.worker
  if(w){
   w.onmessage=w.onmessageerror=w.onerror=null
   w.terminate()
   this.worker=undefined
  }
  // A blocked module or failed transfer returns pending work to the
  // original path. On disposal the pool has already aborted that path.
  for(const resolve of this.jobs.values())resolve(undefined)
  this.jobs.clear()
 }
}
