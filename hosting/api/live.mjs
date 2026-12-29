import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {liveBackend,liveServer} from '../socket.mjs'

const key=process.env.OPENAI_API_KEY
const lines=JSON.parse(readFileSync(join(process.cwd(),'runtime/lines.json'),'utf8'))
export default liveServer({
  origin:'https://the-last-human-sage.vercel.app',
  secret:process.env.KESTREL_RADIO_SIGNING,
  model:key?liveBackend(key):undefined,
  lines:new Set(Object.values(lines))
})
