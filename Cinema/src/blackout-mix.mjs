// The new engineer replaces the old briefing. Keep Eve's performance and
// the title tail together. All edits use stereo sample frames at 48 kHz.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const hz=48000, samples=t=>Math.round(t*hz)
const mix=new Float32Array(samples(90)*2)
const flags=['-v','error','-nostdin','-y']
function decode(path){
  const b=execFileSync('ffmpeg',[...flags,'-i',path,'-ar',String(hz),'-ac','2','-f','f32le','pipe:1'],{maxBuffer:128*1024*1024})
  return new Float32Array(b.buffer,b.byteOffset,b.length/4)
}
function lay(source,at,from,duration,db,attack=.14,release=.16){
  const out=samples(at),start=samples(from),n=samples(duration)
  assert((start+n)*2<=source.length&&(out+n)*2<=mix.length)
  const level=10**(db/20)
  for(let i=0;i<n;i++){
    const amp=level*Math.sin(Math.PI*.5*Math.min(1,i/Math.max(1,attack*hz),(n-i)/Math.max(1,release*hz)))
    const k=2*(i+out),j=2*(i+start)
    mix[k]+=amp*source[j]
    mix[k+1]+=amp*source[j+1]
  }
}
const room=decode('sound/foley.flac')
const score=decode('../public/audio/score.mp3')
const voice=decode('sound/engineer.wav')
const choice=decode('sound/last-choice.wav')
const tail=decode('sound/print.flac')
lay(voice,0,0,59.55,7.0,.025,.1)
lay(choice,59.55,0,18.72,7.0,.075,.18)
// Rain at the doors, telephone, server fans, then the low hum of the room.
lay(room,0,5.03,4.6,3)
lay(room,4.06,0,2.16,1,.025)
lay(room,6.12,2.29,2.92,2)
lay(room,9,26,5.96,6)
lay(room,15.9,37.65,5.13,3)
lay(room,22,48,6.73,5)
lay(room,28.66,14,6,4)
lay(room,34.32,53.08,5.4,3)
lay(room,42.57,0,2.39,3)
lay(room,45.25,5.12,4.15,3,.15,.7)
lay(room,51.89,52.23,7.4,6)
lay(room,59.66,2.21,2.71,2)
lay(room,62.3,12,5,4)
lay(room,67.8,67.8,10.5,3)
// From the project's score reel. Drop to silence for June, then bring
// the ticking back with the map. The strings end on the three faces.
lay(score,0,22.8,16.72,-8,.4,.73)
lay(score,16.04,39.12,16.84,-5)
lay(score,32.76,56.75,5.35,-5,.36,.45)
lay(score,39.57,22.68,9.73,-6,.55,.71)
lay(score,51.88,39.45,12.9,-5)
lay(score,60.13,58.13,17.98,-10,.34,.16)
lay(tail,78.11,78.11,11.89,0,.26,0)
execFileSync('ffmpeg',[...flags,'-f','f32le','-ar',String(hz),'-ac','2','-i','pipe:0',
  '-af','alimiter=limit=0.845:level=false:attack=5:release=90:latency=true','-sample_fmt','s32','-c:a','flac','sound/blackout.flac'],{input:mix})
// The last 9.55 seconds of the pickup are the in-world emergency PA.
execFileSync('ffmpeg',[...flags,'-ss','19.55','-i','sound/last-choice.wav','-ac','1','-ar','24000',
  '-af','highpass=f=210,lowpass=f=4700,acompressor=threshold=0.11:ratio=3:makeup=1.6,aecho=0.9:0.91:55|94:0.14|0.07,atrim=duration=9.55,afade=t=out:st=9.38:d=0.17',
  '-codec:a','libmp3lame','-b:a','96k','../src/audio/emergency-pa.mp3'])
