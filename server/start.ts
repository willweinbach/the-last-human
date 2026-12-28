import {access} from 'node:fs/promises'
import {resolve} from 'node:path'
import {execFile} from 'node:child_process'
import {root} from './http.ts'
import {createGame} from './game.ts'
import {backend} from './bridge.ts'
import {readCredential} from './credential.ts'
import {openFnKey} from './fn-key.ts'
import {localTranscriber} from './on-device.ts'

async function run() {
 const args=process.argv.slice(2)
 const dev=args.includes('--dev')
 const landing=args.includes('--landing')
 const at=args.indexOf('--port')
 const raw=at>=0?args[at+1]:args.find(x=>x.startsWith('--port='))?.slice(7)??process.env.PORT??(landing?'5173':'4177')
 if(!raw||!/^\d{1,5}$/.test(raw)||Number(raw)>65535) {
  console.error('Use --port followed by a number from 0 to 65535.')
  process.exitCode=1
  return
 }
 if(!dev) {
  try {await access(resolve(root,'dist/index.html'))}
  catch {
   console.error('Run npm run build before starting a production copy.')
   process.exitCode=1
   return
  }
 }
 const key=args.includes('--offline')?undefined:readCredential()
 const desktop=args.includes('--desktop')
 const start=(port:number)=>createGame({port,dev,landing,model:key?backend(key,localTranscriber()):undefined,fnKey:openFnKey})
 const game=await start(Number(raw)).catch((error:NodeJS.ErrnoException)=>{
  // A second double-click must only open an address we just bound ourselves.
  if(desktop&&error.code==='EADDRINUSE'&&Number(raw)>0)return start(0)
  throw error
 })
 console.log('The Last Human · '+game.url+' · '+(key?'Live radio ready':'Local dialogue'))
 const close=()=>{void game.close().catch(()=>{process.exitCode=1})}
 process.once('SIGINT',close)
 process.once('SIGTERM',close)
 if(desktop&&process.platform==='darwin'&&!args.includes('--no-open')){
  execFile('/usr/bin/open',[game.url+'/'],error=>{
   if(error)console.log('Open the address above in your browser.')
  })
 }
}
run().catch((error:unknown)=>{
 console.error((error as NodeJS.ErrnoException)?.code==='EADDRINUSE'?
  'That local port is already in use. Choose another with --port.':
  'Unable to start the local game server.')
 process.exitCode=1
})
