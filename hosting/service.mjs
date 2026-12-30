import {randomBytes} from 'node:crypto'
import {ttl,maxAge,cookie,address,mac,session,turnRequest,issueTurn,liveModel} from './access.mjs'
import {samples} from './engine.mjs'

const maxAudio=24*48000
const base={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
const fault=(status,reason)=>Response.json({reason},{status,headers:base})
const refuse=()=>fault(403,'invalid')
const cooldown=(ms,extra=base)=>({...extra,'Retry-After':String(Math.max(1,Math.ceil(ms/1000)))})
const limit=(ms,extra)=>Response.json({reason:'limit'},{status:429,headers:cooldown(ms,extra)})

async function bounded(req,cap){
  const reader=req.body?.getReader()
  if(!reader)return
  const chunks=[]
  let size=0
  while(true){
    const {value,done}=await reader.read()
    if(done)break
    if((size+=value.length)>cap){await reader.cancel();return}
    chunks.push(value)
  }
  return Buffer.concat(chunks,size)
}

// Session renewal protects credentials without metering play. Reject
// bursts of automated requests independently of total turns or audio.
export function service({engine,loadEngine,secret,origin,clock=Date.now,queueMs=6000,jobMs=10500,defer,live=false}){
  const sites=new Set(Array.isArray(origin)?origin:[origin])
  const windows=new Map()
  let running=0,warming=false
  // A single native recognizer and synthesizer may be shared by fluid
  // requests on a warm instance. Serialize each model independently.
  const tails={listen:Promise.resolve(),speak:Promise.resolve()}
  const stalled=new Set()
  function enqueue(kind,signal,work){
    // The caller may leave while queued or during native inference. Unblock
    // that caller immediately, but keep the model locked until the actual
    // task settles. A slow synthesis cannot take down recognition or a
    // prepared answer. Resume that queue when the native work returns.
    return new Promise((resolve,reject)=>{
      if(signal.aborted||stalled.has(kind))return resolve()
      let finished=false
      const leave=(value,error)=>{
        finished=true
        clearTimeout(wait)
        signal.removeEventListener('abort',cancel)
        if(error)reject(error)
        else resolve(value)
      }
      const cancel=()=>leave()
      const wait=setTimeout(cancel,queueMs)
      signal.addEventListener('abort',cancel,{once:true})
      tails[kind]=tails[kind].then(async()=>{
        if(finished||stalled.has(kind)){leave();return}
        clearTimeout(wait)
        const job=setTimeout(()=>{stalled.add(kind);leave()},jobMs)
        try{leave(await work())}
        catch(error){leave(undefined,error)}
        finally{clearTimeout(job);stalled.delete(kind)}
      })
    })
  }
  function blocked(key,max,now){
    const w=windows.get(key)
    return w&&w.count>=max&&w.until>now?w.until-now:0
  }
  function admit(key,max,period,now){
    const previous=windows.get(key)
    if(previous&&previous.until>now)return ++previous.count<=max
    if(windows.size>=16384){
      for(const [k,v] of windows)if(v.until<=now)windows.delete(k)
      if(windows.size>=16384)return false
    }
    windows.set(key,{count:1,until:now+period})
    return true
  }
  function headers(s,ip,now){
    const data=[s.until,s.id].join('.')
    return {...base,'Set-Cookie':cookie+'='+data+'.'+mac(secret,ip+' '+data)+'; Max-Age='+Math.ceil((s.until-now)/1000)+'; Path=/; Secure; HttpOnly; SameSite=Strict'}
  }
  // Live probes and tickets need no native model, recordings or index.
  // Keep this worker's admission counters even if backup loading fails.
  function prepareBackup(){
    if(!loadEngine)return
    try{engine=loadEngine()}catch{console.error('Radio runtime unavailable')}
    if(live||engine?.ready)loadEngine=undefined
  }
  return async req=>{
    const now=clock(),url=new URL(req.url),h=req.headers
    if(!sites.has(url.origin)||url.search||h.has('origin')&&h.get('origin')!==url.origin||
      h.has('sec-fetch-site')&&!['same-origin','none'].includes(h.get('sec-fetch-site')))return refuse()
    const probe=req.method==='GET'
    if(!probe&&req.method!=='POST')return fault(405,'invalid')
    if(!live)prepareBackup()
    if(!secret||secret.length<40||!live&&!engine?.ready)return probe?Response.json({online:false},{headers:base}):fault(503,'offline')
    if(probe&&!live&&stalled.has('listen'))return Response.json({online:false},{headers:cooldown(10000)})
    const capability={online:true,transport:'speech-v1'}
    if(probe&&!h.has('x-kestrel-radio'))return Response.json(capability,{headers:base})
    if(h.get('x-kestrel-radio')!=='kestrel.radio.1'||!probe&&h.get('origin')!==url.origin)return refuse()
    const ip=address(secret,h,url.origin)
    let s=session(secret,h,ip,now)
    const retry=s?blocked(s.id,20,now):blocked('issue'+ip,256,now)
    if(retry)return probe?Response.json({online:false,reason:'limit'},{headers:cooldown(retry)}):limit(retry)
    if(probe){
      if(!s){
        if(!admit('issue'+ip,256,10_000,now))return limit(10_000)
        s={until:now+ttl,id:randomBytes(12).toString('hex')}
      }
      // After the first admitted game probe only, load the recognizer
      // without opening a mic, decoding audio or delaying the response.
      // A failed warm-up leaves normal lazy initialization available.
      if(!live&&!warming&&engine.warm&&defer){
        warming=true
        const warm=new Promise(resolve=>setImmediate(resolve)).then(()=>
          enqueue('listen',new AbortController().signal,()=>engine.warm())).catch(()=>{})
        defer(warm)
      }
      return Response.json(live?{...capability,live:liveModel}:capability,{headers:headers(s,ip,now)})
    }
    if(!s)return fault(401,'offline')
    const format=h.get('content-type')
    const mic=format==='application/octet-stream'
    if(!mic&&format!=='application/json'||h.has('content-encoding'))return fault(415,'invalid')
    const cap=mic?maxAudio:1024
    if(Number(h.get('content-length'))>cap)return fault(413,'length')
    if(!admit(s.id,20,10_000,now))return limit(10_000)
    const ticket=h.has('x-kestrel-live')
    if(ticket){
      if(!live||mic||h.get('x-kestrel-live')!=='1'||h.get('sec-fetch-site')!=='same-origin')return refuse()
    }else{
      if(live)prepareBackup()
      if(!engine?.ready)return fault(503,'offline')
      if(running>=8)return fault(503,'busy')
      running++
    }
    try{
      const raw=await bounded(req,cap)
      if(!raw)return fault(413,'length')
      if(ticket){
        let turn
        try{turn=JSON.parse(raw)}catch{return fault(400,'invalid')}
        if(!turnRequest(turn)||req.signal.aborted)return fault(400,'invalid')
        // A hold can straddle expiry. Keep the same session for an
        // in-flight turn and refresh its cookie before signing the grant.
        if(s.until-now<maxAge)s.until=now+ttl
        const grant={ticket:issueTurn(secret,ip,s,turn,now)}
        if(turn.kind==='voice'){
          if(turn.bytes)grant.encoding='delta16-v1'
          else grant.stream=true
        }
        return Response.json(grant,{headers:headers(s,ip,now)})
      }
      if(mic){
        if(raw.length%2||raw.length<4800)return fault(400,'silent')
        const speech=samples(raw)
        const words=speech?await enqueue('listen',req.signal,()=>engine.listen(speech,req.signal)):''
        if(words===undefined)return fault(503,'busy')
        if(words===null)return fault(422,'incomplete')
        if(words.length>500)return fault(413,'length')
        if(!words||!/[\p{L}\p{N}]/u.test(words))return Response.json({reason:'silent'},{status:422,headers:headers(s,ip,now)})
        return Response.json({words},{headers:headers(s,ip,now)})
      }
      let data
      try{data=JSON.parse(raw)}catch{return fault(400,'invalid')}
      if(!['ada','atlas','eve'].includes(data?.actor)||!Array.isArray(data.keys)||!data.keys.length||data.keys.length>10||
        Object.keys(data).length!==2||data.keys.some(k=>typeof k!=='string'||!/^[a-f0-9]{32}$/.test(k)))return fault(400,'invalid')
      const parts=data.keys.map(engine.sentence)
      if(parts.some(x=>!x)||parts.join(' ').length>320)return new Response(null,{status:204,headers:headers(s,ip,now)})
      if(req.signal.aborted)return fault(400,'invalid')
      const line=parts.join(' ')
      const pcm=await engine.prepared?.(data.actor,line,data.keys)??await enqueue('speak',req.signal,()=>engine.speak(data.actor,line))
      if(!pcm)return fault(503,'busy')
      if(!pcm.length||pcm.length>960000)return new Response(null,{status:204,headers:headers(s,ip,now)})
      return new Response(pcm,{headers:{...headers(s,ip,now),'Content-Type':'application/octet-stream'}})
    }catch{return fault(503,'unavailable')}
    finally{if(!ticket)running--}
  }
}
