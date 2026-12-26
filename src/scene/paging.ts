/** The renderer always has a complete, mipmapped image for every surface.
 * A second cache holds the native samples whose projected texels are large
 * enough to see. Neither its size nor its availability changes the mesh. */
import {sheetID,SURFACE_CAPACITY} from '../../shared/surface-id.ts'
import {sheets} from '../../shared/library.ts'
import {WINDOW} from '../../shared/level.ts'
import {PRINT,plates} from '../../shared/plates.ts'

export const across=6,down=4,area=across*down
export const width=640,height=540,gutter=16
export const pageW=width+gutter*2,pageH=height+gutter*2
export type PageSource={name:string;portrait:boolean;revision:string}
export type Catalog=(PageSource|undefined)[]
/** Respect explicit server backoff and never re-request missing files. */
export function temporaryPageError(r:Response){
 return [408,500,502,503,504].includes(r.status)&&!r.headers?.has('Retry-After')
}
export function registry(data:any,used:Set<number>):Catalog{
 if(data?.version!==1||data?.columns!==across||data?.rows!==down||
    data.width!==width||data.height!==height||data.gutter!==gutter)throw Error('Incompatible master image index')
 const table:Catalog=[]
 const register=(name:string,index:number)=>{
  if(!used.has(index))return
  const entry=data.entries[name]
  if(entry&&typeof entry.portrait==='boolean'&&/^[a-f0-9]{64}$/.test(entry.hash)){
   table[index]={name,portrait:entry.portrait,revision:entry.hash.slice(0,15)}
  }
 }
 sheets.forEach((name,k)=>register(name,sheetID(k)))
 plates.forEach((name,k)=>register(name,k+PRINT))
 // The same scan supplies the wet face in its dedicated glass pass.
 // That layer uses the glazing UVs and must keep the dry pane independent.
 if(data.entries.rain?.portrait===false)register('rain',WINDOW)
 return table
}
export function splitPage(buffer:ArrayBuffer):[Blob,Blob]{
 if(buffer.byteLength<36)throw Error('Master image page header missing')
 const n=new DataView(buffer).getUint32(0,true)
 if(n<12||n+16>buffer.byteLength)throw Error('Invalid master image page')
 const body=new Blob([buffer])
 return [body.slice(4,n+4,'image/webp'),body.slice(n+4,buffer.byteLength,'image/webp')]
}
const media:ImageBitmapOptions={premultiplyAlpha:'none',imageOrientation:'none',colorSpaceConversion:'none'}
// Color and relief have no decode dependency. Begin both in this turn so
// a fast-moving view doesn't wait for a second image dispatch. A single
// failed plane must still release its sibling before the request retires.
export type DecodeGate=(job:()=>Promise<ImageBitmap>)=>Promise<ImageBitmap>
export async function decodePage(buffer:ArrayBuffer,admit?:DecodeGate){
 const [a,b]=await Promise.allSettled(splitPage(buffer).map(async data=>{
  const run=()=>createImageBitmap(data,media)
  return admit?admit(run):run()
 }))
 const color=a.status==='fulfilled'?a.value:undefined
 const finish=b.status==='fulfilled'?b.value:undefined
 if(color&&finish&&color.width===pageW&&color.height===pageH&&finish.width===pageW&&finish.height===pageH)
  return {color,finish}
 color?.close();finish?.close()
 if(a.status==='rejected')throw a.reason
 if(b.status==='rejected')throw b.reason
 throw Error('Wrong page size')
}
export function urlFor(catalog:Catalog,id:number){
 const entry=catalog[Math.floor(id/area)]
 if(!entry)throw Error('Unknown printed surface '+id)
 return '/surfaces/'+entry.name+'/'+id%area+'.bin?v='+entry.revision
}
// The first walk passes repeated door leaves and the enamel interlock.
// These two portrait banks cost 3.14 MB together. Prefer center tiles
// first, independent of which portal the player approaches.
export function firstWalk(catalog:Catalog){
 const faces=['steelDoor','hubEnamel'].map(name=>catalog.findIndex(entry=>entry?.name===name))
 if(faces.some(id=>id<0))return []
 const d=(i:number)=>Math.hypot((i%across+.5)/across-.5,(Math.floor(i/across)+.5)/down-.5)
 const tiles=Array.from({length:area},(_,i)=>i).sort((a,b)=>d(a)-d(b))
 return tiles.flatMap(i=>faces.map(id=>id*area+i))
}
// The center of the print covers the door latches. The control
// housing wraps its visible corners around the left of a portrait scan.
// The row-major 6 × 4 cells cover latches and corners before the frame and tile
// centers. Slot allocation and the material shader remain unchanged.
export function entryPages(catalog:Catalog,extended:boolean){
 const hints=firstWalk(catalog)
 if(!hints.length)return []
 const doors=hints.filter((_,i)=>i%2===0)
 const enamel=Math.floor(hints[1]/area)*area
 const pages=doors.slice(0,12)
 const add=(bank:number,ids:number[])=>{for(const id of ids)pages.push(bank+id)}
 add(enamel,[0,18,1,19,2,6,12,20])
 pages.push(...doors.slice(12))
 add(enamel,[3,7,13,21])
 const aux=(name:string,ids:number[])=>{
  const k=catalog.findIndex(item=>item?.name===name)
  if(k>=0)add(k*area,ids)
 }
 for(const name of ['wallService','serviceWing'])aux(name,[5,11,17,23])
 if(extended){
  aux('hubRails',[6,7,8,0,1,2])
  aux('groundSlate',[20,21,2,3,14,15])
 }
 return pages
}
export function emptyAddress(){return new Uint8Array(SURFACE_CAPACITY*area*2)}
type Slot={id:number;load:number;seen:number;dye:number}
export class PagePlan{
 capacity:number;catalog:Catalog
 slots:Slot[]=[]
 current=new Map<number,number>()
 score=new Float32Array(area*SURFACE_CAPACITY)
 order:number[]=[]
 wanted=new Set<number>()
 probing=0
 retainTurns=false
 table=emptyAddress()
 modified=false
 constructor(capacity:number,catalog:Catalog){
  if(capacity<=0||capacity>254)throw Error('Unsupported sampler depth')
  this.capacity=capacity;this.catalog=catalog
 }
 /** RG stores the key plus one. B weights texel magnification. One
  * observation per covered pixel means grazing slivers have little sway. */
 observe(pixels:Uint8Array){
  const keys:number[]=[],rain:number[]=[]
  const wet=this.catalog[WINDOW]?.name==='rain'
  this.probing++
  this.score.fill(0)
  for(let p=0;p<pixels.length;p+=4){
   // The transparent layer owns only A. Codes 1..240 contain one of 24
   // cells at ten magnifications. 0 (clear) and 255 (opaque) carry none.
   const code=pixels[p+3]-1
   if(wet&&code>=0&&code<10*area){
    const id=WINDOW*area+code%area
    if(!this.score[id])rain.push(id)
    this.score[id]+=(1+Math.floor(code/area))*.012
   }
   const key=(pixels[p]|pixels[p+1]<<8)-1
   if(key<0||!pixels[p+2])continue
   if(!this.score[key]){
    if(!this.catalog[Math.floor(key/area)])continue
    keys.push(key)
   }
   this.score[key]+=pixels[p+2]/255
  }
  for(const key of keys)if(this.current.has(key))this.score[key]*=1.18
  keys.sort((a,b)=>this.score[b]-this.score[a]||a-b)
  // Avoid bandwidth churn on subpixel bits of wiring between two frames.
  this.order=keys.filter(key=>this.score[key]>1.6).slice(0,this.capacity)
  // Preserve the full underlying opaque working set, including what is
  // visible through the pane. Rain can only use the remaining capacity.
  if(rain.length&&this.order.length<this.capacity){
   for(const key of rain)if(this.current.has(key))this.score[key]*=1.18
   rain.sort((a,b)=>this.score[b]-this.score[a]||a-b)
   for(const key of rain){
    if(this.order.length===this.capacity||this.score[key]<=1.6)break
    this.order.push(key)
   }
  }
  this.wanted=new Set(this.order)
  for(const s of this.slots)if(this.wanted.has(s.id))s.seen=this.stamp(s.id)
 }
 // During rapid worker turnover, give recently prominent faces up to
 // 24 observations of preference over slivers. This only ranks pages
 // outside the current view. Visible pages always win.
 private stamp(id:number){
  const weight=Math.log2(1+this.score[id])
  return this.probing+(this.retainTurns?Math.min(24,3*weight):Math.min(6,weight))
 }
 /** Never evict a tile which is still visible in the active working set.
  * Leaving the previous view resident makes repeated head turns cheap. */
 slotFor(id:number,now:number,spare=false){
  // A speculative page may only occupy an unused slot. Give it the
  // oldest age until the camera really sees it.
  const visible=this.wanted.has(id)
  if(this.current.has(id)||(!visible&&(!spare||this.slots.length>=this.capacity)))return -1
  let at=this.slots.length
  if(at===this.capacity){
   let oldest=Infinity
   at=-1
   for(const [k,s] of this.slots.entries()){
    if(this.wanted.has(s.id))continue
    if(s.seen<oldest){oldest=s.seen;at=k}
   }
   if(at<0)return -1
   const old=this.slots[at].id
   this.current.delete(old)
   this.table[old*2]=this.table[old*2+1]=0
  }
  this.slots[at]={id,load:now,seen:visible?this.stamp(id):-1-at,dye:0}
  this.current.set(id,at)
  this.table[id*2]=at+1
  this.table[id*2+1]=0
  this.modified=true
  return at
 }
 advance(now:number){
  let pending=false
  for(const s of this.slots){
   if(s.dye===255)continue
   const value=Math.round(255*Math.max(0,Math.min(1,(now-s.load)/163)))
   if(s.dye!==value){
    this.modified=true
    this.table[s.id*2+1]=s.dye=value
   }
   if(value!==255)pending=true
  }
  return pending
 }
}
