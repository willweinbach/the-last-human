/**
 * Bake browser virtual texture pages from the certified, native 4K originals.
 *
 *   nice -n 15 node tools/surfaces.ts groundSlate tapeSpines
 *   nice -n 15 node tools/surfaces.ts
 *   nice -n 15 node tools/surfaces/audit.ts
 *   nice -n 15 node --test --test-concurrency=1 tools/surfaces/*.test.ts
 *
 * Each material is independently resumable. The index only advertises a
 * finished set after every packed page and any proxy has been published.
 */
import {mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import sharp from 'sharp'
import type {Name} from './surfaces/maps.ts'
import {mapsFromSource} from './surfaces/relief.ts'
import {codec,count,encode,extract,layout,pack,sheetCodec} from './surfaces/tiles.ts'
import {dir,index,names,recipe,records,matches,original,selection} from './surfaces/registry.ts'
import {acquire,atomic} from './surfaces/publication.ts'

const selected=selection(process.argv.slice(2))
const release=acquire()
let entries:ReturnType<typeof records>
const publish=()=>atomic(index,JSON.stringify({...layout,entries})+'\n')
async function bake(name:Name){
 const start=performance.now()
 const {source,sourceDigest,width,height,portrait,t,hash}=await original(name)
 const folder=join(dir,name)
 if(matches(folder,entries[name],{hash,sourceDigest,portrait},!t.sheet))return false
 // A failed cache check can mean a truncated page with an otherwise valid
 // manifest. Fallback to the resident image during repair or after a crash.
 if(entries[name]?.hash===hash){delete entries[name];publish()}
 mkdirSync(folder,{recursive:true})
 const {rgb,detail}=await mapsFromSource(source,width,height,t)
 const digest=createHash('sha256')
 const pending:[string,Buffer][]=[]
 let bytes=0
 function save(file:string,data:Buffer){
  digest.update(data);bytes+=data.length
  pending.push([file,data])
 }
 for(let i=0;i<count;i++){
  const color=await encode(extract(rgb,i,portrait,t.sheet))
  const fields=await encode(extract(detail,i,portrait,t.sheet),t.sheet?sheetCodec:codec)
  save(i+'.bin',pack(color,fields))
 }
 if(!t.sheet){
  const base=await sharp(rgb,{raw:{width,height,channels:3}})
   .resize(recipe.proxy,recipe.proxy,{fit:'fill',kernel:sharp.kernel.lanczos3})
   .webp(codec).toBuffer()
  save('base.webp',base)
 }
 // Keep a complete previous recipe available while encoding its replacement.
 // The small commit window contains no asynchronous work. An interruption
 // here leaves no catalog entry pointing at an incomplete material.
 if(entries[name]){delete entries[name];publish()}
 for(const [file,data] of pending)atomic(join(folder,file),data)
 entries[name]={portrait,hash,sourceDigest,outputDigest:digest.digest('hex'),bytes}
 publish()
 console.log(name,portrait?'portrait':'landscape',Math.round(bytes/1e3)+' kB',((performance.now()-start)/1e3).toFixed(2)+'s',Object.keys(entries).length+'/'+names.length)
 return true
}
sharp.cache(false);sharp.concurrency(1)
try{
 entries=records()
 let done=0
 for(const name of selected)if(await bake(name))done++
 console.log('Baked',done,'verified cached',selected.length-done,'published',Object.keys(entries).length)
}finally{release()}
