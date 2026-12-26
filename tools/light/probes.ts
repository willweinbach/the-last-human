import {surfaceID,sheetIndex,SURFACE_CAPACITY,isPrint,isSheet} from '../../shared/surface-id.ts'
import {readFileSync,writeFileSync} from 'node:fs'
import {plates,PRINT} from '../../shared/plates.ts'
import {probes,edge,span,columns,pad} from '../../shared/probe.ts'
import {sheets,scans as library} from '../../shared/library.ts'
import {DISPLAY,AMBIENT,LETTERS,SKY,ACTOR,type LevelIndex} from '../../shared/level.ts'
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
const used=new Set<number>()
const v=readFileSync(path+'vertices.bin')
for(let j=15;j<v.length;j+=data.stride)used.add(surfaceID(v[j],v[j+15]))
const scans=Array.from({length:SURFACE_CAPACITY},(_,i)=>{
 if(!used.has(i))return null
 if(isPrint(i))return 'public/plates/'+plates[i-PRINT]+'.webp'
 if(isSheet(i))return root+sheets[sheetIndex(i)]+'.color.webp'
 if(i===ACTOR)return 'public/instruments/studio.webp'
 if(i===LETTERS)return path+'type.png'
 if(i===DISPLAY||i===AMBIENT)return path+'displays-'+(i===DISPLAY?0:1)+'.png'
 if(i===SKY)return root+'forest.sky.webp'
 return null
})
let off=SURFACE_CAPACITY*16
const cols=new Uint32Array(SURFACE_CAPACITY*4)
const maps:Buffer[]=[]
for(const [i,file]of scans.entries()){
 if(!file||!used.has(i))continue
 const size=i===LETTERS?2048:isPrint(i)?512:isSheet(i)?256:1024
 const v=await sharp(file).resize(size,size,{fit:'fill'}).ensureAlpha(1).raw().toBuffer()
 const neutral=isSheet(i)?sheets[sheetIndex(i)]:null
 cols.set([off/4,size,+(neutral&&isNeutral.has(neutral)||false),0],4*i)
 off+=v.length
 maps.push(v)
}
writeFileSync(path+'samples.bin',Buffer.concat([Buffer.from(cols.buffer),...maps]))
console.log('Specular field',list.length,'locations',Math.round(width*height/1e5)*.1,'megapixels.')
