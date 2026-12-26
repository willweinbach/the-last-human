/** Send the native 16:9 portrait cut to the Blender display. This is a real
 * electronic screen in the room, so highlights, glass and reflections sit
 * over the moving image. Only the monitor draws this asset. */
import {shot,pathFor} from './portraits/encode.mjs'
import {readFileSync,mkdirSync,writeFileSync,renameSync,existsSync,linkSync} from 'node:fs'
import sharp from 'sharp'
sharp.concurrency(2)
sharp.cache(false)
const master=JSON.parse(readFileSync('Cinema/edit.json','utf8')),root='Cinema/work/master'
const negative=new Map()
for(const s of master.shots){
 if(!s.live)continue
 const previous=master.shots.find(x=>x.name===s.live)
 const dir='Cinema/work/live/'+s.name
 mkdirSync(dir,{recursive:true})
 const frames=s.end-s.start
 for(let j=0;j<frames;j++){
  // Continue the pose from the last full-screen frame. The monitor is
  // already active before this cut and the same poses run across both angles.
  const n=24+Math.abs(previous.end-previous.start-24-(s.start-previous.end+j))
  const input=pathFor(root,s.live,n)
  const dst=dir+'/'+String(j+1).padStart(4,'0')+'.png'
  if(!existsSync(input))throw Error('Missing portrait frame '+input)
  if(negative.has(input)){
   linkSync(negative.get(input),dst+'.tmp')
  }else{
   await (await shot(root,s.live,n)).png({compressionLevel:2}).toFile(dst+'.tmp')
   negative.set(input,dst)
  }
  renameSync(dst+'.tmp',dst)
 }
 writeFileSync(dir+'/take.json',JSON.stringify({row:['ada','atlas','eve'].indexOf(s.live),agent:s.live,frames})+'\n')
 console.log('Monitor',s.name,frames,'frames')
}
