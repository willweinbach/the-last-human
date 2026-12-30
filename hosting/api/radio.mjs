import {join} from 'node:path'
import {waitUntil} from '@vercel/functions'
import {speechEngine} from '../engine.mjs'
import {service} from '../service.mjs'
import {gameOrigins} from '../access.mjs'

let handle
export default {
  fetch(request){
    handle??=service({
      live:!!process.env.OPENAI_API_KEY,secret:process.env.KESTREL_RADIO_SIGNING,
      origin:gameOrigins,defer:waitUntil,
      loadEngine:()=>speechEngine(join(process.cwd(),'runtime'))
    })
    return handle(request)
  }
}
