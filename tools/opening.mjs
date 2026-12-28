/** Opening and immediate-skip probe. Run from the game root with a local server.
 * PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/playwright" ORIGIN=http://127.0.0.1:4182 FOURK=1 PAUSE=1 DCI=1 node tools/opening.mjs
 * DIRECT=1 skips the film as soon as it opens. SAVE_DATA=1 simulates a data saver. Use DCI=1
 * to require a 4096 × 2160 decoded film, independently of the game canvas.
 * MIN_TILES=0 allows a baseline with no warmup. Use 72 for a fully warmed
 * UHD launch. DURATION and WALK are measurement intervals in milliseconds.
 */
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export function configuration(env){
 const flag=k=>{assert(['0','1',undefined].includes(env[k]),k+' must be 0 or 1');return env[k]==='1'}
 const count=(k,floor,limit,fallback)=>{
  const n=Number(env[k]??fallback)
  assert(Number.isInteger(n)&&n>=floor&&n<=limit,'Invalid '+k)
  return n
 }
 const url=new URL(env.ORIGIN||'http://127.0.0.1:4177')
 assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&['http:','https:'].includes(url.protocol)&&!url.username&&!url.password,'Use a local game server')
 const engine=env.ENGINE||'chromium',fourK=flag('FOURK'),direct=flag('DIRECT'),pause=flag('PAUSE')
 const dci=flag('DCI')||flag('REQUIRE_DCI'),saver=flag('SAVE_DATA')||flag('SAVER')
 assert(['chromium','webkit'].includes(engine),'Choose Chromium or WebKit')
 assert(!direct||(!pause&&!dci),'Film pause and DCI checks require playback')
 const mode=(saver?'saver-':'')+(direct?'direct':'film')
 const tag=env.TAG||mode+(fourK?'-uhd':'-hd')+(pause?'-pause':'')+(dci?'-dci':'')
 assert(/^[a-z0-9_-]+$/i.test(tag),'Invalid TAG')
 const duration=count('DURATION',0,240000,12000),walk=count('WALK',500,15000,3000)
 const minTiles=count('MIN_TILES',0,72,saver||direct?0:1)
 assert(!(saver&&minTiles),'A data-saver launch may not require background transfers')
 assert(!direct||minTiles===0,'MIN_TILES applies to a film launch')
 url.searchParams.set('q','high')
 url.searchParams.set('fourK',fourK?'1':'0')
 return {url,engine,tag,mode,fourK,direct,pause,dci,saver,duration,walk,minTiles}
}

export function checkFilm(s,opts){
 assert.equal(s.stage,'opening','Film ended or failed before the sample')
 assert(s.film&&!s.film.paused&&s.film.time>0&&s.film.ready>=2,'No decoded playback')
 assert(s.film.resolution.every(n=>n>0)&&s.film.resolution.length===2,'Missing video dimensions')
 if(opts.dci)assert.deepEqual(s.film.resolution,[4096,2160],'Expected a decoded 4096 × 2160 DCI film')
}
export function checkPaused(a,b){
 for(const s of [a,b]){
  assert.equal(s.stage,'opening','Left opening during pause')
  assert.equal(s.film?.paused,true,'Movie never entered or lost its paused state')
  assert.equal(s.film.pauseUI,true,'Pause state disagrees with the playback control')
 }
 assert(Math.abs(b.film.time-a.film.time)<.05,'Movie time advanced during pause')
 // Two requests already in flight can finish. New starts indicate a leak.
 assert.equal(b.requests,a.requests,'Requested another native tile during pause')
}
export function checkLaunch(s,opts){
 if(opts.saver)assert.equal(s.saving,true,'Data saver simulation failed')
 if(opts.direct){
  assert(s.film?.paused&&s.film.time===0&&s.film.played===0,'Skipped film did not reset')
 }else{
  checkFilm(s,opts)
  if(opts.saver)assert.equal(s.requests,0,'Native requests started under data saver during the film')
  else assert(s.tiles>=opts.minTiles,'Expected at least '+opts.minTiles+' successful native tile responses before entry')
 }
}

// Render timing uses animation frames, with no screenshots or GPU readbacks.
function measure({ms}){
 const v=document.querySelector('#opening video'),stage=document.body.dataset.stage
 const deltas=[],readyState=[0,0,0,0,0],start=performance.now()
 let last=0,waiting=0,stalled=0
 const onWait=()=>waiting++,onStall=()=>stalled++
 v.addEventListener('waiting',onWait)
 v.addEventListener('stalled',onStall)
 return new Promise((resolve,reject)=>{
  const limit=setTimeout(()=>{cleanup();reject(Error('Animation frames stopped'))},ms+15000)
  function cleanup(){
   clearTimeout(limit)
   v.removeEventListener('waiting',onWait)
   v.removeEventListener('stalled',onStall)
  }
  function frame(t){
   if(last)deltas.push(t-last)
   last=t
   readyState[v.readyState]++
   const elapsed=performance.now()-start
   if(elapsed<ms&&document.body.dataset.stage===stage)return requestAnimationFrame(frame)
   cleanup()
   const sorted=deltas.slice().sort((a,b)=>a-b)
   const p=f=>sorted.length?+sorted[Math.floor((sorted.length-1)*f)].toFixed(2):null
   resolve({stage,elapsed:Math.round(elapsed),intervals:deltas.length,p50:p(.5),p95:p(.95),p99:p(.99),max:p(1),
    over50:deltas.filter(n=>n>50).length,over100:deltas.filter(n=>n>100).length,readyState,waiting,stalled,
    ...(stage==='play'?{ms:deltas.map(t=>+t.toFixed(2))}:{})})
  }
  requestAnimationFrame(frame)
 })
}

export async function run(opts){
 const {url,engine,tag,direct,pause,saver,duration,walk,fourK}=opts
 const {chromium,webkit}=await import('playwright')
 const {artSlot}=await import(pathToFileURL(resolve('tools/art-slot.mjs')).href)
 const dir='.local/opening/'+tag+'-'+engine,file=dir+'/run.json'
 mkdirSync(dir,{recursive:true})
 const report={...opts,walkMs:walk,walk:null,url:url.origin,snapshots:[],starts:[],tiles:[],errors:[],warnings:[]}
 const release=await artSlot('opening-'+tag+'-'+engine)
 let browser
 try{
  browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:'chromium',args:[
   '--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'
  ]}:{}})
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  page.setDefaultTimeout(30000)
  await page.addInitScript(saver=>{
   if(saver)Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g'}})
   // The DOM marks the exact transition. Resource timestamps distinguish
   // startup requests from normal textures requested during play.
   performance.setResourceTimingBufferSize?.(2500)
   const stages=new MutationObserver(()=>{
    if(document.body?.dataset.stage==='play'){
     performance.mark('opening-check-play')
     stages.disconnect()
    }
   })
   stages.observe(document,{attributes:true,subtree:true,attributeFilter:['data-stage']})
  },saver)
  let begin=performance.now()
  const elapsed=()=>Math.round(performance.now()-begin)
  const tile=/^\/surfaces\/[\w-]+\/\d+\.bin$/
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('request',r=>{
   const path=new URL(r.url()).pathname
   if(tile.test(path))report.starts.push({at:elapsed(),path})
  })
  page.on('response',r=>{
   const path=new URL(r.url()).pathname
   if(tile.test(path)&&r.ok())report.tiles.push({at:elapsed(),path,size:Number(r.headers()['content-length'])||null})
   if(!r.ok()&&r.status()!==304)report.errors.push('HTTP '+r.status()+' '+path)
  })
  const snap=async label=>{
   const state=await page.evaluate(()=>{
    const v=document.querySelector('#opening video'),c=document.querySelector('canvas#view')
    const quality=v.getVideoPlaybackQuality?.()
    const entered=performance.getEntriesByName('opening-check-play','mark')[0]?.startTime
    const early=performance.getEntriesByType('resource').filter(e=>e.startTime<(entered??Infinity)&&
     /^\/surfaces\/[\w-]+\/\d+\.bin$/.test(new URL(e.name).pathname))
    return {at:Math.round(performance.now()),stage:document.body.dataset.stage,status:document.querySelector('#wait #stage')?.textContent,
     raster:[c.width,c.height],entered:entered??null,early:early.length,hidden:document.hidden,saving:!!navigator.connection?.saveData,link:navigator.connection?.effectiveType,
     film:{time:+v.currentTime.toFixed(3),paused:v.paused,ready:v.readyState,played:v.played.length,
      pauseUI:!!document.querySelector('#opening.paused [data-go="playback"]'),resolution:[v.videoWidth,v.videoHeight],
      frames:quality?.totalVideoFrames??null,dropped:quality?.droppedVideoFrames??null,
      buffered:v.buffered.length?+v.buffered.end(v.buffered.length-1).toFixed(2):0}}
   })
   const s={label,elapsed:elapsed(),requests:report.starts.length,tiles:report.tiles.length,...state}
   report.snapshots.push(s)
   console.log(label,s.elapsed,s.requests,s.tiles,s.stage,s.film.time,s.film.dropped)
   return s
  }
  const sample=ms=>page.evaluate(measure,{ms})
  const waitMovie=paused=>page.waitForFunction(paused=>{
   const v=document.querySelector('#opening video'),section=document.querySelector('#opening')
   if(document.body.dataset.stage!=='opening'||document.querySelector('#recovery')?.hidden===false)return true
   return v&&v.paused===paused&&section?.classList.contains('paused')===paused&&v.readyState>=2&&v.currentTime>0
  },paused,{timeout:65000})
  await page.goto(url.href)
  const button=page.locator('#home button[data-go="start"]:visible')
  await button.waitFor()
  begin=performance.now()
  await button.click()
  if(direct)await page.keyboard.press('Escape')
  await snap('clicked')
  if(!direct){
   await waitMovie(false)
   checkFilm(await snap('decoded'),opts)
  }
  await page.waitForFunction(()=>/^Ready\s*·\s*100%/.test(document.querySelector('#wait #stage')?.textContent||'')||
   document.body.dataset.stage==='play'||document.querySelector('#recovery')?.hidden===false,undefined,{timeout:105000})
  if(!direct)await waitMovie(false)
  const ready=await snap('ready')
  assert.equal(await page.locator('#recovery:not([hidden])').count(),0,ready.status)
  if(!direct){
   checkFilm(ready,opts)
   if(pause){
    report.beforePause=await sample(2000)
    checkFilm(await snap('before-pause'),opts)
    await page.keyboard.press('Space')
    await waitMovie(true)
    const paused=await snap('paused')
    report.pauseSample=await sample(1600)
    const held=await snap('still-paused')
    checkPaused(paused,held)
    await page.keyboard.press('Space')
    await waitMovie(false)
    await page.waitForFunction(t=>(document.querySelector('#opening video')?.currentTime??0)>t+.04,held.film.time)
    checkFilm(await snap('resumed'),opts)
   }
   report.film=await sample(duration)
   const done=await snap('before-entry')
   checkLaunch(done,opts)
   assert(done.film.time>ready.film.time,'Playback did not advance')
   if(opts.minTiles>0)assert(report.film.readyState[4]>0,'Film was never fully buffered while sampling')
   await page.keyboard.press('Escape')
  }else checkLaunch(ready,opts)
  await page.locator('#hud:visible,#recovery:visible').first().waitFor({timeout:85000})
  const entry=await snap('entry')
  assert.equal(entry.stage,'play',entry.status)
  assert.deepEqual(entry.raster,fourK?[3840,2160]:[1920,1080],'Unexpected gameplay raster')
  if(direct)checkLaunch(entry,opts)
  await page.keyboard.down('w')
  try{report.walk=await sample(walk)}finally{await page.keyboard.up('w')}
  const done=await snap('walked')
  assert.equal(done.stage,'play')
  if(direct)checkLaunch(done,opts)
  assert(Number.isFinite(done.entered),'Missing play transition')
  if(saver)assert.equal(done.early,0,'Data saver allowed early native transfers')
  if(fourK&&saver)assert(done.requests>0,'Data saver suppressed on-demand UHD textures during play')
  assert.deepEqual(report.errors,[])
  console.log(file,'walk p95',report.walk.p95)
 }catch(error){
  report.failure=error.message
  throw error
 }finally{
  try{writeFileSync(file,JSON.stringify(report,null,2)+'\n')}
  finally{try{await browser?.close()}finally{release()}}
 }
 return report
}
if(import.meta.main)await run(configuration(process.env))
