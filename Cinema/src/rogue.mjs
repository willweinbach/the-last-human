// All three robots independently turn toward the person they now see as a threat.
import {mkdirSync} from 'node:fs'
import sharp from 'sharp'
const folder='work/rogue/faces'
mkdirSync(folder,{recursive:true})
for(let i=1;i<=48;i++){
  const name=String(i).padStart(4,'0')+'.png'
  const panels=await Promise.all(['eve','atlas','ada'].map(async (actor,j)=>{
    const center=[914,1024,1060][j]
    const input=await sharp('work/tracking/'+actor+'/'+name)
      .extract({top:79,left:center-340,width:680,height:922})
      .resize(1360,1844).toBuffer()
    return {input,top:0,left:1368*j}
  }))
  await sharp({create:{width:4096,height:1844,channels:3,background:'#020206'}})
    .composite(panels).png({compressionLevel:1}).toFile(folder+'/'+name)
}
