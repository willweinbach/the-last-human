/** Frame-time study with no screenshots, waits on texture sharpening, or sleeps
 * in the hot loop. March into each room with the same door and collision code as
 * in play. The stress sweep matches scout.mjs and runs at intentionally high speed.
 *
 * ORIGIN=http://127.0.0.1:4491 node tools/motion.mjs spine turns close ops
 * Use the offline development server. "turns" pivots at Dispatch and
 * "close" opens, reads and releases the actual North Hall memo.
 */
import {chromium,webkit} from 'playwright'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {locations} from '../shared/site.ts'
import {noteApproach,notePlacements} from '../shared/note-placements.ts'
const env=process.env,engine=env.ENGINE||'chromium',W=Number(env.WIDTH||1920),H=Number(env.HEIGHT||1080),quality=env.Q||'high'
const origin=env.ORIGIN||'http://127.0.0.1:4491'
const dest=env.DIR||'.local/motion/'+(env.TAG||'profile')+'-'+engine
const paths=process.argv.slice(2)
const variants=(env.COMPARE||'play').split(',')
const routes={
 spine:[0,11.59,0,0,8.3],ops:[0,-11.02,0,0,2.56],staff:[-1.04,6.6,-.5,0,2.87],
 archive:[-1.18,-6.6,-.5,0,3.62],compute:[1.18,-6.6,.5,0,3.62],
 plant:[1.18,6.6,.5,0,2.79],lobby:[0,11.47,1,0,2.06],
 turns:[0,-11.02,0,0,3],close:[...noteApproach.spine,-notePlacements.spine.yaw/Math.PI,-.05,2.1]
}
const report={engine,quality,W,H,variants,error:[],warnings:[],start:Date.now(),walks:{}}
mkdirSync(dest,{recursive:true})
const save=()=>writeFileSync(dest+'/motion.json',JSON.stringify(report,null,1))
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:existsSync(chromium.executablePath())?'chromium':undefined,args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']}:{} })
try{
 const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
 page.on('pageerror',e=>report.error.push(e.message))
 page.on('console',m=>{if(['warning','error'].includes(m.type()))report.warnings.push(m.text().slice(0,250))})
 await page.goto(origin+'/lab.html?still&q='+quality+(env.EXTRA||''))
 await page.waitForFunction(()=>document.title.startsWith('Scout '),undefined,{timeout:90000})
 if((await page.title()).endsWith('error'))throw Error(await page.locator('output').textContent())
 report.startup=Date.now()-report.start
 report.graphics=await page.evaluate(()=>({metrics:lab.metrics,play:{...lab.camera.options},manifest:lab.camera.level.manifest}))
 if(report.graphics.metrics.gl)throw Error('GL failure at entry '+report.graphics.metrics.gl)
 report.browser=browser.version()
 // Estimate missed refresh opportunities, not compositor presentation
 // counts. Calibrate on an idle canvas rather than assuming a 60 Hz panel.
 report.refreshMs=await page.evaluate(async()=>{
  const times=[]
  for(let i=0;i<25;i++)times.push(await new Promise(requestAnimationFrame))
  return times.slice(1).map((v,i)=>v-times[i]).sort((a,b)=>a-b)[12]
 })
 if(!(report.refreshMs>0))throw Error('Cannot measure idle frame interval')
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
   w.time=w.distance=w.last=w.steps=0
   w.cues=[]
   const dt=stress?1/60:s/frames
   for(const gate of Object.values(w.doors))gate.open=gate.target=gate.held=0
   w.refresh()
   if(!stress&&!w.clear(X,Z))throw Error('Blocked start '+k)
   const close=k==='close'?(await import('/src/play/close-up.ts')).CloseUp.pickup(w,'spine'):undefined
   const start=l.data()
   if(start.gl||gl.isContextLost())throw Error('GL failure before '+k+' '+start.gl)
   let last=await next(),clockT=0,total=0,steps=0
   const held=[],entry=start.stream
   let probes=0,uploads=0
   for(let i=-34;i<frames;i++){
    const q=Math.max(0,i)/Math.max(frames-1,1),d=Math.min(1,q*1.5),angle=Math.sin(q*(k==='spine'?15:7))*(.27+.31*d)
    const before=w.distance
    const {observed,uploads:priorUploads}=c.pages
    // Keep the physical clock and its once-per-second texture changes
    // active. Do not advance dialogue or run unrelated incident events.
    l.story.t=Math.max(0,i)*dt
    const t=performance.now()
    const timer=i>=0&&ext?gl.createQuery():null
    if(timer)gl.beginQuery(ext.TIME_ELAPSED_EXT,timer)
    if(stress){
     const z=11.61-22.56*q
     l.put(.37*Math.sin(q*6.28),1.623+.014*Math.sin(i*.245),z,1.6*Math.sin(q*10),1.611+.77*Math.sin(q*22),z-2.05,66)
     l.shot(dt)
    }else if(close||k==='turns'){
     if(!close){
      w.yaw=yaw+Math.PI*(1-Math.cos(q*Math.PI*4))*.5
      w.pitch=.23*Math.sin(q*Math.PI*6)
     }
     w.step(dt,{forward:0,right:0,run:false,quiet:false},l.story.gates)
     w.cues=[]
     const pose=w.pose(),zoom=close?.frame(pose,66,c.w/c.h,dt,i>=0&&q<.72,false)
     clockT+=dt
     c.draw({walking:w,frame:zoom?.pose??pose,story:l.story,time:clockT,dt,torch:false,
      fov:zoom?.fov??66,inspectedFile:zoom?close.prop:undefined})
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
     // lab.data() calls gl.getError(), a synchronous round trip that can
     // serialize frames. Check errors at route boundaries instead.
     const {drawCalls:draws,physical:tris}=c,room=w.room,stream=c.pages.stats()
     if(!tris||gl.isContextLost())throw Error('GL failure '+k+' '+i)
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
     const probe=Number(c.pages.observed!==observed),uploaded=stream.uploads-priorUploads
     probes+=probe;uploads+=uploaded
     metrics.push([now-last,cpu,tris,draws,stream.probes,stream.uploads,stream.bytes,stream.wanted,stream.visible,probe,uploaded])
    }
    last=now
   }
   const expected=close||k==='turns'?'spine':k
   if(!stress&&(w.room!==expected||held.length))throw Error('Unexpected route '+JSON.stringify([w.room,k,held.slice(-2)]))
   if(ext){
    await next();await next()
    if(!gl.getParameter(ext.GPU_DISJOINT_EXT))for(const {query,i}of clock){
     if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))time[i]=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
     gl.deleteQuery(query)
    }
   }
   const exit=l.data()
   if(exit.gl||gl.isContextLost())throw Error('GL failure '+k+' '+exit.gl)
   return {entry,exit:exit.stream,probes,uploads,samples:c.targets[0].samples,msaa:c.options.aa,dt,steps,total,end:[w.x,w.z],width:c.w,height:c.h,metrics,time,pageTrace}
  },{frames,variant,stress,k,route:routes[k],settings:report.graphics.play,pageTrace:env.PAGE_TRACE==='1',width:W,height:H,shaderTimer:!!env.TIME_GPU})
  const stats=x=>{const a=x.filter(x=>Number.isFinite(x)).sort((a,b)=>a-b);const p=q=>a[Math.floor(a.length*q)]
   return {mean:a.length?a.reduce((a,b)=>a+b,0)/a.length:0,p50:p(.5),p95:p(.95),p99:p(.99),peak:a.at(-1),n:a.length}}
  const col=n=>stats(results.metrics.map(row=>row[n]))
  const raf=col(0),submit=col(1),gpu=stats(results.time),triangles=col(2),fps=1000/raf.mean
  const missed=results.metrics.reduce((sum,[ms])=>sum+Math.max(0,Math.round(ms/report.refreshMs)-1),0)
  const submitWithUpload=stats(results.metrics.filter(row=>row[10]).map(row=>row[1]))
  const submitWithProbe=stats(results.metrics.filter(row=>row[9]).map(row=>row[1]))
  report.walks[label]={...results,raf,submit,gpu,triangles,fps,missed,submitWithUpload,submitWithProbe}
  console.log(label,fps.toFixed(1)+' fps','p50',raf.p50.toFixed(1)+'ms','p95',raf.p95.toFixed(1)+'ms','p99',raf.p99.toFixed(1),'missed',missed,'GPU',gpu.n?gpu.mean.toFixed(2):'off','CPU',submit.mean.toFixed(2),'Mtris',(triangles.mean/1e6).toFixed(2),'MSAA',results.samples,'walk',results.total.toFixed(2)+'m')
  const p=results.pageTrace
  if(p?.demand)console.log('  native page priority', (100*p.resident/p.demand).toFixed(1)+'% loaded', (100*p.blended/p.demand).toFixed(1)+'% after blend',p.complete+'/'+p.requested,'demand frames complete')
  save()
 }
 if(report.error.length)throw Error(report.error[0])
}finally{
 save();await browser.close()
}
