/**
 * Run after npm run build. One browser-to-server radio turn with generated
 * tones and a local, deterministic peer. No secrets or real microphone.
 * Verifies voluntary opt-in, key-up, transcript, timing, captions, disposal
 * and that the game heard the same location question that the peer received.
 */
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {EventEmitter} from 'node:events'
import {createGame} from '../server/game.ts'
import {Budget} from '../server/bridge.ts'
import {Live} from '../server/live.ts'
import {artSlot} from './art-slot.mjs'

const engine=process.env.ENGINE==='webkit'?'webkit':'chromium'
const tag=process.env.TAG||'loopback'
assert(/^[\w-]+$/.test(tag))
const folder='.local/voice/turns/'+tag+'-'+engine
mkdirSync(folder,{recursive:true})
const release=await artSlot('ptt-'+tag+'-'+engine)
const report={engine,sessions:0,sawLive:false,capturing:false,releasedMs:0,heard:false,partial:0,firstAudioMs:0,
 firstTranscriptMs:0,audio:0,peak:0,done:false,grounded:false,matching:false,input:0,notices:[],pageErrors:0,assetErrors:0}
let started=0,prompt='',answer='',activePage,game,browser
const since=()=>Math.max(0,Math.round(performance.now()-started))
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
    queueMicrotask(()=>this.reply('session.started'))
    break
   case 'session.input_audio.append':
    // Only release appends one 800 ms packet of generated silence.
    if(Buffer.from(e.audio,'base64').length!==800*48)return
    for(const s of ['Where',' am',' I?'])this.reply('session.input_transcript.delta',s)
    break
   case 'session.commentary.append': {
    const line=e.content.match(/<say>(.*?)<\/say>/)?.[1]
    assert(line)
    const voice=Buffer.alloc(4800)
    for(let i=0;i<2400;i++)voice.writeInt16LE(Math.round(4900*Math.sin(i*.0575)),2*i)
    const pcm=voice.toString('base64'),quiet=Buffer.alloc(4800).toString('base64')
    this.reply('session.output_audio.delta',pcm)
    const held=!report.audio
    this.reply('session.output_transcript.delta',line)
    report.immediate=held&&report.audio===100
    for(let i=1;i<=13;i++)setTimeout(()=>this.reply('session.output_audio.delta',i<6?pcm:quiet),i*85)
    break
   }
   case 'session.instructions.append':
   case 'session.close': break
   default: throw Error('Unexpected event')
  }
 }
 close(){this.readyState=3}
 terminate(){this.close()}
}

try{
 const model={
  read(){
   // This input is an explicit question about location. It never needs
   // a separate model request to negotiate, interpret or decide.
   throw Error('The directional prompt should be interpreted locally')
  },
  live(scene,capture,hooks){
   report.sessions++
   report.capturing=capture
   assert.equal(scene.id,'atlas')
   assert(capture)
   const call=new Live(new Studio(),scene,capture,{
    input(line){report.partial++;hooks.input(line)},
    final(line){report.heard=/where am i/i.test(line);report.firstTranscriptMs=since();hooks.final(line)},
    audio(data){
     if(report.firstAudioMs===0)report.firstAudioMs=since()
     report.audio+=data.length/48
     for(let n=0;n<data.length;n+=2)report.peak=Math.max(report.peak,Math.abs(data.readInt16LE(n)))
     hooks.audio(data)
    },
    output(words){answer=words;hooks.output(words)},
    end(){report.done=true;hooks.end()},
    fail(reason){report.notices.push(reason);hooks.fail(reason)}
   })
   return {
    append(chunk){report.input+=chunk.length/48;call.append(chunk)},
    release(){started=performance.now();call.release()},
    say(line,state){
     prompt=line
     report.grounded=/hall/i.test(prompt)
     call.say(line,state)
    },
    close(){call.close()}
   }
  }
 }
 game=await createGame({port:0,model,budget:new Budget(42000,1)})
 browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...engine==='chromium'?{channel:'chromium',args:[
  '--enable-gpu','--use-angle=metal','--ignore-gpu-blocklist','--disable-background-timer-throttling',
  '--use-fake-device-for-media-stream','--mute-audio','--autoplay-policy=no-user-gesture-required'
 ]}:{}})
 const page=activePage=await browser.newPage({viewport:{width:1280,height:720},permissions:[]})
 page.on('pageerror',()=>report.pageErrors++)
 page.on('response',r=>{if(!r.ok()&&r.status()!==304)report.assetErrors++})
 await page.addInitScript(()=>{
  const r=window.testAudio={opened:0,clips:0,seconds:0,released:0,first:0,sent:false}
  // Deliberately remove the normal capture entry point altogether.
  const input={async getUserMedia(c){
   if(r.opened||c.video!==false||!c.audio)throw new Error('Unexpected input')
   r.opened++
   const context=new AudioContext()
   await context.resume()
   const node=context.createMediaStreamDestination()
   const speech=context.createBufferSource()
   const trackBuffer=context.createBuffer(1,20400,24000)
   const data=trackBuffer.getChannelData(0)
   for(let i=0;i<18000;i++)data[i]=.1*Math.sin(i*.096)*Math.sin(i*.00071)**2
   speech.buffer=trackBuffer
   speech.connect(node)
   speech.onended=()=>{r.sent=true}
   r.send=()=>speech.start()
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
 })
 await page.goto(game.url+'?seed=41&q=standard')
 await page.locator('#voice-toggle:visible').waitFor({timeout:10000})
 assert.equal(await page.locator('#voice-toggle').getAttribute('aria-pressed'),'false')
 await page.locator('[data-go="skip-intro"]:visible').click()
 await page.locator('#hud:visible').waitFor({timeout:75000})
 await page.keyboard.press('2')
 await page.waitForTimeout(350)
 await page.keyboard.press('v')
 await page.locator('[data-go="online"]:visible').click()
 await page.waitForFunction(()=>document.querySelector('#signal')?.textContent==='Live',null,{timeout:12000})
 report.sawLive=true
 assert(await page.evaluate(()=>testAudio.simulated()&&!testAudio.opened))
 await page.keyboard.down('v')
 await page.waitForFunction(()=>testAudio.opened===1&&document.querySelector('#signal')?.textContent==='Listening',null,{timeout:11000})
 await page.evaluate(()=>testAudio.send())
 await page.waitForFunction(()=>testAudio.sent,null,{timeout:5000})
 await page.waitForTimeout(185)
 await page.evaluate(()=>{testAudio.released=performance.now()})
 await page.keyboard.up('v')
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
 report.matching=answer===prompt&&answer.length>0
 report.output=await page.evaluate(()=>{
  const {opened,track,clips,seconds,first}=testAudio
  return {opened,stopped:track?.readyState==='ended',clips,seconds,first:Math.round(first)}
 })
 report.releasedMs=Math.round(performance.now()-arm)
 await page.keyboard.press('r')
 await page.waitForTimeout(725)
 const drawer=page.locator('#drawer:visible')
 await drawer.waitFor({timeout:6000})
 const visible=await drawer.innerText()
 report.displayed=/where am i/i.test(visible)&&/north hall/i.test(visible)
 await page.screenshot({path:folder+'/channel.png'})
 assert(report.sessions===1&&report.capturing&&report.done&&report.heard&&report.input>350)
 assert(report.displayed&&report.matching&&report.grounded&&report.peak>115&&report.audio>320)
 assert(report.immediate&&report.output.stopped&&report.output.seconds>.25&&report.output.clips>=1)
 assert.equal(report.pageErrors,0);assert.equal(report.assetErrors,0)
 assert.deepEqual(report.notices,[])
 report.ok=true
}catch(e){
 report.error=e?.name
 if(activePage&&!activePage.isClosed()){
  await activePage.screenshot({path:folder+'/stop.png'}).catch(()=>{})
  report.phase=await activePage.evaluate(()=>({status:document.body.dataset.stage,signal:document.querySelector('#signal')?.textContent,opened:testAudio.opened})).catch(()=>undefined)
 }
 process.exitCode=1
}finally{
 await browser?.close().catch(()=>{})
 await game?.close().catch(()=>{})
 writeFileSync(folder+'/air-check.json',JSON.stringify(report,null,2))
 console.log(JSON.stringify(report))
 release()
}
