/** Trace the production texture, not the source used to brief a later shoot.
 * Hash correlation keeps progress builds honest while teams move assets
 * independently. The embedded source PNG is never reduced for this check. */
import {readFileSync,readdirSync,existsSync} from 'node:fs'
type Reference={id:string,sourceDigest:string,promptFile:string,width:number,height:number}
const current=new Map<string,Reference>(JSON.parse(readFileSync('design/native/verified.json','utf8')).certified.map((ref:Reference)=>[ref.id,ref]))
/** Native plates can replace a photograph without changing either the
 * original PNG or its certificate. Only a byte-identical proof qualifies. */
type Artwork=Omit<Reference,'promptFile'>&{file:string;renderer:string}
const press:Record<string,Artwork>=existsSync('design/native/press.json')?
 JSON.parse(readFileSync('design/native/press.json','utf8')):{}
export function productionSource(id:string){
 return Object.hasOwn(press,id)?press[id]:current.get(id)
}
export function sourceFile(id:string){
 const artwork=press[id]
 if(!artwork)return 'output/imagegen/'+id+'.png'
 const expected='output/press/'+id+'-'+artwork.sourceDigest.slice(0,16)+'.png'
 if(artwork.id!==id||artwork.renderer!=='tools/surfaces/press.ts'||artwork.file!==expected)throw Error('Wrong press record '+id)
 if(!existsSync(expected))throw Error('Create the missing artwork with node tools/surfaces/press.ts ('+id+')')
 return expected
}
const base=new Map<string,string>()
for(const file of readdirSync('design').filter(n=>n.endsWith('.jsonl'))){
 for(const line of readFileSync('design/'+file,'utf8').trim().split('\n').filter(Boolean))base.set(JSON.parse(line).out.slice(0,-4),file)
}
export function sourceReference(id:string,sourceDigest:string,width:number,height:number){
 const plate=press[id]
 if(plate){
  if(plate.sourceDigest!==sourceDigest||plate.width!==width||plate.height!==height||
     Math.min(width,height)!==2160||Math.max(width,height)!==3840)throw Error('Unverified artwork '+id)
  return {renderer:plate.renderer,width,height,sourceDigest,verified4K:true}
 }
 const ref=current.get(id),valid=ref?.sourceDigest===sourceDigest&&ref.width===width&&ref.height===height
 const promptFile=valid?ref.promptFile:base.get(id)
 if(!promptFile||(!valid&&process.env.STRICT))throw Error('Unverified source '+id)
 return {promptFile,width,height,sourceDigest,verified4K:valid}
}
