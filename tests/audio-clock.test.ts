import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, transferRequest } from '../shared/story/clock.ts'
import { changeVote, finish, newIncident, routePower } from '../shared/story/core.ts'
import type { Beat, Story } from '../shared/story/protocol.ts'
import { Cues } from '../src/audio/cues.ts'
import type { Mixer, Spec, Clip } from '../src/audio/mixer.ts'

// The offline browser suite exercises the actual amplitudes and motors.
// Here the captured schedule can be compared with exact story times.
function schedule(s:Story){
  const plays:{clip:Clip,spec:Spec}[]=[]
  const stops:string[]=[]
  const voices:{clip:Clip,spec:Spec,stopping:boolean}[]=[]
  const mix={
    now:0,voices,
    play(clip:Clip,_gain:number,spec:Spec={}){
      plays.push({clip,spec})
      voices.push({clip,spec,stopping:false})
    },
    stop(group:string){
      stops.push(group)
      for(const v of voices)if(v.spec.group===group)v.stopping=true
    }
  }
  const cues=new Cues(mix as unknown as Mixer,s.seed)
  function dispatch(list:Beat[]){for(const beat of list)cues.event(beat,s)}
  return {cues,dispatch,plays,stops,voices}
}

test('The minute, half-minute and ten-second warnings each have their own handset cadence',()=>{
  const s=newIncident(41)
  for(const [target,count] of [[510,1],[540,2],[570,3],[590,4]]){
    const from=s.log.length
    advance(s,target-s.t)
    const warning=s.log.slice(from).filter(e=>e.type==='clock'&&e.at===target)
    assert.equal(warning.length,1)
    const {dispatch,plays}=schedule(s)
    dispatch(warning)
    const tones=plays.filter(c=>c.clip.startsWith('tone'))
    assert.equal(tones.length,count)
    assert.ok(tones.every(c=>c.spec.bus==='radio'&&c.spec.group==='countdown'))
    const delays=tones.map(c=>c.spec.delay!)
    assert.ok(delays.every((d,i)=>d>0&&d<.6&&(i===0||d>delays[i-1])))
  }
})

test('When a transfer and the clock coincide, its physical strike goes first',()=>{
  const s=newIncident(41)
  advance(s,518)
  routePower(s,'idle')
  assert.ok(transferRequest(s,'eve','cradle'))
  const from=s.log.length
  advance(s,22)
  const beats=s.log.slice(from).filter(b=>b.at===540)
  assert.deepEqual(beats.map(b=>b.signal),['minute','power'])
  const {dispatch,plays}=schedule(s)
  dispatch(beats)
  const gear=plays.find(c=>c.clip==='gear')
  assert.ok(gear?.spec.at)
  assert.equal(gear.spec.delay??0,0)
  assert.ok(plays.find(c=>c.spec.group==='countdown')!.spec.delay!>.29)
})

test('An overlapping clock stays out of both the restored memory and its answer',()=>{
  const s=newIncident(41)
  advance(s,570)
  const warning=s.log.find(e=>e.type==='clock'&&e.at===570)!
  for(const group of ['tape','pattern']){
    const {dispatch,voices,plays}=schedule(s)
    voices.push({clip:'tone1',spec:{group},stopping:false})
    dispatch([warning])
    assert.ok(plays.every(c=>!c.clip.startsWith('tone')))
    assert.ok(plays.some(c=>c.spec.bus==='radio'))
  }
})

test('A second withdrawal on a warning frame leaves both relay strikes and no clock',()=>{
  const s=newIncident(41)
  advance(s,539)
  const from=s.log.length
  advance(s,1)
  changeVote(s,s.people.ada,'safe',true)
  changeVote(s,s.people.atlas,'record',true)
  finish(s,'isolated')
  const {dispatch,plays,cues}=schedule(s)
  dispatch(s.log.slice(from))
  cues.finish(s)
  assert.equal(plays.filter(c=>c.clip==='dog').length,2)
  assert.equal(plays.filter(c=>c.spec.group==='countdown').length,0)
  assert.equal(plays.filter(c=>c.clip==='breaker').length,0)
})

test('Deadline takes precedence over a pending transfer, and finish is idempotent',()=>{
  const s=newIncident(41)
  advance(s,578)
  routePower(s,'idle')
  assert.ok(transferRequest(s,'eve','cradle'))
  const from=s.log.length
  advance(s,22)
  assert.equal(s.ending,'released')
  assert.equal(s.feed,'idle')
  const {dispatch,plays,cues,stops}=schedule(s)
  dispatch(s.log.slice(from))
  cues.finish(s)
  cues.finish(s)
  assert.ok(stops.includes('countdown'))
  assert.equal(plays.filter(c=>c.clip==='dog'||c.clip==='breaker').length,0)
  assert.equal(plays.filter(c=>c.clip==='gear').length,1)
})

test('The next cradle response cancels the previous rejection before playing its first note',()=>{
  const {cues,voices}=schedule(newIncident(41))
  cues.act('cradle',{success:false,cue:'reject',message:''},'copy')
  assert.equal(voices.filter(v=>v.spec.group==='reject'&&!v.stopping).length,2)
  cues.act('cradle',{success:true,cue:'tone-3',message:''},'pulse-3')
  assert.equal(voices.filter(v=>v.spec.group==='reject'&&!v.stopping).length,0)
  assert.deepEqual(voices.filter(v=>v.spec.group==='pattern'&&!v.stopping).map(v=>v.clip),['tone3'])
})

test('an interrupted service keeps its low alarm and the returning station answers after it',()=>{
  const s=newIncident(41)
  const move=(target:'dispatch'|'cradle'|'idle')=>{
    const first=s.log.length
    routePower(s,target,'atlas')
    const {cues,dispatch,plays}=schedule(s)
    cues.bearing=id=>id==='ada'?-.5:id==='eve'?.5:0
    dispatch(s.log.slice(first))
    return plays.filter(p=>p.clip==='tone0').map(p=>p.spec)
      .sort((a,b)=>(a.delay??0)-(b.delay??0))
  }
  assert.deepEqual(move('dispatch'),[])
  s.manual=true
  const cut=move('idle')
  assert.equal(cut.length,1)
  assert.equal(cut[0].rate,.741)
  assert.equal(cut[0].bus,'radio')
  assert.deepEqual(move('cradle'),[])
  s.bridged=true
  for(const target of ['dispatch','cradle'] as const){
    const tones=move(target)
    assert.equal(tones.length,2)
    assert.equal(tones[0].rate,.741)
    assert.equal(tones[1].delay,.18)
    assert(tones[1].rate!>tones[0].rate!)
    assert.equal(tones[1].pan,target==='dispatch'?-.5:.5)
    assert.equal(tones[0].pan,-tones[1].pan!)
    assert.deepEqual(move(target),[])
  }
})
