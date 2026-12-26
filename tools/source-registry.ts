/** Trace the production texture, not the source used to brief a later shoot.
 * Hash correlation keeps progress builds honest while teams move assets
 * independently. The embedded source PNG is never reduced for this check. */
import {readFileSync,readdirSync} from 'node:fs'
type Reference={id:string,sourceDigest:string,promptFile:string,width:number,height:number}
const current=new Map<string,Reference>(JSON.parse(readFileSync('design/native/verified.json','utf8')).certified.map((ref:Reference)=>[ref.id,ref]))
const base=new Map<string,string>()
for(const file of readdirSync('design').filter(n=>n.endsWith('.jsonl'))){
 for(const line of readFileSync('design/'+file,'utf8').trim().split('\n').filter(Boolean))base.set(JSON.parse(line).out.slice(0,-4),file)
}
export function sourceReference(id:string,sourceDigest:string,width:number,height:number){
 const ref=current.get(id),valid=ref?.sourceDigest===sourceDigest&&ref.width===width&&ref.height===height
 const promptFile=valid?ref.promptFile:base.get(id)
 if(!promptFile||(!valid&&process.env.STRICT))throw Error('Unverified source '+id)
 return {promptFile,width,height,sourceDigest,verified4K:valid}
}
