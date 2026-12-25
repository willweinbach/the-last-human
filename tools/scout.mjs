/** Deterministic browser plates. Targets the private lab page on a running dev server.
 * RUN   PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/playwright" node tools/scout.mjs hall
 * ENGINE=webkit WIDTH=1920 HEIGHT=1080 BENCH=240 Q=high TAG=trial EXTRA='&pixel=1' 
 */
import {chromium,webkit} from 'playwright'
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
page.on('requestfailed',r=>console.warn('Load failed',r.url().slice(0,110)))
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
 patch:[-1.1,1.47,10.754,-1.69,1.52,10.49,56],floor:[.19,1.61,11.31,-.26,.012,9.47,51],
 ...(options.CAM?{custom:options.CAM.split(',').map(Number)}:{}),
}
for(const k of stationNames){
 const [x,z]=approach(k,1.36),[a,d]=approach(k,.46),p=stations[k].p
 plates[k]=[x,1.592,z,...p,61]
 plates[k+'-tight']=[a,p[1]+.059,d,...p,44]
}
const args=process.argv.slice(2)
const tests=args.length===0?['hall','rack','spawn']:args.flatMap(id=>id==='all'?Object.keys(plates):id==='stations'?stationNames:[id])
const report={engine,W,H,q,warnings,errors,plates:{}}
try{
 await page.goto(url+'/lab.html?still&q='+q+(options.EXTRA||''))
 await page.waitForFunction(()=>document.title.startsWith('Scout '),undefined,{timeout:90000})
 if((await page.title()).endsWith('error'))throw Error(await page.locator('output').textContent())
 const m=await page.evaluate(()=>lab.metrics)
 console.log('Stage ready',Date.now()-start,'ms',m.renderer,m.width+'x'+m.height,m.hdr?'HDR':'SDR',m.samples+'x')
 report.startup=Date.now()-start;report.render=m
 if(options.LAMP)await page.evaluate(()=>lab.lock(true))
 for(const k of tests){
  if(!plates[k])throw Error('Unknown frame '+k)
  const {uri,stats}=await page.evaluate(([args,count])=>{
   lab.put(...args)
   for(let j=0;j<count;j++)lab.shot(.016667)
   return {uri:lab.camera.canvas.toDataURL(),stats:lab.data()}
  },[plates[k],Number(options.SAMPLES||1)])
  if(stats.gl!==0||!stats.tris||!uri.startsWith('data:image/png;'))throw Error('Invalid frame '+JSON.stringify(stats))
  writeFileSync(dir+'/'+k+'.png',Buffer.from(uri.split(',')[1],'base64'))
  console.log(k,stats.draws,stats.tris,stats.seen.join(','))
  report.plates[k]={camera:plates[k],stats}
 }
 if(options.BENCH){
  report.performance=await page.evaluate(async frames=>{
   const logs=[],vis=[],steps=[],dt=1/60
   const next=()=>new Promise(done=>requestAnimationFrame(done))
   let last=await next()
   for(let i=-30;i<frames;i++){
    const t=Math.max(i,0)/frames
    const z=11.61-22.56*t
    lab.put(.37*Math.sin(t*6.28),1.623+.014*Math.sin(i*.245),z,1.6*Math.sin(t*10),1.611+.77*Math.sin(t*22),z-2.05,66)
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
  },Number(options.BENCH))
  console.log('Motion',report.performance.fps.toFixed(1),'fps',report.performance.raf,report.performance.submit)
 }
}finally{
 writeFileSync(dir+'/log.json',JSON.stringify(report,null,2))
 await browser.close()
}
