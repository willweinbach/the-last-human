// No model, file path, voice id or free-form synthesis prompt comes from HTTP.
import {createRequire} from 'node:module'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {voiceLibrary} from './library.mjs'

const load=createRequire(import.meta.url)
const cast={ada:[5,1.14],atlas:[2,1.05],eve:[3,1.08]}
export const clipKey=(actor,text)=>createHash('sha256').update(cast[actor].join(",")+actor+'\n'+text).digest('hex')

// Estimate the background of this hold in the speech band. A fan can
// satisfy the waveform checks for seconds at a time. Treating it as speech
// gives the decoder a whole extra window in which to invent a word.
const frame=240 // 10 ms at 24 kHz
// Estimate two seconds of room noise on each side of a 50 ms block.
// A window serves first as the right side and later as the left side.
// The lower tenth finds gaps in dense speech. Allow a small rise toward
// the lower third to reject fans whose level oscillates between gaps.
const block=5,windowBlocks=40
function roomLevels(level,start,end){
  const n=Math.ceil((end-start)/block)
  const power=new Float64Array(n)
  for(let j=0;j<n;j++)power[j]=level[Math.min(end-1,start+j*block+2)]
  const floors=new Float64Array(n+windowBlocks)
  // Less than 250 ms can be just the first or last syllable. Use
  // the opposite window alone when this side lacks room context.
  for(let j=5;j<=floors.length-5;j++){
    const room=power.slice(Math.max(0,j-windowBlocks),j).sort()
    floors[j]=Math.min(room[Math.floor(.3*room.length)],1.5*room[Math.floor(.1*room.length)])
  }
  return floors
}

function speechFrames(pcm){
  const frames=Math.floor(pcm.length/(2*frame))
  const candidate=new Uint8Array(frames),band=new Float64Array(frames)
  const energies=[]
  let bass=0,voice=0
  for(let j=0;j<frames;j++){
    let energy=0,difference=0,low=0,high=0,prev=0,power=0
    const first=j*frame
    for(let n=first;n<first+frame;n++){
      const v=pcm.readInt16LE(n*2)
      energy+=v*v
      if(n>first)difference+=(v-prev)**2
      prev=v
      low=Math.min(low,v)
      high=Math.max(high,v)
      // Two one-pole filters attenuate rumble and hiss for measurement
      // only. The decoder gets the original samples, including consonants.
      const detail=v-bass
      bass+=.08*detail
      voice+=.4*(detail-voice)
      power+=voice*voice
    }
    band[j]=power
    if(low>-10||high<10||energy<frame*100||difference<energy*.0015||difference>energy*.60)continue
    candidate[j]=1
    energies.push(energy)
  }
  if(energies.length<8)return
  // Ignore isolated clicks, DC and steady tones with two partial edges.
  energies.sort((a,b)=>a-b)
  const margin=Math.max(1,Math.floor(energies.length*.1))
  if(energies.at(-1-margin)<2*energies[margin])return

  // Smooth over 50 ms. Require twice the estimated background RMS.
  const level=band.map((_,i)=>{
    const a=Math.max(0,i-2),b=Math.min(frames,i+3)
    let sum=0
    for(let k=a;k<b;k++)sum+=band[k]
    return sum/(b-a)
  })
  const speech=[]
  // A device can gate its microphone to zero. Measure the room on
  // each side of a 200 ms gap at or below one PCM unit RMS.
  for(let start=0;start<frames;){
    if(level[start]<=frame){start++;continue}
    let end=start+1
    for(let i=end;i<frames&&i-end<20;i++)if(level[i]>frame)end=i+1
    const room=level.slice(start,end).sort()
    const short=room.length<100
    const baseline=room[Math.floor((short ? .1 : .3)*room.length)]
    const floors=short?null:roomLevels(level,start,end)
    for(let j=start,k=0;j<end;j+=block,k++){
      // An upward or downward step raises the floor on just one side.
      // Keep the steadier whole-hold estimate for small rises (<1.5 dB),
      // but never use a loud opening to trim a softer last sentence.
      const local=floors?Math.max(floors[k],floors[k+windowBlocks]):baseline
      const threshold=4*(local>1.4*baseline?local:Math.min(local,baseline))
      for(let i=j;i<Math.min(j+block,end);i++)
        if(candidate[i]&&level[i]>threshold)speech.push(i*frame)
    }
    start=end
  }
  if(speech.length<8)return
  // Keep the original onset when speech starts as the button goes down.
  const first=candidate.indexOf(1)*frame
  if(speech[0]-first<16*frame)speech[0]=first
  return speech
}

export function samples(pcm){
  const speech=speechFrames(pcm)
  if(!speech)return
  const count=pcm.length/2
  const context=6000 // a quarter second on each side
  const spans=[]
  let start=Math.max(0,speech[0]-context)
  let end=speech[0]
  for(const i of speech){
    if(count>9*24000&&i-end>=24000){
      spans.push([start,end+context])
      start=i-context
    }
    end=i+frame
  }
  spans.push([start,Math.min(count,end+context)])
  // Very short replies need a little more context at the first consonant.
  // Add zeros after release only when the recording lacks that lead.
  const lead=speech.at(-1)-speech[0]<50*frame?12:8
  let offset=Math.max(0,lead*frame-speech[0])/3*2
  const length=spans.reduce((sum,[a,b])=>sum+Math.floor((b-a)/3)*2,offset)
  const out=new Float32Array(length)
  // Normalize each phrase across a long break independently. A quiet
  // correction at the end must still be heard after a louder statement.
  for(const [a,b] of spans){
    const first=offset
    let peak=0
    for(let i=a;i+2<b;i+=3){
      const x=pcm.readInt16LE(2*i),y=pcm.readInt16LE(2*i+2),z=pcm.readInt16LE(2*i+4)
      peak=Math.max(peak,Math.abs(x),Math.abs(y),Math.abs(z))
      // The worklet low-passed the device input. Convert 24 to 16 kHz.
      out[offset++]=x*2+y
      out[offset++]=z*2+y
    }
    const gain=Math.min(32,24000/peak)/32768/3
    for(let i=first;i<offset;i++)out[i]*=gain
  }
  return out
}

// Moonshine Tiny's decoder can return an empty result above ~9.2 seconds.
// Keep normal holds intact. For longer ones, measure 10 ms frames and cut
// at the quietest 40 ms between 6 and 8.8 s. Reserve at least 1.3 s for
// the tail, so a last-second correction has context. Never overlap words.
function* recognitionWindows(audio){
  const frame=160
  if(audio.length<=900*frame){
    // A clean tail stops the recognizer repeating a last word over hiss.
    const window=new Float32Array(Math.min(audio.length+8*frame,900*frame))
    window.set(audio)
    yield window
    return
  }
  const energy=new Float64Array(Math.ceil(audio.length/frame))
  for(let i=0;i<audio.length;i++)energy[Math.floor(i/frame)]+=audio[i]**2
  for(let from=0;from<energy.length;){
    let end=energy.length
    if(end-from>880){
      let quietest=Infinity
      for(let i=Math.min(from+880,end-130);i>=from+600;i--){
        const level=energy[i-2]+energy[i-1]+energy[i]+energy[i+1]
        if(level<quietest){quietest=level;end=i}
      }
    }
    // Pad both edges with 80 ms of silence, including at a forced cut.
    const speech=audio.subarray(from*frame,end*frame)
    const window=new Float32Array(speech.length+16*frame)
    window.set(speech,8*frame)
    yield window
    from=end
  }
}

export function speechEngine(dir,sherpa=load('sherpa-onnx-node')){
  const a=join(dir,'listen')+'/',k=join(dir,'speak')+'/'
  const library=JSON.parse(readFileSync(join(dir,'lines.json'),'utf8'))
  const clips=join(dir,'clips')
  const openings=new Set(existsSync(clips)?readdirSync(clips):[])
  const recorded=voiceLibrary(join(dir,'voices'))
  // Keep the event loop available for Ada's recording during a cold start.
  // Warm-up and the first hold share a load. A failed load is retryable.
  let loading,tts
  const loadRecognizer=()=>loading??=sherpa.OfflineRecognizer.createAsync({modelConfig:{numThreads:1,
    moonshine:{encoder:a+'encoder_model.ort',mergedDecoder:a+'decoder_model_merged.ort'},tokens:a+'tokens.txt'}})
    .catch(error=>{loading=undefined;throw error})
  return {
    ready:typeof sherpa.OfflineRecognizer?.createAsync==='function'&&!!sherpa.OfflineTts&&
      ['encoder_model.ort','decoder_model_merged.ort','tokens.txt'].every(f=>existsSync(a+f))&&
      ['model.int8.onnx','tokens.txt','voices.bin','espeak-ng-data'].every(f=>existsSync(k+f)),
    sentence:key=>Object.hasOwn(library,key)?library[key]:undefined,
    warm:loadRecognizer,
    async listen(audio,signal){
      const recognizer=await loadRecognizer()
      const words=[]
      let missing=false
      for(const part of recognitionWindows(audio)){
        signal?.throwIfAborted()
        const stream=recognizer.createStream()
        stream.acceptWaveform({samples:part,sampleRate:16000})
        const text=(await recognizer.decodeAsync(stream)).text.trim()
        if(/[\p{L}\p{N}]/u.test(text))words.push(text)
        else missing=true
        // No partial decisions. Distinguish an incomplete turn from
        // silence and from a failure of the service itself.
        if(missing&&words.length)return null
      }
      return words.join(' ')
    },
    async prepared(actor,text,keys){
      const clip=clipKey(actor,text)+'.pcm'
      if(openings.has(clip)){
        try{return await readFile(join(clips,clip))}catch{/* Assemble the individual sentences. */}
      }
      // A missing or incompatible recording can still use the native voice.
      if(recorded&&keys)try{return await recorded(actor,keys)}catch{return}
    },
    async speak(actor,text){
      tts??=new sherpa.OfflineTts({model:{numThreads:1,kitten:{model:k+'model.int8.onnx',
        tokens:k+'tokens.txt',voices:k+'voices.bin',dataDir:k+'espeak-ng-data'}},silenceScale:.72})
      const [sid,speed]=cast[actor]
      const script=text.replaceAll('’',"'").replaceAll('041','zero four one').replace(/\bNO\b/g,'no')
      const line=await tts.generateAsync({text:script,sid,speed})
      if(line.sampleRate!==24000||!line.samples.length)throw Error('No speech')
      const pcm=new Int16Array(line.samples.length)
      for(let i=0;i<pcm.length;i++)pcm[i]=Math.max(-32767,Math.min(32767,Math.round(line.samples[i]*30000)))
      return Buffer.from(pcm.buffer)
    }
  }
}
