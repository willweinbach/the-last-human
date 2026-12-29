import {createHash} from 'node:crypto'
import {createReadStream,createWriteStream,readFileSync,copyFileSync,mkdirSync,lstatSync,renameSync} from 'node:fs'
import {pipeline} from 'node:stream/promises'
import {execFileSync} from 'node:child_process'
import {dirname} from 'node:path'
const spec=JSON.parse(readFileSync('inventory.json','utf8'))
let links
try{links=JSON.parse(process.env.KESTREL_BUILD_MEDIA)}
catch{throw Error('Private game media missing or invalid')}
finally{delete process.env.KESTREL_BUILD_MEDIA}
async function hash(file){
 const h=createHash('sha256')
 for await(const part of createReadStream(file))h.update(part)
 return h.digest('hex')
}
async function download(name){
 for(let attempt=1;attempt<=3;attempt++){
  try{
   const url=new URL(links[name])
   if(url.origin!=='https://release-assets.githubusercontent.com')throw Error()
   const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(360000)})
   if(!r.ok){console.log(name,r.status);throw Error()}
   await pipeline(r.body,createWriteStream(name))
   if(await hash(name)!==spec.archives[name])throw Error()
   console.log('Verified',name)
   return
  }catch{console.log('Could not verify',name,'on attempt',attempt)}
 }
 throw Error('Release unavailable: '+name)
}
await Promise.all(Object.keys(spec.archives).map(download))
mkdirSync('media')
execFileSync('bash',['-o','pipefail','-c','cat game.tar.aa game.tar.ab | tar -xf - -C media'])
for(const file of ['opening.tar','runtime-02.tar','runtime-03.tar'])execFileSync('tar',['-xf',file,'-C','media'])
for(const [path,expected] of Object.entries(spec.public)){
 if(!/^[\w./-]+$/.test(path)||path.includes('..')||path.startsWith('/'))throw Error('Unexpected path')
 const src='media/public/'+path,dst='site-output/'+path
 if(!lstatSync(src).isFile()||await hash(src)!==expected)throw Error('Media mismatch: '+path)
 mkdirSync(dirname(dst),{recursive:true})
 renameSync(src,dst)
}
console.log('Game media verified:',Object.keys(spec.public).length)
