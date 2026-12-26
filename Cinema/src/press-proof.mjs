/** Compare the protected action area with the Cycles keys or a scout's view. */
import sharp from 'sharp'
import {readFileSync,existsSync} from 'node:fs'
const folder=process.env.PRESS||'work/press',root=process.env.ROOT||'work/master'
const w=+process.env.W||1424,h=Math.round(w*1844/4096)
const plan=JSON.parse(readFileSync('edit.json'))
const target=process.argv.slice(2)
const mids={ada:66,atlas:70,eve:68,human:72}
const proof={carry:20,withdraw:23,breaker:26}
for(const s of plan.shots){
 const k=s.name
 if(!(proof[k]||mids[k])||target.length&&!target.includes(k))continue
 const file=root+'/'+k+'/'+String(mids[k]||Math.round((s.end-s.start)/2)).padStart(4,'0')+'.png'
 const image=existsSync(file)?file:proof[k]?'../.local/film/block2/custom'+proof[k]+'.png':null
 if(!image)continue
 const layers=proof[k]?[image,'wash-'+k,'type-'+k,'detail-'+k]:['stage','type-'+k,image,'detail-'+k]
 const inputs=[]
 for(const layer of layers){
  const input=await sharp(layer===image?layer:folder+'/'+layer+'.png').resize(w,h,{fit:'cover'}).png().toBuffer()
  inputs.push({input})
 }
 await sharp({create:{width:w,height:h,channels:3,background:'#090a0b'}}).composite(inputs).jpeg({quality:96}).toFile(folder+'/proof-'+k+'.jpg')
}
