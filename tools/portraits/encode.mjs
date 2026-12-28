import {spawn} from 'node:child_process'
import {createReadStream} from 'node:fs'
import {open,rm} from 'node:fs/promises'
import {pipeline} from 'node:stream/promises'
import {join} from 'node:path'
import sharp from 'sharp'
import {crop,cut} from './cut.ts'

// All three camera windows exceed 2560 x 1440, even after the eye-line crop.
const width=2560,height=1440,bytes=width*height*3
export const black='#0c1113'
export const pathFor=(root,agent,n)=>join(root,agent,String(n).padStart(4,'0')+'.png')

export async function shot(root,agent,n){
 const file=pathFor(root,agent,n),input=sharp(file)
 const m=await input.metadata()
 if(m.width!==4096||m.height!==2160||!m.hasAlpha||m.depth!=='ushort')
  throw Error('Expected a transparent 16-bit DCI master at '+file)
 // The source is rendered on transparent film. Composite before resampling
 // to avoid fringes on subpixel cable and ceramic edges.
 return input.extract(crop(agent)).flatten({background:black}).toColourspace('srgb')
}

// Stage the forward pass on disk so reverse playback needs no second
// DCI pass and peak memory stays independent of the length of the take.
async function* playback(raw,first,loop){
 for(const n of loop){
  const start=(n-first)*bytes
  yield*createReadStream(raw,{start,end:start+bytes-1,highWaterMark:bytes})
 }
}
async function encode(raw,target,first,loop){
 const encoder=spawn('ffmpeg',[
  '-hide_banner','-loglevel','error','-nostdin','-y',
  '-f','rawvideo','-pix_fmt','rgb24','-s',width+'x'+height,'-r','24','-i','pipe:0',
  '-an','-map_metadata','-1','-filter_threads','1',
  '-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
  '-c:v','libx264','-profile:v','high','-level:v','5.0','-crf','14','-preset','slow','-threads','4',
  '-maxrate','40M','-bufsize','60M','-x264-params','open-gop=0:ref=3',
  '-g','24','-movflags','+faststart',target
 ],{stdio:['pipe','ignore','inherit']})
 const done=new Promise((resolve,reject)=>{
  encoder.once('error',reject)
  encoder.once('close',code=>code===0?resolve():reject(Error('ffmpeg exited with '+code)))
 })
 await Promise.all([done,pipeline(playback(raw,first,loop),encoder.stdin)])
}

export async function roll(root,scratch,agent,first,last,collect){
 const raw=join(scratch,agent+'.rgb'),target=join(scratch,agent+'.mp4')
 const {sheet,still,loop}=cut(first,last)
 const file=await open(raw,'wx')
 try{
  try{
   for(let n=first;n<=last;n++){
    const plate=await shot(root,agent,n)
    const pixels=await plate.clone().resize(width,height).raw().toBuffer()
    if(pixels.length!==bytes)throw Error('Unexpected portrait pixel count at '+agent+' '+n)
    await file.writeFile(pixels)
    const slot=sheet.indexOf(n)
    if(collect&&slot>=0)await collect(plate,slot,n===still)
   }
  }finally{await file.close()}
  await encode(raw,target,first,loop)
  return target
 }finally{await rm(raw,{force:true})}
}
