// No model, file path, voice id or free-form synthesis prompt comes from HTTP.
import {createRequire} from 'node:module'
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

const load=createRequire(import.meta.url)
const cast={ada:[5,1.14],atlas:[2,1.05],eve:[3,1.08]}
export const clipKey=(actor,text)=>createHash('sha256').update(cast[actor].join(",")+actor+'\n'+text).digest('hex')

// Look for a varying, correlated speech signal, not a click, DC offset,
// isolated burst, steady tone or silent hold. Trim only sustained silence.
export function samples(pcm){
  const frame=240, count=pcm.length/2
  let peak=0,start=-1,end=0,min=Infinity,max=0,active=0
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
    min=Math.min(min,energy)
    max=Math.max(max,energy)
    active++
  }
  if(start<0||active<8||max<2*min)return
  const gain=Math.min(32,24000/peak)/32768
  start=Math.max(0,start-6000)
  end=Math.min(count,end+6000)
  // The game worklet has already low-passed the device input. Convert
  // 24 to 16 kHz without writing a WAV or passing metadata to a decoder.
  const out=new Float32Array(Math.floor((end-start)/3)*2)
  for(let i=0,n=start;i<out.length;i+=2,n+=3){
    const mid=pcm.readInt16LE(2*n+2)
    out[i]=(pcm.readInt16LE(2*n)*2+mid)*gain/3
    out[i+1]=(pcm.readInt16LE(2*n+4)*2+mid)*gain/3
  }
  return out
}

export function speechEngine(dir){
  const a=join(dir,'listen')+'/',k=join(dir,'speak')+'/'
  const sherpa=load('sherpa-onnx-node')
  const library=JSON.parse(readFileSync(join(dir,'lines.json'),'utf8'))
  let recognizer,tts
  return {
    ready:!!sherpa.OfflineRecognizer&&!!sherpa.OfflineTts&&
      ['encoder_model.ort','decoder_model_merged.ort','tokens.txt'].every(f=>existsSync(a+f))&&
      ['model.int8.onnx','tokens.txt','voices.bin','espeak-ng-data'].every(f=>existsSync(k+f)),
    sentence:key=>Object.hasOwn(library,key)?library[key]:undefined,
    async listen(audio){
      recognizer??=new sherpa.OfflineRecognizer({modelConfig:{numThreads:1,
        moonshine:{encoder:a+'encoder_model.ort',mergedDecoder:a+'decoder_model_merged.ort'},tokens:a+'tokens.txt'}})
      const stream=recognizer.createStream()
      stream.acceptWaveform({samples:audio,sampleRate:16000})
      return (await recognizer.decodeAsync(stream)).text.trim()
    },
    prepared(actor,text){
      const clip=join(dir,'clips',clipKey(actor,text)+'.pcm')
      if(existsSync(clip))return readFileSync(clip)
    },
    async speak(actor,text){
      tts??=new sherpa.OfflineTts({model:{numThreads:1,kitten:{model:k+'model.int8.onnx',
        tokens:k+'tokens.txt',voices:k+'voices.bin',dataDir:k+'espeak-ng-data'}},silenceScale:.72})
      const [sid,speed]=cast[actor]
      const script=text.replaceAll('’',"'").replaceAll('041','zero four one').replace(/\bNO\b/g,'no')
      const line=await tts.generateAsync({text:script,sid,speed})
      if(line.sampleRate!==24000||!line.samples.length)throw Error('No speech')
      return Buffer.from(Int16Array.from(line.samples,x=>Math.max(-32767,Math.min(32767,Math.round(x*30000)))).buffer)
    }
  }
}
