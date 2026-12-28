import {existsSync,readFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import sharp from 'sharp'
import {sheets} from '../../shared/library.ts'
import {plates} from '../../shared/plates.ts'
import {sourceFile,sourceReference} from '../source-registry.ts'
import {treatment,type Name} from './maps.ts'
import {fit} from './relief.ts'
import {codec,count,layout,nativeH,nativeW,sheetCodec} from './tiles.ts'

export const dir='public/surfaces',index=join(dir,'manifest.json')
export const names:Name[]=[...sheets,...plates]
// Revise when the conversion math changes. A change to a sheet's material
// parameters, the container layout or the WebP codec already changes its hash.
export const recipe={revision:1,layout,codec,webp:sharp.versions.webp,proxy:1024}
export type Entry={portrait:boolean;hash:string;sourceDigest:string;outputDigest:string;bytes:number}
type Records=Partial<Record<Name,Entry>>
const sha=(content:Buffer|string)=>createHash('sha256').update(content).digest('hex')

export function selection(requested:string[]){
 for(const n of requested)if(!names.includes(n as Name))throw Error('Unknown material '+n)
 return requested.length?[...new Set(requested)] as Name[]:names
}
export function records():Records{
 if(!existsSync(index))return {}
 let cached
 try{cached=JSON.parse(readFileSync(index,'utf8'))}
 catch(error){if(error instanceof SyntaxError)return {};throw error}
 if(!cached?.entries||!Object.entries(layout).every(([k,v])=>cached[k]===v))return {}
 return Object.fromEntries(names.filter(name=>Object.hasOwn(cached.entries,name)).map(name=>[name,cached.entries[name]]))
}
export async function original(name:Name){
 const source=readFileSync(sourceFile(name))
 const {width,height,format}=await sharp(source).metadata()
 const portrait=height>width
 if(format!=='png'||(portrait?height:width)!==nativeW||(portrait?width:height)!==nativeH)throw Error('Expected native 4K PNG for '+name)
 const sourceDigest=sha(source)
 if(!sourceReference(name,sourceDigest,width,height).verified4K)throw Error('Uncertified source '+name)
 const t=treatment(name)
 // Only invalidate repeating finishes when the wrap correction changes.
 const hash=sha(JSON.stringify({recipe,t,sourceDigest,sheetCodec:t.sheet?{sheetCodec,fit}:undefined,edges:t.blend?2:undefined}))
 return {source,sourceDigest,width,height,portrait,t,hash}
}
export function matches(folder:string,previous:Entry|undefined,ref:Pick<Entry,'sourceDigest'|'hash'|'portrait'>,photo:boolean){
 if(!previous||previous.hash!==ref.hash||previous.sourceDigest!==ref.sourceDigest||previous.portrait!==ref.portrait)return false
 const digest=createHash('sha256')
 const files=Array.from({length:count},(_,i)=>i+'.bin')
 if(photo)files.push('base.webp')
 let bytes=0
 for(const file of files){
  const path=join(folder,file)
  if(!statSync(path,{throwIfNoEntry:false})?.isFile())return false
  const data=readFileSync(path)
  bytes+=data.length;digest.update(data)
 }
 return bytes===previous.bytes&&digest.digest('hex')===previous.outputDigest
}
