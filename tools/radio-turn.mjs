/**
 * Run after npm run build. A browser-to-server conversation with generated
 * tones and a local, deterministic peer. No secrets or real microphone.
 * Verifies live startup, Spacebar release, timing, audio, mic disposal
 * and a single clue spoken and pinned on the third exchange. Use --quiet
 * for low input gain and an input transcript arriving after the reply. On
 * Mac, --on-device uses synthetic speech and omits the upstream transcript.
 */
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {EventEmitter} from 'node:events'
import {createGame} from '../server/game.ts'
import {Budget} from '../server/bridge.ts'
import {Live} from '../server/live.ts'
import {localTranscriber} from '../server/on-device.ts'
import {hintFor} from '../shared/story/markers.ts'
import {standard} from '../src/play/keyboard.ts'
import {artSlot} from './art-slot.mjs'

const engine=process.env.ENGINE==='webkit'?'webkit':'chromium'
const onDevice=process.argv.includes('--on-device')
const quietInput=onDevice||process.argv.includes('--quiet')
const tag=process.env.TAG||(onDevice?'on-device':quietInput?'quiet':'loopback')
assert(/^[\w-]+$/.test(tag))
const folder='.local/voice/turns/'+tag+'-'+engine
mkdirSync(folder,{recursive:true})
const release=await artSlot('ptt-'+tag+'-'+engine)
const report={engine,onDevice,quietInput,inputPeak:0,sessions:0,sawLive:false,capturing:false,releasedMs:0,heard:false,partial:0,firstAudioMs:0,
 firstTranscriptMs:0,audio:0,peak:0,done:false,grounded:false,matching:false,input:0,notices:[],pageErrors:0,assetErrors:0}
const spoken='Do you ever wish you were human?'
const response='I wish I had listened to June.'
const tip=hintFor('ada','call')
let started=0,prompt='',answer='',activePage,game,browser
report.typed=0
report.hints=0
const since=()=>Math.max(0,Math.round(performance.now()-started))
function testSpeech(){
 const dir=mkdtempSync(join(tmpdir(),'kestrel-tone-'))
 const file=join(dir,'test.aiff')
 try{
  execFileSync('/usr/bin/say',['-v','Samantha','-o',file,spoken])
  const pcm=execFileSync('ffmpeg',['-v','error','-i',file,'-ac','1','-ar','24000','-f','s16le','pipe:1'])
  const values=new Int16Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/2)
  const top=values.reduce((p,n)=>Math.max(p,Math.abs(n)),1)
  return Array.from(values,x=>x/top*.0035)
 }finally{rmSync(dir,{recursive:true,force:true})}
}
// The browser talks to a real local HTTP and WebSocket server. Only the
// upstream provider socket is a stand-in. Deliver the first PCM before
// its matching words to exercise out-of-order acknowledgement.
class Studio extends EventEmitter {
 readyState=1
 constructor(){super();queueMicrotask(()=>this.emit('open'))}
 reply(type,delta){
  if(this.readyState===1)this.emit('message',JSON.stringify({type,delta}))
 }
 send(raw){
  const e=JSON.parse(raw)
  switch(e.type){
   case 'session.start':
    assert.equal(e.session.model,'gpt-live-1.2')
    assert.equal(e.session.audio.output.voice,'gleam')
    queueMicrotask(()=>this.reply('session.started'))
    break
   case 'session.input_audio.append':
    // Only release appends one 800 ms packet of generated silence.
    if(Buffer.from(e.audio,'base64').length!==800*48)return
    // A spoken answer can start before any input or output words arrive.
    setTimeout(()=>this.perform(response),45)
    if(onDevice)break
    setTimeout(()=>{
     for(const s of ['Do you ever', ' wish you were', ' human?'])this.reply('session.input_transcript.delta',s)
    },quietInput?2750:235)
    break
   case 'session.commentary.append':
    assert(e.content.endsWith(tip),e.content)
    report.hints++
    setTimeout(()=>this.perform(tip),125)
    break
   case 'session.instructions.append':
   case 'session.close': break
   default: throw Error('Unexpected event')
  }
 }
 perform(line){
  const voice=Buffer.alloc(4800)
  for(let i=0;i<2400;i++)voice.writeInt16LE(Math.round(4900*Math.sin(i*.0575)),2*i)
  const pcm=voice.toString('base64'),quiet=Buffer.alloc(4800).toString('base64')
  this.reply('session.output_audio.delta',pcm)
  if(line===response)report.immediate=report.audio===100&&report.partial===0&&!answer
  setTimeout(()=>this.reply('session.output_transcript.delta',line),68)
  // Open speech ends after 700 ms of silence, a verified map line after 720.
  const packets=line===tip?13:12
  for(let i=1;i<=packets;i++)setTimeout(()=>this.reply('session.output_audio.delta',i<6?pcm:quiet),i*75)
 }
 close(){this.readyState=3}
 terminate(){this.close()}
}

try{
 const transcribe=onDevice?localTranscriber():undefined
 if(onDevice)assert(transcribe,'Build the optional Mac radio-transcript helper first.')
 const model={
  read(){assert.fail('An audible conversation must not need the text model')},
  live(scene,capture,hooks){
   assert(!capture)
   return {append(){},release(){},say(words){
    if(words.includes('under the headsets'))report.located=true
    if(words.includes('You’re in North Hall.')){
     assert.ok(scene.history.some(h=>h.body===response+' '+tip))
     report.grounded=scene.room==='spine'
    }
    setImmediate(()=>{hooks.output(words);hooks.audio(Buffer.alloc(4800));hooks.end()})
   },close(){}}
  },
  message(scene,words,hooks){
   assert.equal(scene.id,'ada')
   const n=++report.typed
   const reply=['Hello, Indigo.', 'I remember every voice.'][n-1]
   assert.equal(scene.conversationTurns,n-1)
   assert.equal(scene.hinted,null)
   setImmediate(()=>{hooks.output(reply);hooks.audio(Buffer.alloc(4800));hooks.end()})
   return {append(){},release(){},say(){assert.fail('Repeated reply')},close(){}}
  },
  voice(scene,hooks){
   const capture=true
   report.sessions++
   report.capturing=capture
   assert.equal(scene.id,'ada')
   assert.equal(scene.operatorName,'Indigo')
   assert.equal(scene.conversationTurns,2)
   assert.equal(scene.hinted,null)
   assert(capture)
   const call=new Live(new Studio(),scene,capture,{
    input(line){report.partial++;hooks.input(line)},
    final(line){report.heard=line===spoken;report.firstTranscriptMs=since();hooks.final(line)},
    audio(data){
     if(report.firstAudioMs===0)report.firstAudioMs=since()
     report.audio+=data.length/48
     for(let n=0;n<data.length;n+=2)report.peak=Math.max(report.peak,Math.abs(data.readInt16LE(n)))
     hooks.audio(data)
    },
    output(words){answer=words;hooks.output(words)},
    end(){report.done=report.hints===1;hooks.end()},
    fail(reason){report.notices.push(reason);hooks.fail(reason)}
   },true,transcribe)
   return {
    append(chunk){
     report.input+=chunk.length/48
     for(let i=0;i<chunk.length;i+=2)report.inputPeak=Math.max(report.inputPeak,Math.abs(chunk.readInt16LE(i)))
     call.append(chunk)
    },
    release(){started=performance.now();call.release()},
    confirm(line,announce){
     prompt=line
     assert(!announce&&line.endsWith(' '+tip))
     call.confirm(line,announce)
    },
    addHint(words){
     assert.equal(words,tip)
     call.addHint(words)
    },
    say(){assert.fail('Unexpected second voice')},
    close(){call.close()}
   }
  }
 }
 game=await createGame({port:0,model,budget:new Budget(42000)})
 browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:'chromium',args:[
  '--enable-unsafe-swiftshader','--disable-background-timer-throttling',
  '--use-fake-device-for-media-stream','--mute-audio','--autoplay-policy=no-user-gesture-required'
 ]}:{}})
 const page=activePage=await browser.newPage({viewport:{width:1024,height:620},permissions:[],reducedMotion:'reduce'})
 if(process.env.TRACE_RADIO)page.on('websocket',socket=>{
  for(const event of ['framesent','framereceived'])socket.on(event,({payload})=>{
   if(typeof payload!=='string')return
   const {type,words,reason,announce}=JSON.parse(payload)
   console.log(Date.now(),event,{type,words,reason,announce})
  })
 })
 await page.addInitScript(keys=>localStorage.setItem('kestrel.controls.v3',JSON.stringify({keys})),
  {...standard(),KeyV:'Fn'})
 page.on('pageerror',()=>report.pageErrors++)
 page.on('response',r=>{if(!r.ok()&&r.status()!==304)report.assetErrors++})
 await page.addInitScript(({quietInput,samples})=>{
  // This harness supplies an already-authorized synthetic input.
  if(navigator.permissions)Object.defineProperty(navigator.permissions,'query',{value:async()=>({state:'granted'})})
  const r=window.testAudio={opened:0,clips:0,seconds:0,released:0,first:0,sent:false,meter:0}
  // Deliberately remove the normal capture entry point altogether.
  const input={async getUserMedia(c){
   if(r.opened>=(samples?2:1)||c.video!==false||!c.audio)throw new Error('Unexpected input')
   r.opened++
   const context=new AudioContext()
   await context.resume()
   const node=context.createMediaStreamDestination()
   const speech=context.createBufferSource()
   const trackBuffer=context.createBuffer(1,(samples?.length??18000)+2400,24000)
   const data=trackBuffer.getChannelData(0)
   const amplitude=quietInput ? .0035 : .1
   if(samples)data.set(samples)
   else for(let i=0;i<18000;i++)data[i]=amplitude*Math.sin(i*.096)*Math.sin(i*.00071)**2
   speech.buffer=trackBuffer
   speech.connect(node)
   speech.onended=()=>{r.sent=true}
   r.send=()=>{
    const measure=()=>{
     const value=document.querySelector('#hud-talk').style.getPropertyValue('--mic-level')
     r.meter=Math.max(r.meter,Number(value))
     if(!r.sent)requestAnimationFrame(measure)
    }
    speech.start()
    requestAnimationFrame(measure)
   }
   r.speech=speech
   const track=node.stream.getAudioTracks()[0]
   r.track=track
   return node.stream
  }}
  Object.defineProperty(navigator,'mediaDevices',{value:input})
  r.simulated=()=>navigator.mediaDevices===input
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(r.released&&this!==r.speech&&this.buffer&&this.buffer.numberOfChannels===1&&this.buffer.sampleRate===24000){
    if(!r.clips)r.first=performance.now()-r.released+Math.max(0,(args[0]??0)-this.context.currentTime)*1000
    r.clips++;r.seconds+=this.buffer.duration
   }
   return start.call(this,...args)
  }
 },{quietInput,samples:onDevice?testSpeech():null})
 await page.goto(game.url+'?seed=41&q=compact')
 await page.locator('[data-go="start"]:visible').waitFor({timeout:10000})
 assert.equal(await page.getByText('Enable Live Voice',{exact:true}).count(),0)
 await page.locator('[data-go="start"]:visible').click()
 await page.locator('[data-go="skip-film"]:visible').click()
 await page.locator('#hud:visible').waitFor({timeout:75000})
 assert.equal(await page.locator('#modal:visible').count(),0)
 await page.keyboard.press('r')
 await page.waitForFunction(()=>document.querySelector('#drawer .phase')?.textContent==='Live',null,{timeout:12000})
 const text=page.locator('#message input')
 await text.fill('My')
 await text.press('Space')
 assert.equal(await text.inputValue(),'My ')
 await text.fill('My name is Indigo.')
 await text.press('Enter')
 const line=msg=>page.locator('#drawer .transcript').filter({hasText:msg}).waitFor({timeout:15000})
 await line('Hello, Indigo.')
 await text.fill('What did it feel like to save someone?')
 await text.press('Enter')
 await line('I remember every voice.')
 assert.equal(report.typed,2)
 assert.equal(report.sessions,0)
 await page.keyboard.press('Escape')
 report.sawLive=true
 assert(await page.evaluate(()=>testAudio.simulated()&&!testAudio.opened))
 assert.equal(await page.locator('#hud-talk').getAttribute('aria-keyshortcuts'),'Space')
 const listening=count=>page.waitForFunction(n=>testAudio.opened===n&&document.querySelector('#hud-talk span')?.textContent.endsWith('Listening'),count,{timeout:11000})
 if(onDevice){
  // A silent first attempt on the on-screen button must not start a
  // session or leave a stale warning over the next keyboard transmission.
  const box=await page.locator('#hud-talk').boundingBox()
  assert(box)
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await listening(1)
  await page.waitForTimeout(530)
  await page.mouse.up()
  // A muted hold opens the typed channel. The drawer owns the visible
  // notice and lets the player try the same microphone again.
  await page.locator('#drawer .cue-notice:visible').filter({hasText:'No microphone signal'}).waitFor({timeout:5000})
  assert(await text.isVisible())
  assert(await page.evaluate(()=>testAudio.track.readyState==='ended'))
  assert.equal(report.sessions,0)
  report.muted=true
 }
 // Retry from the open radio. On a normal hold, Space should also work
 // when another HUD button has focus.
 await page.locator(onDevice?'#drawer [data-go="ptt"]':'#hud [data-go="pause"]').focus()
 await page.keyboard.down('Space')
 await listening(onDevice?2:1)
 assert.equal(await page.locator('#notice:visible, #drawer .cue-notice:visible').filter({hasText:'No microphone signal'}).count(),0)
 assert.equal(await page.locator('#modal:visible').count(),0)
 const clock=await page.locator('#hud .timer time').textContent()
 await page.waitForFunction(previous=>document.querySelector('#hud .timer time')?.textContent!==previous,clock,{timeout:2500})
 await page.evaluate(()=>testAudio.send())
 if(onDevice){
  await page.waitForFunction(()=>testAudio.meter>.02,null,{timeout:4000})
  await page.screenshot({path:folder+'/listening.png'})
 }
 await page.waitForFunction(()=>testAudio.sent,null,{timeout:5000})
 await page.waitForTimeout(185)
 await page.evaluate(()=>{testAudio.released=performance.now()})
 await page.keyboard.up('Space')
 assert.equal(await page.locator('#modal:visible').count(),0)
 const arm=performance.now()
 let snapped=false
 while(performance.now()-arm<34000&&!report.notices.length){
  if(!snapped&&report.firstAudioMs&&report.audio>320){
   await page.screenshot({path:folder+'/talk.png'});snapped=true
  }
  if(report.done&&snapped)break
  await page.waitForTimeout(120)
 }
 await page.waitForTimeout(650)
 // When the speaker has already finished, the bridge sends only the
 // authorized hint. A second prompt would ask the robot to answer twice.
 report.matching=answer===tip&&(quietInput?prompt==='':prompt.endsWith(tip))
 report.output=await page.evaluate(()=>{
  const {opened,track,clips,seconds,first,meter}=testAudio
  return {opened,stopped:track?.readyState==='ended',clips,seconds,first:Math.round(first),meter}
 })
 report.releasedMs=Math.round(performance.now()-arm)
 if(!onDevice)await page.keyboard.press('r')
 await page.waitForTimeout(725)
 const drawer=page.locator('#drawer:visible')
 await drawer.waitFor({timeout:6000})
 const visible=await drawer.innerText()
 report.displayed=visible.includes(response)&&visible.split(tip).length===2
 await text.fill('Where exactly?')
 await text.press('Enter')
 await line('under the headsets in the Shift Office')
 assert.ok(report.located)
 await text.fill('Where am I?')
 await text.press('Enter')
 await line('North Hall')
 assert.equal(report.typed,2,'An instrument reading must use the actual room')
 assert.equal(report.hints,1)
 assert.equal((await drawer.innerText()).split(tip).length,2)
 await page.locator('#drawer [data-go="map"]').first().click()
 const marker=page.locator('svg .marker-clue[data-id="clue-call"]')
 await marker.waitFor({timeout:6500})
 assert.equal(await marker.count(),1)
 assert.match(await marker.locator('title').textContent(),/Ada.*Pocket recorder.*Shift Office/i)
 const route=page.locator('.map-contacts [data-go="route/clue-call"]')
 await route.waitFor({timeout:2500})
 assert.equal(await route.count(),1)
 report.map=true
 await page.screenshot({path:folder+'/channel.png'})
 assert(report.sessions===1&&report.capturing&&report.done&&report.heard&&report.input>350)
 assert(report.inputPeak>1000)
 assert(report.output.meter>.02)
 if(quietInput)assert(report.firstTranscriptMs>=2700)
 if(onDevice)assert.equal(report.partial,0)
 assert(report.displayed&&report.matching&&report.grounded&&report.peak>115&&report.audio>320)
 assert(report.immediate&&report.output.stopped&&report.output.seconds>.25&&report.output.clips>1&&report.firstAudioMs<report.firstTranscriptMs)
 // The provider can get ahead of the transcript. The speaker must wait
 // until the operator's actual words and any consequences have settled.
 assert(report.output.first>=report.firstTranscriptMs)
 assert.equal(report.pageErrors,0);assert.equal(report.assetErrors,0)
 assert.deepEqual(report.notices,[])
 report.ok=true
}catch(e){
 report.error=e?.message?.slice(0,280)
 if(activePage&&!activePage.isClosed()){
  await activePage.screenshot({path:folder+'/stop.png'}).catch(()=>{})
  report.phase=await activePage.evaluate(()=>({
   status:document.body.dataset.stage,
   signal:document.querySelector('#drawer .phase')?.textContent,
   listening:document.querySelector('#hud-talk span')?.textContent.endsWith('Listening'),
   opened:testAudio.opened
  })).catch(()=>undefined)
 }
 process.exitCode=1
}finally{
 await browser?.close().catch(()=>{})
 await game?.close().catch(()=>{})
 writeFileSync(folder+'/air-check.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify(report))
 release()
}
