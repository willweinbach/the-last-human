// Picture and dialogue are kept on the same 24 fps timeline. Both output
// encodes use the single restored Dispatch HD print. Never overwrite it.
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

export const ranges=[[0,78],[351,487],[656,799],[849,897],[955,1299],[1393,1615]]
export const speed=1.14
export const duration=ranges.reduce((n,[a,b])=>n+b-a,0)/24/speed
const files=['first-call.mp4','first-call-hd.mp4','first-call.vtt']
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const clock=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23)
const seconds=value=>value.split(':').reduce((a,b)=>a*60+Number(b),0)
export function captions(source){
 const out=['WEBVTT']
 let offset=0
 for(const [a,b] of ranges){
  for(const cue of source.trim().split(/\r?\n\r?\n/).slice(1)){
   const [times,...lines]=cue.split(/\r?\n/)
   const [start,end]=times.split(' --> ').map(seconds)
   if(start<a/24||end>b/24)continue
   if(lines[0].startsWith('A little girl')){
    // This cut removes the speaker's previous cue. Restore the label
    // and balance the two lines without changing the spoken words.
    const spoken=lines.join(' ').replace('June got hurt.','June\ngot hurt.')
    lines.splice(0,lines.length,...('[Engineer] '+spoken).split('\n'))
   }
   const time=t=>clock((offset+t-a/24)/speed)
   out.push([time(start)+' --> '+time(end),...lines].join('\n'))
  }
  offset+=(b-a)/24
 }
 return out.join('\n\n')+'\n'
}
function recipe(dir){
 return {source:digest(join(dir,'dispatch-hd.mp4')),track:digest(join(dir,'dispatch.vtt')),edit:digest(fileURLToPath(import.meta.url))}
}
export function verifyCut(folder,base='.'){
 const dir=join(base,'public/film')
 const proof=JSON.parse(readFileSync(join(base,'.local/first-call.json'),'utf8'))
 assert.deepEqual(proof.recipe,recipe(dir),'Stale edit')
 for(const key of files)for(const root of [dir,join(folder,'film')])
  assert.equal(digest(join(root,key)),proof.hashes[key],'Stale opening '+key)
}
if(import.meta.main){
 const dir='public/film',source=join(dir,'dispatch-hd.mp4')
 if(!existsSync(source))throw Error('Restore game media before cutting the film')
 mkdirSync('.local',{recursive:true})
 try{verifyCut('public');process.exit(0)}catch{/* changed cut or fresh checkout */}
 const temp=mkdtempSync('.local/cut-')
 try{
  const selectors=ranges.map(([a,b])=>'between(n,'+a+','+(b-1)+')').join('+')
  const audio=ranges.map(([a,b],i)=>
   '[0:a]atrim=start='+a/24+':end='+b/24+',asetpts=PTS-STARTPTS,afade=t=in:d=0.025,afade=t=out:st='+((b-a)/24-.025)+':d=0.025[a'+i+']')
  audio.push(ranges.map((_,i)=>'[a'+i+']').join('')+'concat=n='+ranges.length+':v=0:a=1,atempo='+speed+'[sound]')
  const picture="[0:v]select='"+selectors+"',setpts=N/(24*"+speed+"*TB),fps=24"
  const run=args=>execFileSync('ffmpeg',['-nostdin','-loglevel','error','-i',source,...args],{stdio:'inherit'})
  for(const [name,width,height,crf] of [[files[0],1920,1012,19],[files[1],1280,676,21]]){
   run(['-filter_complex',[...audio,picture+',scale='+width+':'+height+':flags=lanczos,setsar=1[image]'].join(';'),
    '-map','[image]','-map','[sound]','-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-crf',String(crf),
    '-maxrate',width===1920?'6200k':'2800k','-bufsize',width===1920?'9300k':'4200k','-g','36',
    '-c:a','aac','-b:a','160k','-movflags','+faststart',join(temp,name)])
  }
  writeFileSync(join(temp,files[2]),captions(readFileSync(join(dir,'dispatch.vtt'),'utf8')))
  const hashes=Object.fromEntries(files.map(name=>[name,digest(join(temp,name))]))
  for(const name of files)renameSync(join(temp,name),join(dir,name))
  writeFileSync('.local/first-call.json',JSON.stringify({recipe:recipe(dir),hashes}))
  console.log('First Call',duration.toFixed(2)+'s')
 }finally{rmSync(temp,{recursive:true,force:true})}
}
