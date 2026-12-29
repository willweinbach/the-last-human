// A private packet file per character. Offsets and sample counts come
// exclusively from the verified build, never from a public request.
import {existsSync,readFileSync} from 'node:fs'
import {open} from 'node:fs/promises'
import {join} from 'node:path'

// libopus uses 6.5 ms of look-ahead for the 40 ms speech frames. Each
// packet is exactly 80 bytes at 16 kbit/s. The first four bytes store
// the original sample count so we can drop the encoder's final padding.
export const rate=24000,frame=960,packet=80,skip=156
export const format='opus-24k-mono-40ms-16kbps-v1'

export function lengthOf(buf){
  if(buf.length<=4||(buf.length-4)%packet!==0)return 0
  const length=buf.readUInt32LE(0)
  const available=(buf.length-4)/packet*frame-skip
  return length>0&&length<=20*rate&&length<=available&&length>available-frame?length:0
}

export async function render(clips,Decoder){
  const lengths=clips.map(lengthOf)
  const count=lengths.reduce((a,b)=>a+b,0)
  if(!clips.length||lengths.includes(0)||count>rate*20)return
  if(!Decoder)({OpusDecoder:Decoder}=await import('opus-decoder'))
  // Each independent utterance has its own Opus state. A decoder belongs
  // to one request, so overlapping speakers cannot bleed into each other.
  const decoder=new Decoder({sampleRate:rate,channels:1,preSkip:skip})
  const pcm=Buffer.alloc(count*2)
  let offset=0
  try{
    await decoder.ready
    for(const [i,clip] of clips.entries()){
      if(i)await decoder.reset()
      const frames=[]
      for(let j=4;j<clip.length;j+=packet)frames.push(clip.subarray(j,j+packet))
      const result=decoder.decodeFrames(frames)
      if(result.errors.length||result.sampleRate!==rate||result.samplesDecoded<lengths[i])return
      const samples=result.channelData[0]
      if(samples.length<lengths[i])return
      for(let j=0;j<lengths[i];j++){
        pcm.writeInt16LE(Math.max(-32768,Math.min(32767,Math.round(samples[j]*32768))),offset)
        offset+=2
      }
    }
    return pcm
  }finally{decoder.free()}
}

export function voiceLibrary(dir,Decoder){
  const path=join(dir,'index.json')
  if(!existsSync(path))return
  const spec=JSON.parse(readFileSync(path,'utf8'))
  if(spec.format!==format)return
  return async(actor,keys)=>{
    if(!Object.hasOwn(spec.voices,actor)||!keys.length||keys.length>10)return
    const voice=spec.voices[actor]
    const segments=keys.map(key=>Object.hasOwn(voice.entries,key)?voice.entries[key]:undefined)
    if(segments.some(x=>!x))return
    const file=await open(join(dir,actor+'.bin'),'r')
    const clips=[]
    try{
      for(const [offset,bytes] of segments){
        if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(bytes)||bytes<packet+4||bytes>41000)return
        const buf=Buffer.alloc(bytes)
        if((await file.read(buf,0,bytes,offset)).bytesRead!==bytes)return
        clips.push(buf)
      }
    }finally{await file.close()}
    // A complete recording that exceeds the wire limit cannot be made
    // shorter by synthesizing it again. Use device narration or captions.
    if(clips.reduce((n,clip)=>n+lengthOf(clip),0)>20*rate)return Buffer.alloc(0)
    return render(clips,Decoder)
  }
}
