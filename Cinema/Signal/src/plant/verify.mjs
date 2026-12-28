// Decode every plate, check the delivery dimensions, and proof the editor's crop.
// Writes nothing except a contact print under the local cache.
import {readFile, readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import sharp from 'sharp'

sharp.concurrency(1)
sharp.cache(false)
const draft = process.argv.includes('--draft')
const root = fileURLToPath(new URL('.',import.meta.url))
const source = path.resolve(root,draft?'cache/draft':'../../../work/signal')
const w = Number(process.argv.find(s=>s.startsWith('--width='))?.slice(8) || (draft?640:4096))
const h = Math.round(w * 1080 / 2048)
const matte = Math.round(w * 922 / 2048)
const crop={left:0,top:Math.floor((h-matte)/2),width:w,height:matte}
const shots = [
  ['grid',72,[1,19,37,55,72]],
  ['code',80,[1,21,42,63,80]],
  ['switch',88,[1,28,43,58,88]]
]
const chosen = new Set(process.argv.filter(s=>shots.some(([name])=>name===s)))
const check = shots.filter(([name])=>!chosen.size || chosen.has(name))
const printWidth = 446
const printHeight = Math.round(printWidth*922/2048)
const frames = []
for(const [row,[shot,count,contact]] of check.entries()){
  const dir=path.join(source,shot)
  const files=(await readdir(dir)).filter(p=>p.endsWith('.png')).sort()
  if(files.length!==count) throw new Error(`${shot} has ${files.length} PNG files, expected ${count}`)
  let last = null
  const movement=[]
  const brightness=[]
  for(let i=0;i<count;i++){
    const frame=i+1
    const file=files[i]
    if(file!==String(frame).padStart(4,'0')+'.png') throw new Error(`${shot} bad sequence at ${file}`)
    const buffer = await readFile(path.join(dir,file))
    if(buffer.readUInt32BE(16)!==w || buffer.readUInt32BE(20)!==h || buffer[24]!==16 || buffer[25]!==2){
      throw new Error(`${shot}/${file} must be ${w} x ${h} RGB16 PNG`)
    }
    const img = sharp(buffer,{failOn:'warning'}).extract(crop)
    const raw = await img.clone().resize(160,72,{fit:'fill'}).greyscale().raw().toBuffer()
    let sum=0,delta=0
    for(let j=0;j<raw.length;j++){
      sum+=raw[j]
      if(last)delta+=Math.abs(raw[j]-last[j])
    }
    if(last && !delta)throw new Error(`Freeze at ${shot}/${file}`)
    if(last)movement.push(delta/raw.length)
    brightness.push(sum/raw.length)
    last=raw
    const col=contact.indexOf(frame)
    if(col>=0){
      const input = await img.resize(printWidth,printHeight,{fit:'fill'}).png().toBuffer()
      frames.push({input,left:col*(printWidth+3),top:row*(printHeight+3)})
    }
  }
  const fmt = n=>n.toFixed(2)
  const range = values=>[Math.min(...values),Math.max(...values)].map(fmt).join('–')
  const strongest = 2+movement.indexOf(Math.max(...movement))
  console.log(`${shot}: ${count} RGB16 frames, ${w}×${h}. Crop luma ${range(brightness)}, interframe MAD ${range(movement)}, peak frame ${strongest}.`)
}
const output=path.join(root,'cache',(draft?'draft':'final')+'-'+check.map(([s])=>s).join('-')+'.jpg')
await sharp({create:{width:5*(printWidth+3)-3,height:check.length*(printHeight+3)-3,channels:3,background:'#121216'}})
  .composite(frames).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(output)
console.log(output)
