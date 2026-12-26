/**
 * Conform the 24 fps negative to the release cut. Run from Cinema/.
 *   node src/conform.mjs ready       # cache finished cuts
 *   node src/conform.mjs rush ada   # review with the corresponding audio
 *   node src/conform.mjs sequence rewind june  # contiguous scene review
 *   node src/conform.mjs leader      # verify splice timing on a test signal
 *   node src/conform.mjs finish      # verify and join the full feature
 *   node src/conform.mjs publish     # also replace the game copy, atomically
 *
 * Frames are one-based within their scene. Editorial in/out points are integer
 * ticks with an exclusive out. Each encoded cut is a closed GOP. Join the
 * bitstreams once and add the entire soundtrack from sample zero, so neither
 * dialog nor the score acquires AAC priming at the edits.
 */
import {spawn,execFileSync} from 'node:child_process'
import {pipeline} from 'node:stream/promises'
import {once} from 'node:events'
import {existsSync,readFileSync,mkdirSync,renameSync,statSync,writeFileSync,copyFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const [command,...selection]=process.argv.slice(2)
const {width,height,rate,shots}=JSON.parse(readFileSync('edit.json'))
const env=process.env
const source=env.NEGATIVES||'work/master'
const press=env.PRESS||'work/press'
const dest=command==='leader'?'work/check/leader':env.CONFORM||'work/conform'
const releaseMix='sound/print.flac'
const mix=env.MIX||releaseMix
const profile=env.FORMAT||'h264'
const web=profile==='h264'
const ext=web?'mp4':'mov', spool=dest+'/'+profile, temp=process.pid
const threads=Math.max(1,Math.min(12,Number(env.ENCODE_THREADS||3)))
const count=s=>s.end-s.start
const kind=s=>s.cue?'cue':s.stage||'room'
const frame=(s,f)=>source+'/'+(s.actor||s.name)+'/'+String((s.in||1)+f-1).padStart(4,'0')+'.png'
const seconds=n=>(n/rate).toFixed(9)
const file=s=>spool+'/'+s.name+'.'+ext
const sha=contents=>createHash('sha256').update(contents).digest('hex')
const probe=(f,extra=[])=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...extra,f],{maxBuffer:8*1024*1024}))
const print='work/bin/print'
const tools=['src/conform.mjs','src/post/print.cpp','src/post/plate.hpp', print]
const log=['-nostdin','-y','-v','error','-xerror']
const enc=web?[
 '-c:v','libx264','-crf',env.CRF||'17','-profile:v','high','-level:v','5.1',
 '-preset',env.PRESET||'fast','-tune','film','-pix_fmt','yuv420p','-g','24',
 '-maxrate','36M','-bufsize','60M','-x264-params','open-gop=0:ref=3'
]:['-c:v','prores_ks','-profile:v','4','-pix_fmt','yuv444p10le','-vendor','apl0','-quant_mat','hq']
const col=['-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv']
// Keep the RGB-to-YUV conversion unchanged. Tag its output explicitly.
// FFmpeg 9 can ignore encoder-only primaries and transfer flags on raw RGB.
const tags='setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709'
const scale='scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format='+(web?'yuv420p':'yuv444p10le')+','+tags
function checkEdit(){
 assert.equal(width,4096);assert.equal(height,2160);assert.equal(rate,24)
 assert(['h264','prores'].includes(profile))
 let pos=0
 const names=new Set()
 for(const s of shots){
  assert(!names.has(s.name)&&/^[a-z]+$/.test(s.name))
  assert.equal(s.start,pos);assert(Number.isInteger(s.end)&&count(s)>0)
  pos=s.end;names.add(s.name)
 }
 assert.equal(pos,2160)
 for(const label of selection)assert(names.has(label),'Unknown cut '+label)
 assert(['cut','ready','rush','sequence','finish','publish','verify','leader'].includes(command),'Specify cut, ready, rush, sequence, finish, publish, verify or leader')
 if(command==='leader')assert(web&&!selection.length,'Test all web splices')
 if(command==='sequence'){
  assert(selection.length>0,'Specify each consecutive shot')
  const start=shots.findIndex(s=>s.name===selection[0])
  assert.deepEqual(selection,shots.slice(start,start+selection.length).map(s=>s.name))
 }
 if(['publish','finish','verify'].includes(command))assert(!selection.length,'No partial publications')
 if(command==='publish')assert(web&&source==='work/master'&&press==='work/press'&&mix===releaseMix,'Publish only the game master')
 const audio=probe(mix,['-show_streams']).streams.filter(s=>s.codec_type==='audio')
 assert.equal(audio.length,1,'Supply one stereo program')
 const [program]=audio
 assert.equal(program.sample_rate,'48000')
 assert.equal(program.channels,2)
 assert.equal(program.time_base,'1/48000')
 assert.equal(Number(program.duration_ts),pos*2000,'The mix must span every frame at 2,000 samples per frame')
 mkdirSync(spool,{recursive:true});mkdirSync(dest+'/review',{recursive:true})
}
function input(s){
 const frames=Array.from({length:count(s)},(_,i)=>frame(s,i+1))
 const layers=[]
 if(s.cue)layers.push('wash-'+s.name)
 else if(s.stage==='portrait'||s.stage==='title')layers.push('stage')
 if(layers.length&&s.name!=='stay')layers.push('type-'+s.name,'detail-'+s.name)
 return [...frames,...layers.map(x=>press+'/'+x+'.png')]
}
function key(s,paths){
 const stamps=paths.map(p=>{const stat=statSync(p);return [resolve(p),stat.size,stat.mtimeMs]})
 return sha(JSON.stringify([s,enc,col,scale,tools.map(x=>sha(readFileSync(x))),stamps]))
}
function checkFile(path,frames,sound=false){
 const streams=probe(path,['-show_streams']).streams
 const v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio')
 assert.equal(v.width,width);assert.equal(v.height,height);assert.equal(v.codec_name,web?'h264':'prores')
 assert.equal(v.r_frame_rate,rate+'/1');assert.equal(v.color_space,'bt709')
 assert.equal(v.color_primaries,'bt709');assert.equal(v.color_transfer,'bt709');assert.equal(v.color_range,'tv')
 assert.equal(v.time_base,'1/24000');assert.equal(+v.nb_frames,frames)
 assert.equal(+v.duration_ts,frames*1000)
 if(sound){
  assert.equal(a.channels,2);assert.equal(+a.sample_rate,48000)
  assert(Math.abs(Number(a.duration)-frames/rate)<.0011,'Audio timing '+a.duration)
 }else assert(!a)
 const packets=probe(path,['-select_streams','v','-show_entries','packet=pts,dts,duration,flags']).packets
 assert.equal(packets.length,frames)
 for(let i=1;i<frames;i++)assert.equal(packets[i].dts-packets[i-1].dts,1000,path+' decode cadence near '+i)
 packets.sort((a,b)=>a.pts-b.pts)
 for(let i=0;i<frames;i++){
  assert.equal(packets[i].pts,i*1000,path+' display cadence near '+i)
  assert.equal(packets[i].duration,1000)
 }
 for(const i of (frames===2160?shots.map(s=>s.start):[0]))assert(packets[i].flags.includes('K'),'No random access at frame '+i)
 return (statSync(path).size/1e6).toFixed(1)+' MB'
}
async function end(child){
 const [code,signal]=await once(child,'close')
 if(code!==0)throw Error(child.spawnfile+' exited '+(signal||code))
}
async function encode(s,paths){
 const output=file(s),stamp=output+'.key',sig=key(s,paths)
 if(existsSync(output)&&existsSync(stamp)&&readFileSync(stamp,'utf8')===sig){
  console.log('Reused',s.name,checkFile(output,count(s)));return
 }
 const tmp=output+'.'+temp+'.'+ext
 const start=Date.now()
 const a=spawn(print,[s.name,kind(s),count(s),source+'/'+(s.actor||s.name),press,1,count(s),(s.in||1)-1],{stdio:['ignore','pipe','inherit']})
 const b=spawn('ffmpeg',[...log,'-f','rawvideo','-pix_fmt','rgb48le','-s',width+'x'+height,'-framerate',String(rate),'-i','pipe:0',
  '-map','0:v','-filter_threads','2','-vf',scale,...col,...enc,'-threads',String(threads),'-video_track_timescale','24000','-movflags','+faststart',tmp],{stdio:['pipe','ignore','inherit']})
 try{
  await Promise.all([end(a),end(b),pipeline(a.stdout,b.stdin)])
 }catch(err){
  for(const child of [a,b])if(child.exitCode===null)child.kill()
  throw err
 }
 const size=checkFile(tmp,count(s))
 assert.equal(key(s,paths),sig,'A source changed during printing')
 renameSync(tmp,output);writeFileSync(stamp,sig)
 console.log('Printed',s.name,count(s),'frames',size,(.001*(Date.now()-start)).toFixed(1)+' seconds')
}
function soundtrack(list,out){
 const frames=list.reduce((n,s)=>n+count(s),0),start=list[0].start
 const inputFile=spool+'/cuts-'+temp+'.txt'
 writeFileSync(inputFile,'ffconcat version 1.0\n'+list.map(s=>"file '"+s.name+"."+ext+"'\nduration "+seconds(count(s))+"\n").join(''))
 const tmp=out+'.'+temp+'.'+ext
 execFileSync('ffmpeg',[...log,'-f','concat','-safe','1','-i',inputFile,'-i',mix,'-map','0:v','-map','1:a','-c:v','copy',
  '-af','atrim=start_sample='+(start*2000)+':end_sample='+((start+frames)*2000)+',asetpts=PTS-STARTPTS',
  '-video_track_timescale','24000',...(web?['-c:a','aac','-b:a','256k']:['-c:a','pcm_s24le']),
  '-metadata','title=The Last Human','-metadata:s:a:0','language=eng','-movflags','+faststart',tmp],{stdio:'inherit'})
 const size=checkFile(tmp,frames,true)
 renameSync(tmp,out);console.log('Mixed',out,frames,'frames',size)
}
// Only an encoder and time-base test. Its work tree can never publish.
function leader(){
 const made=new Map()
 for(const s of shots){
  const n=count(s)
  const to=file(s)
  if(made.has(n))copyFileSync(made.get(n),to)
  else{
   execFileSync('ffmpeg',[...log,'-f','lavfi','-i','color=gray:s='+width+'x'+height+':r='+rate,
    '-frames:v',String(n),'-vf',tags,...col,...enc,'-threads',String(threads),'-video_track_timescale','24000','-movflags','+faststart',to])
   made.set(n,to)
  }
  checkFile(to,n)
 }
 soundtrack(shots,dest+'/leader.mp4')
}
checkEdit()
const final=dest+'/The Last Human.'+ext
if(command==='leader')leader()
else if(command==='verify')console.log(checkFile(final,2160,true))
else{
 let cuts=0
 for(const s of shots){
  if(selection.length&&!selection.includes(s.name))continue
  const paths=input(s)
  const missing=paths.find(p=>!existsSync(p))
  if(missing&&command==='ready')continue
  assert(!missing,'Missing '+missing)
  await encode(s,paths);cuts++
  if(command==='rush')soundtrack([s],dest+'/review/'+s.name+'.'+ext)
 }
 if(command==='sequence'){
  const list=selection.map(key=>shots.find(s=>s.name===key))
  soundtrack(list,dest+'/review/'+list[0].name+'-to-'+list.at(-1).name+'.'+ext)
 }
 if(command==='publish'||command==='finish'){
  assert.equal(cuts,shots.length)
  soundtrack(shots,final)
  if(command==='publish'){
   const to='../public/film/briefing'
   for(const [from,ext] of [[final,'mp4'],['src/dialogue.vtt','vtt']]){
    const tmp=to+'.'+temp+'.'+ext
    copyFileSync(from,tmp)
    if(ext==='mp4')checkFile(tmp,2160,true)
    renameSync(tmp,to+'.'+ext)
   }
  }
 }
 console.log(cuts,'of',shots.length,'cuts')
}
