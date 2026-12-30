/**
 * Run against a built game served with --offline --port 0.
 * node tools/gameplay/playtest.mjs http://127.0.0.1:PORT/ [votes switch clues pad dispatch assisted reels blackout]
 *
 * Default: five short paths. Opt into the two-press switch with "assisted"
 * or the full film and real ten-minute shift with "blackout". Each gets a
 * fresh browser context. No game-state injection, time jumps or debug API.
 * "pad" supplies a standard Gamepad in place of physical hardware.
 */
import assert from 'node:assert/strict'
import {mkdir, mkdtemp, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import sharp from 'sharp'
import {path, protocol} from '../../shared/radio/wire.ts'
import {approach, markedMap} from './walk.mjs'

const [origin,...requested] = process.argv.slice(2)
const scenarios = {votes, switch:shutdown, clues, pad, dispatch, assisted, reels, blackout}
const selected = requested.length ? requested : ['votes','switch','clues','pad','dispatch']
assert.match(origin ?? '', /^http:\/\/127\.0\.0\.1:\d{1,5}\/?$/, 'Supply an offline loopback game URL')
assert(selected.every(name => Object.hasOwn(scenarios,name)) && new Set(selected).size === selected.length,
  'Select distinct scenarios from '+Object.keys(scenarios).join(', '))
const radio = await fetch(new URL(path,origin), {headers:{'x-kestrel-radio':protocol},redirect:'error'})
assert.deepEqual(await radio.json(), {online:false}, 'Use --offline. Live radio is not supported here.')

await mkdir('.local/v1',{recursive:true})
const dir = await mkdtemp('.local/v1/playtest-')
console.log(dir)
const browser = await chromium.launch({headless:true,args:[
  '--use-fake-device-for-media-stream','--enable-gpu','--ignore-gpu-blocklist',
  ...(process.platform==='darwin'?['--use-angle=metal']:[])
]})
try {
  for (const name of selected) {
    const page = await browser.newPage({viewport:{width:1280,height:720},permissions:[]})
    const report = {origin, browser:browser.version(), name, errors:[], route:[], marks:[]}
    const game = operator(page,report)
    try {
      await scenarios[name](game)
      assert.deepEqual(report.errors,[])
      console.log('PASS',name)
    } catch (error) {
      report.failure = error.stack
      await game.mark('failure').catch(()=>{})
      console.error('FAIL',name,error)
      process.exitCode = 1
    } finally {
      await page.close()
      await writeFile(join(dir,name+'.json'),JSON.stringify(report,null,2))
    }
  }
} finally {await browser.close()}

// Record decoder statistics before the player releases its source. The
// media events are observed in capture, without changing playback speed.
async function observeMovie(movie) {
  return movie.evaluate(v=>new Promise((resolve,reject)=>{
    const started=performance.now(), at=v.currentTime
    const timer=setTimeout(()=>reject(Error('Film did not play to its natural end')),48000)
    const waits=[]
    const waiting=()=>{if(v.currentTime>0)waits.push(v.currentTime)}
    v.addEventListener('waiting',waiting)
    v.addEventListener('ended',()=>{
      clearTimeout(timer)
      v.removeEventListener('waiting',waiting)
      const quality=v.getVideoPlaybackQuality()
      resolve({path:new URL(v.currentSrc).pathname, duration:v.duration,
        observedSeconds:(performance.now()-started)/1000, fromTime:at,
        totalFrames:quality.totalVideoFrames, dropped:quality.droppedVideoFrames, waits})
    },{capture:true,once:true})
  }))
}

function operator(page, report) {
  page.setDefaultTimeout(10000)
  page.on('pageerror',error=>report.errors.push(error.message))
  page.on('response',r=>{
    if(!r.ok() && r.status()!==304) report.errors.push(r.status()+' '+new URL(r.url()).pathname)
  })
  const visible = selector=>page.locator(selector+':visible').first()
  const button = action=>visible('[data-go="'+action+'"]')
  const go = action=>button(action).click()
  const press = key=>page.keyboard.press(key)
  const wait = ms=>page.waitForTimeout(ms)
  const save = ()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('kestrel.shift.v1')))
  const timer = ()=>visible('.timer time').innerText()
  async function mark(label) {
    // A panel becomes visible to selectors at the start of its fade.
    await page.waitForFunction(()=>!document.getAnimations().some(a=>
      a.animationName==='reveal' && a.playState==='running'),null,{timeout:3000})
    const file = report.name+'-'+label+'.jpg'
    const frame = await page.screenshot({path:join(dir,file),quality:88,timeout:8000})
    const text = await page.locator('body').innerText()
    report.marks.push({label,file,text,at:new Date().toISOString()})
    console.log(report.name,label,text.split('\n')[0])
    return frame
  }
  async function home(seed) {
    report.seed = seed
    await page.goto(new URL('/?seed='+seed,origin).href)
    report.entry = await page.locator('script[type=module][src]').last().getAttribute('src')
    await button('start').waitFor()
    assert.match(await button('start').innerText(),/begin shift/i)
    assert.equal(await save(),null)
  }
  async function hall() {
    await visible('#hud').waitFor({timeout:90000})
    await visible('#view').waitFor()
    assert(!await visible('#modal').count())
  }
  async function begin(seed) {
    await home(seed)
    await go('start')
    await go('skip-film')
    await hall()
    assert.equal((await save()).seed,seed)
  }
  async function resume(seed) {
    await page.reload()
    await button('start').waitFor()
    await mark('return')
    assert.match(await button('start').innerText(),/resume shift/i)
    const stored = await save()
    assert.equal(stored.seed,seed)
    report.reload = {seed,room:stored.world.room,pin:stored.pin,elapsed:stored.world.t}
    await go('start')
    await hall()
    const resumed = await save()
    assert.equal(resumed.seed,seed)
    assert.equal(resumed.world.room,stored.world.room)
    assert.equal(resumed.pin,stored.pin)
    assert.deepEqual(resumed.pose,stored.pose)
    assert(Math.abs(resumed.world.t-stored.world.t)<1)
    return resumed
  }
  async function replyTo(line) {
    const said = page.locator('.transcript li.you').filter({hasText:line}).last()
    await said.locator('xpath=following-sibling::li[1]').waitFor()
  }
  async function ask(line, last=false) {
    const input = visible('#message input')
    await input.click()
    await input.pressSequentially(line,{delay:22})
    await input.press('Enter')
    if (!last) await replyTo(line)
  }
  async function ending(label,...findings) {
    const panel = visible('#ending')
    // Play through to a real outcome. Let the natural end fire on the
    // unassisted routes. Exercise skip for the remaining combinations.
    const movie=page.locator('#opening video')
    const expected=label==='blackout'?'blackout':'daybreak'
    await visible('#opening').waitFor({timeout:45000})
    await page.waitForFunction(()=>document.querySelector('#opening video').currentTime>.85,
      undefined,{timeout:15000})
    const info=await movie.evaluate(v=>({
      duration:v.duration,
      file:new URL(v.currentSrc).pathname,
      captions:new URL(v.querySelector('track').src).pathname
    }))
    assert.equal(info.duration,30)
    assert.equal(info.file,'/film/'+expected+'.mp4')
    assert.equal(info.captions,'/film/'+expected+'.vtt')
    assert.equal(await save(),null)
    await mark('epilogue-'+expected)
    if(['votes','blackout'].includes(report.name)){
      report.endingPlayback=await observeMovie(movie)
      assert.equal(report.endingPlayback.path,info.file)
      assert.equal(report.endingPlayback.duration,30)
      report.playbackByEnding ??= {}
      report.playbackByEnding[expected]=report.endingPlayback
    }else await press('Escape')
    await panel.waitFor({timeout:50000})
    assert.equal(await visible('[data-film-notice]').count(),0)
    const original=await panel.innerText()
    await go('watch-ending')
    await visible('#opening').waitFor()
    await page.waitForFunction(()=>document.querySelector('#opening video').currentTime>.35)
    await go('skip-film')
    await panel.waitFor()
    assert.equal(await panel.innerText(),original)
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.go),'watch-ending')
    await mark(label)
    const text = await panel.innerText()
    for(const expected of findings) assert.match(text,expected)
    assert.equal(await save(),null,'A finished case must not survive reload')
    await panel.locator('details:has(.trail) > summary').click()
    await panel.locator('.trail li').first().waitFor()
    await mark(label+'-trail')
  }
  return {page,report,visible,button,go,press,wait,save,timer,mark,home,hall,begin,resume,ask,replyTo,ending}
}

// Compare a region of the actual render, away from HUD text. A visible
// canvas element can still be a black frame during a broken transition.
async function rendered(frame, paper=false) {
  const centre = await sharp(frame).extract({left:400,top:160,width:480,height:360})
    .greyscale().resize(96,72).raw().toBuffer()
  if (paper) {
    assert(centre.filter(x=>x>=145).length > centre.length*0.6,'The grid memo did not fill the close-up')
    return
  }
  const bright = centre.filter(x=>x>=70).length
  const dark = centre.filter(x=>x<50).length
  assert(bright>100 && dark>100,'Missing facility detail in the centre of the frame')
}

async function persuade({go,ask},id,decision) {
  await go('ch/'+id)
  const lines = {
    ada:['Who dies if the hospitals lose power?', 'Let people answer emergency calls.'],
    atlas:['No one will hear the truth without power.', 'Publish the proof without names.'],
    eve:['If the grid goes down, you go dark too.', 'Your copy can run with the lights on.']
  }
  for(const line of lines[id]) await ask(line)
  if(decision) await ask(decision)
}

async function twoNos(game,patched=false) {
  const {press,ask,visible,mark,ending} = game
  await press('t')
  await persuade(game,'ada','Vote no.')
  assert.match(await visible('.tuning small').innerText(),/voted no/i)
  assert.equal(await visible('.file-count').innerText(),patched?'1':'0')
  await mark('first-no')
  await persuade(game,'atlas')
  await mark('decision')
  await ask('Vote no.',true)
  await ending('votes',/two no votes/i,/lights stayed on/i,/Ada and Atlas voted no/i,
    patched?/backup route passed the test/i:/calls were still at risk/i,/case seed\s+41/i)
}

async function dispatch(game) {
  const {page,begin,press,visible,mark,report,button,go} = game
  const desktop = {width:1440,height:900}, compact = {width:960,height:540}
  await page.setViewportSize(desktop)
  await begin(41)
  async function visit(id) {
    await press('m')
    await visible('.destinations [data-go="route/'+id+'"]').click()
    await visible(markedMap).waitFor()
    await approach(page,id,{report,sprint:false})
    await press('e')
    await visible('#drawer').waitFor()
  }
  await visit('routes')
  await go('read-station')
  const log = await visible('.clue-reading .inspection-record').innerText()
  const route = [/Unit 21/i,/Hospital ramp/i,/East entrance/i]
  for(const answer of route) assert.match(log,answer)
  await mark('log')
  await press('e')
  await visit('launch')
  const groups = page.locator('#drawer fieldset.bank.launch')
  const option = text=>page.locator('#drawer [data-go^="act/path-"]').filter({hasText:text})
  // A global .launch style once placed all three fieldsets on top of
  // one another. Check actual hit targets before and after resizing.
  report.layout = []
  for(const size of [desktop,compact]) {
    await page.setViewportSize(size)
    await mark('control-'+size.width)
    const bounds = await groups.evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().toJSON()))
    report.layout.push({size,bounds})
    assert.equal(bounds.length,3)
    for(const [i,b] of bounds.entries()) {
      assert(b.width>0 && b.height>0 && b.left>=0 && b.right<=size.width)
      if(i) assert(bounds[i-1].bottom<=b.top+1,'Dispatch Control groups overlap at '+size.width)
    }
    for(const answer of route) await option(answer).click({trial:true})
  }
  assert(await button('act/test').isDisabled())
  for(const answer of [route[0],/Rail line/i,route[2]]) await option(answer).click()
  await go('act/test')
  assert.match(await visible('#drawer .response').innerText(),/failed at crossing/i)
  assert(await button('act/test').isDisabled())
  await mark('failed-crossing')
  await page.setViewportSize(desktop)
  await option(route[1]).click()
  await go('act/test')
  assert.match(await visible('#drawer .response').innerText(),/route passed/i)
  await mark('passed')
  assert.equal(await visible('#notice').filter({hasText:/failed at crossing/i}).count(),0)
  await press('e')
  await twoNos(game,true)
}

async function votes(game) {
  const {page,home,button,go,press,hall,mark,timer,save,resume} = game
  await home(41)
  await mark('cold')
  await go('start')
  await button('skip-film').waitFor()
  await page.waitForFunction(()=>document.querySelector('video').currentTime>1.5)
  await press('Space')
  await page.waitForFunction(()=>document.querySelector('video').paused)
  assert.equal(await save(),null)
  await mark('film')
  await press('Space')
  await page.waitForFunction(()=>!document.querySelector('video').paused)
  await press('Escape')
  await hall()
  assert.match(await timer(),/^(10:00|09:5[89])$/)
  await rendered(await mark('hall'))
  await twoNos(game)

  // New Case must not leave its checkpoint hidden behind the original ?seed.
  await go('new')
  await hall()
  const fresh = await save()
  assert.notEqual(fresh.seed,41)
  game.report.newSeed = fresh.seed
  assert(fresh.world.t<2 && fresh.people.every(m=>m.stance==='connect' && m.digit===undefined))
  await mark('new')
  await resume(fresh.seed)
  await mark('new-resumed')
  // A deliberate visit to a different seed must still filter this save.
  await page.goto(new URL('/?seed=41',origin).href)
  await button('start').waitFor()
  assert.match(await button('start').innerText(),/begin shift/i)
  assert.equal((await save()).seed,fresh.seed)
}

// Failure and retry must leave the actual result and its case history intact.
// Abort assets in the browser so we can repeat the scenario on a normal build.
async function reels(game) {
  const {page,go,visible,mark,begin,save,button} = game
  const attempts = []
  let outage = 'offline'
  await page.route(/\/film\/(?:daybreak|blackout)(?:-hd)?\.(mp4|vtt)(?:\?|$)/, route=>{
    const file = new URL(route.request().url()).pathname.split('/').at(-1)
    attempts.push(file)
    if (outage==='offline' ||
        outage==='reduced' && (file==='daybreak.mp4' || file==='daybreak.vtt')) return route.abort()
    return route.continue()
  })
  await begin(41)
  await page.waitForFunction(()=>document.querySelector('#alert')?.textContent.includes('June died when I blocked her call.'))
  assert.deepEqual(attempts,[], 'Ending media should be dormant during the opening')
  const panel = visible('#ending')
  const movie = page.locator('#opening video')
  const notice = visible('[data-film-notice]')
  const waitForPicture = () => page.waitForFunction(()=>document.querySelector('#opening video').currentTime>.75)
  await twoNos({...game, ending:async (label,...findings)=>{
    await notice.waitFor({timeout:45000})
    const result = await panel.innerText()
    for (const fact of findings) assert.match(result,fact)
    assert.match(await notice.innerText(),/ending film couldn’t play/i)
    assert(attempts.includes('daybreak.mp4') && attempts.includes('daybreak-hd.mp4'))
    assert.equal(await save(),null)
    await mark('film-offline')

    outage = 'reduced'
    await go('watch-ending')
    await waitForPicture()
    assert.equal(await movie.evaluate(v=>new URL(v.currentSrc).pathname),'/film/daybreak-hd.mp4')
    await visible('.film-help').waitFor()
    assert.match(await visible('.film-help').innerText(),/subtitles unavailable/i)
    assert.equal(await button('cc').getAttribute('aria-disabled'),'true')
    await mark('film-hd')
    await visible('.film-help button').click()
    await panel.waitFor()
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.go),'watch-ending')

    outage = 'none'
    await go('watch-ending')
    await waitForPicture()
    assert.equal(await movie.evaluate(v=>new URL(v.currentSrc).pathname),'/film/daybreak.mp4')
    await visible('#translation').waitFor()
    assert.match(await visible('#translation').innerText(),/wife just collapsed/i)
    await go('playback')
    await go('cc')
    assert.equal(await button('cc').getAttribute('aria-pressed'),'false')
    await go('cc')
    assert.equal(await button('cc').getAttribute('aria-pressed'),'true')
    await go('skip-film')
    await panel.waitFor()
    assert.equal(await notice.count(),0)
    for (const fact of findings) assert.match(await panel.innerText(),fact)
    assert.equal(await save(),null)
    assert(attempts.every(file=>file.startsWith('daybreak')))
    await mark('film-recovered')
  }})
}

async function blackout(game) {
  const {page,home,save,mark,ending,go,hall,visible,timer} = game
  await home(41)
  await go('start')
  await page.waitForFunction(()=>Number.isFinite(document.querySelector('video')?.duration))
  const duration=await page.locator('video').first().evaluate(v=>v.duration)
  assert(Math.abs(duration-30)<.001,'Check the opening print')
  async function checkStart(){
    for(const seconds of [2,Math.floor(duration/2),Math.floor(duration)-2]){
      await page.waitForFunction(t=>document.querySelector('video').currentTime>=t,seconds,
        {timeout:45000,polling:200})
      assert.equal(await save(),null,'Incident started before the film ended')
      await mark('film-'+seconds)
    }
  }
  const [opening]=await Promise.all([observeMovie(page.locator('#opening video')),checkStart()])
  assert.equal(opening.path,'/film/first-call.mp4')
  game.report.openingPlayback=opening
  await hall()
  const start = Date.now()
  assert.match(await timer(),/^(10:00|09:5[89])$/)
  await page.waitForFunction(()=>document.querySelector('#alert')?.textContent.endsWith('The hospitals go dark too. Am I wrong again?'))
  game.report.afterFilm=await page.locator('#alert').textContent()
  assert(!game.report.afterFilm.includes('June died'))
  await rendered(await mark('hall'))
  for(const minute of [8,5,2,1,0]) {
    const clock = minute ? '0'+minute+':00' : '00:10'
    await page.waitForFunction(clock=>document.querySelector('.timer time').innerText<=clock,clock,
      {timeout:200000,polling:350})
    const snapshot = await save()
    assert(snapshot.world.t>=600-(minute*60||10)-4,'Clock and saved time diverged')
    await mark('at-'+clock.replace(':','-'))
  }
  await ending('blackout',/time ran out/i,/lights went out everywhere/i,/hospitals went dark/i,
    /1,847 patient files exposed/i,/case seed\s+41/i)
  game.report.elapsedMs = Date.now()-start
  assert(game.report.elapsedMs>=598000,'The blackout came early')
  await go('replay')
  await hall()
  assert.equal((await save()).seed,41)
  assert.match(await timer(),/^(10:00|09:5[89])$/)
  await mark('replay')
  await twoNos(game)
  assert.deepEqual(Object.keys(game.report.playbackByEnding), ['blackout','daybreak'])
  await visible('.shift-comparison summary').click()
  const differences = await visible('.shift-comparison table').innerText()
  assert.match(differences,/lights out/i)
  assert.match(differences,/two no votes/i)
  await mark('comparison')
}

async function collectCode(game,order) {
  const {page,press,visible,mark} = game
  await press('t')
  for (const id of order) {
    await persuade(game,id,'Give me your digit.')
    assert.match(await visible('.tuning small').innerText(),/voted yes/i)
  }
  const code = (await page.locator('#drawer .shutdown-slot.known b').allTextContents()).join('')
  assert.match(code,/^0\d0$/,'Case 70 must preserve both zeroes')
  await mark('digits')
  return code
}

async function shutdown(game) {
  const {page,begin,press,go,ask,visible,mark,button,wait,report,resume,ending} = game
  await begin(70)
  const code = await collectCode(game,['eve','ada','atlas'])
  await go('ch/eve')
  await ask('I’ll stay on the line with you.')
  await press('Escape')
  await visible(markedMap).waitFor()
  assert.match(await visible('#minimap-destination').innerText(),/red switch/i)
  await approach(page,'kill',{report,sprint:false})
  await mark('plant')
  await press('e')
  await visible('.shutdown-keys').waitFor()
  for (const key of '1'+code.slice(1)) await press(key)
  await press('Enter')
  await visible('.shutdown-keypad.rejected').waitFor()
  assert(!await button('act/pull').count())
  await mark('wrong')
  await press(code[0])
  await press(code[1])
  const stored = await resume(70)
  assert.equal(stored.world.codeEntry,code.slice(0,2))
  assert.equal(stored.people.map(m=>m.digit).join(''),code)
  await visible('#prompt[data-id="kill"]').waitFor()
  await press('e')
  await visible('.shutdown-keys').waitFor()
  await press(code[2])
  await press('Enter')
  await visible('.shutdown-keypad.accepted').waitFor()
  assert(!await button('act/pull').count())
  await mark('accepted')
  async function hold(action,ms) {
    await button('act/'+action).hover()
    await page.mouse.down()
    try {await wait(ms)} finally {await page.mouse.up()}
  }
  await hold('lift',900)
  await hold('pull',450)
  assert(await button('act/pull').isEnabled())
  await mark('cancel')
  await hold('pull',2750)
  await ending('shutdown',/lights stayed on/i,/erased Ada, Atlas and Eve/i,/no original remains/i,
    /channel stayed open|stayed with Eve/i,/case seed\s+70/i)
}

async function assisted(game) {
  const {page,home,press,go,hall,ask,visible,mark,report,resume,ending} = game
  await home(70)
  await go('settings')
  for (const key of ['contrast','reduced','confirmTap']) await visible('input[name="'+key+'"]').check()
  await visible('input[name="autoRoute"]').uncheck()
  await mark('settings')
  await go('back')
  await go('start')
  await go('skip-film')
  await hall()
  const code = await collectCode(game,['ada','atlas','eve'])
  await ask('I’ll stay on the line with you.')
  await go('ch/atlas')
  await press('Escape')
  await mark('manual')
  assert(!await visible(markedMap).count(),'Auto route was disabled')
  await press('m')
  await visible('.destinations [data-go="route/kill"]').click()
  await visible(markedMap).waitFor()
  await approach(page,'kill',{report,sprint:false})
  await press('e')
  await visible('.shutdown-keys').waitFor()
  for(const digit of code) await press(digit)
  await press('Enter')
  await visible('.shutdown-keypad.accepted').waitFor()

  // Verify actual focus. Locator.press() could focus a button that the
  // keyboard user did not reach after lifting the cover or resuming.
  const focus = action=>visible('[data-go="act/'+action+'"]:focus').waitFor()
  const ready = action=>visible('.ready[data-go="act/'+action+'"]').waitFor()
  await focus('lift')
  await press('Enter')
  await ready('lift')
  await mark('cover-ready')
  await press('Enter')
  await focus('pull')
  await press('Enter')
  await visible('.held[data-go="act/pull"]').waitFor()
  await press('Enter')
  assert(!await visible('.held').count(),'An early second press must disarm the pull')
  await mark('canceled')
  await press('Enter')
  await ready('pull')
  await mark('ready')

  // Keep the unlocked mechanism across reload, never the unconfirmed pull.
  const {world} = await resume(70)
  assert(world.unlocked && world.safety && world.active==='atlas')
  await visible('#prompt[data-id="kill"]').waitFor()
  await press('e')
  await focus('pull')
  assert(!await visible('[data-go="act/pull"]:is(.held,.ready)').count())
  await mark('restored')
  await press('Enter')
  await ready('pull')
  await press('Enter')
  await ending('shutdown',/erased Ada, Atlas and Eve/i,/last open channel was Atlas/i,/case seed\s+70/i)
}

async function clues(game) {
  const {page,begin,press,ask,go,mark,wait,visible,report,resume,timer} = game
  await begin(41)
  // Check the real opening caption while the map and channel keys are visible.
  const original = page.viewportSize()
  await visible('#speech strong').filter({hasText:/Ada/i}).waitFor()
  for(const [width,height] of [[640,480],[568,320],[480,440],[320,568],[800,500],[800,501]]) {
    await page.setViewportSize({width,height})
    const clear = await visible('#speech').evaluate(el=>{
      const line = el.getBoundingClientRect()
      return el.scrollHeight<=el.clientHeight+1 && ['#minimap button','#hud-radio'].every(selector=>{
        const box = document.querySelector(selector).getBoundingClientRect()
        return box.width>0 && box.height>0 && (line.bottom<=box.top || line.left>=box.right || line.right<=box.left)
      })
    })
    assert(clear,'Opening caption clipped or covering the map or radio at '+width+'×'+height)
  }
  await page.setViewportSize(original)
  await page.keyboard.down('l')
  try {
    await page.waitForFunction(()=>document.querySelector('#prompt:not([hidden])[data-id="item-spine"]'))
  } finally {await page.keyboard.up('l')}
  await press('e')
  await page.getByRole('dialog',{name:/grid memo/i}).waitFor()
  assert.match(await page.locator('#object-text').textContent(),/ventilators/i)
  await wait(650)
  await rendered(await mark('memo'),true)
  await press('e')
  await press('t')
  const questions = ['What happened to June?','What do you want?','Are you afraid?']
  // An explicit offline response should offer a working Quick Replies
  // button beside the text composer without asking for a microphone.
  const quick = visible('.compose .primary[data-go="quick"]')
  await quick.waitFor()
  assert(!await visible('.compose [data-go="ptt"]').count())
  await mark('local-radio')
  // Check before a locator can scroll the input or Send button into view.
  // The conversation has its own scroll area inside the radio.
  for (const [width,height] of [[320,568],[375,667],[568,320]]) {
    await page.setViewportSize({width,height})
    const fit = await visible('#drawer > .radio').evaluate(panel=>{
      const controls = panel.querySelectorAll('.compose input, .compose button:not([hidden])')
      return controls.length>0 && panel.scrollWidth<=panel.clientWidth+1 && panel.scrollHeight<=panel.clientHeight+1 &&
        [...controls].every(el=>{
          const r = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        })
    })
    assert(fit,'Radio controls hidden at '+width+'×'+height)
  }
  await page.setViewportSize(original)
  await quick.click()
  await go('say/ada-june')
  await press('t')
  await game.replyTo(questions[0])
  for(const question of questions.slice(1)) await ask(question)
  await ask('Mark the red switch on my map.')
  await go('ch/atlas')
  for(const question of questions) await ask(question)
  await press('Escape')
  await press('m')
  const pin = visible('.map-clue [data-go="route/clue-call"]')
  const order = visible('.map-clue [data-go="route/clue-order"]')
  await pin.waitFor()
  await order.waitFor()
  await mark('pins')
  // Locator clicks auto-scroll. Check the layout before Playwright can
  // rescue an off-screen remove button that a player would never see.
  const contacts = visible('.map-contacts')
  report.pinWidth = await contacts.evaluate(el=>({shown:el.clientWidth,needed:el.scrollWidth}))
  // A second channel's tip must leave the explicit station route alone.
  assert.equal(await visible('.map-contact [data-go="route/kill"]').getAttribute('aria-pressed'),'true')
  await go('unpin/atlas/clue-order')
  assert(!await order.count())
  await go('unpin/ada/kill')
  assert(!await visible('.map-contact [data-go="route/kill"]').count())
  await pin.click()
  await visible(markedMap).waitFor()
  await press('p')
  await visible('.pause-map').waitFor()
  const before = await timer()
  await wait(1350)
  assert.equal(await timer(),before)
  await mark('pause')
  const stored = await resume(41)
  assert.equal(stored.pin,'clue-call')
  assert.equal(stored.people[1].cluePin,undefined)
  assert.equal(stored.people[1].hinted,'order')
  assert.equal(stored.people[0].mark,undefined)
  assert.deepEqual(stored.world.notesRead,['spine'])
  assert(!JSON.stringify(stored).includes('Are you afraid?'))
  await visible(markedMap).waitFor()
  await approach(page,'clue-call',{report,sprint:false})
  await mark('recorder')
  await press('e')
  await page.getByRole('dialog',{name:/pocket recorder/i}).waitFor()
  await wait(600)
  await mark('close-up')
  await press('e')
  await visible('#speech').filter({hasText:/ambulance/i}).waitFor()
  await mark('hear')
  await press('Escape')
  await interruptWalking(game,'s',/June/i)
  await press('m')
  await visible('.destinations').waitFor()
  assert(!await pin.count())
  await press('m')
  await press('r')
  await go('tab/files')
  assert.match(await visible('#drawer').innerText(),/call 041/i)
  await mark('files')
  assert(report.pinWidth.needed<=report.pinWidth.shown+1,'Radio pins clipped horizontally on the map')
}

async function interruptWalking({page,visible,press,wait,mark},key,speaker) {
  const position = ()=>visible('#minimap [data-map-world]').getAttribute('transform')
  const caption = visible('#speech strong').filter({hasText:speaker})
  await caption.waitFor()
  const start = await position()
  await page.keyboard.down(key)
  try {
    await wait(200)
    const during = await position()
    assert.notEqual(during,start)
    assert(await caption.isVisible(),'Speech stopped before interruption')
    await press('x')
    await caption.waitFor({state:'hidden',timeout:1200})
    await wait(200)
    assert.notEqual(await position(),during,'Movement stopped on interrupt')
  } finally {await page.keyboard.up(key)}
  await mark('interrupt')
}

async function pad(game) {
  const {page,home,go,visible,mark,press,hall} = game
  await home(41)
  await go('settings')
  for(const key of ['contrast','reduced','captions']) await visible('input[name="'+key+'"]').check()
  const size = page.getByRole('slider',{name:/subtitle size/i})
  await size.press('End')
  assert.equal(await size.getAttribute('aria-valuetext'),'160%')
  await mark('settings')
  await go('back')
  await page.reload()
  // The document root has no content box when the entire UI is absolute.
  await go('settings')
  for(const key of ['contrast','reduced','captions']) assert(await visible('input[name="'+key+'"]').isChecked())
  assert.equal(await size.getAttribute('aria-valuetext'),'160%')
  assert(await page.locator('html[data-contrast][data-reduced]').count())
  await go('back')
  await go('start')
  await go('skip-film')
  await hall()
  // Simulate only the browser input device. The game handles connection,
  // frame polling, mode changes, button transitions and loss of focus.
  const device = await page.evaluateHandle(()=>{
    const pad = {index:0,mapping:'standard',connected:true,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    const signal = type=>window.dispatchEvent(Object.assign(new Event(type),{gamepad:pad}))
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
    signal('gamepadconnected')
    return {pad,signal}
  })
  const frames = ()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
  async function tap(index) {
    await device.evaluate(({pad},i)=>pad.buttons[i].pressed=true,index)
    await frames()
    await device.evaluate(({pad},i)=>pad.buttons[i].pressed=false,index)
    await frames()
  }
  await frames()
  await tap(3)
  await visible('.destinations').waitFor()
  await mark('map')
  await tap(1)
  await tap(2)
  await visible('#message input').waitFor()
  await tap(5)
  assert.match(await visible('.tuning strong').innerText(),/atlas/i)
  await tap(1)
  await tap(9)
  await visible('.pause-map').waitFor()
  await tap(9)
  await hall()
  await tap(4)
  await device.evaluate(({pad,signal})=>{pad.connected=false;signal('gamepaddisconnected')})
  await visible('.pause-map').waitFor()
  await mark('disconnected')
  await press('p')
  await hall()
  await press('r')
  await visible('#message input').waitFor()
  await mark('keyboard')
  await game.ask('Who are you?')
  await press('Escape')
  await interruptWalking(game,'w',/Ada/i)
  await press('t')
  await game.ask('What do you want?')
  await game.ask('Are you afraid?')
  await press('Escape')
  await press('m')
  await visible('.map-clue [data-go="route/clue-call"]').waitFor()
  await mark('third-turn')
}
