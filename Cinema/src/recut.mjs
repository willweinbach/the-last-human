/** Print the director's cut from the archived first release and new Cycles
 * angles. Run in Cinema. "ready" prints any completed shots, "finish" also
 * joins and checks the print, "publish" adds the HD copy and installs both. */
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createReadStream,copyFileSync,existsSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {checkPrint,makePrint} from '../../tools/film-compatibility.mjs'

const read=f=>JSON.parse(readFileSync(f,'utf8'))
const {shots,sourceSha256,rate,frames,width,height,safe}=read('recut.json')
const original=read('edit.json')
const command=process.argv[2]||'ready'
assert(['ready','finish','publish'].includes(command))
const dir='work/cut',bin='work/bin/recut',source=dir+'/source.mp4'
for(const folder of [dir,'work/bin','work/conform'])mkdirSync(folder,{recursive:true})
const sha=b=>createHash('sha256').update(b).digest('hex')
async function digest(f){
 const hash=createHash('sha256')
 for await(const buf of createReadStream(f))hash.update(buf)
 return hash.digest('hex')
}
const seconds=n=>(n/rate).toFixed(9)
const cuts=shots.map(s=>s.start)
assert.deepEqual([width,height,safe,rate,frames,cuts[0]],[4096,2160,1844,24,2160,0])
assert.equal(new Set(shots.map(s=>s.name)).size,shots.length)
for(const [i,s] of shots.entries()){
 s.count=(cuts[i+1]??frames)-s.start
 assert(Number.isInteger(s.count)&&s.count>0&&/^[a-z]+$/.test(s.name))
 assert(['amber','steel','stage',undefined].includes(s.look))
 assert(['open','rise','fall','beacon','after','end',undefined].includes(s.light))
 assert.equal([s.plate,s.sequence,Number.isInteger(s.source)].filter(Boolean).length,1)
 if(s.move){
  assert.equal(s.move.length,6)
  s.move.forEach((x,i)=>assert(i%3===0?x>=1&&x<=3:x>=0&&x<=1))
 }
 if(s.sequence){
  assert(/^(tracking|city|rogue|jobs)\/[a-z]+$/.test(s.sequence))
  s.inputs=Array.from({length:s.count},(_,i)=>'work/'+s.sequence+'/'+String(i+1+(s.offset??0)).padStart(4,'0')+'.png')
 }else if(s.plate){
  assert(/^(principal|evidence|blackout)\/[a-z]+$/.test(s.plate))
  const suffixes=s.plate.startsWith('blackout/')?['-bg','-type']:['rise','fall','beacon','after'].includes(s.light)?['-0','-1']:['']
  s.inputs=suffixes.map(suffix=>'work/'+s.plate+suffix+'.png')
 }else{
  assert(original.shots.some(t=>t.start<=s.source&&t.end>=s.source+s.count),'Source crosses a cut: '+s.name)
  s.inputs=[]
 }
}
if(!existsSync(source)){
 const archive='../public/film/opening-preview.mp4'
 assert.equal(await digest(archive),sourceSha256,'Need the original DCI release')
 copyFileSync(archive,source)
}
assert.equal(await digest(source),sourceSha256,'Unexpected source print')
const src=['src/post/plate.hpp','src/post/recut.cpp','src/recut.mjs']
const revision=sha(src.map(f=>sha(readFileSync(f))).join(''))
const prefix=process.env.FFMPEG_PREFIX||'/opt/homebrew/opt/ffmpeg'
execFileSync(process.env.CXX||'c++',['-std=c++20','-O3','-ffast-math','-Wall','-Wextra','-I'+prefix+'/include','-L'+prefix+'/lib',
 src[1],'-lavcodec','-lavutil','-o',bin],{stdio:'inherit'})
const flags=['-hide_banner','-nostdin','-nostats','-v','error','-xerror','-y']
function launch(tool,argv,stdin,stdout,jobs){
 const child=spawn(tool,argv,{stdio:[stdin,stdout,'inherit']})
 jobs.push(new Promise((resolve,reject)=>{
  child.once('error',reject)
  child.once('close',code=>code===0?resolve():reject(Error(tool+' exited '+code)))
 }))
 return child
}
function scan(path,count){
 const {streams:[v]}=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',path]))
 assert.deepEqual([v.width,v.height,+v.nb_frames,v.r_frame_rate,+v.duration_ts,v.time_base],[width,height,count,'24/1',1000*count,'1/24000'])
}
async function render(s){
 const file=dir+'/'+s.name+'.mp4',stamp=file+'.sha256',tmp=file+'.'+process.pid+'.mp4'
 const signature=sha(JSON.stringify([s,sourceSha256,revision,await Promise.all(s.inputs.map(digest))]))
 if(existsSync(file)&&existsSync(stamp)&&readFileSync(stamp,'utf8')===signature){
  scan(file,s.count)
  return
 }
 const jobs=[]
 const print=launch(bin,[String(s.start),String(s.count),s.look??'neutral',s.light??'still',String(s.gain??1),
   s.plate?s.inputs[0]:'',s.plate?s.inputs[1]??'':'',...(s.move??[1,0,0,1,0,0]).map(String)],s.plate?'ignore':'pipe','pipe',jobs)
 if(!s.plate){
  const feed=s.sequence?['-framerate','24','-start_number',String((s.offset??0)+1),'-i','work/'+s.sequence+'/%04d.png']:['-ss',seconds(s.source),'-i',source]
  const filter=!s.sequence?'crop=4096:1844:0:158,scale=in_color_matrix=bt709:in_range=limited:out_range=full,format=rgb24':
    !s.sequence.startsWith('tracking/')?'format=rgb24':'crop=2048:922:0:79,scale=4096:1844:flags=lanczos+accurate_rnd,format=rgb24'
  const input=launch('ffmpeg',[...flags,'-threads','3',...feed,'-an','-frames:v',String(s.count),
   '-filter_threads','3','-vf',filter,
   '-f','rawvideo','pipe:1'],'ignore','pipe',jobs)
  jobs.push(pipeline(input.stdout,print.stdin))
 }
 const output=launch('ffmpeg',[...flags,'-f','rawvideo','-pixel_format','rgb24','-video_size','4096x2160','-framerate','24','-i','pipe:0',
  '-filter_threads','4','-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  '-c:v','libx264','-crf','15','-preset','veryfast','-tune','film','-profile:v','high','-level:v','5.1','-g','24',
  '-threads','8','-maxrate','36M','-bufsize','60M','-x264-params','open-gop=0:ref=3:b-adapt=0',
  '-movie_timescale','24000','-video_track_timescale','24000','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',tmp],
  'pipe','ignore',jobs)
 jobs.push(pipeline(print.stdout,output.stdin))
 try{
  await Promise.all(jobs)
  scan(tmp,s.count)
  renameSync(tmp,file)
  writeFileSync(stamp,signature)
  console.log(new Date().toISOString(),s.start,s.name,s.count)
 }finally{rmSync(tmp,{force:true})}
}
for(const shot of shots){
 if(command==='ready'&&!shot.inputs.every(existsSync))continue
 await render(shot)
}
if(command!=='ready'){
 const master=dir+'/The Last Human.mp4',hd=dir+'/The Last Human HD.mp4'
 const list=dir+'/cuts.txt'
 writeFileSync(list,'ffconcat version 1.0\n'+shots.map(s=>'file '+s.name+'.mp4\nduration '+seconds(s.count)+'\n').join(''))
 execFileSync('ffmpeg',[...flags,'-f','concat','-safe','1','-i',list,'-i','sound/blackout.flac','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k',
  '-movie_timescale','24000','-video_track_timescale','24000','-metadata','title=The Last Human','-metadata:s:a:0','language=eng','-movflags','+faststart',master],{stdio:'inherit'})
 const audio=checkPrint(master,false,frames,cuts)
 console.log('DCI print verified with blackout mix and '+shots.length+' cuts.')
 if(command==='publish'){
  const proof=await makePrint(master,hd,frames,cuts,8)
  assert.equal(proof.audio,audio)
  const captions='../public/film/briefing.vtt'
  copyFileSync('src/blackout.vtt',captions+'.tmp')
  renameSync(captions+'.tmp',captions)
  for(const [movie,web,stamp] of [[master,'briefing.mp4','master'],[hd,'briefing-hd.mp4','hd']]){
   for(const dest of ['work/conform/'+movie.split('/').at(-1),'../public/film/'+web]){
    const tmp=dest+'.'+process.pid+'.tmp'
    copyFileSync(movie,tmp)
    assert.equal(await digest(tmp),proof[stamp])
    renameSync(tmp,dest)
   }
  }
  writeFileSync('work/conform/The Last Human HD.mp4.json',JSON.stringify({...proof,edition:'recut'},null,2)+'\n')
  console.log('Installed verified game prints.')
 }
}
