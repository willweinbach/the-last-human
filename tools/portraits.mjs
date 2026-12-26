/** Run from the game root after all DCI portraits have finished rendering.
 * node tools/portraits.mjs [master-root] [output-directory]
 * Requires ffmpeg with libx264. The two WebP sheets also work in older builds. */
import sharp from 'sharp'
import {existsSync} from 'node:fs'
import {mkdir,mkdtemp,rename,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {agents} from '../shared/site.ts'
import {takes} from './portraits/cut.ts'
import {black,pathFor,roll} from './portraits/encode.mjs'

const root=process.argv[2]??'Cinema/work/master'
const dest=process.argv[3]??'public/instruments'
const W=672,H=378
const make=(width,height)=>sharp({create:{width,height,channels:3,background:black}})
const panels=[],series=[]
for(const name of agents){
 const {first,last}=takes[name]
 for(let n=first;n<=last;n++){
  const src=pathFor(root,name,n)
  if(!existsSync(src))throw Error('Missing Cycles master '+src)
 }
}

sharp.concurrency(2)
await mkdir(dest,{recursive:true})
const scratch=await mkdtemp(join(dest,'.portraits-'))
try{
 for(const [i,name] of agents.entries()){
  const {first,last}=takes[name]
  await roll(root,scratch,name,first,last,async(plate,j,still)=>{
   const slot=i*16+j
   series.push({input:await plate.clone().resize(W,H).png().toBuffer(),left:slot%6*W,top:Math.floor(slot/6)*H})
   if(still)panels.push({input:await plate.clone().resize(1280,720).png().toBuffer(),left:0,top:i*720})
  })
  console.log(name+' · '+(last-first)*2+' frames at 24 fps')
 }
 await make(1280,2160).composite(panels).webp({quality:96,effort:3}).toFile(join(scratch,'studio.webp'))
 await make(W*6,H*8).composite(series).webp({quality:91,effort:3}).toFile(join(scratch,'relay.webp'))
 for(const name of [...agents.map(agent=>agent+'.mp4'),'studio.webp','relay.webp'])
  await rename(join(scratch,name),join(dest,name))
}finally{await rm(scratch,{recursive:true,force:true})}
