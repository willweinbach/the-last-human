import {join} from 'node:path'
import {waitUntil} from '@vercel/functions'
import {speechEngine} from '../engine.mjs'
import {service} from '../service.mjs'

let handle
export default {
  fetch(request){
    if(!handle){
      let engine
      try{engine=speechEngine(join(process.cwd(),'runtime'))}catch{console.error('Radio runtime unavailable')}
      const candidate=service({engine,live:!!process.env.OPENAI_API_KEY,secret:process.env.KESTREL_RADIO_SIGNING,origin:'https://the-last-human-sage.vercel.app',defer:waitUntil})
      if(engine?.ready)handle=candidate
      return candidate(request)
    }
    return handle(request)
  }
}
