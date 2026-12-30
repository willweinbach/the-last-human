// First Call is the in-game opening. Dispatch supplies complete frames.
// The sound edit uses the original production stems in Cinema/Signal.
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {captions,frames,inputs,mix} from './first-call-audio.mjs'

// Dispatch source ranges, out exclusive. Let the sound carry across cuts.
// Ambulance -> Ada -> Atlas -> dead tower -> June -> call -> intercept.
// The dark room holds through "June died." Then the lights on the grid
// lead us into Operations. Return to the same console on "Get on the radio."
export const ranges=[
 [0,71],[351,423],[423,458],[578,628],
 [707,769],[771,813],[831,874],[969,1019],[1019,1026],
 [1039,1101],[1117,1160],[1184,1227],[1240,1285],
 [1373,1410],[1446,1520],[1520,1572],[1578,1608],[1412,1446]
]
assert.equal(ranges.reduce((sum,[a,b])=>sum+b-a,0),frames)
export const duration=frames/24
const files=['first-call.mp4','first-call-hd.mp4','first-call.vtt']
const digest=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
function recipe(base){
 return {
  source:digest(join(base,'public/film/dispatch-hd.mp4')),
  sound:inputs.map(name=>digest(join(base,'Cinema/Signal',name))),
  edit:[import.meta.url,new URL('./first-call-audio.mjs',import.meta.url)].map(file=>fileURLToPath(file)).map(digest)
 }
}
export function verifyCut(folder,base='.'){
 const proof=JSON.parse(readFileSync(join(base,'.local/first-call.json'),'utf8'))
 assert.deepEqual(proof.recipe,recipe(base),'Stale edit')
 for(const key of files)for(const root of [join(base,'public/film'),join(folder,'film')])
  assert.equal(digest(join(root,key)),proof.hashes[key],'Stale opening '+key)
}

function print(temp,source){
 const selectors=ranges.slice(0,-1).map(([a,b])=>'between(n,'+a+','+(b-1)+')').join('+')
 // Seek an independent decode to the radio pickup. No speed change, frame
 // blending, duplicate frames or full-reel buffer for the final insert.
 const [a,b]=ranges.at(-1),seek=Math.floor(a/24)
 const graph=[
  "[0:v]select='"+selectors+"',setpts=N/(24*TB)[story]",
  '[1:v]trim=start_frame='+(a-24*seek)+':end_frame='+(b-24*seek)+',setpts=PTS-STARTPTS[desk]',
  '[story][desk]concat=n=2:v=1:a=0,settb=1/24,setpts=N,setsar=1,fade=out:s='+(frames-8)+':n=7,split[large][small]',
  '[small]scale=1280:676:flags=lanczos,setsar=1[hd]',
  '[2:a]volume=-0.6dB,asplit[main][compact]'
 ]
 const encode=(video,audio,name,crf,rate)=>[
  '-map',video,'-map',audio,'-c:v','libx264','-pix_fmt','yuv420p','-preset','fast',
  '-crf',String(crf),'-maxrate',rate+'k','-bufsize',rate*1.5+'k','-g','36','-r','24',
  '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
  '-c:a','aac','-b:a','192k','-movflags','+faststart',join(temp,name)
 ]
 const signal='Cinema/Signal'
 const track=join(temp,'mix.f32')
 writeFileSync(track,mix(signal))
 execFileSync('ffmpeg',['-nostdin','-v','error','-i',source,'-ss',String(seek),'-i',source,
  '-f','f32le','-ar','48000','-ac','2','-i',track,'-filter_complex',graph.join(';'),
  ...encode('[large]','[main]',files[0],18,6200),...encode('[hd]','[compact]',files[1],20,2800)
 ],{stdio:'inherit'})
 const script=JSON.parse(readFileSync(join(signal,'dialogue.json'),'utf8'))
 writeFileSync(join(temp,files[2]),captions(script))
}

if(import.meta.main){
 const dir='public/film',source=join(dir,'dispatch-hd.mp4')
 if(!existsSync(source))throw Error('Restore game media before cutting the film')
 mkdirSync('.local',{recursive:true})
 try{verifyCut('public');process.exit(0)}catch{/* changed cut or fresh checkout */}
 const temp=mkdtempSync('.local/cut-')
 try{
  print(temp,source)
  const hashes=Object.fromEntries(files.map(name=>[name,digest(join(temp,name))]))
  for(const name of files)renameSync(join(temp,name),join(dir,name))
  writeFileSync('.local/first-call.json',JSON.stringify({recipe:recipe('.'),hashes}))
  console.log('First Call',duration.toFixed(2)+'s')
 }finally{rmSync(temp,{recursive:true,force:true})}
}
