/** Inspect every source file at a consistent scale. No source is changed. */
import {GlobalFonts,createCanvas,loadImage} from '@napi-rs/canvas'
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {plates} from '../shared/plates.ts'
import {sheets} from '../shared/library.ts'
const batches=process.argv.slice(2)
const native=!!process.env.NATIVE
const folder=native?'design/native/':'design/'
const keys:string[]=process.env.KEYS?.split(' ')??(batches.length?batches.flatMap(v=>readFileSync(folder+v+'.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l).out.slice(0,-4))):[...sheets,...plates,'forest','horizon','clouds'])
const cols=keys.length>26?6:4,w=334,h=309,rows=Math.ceil(keys.length/cols)
const canvas=createCanvas(cols*w,rows*h),c=canvas.getContext('2d')
c.fillStyle='#070810';c.fillRect(0,0,canvas.width,canvas.height)
GlobalFonts.registerFromPath('Cinema/work/ibm-plex-mono.ttf','Mono')
c.font='15px Mono'
for(const [i,k] of keys.entries()){
 const x=i%cols*w,y=Math.floor(i/cols)*h
 const path=(native?'output/negative-4k/':'output/imagegen/')+k+'.png'
 if(existsSync(path)){
  const m=await loadImage(path)
  const f=Math.min((w-8)/m.width,(h-35)/m.height)
  c.drawImage(m,x+(w-m.width*f)*.5,y+3+(h-35-m.height*f)*.5,m.width*f,m.height*f)
  c.fillStyle='#eeeef3'
 } else c.fillStyle='#ff123b'
 c.fillText(String(i+1).padStart(2,'0')+'   '+k,x+7,y+h-10)
}
mkdirSync('design/proofs',{recursive:true})
writeFileSync('design/proofs/'+(native?'4k-':'')+(batches.join('-')||'all')+'.jpg',canvas.toBuffer('image/jpeg',92))
