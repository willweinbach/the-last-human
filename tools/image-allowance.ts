/** Local authoring cost control. The client never receives the budget or the key.
 * See https://developers.openai.com/api/docs/models/gpt-image-2.6-sunburst
 * Units are integer US cents except pricing, which uses microdollars/token.
 * A failed request, interruption or missing usage keeps its entire reservation.
 */
import {writeFileSync,readFileSync,renameSync,unlinkSync,existsSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
export const account='.local/production/image-cost.json'
const hardCap=20_000
const contingency=1_000
const hold=125
export type ImageUse={input_tokens?:number,output_tokens?:number,input_tokens_details?:{text_tokens?:number,image_tokens?:number}}
type RecordLine={name:string,id:string,at:string,cents:number,state:'reserved'|'counted'|'unknown',text?:number,image?:number,out?:number}
type Ledger={ceiling:number,opening:number,items:RecordLine[]}
const whole=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0

export function summary(doc:Ledger){
 if(!whole(doc.opening)||!whole(doc.ceiling)||!Array.isArray(doc.items)||doc.items.some(e=>!whole(e.cents)||!e.cents))throw Error('Verify local image receipts before generation.')
 const used=doc.items.reduce((s,e)=>s+e.cents,doc.opening)
 const limit=Math.min(hardCap,doc.ceiling)
 return {used,limit,available:Math.max(0,limit-used-contingency),outstanding:doc.items.filter(e=>e.state!=='counted').length}
}
export function estimate(usage:ImageUse|undefined){
 const out=usage?.output_tokens,all=usage?.input_tokens
 if(!whole(out)||out===0||!whole(all))return
 const text=usage?.input_tokens_details?.text_tokens
 const image=usage?.input_tokens_details?.image_tokens
 // When the breakdown isn't returned charge all input at the higher rate.
 const mixed=whole(text)&&whole(image)&&text+image===all
 const dollarsMicro=30*out+(mixed?5*text+8*image:8*all)
 // Round up per request, never rely on prompt caching or discounted pricing.
 return {cents:Math.ceil(dollarsMicro/10_000)+1,text:mixed?text:0,image:mixed?image:all,out}
}
async function modify<T>(path:string,cb:(book:Ledger)=>T){
 if(!existsSync(path))throw Error('An existing local image allowance and starting balance are required.')
 const lock=path+'.lock'
 let owns=false
 for(let i=0;i<100;i++){
  try{writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600});owns=true;break}
  catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e;await delay(25)}
 }
 if(!owns)throw Error('Image cost ledger in use. No new request was approved.')
 try{
  const book:Ledger=JSON.parse(readFileSync(path,'utf8'))
  summary(book)
  const value=cb(book)
  const tmp=path+'.'+process.pid+'.tmp'
  writeFileSync(tmp,JSON.stringify(book,null,2)+'\n',{mode:0o600,flush:true})
  renameSync(tmp,path)
  return value
 }finally{unlinkSync(lock)}
}
export async function reserveImage(name:string,params:{model:string;size:string;quality:string;prompt:string},path=account){
 if(params.model!=='gpt-image-2.6-sunburst'||params.quality!=='high'||!['3840x2160','2160x3840'].includes(params.size)||Buffer.byteLength(params.prompt)>8000)throw Error('Image request falls outside the priced format.')
 const id=randomUUID()
 await modify(path,book=>{
  if(summary(book).available<hold)throw Error('Image generation stopped at the local spending threshold.')
  book.items.push({name,id,at:new Date().toISOString(),cents:hold,state:'reserved'})
 })
 return async(usage?:ImageUse)=>modify(path,book=>{
  const item=book.items.find(e=>e.id===id)
  if(!item||item.state!=='reserved')throw Error('Missing or duplicate image settlement.')
  const receipt=estimate(usage)
  if(receipt)Object.assign(item,receipt,{state:'counted'})
  else item.state='unknown'
  if(item.cents>hold)book.ceiling=Math.min(book.ceiling,summary(book).used)
  return summary(book)
 })
}
