import {surfaceID,sheetID,SURFACE_CAPACITY} from '../../shared/surface-id.ts'
/** Prepare immutable triangles and a spatial index of rectangular luminaires for Metal. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {type LevelIndex,circuits} from '../../shared/level.ts'
import {PRINT,plates} from '../../shared/plates.ts'
import {sheets,scans} from '../../shared/library.ts'
import {roomAt,type Vec} from '../../shared/site.ts'
import {cross,mul,sub,dot,len} from '../level/frame.ts'
import sharp from 'sharp'
const D='.local/site/'
const d:LevelIndex=JSON.parse(readFileSync(D+'site.json','utf-8'))
const raw=readFileSync(D+'indices.bin'),list=[]
for(const seg of d.batches){
 if(seg.mode!=='surface')continue
 const actor=seg.actor===undefined?null:d.actors[seg.actor]
 if(actor&&['beacon','rain','droid','camera','reader'].includes(actor.spec.type))continue
 list.push(raw.subarray(seg.first*4,(seg.first+seg.count)*4))
}
const geo=Buffer.concat(list)
writeFileSync(D+'static.bin',geo)
const count=24
const lamps=d.lamps
const floats=new Float32Array(lamps.length*16)
for(const [i,l] of lamps.entries()){
 const strength=({hazard:.54,alert:.91,standby:.26,work:.94,blink:.57} as Record<string,number>)[l.circuit]??1
 const v=cross(l.n,l.u)
 floats.set([...l.p,l.range,...mul(l.color,l.watts*strength),circuits.indexOf(l.circuit),...mul(l.u,l.size[0]),l.size[0],...mul(v,l.size[1]),l.size[1]],i*16)
 if(Math.abs(dot(l.u,l.n))>.001||len(v)<.999)throw Error('bad light basis '+i)
}
writeFileSync(D+'lamps.bin',floats)
const ids=new Uint16Array(24*4*25*count).fill(0xffff)
for(let j=0;j<ids.length/count;j++){
 const p:Vec=[(j%24)*2-22,Math.floor(j/24)%4*2,Math.floor(j/96)*2-25]
 const r=roomAt(p[0],p[2])
 const scores=lamps.map((lamp,i)=>{
  const v=sub(p,lamp.p)
  const distance=len(v),cos=dot(lamp.n,v)
  if(distance>lamp.range+2.5||cos<-2.5)return {score:0,i}
  const score=lamp.watts*(r===lamp.room?1:.39)*Math.min(1,(cos+2.5)/(distance+.4))/(.4+distance**2)
  return {score,i}
 }).filter(p=>p.score>0).sort((a,b)=>b.score-a.score).slice(0,count)
 ids.set(scores.map(v=>v.i),j*count)
}
writeFileSync(D+'groups.bin',ids)
// Diffuse response of every scan for indirect illumination. Keep chromatic bounce.
const mean=new Float32Array(SURFACE_CAPACITY*4).fill(1)
const used=new Set<number>()
const samples=readFileSync(D+'vertices.bin')
for(let j=15;j<samples.length;j+=d.stride)used.add(surfaceID(samples[j],samples[j+15]))
for(const [i,name] of sheets.entries()) {
 if(!used.has(sheetID(i)))continue
 const neutral=scans[name][3]
 const px=await sharp('public/materials/'+name+'.color.webp').resize(32,32).removeAlpha().raw().toBuffer()
 for(let c=0;c<3;c++){
  let v=0
  for(let k=c;k<px.length;k+=3)v+=(px[k]/255)**2.2
  mean[sheetID(i)*4+c]=neutral?1:v*3/px.length
 }
}
for(const [j,name] of plates.entries()){
 const file='public/plates/'+name+'.webp'
 if(!used.has(j+PRINT))continue
 const px=await sharp(file).resize(16,16).removeAlpha().raw().toBuffer()
 for(let c=0;c<3;c++){
  let v=0
  for(let k=c;k<px.length;k+=3)v+=(px[k]/255)**2.2
  mean[(j+PRINT)*4+c]=v*3/px.length
 }
}
writeFileSync(D+'reflectance.bin',mean)
console.log(geo.length/12,'occluding triangles,',d.lamps.length,'physical lights')
