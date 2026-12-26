import {access} from 'node:fs/promises'
import {resolve} from 'node:path'
import {root} from './http.ts'
import {createGame} from './game.ts'
import {backend} from './bridge.ts'
import {readCredential} from './credential.ts'

async function run() {
 const args=process.argv.slice(2)
 const dev=args.includes('--dev')
 const at=args.indexOf('--port')
 const raw=at>=0?args[at+1]:args.find(x=>x.startsWith('--port='))?.slice(7)??process.env.PORT??'4177'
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
 const game=await createGame({port:Number(raw),dev,model:key?backend(key):undefined})
 console.log('The Last Human · '+game.url+' · '+(key?'Live radio available by player opt-in':'Local dialogue'))
 const close=()=>{void game.close().catch(()=>{process.exitCode=1})}
 process.once('SIGINT',close)
 process.once('SIGTERM',close)
}
run().catch((error:unknown)=>{
 console.error((error as NodeJS.ErrnoException)?.code==='EADDRINUSE'?
  'That local port is already in use. Choose another with --port.':
  'Unable to start the local game server.')
 process.exitCode=1
})
