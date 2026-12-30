import {createServer} from 'node:http'
import {WebSocketServer} from 'ws'
import {bridge} from '../server/bridge.ts'
import {Live} from '../server/live.ts'
import {phrases} from '../shared/radio/phrases.ts'
import {hostedStreamMs,hostedTurnMs,protocol} from '../shared/radio/wire.ts'
import {readTurn} from './access.mjs'

// A public socket must never reach the loopback text interpreter, select
// another model or resend an uncertain player turn. A confirmed decision
// may get its own non-capturing performance of the approved script.
export function liveBackend(key){
  const start=(scene,voice,hooks,mode)=>Live.connect(key,scene,voice,hooks,mode)
  return {
    live:(scene,capturing,hooks)=>start(scene,capturing,hooks,false),
    voice:(scene,hooks)=>start(scene,true,hooks,true),
    message:(scene,line,hooks)=>start(scene,false,hooks,line),
  }
}

export function liveServer({origin,secret,model,lines,clock=Date.now}){
  const sites=new Set(Array.isArray(origin)?origin:[origin])
  const wss=new WebSocketServer({noServer:true,clientTracking:false,perMessageDeflate:false,
    maxPayload:24*48000,handleProtocols:set=>set.has(protocol)&&protocol})
  const seen=new Map(),active=new Set()
  const authored=line=>phrases(line).every(part=>lines.has(part))
  const server=createServer((req,res)=>{
    res.writeHead(426,{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
    res.end()
  })
  let sweepAt=0
  server.on('upgrade',(req,socket,head)=>{
    socket.on('error',()=>socket.destroy())
    const refuse=()=>socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
    try{
      const h=new Headers(req.headers),site=h.get('origin')
      if(!model||req.method!=='GET'||req.url!=='/api/live'||!sites.has(site)||
        h.get('host')!==new URL(site).host||h.has('sec-fetch-site')&&h.get('sec-fetch-site')!=='same-origin')return refuse()
      const offered=h.get('sec-websocket-protocol')?.split(/,\s*/)
      if(offered?.length!==2||offered[0]!==protocol)return refuse()
      const now=clock(),grant=readTurn(secret,h,offered[1],now)
      if(!grant)return refuse()
      // The ticket itself is expiry checked on every upgrade. Reclaim
      // expired replay entries once per second, outside the common path.
      if(now>=sweepAt){
        for(const [nonce,until] of seen)if(until<=now)seen.delete(nonce)
        sweepAt=now+1000
      }
      // Each player can talk throughout any number of shifts. Only a
      // replay or an overlapping turn on that same session is rejected.
      if(seen.has(grant.nonce)||active.has(grant.id))return refuse()
      seen.set(grant.nonce,grant.until)
      wss.handleUpgrade(req,socket,head,ws=>{
        active.add(grant.id)
        const limit=grant.kind==='voice'&&!grant.bytes?hostedStreamMs:hostedTurnMs(grant.bytes)
        const timer=setTimeout(()=>ws.terminate(),limit)
        ws.once('close',()=>clearTimeout(timer))
        // The next hold can start as soon as the client hears "done".
        // Bridge cleanup runs once, including on disconnect. A late close
        // acknowledgement must not clear a newer turn's slot.
        bridge(ws,model,undefined,{...grant,authored,release:()=>active.delete(grant.id)})
      })
    }catch{socket.destroy()}
  })
  return server
}
