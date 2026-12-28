/** Black-box check of the opening minute in a new browser profile. It drives
 * only the visible keyboard and menu and never enables live calls or a mic.
 * Start the game server first. Set ORIGIN to the local URL from npm start. */
import {chromium,webkit} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const origin=process.env.ORIGIN||'http://127.0.0.1:4177'
const u=new URL(origin)
if(!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Use a local playtest')
const engine=process.env.ENGINE||'chromium',label=process.env.TAG||'walkup'
const width=Number(process.env.WIDTH||1600),height=Number(process.env.HEIGHT||900)
assert(/^[a-z0-9_-]+$/i.test(label))
const out='.local/first/'+label+'-'+engine
mkdirSync(out,{recursive:true})
const report={engine,width,height,shots:[],requests:0,errors:[],tiles:{}}
const t0=performance.now()
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:'chromium',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']}:{} })
try{
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 page.setDefaultTimeout(15000)
 page.on('response',r=>{
  report.requests++
  const match=new URL(r.url()).pathname.match(/^\/surfaces\/([a-zA-Z0-9_-]+)\/\d+\.bin$/)
  if(match&&r.ok())report.tiles[match[1]]=(report.tiles[match[1]]||0)+1
  if(!r.ok()&&![206,304].includes(r.status()))report.errors.push('HTTP '+r.status()+' '+new URL(r.url()).pathname)
 })
 page.on('pageerror',e=>report.errors.push(e.message))
 const shot=async name=>{
  const t=Math.round(performance.now()-t0)
  await page.screenshot({path:out+'/'+name+'.png'})
  const copy=await page.locator('body').innerText()
  report.shots.push({name,t,copy,tiles:{...report.tiles}})
  console.log(name,t,copy.replaceAll(/\s+/g,' ').slice(0,114))
 }
 const go=async key=>page.locator('[data-go="'+key+'"]:visible').first().click()
 const press=async key=>page.keyboard.press(key)
 const frame=async (n=3)=>page.evaluate(count=>new Promise(resolve=>{
  const tick=()=>--count>0?requestAnimationFrame(tick):resolve(true)
  requestAnimationFrame(tick)
 }),n)
 await page.goto(u.href)
 await page.locator('[data-go="start"]').waitFor()
 await page.evaluate(()=>document.fonts.ready)
 await frame(4);await shot('01-title')
 await go('settings');await frame();await shot('02-settings')
 assert(!(await page.locator('input[name=online]').isChecked()))
 await go('back')
 await go('start')
 await go('skip-film')
 await page.locator('#hud:visible,#recovery:visible').first().waitFor({timeout:85000})
 if(await page.locator('#recovery').isVisible())throw Error(await page.locator('#stage').innerText())
 await frame(5)
 report.raster=await page.locator('#view').evaluate(el=>[el.width,el.height])
 await shot('03-hall')
 await press('t')
 const ask=async (message,name)=>{
  const box=page.locator('#message input')
  await box.fill(message)
  const transcript=page.locator('ol.transcript')
  const initial=await transcript.innerText()
  await box.press('Enter')
  await page.waitForFunction(([old,m])=>{
   const el=document.querySelector('ol.transcript')
   return el&&el.innerText!==old&&el.innerText.includes(m)
  },[initial,message])
  await frame(12);await shot(name)
 }
 await ask('Ada, what happened to June?','04-ada')
 await go('ch/atlas')
 await ask('Who are you trying to protect?','05-atlas')
 await press('Escape')
 if(await page.locator('#message input:visible').count())await press('Escape')
 await press('m')
 await page.locator('.destinations').waitFor()
 await shot('06-map')
 await page.locator('.destinations [data-go="route/tape"]').click()
 await frame(3)
 await page.keyboard.down('w')
 await frame(36)
 await page.keyboard.up('w')
 await frame(5);await shot('07-walk')
 await press('Escape')
 await page.getByRole('button',{name:'Resume Shift',exact:true}).waitFor()
 await shot('08-pause')
 await page.getByRole('button',{name:'Resume Shift',exact:true}).click()
 await frame(4)
 assert(await page.locator('#hud').isVisible())
 await shot('09-resume')
 assert.deepEqual(report.errors,[])
}finally{
 writeFileSync(out+'/run.json',JSON.stringify(report,null,2))
 await browser.close()
}
