/** Playback in the full set. Advance through the operator's three screens,
 * test speaker light and low-motion fallback, then leave the room. */
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {artSlot} from './art-slot.mjs'
const env=process.env,engine=env.ENGINE==='webkit'?'webkit':'chromium',tag=env.TAG??'current'
const root=env.ORIGIN||'http://127.0.0.1:4491',url=new URL(root)
assert(['127.0.0.1','localhost','[::1]'].includes(url.hostname)&&/^[a-zA-Z0-9_-]+$/.test(tag))
const folder='.local/relay/'+tag+'-'+engine
const poses={
 ada:[-.56,1.57,-18.21,-.87,1.23,-19.17,35],
 atlas:[-12.16,1.65,-5.62,-13.31,2.197,-5.62,33],
 eve:[12.16,1.65,-7.58,13.31,2.197,-7.58,33]
}
const run={engine,errors:[],clips:{},spent:0}
mkdirSync(folder,{recursive:true})
const release=await artSlot('relay-'+engine)
let browser
try{
 browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:'chromium',
  args:['--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding']}:{} })
 const page=await browser.newPage({viewport:{width:Number(env.WIDTH||1920),height:Number(env.HEIGHT||1080)},deviceScaleFactor:1})
 page.on('pageerror',e=>run.errors.push(e.message))
 page.on('response',r=>{if(!r.ok()&&r.status()!==304)run.errors.push(new URL(r.url()).pathname+' '+r.status())})
 await page.goto(root+'/lab.html?still&q=high'+(env.FOURK?'&fourK=1':''))
 await page.waitForFunction(()=>document.title.startsWith('Scout '),undefined,{timeout:90000})
 if((await page.title()).endsWith('error'))throw Error(await page.locator('output').textContent())
 run.device=await page.evaluate(()=>lab.metrics.renderer)
 for(const [name,pose] of Object.entries(poses)){
  const clip=await page.evaluate(async({name,pose,ms})=>{
   const {camera:c,w,story}=lab,p=c.portraits
   lab.put(...pose)
   const t=performance.now(),next=()=>new Promise(r=>requestAnimationFrame(r))
   let count=0,frames=0,prev=-1,first=0,video,selected,start,end,size,last=0
   const draw=(lowMotion=false)=>{
    const seconds=(performance.now()-t)/1000
    c.draw({walking:w,frame:w.pose(),story,time:seconds,dt:Math.min(.08,seconds-last),fov:pose[6],dialogue:name,strength:.5+.5*Math.sin(seconds*7),lowMotion})
    last=seconds
   }
   while(performance.now()-t<ms+7000){
    await next();draw()
    const v=p.video
    if(!p.forRoom(w.room)||!v||v.paused)continue
    if(!first){first=performance.now()-t;video=v;start=v.currentTime}
    if(v.currentTime!==prev){prev=v.currentTime;count++}
    frames++
    if(performance.now()-t-first>ms)break
   }
   const score=video?.getVideoPlaybackQuality?.()
   const picture=c.canvas.toDataURL()
   const ok=!!video&&p.forRoom(w.room)&&video===p.video
   end=video?.currentTime
   size=[video?.videoWidth,video?.videoHeight]
   selected=c.textures.displays.selected
   const url=video?.getAttribute('src')
   draw(true)
   const quiet=!p.video&&!p.forRoom(w.room)
   return {ok:!!ok,video:url,room:w.room,first,frames,changes:count,start,end,size,selected,
    shown:score?.totalVideoFrames,dropped:score?.droppedVideoFrames,quiet,picture,gl:c.gl.getError(),stream:c.pages.stats()}
  },{name,pose,ms:Number(env.DURATION||1800)})
  const {picture,...stats}=clip
  writeFileSync(folder+'/'+name+'.png',Buffer.from(picture.split(',')[1],'base64'))
  run.clips[name]=stats
  console.log(name,stats.room,stats.frames,'scene draws,',stats.shown,'video frames,',stats.dropped,'dropped,',Math.round(stats.first),'ms onset')
  assert.ok(stats.ok&&stats.quiet)
  assert.equal(stats.video,'/instruments/'+name+'.mp4')
  assert.ok(stats.changes>3&&stats.size[0]>=1024&&stats.size[0]*9===stats.size[1]*16)
  assert.equal(stats.gl,0)
  assert.equal(stats.stream.failed,0)
 }
 run.cleared=await page.evaluate(()=>{
  lab.put(0,1.6,11,0,1.6,1);lab.shot(.03)
  const p=lab.camera.portraits
  return !p.video&&!p.forRoom('ops')&&!p.forRoom('archive')&&!p.forRoom('compute')
 })
 assert.ok(run.cleared)
 assert.deepEqual(run.errors,[])
}finally{
 writeFileSync(folder+'/report.json',JSON.stringify(run,null,2))
 await browser?.close();release()
}
