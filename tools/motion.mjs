/** Frame-time study with no screenshots, waits on texture sharpening, or sleeps
 * in the hot loop. March into each room with the same door and collision code as
 * in play. The stress sweep matches scout.mjs and runs at intentionally high speed.
 *
 * PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/playwright" node tools/motion.mjs
 */
import {chromium,webkit} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {locations} from '../shared/site.ts'
const env=process.env,engine=env.ENGINE||'chromium',W=Number(env.WIDTH||1920),H=Number(env.HEIGHT||1080),quality=env.Q||'high'
const origin=env.ORIGIN||'http://127.0.0.1:4491'
const dest=env.DIR||'.local/motion/'+(env.TAG||'profile')+'-'+engine
const paths=process.argv.slice(2)
const variants=(env.COMPARE||'play').split(',')
const routes={
 spine:[0,11.59,0,0,8.3],ops:[0,-11.02,0,0,2.56],staff:[-1.04,6.6,-.5,0,2.87],
 archive:[-1.18,-6.6,-.5,0,3.62],compute:[1.18,-6.6,.5,0,3.62],
 plant:[1.18,6.6,.5,0,2.79],lobby:[0,11.47,1,0,2.06]
}
const report={engine,quality,W,H,variants,error:[],warnings:[],start:Date.now(),walks:{}}
mkdirSync(dest,{recursive:true})
const save=()=>writeFileSync(dest+'/motion.json',JSON.stringify(report,null,1))
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:'chromium',args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']}:{} })
try{
 const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
 page.on('pageerror',e=>report.error.push(e.message))
 page.on('console',m=>{if(['warning','error'].includes(m.type()))report.warnings.push(m.text().slice(0,250))})
 await page.goto(origin+'/lab.html?still&q='+quality+(env.EXTRA||''))
 await page.waitForFunction(()=>document.title.startsWith('Scout '),undefined,{timeout:90000})
 if((await page.title()).endsWith('error'))throw Error(await page.locator('output').textContent())
 report.startup=Date.now()-report.start
 report.graphics=await page.evaluate(()=>({metrics:lab.metrics,play:{...lab.camera.options},manifest:lab.camera.level.manifest}))
 console.log('Device',report.graphics.metrics.renderer,'quality',quality,report.graphics.manifest,'load',report.startup+'ms')
 for(const k of paths.length?paths:['stress',...locations])for(const variant of variants){
  const label=k+'-'+variant
  const stress=k==='stress'
  if(!stress&&!routes[k])throw Error('Unknown route '+k)
  const frames=Number(stress?env.SWEEP||180:env.FRAMES||126)
  const results=await page.evaluate(async opts=>{
   const {k,variant,frames,stress,route,width,height,settings,shaderTimer}=opts
   const l=window.lab,c=l.camera,w=l.w,gl=l.gl,commands=variant.split('+')
   const changes={}
   // Diagnostics are opt-in and local to this page.
   for(const pick of commands){
    if(pick==='flat')changes.mirror=false
    else if(pick==='base')changes.pages=false
    else if(pick==='no-msaa')changes.aa=0
    else if(pick==='msaa2')changes.aa=2
    else if(pick==='indirect')changes.gloss=0
    else if(pick!=='play')throw Error('Unknown switch '+pick)
   }
   const aa=c.options.aa
   Object.assign(c.options,settings,changes)
   if(aa!==c.options.aa){c.w=0;c.resize(width,height)}
   const pageTrace=opts.pageTrace?{events:[],demand:0,resident:0,blended:0,complete:0,requested:0}:undefined
   let lastProbe=-1
   const metrics=[],next=()=>new Promise(r=>requestAnimationFrame(r))
   const ext=shaderTimer&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
   const clock=[],time=[]
   const [X,Z,a,p,s]=route||[0,11.612,0,0,3]
   const yaw=Math.PI*a
   w.set(X,Z,yaw,p)
   if(!stress&&!w.clear(X,Z))throw Error('Blocked start '+k)
   const dt=stress?1/60:s/frames
   for(const gate of Object.values(w.doors))gate.open=0
   let last=await next(),clockT=0,total=0,steps=0
   const held=[],entry=l.data().stream
   for(let i=-34;i<frames;i++){
    const q=Math.max(0,i)/Math.max(frames-1,1),d=Math.min(1,q*1.5),angle=Math.sin(q*(k==='spine'?15:7))*(.27+.31*d)
    const before=w.distance
    const t=performance.now()
    const timer=i>=0&&ext?gl.createQuery():null
    if(timer)gl.beginQuery(ext.TIME_ELAPSED_EXT,timer)
    if(stress){
     const z=11.61-22.56*q
     l.put(.37*Math.sin(q*6.28),1.623+.014*Math.sin(i*.245),z,1.6*Math.sin(q*10),1.611+.77*Math.sin(q*22),z-2.05,66)
     l.shot(dt)
    }else{
     w.yaw=yaw+angle;w.pitch=p+Math.sin(q*(k==='spine'?20:8))*.22-.04
     w.step(dt,{forward:i<0?0:Math.cos(angle),right:i<0?0:-Math.sin(angle),run:false,quiet:false},l.story.gates)
     steps+=w.cues.filter(x=>x.name==='step').length;w.cues=[]
     clockT+=dt;total+=w.distance-before
     c.draw({walking:w,frame:w.pose(),story:l.story,time:clockT,dt,torch:false,fov:66})
    }
    if(timer){gl.endQuery(ext.TIME_ELAPSED_EXT);clock.push({query:timer,i})}
    const cpu=performance.now()-t
    const now=await next()
    if(i>=0){
     const {draws,tris,room,stream,gl:error}=l.data()
     if(error||!tris||gl.isContextLost())throw Error('GL failure '+k+' '+i+' '+error)
     if(stream.failed)throw Error('Native page failure '+k)
     if(pageTrace){
      // Priority-weighted native coverage on the active request list. It
      // is not a fraction of screen pixels. Base mipmaps are always present.
      const {plan,pending}=c.pages
      if(lastProbe!==plan.probing){
       lastProbe=plan.probing
       pageTrace.events.push({frame:i,probe:lastProbe,order:plan.order.map(id=>[id,plan.score[id]]),
        current:[...plan.current.keys()],pending:[...pending]})
      }
      if(stream.wanted){
       pageTrace.requested++
       if(stream.visible===stream.wanted)pageTrace.complete++
      }
      for(const id of plan.order){
       const score=plan.score[id]
       pageTrace.demand+=score
       if(!plan.current.has(id))continue
       pageTrace.resident+=score
       const t=plan.table[2*id+1]/255
       pageTrace.blended+=score*t*t*(3-2*t)
      }
     }
     if(!stress&&room!==k&&room!=='spine')held.push([i,room])
     metrics.push([now-last,cpu,tris,draws,stream.probes,stream.uploads,stream.bytes,stream.wanted,stream.visible])
    }
    last=now
   }
   if(k!=='stress'&&(w.room!==k||held.length))throw Error('Unexpected route '+JSON.stringify([w.room,k,held.slice(-2)]))
   if(ext){
    await next();await next()
    if(!gl.getParameter(ext.GPU_DISJOINT_EXT))for(const {query,i}of clock){
     if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))time[i]=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
     gl.deleteQuery(query)
    }
   }
   return {entry,exit:l.data().stream,samples:c.targets[0].samples,msaa:c.options.aa,dt,steps,total,end:[w.x,w.z],width:c.w,height:c.h,metrics,time,pageTrace}
  },{frames,variant,stress,k,route:routes[k],settings:report.graphics.play,pageTrace:env.PAGE_TRACE==='1',width:W,height:H,shaderTimer:!!env.TIME_GPU})
  const stats=x=>{const a=x.filter(x=>Number.isFinite(x)).sort((a,b)=>a-b);const p=q=>a[Math.floor(a.length*q)]
   return {mean:a.length?a.reduce((a,b)=>a+b,0)/a.length:0,p50:p(.5),p95:p(.95),p99:p(.99),peak:a.at(-1),n:a.length}}
  const col=n=>stats(results.metrics.map(row=>row[n]))
  const raf=col(0),submit=col(1),gpu=stats(results.time),triangles=col(2),fps=1000/raf.mean
  report.walks[label]={...results,raf,submit,gpu,triangles,fps}
  console.log(label,fps.toFixed(1)+' fps','p95',raf.p95.toFixed(1)+'ms','p99',raf.p99.toFixed(1),'GPU',gpu.n?gpu.mean.toFixed(2):'off','CPU',submit.mean.toFixed(2),'Mtris',(triangles.mean/1e6).toFixed(2),'MSAA',results.samples,'walk',results.total.toFixed(2)+'m')
  const p=results.pageTrace
  if(p?.demand)console.log('  native page priority', (100*p.resident/p.demand).toFixed(1)+'% loaded', (100*p.blended/p.demand).toFixed(1)+'% after blend',p.complete+'/'+p.requested,'demand frames complete')
  save()
 }
 if(report.error.length)throw Error(report.error[0])
}finally{
 save();await browser.close()
}
