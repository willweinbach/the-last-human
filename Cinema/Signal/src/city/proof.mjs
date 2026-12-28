// Create cropped comparisons from matching proof or rendered PNGs.
import sharp from 'sharp'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
sharp.concurrency(1)
sharp.cache(false)
const work = fileURLToPath(new URL('../../../work/signal/', import.meta.url))
const source = process.argv[2] || 'masters'
const destination = join(work,'exterior-v2','plates',source)
const root = source==='masters'?work:join(work,'exterior-v2',source==='final'?'':source)
const images = process.argv.slice(3)
await mkdir(destination,{recursive:true})
for(const entry of images) {
 const [shot,number,x,y,w,h] = entry.split('-')
 const input = join(root,shot,number.padStart(4,'0')+'.png')
 const frame = sharp(input)
 const target = join(destination,entry+'.jpg')
 if (x) await frame.extract({left:+x,top:+y,width:+w,height:+h}).jpeg({quality:98,chromaSubsampling:'4:4:4'}).toFile(target)
 else {
   const {width,height} = await frame.metadata()
   const margin = Math.round(width*158/4096)
   await frame.extract({left:0,top:margin,width,height:height-margin*2}).resize({width:1728,withoutEnlargement:true}).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(target)
 }
}
