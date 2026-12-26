import {createServer,type IncomingMessage,type ServerResponse} from 'node:http'
import {randomBytes} from 'node:crypto'
import {resolve} from 'node:path'
import {WebSocketServer} from 'ws'
import {path,protocol,maxMessage} from '../shared/radio/wire.ts'
import {asset,devAllowed,headers,origin,pathname,publicAsset,reject,root} from './http.ts'
import {bridge,Budget,type Backend} from './bridge.ts'

export type GameOptions={
 port:number
 dev?:boolean
 dist?:string
 model?:Backend
 budget?:Budget
}
export async function createGame(options:GameOptions) {
 const {model,port}=options
 const dist=options.dist??resolve(root,'dist')
 // Vite's injected client opens a development WebSocket even with HMR off.
 // This unbound server receives only the upgrades accepted below. It never
 // opens a second network listener or bypasses our host and origin checks.
 const devSocket=options.dev?createServer():undefined
 const devPath='/__kestrel_dev'
 const vite=devSocket?await (await import('vite')).createServer({
  root, server:{port,host:'127.0.0.1',middlewareMode:true,hmr:false,ws:{server:devSocket,path:devPath},cors:false,forwardConsole:false},
  appType:'mpa', logLevel:'error',
 }):undefined
 const ws=new WebSocketServer({noServer:true,perMessageDeflate:false,maxPayload:maxMessage})
 const budget=options.budget??new Budget()
 const tokens=new Map<string,{origin:string,expires:number}>()
 function radio(req:IncomingMessage,res:ServerResponse,host:string) {
  // Requiring a non-simple, same-origin request rejects cross-site forms,
  // embedded media and unauthenticated WebSocket upgrades.
  if(req.method!=='GET'||req.headers['x-kestrel-radio']!==protocol||
     (req.headers.origin&&req.headers.origin!==host)||
     (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return reject(res,403)
  const online=Boolean(model && budget.available)
  let token:string|undefined
  if(online && req.headers['x-kestrel-connect']==='1'){
   const now=performance.now()
   for(const [id,record] of tokens)if(record.expires<now)tokens.delete(id)
   if(tokens.size>=64)return reject(res,429)
   token=randomBytes(24).toString('base64url')
   tokens.set(token,{origin:host,expires:now+15000})
  }
  res.setHeader('Content-Type','application/json; charset=utf-8')
  res.end(JSON.stringify({online,token}))
 }
 async function handle(req:IncomingMessage,res:ServerResponse) {
  const host=origin(req)
  if(!host)return reject(res,403)
  headers(res,host)
  if(req.method!=='GET'&&req.method!=='HEAD')return reject(res,405)
  if(req.url===path)return radio(req,res,host)
  const p=pathname(req.url)
  if(!p)return reject(res)
  if(!vite)return asset(req,res,dist,p)
  // Keep unversioned geometry, lighting and textures fresh during export.
  // The same reader serves production, including byte ranges for the film.
  if(publicAsset(p))return asset(req,res,vite.config.publicDir,p,true)
  if(!devAllowed(p))return reject(res)
  vite.middlewares(req,res,()=>reject(res))
 }
 const server=createServer({requestTimeout:12000,headersTimeout:6000,keepAliveTimeout:5000},(req,res)=>{
  void handle(req,res).catch(()=>reject(res))
 })
 server.maxConnections=96
 server.on('upgrade',(req,socket,head)=>{
  const host=origin(req)
  const tags=req.headers['sec-websocket-protocol']?.split(',').map(p=>p.trim())??[]
  if(devSocket && host && req.headers.origin===host && req.method==='GET' &&
     req.url?.split('?')[0]===devPath && tags.length===1 && ['vite-hmr','vite-ping'].includes(tags[0])){
   devSocket.emit('upgrade',req,socket,head)
   return
  }
  const token=tokens.get(tags[1])
  if(!host||!model||req.url!==path||req.method!=='GET'||req.headers.origin!==host||
   tags.length!==2||tags[0]!==protocol||!token||token.origin!==host||token.expires<performance.now()||ws.clients.size>=4){
   socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
   return
  }
  tokens.delete(tags[1])
  ws.handleUpgrade(req,socket,head,client=>bridge(client,model,budget))
 })
 try {
  await new Promise<void>((ok,fail)=>{
   server.once('error',fail)
   server.listen(port,'127.0.0.1',()=>{server.off('error',fail);ok()})
  })
 } catch(e) {
  ws.close()
  await vite?.close()
  throw e
 }
 const info=server.address()
 if(!info||typeof info==='string')throw new Error('Missing game address')
 return {
  url:'http://127.0.0.1:'+info.port,
  close:async()=>{
   tokens.clear()
   for(const client of ws.clients)client.terminate()
   ws.close()
   const closed=new Promise<void>(resolve=>server.close(()=>resolve()))
   server.closeAllConnections()
   await Promise.all([closed,vite?.close()])
  }
 }
}
