/** Compare finished Blender exposures, preserving their straight alpha over grey. */
import sharp from 'sharp'
import {basename} from 'node:path'
const cols=+process.env.COLS||2,w=+process.env.OUTW||720,h=Math.round(w*9/20)
const targets=process.argv.slice(2)
const cuts=await Promise.all(targets.map(async(id,k)=>({left:(k%cols)*(w+3),top:Math.floor(k/cols)*(h+3),input:await sharp(id).resize(w,h).toBuffer()})))
await sharp({create:{width:(w+3)*cols-3,height:Math.ceil(targets.length/cols)*(h+3)-3,channels:3,background:process.env.BG||'#222732'}}).composite(cuts).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile('work/'+(process.env.SHEET||'proof')+'.jpg')
