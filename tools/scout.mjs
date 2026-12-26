/** Deterministic browser plates. Targets the private lab page on a running dev server.
 * RUN   PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/playwright" node tools/scout.mjs hall
 * ENGINE=webkit WIDTH=1920 HEIGHT=1080 BENCH=240 Q=high TAG=trial EXTRA='&pixel=1' 
 */
import {chromium,webkit} from 'playwright'
import {fieldViews} from './field.ts'
import {interiors} from './film-lenses.ts'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {rooms,locations,stations,approach,stationNames} from '../shared/site.ts'
const options=process.env,engine=options.ENGINE==='webkit'?'webkit':'chromium',W=Number(options.WIDTH||1600),H=Number(options.HEIGHT||720)
const dir=options.DIR||'.local/scout/'+(options.TAG||'current')+'-'+engine
const url=options.ORIGIN||'http://127.0.0.1:4177'
const q=options.Q||'high'
mkdirSync(dir,{recursive:true})
const start=Date.now()
const browser=await (engine==='webkit'?webkit:chromium).launch({
 headless:true,...engine==='chromium'?{channel:'chromium',args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']}:{} 
})
const page=await browser.newPage({viewport:{width:W,height:H},deviceScaleFactor:1})
const warnings=[],errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.on('console',e=>{if(['warning','error'].includes(e.type())){warnings.push(e.text());console.warn(e.text().slice(0,240))}})
page.on('requestfailed',r=>console.warn('Load failed',r.url().slice(0,110),r.failure()?.errorText))
const fov=L=>360/Math.PI*Math.atan((18/L)*(H/W))
const plates={
 hall:[0,1.617,11.62,0,1.73,-8.45,fov(20)],
 rack:[-.09,1.631,9.47,-1.74,1.54,8.43,fov(41)],
 hub:[-.52,1.37,5.15,1.421,1.62,2.1,fov(27)],
 middle:[-.44,1.16,7.63,-.01,2.01,2.4,fov(22)],
 macro:[-1.32,1.527,8.583,-1.725,1.524,8.552,47],
 spawn:[0,1.617,11.62,0,1.617,-9,66], reverse:[-.315,1.61,-11.18,-.23,1.524,5.37,64],
 signs:[0,1.617,11.62,0,2.52,7.847,24],
 endcap:[-1.78,1.53,7.26,-2.205,1.373,4.986,55],
 numbering:[-.41,1.785,10.25,-1.766,2.295,8.579,34],
 terminal:[.18,1.615,6.634,-3,1.611,6.63,62],
 clock:[-.03,1.61,5.49,0,2.806,1.96,25],
 door:[-.18,1.62,6.7,3,1.492,6.121,64], ceiling:[.1,1.665,2.1,2.31,3.15,1.1,68],
 partition:[8.23,1.53,-2.1,6.54,1.46,0,58],
 service:[7.78,1.621,-.91,7.05,1.68,-.1,63],
 keypad:[2.46,1.36,7.72,2.745,1.284,7.834,40],
 patch:[-1.1,1.47,10.754,-1.69,1.52,10.49,56],floor:[.19,1.61,11.31,-.26,.012,9.47,51],
 ...Object.fromEntries(Object.entries(options).filter(([key])=>/^CAM[0-9]*$/.test(key)).map(([key,value])=>{
  const pose=value.split(',').map(Number)
  if(pose.length!==7||!pose.every(Number.isFinite)||pose[6]<=0||pose[6]>=174)throw Error('Invalid '+key+' pose')
  return ['custom'+key.slice(3),pose]
 })),
}
for(const k of stationNames){
 const [x,z]=approach(k,1.36),[a,d]=approach(k,.46),p=stations[k].p
 plates[k]=[x,1.592,z,...p,61]
 plates[k+'-tight']=[a,p[1]+.059,d,...p,44]
}
const args=process.argv.slice(2)
const field=args.some(k=>k==='field'||k.startsWith('field-'))?fieldViews(W,H):[]
for(const view of field)plates[view.name]=view.camera
const paired=args.some(k=>k==='interiors'||k.startsWith('film-'))?interiors(W,H):[]
for(const cut of paired)plates[cut.name]=cut.camera
const tests=args.length===0?['hall','rack','spawn']:args.flatMap(id=>id==='all'?Object.keys(plates):id==='field'?field.map(v=>v.name):id==='stations'?stationNames:id==='interiors'?paired.map(x=>x.name):[id])
const opening=options.DOORS===undefined?null:Number(options.DOORS)
const opened=options.ENDDOORS===undefined?opening:Number(options.ENDDOORS)
for(const f of [opening,opened])if(f!==null&&!(f>=0&&f<=1))throw Error('Door positions must be fractions.')
const report={engine,W,H,q,warnings,errors,opening,opened,plates:{},paired}
try{
 await page.goto(url+'/lab.html?still&q='+q+(options.EXTRA||''))
 await page.waitForFunction(()=>document.title.startsWith('Scout '),undefined,{timeout:90000})
 if((await page.title()).endsWith('error'))throw Error(await page.locator('output').textContent())
 const view=await page.evaluate(()=>({
  metrics:lab.metrics,manifest:lab.camera.level.manifest,
  fourK:!!lab.camera.options.fourK,poster:new URLSearchParams(location.search).has('poster'),
  talkLamp:new URLSearchParams(location.search).has('talkLamp')
 }))
 const m=view.metrics
 report.view={manifest:view.manifest,fourK:view.fourK,poster:view.poster,talkLamp:view.talkLamp}
 console.log('Stage ready',Date.now()-start,'ms',m.renderer,m.width+'x'+m.height,m.hdr?'HDR':'SDR',m.samples+'x')
 report.startup=Date.now()-start;report.render=m
 if(options.LAMP)await page.evaluate(()=>lab.lock(true))
 if(options.PRINT_STUB==='1'){
  // Exercise the same signed action and paper motion as a playthrough.
  report.stub=await page.evaluate(()=>{
   lab.inspect(lab.story,'signature')
   if(!lab.execute(lab.story,'signature','sign',1.3).success)throw Error('Signature rejected')
   lab.shot(1.65)
   const i=lab.camera.level.actors.findIndex(a=>a.spec.type==='station'&&a.spec.part==='paper'&&a.spec.id==='signature')
   return lab.camera.rig.transforms[i].elements[14]
  })
  if(Math.abs(report.stub-.155)>.0001)throw Error('Incomplete paper travel')
 }
 for(const k of tests){
  if(!plates[k])throw Error('Unknown frame '+k)
  const {uri,stats}=await page.evaluate(async([args,count,opening,resolvePages])=>{
   lab.put(...args)
   if(opening!==null)for(const gate of Object.values(lab.w.doors))gate.open=opening
   for(let j=0;j<count;j++)lab.shot(.016667)
   if(resolvePages&&lab.camera.pages&&lab.camera.options.pages){
    const pool=lab.camera.pages
    // A shot is allowed to cut directly from one room to another. Wait for
    // each deliberate cut to settle before comparing, never during a walk.
    const limit=performance.now()+6500
    const settle=async()=>{
     lab.gl.flush()
     while(pool.busy&&performance.now()<limit){
      await new Promise(r=>requestAnimationFrame(r))
      pool.frame(5)
     }
    }
    await settle()
    pool.observed=-Infinity
    lab.shot(0)
    await settle()
    lab.shot(0)
   }
   return {uri:lab.camera.canvas.toDataURL(),stats:lab.data()}
  },[plates[k],Number(options.SAMPLES||1),opening,!!options.NATIVE])
  if(stats.gl!==0||!stats.tris||!uri.startsWith('data:image/png;'))throw Error('Invalid frame '+JSON.stringify(stats))
  writeFileSync(dir+'/'+k+'.png',Buffer.from(uri.split(',')[1],'base64'))
  console.log(k,stats.draws,stats.tris,stats.seen.join(','))
  report.plates[k]={camera:plates[k],stats}
 }
 if(options.BENCH){
  const path=options.CAMEND?[plates.custom,options.CAMEND.split(',').map(Number)]:null
  if(path?.some(p=>!p||p.length!==7||!p.every(Number.isFinite)))throw Error('Use seven <x,y,z,tx,ty,tz,vFov> values for each CAM and CAMEND')
  report.path=path
  report.performance=await page.evaluate(async ([frames,path,opening,opened])=>{
   const logs=[],vis=[],steps=[],dt=1/60
   const next=()=>new Promise(done=>requestAnimationFrame(done))
   let last=await next()
   for(let i=-30;i<frames;i++){
    const t=Math.max(i,0)/Math.max(1,frames-1)
    const z=11.61-22.56*t
    if(path)lab.put(...path[0].map((v,j)=>v+(path[1][j]-v)*t))
    else lab.put(.37*Math.sin(t*6.28),1.623+.014*Math.sin(i*.245),z,1.6*Math.sin(t*10),1.611+.77*Math.sin(t*22),z-2.05,66)
    if(opening!==null)for(const gate of Object.values(lab.w.doors))gate.open=opening+(opened-opening)*t
    const a=performance.now()
    lab.shot(dt)
    const b=performance.now(),now=await next()
    if(i>=0){
     logs.push(now-last);steps.push(b-a)
     const data=lab.data()
     if(data.gl)throw Error('GL '+data.gl)
     if(i%10===0)vis.push([i,data.draws,data.tris,data.seen])
    }
    last=now
   }
   const describe=a=>{
    const b=[...a].sort((x,y)=>x-y)
    const avg=b.reduce((s,v)=>s+v,0)/b.length
    return {frames:a.length,avg,p50:b[Math.floor(.5*b.length)],p95:b[Math.floor(.95*b.length)],p99:b[Math.floor(.99*b.length)],max:b[b.length-1],over33:a.filter(v=>v>33.41).length}
   }
   const raf=describe(logs)
   return {fps:1000/raf.avg,raf,submit:describe(steps),vis,logs}
  },[Number(options.BENCH),path,opening,opened])
  console.log('Motion',report.performance.fps.toFixed(1),'fps',report.performance.raf,report.performance.submit)
 }
}finally{
 writeFileSync(dir+'/log.json',JSON.stringify(report,null,2))
 await browser.close()
}
