// Start the loopback server without loading editor tools or storing a key.
import {access} from 'node:fs/promises'
import {parseArgs} from 'node:util'

const stop = message => {console.error(message); process.exitCode=1}
async function main(){
  if(Number(process.versions.node.split('.')[0])<24)return stop('Install Node.js 24 or later to start The Last Human.')
  let args
  try{
    args=parseArgs({options:{port:{type:'string'},'radio-env':{type:'boolean'}}}).values
  }catch{return stop('Use node play.mjs [--port 0] [--radio-env].')}
  const port=args.port??'4177'
  if(!/^\d{1,5}$/.test(port)||Number(port)>65535)return stop('Use a port between 0 and 65535.')
  const key=args['radio-env']?process.env.OPENAI_API_KEY?.trim():undefined
  delete process.env.OPENAI_API_KEY
  if(args['radio-env']&&!key)return stop('Live radio needs OPENAI_API_KEY in this process. To play offline, use node play.mjs.')
  await access(new URL('./dist/index.html',import.meta.url))
  // Keep WebSocket dependencies portable, even under a parent npm project.
  process.env.WS_NO_BUFFER_UTIL=process.env.WS_NO_UTF_8_VALIDATE='1'
  const {createGame}=await import('./server/game.ts')
  const model=key?(await import('./server/bridge.ts')).backend(key):undefined
  const start=port=>createGame({port,model})
  const game=await start(Number(port)).catch(error=>{
    if(args.port===undefined&&error.code==='EADDRINUSE')return start(0)
    throw error
  })
  const close=()=>{void game.close().catch(()=>{process.exitCode=1})}
  process.once('SIGINT',close)
  process.once('SIGTERM',close)
  console.log('Open '+game.url+'/ in a desktop browser.')
  console.log(model?'Live radio is available if enabled in game. API charges may apply.':'Offline dialogue. No microphone or account needed.')
  console.log('Leave this window open. Press Control-C here to stop the game.')
}
main().catch(error=>stop(error?.code==='EADDRINUSE'?
  'Port occupied. Try node play.mjs --port 0.':
  'The game could not start. Unpack the complete folder and use Node.js 24 or later.'))
