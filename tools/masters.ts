/** Inspect, certify or switch isolated negative(s) into the working material
 * collection. The low resolution plate stays available for alignment checks.
 * No resampling at the point of ingest. */
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync,renameSync,copyFileSync,constants} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
const hash=(s:string)=>createHash('sha256').update(readFileSync(s)).digest('hex')
const path='design/native/',root='output/imagegen/',stage='output/negative-4k/',old='.local/prototype/'
const books=(p:string)=>readdirSync(p).filter(f=>f.endsWith('.jsonl')).flatMap(f=>readFileSync(p+f,'utf8').trim().split('\n').filter(Boolean).map(raw=>{
 const j=JSON.parse(raw)
 return [j.out.slice(0,-4),{promptFile:p.slice('design/'.length)+f,...j}] as const
}))
const jobs=new Map(books(path)),initial=new Map(books('design/'))
const register=JSON.parse(readFileSync(path+'register.json','utf8'))
const retired=new Set<string>(register.retired)
const args=process.argv.slice(2)
const targets=args.flatMap(key=>key.startsWith('@')?[...jobs.keys()].filter(k=>jobs.get(k).promptFile==='native/'+key.slice(1)+'.jsonl'):[key])
const clone=(s:string,d:string)=>copyFileSync(s,d,constants.COPYFILE_FICLONE)
const is4K=({width:w,height:h}:{width:number,height:number})=>Math.max(w,h)===3840&&Math.min(w,h)===2160
const test=(file:string)=>sharp(file).metadata()
mkdirSync(old,{recursive:true})
const swapped=[]
for(const id of targets){
 if(!jobs.has(id)||retired.has(id))throw Error('Not a live replacement '+id)
 const key=id+'.png',src=stage+key,dest=root+key
 if(!existsSync(src)&&process.env.READY)continue
 const image=await test(src)
 if(!is4K(image)||image.format!=='png')throw Error('Not a native material '+key)
 if(!existsSync(old+key))clone(dest,old+key)
 const original=hash(old+key),current=hash(dest),updated=hash(src)
 if(current===updated)continue
 if(original!==current&&!process.env.REVISION)throw Error('Another approval intervened for '+id)
 const temp=dest+'.new';clone(src,temp);renameSync(temp,dest)
 swapped.push(id)
}
if(swapped.length)console.log('Published native master(s)',swapped.join(', '))
const queued=[],ready=[],certified=[],missing=[]
for(const [id,first] of initial){
 if(retired.has(id))continue
 const key=id+'.png',src=root+key
 if(!existsSync(src)){missing.push(id);continue}
 const data=await test(src)
 if(!is4K(data)){
  if(existsSync(stage+key))ready.push(id);else queued.push(id)
  continue
 }
 const book=jobs.get(id)??first
 if(!book||book.size!==data.width+'x'+data.height)throw Error('Negative differs from commissioned size '+id)
 const entry={id,sourceDigest:hash(src),promptFile:book.promptFile,width:data.width,height:data.height,sourceBytes:data.size,reference:!!book.reference}
 if(typeof book.reference==='string')Object.assign(entry,{referenceDigest:hash(root+book.reference),referenceName:book.reference})
 else if(book.reference&&existsSync(old+key))Object.assign(entry,{referenceDigest:hash(old+key)})
 certified.push(entry)
}
certified.sort((a,b)=>a.id.localeCompare(b.id))
const file=path+'verified.json'
const out={model:'gpt-image-2.6-sunburst',quality:'high',ingest:'unaltered PNG',certified}
writeFileSync(file+'.tmp',JSON.stringify(out,null,2)+'\n');renameSync(file+'.tmp',file)
console.log('Native',certified.length,'ready to register',ready.length,'in development',queued.length,'new',missing.length,'retired',retired.size)
if(process.env.REPORT)console.log({queued,ready,missing})
if(process.env.STRICT&&ready.length+queued.length+missing.length>0)throw Error('Unverified textures')
