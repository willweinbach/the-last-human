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

// Look for a varying, correlated speech signal, not a click, DC offset,
// isolated burst, steady tone or silent hold. Trim only sustained silence.
export function samples(pcm){
  const frame=240, count=pcm.length/2
  let peak=0,start=-1,end=0
  const energies=[]
  for(let i=0;i+frame<=count;i+=frame){
    let energy=0,difference=0,low=0,high=0,prev=0
    for(let n=i;n<i+frame;n++){
      const v=pcm.readInt16LE(n*2)
      energy+=v*v
      if(n>i)difference+=(v-prev)**2
      prev=v
      low=Math.min(low,v)
      high=Math.max(high,v)
    }
    peak=Math.max(peak,-low,high)
    if(low>-10||high<10||energy<frame*100||difference<energy*.0015||difference>energy*.60)continue
    if(start<0)start=i
    end=i+frame
    energies.push(energy)
  }
  if(start<0||energies.length<8)return
  // A steady tone can have two quiet partial frames where it starts and
  // stops. Don't let just those edges turn a hum into a spoken decision.
  energies.sort((a,b)=>a-b)
  const margin=Math.max(1,Math.floor(energies.length*.1))
  if(energies.at(-1-margin)<2*energies[margin])return
  const gain=Math.min(32,24000/peak)/32768
  // A word spoken as soon as Talk opens can start in the first frame.
  // Give the fallback recognizer at least 80 ms of lead-in using zeros
  // after release. Keep the real onset and up to 250 ms of its context.
  const padding=Math.max(0,8*frame-start)
  start=Math.max(0,start-6000)
  end=Math.min(count,end+6000)
  // The game worklet has already low-passed the device input. Convert
  // 24 to 16 kHz without writing a WAV or passing metadata to a decoder.
  const offset=padding/3*2
  const out=new Float32Array(offset+Math.floor((end-start)/3)*2)
  for(let i=offset,n=start;i<out.length;i+=2,n+=3){
    const mid=pcm.readInt16LE(2*n+2)
    out[i]=(pcm.readInt16LE(2*n)*2+mid)*gain/3
    out[i+1]=(pcm.readInt16LE(2*n+4)*2+mid)*gain/3
  }
  return out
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
    async listen(audio){
      const recognizer=await loadRecognizer()
      const stream=recognizer.createStream()
      stream.acceptWaveform({samples:audio,sampleRate:16000})
      return (await recognizer.decodeAsync(stream)).text.trim()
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
