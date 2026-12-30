/**
 * Measure the signed-off June performance once. Only the short-time envelope
 * is retained. The dynamics can be regenerated from any replacement take.
 */
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const source=process.argv[2]||fileURLToPath(new URL('../../audio/june.mp3',import.meta.url))
const start=Number(process.argv[3]||2.22)
const sampleRate=24000,hz=96,step=sampleRate/hz
const data=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-threads','1','-filter_threads','1','-i',source,
 '-map','0:a:0','-ac','1','-ar',String(sampleRate),'-f','f32le','pipe:1'])
const pcm=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
const energy=[]
for(let i=0;i<pcm.length;i+=step){
 let peak=0,sum=0
 for(const sample of pcm.subarray(i,i+step)){
  peak=Math.max(Math.abs(sample),peak)
  sum+=sample*sample
 }
 energy.push(.6*peak+.4*Math.sqrt(sum/step))
}
const ref=[...energy].sort((a,b)=>a-b)[Math.floor(energy.length*.992)]
if(!Number.isFinite(start)||start<0||!ref||pcm.length/sampleRate<start+69/24)throw new Error('Check the performance and in point')
const trace=energy.map(value=>Math.round(255*Math.pow(Math.min(1,Math.max(0,(value-.001)/ref)),.72)))
const target=process.argv[4]||new URL('june-trace.json',import.meta.url)
writeFileSync(target,JSON.stringify({start,hz,trace})+'\n')
console.log('June',trace.length,'amplitude bars at',hz,'Hz, starting playback at',start)
