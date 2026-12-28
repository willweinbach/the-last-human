import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import sharp from 'sharp'
import {sourceFile,sourceReference} from './source-registry.ts'
import {plates} from '../shared/plates.ts'
mkdirSync('public/plates',{recursive:true})
const prompts=new Map<string,string>()
for(const f of readdirSync('design').filter(f=>f.endsWith('.jsonl'))){
 for(const row of readFileSync('design/'+f,'utf8').trim().split('\n'))prompts.set(JSON.parse(row).out,f)
}
const records=[]
const previous=existsSync('design/plates.json')?JSON.parse(readFileSync('design/plates.json','utf8')).plates:[]
for(const name of plates){
 const out=name+'.png',file=sourceFile(name)
 if(!existsSync(file)&&process.env.PARTIAL)continue
 const promptFile=prompts.get(out)
 if(!promptFile)throw Error('Unmapped architectural plate '+name)
 const data=readFileSync(file)
 const sourceDigest=createHash('sha256').update(data).digest('hex')
 const path='public/plates/'+name+'.webp'
 const found=previous.find((a:{id:string,sourceDigest:string})=>a.id===name&&a.sourceDigest===sourceDigest)
 if(found&&!process.env.FORCE&&existsSync(path)&&readFileSync(path).byteLength===found.bytes){
  records.push({...found,...sourceReference(name,sourceDigest,found.width,found.height)});continue
 }
 const {width,height}=await sharp(data).metadata()
 const obj=await sharp(data).removeAlpha().webp({quality:96,effort:4,smartSubsample:true}).toFile(path)
 records.push({id:name,...sourceReference(name,sourceDigest,width,height),bytes:obj.size})
}
console.log('Photographed components',records.length,Math.round(records.reduce((acc,r)=>acc+r.bytes,0)/1000),'kB')
writeFileSync('design/plates.json',JSON.stringify({model:'gpt-image-2.6-sunburst',artwork:'See renderer on individually printed records',plates:records},null,2))
