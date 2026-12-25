import {readFileSync,writeFileSync} from 'node:fs'
import {probes,edge,span,columns,pad} from '../../shared/probe.ts'
import {sheets,scans as library} from '../../shared/library.ts'
import {DISPLAY,AMBIENT,LETTERS,SKY,type LevelIndex} from '../../shared/level.ts'
import sharp from 'sharp'
const path='.local/site/'
const data:LevelIndex=JSON.parse(readFileSync(path+'site.json','utf8'))
const {width,height,list}=probes(data.solids)
const header=new Float32Array([width,height,edge,pad,list.length,columns,span,0,...list.flatMap(p=>[...p,0])])
writeFileSync(path+'probes.bin',header)
const idx=readFileSync(path+'indices.bin')
const solid=readFileSync(path+'static.bin')
const stamps=data.batches.filter(b=>b.mode==='decal'||b.mode==='void').map(b=>idx.subarray(b.first*4,(b.first+b.count)*4))
writeFileSync(path+'specular.bin',Buffer.concat([solid,...stamps]))
const root='public/materials/'
const isNeutral=new Set<string>(sheets.filter(n=>library[n][3]))
const scans=Array.from({length:128},(_,i)=>i===LETTERS?path+'type.png':i===DISPLAY||i===AMBIENT?path+'displays-'+(i===DISPLAY?0:1)+'.png':i===SKY?root+'forest.sky.webp':sheets[i-1]?root+sheets[i-1]+'.color.webp':null)
let off=128*16
const cols=new Uint32Array(128*4)
const maps:Buffer[]=[]
for(const [i,file]of scans.entries()){
 if(!file)continue
 const size=i===LETTERS?2048:i>=DISPLAY?1024:256
 const v=await sharp(file).resize(size,size,{fit:'fill'}).ensureAlpha(1).raw().toBuffer()
 const neutral=data.schema.split(',')[i-1]
 cols.set([off/4,size,+(neutral&&isNeutral.has(neutral)||false),0],4*i)
 off+=v.length
 maps.push(v)
}
writeFileSync(path+'samples.bin',Buffer.concat([Buffer.from(cols.buffer),...maps]))
console.log('Specular field',list.length,'locations',Math.round(width*height/1e5)*.1,'megapixels.')
