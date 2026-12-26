/** A single writer keeps the index and published page sets in lockstep.
 * Readers can continue using the resident texture throughout an update. */
import {existsSync,linkSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {dir} from './registry.ts'

export function acquire(){
 mkdirSync(dir,{recursive:true})
 const lock=join('tools','surfaces','.bake.pid')
 mkdirSync(join('tools','surfaces'),{recursive:true})
 const mine=String(process.pid)
 // An interrupted write cannot leave an empty lease. The link claims the
 // name exclusively only after a complete identifier is available.
 const create=()=>{
  const tmp=lock+'.'+mine
  try{writeFileSync(tmp,mine);linkSync(tmp,lock)}
  finally{rmSync(tmp,{force:true})}
 }
 try{create()}catch(e){
  if((e as NodeJS.ErrnoException).code!=='EEXIST')throw e
  const pid=Number(readFileSync(lock,'utf8'))
  if(!Number.isSafeInteger(pid)||pid<1)throw Error('Invalid surface writer lock')
  try{
   process.kill(pid,0) // liveness only
   throw Error('Another surface writer is running')
  }catch(check){
   if((check as NodeJS.ErrnoException).code!=='ESRCH')throw check
  }
  if(readFileSync(lock,'utf8')!==String(pid))throw Error('Surface writer changed')
  rmSync(lock);create()
 }
 return ()=>{if(existsSync(lock)&&readFileSync(lock,'utf8')===mine)rmSync(lock)}
}
export function atomic(dest:string,bytes:string|Buffer){
 // The writer lease allows deterministic temporary names. A restart reuses
 // a file left by a forced stop without ever serving it under the final URL.
 const part=dest+'.part'
 try{writeFileSync(part,bytes);renameSync(part,dest)}
 finally{rmSync(part,{force:true})}
}
