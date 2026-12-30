/**
 * Exercise the real audio graph with a virtual clock. Browser traffic is answered
 * in-process, only game modules and the exported sound banks are allowed. No dev
 * server, sound device, microphone, credentials, UI or GPU render required.
 *
 * node tools/audio/render.mjs office kill release
 * ENGINE=webkit RATE=44100 node tools/audio/render.mjs office
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { stripTypeScriptTypes } from 'node:module'
import { execFileSync } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
import { cartBounds } from './fixture.ts'
import { cuts } from '../../src/audio/cuts.ts'

process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.local/playwright')
const engine=process.env.ENGINE||'chromium'
const browserType=(await import('playwright'))[engine]
const sampleRate=Number(process.env.RATE??48000),fps=Number(process.env.HZ??20)
const metrics=process.env.METRICS_ONLY==='1'
const omit=process.env.OMIT??''
const tag=process.env.TAG??'pass'
const folder=resolve('.local/sound',tag)
await mkdir(folder,{recursive:true})
const probes={urgent:77,priority:60,tie:31,late:31,veto:31,slam:15,slamEast:8,slamWest:8,slamNorthwest:8,pull:11,miss:11,pattern:13}
const lengths={...probes,office:19,kill:14,release:32,archive:28,cradle:21,retry:19,rooms:28,quiet:12,
  mute:10,speech:16,steps:15,all:615,stress:15,turn:10,tour:164,rig:24,dialogue:32,interrupt:14,carry:10,collision:9,reel:15,trolley:8}
const tests=process.argv.slice(2)
if(!tests.length)tests.push('office','kill','archive','cradle','release')
const origin='https://mix.invalid'
const browser=await browserType.launch({headless:true,args:engine==='chromium'?['--disable-gpu','--disable-audio-output','--mute-audio']:[]})
try{
  const page=await browser.newPage({permissions:[],serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('**/*',async route=>{
    const u=new URL(route.request().url()),path=u.pathname
    if(u.origin!==origin)return route.abort()
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Offline mix</title>'})
    if(path==='/src/radio/audio.ts'||path==='/shared/radio/wire.ts'||path==='/src/scene/blackout.ts')
      return route.fulfill({body:stripTypeScriptTypes(await readFile('.'+path,'utf8')),contentType:'text/javascript'})
    if(path==='/tools/audio/traverse.mjs'||path==='/tools/audio/urgency.mjs')return route.fulfill({body:await readFile('.'+path),contentType:'text/javascript'})
    if(path==='/src/scene/set.ts'){
      const code=stripTypeScriptTypes(await readFile('.'+path,'utf8')).replace(/from ['"]three['"]/g,"from '/three.core.js'")
      return route.fulfill({body:code,contentType:'text/javascript'})
    }
    if(path==='/three.core.js')return route.fulfill({body:await readFile('node_modules/three/build/three.core.js'),contentType:'text/javascript'})
    if(/^\/(?:src\/audio|shared(?:\/story)?)\/[a-z0-9-]+\.ts$/i.test(path)){
      const code=stripTypeScriptTypes(await readFile('.'+path,'utf8'))
      return route.fulfill({body:code,contentType:'text/javascript'})
    }
    if(/^\/audio\/[a-z0-9-]+\.mp3$/.test(path))return route.fulfill({body:await readFile('public'+path),contentType:'audio/mpeg'})
    return route.abort()
  })
  await page.goto(origin+'/')
  let actors=[],solids=[]
  try {
    const wing=process.env.WING
    const index=wing?'.local/rooms/'+wing+'/.local/site/site.json':'.local/site/site.json'
    const scene=JSON.parse(await readFile(index,'utf8'))
    actors=scene.actors
    solids=scene.solids
  } catch(err) { if(process.env.WING)throw err }
  if(!solids.some(b=>b.object==='repair/B21')&&tests.includes('trolley'))solids.push(...cartBounds())
  let pcm=[]
  await page.exposeFunction('capture',data=>{pcm.push(Buffer.from(data,'base64'))})
  for(const test of tests){
    const seconds=lengths[test]
    assert.ok(seconds,'unknown scenario')
    const now=performance.now()
    pcm=[]
    // No speech service is contacted. These are the project's own original
    // synthetic test takes, trimmed to the playable 24 kHz PCM.
    const speech=[]
    if(test==='dialogue'||test==='priority')for(const [i,start,end] of [[5,.97,6.21],[7,1.235,4.72],[9,1.2,5.38],[14,1.15,4.67]]){
      const wav=await readFile('Intro/production/voices/'+i+'.wav').catch(e=>{
        if(e.code!=='ENOENT')throw e
      })
      if(!wav){
        // The recut has a single VO stem. Take equally long speech samples
        // from that local recording when the original split takes are absent.
        const offset={5:.5,7:9,9:18.55,14:27.8}[i]
        const pcm=execFileSync('ffmpeg',['-nostdin','-loglevel','error','-ss',String(offset),
          '-i','Cinema/sound/engineer.wav','-t',String(end-start),'-ac','1','-ar','24000','-f','s16le','pipe:1'])
        speech.push(pcm.toString('base64'))
        continue
      }
      assert.equal(wav.readUInt32LE(24),24000)
      assert.equal(wav.subarray(36,40).toString(),'data')
      speech.push(wav.subarray(44+Math.round(start*24000)*2,44+Math.round(end*24000)*2).toString('base64'))
    }
    const probe=test in probes
    const report=await page.evaluate(async ({sampleRate,fps,test,seconds,actors,solids,speech,metrics,probe,omit})=>{
      const {Sound}=await import('/src/audio/index.ts')
      const {Walking,still}=await import('/shared/walk.ts')
      const {newIncident,tune,moveRoom,changeVote,finish,pledge}=await import('/shared/story/core.ts')
      const {execute,inspect}=await import('/shared/story/consoles.ts')
      const {advance}=await import('/shared/story/clock.ts')
      const {approach,stations,locations,rooms}=await import('/shared/site.ts')
      const ctx=new OfflineAudioContext(2,sampleRate*seconds,sampleRate)
      const s=newIncident(({slamEast:1,slamWest:5,slamNorthwest:5})[test]??41),w=new Walking(solids)
      if(['pull','miss','kill','dialogue'].includes(test)){
        // Start these short sound checks after the negotiations. Keep their
        // chatter off the hardware recording and operate the actual keypad.
        const {exchange}=await import('/shared/story/conversation.ts')
        const {argumentExamples}=await import('/shared/story/debate.ts')
        const earlier=newIncident(s.seed)
        for(const [id,{harm,alternative}] of Object.entries(argumentExamples)){
          for(const line of [harm,alternative,'Give me your digit.'])exchange(earlier,id,line)
          const digit=earlier.people[id].digit
          if(digit===undefined)throw Error('Missing '+id+' digit')
          s.people[id].digit=digit
        }
      }
      const mixer=new Sound(s,{master:.85,music:.78,muted:test==='mute'},ctx)
      const isTour=test==='tour',exercise=isTour||test==='rig'||test==='reel'
      const itinerary=isTour?(await import('/tools/audio/traverse.mjs')).traverse(s,w,mixer):null
      if(test==='rig'){
        actors.push({room:'archive',p:[-13,1.17,-8.02],spec:{type:'droid',part:'chassis',id:'atlas-north'},rest:0})
        actors.push({room:'archive',p:[-13,1.17,-8.02],spec:{type:'droid',part:'mast',id:'atlas-north'},rest:0})
        actors.push({room:'archive',p:[-11,.57,-7.2],spec:{type:'chair',id:'desk',angle:.235},rest:0})
        actors.push({room:'archive',p:[-12,2.1,-9.2],spec:{type:'camera',id:'monitor',baseAngle:.29},rest:0})
      }
      if(test==='reel'&&!actors.some(a=>a.spec.part==='spool')){
        for(const r of [.093,.077])actors.push({room:'staff',p:[-10,1,6.5],spec:{type:'station',id:'call',part:'spool',packRadius:r},rest:0})
      }
      const reel=[]
      const rig=exercise?new (await import('/src/scene/set.ts')).Rig({actors,solids,batches:[]}):undefined
      mixer.scene(actors,rig?.transforms)
      await mixer.enable()
      if(!mixer.mix||mixer.mix.buffers.size!==4)throw Error('Sound decode incomplete: '+[...mixer.mix?.buffers.keys()].join())
      const decodedBytes=[...mixer.mix.buffers.values()].reduce((total,b)=>total+b.data.length*b.data.numberOfChannels*4,0)
      const offsets=Object.fromEntries([...mixer.mix.buffers].map(([bank,b])=>[bank,b.offset]))
      let headset
      if(speech.length){
        const {Headset}=await import('/src/radio/audio.ts')
        // Only the playback path. Offline contexts are suspended between frames.
        class RenderHeadset extends Headset { get ready(){return true} }
        headset=new RenderHeadset()
        headset.context=ctx
        headset.setVolume(omit==='speech'?0:.85)
      }
      const audit=probe?(await import('/tools/audio/urgency.mjs')).audit(test,s,w,mixer,headset,speech):undefined
      const cues=[], timeline=[]
      const play=mixer.mix.play.bind(mixer.mix)
      mixer.mix.play=(clip,gain,spec)=>{
        const voice=play(clip,gain,spec)
        const event=audit?.label(spec)
        if(event&&event===omit)voice?.level.disconnect()
        cues.push({clip,gain,event,group:spec?.group,tool:spec?.group==='trolley'?spec.at:undefined,at:Math.round(1000*(voice?.start??ctx.currentTime)),ok:!!voice})
        return voice
      }
      let peak=0, peakGraph=0, overlays=0, lastCaption='', before=0
      const measured=[]
      function frame(n) {
        const t=n/fps,dt=1/fps
        const at=(time)=>n===Math.round(fps*time)
        const face=(id)=>w.set(...approach(id,1.19),-stations[id].yaw)
        const act=(id,action)=>mixer.action(id,action?execute(s,id,action,5):inspect(s,id),action)
        const keypadStart={pull:1.6,miss:1.6,dialogue:23.05,kill:3.29}[test]
        if(keypadStart!==undefined){
          const interval=test==='kill'?.12:.3
          for(const [i,id] of ['ada','atlas','eve'].entries()){
            if(at(keypadStart+i*interval))act('kill','key-'+s.people[id].digit)
          }
          if(at(keypadStart+3*interval)){
            act('kill','enter')
            if(!s.unlocked)throw Error('Keypad failed in '+test)
          }
        }
        const r={speaking:false,listening:false,from:'ada',level:0}
        const move={...still}
        if(test==='reel'){
          if(at(0)){face('call');act('call')}
          if(at(1)||at(10))act('call','play')
          if(at(12))mixer.stopRecording()
          if(at(13))act('echo')
          r.speaking=t>=2.85&&t<4.25
          if(t>=2.85&&t<4.8)r.output='Transmission'
        }
        if(test==='dialogue'){
          if(t<6.2){move.forward=1; move.run=t>2.1}
          if(at(7.45)){face('call');act('call');act('call','play')}
          if(at(16.2)){face('recorder');act('recorder')}
          if(at(18.3))act('recorder','filter')
          if(at(22)){face('kill');act('kill')}
          if(at(22.8))act('kill','lift')
          if(t>24.5&&t<26.95)mixer.hold('kill','pull',(t-24.5)/2.45)
          if(at(26.95))act('kill','pull')
          for(const [i,time] of [1,9,16.8,23.08].entries())if(at(time)){
            tune(s,['ada','atlas','eve','eve'][i])
            const buf=Uint8Array.from(atob(speech[i]),c=>c.charCodeAt(0)).buffer
            if(!headset.playback(buf))throw Error('No voice output')
          }
          r.speaking=headset.playing
          r.level=headset.signal
          r.from=s.active
        }
        if(test==='rig'){
          if(at(0))face('recorder')
          if(at(2.14)){tune(s,'atlas');s.people.atlas.turns++}
          if(t>4&&t<10)w.yaw=-Math.PI/2+.66*Math.sin(t-4)
          if(at(17))s.tape='case'
        }
        itinerary?.step(t,move,dt)
        if(test==='office'||test==='speech'){
          if(at(0))tune(s,'ada')
          if(t>=1&&t<3.04)move.forward=1
          if(at(3.14))w.yaw=-Math.PI/2
          if(t>=3.18&&t<6.58)move.forward=1
          if(at(6.79))face('call')
          if(at(6.92))act('call')
          if(at(7.85))act('call','play')
          if(test==='speech'){
            r.speaking=t>=8.83&&t<10.55
            r.listening=t>=11.4&&t<12.8
          }
          if(at(14.23))mixer.ui('lamp')
          if(at(15.12))act('order')
        }
        if(test==='kill'){
          if(at(0)){face('power');act('power')}
          if(at(.6))act('power','cradle')
          if(at(1.9)){face('kill');act('kill')}
          if(t>=2.6&&t<3.2)mixer.hold('kill','lift',(t-2.6)/.6)
          if(at(3.2))act('kill','lift')
          if(t>=3.8&&t<6.25)mixer.hold('kill','pull',(t-3.8)/2.45)
          if(at(6.25))act('kill','pull')
        }
        if(test==='release'||test==='all'){
          if(at(0)&&test==='release'){advance(s,581);face('vote')}
          if(at(0)&&test==='all')tune(s,'ada')
        }
        if(test==='archive'){
          if(at(0))face('tape')
          if(at(.46))act('tape')
          if(at(1.12))act('tape','collect')
          if(at(2.23)){tune(s,'eve');pledge(s,s.people.eve,'copy','I will copy you.')}
          if(at(4.12)){face('recorder');act('recorder')}
          if(at(4.82))act('recorder','field-1')
          if(at(5.31))act('recorder','field-4')
          if(at(6.13))act('recorder','field-16')
          if(at(6.81))act('recorder','filter')
          if(t>=8&&t<9.5)mixer.hold('recorder','write',(t-8)/1.5)
          if(at(9.5))act('recorder','write')
          if(at(13))changeVote(s,s.people.atlas,'record',true)
          if(at(16.85)){changeVote(s,s.people.ada,'safe',true);finish(s,'isolated')}
        }
        if(test==='trolley'){
          if(at(0))w.set(-.75,8.9,Math.PI/2)
          move.forward=t<2?1:t<2.55?-1:t<5?1:0
          move.run=t>2.55
        }
        if(test==='collision'){
          if(at(0))face('recorder')
          // Deliberately displace the listener into a solid and queue
          // several physics corrections before the next audio frame.
          if(t>1&&t<5){
            w.x=-12+2.2*Math.sin(t-1)
            for(let i=0;i<4;i++)w.cues.push({name:'step',foot:{pace:i?70:4.2,time:t,side:i%2,room:w.room,length:1}})
          }
        }
        if(test==='carry'){
          if(at(0)){face('echo');act('echo')}
          if(at(1))w.yaw=-Math.PI*.75
          if(t>=1&&t<2.03){move.forward=1;move.run=true}
          if(at(2.03))w.yaw=-Math.PI*.5
          if(t>=2.03&&t<4.45){move.forward=1;move.run=true}
        }
        if(test==='interrupt'){
          if(at(0)){face('echo');act('echo')}
          r.speaking=t>=5.28&&t<7
          if(t>=5.28&&t<8.9)r.output='Transmission'
        }
        if(test==='retry'){
          if(at(0)){face('echo');act('echo')}
          if(at(6.9)){face('tape');act('tape','collect')}
          if(at(7.5))face('cradle')
          for(const [attempt,start] of [8,11.55].entries()){
            for(let j=0;j<4;j++)if(at(start+j*.49)){
              const value=(s.case.echo[j]+Number(!attempt&&j===2))%4
              act('cradle','pulse-'+value)
            }
            const end=start+3.39
            if(t>end-1.5&&t<end)mixer.hold('cradle','copy',(t-end+1.5)/1.5)
            if(at(end))act('cradle','copy')
          }
        }
        if(test==='cradle'){
          if(at(0)){face('echo');act('echo')}
          if(at(7.1)){face('tape');act('tape','collect')}
          if(at(8.2))face('cradle')
          for(let j=0;j<4;j++)if(at(9+j*.55))act('cradle','pulse-'+s.case.echo[j])
          if(at(12.9))act('cradle','copy')
        }
        if(test==='rooms'){
          for(let j=0;j<locations.length;j++)if(at(j*4)){
            const [x,z,X,Z]=rooms[locations[j]].bounds
            w.set((x+X)/2,(z+Z)/2)
          }
          w.yaw=t*Math.PI/2
        }
        if(test==='mute'){
          if(at(0))mixer.settings({muted:true})
          if(at(1))act('call','play')
          if(at(3))mixer.settings({muted:false})
          if(at(6.5))mixer.settings({master:0})
        }
        if(test==='turn'){
          if(at(0)){face('power');w.yaw=0}
          if(at(4))w.yaw=Math.PI
          if(at(1)||at(5))act('power','cradle')
          if(at(2)||at(6))act('power','dispatch')
        }
        if(test==='steps'){
          move.forward=t<4?1:t<8?-1:1
          move.quiet=t<1.5
          move.run=t>=4&&t<10
        }
        if(test==='stress'){
          if(at(0))face('recorder')
          if(t<9){
            act('recorder','field-4')
            mixer.ui('tap')
            if(n%5===0)act('recorder','filter')
            if(n%8===0)act('call','play')
            if(n%10===0)tune(s,['ada','eve','atlas'][(n/10)%3])
          }
        }
        if(audit)audit.frame(t,at,act,face,r)
        else if(n>0)advance(s,dt)
        w.step(dt,move,s.gates)
        moveRoom(s,w.room)
        const time=performance.now()
        mixer.update(w,r)
        measured.push(performance.now()-time)
        rig?.frame({frame:w.pose(),time:t,dt,story:s,walking:w,tapeTime:mixer.tapeTime})
        if(test==='reel')reel.push({t,time:mixer.tapeTime??null,distances:actors.flatMap((a,i)=>
          a.spec.part==='spool'?[(rig.travel[i]-a.rest)*(a.spec.packRadius??.093)]:[])})
        const count=mixer.mix.voices.size
        peakGraph=Math.max(peakGraph,count)
        if(mixer.caption&&(r.speaking||r.listening||r.output))overlays++
        const row={t,story:s.t,room:w.room,x:w.x,z:w.z,voices:count,caption:mixer.caption,ending:s.ending,cues:cues.slice(before).map(c=>c.clip)}
        if(at(Math.floor(t))||lastCaption!==mixer.caption||before!==cues.length)timeline.push(row)
        before=cues.length
        lastCaption=mixer.caption
      }
      frame(0)
      let pause=ctx.suspend(1/fps)
      const output=ctx.startRendering()
      for(let n=1;n<seconds*fps;n++){
        await pause
        frame(n)
        if(n+1<seconds*fps)pause=ctx.suspend((n+1)/fps)
        await ctx.resume()
      }
      const rendered=await output
      const l=rendered.getChannelData(0),r=rendered.getChannelData(1)
      const meters=[]
      for(let sec=0;sec<seconds;sec++){
        const data=metrics?null:new Int16Array(2*sampleRate)
        let el=0,er=0,max=0,delta=0,mid=0
        for(let i=0;i<sampleRate;i++){
          const j=sec*sampleRate+i, a=l[j],b=r[j]
          el+=a*a;er+=b*b;mid+=a*b
          max=Math.max(max,Math.abs(a),Math.abs(b))
          if(j>0)delta=Math.max(delta,Math.abs(l[j-1]-a),Math.abs(r[j-1]-b))
          if(data){data[i*2]=Math.round(32767*a);data[i*2+1]=Math.round(32767*b)}
        }
        const db=(n)=>Math.round(100*Math.log10(n/sampleRate+1e-12))*.1
        peak=Math.max(peak,max)
        meters.push({sec,left:db(el),right:db(er),max,delta,correlation:mid/Math.sqrt(el*er+1e-15)})
        if(!data)continue
        const bytes=new Uint8Array(data.buffer)
        let payload=''
        for(let i=0;i<bytes.length;i+=16384)payload+=String.fromCharCode(...bytes.subarray(i,i+16384))
        await window.capture(btoa(payload))
      }
      // Check rendered notes, including the decay after the initial attack.
      // A scheduled-but-inaudible note must fail even if its caption appears.
      const melody=[],frequencies=[293.665,440,587.33,880]
      function amplitude(cue,freq,delay,width){
        const offset=Math.round((cue.at/1000+delay)*sampleRate)
        const count=Math.round(width*sampleRate)
        let a=0,b=0
        for(let i=0;i<count;i++){
          const mid=(l[offset+i]+r[offset+i])/2
          const phase=2*Math.PI*freq*i/sampleRate
          const weight=1-Math.cos(2*Math.PI*i/(count-1))
          a+=weight*mid*Math.sin(phase);b+=weight*mid*Math.cos(phase)
        }
        return 20*Math.log10(Math.hypot(a,b)*2/count)
      }
      let retryMargin
      if(test==='carry'||test==='interrupt'||test==='retry'){
        const notes=cues.filter(c=>c.clip.startsWith('tone')).slice(-4)
        for(const cue of notes)melody.push(amplitude(cue,frequencies[Number(cue.clip.at(-1))],.106,.086))
        if(test==='retry'){
          const first=notes[0],frequency=frequencies[Number(first.clip.at(-1))]
          retryMargin=amplitude(first,frequency,0,.19)-amplitude(first,frequencies[0]*.703,0,.19)
        }
      }
      const arrivals=[]
      if(test==='turn')for(const start of [1,2,5,6]){
        let peak=-Infinity,lag=0
        for(let j=-Math.round(sampleRate*.00082);j<=Math.round(sampleRate*.00082);j++){
          let corr=0
          for(let i=sampleRate*start;i<sampleRate*(start+.39);i++)corr+=l[i+j]*r[i]
          if(corr>peak){peak=corr;lag=j}
        }
        arrivals.push(lag/sampleRate)
      }
      mixer.dispose()
      measured.sort((a,b)=>a-b)
      return {events:audit?.events,feed:s.feed,tape:s.tape,errors:s.corruptions,decodedBytes,arrivals,melody,retryMargin,reel,reached:itinerary?.reached,peak,meters,peakGraph,overlays,cues,offsets,timeline,ending:s.ending,msP95:measured[Math.floor(measured.length*.95)]}
    },{test,seconds,sampleRate,fps,actors,solids,speech,metrics,probe,omit})
    const file=folder+'/'+engine+'-'+test
    const signal=Buffer.concat(pcm)
    const header=Buffer.alloc(44)
    header.write('RIFF',0);header.writeUInt32LE(36+signal.length,4);header.write('WAVEfmt ',8)
    header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
    header.writeUInt32LE(sampleRate,24);header.writeUInt32LE(sampleRate*4,28)
    header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(signal.length,40)
    if(!metrics)await writeFile(file+'.wav',Buffer.concat([header,signal]))
    await writeFile(file+'.json',JSON.stringify(report,null,2))
    console.log(engine,test,seconds+'s',(report.decodedBytes/1048576).toFixed(1)+'MiB','peak',report.peak.toFixed(3),'graph',report.peakGraph,'p95',report.msP95.toFixed(2)+'ms','elapsed',Math.round(performance.now()-now)+'ms',report.ending??'')
    assert.ok(report.peak>.01&&report.peak<.81,'expected audible mix and headroom')
    assert.equal(report.overlays,0)
    if(probe){
      const clips=(event,clip)=>report.cues.filter(c=>c.event===event&&(!clip||c.clip===clip))
      const signals=(type,signal)=>report.events.filter(e=>e.type===type&&(!signal||e.signal===signal))
      assert.ok(report.cues.every(c=>c.ok),'dropped intervention')
      if(test==='urgent'){
        assert.deepEqual(signals('clock').map(e=>e.at),[540,570,590])
        for(const [start,count] of [[9,2],[39,3],[59,4]]){
          assert.equal(clips('clock').filter(c=>c.clip.startsWith('tone')&&c.at>=start*1e3&&c.at<(start+1)*1e3).length,count)
        }
      }
      if(test==='priority'){
        for(const time of [540,570]){
          assert.deepEqual(report.events.filter(e=>e.at===time).map(e=>e.type),['clock','change'])
          const initial=(time-514)*1e3
          const power=clips('power','gear').find(c=>Math.abs(c.at-initial)<5)
          const first=clips('clock').find(c=>c.at>=initial-5)
          assert.ok(power&&first&&first.at-power.at>=300)
        }
      }
      if(test.startsWith('slam')){
        const id={slam:'ada',slamEast:'eve',slamWest:'atlas',slamNorthwest:'atlas'}[test]
        const doors=signals('door')
        assert.ok(doors.every(e=>e.from===id))
        assert.deepEqual(doors.map(e=>e.signal),test==='slam'?['open','locked','open','locked','open','locked']:['open','locked'])
        assert.equal(clips('door','lock').length,id==='atlas'?2:doors.length/2)
        const ends=clips('motor','seal')
        assert.equal(ends.length,test==='slam'?2:1)
        assert.ok(ends[0].at>6600&&ends[0].at<6800)
        assert.ok(ends.every(e=>e.group==='door/'+({slam:'northeast',slamEast:'east',slamWest:'west',slamNorthwest:'northwest'})[test]))
        if(test==='slam')assert.ok(ends[1].at>13000&&ends[1].at<13200)
      }
      if(test==='pattern'){
        assert.equal(clips('clock').filter(c=>c.clip.startsWith('tone')).length,0)
        assert.equal(report.cues.filter(c=>c.clip.startsWith('tone')&&c.group==='tape').length,4)
      }
      if(['late','tie','veto'].includes(test)){
        assert.equal(report.feed,test==='late'?'cradle':'idle')
        assert.equal(clips('power','dog').length,test==='late'?1:0)
        assert.equal(signals('change','clack').length,test==='veto'?1:0)
      }
      if(['urgent','tie','late','veto','pull','miss'].includes(test)){
        const finish=signals('finish')
        assert.equal(finish.length,1)
        assert.equal(report.ending,test==='pull'?'shutdown':'released')
        if(test!=='pull')assert.equal(finish[0].at,600)
        if(test==='miss'||test==='pull')assert.ok(!report.cues.some(c=>c.clip==='gripback'))
        assert.equal(report.cues.filter(c=>c.clip==='breaker').length,test==='pull'?1:0)
      }
    }
    if(test==='retry'){
      const phrase=report.cues.filter(c=>c.group==='tape'&&c.clip.startsWith('tone')).map(c=>c.clip)
      const response=report.cues.filter(c=>c.group==='pattern').map(c=>c.clip)
      assert.equal(report.tape,'copy')
      assert.equal(report.errors,1)
      assert.ok(report.retryMargin>15,'rejection ringing into retry '+report.retryMargin)
      assert.ok(report.melody.every(db=>db>-51))
      assert.equal(phrase.length,4)
      assert.notEqual(response[2],phrase[2])
      assert.deepEqual(response.slice(4),phrase)
      assert.equal(report.cues.filter(c=>c.clip==='catch').length,1)
    }
    if(test==='mute')for(const m of report.meters)if(m.sec<3||m.sec>7)assert.ok(m.max<1e-6)
    if(test==='reel'){
      let previous=0,total=0
      const rows=report.reel
      assert.equal(rows[0].distances.length,2)
      const stop=rows.find(x=>x.t>=3).time
      assert.ok(stop>1.53&&stop<1.76)
      for(const {t,time,distances} of rows){
        if(t>=3&&t<4.8)assert.equal(time,stop)
        if(t<1||t>=9.8&&t<10||t>=12)assert.equal(time,null)
        if(time!==null){
          assert.ok(time>=previous&&time<=cuts.witness.june[1])
          total+=.1905*(time-previous)
        }
        previous=time??0
        for(const dist of distances)assert.ok(Math.abs(total-dist)<1e-5,'reel drift at '+t)
      }
    }
    if(test==='carry'||test==='interrupt'){
      assert.equal(report.melody.length,4)
      assert.ok(report.melody.every(db=>db>-51),'low restoration pitch '+report.melody)
    }
    if(test==='interrupt'){
      const captions=report.timeline.filter(p=>p.caption&&p.t>8.9).map(p=>p.caption)
      assert.equal(new Set(captions).size,4)
      const pulses=report.cues.filter(c=>c.clip.startsWith('tone'))
      assert.equal(pulses.length,8)
      assert.deepEqual(pulses.slice(0,4).map(c=>c.clip),pulses.slice(4).map(c=>c.clip))
    }
    if(test==='tour'){
      assert.equal(report.reached.length,13)
      assert.ok(report.cues.every(c=>c.ok))
      assert.equal(report.ending,'shutdown')
    }
    if(test==='trolley'){
      const hits=report.cues.filter(c=>c.group==='trolley'&&c.clip==='latch')
      assert.equal(hits.length,2)
      for(const hit of report.cues.filter(c=>c.group==='trolley')){
        assert.equal(hit.tool.y,.892)
        assert.ok(Math.hypot(hit.tool.x-1.05,hit.tool.z-9.10)<.012)
      }
      assert.ok(hits[1].gain>hits[0].gain)
    }
    if(test==='collision'||test==='rig'){
      assert.ok(report.peakGraph<40)
      assert.ok(report.cues.every(c=>c.ok))
    }
    if(test==='rig')assert.ok(report.cues.some(c=>c.clip==='capstan'&&c.group==='picker'))
    if(test==='rig')for(const name of ['rattle','pivot'])assert.ok(report.cues.some(c=>c.clip===name),'absent '+name)
    if(test==='turn'){
      assert.ok(report.arrivals.every((t,i)=>Math.abs(t-(i<2?.000645:-.000645))<.000045))
      assert.ok(report.meters[1].right>report.meters[1].left+2)
      assert.ok(report.meters[5].left>report.meters[5].right+2)
    }
    assert.deepEqual(errors,[])
  }
} finally {await browser.close()}
