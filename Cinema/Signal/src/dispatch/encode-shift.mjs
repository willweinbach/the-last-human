// Encode a completed Blender camera roll. Keep all 192 frames and make the
// still from frame zero so an autoplay restriction never changes the shot.
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,mkdtempSync,renameSync,rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const [, , folder, orientation]=process.argv
assert(folder&&['wide','portrait'].includes(orientation),'Expected a frame folder and wide or portrait')
const roll=resolve(folder),portrait=orientation==='portrait'
const name=portrait?'shift-portrait':'shift'
const out=fileURLToPath(new URL('../../../../src/play/',import.meta.url))
const tempBase=join(out,'../../.local')
const frame=n=>join(roll,String(n).padStart(4,'0')+'.png')
for(let n=0;n<192;n++)assert(existsSync(frame(n)),'Missing frame '+n)
mkdirSync(tempBase,{recursive:true})
const tmp=mkdtempSync(join(tempBase,'menu-'))
try{
 const movie=join(tmp,name+'.mp4')
 const rate=portrait?2900:3850
 execFileSync('ffmpeg',[
  '-nostdin','-v','error','-framerate','24','-i',join(roll,'%04d.png'),'-frames:v','192',
  '-an','-vf','scale=out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p',
  '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',
  '-c:v','libx264','-preset','slow','-threads','4','-crf','18','-g','48',
  '-maxrate',rate+'k','-bufsize',1.5*rate+'k','-movflags','+faststart',movie
 ],{stdio:'inherit'})
 const result=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',movie]))
 assert.equal(result.streams.length,1)
 const {width,height,codec_name,nb_frames,duration,avg_frame_rate}=result.streams[0]
 assert.deepEqual([width,height],portrait?[1080,1920]:[1920,1080])
 assert.deepEqual([codec_name,+nb_frames,+duration,avg_frame_rate],['h264',192,8,'24/1'])
 execFileSync('cwebp',['-quiet','-m','6','-q','92','-sharp_yuv',frame(0),'-o',join(tmp,name+'.webp')])
 for(const ext of ['.mp4','.webp'])renameSync(join(tmp,name+ext),join(out,name+ext))
 console.log(name,width,height,nb_frames,'frames, no audio')
}finally{rmSync(tmp,{recursive:true,force:true})}
