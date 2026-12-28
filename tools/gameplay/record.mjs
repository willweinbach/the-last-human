/**
 * Play an opening sequence in the packaged game. The only inputs are
 * ordinary game controls and authored lines. LIVE=1 enables the same opt-in
 * as a player. TAKE=hearing with LIVE=1 uses synthetic speech. Capture
 * stays inside the new page and never accesses a hardware microphone.
 */
import {chromium} from 'playwright'
import {resolve, join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readdir, link, mkdir, mkdtemp, rm, writeFile, copyFile, access} from 'node:fs/promises'
import {constants,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {artSlot} from '../art-slot.mjs'
import {capture} from './capture.mjs'
import {approach,markedMap} from './walk.mjs'
import {hearing} from './hearing.mjs'
import {circuit} from './circuit.mjs'
import {installOperator} from './operator.mjs'
import {createGame} from '../../server/game.ts'
import {readCredential} from '../../server/credential.ts'
import {backend} from '../../server/bridge.ts'

const cache=resolve('.local/gameplay')
// The loopback server rejects symlinks. Only regular packaged files are
// linked into the temporary read-only copy, never source files or secrets.
async function mirror(from,to){
 await mkdir(to,{recursive:true})
 for(const item of await readdir(from,{withFileTypes:true})){
  if(item.name.startsWith('.'))continue
  const source=join(from,item.name),target=join(to,item.name)
  if(item.isFile())await link(source,target)
  else if(item.isDirectory())await mirror(source,target)
  else throw Error('Unexpected packaged file type')
 }
}

export async function staging(live=false){
 await access(resolve('dist/index.html'))
 await mkdir(cache,{recursive:true})
 const dir=await mkdtemp(join(cache,'stage-'))
 let game
 const close=async()=>{
  try{await game?.close()}
  finally{await rm(dir,{recursive:true,force:true})}
 }
 try{
  await mirror(resolve('dist'),dir)
  await copyFile(new URL('./tap.js',import.meta.url),join(dir,'assets/kestrel-tap.js'),constants.COPYFILE_EXCL)
  const key=live?readCredential():undefined
  if(live&&!key)throw Error('Live radio unavailable on this machine.')
  game=await createGame({port:0,dist:dir,model:key?backend(key):undefined})
  return {url:game.url,close}
 }catch(error){await close();throw error}
}

const sample='Why did June stay on the line?'
export async function record(tag,{live=false,scenario='call',width=1920,height=1080,fourK=width>=3840,quality=95}={}){
 assert(/^[a-z0-9][a-z0-9_-]{0,50}$/i.test(tag))
 assert(['call','hearing','circuit'].includes(scenario))
 assert(!(live&&scenario==='circuit'),'The seven-room walkthrough uses only local dialogue')
 const spoken=scenario==='hearing'&&live
 assert(Number.isInteger(width)&&width>=960&&width<=4096&&Number.isInteger(height)&&height>=540&&height<=2160)
 assert(Number.isInteger(quality)&&quality>=85&&quality<=100)
 const dir=join(cache,tag)
 await mkdir(cache,{recursive:true})
 await mkdir(dir)
 const release=await artSlot('playback-'+tag)
 let server,browser,take,recording=false
 const report={width,height,live,fourK,tag,scenario,route:[],marks:[],errors:[],packets:0}
 try{
  server=await staging(live)
  // The production Mac may have only Playwright's headless shell installed.
  const channel=existsSync(chromium.executablePath())?'chromium':undefined
  browser=await chromium.launch({headless:true,channel,args:[
   '--use-fake-device-for-media-stream','--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist',
   '--disable-background-timer-throttling','--disable-renderer-backgrounding'
  ]})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,permissions:[]})
  take=await capture(page,server.url,dir,quality)
  if(spoken)await installOperator(page,server.url)
  const visible=selector=>page.locator(selector+':visible').first()
  const go=key=>visible('[data-go="'+key+'"]').click()
  const press=key=>page.keyboard.press(key)
  const wait=ms=>page.waitForTimeout(ms)
  const mark=async name=>{
   await take.mark(name)
   const time=await visible('.timer time').count()?await visible('.timer time').innerText():null
   report.marks.push({name,time,packets:report.packets})
   console.log(name,time)
  }
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('response',r=>{if(!r.ok()&&r.status()!==304)report.errors.push(new URL(r.url()).pathname+' '+r.status())})
  page.on('websocket',socket=>socket.on('framereceived',m=>{
   if(Buffer.isBuffer(m.payload)&&m.payload.length>0)report.packets++
  }))
  page.setDefaultTimeout(10000)
  await page.goto(server.url+'/?seed=41&fourK='+(fourK?1:0))
  if(spoken)assert(await page.evaluate(()=>window.__caller?.safe()),'No synthetic caller')
  await go('settings')
  const option=key=>visible('input[name="'+key+'"]')
  assert(await option('audible').isChecked())
  assert(!await option('muted').isChecked())
  await go('back')
  await take.arm()
  await go('start')
  await go('skip-film')
  await visible('#hud').waitFor({timeout:90000})
  await wait(670)
  await take.start()
  recording=true
  await wait(350)
  await mark('hall')
  report.canvas=await visible('canvas').evaluate(el=>[el.width,el.height])
  await wait(3600)
  // The first hint names the robot. Ask again for the location and route.
  await press('h')
  await wait(1500)
  await mark('hint')
  await press('h')
  await visible(markedMap).waitFor()
  await mark('route')
  await approach(page,'call',{report,sprint:false,lookCloser:scenario==='hearing'||scenario==='circuit'})
  await mark('console')
  await wait(650)
  await press('e')
  await visible('.station-tools>details>summary').click()
  await visible('[data-go="stop-recording"]').waitFor()
  await mark('june')
  await wait(5750)
  await go('act/send-ada')
  await mark('sent')
  await press('e')
  await press('r')
  const input=visible('#message input')
  await input.waitFor()
  if(scenario==='circuit')await circuit(page,{mark,report})
  else if(scenario==='hearing')await hearing(page,{mark,report})
  else{
   await wait(live?7900:4700)
   await input.click()
   await input.pressSequentially(sample,{delay:70})
   await wait(380)
   await input.press('Enter')
   await mark('question')
   await wait(live?12500:6450)
   await mark('response')
   await press('Escape')
   await wait(1950)
   await mark('office')
  }
  await wait(1000)
  recording=false
  const result=await take.stop()
  report.frames=result.frames.length
  report.sound=result.tracks.map(t=>({samples:t.samples,rate:t.rate,gaps:t.gaps.length}))
  if(spoken)assert(report.packets>10&&report.packets>report.marks.find(m=>m.name==='question').packets,'No live reply')
  else if(live)assert(report.packets>10,'No live radio audio')
  else assert.equal(report.packets,0)
  assert.deepEqual(report.errors,[])
  return report
 }catch(error){
  // Flush an interrupted walk while its page still exists. A failure in
  // stop() itself must never trigger a second attempt or mask the cause.
  if(recording){
   report.aborted=true
   report.failure=error instanceof Error?error.message.split('\n')[0]:'Capture interrupted'
   try{await take.stop({aborted:true})}
   catch{report.errors.push('Incomplete media after interruption')}
  }
  throw error
 }finally{
  await browser?.close()
  await server?.close()
  release()
  await writeFile(join(dir,'run.json'),JSON.stringify(report,null,1))
 }
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const {LIVE,WIDTH,HEIGHT,QUALITY,TAKE}=process.env
 const run=await record(process.argv[2],{live:LIVE==='1',scenario:TAKE,width:+WIDTH||1920,height:+HEIGHT||1080,quality:+QUALITY||95})
 console.log(run.canvas,run.frames,'frames',run.sound)
}
