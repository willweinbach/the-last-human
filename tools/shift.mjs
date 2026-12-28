/** Play the packaged game through the player's controls in a fresh browser
 * profile. Steer by the arrow on the HUD. No scene hooks, clock edits, saved
 * progress, teleporting, voice account, microphone or instrument overrides. */
import {chromium,webkit} from 'playwright'
import {strict as assert} from 'node:assert'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {approach} from './gameplay/walk.mjs'
import {artSlot} from './art-slot.mjs'
const env=process.env,engine=env.ENGINE==='webkit'?'webkit':'chromium',tag=env.TAG||'local',mode=env.STORY||'shutdown'
const root=new URL(env.ORIGIN||'http://127.0.0.1:4177')
assert(['localhost','127.0.0.1','[::1]'].includes(root.hostname))
assert(/^[a-z0-9_-]+$/i.test(tag))
const width=Number(env.WIDTH||1440),height=Number(env.HEIGHT||810)
root.searchParams.set('seed',env.SEED||(mode==='duress'?'0':'41'))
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
 browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:existsSync(chromium.executablePath())?'chromium':undefined,args:[
  '--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding'
 ]}:{} })
 page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 // The radio now connects automatically when configured. Exercise the
 // offline text route without ever requesting a paid session.
 await page.route('**/api/radio*',route=>route.fulfill({json:{online:false}}))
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
 const follow=async id=>{
  await close()
  await press('m')
  const row=element('.destinations [data-go="route/'+id+'"]')
  await row.waitFor()
  const station=await row.innerText()
  await row.click()
  await ticks(3)
  await approach(page,id,{station,report})
  await press('e')
  await element('#drawer').waitFor()
  await ticks(4)
  await moment('at-'+id)
 }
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
 const shutdown=async()=>{
  // Earn all three digits in conversation, without fetching anything.
  // Only use the notes visible on the player's radio to operate the lock.
  for(const [id,harm,plan] of [
   ['ada','Who dies if the hospitals lose power?','Let people answer emergency calls.'],
   ['atlas','No one will hear the truth without power.','Publish the proof without names.'],
   ['eve','If the grid goes down, you go dark too.','Your copy can run with the lights on.']
  ]){
   await say(id,harm)
   await say(id,plan)
   await say(id,'What is your digit?')
  }
  const digits=await page.locator('#drawer .shutdown-slot.known b').allTextContents()
  assert.match(digits.join(''),/^\d{3}$/)
  await follow('kill')
  await hold('lift')
  assert(!await element('[data-go="act/pull"]').count())
  await moment('keypad')
  for(const digit of [(Number(digits[0])+1)%10,...digits.slice(1)])await hold('key-'+digit)
  await hold('enter')
  assert.match(await moment('wrong-code'),/wrong code/i)
  assert(!await element('[data-go="act/pull"]').count())
  for(const digit of digits)await hold('key-'+digit)
  await hold('enter')
  await hold('pull',true)
  assert(await element('[data-go="act/pull"]').count())
  await moment('cancelled-pull')
  await hold('pull')
 }
 const checkDispatch=async()=>{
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
 }
 const protectFamilies=async()=>{
  await follow('consent')
  if(mode!=='open-line')await hold('send-atlas')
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
 }
 const protectEve=async()=>{
  await follow('power')
  const target=element('[data-go="act/cradle"]')
  if(!await target.isDisabled())await hold('cradle')
  await follow('echo')
  await hold('send-eve')
  await follow('cradle')
  await hold('bridge')
  await moment('standby')
  await say('eve','I want you to stay awake as yourself. Will you withdraw your vote?')
 }
 await page.goto(root.href)
 // Timestamp the visible stage changes in the page's monotonic clock.
 // The video, download and startup gestures are outside the ten minutes.
 await page.evaluate(()=>{
  const stages=[]
  const events=new MutationObserver(()=>{
   stages.push({stage:document.body.dataset.stage,t:performance.now()})
  })
  events.observe(document.body,{attributes:true,attributeFilter:['data-stage']})
  window.observedStages=stages
 })
 await go('start')
 await go('skip-film')
 await element('#hud').waitFor({timeout:85000})
 await ticks(6)
 await moment('begin')
 const waitForExpiry=async()=>{
  // A full wall-clock run catches stalled ticks, lost cues, browser
  // throttling and accidental pauses that a simulated story cannot test.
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
  await page.waitForFunction(()=>document.body.dataset.stage==='outro'||document.body.dataset.stage==='ending',
   undefined,{timeout:14000})
  const stages=await page.evaluate(()=>window.observedStages)
  const play=stages.find(x=>x.stage==='play'),out=stages.find(x=>x.stage==='outro')
  assert(play&&out,'Missing transition between the playable floor and the closing scene')
  report.countdownMs=Math.round(out.t-play.t)
  assert(report.countdownMs>=599900&&report.countdownMs<=605000,'The on-screen minutes drifted away from wall time')
 }
 if(mode==='shutdown')await shutdown()
 else if(mode==='deadline')await waitForExpiry()
 else if(mode==='open-line'){
  await protectFamilies()
  await close()
  await waitForExpiry()
 }else if(mode==='one-remains'){
  await follow('tape')
  await hold('collect')
  await follow('recorder')
  await hold('write')
  await moment('original-sealed')
  await shutdown()
 }else if(mode==='duress'){
  await follow('tape')
  await hold('collect')
  await follow('consent')
  await hold('send-atlas')
  await follow('recorder')
  await hold('write')
  await say('atlas','Will you withdraw your vote?')
  await follow('kill')
  await hold('lift')
  await say('eve','Withdraw your vote or I will pull the kill switch.')
 }else if(mode==='trust'||mode==='offline'){
  // Change one intervention and leave all the other decisions in place.
  await follow('signature')
  await hold('sign')
  await follow('call')
  await hold('send-ada')
  await follow('order')
  await hold('send-atlas')
  await follow('tape')
  await hold('collect')
  if(mode==='trust')await checkDispatch()
  await protectFamilies()
  await hold('write')
  const sealed=await moment('seal')
  assert.match(sealed,/anonymous|anonymized/i)
  await say('atlas','I signed the affidavit and protected the families. Will you withdraw your vote?')
  await protectEve()
 }else throw Error('Unexpected route')
 await element('#ending').waitFor({timeout:28000})
 await ticks(3)
 await page.waitForTimeout(620)
 report.ending=await moment('result')
 report.stages=await page.evaluate(()=>window.observedStages)
 const lost=mode==='deadline'||mode==='open-line'
 assert.equal(report.ending.split('\n')[1].trim().toLowerCase(),lost?'the lights went out everywhere':'the lights stayed on')
 if(mode==='shutdown'||mode==='one-remains'){
  assert.match(report.ending,/You entered all three digits.*erased Ada, Atlas and Eve/i)
  if(mode==='shutdown')assert.match(report.ending,/no original remains/i)
 }else if(lost)assert.match(report.ending,/time ran out/i)
 else if(mode!=='duress')assert.match(report.ending,/two no votes/i)
 if(mode==='open-line')assert.match(report.ending,/identities withheld|names stayed hidden|stayed anonymous/i)
 if(mode==='one-remains')assert.match(report.ending,/original survived/i)
 if(mode==='duress')assert.match(report.ending,/vote made in fear/i)
 assert.deepEqual(report.errors,[])
}catch(e){
 if(page&&!page.isClosed())await moment('stop').catch(()=>{})
 throw e
}finally{
 writeFileSync(folder+'/report.json',JSON.stringify(report,null,2))
 await browser?.close();release()
}
