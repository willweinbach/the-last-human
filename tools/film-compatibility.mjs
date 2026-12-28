/** Keep the full DCI print as the default source. Produce a second, decoder-
 * friendly file only from the verified release, with the exact same audio,
 * cut points, letterbox, time origin and subtitles. Run from the game root.
 *   node tools/film-compatibility.mjs publish
 *   node tools/film-compatibility.mjs verify
 */
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createReadStream,copyFileSync,existsSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const source='Cinema/work/conform/The Last Human.mp4'
const compat='Cinema/work/conform/The Last Human HD.mp4'
const publishTo='public/film/briefing-hd.mp4'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
export function filmSources(edition) {
 switch(edition){
  case 'signal':return {edit:'Cinema/Signal/edit.json',captions:'Cinema/Signal/briefing.vtt'}
  case 'recut':return {edit:'Cinema/recut.json',captions:'Cinema/src/blackout.vtt'}
  case undefined:return {edit:'Cinema/edit.json',captions:'Cinema/src/dialogue.vtt'}
  default:throw new Error('Unknown opening film edition')
 }
}
const probe=(p,flags)=>JSON.parse(execFileSync('ffprobe',['-v','error','-of','json',...flags,p],{maxBuffer:8*1024*1024}))
async function digest(file){
 const h=createHash('sha256')
 for await(const part of createReadStream(file))h.update(part)
 return h.digest('hex')
}
export function checkPrint(file,hd,frames,cuts){
 const {streams}=probe(file,['-show_streams'])
 assert.equal(streams.length,2)
 const v=streams.find(s=>s.codec_type==='video'),a=streams.find(s=>s.codec_type==='audio')
 const size=hd?[1920,1012,40]:[4096,2160,51]
 assert.deepEqual([v.width,v.height,v.level],size)
 assert.deepEqual([v.codec_name,v.profile,v.pix_fmt,v.color_range,v.color_space,v.color_primaries,v.color_transfer],
                  ['h264','High','yuv420p','tv','bt709','bt709','bt709'])
 assert.deepEqual([v.r_frame_rate,v.time_base,+v.start_pts,+v.nb_frames,+v.duration_ts],['24/1','1/24000',0,frames,frames*1000])
 assert.deepEqual([a.codec_name,+a.channels,+a.sample_rate,+a.start_pts],['aac',2,48000,0])
 assert(Math.abs(+a.duration-frames/24)<.0011)
 const video=probe(file,['-select_streams','v:0','-show_entries','packet=pts,dts,duration,flags']).packets
 assert.equal(video.length,frames)
 for(let i=1;i<frames;i++)assert.equal(video[i].dts-video[i-1].dts,1000)
 video.sort((a,b)=>a.pts-b.pts)
 for(let i=0;i<frames;i++){
  assert.equal(video[i].pts,i*1000)
  assert.equal(video[i].duration,1000)
 }
 for(const tick of cuts)assert(video[tick].flags.includes('K'),'Cut cannot be sought at frame '+tick)
 const audio=probe(file,['-select_streams','a:0','-show_entries','packet=pts,dts,duration,data_hash','-show_data_hash','sha256']).packets
 assert(audio.length&&audio.every(p=>p.data_hash?.startsWith('SHA256:')))
 return createHash('sha256').update(JSON.stringify(audio)).digest('hex')
}

export async function makePrint(input,output,frames,cuts,threads=3){
 assert.notEqual(resolve(input),resolve(output))
 assert(Number.isInteger(threads)&&threads>=1&&threads<=8)
 const original=checkPrint(input,false,frames,cuts),master=await digest(input)
 const tmp=output+'.'+process.pid+'.mp4'
 const jobs=String(threads)
 try{
  execFileSync('ffmpeg',['-hide_banner','-nostdin','-v','error','-xerror','-n','-threads',jobs,'-i',input,
   '-map','0:v:0','-map','0:a:0','-map_metadata','-1','-filter_threads',jobs,
   '-vf','scale=1920:1012:flags=lanczos+accurate_rnd+full_chroma_int,setsar=1',
   '-c:v','libx264','-profile:v','high','-level:v','4.0','-pix_fmt','yuv420p','-crf','14','-preset','slow',
   '-maxrate','20M','-bufsize','24M','-g','24','-x264-params','open-gop=0:ref=3','-threads',jobs,
   '-force_key_frames',cuts.map(t=>(t/24).toFixed(9)).join(','),'-video_track_timescale','24000',
   '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
   '-c:a','copy','-metadata:s:a:0','language=eng','-movflags','+faststart',tmp],{stdio:'inherit'})
  assert.equal(checkPrint(tmp,true,frames,cuts),original,'Audio payload or timing changed')
  assert.equal(await digest(input),master,'Print changed while encoding')
  const info={master,hd:await digest(tmp),audio:original,frames,cuts}
  renameSync(tmp,output)
  return info
 }finally{rmSync(tmp,{force:true})}
}
async function run(mode){
 assert(['publish','verify'].includes(mode),'Choose publish or verify')
 const master=await digest(source)
 const previous=existsSync(compat+'.json')?read(compat+'.json'):null
 const edition=previous?.master===master?previous.edition:undefined
 const sources=filmSources(edition)
 const edit=read(sources.edit),cuts=edit.shots.map(v=>v.start)
 assert.equal(edition?edit.frames:edit.shots.at(-1).end,2160)
 assert.equal(await digest('public/film/briefing.mp4'),master,'Publish the DCI master first')
 assert.equal(await digest('public/film/briefing.vtt'),await digest(sources.captions))
 if(mode==='publish'){
  const doc=await makePrint(source,compat,2160,cuts)
  if(edition)doc.edition=edition
  const tmp=publishTo+'.'+process.pid+'.mp4'
  try{
   copyFileSync(compat,tmp)
   assert.equal(await digest(tmp),doc.hd)
   assert.equal(await digest('public/film/briefing.mp4'),doc.master)
   renameSync(tmp,publishTo)
   writeFileSync(compat+'.json',JSON.stringify(doc,null,2)+'\n')
  }finally{rmSync(tmp,{force:true})}
 }
 const record=read(compat+'.json')
 assert.deepEqual(record,{master,hd:await digest(compat),audio:checkPrint(source,false,2160,cuts),frames:2160,cuts,...(edition?{edition}:{})})
 assert.equal(await digest(publishTo),record.hd)
 assert.equal(checkPrint(publishTo,true,2160,cuts),record.audio)
 console.log('Compatibility copy verified. Both prints contain 2160 timed pictures, '+cuts.length+' seek points and the same audio packets.')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await run(process.argv[2])
