/** Develop camera originals and conform Signal. No earlier release is required.
 * Run from any working directory. "ready" processes the complete takes, "finish"
 * joins them and "publish" additionally makes the HD copy and updates the game.
 * Use "verify" to check camera originals before cutting another edit.
 * Pass --native for the checked Signal-v002 cameras. Never fill a missing
 * shot with a preview, the older picture edit or an encoded movie.
 */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {execFileSync,spawn} from 'node:child_process'
import {pipeline} from 'node:stream/promises'
import {copyFileSync,createReadStream,existsSync,mkdirSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {checkPrint,makePrint} from '../../../tools/film-compatibility.mjs'

process.chdir(fileURLToPath(new URL('../../',import.meta.url)))
const native=process.argv.includes('--native')
const camera=native?'work/signal-native':'work/signal',print=camera+'/negative',bin=print+'/finish'
const [mode='ready',...only]=process.argv.slice(2).filter(a=>a!=='--native')
assert(['ready','finish','publish'].includes(mode)||(native&&mode==='verify'))
assert(mode==='ready'||mode==='verify'||only.length===0)
const json=name=>JSON.parse(readFileSync(name,'utf8'))
const cameras=native?json('Signal/src/native/cameras.json'):null
const {width,height,rate,frames,safe,shots,edition}=json('Signal/edit.json')
const cuts=shots.map(s=>s.start), names=new Set(shots.map(s=>s.name))
assert.deepEqual([width,height,rate,frames,safe,edition,cuts[0]],[4096,2160,24,2160,1844,'signal',0])
assert.equal(names.size,shots.length)
for(const name of only)assert(names.has(name),'Unknown camera '+name)
const flags=['-hide_banner','-nostdin','-v','error','-xerror','-y']
const threads=Number(process.env.PRINT_THREADS||4)
assert(Number.isSafeInteger(threads)&&threads>=1&&threads<=8)
const sha=x=>createHash('sha256').update(x).digest('hex')
async function digest(path) {
  const sum=createHash('sha256')
  for await(const part of createReadStream(path))sum.update(part)
  return sum.digest('hex')
}
function capture(command,args) {
  return execFileSync(command,args,{encoding:'utf8',maxBuffer:4*1024*1024})
}
function validate(file,frames) {
  const {streams,packets}=JSON.parse(capture('ffprobe',['-v','error','-of','json','-show_entries',
    'stream=width,height,pix_fmt,codec_name,profile,level,nb_frames,duration_ts,time_base,color_range,color_space,color_transfer,color_primaries:packet=pts,dts,flags,duration',file]))
  assert.equal(streams.length,1)
  const v=streams[0]
  assert.deepEqual([v.width,v.height,v.pix_fmt,v.codec_name,v.profile,v.level,+v.nb_frames,+v.duration_ts,v.time_base],
    [4096,2160,'yuv420p','h264','High',51,frames,frames*1000,'1/24000'],file)
  assert.deepEqual([v.color_range,v.color_space,v.color_transfer,v.color_primaries],['tv','bt709','bt709','bt709'],file)
  assert.equal(packets.length,frames)
  assert(packets[0].flags.includes('K')&&packets[0].pts===0)
  assert.deepEqual(packets.map(p=>p.pts).sort((a,b)=>a-b),Array.from({length:frames},(_,i)=>1000*i))
  assert(packets.every((p,i)=>p.duration===1000&&p.dts===packets[0].dts+i*1000))
}
function run(name,args,source) {
  const proc=spawn(name,args,{stdio:[source?'ignore':'pipe',source?'pipe':'ignore','inherit']})
  const done=new Promise((resolve,reject)=>{
    proc.on('error',reject)
    proc.on('exit',(status,signal)=>status===0?resolve():reject(new Error(name+' stopped '+(signal||status))))
  })
  return {proc,done}
}

mkdirSync(print,{recursive:true})
mkdirSync('work/conform',{recursive:true})
const finishSource='Signal/src/finish.cpp'
if(!existsSync(bin)||statSync(bin).mtimeMs<statSync(finishSource).mtimeMs)
 execFileSync('clang++',['-std=c++20','-O3','-ffast-math','-mcpu=native','-I/opt/homebrew/include','-L/opt/homebrew/lib',
  finishSource,'-lpng','-o',bin],{stdio:'inherit'})
const version=[finishSource,'Signal/src/conform.mjs'].map(f=>sha(readFileSync(f)))
const encoding=[
  // Tag the filtered frames as well as the container. An RGB pipe has no
  // source primaries, and newer FFmpeg builds propagate those unset values.
  '-filter_threads','2','-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p,setsar=1,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  '-c:v','libx264','-crf','14','-preset','slow','-tune','film','-profile:v','high','-level:v','5.1',
  // Allow fast passes through rain and traffic more headroom than a still close-up.
  '-g','24','-threads',String(threads),'-maxrate',native?'120M':'84M','-bufsize',native?'160M':'112M',
  '-x264-params','open-gop=0:ref=3:b-adapt=0',
  '-movie_timescale','24000','-video_track_timescale','24000','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv'
]

// Resolution metadata alone did not catch the old upscaled preview.
// Require a matching Cycles exposure for every timeline position,
// including those already in the cut cache.
async function checkCamera(s, inputs) {
  const profile=cameras[s.name], stage=s.name+'-'+profile.stage+'.blend'
  const scene=await digest('work/Signal-v002/Stages/'+s.name+'/'+stage)
  for(const [i,file] of inputs.entries()){
    const info=json(file.replace(/\.png$/,'.json'))
    assert.equal(info.frame,s.first+i,file)
    assert.equal(info.source,stage,file)
    assert.equal(info.scene,scene,file)
    assert(info.samples>=profile.samples,file)
    assert((info.minimum??6)>=(profile.minimum??6),file)
    if(info.noise!==undefined)assert(info.noise<=(profile.noise??.048)+.00001,file)
    assert(Math.abs(info.filter-1.22)<.001,file)
    assert(Math.abs(info.aperture-profile.stop)<.001&&Math.abs(info.shutter-profile.shutter)<.001,file)
    assert.equal(await digest(file),info.sha256,'Negative changed at '+file)
  }
}

async function develop(s,inputs) {
  const base=print+'/'+s.name
  const target=base+'.mp4',temp=base+'.'+process.pid+'.mp4',stamp=base+'.json'
  const signature=()=>sha(JSON.stringify({version,s,inputs:inputs.map(f=>{
    const {size,mtimeNs}=statSync(f,{bigint:true})
    return [String(size),String(mtimeNs)]
  })}))
  const source=signature()
  if(existsSync(stamp)&&existsSync(target)){
    const cached=json(stamp)
    if(cached.source===source&&cached.movie===await digest(target)){
      validate(target,s.count)
      return
    }
  }
  const grade=run(bin,[camera+'/'+s.name,s.grade,s.start,s.first,s.count,0,s.count].map(String),true)
  const encode=run('ffmpeg',[...flags,'-f','rawvideo','-pixel_format','rgb24','-video_size','4096x2160','-framerate','24','-i','pipe:0',
    ...encoding,temp],false)
  try{
    await Promise.all([grade.done,encode.done,pipeline(grade.proc.stdout,encode.proc.stdin)])
    validate(temp,s.count)
    assert.equal(signature(),source,'Inputs changed during development')
    renameSync(temp,target)
    writeFileSync(stamp,JSON.stringify({source,movie:await digest(target)})+'\n')
    console.log(new Date().toISOString(),s.name,s.count,'native frames checked')
  }catch(error){
    grade.proc.kill()
    encode.proc.kill()
    throw error
  }finally{rmSync(temp,{force:true})}
}

let printed=0
for(const [i,s] of shots.entries()){
  assert(/^[a-z-]+$/.test(s.name)&&Number.isSafeInteger(s.first)&&s.first>=1)
  assert.equal(s.count,(cuts[i+1]??frames)-s.start)
  assert(Number.isSafeInteger(s.count)&&s.count>0)
  if(only.length&&!only.includes(s.name))continue
  const inputs=Array.from({length:s.count},(_,i)=>camera+'/'+s.name+'/'+String(s.first+i).padStart(4,'0')+'.png')
  const missing=inputs.find(f=>!existsSync(f))
  if(mode==='ready'&&missing)continue
  assert(!missing,'Missing '+missing)
  if(native)await checkCamera(s,inputs)
  if(mode!=='verify')await develop(s,inputs)
  printed+=s.count
}
console.log(printed,'of',frames,'edited frames available')

if(mode==='finish'||mode==='publish'){
  assert.equal(printed,frames)
  const mix='work/signal/dub/Signal.wav',cc='Signal/briefing.vtt'
  assert(existsSync(mix)&&existsSync(cc))
  const delivery=print+'/The Last Human.mp4',hd=print+'/The Last Human HD.mp4',list=print+'/list.ffconcat'
  writeFileSync(list,'ffconcat version 1.0\n'+shots.map(s=>'file '+s.name+'.mp4\nduration '+(s.count/rate).toFixed(9)+'\n').join(''))
  execFileSync('ffmpeg',[...flags,'-f','concat','-safe','1','-i',list,'-i',mix,
    '-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k',
    '-movie_timescale','24000','-video_track_timescale','24000','-metadata','title=The Last Human',
    '-metadata:s:a:0','language=eng','-movflags','+faststart',delivery],{stdio:'inherit'})
  const audio=checkPrint(delivery,false,frames,cuts)
  console.log('Verified 4K master, all '+shots.length+' shot boundaries and audio')
  if(mode==='publish'){
    const record=await makePrint(delivery,hd,frames,cuts,threads)
    assert.equal(record.audio,audio)
    const pending=[]
    try{
      for(const [src,dest,key] of [
        [delivery,'work/conform/The Last Human.mp4','master'],
        [hd,'work/conform/The Last Human HD.mp4','hd'],
        [delivery,'../public/film/briefing.mp4','master'],
        [hd,'../public/film/briefing-hd.mp4','hd'],
        [cc,'../public/film/briefing.vtt']
      ]){
        const tmp=dest+'.'+process.pid+'.tmp'
        pending.push([tmp,dest])
        copyFileSync(src,tmp)
        assert.equal(await digest(tmp),key?record[key]:await digest(cc))
      }
      for(const [tmp,dest] of pending)renameSync(tmp,dest)
      writeFileSync('work/conform/The Last Human HD.mp4.json',JSON.stringify({...record,edition},null,2)+'\n')
    }finally{for(const [tmp] of pending)rmSync(tmp,{force:true})}
    console.log('Signal installed in both game sizes with English subtitles')
  }
}
