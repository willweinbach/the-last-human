import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { witnessCut, witnessSeconds } from '../shared/trace.ts'
import { newIncident } from '../shared/story/core.ts'
import { execute, inspect } from '../shared/story/consoles.ts'
import { Walking } from '../shared/walk.ts'
import { Sound, levels, type SoundSettings } from '../src/audio/index.ts'
import { offset, ceiling } from '../src/audio/mixer.ts'
import { cuts } from '../src/audio/cuts.ts'

test('Every bank is local, cuts are unique, padded and outside decoder lead-in',()=>{
  const names=new Set<string>()
  for(const [name,items] of Object.entries(cuts)){
    const file=new URL('../public/audio/'+name+'.mp3',import.meta.url)
    assert.ok(statSync(file).size>1024)
    let end=.052
    for(const [id,[start,duration]] of Object.entries(items)){
      assert.ok(!names.has(id),'duplicate clip '+id)
      assert.ok(start-end>.06)
      assert.ok(duration>.05)
      names.add(id)
      end=start+duration
    }
  }
  assert.ok(names.has('june')&&names.has('echo'))
  for(let i=0;i<4;i++)assert.ok(names.has('tone'+i))
})

test('Bank alignment detects per-browser priming delay and tolerates a missing mark',()=>{
  for(const sampleRate of [32000,44100,48000,96000]){
    for(const padding of [0,576,1105]){
      const input=new Float32Array(Math.round(.1*sampleRate))
      assert.equal(offset(input,sampleRate),0)
      input[Math.round(.04*sampleRate)+padding+4]=-.7
      assert.ok(Math.abs(offset(input,sampleRate)-padding/sampleRate)<.00001)
    }
  }
})

test('Master is linear at routine levels, symmetric, monotonic and bounded under overload',()=>{
  let last=0
  for(let j=0;j<=4000;j++){
    const value=j/1000,n=ceiling(value)
    assert.ok(n>=last&&n<=.78)
    assert.equal(Math.abs(ceiling(-value)),n)
    if(value<.48)assert.equal(value,n)
    last=n
  }
})

test('Mix accepts a larger preferences object while excluding invalid levels and unrelated keys',()=>{
  const before:SoundSettings={master:.85,music:.78,effects:1,voice:1,audible:true,muted:false}
  const patch={master:NaN,music:-2,effects:2,voice:Infinity,audible:false,unrelated:true}
  assert.deepEqual(levels(before,patch),{...before,music:0,effects:1,audible:false})
  assert.deepEqual(levels(before,{muted:true}),{...before,muted:true})
  assert.equal(before.music,.78)
})

test('Audio-free play drains motion, leaves story untouched and distinguishes deck loading from playback',async()=>{
  const s=newIncident(41),w=new Walking([]),audio=new Sound(s,{muted:true})
  await audio.enable()
  audio.action('call',inspect(s,'call'))
  assert.equal(audio.recording,undefined)
  const action=execute(s,'call','play')
  audio.action('call',action,'play')
  assert.equal(audio.recording,'call')
  w.cues.push({name:'open',id:'office'})
  s.t=1
  const snapshot=structuredClone(s)
  audio.update(w)
  assert.equal(w.cues.length,0)
  assert.deepEqual(s,snapshot)
  assert.match(audio.caption,/I can’t move my leg/)
  audio.stopRecording()
  assert.equal(audio.caption,'')
  assert.equal(audio.recording,undefined)
  audio.dispose()
  audio.dispose()
  audio.action('call',action,'play')
  assert.equal(audio.recording,undefined)
})

test('Voice priority holds back evidence and resumes with the correct line after a long transmission',()=>{
  const s=newIncident(41),w=new Walking([]),audio=new Sound(s)
  audio.update(w,{speaking:true,listening:false})
  audio.action('echo',inspect(s,'echo'))
  s.t=4
  audio.update(w,{speaking:true,listening:false})
  assert.equal(audio.caption,'')
  s.t=4.5
  audio.update(w)
  s.t=5
  audio.update(w)
  assert.match(audio.caption,/I remember the test/)
  audio.update(w,{speaking:false,listening:true})
  assert.equal(audio.caption,'')
  s.t=6
  audio.update(w)
  s.t=6.3
  audio.update(w)
  assert.match(audio.caption,/I remember/)
  s.t=14
  audio.update(w)
  assert.equal(audio.recording,undefined)
  audio.dispose()
})

test('Ending cancels a playing excerpt even with no output device',()=>{
  const s=newIncident(41),audio=new Sound(s)
  audio.action('echo',inspect(s,'echo'))
  s.t=1
  s.ending='shutdown'
  audio.update(new Walking([]))
  assert.equal(audio.caption,'')
  assert.equal(audio.recording,undefined)
  audio.dispose()
})


test('The four-note cue stays interruptible and restarts as one sequence',()=>{
  const story=newIncident(396), w=new Walking([]), sound=new Sound(story)
  sound.action('echo',inspect(story,'echo'))
  story.t=5.1
  sound.update(w)
  assert.equal(sound.recording,'echo')
  const visible=story.case.echo.slice(0,2).map(n=>'0'+(n+1)).join(' · ')
  assert.equal(sound.caption,visible)
  story.t=5.2
  sound.update(w,{listening:true,speaking:false})
  assert.equal(sound.caption,'')
  story.t=5.6
  sound.update(w)
  story.t=6.5
  sound.update(w)
  assert.equal(sound.caption,visible)
  sound.stopRecording()
  assert.equal(sound.recording,undefined)
  assert.equal(sound.caption,'')
})


test('A text-only radio message keeps the caption lane until dismissed',()=>{
  const story=newIncident(41),sound=new Sound(story), walk=new Walking([])
  sound.action('call',inspect(story,'call'))
  sound.action('call',execute(story,'call','play'),'play')
  story.t=.5
  sound.update(walk)
  assert.ok(sound.caption)
  for(story.t=1;story.t<12;story.t+=.05){
    sound.update(walk,{listening:false,speaking:false,output:'Message'})
    assert.equal(sound.caption,'')
    assert.equal(sound.playing,false)
    assert.equal(sound.recording,'call')
  }
  for(let i=0;i<10;i++){story.t+=.05;sound.update(walk)}
  assert.match(sound.caption,/I can’t move my leg/)
  sound.dispose()
})


test('June reel stays synchronized across start, game pause, radio interruption, replay and stop',()=>{
  const s=newIncident(122),walk=new Walking([]),audio=new Sound(s)
  const play=()=>audio.action('call',execute(s,'call','play'),'play')
  const tick=(time:number,speaking=false)=>{
    s.t=time
    audio.update(walk,{speaking,listening:false})
    return audio.tapeTime
  }
  assert.equal(audio.tapeTime,undefined)
  audio.action('call',inspect(s,'call'))
  assert.equal(audio.tapeTime,undefined)
  play()
  assert.equal(audio.tapeTime,0)
  assert.equal(tick(.13),0)
  assert.ok(Math.abs(tick(1.22)!-1)<.0001)
  audio.pause(true)
  assert.ok(Math.abs(audio.tapeTime!-1)<.0001)
  audio.pause(false)
  const held=tick(1.23,true)
  assert.equal(tick(3.41,true),held)
  assert.equal(tick(3.49),held)
  assert.ok(Math.abs(tick(3.68)!-held!)<.0001)
  assert.ok(Math.abs(tick(4.68)!-(held!+1))<.0001)
  play()
  assert.equal(audio.tapeTime,0)
  const duration=cuts.witness.june[1]
  const end=4.68+.22+duration
  assert.ok(Math.abs(tick(end-.01)!-(duration-.01))<.0001)
  assert.equal(tick(end+.01),undefined)
  play()
  audio.stopRecording()
  assert.equal(audio.tapeTime,undefined)
  audio.action('echo',inspect(s,'echo'))
  assert.equal(tick(11.6),undefined)
  audio.dispose()
})


test('A suspended browser never queues stale speech or switches the reel to the incident epoch',async()=>{
  const {Playback}=await import('../src/audio/playback.ts')
  const story=newIncident(1)
  const player=new Playback(story)
  const ctx={state:'suspended',currentTime:40}
  const calls:{clip:string;skip?:number}[]=[]
  const mock={
    ctx,
    get now(){return ctx.currentTime},
    stop(){},
    play(clip:string,_level:number,spec:{skip?:number}){calls.push({clip,skip:spec.skip})}
  }
  player.mix=mock as unknown as typeof player.mix
  story.t=205
  player.start('call',false)
  story.t=206
  player.update(false)
  assert.equal(calls.length,0)
  assert.ok(Math.abs(player.cursor-.78)<.0001)
  ctx.state='running'
  player.update(false)
  assert.deepEqual(calls.filter(c=>c.clip==='june'),[{clip:'june',skip:player.cursor}])
  ctx.currentTime+=.5
  player.update(false)
  const position=player.cursor
  assert.ok(Math.abs(position-1.28)<.0001)
  ctx.state='suspended'
  story.t=210
  player.update(false)
  assert.equal(player.cursor,position)
  ctx.state='running'
  ctx.currentTime+=.04
  player.update(false)
  assert.ok(Math.abs(player.cursor-position-.04)<.0001)
})

test('Outgoing words pause both recordings until the subtitle area is free',()=>{
  const walk=new Walking([])
  for(const id of ['call','echo'] as const)for(const phase of ['thinking','delivered'] as const){
    const s=newIncident(396),sound=new Sound(s,{muted:true})
    sound.action(id,inspect(s,id))
    if(id==='call')sound.action(id,execute(s,id,'play'),'play')
    s.t=id==='call'?3.84:5.18
    sound.update(walk)
    assert.ok(sound.caption)
    const pending={busy:true,phase,listening:false,speaking:false,input:'Can you hear me?'}
    for(let i=0;i<50;i++){
      s.t+=.1
      sound.update(walk,pending)
      assert.equal(sound.recording,id)
      assert.equal(sound.playing,false)
      assert.equal(sound.caption,'')
    }
    s.t+=.3
    sound.update(walk)
    assert.ok(sound.playing)
    if(id==='call')assert.ok(sound.captionPosition!>sound.caption.indexOf('I can'))
    else{
      s.t+=1.86
      sound.update(walk)
      assert.equal(sound.caption,'02 · 01 · 03 · 04')
    }
    sound.dispose()
  }
})

test('the tape, waveform and cache key match the full opening performance',()=>{
  assert.equal(cuts.witness.june[1],5.92)
  assert.equal(witnessSeconds,cuts.witness.june[1])
  const file=readFileSync(new URL('../public/audio/witness.mp3',import.meta.url))
  assert.equal(witnessCut,createHash('sha256').update(file).digest('hex').slice(0,16))
  assert.ok(cuts.witness.echo[0]>cuts.witness.june[0]+witnessSeconds+.08)
})

test('the recorder plays all four sentences from June’s call and pages with the saved audio',()=>{
  const s=newIncident(41),sound=new Sound(s,{muted:true}),walk=new Walking([])
  sound.action('call',inspect(s,'call'))
  sound.action('call',execute(s,'call','play'),'play')
  const at=(time:number)=>{
    s.t=time+.22
    sound.update(walk)
    return sound.captionPosition!
  }
  const first=at(.4)
  assert.equal(sound.caption,'“I’m upstairs. I can’t move my leg. Please, send an ambulance. Please.”')
  const second=sound.caption.indexOf('I can'),third=sound.caption.indexOf('Please,')
  const last=sound.caption.lastIndexOf('Please.')
  assert.ok(first>0&&first<second)
  assert.ok(at(1.2)<second)
  assert.ok(at(1.38)>=second)
  assert.ok(at(2.85)<third)
  assert.ok(at(3.03)>=third)
  assert.ok(at(4.93)<last)
  assert.ok(at(5.11)>=last)
  assert.ok(at(5.9)>=last)
  assert.equal(at(5.93),undefined)
  sound.dispose()
})

test('Eve can repeat a consonant without rewinding a caption page',()=>{
  const s=newIncident(41),sound=new Sound(s),walk=new Walking([])
  const play=()=>sound.action('echo',inspect(s,'echo'))
  play()
  s.t=2.05
  sound.update(walk)
  const split=sound.caption.indexOf('I don’t')
  assert.ok(split>0&&sound.captionPosition!>=split)
  sound.update(walk,{listening:true,speaking:false})
  assert.equal(sound.captionPosition,undefined)
  s.t+=1
  sound.update(walk)
  assert.ok(sound.captionPosition!>=split)
  play()
  s.t+=.42
  sound.update(walk)
  assert.ok(sound.captionPosition!<split)
  sound.dispose()
})

test('leaving the deck cancels an unheard request without losing the saved file or cutting a playing tape',()=>{
  const s=newIncident(41),w=new Walking([]),audio=new Sound(s)
  inspect(s,'call')
  const play=()=>audio.action('call',execute(s,'call','play'),'play')
  const talking={speaking:true,listening:false}
  audio.update(w,talking)
  play()
  s.t=9
  audio.update(w,talking)
  assert(audio.waitingForCall)
  audio.leaveDeck()
  assert.equal(audio.recording,undefined)
  assert(s.inventory.includes('call'))
  s.t=12
  audio.update(w)
  assert.equal(audio.caption,'')
  assert.equal(audio.air.completed,0)
  audio.update(w,talking)
  play()
  s.t=13
  audio.update(w)
  s.t=14
  audio.update(w)
  assert.match(audio.caption,/I can’t move my leg/)
  audio.update(w,talking)
  assert(!audio.waitingForCall)
  audio.leaveDeck()
  assert.equal(audio.recording,'call')
  s.t=15
  audio.update(w)
  assert.match(audio.caption,/I can’t move my leg/)
  audio.dispose()
})
