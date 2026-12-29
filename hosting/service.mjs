import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'
import {samples} from './engine.mjs'

const ttl=15*60_000, cookie='__Host-kestrel', maxAudio=24*48000
const base={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
const fault=(status,reason)=>Response.json({reason},{status,headers:base})
const refuse=()=>fault(403,'invalid')
const maxCalls=160,maxMs=360000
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

// An expiring, signed counter travels in a host-only cookie across cold
// starts. The per-instance windows also bound churn and concurrent replay.
// They are not a distributed usage ledger. There is no metered provider.
export function service({engine,secret,origin,clock=Date.now,queueMs=6000,jobMs=10500,defer}){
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
    if(windows.size>=4096){
      for(const [k,v] of windows)if(v.until<=now)windows.delete(k)
      if(windows.size>=4096)return false
    }
    windows.set(key,{count:1,until:now+period})
    return true
  }
  const mac=text=>createHmac('sha256',secret).update(text).digest('base64url')
  function read(req,ip,now){
    const token=req.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith(cookie+'='))?.slice(cookie.length+1)
    if(!token||!/^\d{13}\.\w{24}\.\d{1,3}\.\d{1,7}\.[\w-]{43}$/.test(token))return
    const [until,id,calls,ms,sig]=token.split('.')
    if(+until<=now||+until>now+ttl||!timingSafeEqual(Buffer.from(sig),Buffer.from(mac(ip+' '+token.slice(0,-44)))))return
    return {until:+until,id,calls:+calls,ms:+ms}
  }
  function headers(s,ip,now){
    const data=[s.until,s.id,s.calls,s.ms].join('.')
    return {...base,'Set-Cookie':cookie+'='+data+'.'+mac(ip+' '+data)+'; Max-Age='+Math.ceil((s.until-now)/1000)+'; Path=/; Secure; HttpOnly; SameSite=Strict'}
  }
  return async req=>{
    const now=clock(),url=new URL(req.url),h=req.headers
    if(url.origin!==origin||url.search||h.get('origin')&&h.get('origin')!==origin||
      h.has('sec-fetch-site')&&!['same-origin','none'].includes(h.get('sec-fetch-site')))return refuse()
    const probe=req.method==='GET'
    if(!probe&&req.method!=='POST')return fault(405,'invalid')
    if(!secret||secret.length<40||!engine?.ready)return probe?Response.json({online:false},{headers:base}):fault(503,'offline')
    if(probe&&stalled.has('listen'))return Response.json({online:false},{headers:cooldown(10000)})
    const capability={online:true,transport:'speech-v1'}
    if(probe&&!h.has('x-kestrel-radio'))return Response.json(capability,{headers:base})
    if(h.get('x-kestrel-radio')!=='kestrel.radio.1'||!probe&&h.get('origin')!==origin)return refuse()
    const ip=mac((h.get('x-vercel-forwarded-for')||h.get('x-forwarded-for')||'unknown').split(',')[0].trim())
    let s=read(req,ip,now)
    const retry=Math.max(blocked(ip,40,now),blocked('total',180,now),
      s?blocked(s.id,maxCalls,now):blocked('issue'+ip,8,now),
      s&&(s.calls>=maxCalls||s.ms>=maxMs)?s.until-now:0)
    if(retry)return probe?Response.json({online:false,reason:'limit'},{headers:cooldown(retry)}):limit(retry)
    if(probe){
      if(!s){
        if(!admit('issue'+ip,8,60_000,now))return limit(60_000)
        s={until:now+ttl,id:randomBytes(12).toString('hex'),calls:0,ms:0}
      }
      // After the first admitted game probe only, load the recognizer
      // without opening a mic, decoding audio or delaying the response.
      // A failed warm-up leaves normal lazy initialization available.
      if(!warming&&engine.warm&&defer){
        warming=true
        const warm=new Promise(resolve=>setImmediate(resolve)).then(()=>
          enqueue('listen',new AbortController().signal,()=>engine.warm())).catch(()=>{})
        defer(warm)
      }
      return Response.json(capability,{headers:headers(s,ip,now)})
    }
    if(!s)return fault(401,'offline')
    const format=h.get('content-type')
    const mic=format==='application/octet-stream'
    if(!mic&&format!=='application/json'||h.has('content-encoding'))return fault(415,'invalid')
    const cap=mic?maxAudio:1024
    if(Number(h.get('content-length'))>cap)return fault(413,'length')
    if(!admit(ip,40,60_000,now)||!admit(s.id,maxCalls,ttl,now)||!admit('total',180,60_000,now))return limit(60_000)
    if(running>=8)return fault(503,'busy')
    running++
    try{
      const raw=await bounded(req,cap)
      if(!raw)return fault(413,'length')
      s.calls++
      if(mic){
        if(raw.length%2||raw.length<4800)return fault(400,'silent')
        s.ms+=Math.ceil(raw.length/48)
        if(s.ms>maxMs)return limit(s.until-now,headers(s,ip,now))
        const speech=samples(raw)
        const words=speech?await enqueue('listen',req.signal,()=>engine.listen(speech)):''
        if(words===undefined)return fault(503,'busy')
        if(!words||words.length>500||!/[\p{L}\p{N}]/u.test(words))return Response.json({reason:'silent'},{status:422,headers:headers(s,ip,now)})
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
    finally{running--}
  }
}
