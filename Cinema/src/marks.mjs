/** Review the actual 16-bit picture after composite and before video compression.
 * From Cinema, run "node src/marks.mjs" for available midpoints, or specify
 * cut names and optional one-based frame numbers, e.g. "withdraw:95 breaker:58".
 * Use SHEET=1 for a chronological index. Leave the original negatives alone. */
import {readFileSync,existsSync,statSync,mkdirSync,renameSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {strict as assert} from 'node:assert'
import sharp from 'sharp'

const {width,height,safe,shots,rate}=JSON.parse(readFileSync('edit.json','utf8'))
const root=process.env.NEGATIVES||'work/master',dest=process.env.MARKS||'work/marks'
const press=process.env.PRESS||'work/press',print='work/bin/print'
const names=process.argv.slice(2),pages=[]
assert(width===4096&&height===2160&&safe===1844&&rate===24)
mkdirSync(dest,{recursive:true})
sharp.concurrency(1)
sharp.cache(false)
function split(label){
 const [name,f,...rest]=label.split(':')
 const shot=shots.find(s=>s.name===name)
 assert(shot&&!rest.length,'Specify an existing shot and optional local frame')
 const n=shot.end-shot.start
 const frame=f===undefined?Math.ceil(n/2):Number(f)
 assert(Number.isInteger(frame)&&frame>0&&frame<=n,'Frame outside '+name)
 return {shot,n,frame}
}
for(const {shot:s,n,frame:f} of (names.length?names:shots.map(s=>s.name)).map(split).sort((a,b)=>a.shot.start+a.frame-b.shot.start-b.frame)){
 const src=root+'/'+(s.actor||s.name),skip=(s.in||1)-1
 const input=src+'/'+String(f+skip).padStart(4,'0')+'.png'
 if(!existsSync(input)&&!names.length)continue
 const stage=s.cue?'cue':s.stage||'room'
 const layers=[]
 if(s.cue)layers.push('wash-'+s.name)
 else if(stage==='title'||stage==='portrait')layers.push('stage')
 if(layers.length&&s.name!=='stay')layers.push('type-'+s.name,'detail-'+s.name)
 const date=Math.max(...[input,print,'edit.json',...layers.map(k=>press+'/'+k+'.png')].map(p=>statSync(p).mtimeMs))
 const file=dest+'/'+s.name+'-'+String(f).padStart(4,'0')+'.png'
 if(!existsSync(file)||statSync(file).mtimeMs<=date){
  const tmp=file+'.'+process.pid+'.png'
  const run=execFileSync(print,[s.name,stage,n,src,press,f,f,skip].map(String),{maxBuffer:width*height*6+8192})
  assert.equal(run.length,width*height*6)
  execFileSync('ffmpeg',['-nostdin','-v','error','-y','-threads','1','-filter_threads','1','-f','rawvideo','-s',width+'x'+height,'-pix_fmt','rgb48le','-i','pipe:0','-frames:v','1','-pix_fmt','rgb48be','-compression_level','2','-threads','1',tmp],{input:run})
  const meta=await sharp(tmp).metadata()
  assert(meta.width===width&&meta.height===height&&meta.depth==='ushort')
  renameSync(tmp,file)
 }
 const at=s.start+f-1
 const tc=[Math.floor(at/1440),Math.floor(at/rate)%60,at%rate].map(d=>String(d).padStart(2,'0')).join(':')
 console.log(tc,s.name,f,file)
 pages.push({file,tc,name:s.name,number:shots.indexOf(s)+1})
}
if(process.env.SHEET==='1'){
 assert(pages.length>0,'No completed midpoints')
 const cols=Math.min(3,pages.length),w=968,h=Math.round(w*safe/width),margin=18
 const tiles=[]
 for(const [i,p] of pages.entries()){
  const left=margin+i%cols*(w+margin),top=margin+Math.floor(i/cols)*(h+58)
  const row=String(p.number).padStart(2,'0')+'    '+p.name.toUpperCase()
  const label=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="38"><g font-size="19" font-family="Menlo"><text x="0" y="27" fill="#e1e7ee">'+row+'</text><text x="'+w+'" text-anchor="end" y="27" fill="#9ba9b5">'+p.tc+'</text></g></svg>')
  const image=await sharp(p.file).extract({left:0,top:(height-safe)/2,width,height:safe}).resize(w,h,{fit:'fill'}).png().toBuffer()
  tiles.push({left,top,input:image},{left,top:top+h,input:label})
 }
 const widthOut=margin+cols*(w+margin),heightOut=margin+Math.ceil(pages.length/cols)*(h+58)
 await sharp({create:{width:widthOut,height:heightOut,channels:3,background:'#0c0f14'}})
  .composite(tiles).jpeg({quality:96,chromaSubsampling:'4:4:4'}).toFile(dest+'/index.jpg')
}
