/** Replace just the job line in the three moving reveals.
 * From Cinema: node src/jobs.mjs [ada atlas eve]
 * Input frames are zero-based. Output numbering begins at one.
 */
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,readFileSync,renameSync} from 'node:fs'
import {GlobalFonts} from '@napi-rs/canvas'
import sharp from 'sharp'
import {format,newLayer,type,paper} from './marque.mjs'
import {agentTitle} from './lines.mjs'

const width=4096, height=1844, bytes=width*height*3
const jobs={
  ada:[504,70,'SEND HELP'],
  atlas:[768,61,'FIND THE FASTEST ROUTE'],
  eve:[1020,75,'REMEMBER EVERY CALL']
}
const face='chakra-petch'
if(!GlobalFonts.has(face))GlobalFonts.register(readFileSync('../node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff2'),face)
format(width,height)
const curve=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const x0=278,y0=1436,w=1010,h=96

function patchFor(name,line){
  const layer=newLayer()
  type(layer,line,178,854,line.length*25,30,paper,face,62)
  const ink=layer.getImageData(x0,y0,w,h).data
  const right=Math.ceil((178+agentTitle[name].goal.length*25)*width/2400)-x0+22
  let clean
  return (rgb,f)=>{
    // In print.cpp, frame six precedes the detail reveal. Its backing
    // negative is still clean and at 94% exposure. Reuse that narrow band
    // with the original exposure envelope and feather only its outer edge.
    if(f===6)clean=Buffer.from(rgb.subarray(y0*width*3,(y0+h)*width*3))
    if(f<=6)return
    const card=curve((f-6)/7)
    const gain=(.7+.3*curve((f-1)/7))/(.7+.3*curve(5/7))
    for(let y=0;y<h;y++){
      const edgeY=curve(Math.min(y,h-1-y)/14)
      for(let x=0;x<w;x++){
        const restore=edgeY*curve(Math.min(x,right-x)/14)
        const p=(y*w+x)*4, alpha=ink[p+3]/255*card
        const j=((y+y0)*width+x+x0)*3, src=(y*width+x+x0)*3
        for(let c=0;c<3;c++){
          const base=rgb[j+c]+(clean[src+c]*gain-rgb[j+c])*restore
          rgb[j+c]=Math.min(255,Math.round(base+(ink[p+c]-base)*alpha))
        }
      }
    }
  }
}
async function expose(name){
  const [start,count,line]=jobs[name]
  const reveal=patchFor(name,line)
  const folder='work/jobs/'+name
  mkdirSync(folder,{recursive:true})
  const ff=spawn('ffmpeg',['-nostdin','-v','error','-xerror','-ss',(start/24).toFixed(9),
    '-i','work/cut/source.mp4','-an','-frames:v',String(count),'-filter_threads','4',
    '-vf','crop=4096:1844:0:158,scale=in_color_matrix=bt709:in_range=limited:out_range=full,format=rgb24',
    '-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','inherit']})
  const exit=once(ff,'exit')
  let frame=Buffer.allocUnsafe(bytes),at=0,f=0
  const pending=[]
  try{
    for await(const chunk of ff.stdout){
      let i=0
      while(i<chunk.length){
        const n=Math.min(chunk.length-i,bytes-at)
        chunk.copy(frame,at,i,i+n)
        at+=n;i+=n
        if(at===bytes){
          reveal(frame,++f)
          const file=folder+'/'+String(f).padStart(4,'0')+'.png'
          pending.push(sharp(frame,{raw:{width,height,channels:3}}).png({compressionLevel:1,adaptiveFiltering:false})
            .toFile(file+'.part.png').then(()=>renameSync(file+'.part.png',file)))
          if(pending.length>=4)await pending.shift()
          at=0;frame=Buffer.allocUnsafe(bytes)
        }
      }
    }
    await Promise.all(pending)
    assert.equal((await exit)[0],0)
    assert.equal(at,0)
    assert.equal(f,count)
    console.log(name,count,line)
  }finally{
    if(ff.exitCode===null)ff.kill()
  }
}
for(const key of process.argv.length>2?process.argv.slice(2):Object.keys(jobs))await expose(key)
