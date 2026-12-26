/** Play the packaged game through the player's controls in a fresh browser
 * profile. Steer by the arrow on the HUD. No scene hooks, clock edits, saved
 * progress, teleporting, voice account, microphone or instrument overrides. */
import {chromium,webkit} from 'playwright'
import {strict as assert} from 'node:assert'
import {mkdirSync,writeFileSync} from 'node:fs'
import {artSlot} from './art-slot.mjs'
const env=process.env,engine=env.ENGINE==='webkit'?'webkit':'chromium',tag=env.TAG||'local',mode=env.STORY||'shutdown'
const root=new URL(env.ORIGIN||'http://127.0.0.1:4177')
assert(['localhost','127.0.0.1','[::1]'].includes(root.hostname))
assert(/^[a-z0-9_-]+$/i.test(tag))
const width=Number(env.WIDTH||1440),height=Number(env.HEIGHT||810)
root.searchParams.set('seed',env.SEED||'41')
const folder='.local/shift/'+tag+'-'+engine
mkdirSync(folder,{recursive:true})
const release=await artSlot('operator-'+engine)
const report={engine,width,height,seed:root.searchParams.get('seed'),mode,moments:[],errors:[],route:[],transfers:0}
let browser,page
const moment=async(name,photo=true)=>{
 const mark={name,time:Date.now(),body:await page.locator('body').innerText()}
 report.moments.push(mark)
 console.log(name,mark.body.replaceAll(/\s+/g,' ').slice(0,96))
 if(photo)await page.screenshot({path:folder+'/'+name+'.png'})
 return mark.body
}
try{
 browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:'chromium',args:[
  '--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'
 ]}:{} })
 page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 page.setDefaultTimeout(10000)
 page.on('response',r=>{
  report.transfers++
  if(!r.ok()&&r.status()!==304)report.errors.push(new URL(r.url()).pathname+' '+r.status())
 })
 page.on('pageerror',e=>report.errors.push(e.message))
 const element=selector=>page.locator(selector+':visible').first()
 const go=key=>element('[data-go="'+key+'"]').click()
 const press=key=>page.keyboard.press(key)
 const ticks=n=>page.evaluate(n=>new Promise(resolve=>{
  const tick=()=>--n>0?requestAnimationFrame(tick):resolve(true)
  requestAnimationFrame(tick)
 }),n)
 const close=async()=>{
  for(let i=0;i<3&&await element('#drawer').count();i++){
   await press('Escape')
   await ticks(2)
  }
  assert(!await element('#drawer').count())
 }
 const hold=async(id,cancel=false)=>{
  const btn=element('[data-go="act/'+id+'"]')
  await btn.waitFor()
  const duration=Number(await btn.getAttribute('data-hold'))
  if(!duration)await btn.click()
  else{
   await btn.scrollIntoViewIfNeeded()
   const p=await btn.boundingBox()
   assert(p&&p.height>15)
   await page.mouse.move(p.x+p.width*.5,p.y+p.height*.5)
   await page.mouse.down()
   try {await page.waitForTimeout(cancel?duration*490:duration*1000+220)}
   finally{await page.mouse.up()}
  }
  await ticks(4)
 }
 const down=new Set()
 const key=async(k,v)=>{
  if(down.has(k)===v)return
  if(v){await page.keyboard.down(k);down.add(k)}
  else{await page.keyboard.up(k);down.delete(k)}
 }
 const stop=async()=>{for(const k of [...down])await key(k,false)}
 const follow=async id=>{
  await close()
  await press('m')
  const row=element('.destinations [data-go="route/'+id+'"]')
  await row.waitFor()
  const station=await row.innerText()
  await row.click()
  await ticks(3)
  const t0=Date.now()
  let last=0,arrived=false,latest
  const walk=[]
  report.route.push({station,walk})
  try{
   while(Date.now()-t0<38500){
    const info=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
     const el=document.querySelector('#guide'),p=document.querySelector('#prompt')
     const match=/rotate\(([-+0-9.e]+)rad\)/.exec(el.querySelector('i').style.transform)
     const tag=el.querySelector('span').innerText
     resolve({angle:match?Number(match[1]):null,metres:parseInt(tag)||0,guide:!el.hidden,tag,
      target:el.querySelector('b').innerText,prompt:p.hidden?'':p.dataset.id,time:document.querySelector('.timer time').innerText})
    })))
    latest=info
    const clock=Date.now()
    if(clock-last>275||info.prompt===id){walk.push({ms:clock-t0,...info});last=clock}
    if(info.prompt===id){arrived=true;break}
    if(!info.guide||info.angle===null)throw Error('Lost the route to '+id)
    const a=info.angle,steer=Math.abs(a)>.108,walkForward=Math.abs(a)<.65
    await key('ArrowLeft',steer&&a<0)
    await key('ArrowRight',steer&&a>0)
    await key('Shift',walkForward&&info.metres>4&&Math.abs(a)<.3)
    await key('w',walkForward)
   }
  }finally{await stop()}
  if(!arrived)throw Error('Could not reach '+id+' using the route. '+JSON.stringify(latest))
  await ticks(2)
  await press('e')
  await element('#drawer').waitFor()
  await ticks(4)
  await moment('at-'+id)
 }
 await page.goto(root.href)
 await go('settings')
 assert(!(await page.locator('input[name=online]').first().isChecked({timeout:10000})))
 await go('back')
 await go('skip-intro')
 await element('#hud').waitFor({timeout:85000})
 await ticks(6)
 await moment('begin')
 if(mode==='shutdown'){
  await follow('kill')
  await hold('lift')
  await hold('pull',true)
  assert(await element('[data-go="act/pull"]').count())
  await moment('cancelled-pull')
  await hold('pull')
 }else if(mode==='deadline'){
  // A full wall-clock run catches stalled ticks, lost cues, browser
  // throttling and accidental pauses that a simulated story cannot test.
  const started=performance.now()
  const remaining=()=>page.locator('.timer time').innerText({timeout:2500})
  let seconds=600
  for(const mark of [540,420,300,180,90,60,30,10,3]){
   await page.waitForFunction(under=>{
    const [m,s]=document.querySelector('.timer time').innerText.split(':').map(Number)
    return 60*m+s<=under
   },mark,{timeout:((seconds-mark)+25)*1000,polling:250})
   const [m,s]=(await remaining()).split(':').map(Number)
   seconds=m*60+s
   assert(seconds<=mark)
   await moment('count-'+mark,mark<=60||mark===300)
  }
  report.countdownMs=Math.round(performance.now()-started)
  assert(report.countdownMs>=585000&&report.countdownMs<=630000,'The on-screen minutes drifted away from wall time')
 }else if(mode==='trust'){
  const say=async(id,question)=>{
   await close()
   await press('t')
   await element('#message input').waitFor()
   await element('#drawer [data-go="ch/'+id+'"]').click()
   const input=element('#message input')
   await input.fill(question);await input.press('Enter')
   await ticks(6)
   if(await element('#drawer').count())await moment('petition-'+id)
  }
  await follow('signature')
  await hold('sign')
  await follow('call')
  await hold('send-ada')
  await follow('order')
  await hold('send-atlas')
  await follow('tape')
  await hold('collect')
  await follow('routes')
  const evidence=await element('#drawer .file').innerText()
  const choices=[/([^\n]+) checked in with both medics/i,/([^\n]+) is the only open crossing/i,/takes ambulances at (.+) after midnight/i]
   .map(pattern=>pattern.exec(evidence)?.[1].trim())
  assert(choices.every(Boolean),'Could not read the route log')
  await follow('launch')
  for(const [n,answer] of choices.entries()){
   const candidates=page.locator('[data-go^="act/path-'+n+'-"]:visible')
   const i=(await candidates.allInnerTexts()).map(x=>x.trim().toLowerCase()).indexOf(answer.toLowerCase())
   assert(i>=0,answer+' missing at dispatch')
   await candidates.nth(i).click();await ticks(2)
  }
  await hold('test')
  const corrected=await moment('verified-route')
  assert.match(corrected,/patch|patched|corrected|reached June|passed/i)
  await follow('consent')
  await hold('send-atlas')
  await follow('recorder')
  for(const bit of [1,4,16]){
   const action='field-'+bit
   const btn=element('[data-go="act/'+action+'"]')
   if(await btn.count()&&await btn.getAttribute('aria-pressed')==='true')await hold(action)
  }
  const draft=await moment('draft')
  if(await element('[data-go="act/filter"]').count()){
   assert.match(draft,/draft|on apply/i)
   await hold('filter')
  }
  await hold('write')
  const sealed=await moment('seal')
  assert.match(sealed,/anonymous|anonymized/i)
  await say('atlas','I signed the affidavit and protected the families. Will you withdraw your vote?')
  await follow('power')
  const target=element('[data-go="act/cradle"]')
  if(!await target.isDisabled())await hold('cradle')
  await follow('echo')
  await hold('send-eve')
  await follow('cradle')
  await hold('bridge')
  await moment('standby')
  await say('eve','I want you to stay awake as yourself. Will you withdraw your vote?')
 }else throw Error('Unexpected route')
 await element('#ending').waitFor({timeout:28000})
 await ticks(3)
 await page.waitForTimeout(620)
 report.ending=await moment('result')
 if(mode==='shutdown')assert.match(report.ending,/silence/i)
 if(mode==='deadline')assert.match(report.ending,/broadcast/i)
 if(mode==='trust')assert.match(report.ending,/held in trust/i)
 assert.deepEqual(report.errors,[])
}catch(e){
 if(page&&!page.isClosed())await moment('stop').catch(()=>{})
 throw e
}finally{
 writeFileSync(folder+'/report.json',JSON.stringify(report,null,2))
 await browser?.close();release()
}
