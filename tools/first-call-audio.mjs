// Recut the supplied Signal stems, independent of the camera edits. All
// locations are in 24 fps frames. Edges are sample ramps inside the handles.
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const fps=24, hz=48000, frame=hz/fps
const files=['Dialogue','Foley','Ambience','Score'].map(name=>'sound/'+name+'.flac')
export const inputs=[...files,'dialogue.json']
export const frames=852

// First source frame, exclusive end, first record frame and caption ids.
// The cast and June run at their recorded speed. In the mission briefing
// the master slowed the engineer to 88–91%. Return him to conversational
// pace, keeping pitch. Finish with his invitation over the actual talk key.
export const lines=[
 [4,77,0,[0]],
 [538,661,73,[8,9]],
 [849,982,196,[12,13]],
 [1126,1172,329,[17]],
 [1228,1282,375,[19]],
 [1323,1495,429,[20,21]],
 [1509,1556,583,[22]],
 [1672,1893,625,[25,26,27,28,29]],
 [1636,1669,822,[24]]
]
const stop=i=>lines[i+1]?.[2]??frames
const clock=f=>new Date(Math.round(f*1000/fps)).toISOString().slice(11,23)
export function captions(source){
 const cues=[]
 for(const [i,[a,b,at,ids]] of lines.entries()){
  const time=t=>at+Math.max(0,Math.min(b-a,t*fps-a))*(stop(i)-at)/(b-a)
  for(const id of ids){
   const [,,,on,,,off,copy]=source.lines[id]
   let text=copy
   if(id===12)text='[Engineer] '+copy.replace('\n',' ').replace('June got','June\ngot')
   if(id===17)text='[Engineer] '+copy
   cues.push({start:time(on),end:time(off),text})
  }
 }
 return 'WEBVTT\n\n'+cues.map(({start,end,text},i)=>{
  const until=Math.min(end,cues[i+1]?.start??frames)
  return clock(start)+' --> '+clock(until)+'\n'+text
 }).join('\n\n')+'\n'
}

const raw=['-f','f32le','-ar',String(hz),'-ac','2']
function decode(args,input){
 const data=execFileSync('ffmpeg',['-nostdin','-v','error',...args,...raw,'-'],{input,maxBuffer:40*1024**2})
 return new Float32Array(data.buffer,data.byteOffset,data.length/4)
}
export function mix(dir){
 const master=new Float32Array(frames*frame*2)
 const stem=i=>{
  const roll=decode(['-i',join(dir,files[i])])
  assert.equal(roll.length,90*hz*2,files[i])
  return roll
 }
 function lay(roll,at,until,src,db=0,attack=.006,release=.014){
  const n=(until-at)*frame,up=attack*hz,down=release*hz
  assert(n>=up+down&&src>=0&&2*(src*frame+n)<=roll.length&&until<=frames)
  const gain=10**(db/20)
  for(let k=0,p=src*frame*2,q=at*frame*2;k<n;k++,p+=2,q+=2){
   const blend=k<up?Math.sin(Math.PI*.5*k/up):k>=n-down?Math.sin(Math.PI*.5*(n-1-k)/down):1
   master[q]+=roll[p]*gain*blend
   master[q+1]+=roll[p+1]*gain*blend
  }
 }
 const dialogue=stem(0)
 for(const [i,[a,b,at]] of lines.entries()){
  const until=stop(i)
  if(b-a===until-at)lay(dialogue,at,until,a)
  else{
   // Pad the analysis window so the last consonant isn't left in atempo.
   const input=Buffer.from(dialogue.buffer,dialogue.byteOffset+a*frame*8,(b-a)*frame*8)
   const speech=decode([...raw,'-i','-','-af','apad=pad_dur=0.2,atempo='+(b-a)/(until-at)],input)
   lay(speech,at,until,0)
  }
 }
 const fx=stem(1)
 // Siren across the lab cut, then relay, receiver and line disconnect.
 lay(fx,0,90,0,1.4,.01,.68)
 lay(fx,60,156,511,1.2,.28,.34)
 lay(fx,165,245,759,2.1,.18,.32)
 lay(fx,273,333,995,2.7,.12,.13)
 lay(fx,325,381,1083,2.6,.12,.25)
 // Breakers lead the city outage. Align the three code lamps and handle.
 lay(fx,431,494,1320,2)
 lay(fx,494,536,1399,1.2)
 lay(fx,536,581,1466,2.1)
 lay(fx,581,625,1523,1.8)
 lay(fx,622,662,1652,1)
 lay(fx,662,788,1728,1.8)
 for(const [i,contact] of [1746,1767,1788].entries())lay(fx,787+i*10,796+i*10,contact-1,1.1,.006,.09)
 lay(fx,818,852,1694,1.9,.09,.18)
 // Energy-preserving overlaps. Carry the score through June's entire
 // scene and let it fall away. Only the room tone follows the location.
 function bridge(roll,cuts){
  for(const [i,[at,offset,left,trim]] of cuts.entries()){
   const [end,,right]=cuts[i+1]??[frames,0,0]
   lay(roll,at-left,end+right,at-left+offset,trim,
       left?2*left/fps:.008,right?2*right/fps:.2)
  }
 }
 bridge(stem(2),[[0,0,0,0],[70,468,8,0],[176,605,7,0],[228,650,7,1],
   [329,774,5,0],[430,891,10,-1],[621,1028,8,0]])
 bridge(stem(3),[[0,0,0,0],[71,603,11,.1],[429,892,9,-1.5],[650,1044,14,-.3]])
 return Buffer.from(master.buffer)
}
