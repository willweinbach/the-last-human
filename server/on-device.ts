import {execFile} from 'node:child_process'
import {accessSync,constants} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {maxLine} from '../shared/radio/wire.ts'

export type Transcribe=(pcm:Buffer,signal:AbortSignal)=>Promise<string|undefined>

// Optional, like the Fn key helper. Only the server can select the program.
// Audio and the final line travel over private pipes, never argv or a file.
export function localTranscriber():Transcribe|undefined {
 if(process.platform!=='darwin')return
 const path=fileURLToPath(new URL('../.local/bin/radio-transcript',import.meta.url))
 try{accessSync(path,constants.X_OK)}catch{return}
 return (pcm,signal)=>new Promise(resolve=>{
  if(signal.aborted){resolve(undefined);return}
  const child=execFile(path,[],{signal,timeout:2300,maxBuffer:4096,encoding:'utf8'},(error,stdout)=>{
   const line=stdout.trim()
   resolve(!error&&!signal.aborted&&line.length<=maxLine&&/[\p{L}\p{N}]/u.test(line)?line:undefined)
  })
  child.stdin?.on('error',()=>child.kill())
  child.stdin?.end(pcm)
 })
}
