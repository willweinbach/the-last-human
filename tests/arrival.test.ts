import assert from 'node:assert/strict'
import {test,type TestContext} from 'node:test'
import {agents,type Agent} from '../shared/site.ts'
import {Walking} from '../shared/walk.ts'
import {newIncident,radioBeat} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {execute} from '../shared/story/consoles.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {warn} from '../shared/story/reprisal.ts'
import {hospitalGreeting} from '../shared/story/conversation.ts'
import {Radio} from '../src/radio/index.ts'
import {Sound} from '../src/audio/index.ts'
import {cuts} from '../src/audio/cuts.ts'

function driver(t:TestContext,{alarm=true}={}){
  let now=10
  t.mock.method(performance,'now',()=>now)
  return (seed:number,first=true)=>{
    const s=newIncident(seed),w=new Walking([]),sound=new Sound(s,{muted:true})
    const radio=new Radio(s,{localText:true,audible:false,opening:{first,air:()=>sound.air}})
    radio.tune('ada',false)
    if(alarm)sound.openingAlarm()
    const play=()=>sound.action('call',{success:true,message:''},'play')
    const step=(dt=.25)=>{
      now+=1000*dt
      radio.advanceClock(dt)
      radio.update()
      sound.update(w,radio.state)
    }
    const until=(at:number)=>{while(!s.ending&&s.t<at)step(Math.min(.25,at-s.t))}
    const close=()=>{radio.dispose();sound.dispose()}
    return {s,sound,radio,play,step,until,close}
  }
}

test('the tape at 6, 8 or 10 seconds finishes with two quiet seconds, Ada once, and both interrupted choices',t=>{
  const run=driver(t)
  for(const at of [6,8,10]){
    const {s,play,until,sound,radio,step,close}=run(41)
    until(at)
    play()
    const heard=new Set<string>()
    while(sound.recording){
      step(.05)
      assert(!radio.state.output&&!sound.announcement)
    }
    const stop=s.t
    assert.equal(sound.air.completed,1)
    assert(stop-at>=cuts.witness.june[1]+.2&&stop-at<cuts.witness.june[1]+.3)
    while(s.t<36){
      step(.05)
      if(sound.announcement)heard.add(sound.announcement)
      assert(!(sound.announcement&&radio.state.output))
    }
    const calls=s.log.filter(e=>e.signal==='contact'&&e.from==='ada')
    assert.equal(calls.length,1)
    assert.equal(calls[0].text,hospitalGreeting)
    assert(calls[0].at>=stop+2-1e-6&&calls[0].at<stop+4)
    assert.deepEqual([...heard],['Change two robots’ votes.','Or get one digit from each to shut them down.'])
    assert(!radio.arrival?.phone)
    close()
  }
})

test('a channel selected during the alarm opens once on the last choice, after the PA',t=>{
  const run=driver(t)
  for(const id of agents)for(const at of [0,1,5,9,10]){
    const {s,radio,step,until,close,sound}=run(41)
    until(at)
    radio.tune('atlas')
    radio.tune(id)
    assert.equal(s.active,id)
    assert(!s.log.some(e=>e.signal==='contact'))
    while(sound.air.announcing){
      step()
      assert.equal(radio.state.output,'')
    }
    const clear=s.t
    until(11.75)
    assert.equal(radio.state.from,id)
    if(id==='eve')assert.match(radio.state.output,/remember what we heard/)
    const calls=s.log.filter(e=>e.signal==='contact')
    assert.deepEqual(calls.map(c=>c.from),[id])
    assert.ok(calls[0].at>=clear+.5)
    until(42)
    assert.equal(s.log.filter(e=>e.signal==='contact'&&e.from===id).length,1)
    assert.equal(s.active,id)
    close()
  }
})
test('switching twice during a greeting leaves Talk and the transcript on the final pick',t=>{
  const run=driver(t,{alarm:false})
  for(const first of agents)for(const via of agents)for(const last of agents){
    if(via===last)continue
    const {s,radio,step,until,close}=run(41)
    try{
      radio.tune(first)
      step(.55)
      radio.tune(via)
      step(.15)
      radio.tune(last)
      until(3.7)
      const caller=radio.arrival?.answer
      assert.equal(caller??s.active,last,[first,via,last].join(' → '))
      assert.equal(s.active,last)
      const contacts=()=>s.log.filter(e=>e.signal==='contact').map(e=>e.from)
      assert.deepEqual(contacts(),first===last?[first]:[first,last])
      if(via!==first){
        assert.deepEqual(s.people[via].history,[])
        assert(!radio.arrival?.checkpoint().introduced.includes(via))
      }
      if(caller)radio.tune(caller,false)
      assert(radio.send('What happened to June?'))
      assert.equal(s.people[last].turns,1)
      assert.equal(s.people[via].turns,0)
      if(via!==first){
        radio.tune(via)
        until(6)
        assert.equal(radio.state.from,via)
        assert.equal(contacts().filter(id=>id===via).length,1)
        assert.equal(s.people[via].history.length,1)
      }
    }finally{close()}
  }
})

test('passing through a channel leaves its genuine incoming question available to answer',t=>{
  const {s,radio,step,until,close}=driver(t,{alarm:false})(41)
  t.after(close)
  radio.tune('ada')
  step()
  const question='Can you hear me?'
  radioBeat(s,'atlas',question,undefined,'lead')
  step()
  radio.tune('atlas')
  step(.15)
  radio.tune('eve')
  until(2)
  assert.equal(s.active,'eve')
  assert.equal(radio.state.output,question)
  assert.equal(radio.arrival?.answer,'atlas')
  radio.tune(radio.arrival?.answer,false)
  assert(radio.send('Yes.'))
  until(10)
  assert.equal(s.people.atlas.turns,1)
  assert.equal(s.people.atlas.history.filter(h=>h.via==='wire').length,1)
  assert.deepEqual(s.people.eve.history,[])
})

test('an early question gets a reply without a delayed greeting',t=>{
  const {s,radio,sound,until,close}=driver(t)(41)
  until(4)
  radio.tune('eve')
  assert.ok(radio.send('What happened to June?'))
  sound.interruptAlarm()
  until(32)
  assert(!s.log.some(e=>e.signal==='contact'&&e.from==='eve'))
  assert.equal(s.people.eve.turns,1)
  close()
})

test('300 cases each of waiting, early tape, answering Ada, exploring and interrupting the alarm',t=>{
  const run=driver(t)
  for(let kind=0;kind<5;kind++){
    let met=0
    const times:number[]=[]
    for(let seed=0;seed<300;seed++){
      const {s,play,sound,radio,step,close}=run(seed)
      let previous='',clear=-10,started=false,sent=false
      const voices:Agent[]=[]
      for(;s.t<120;){
        const quiet=!radio.state.output&&!sound.air.announcing&&!sound.recording&&s.t-clear>=.75
        if(!started&&(kind===1&&s.t>=6+seed%5||kind===3&&s.t>=26+seed%23&&quiet)){
          started=true
          play()
          if(previous==='pa')previous=''
        }
        if(!sent&&(kind===2&&quiet&&s.t>=21+seed%8||kind===4&&s.t>=3+seed%6)){
          sent=true
          assert(radio.send('What happened to June?'))
          sound.interruptAlarm()
          if(previous==='pa')previous=''
        }
        step()
        const out=radio.state.output
        const voice=out?radio.state.from!:sound.air.announcing?'pa':sound.recording?'june':''
        assert(!(out&&(sound.air.announcing||sound.recording)))
        if(previous&&!voice)clear=s.t
        if(voice&&previous!==voice){
          assert(!previous&&s.t-clear>=.5,seed+' '+previous+' → '+voice+' '+s.t)
          if(voice!=='pa'&&voice!=='june'&&!voices.includes(voice)){
            voices.push(voice)
            if(voices.length===2)times.push(s.t)
          }
        }
        previous=voice
      }
      assert(voices[0]==='ada'&&voices[1]!=='ada')
      if(voices.length===3)met++
      close()
    }
    assert(met>=285)
    assert.equal(times.length,300)
    t.diagnostic('profile '+kind+' · '+met+'/300 met all three · second '+Math.min(...times)+'–'+Math.max(...times)+' s')
  }
})

test('the quiet room holds the office open and lends Talk to the caller without changing a file destination',t=>{
  const run=driver(t)
  const {s,until,radio,close}=run(41)
  until(20)
  assert(!radio.arrival?.phone)
  until(26)
  assert.equal(radio.arrival?.phone,'office')
  until(50)
  assert.equal(radio.arrival?.answer,'eve')
  assert.equal(s.active,'ada')
  until(60)
  assert.equal(radio.arrival?.answer,'eve')
  until(68)
  assert.equal(radio.arrival?.answer,undefined)
  until(120)
  assert.equal(radio.arrival?.phone,undefined)
  until(230)
  assert.equal(s.log.find(e=>e.from==='eve'&&e.atStation==='power')?.at,215)
  close()
})

test('parking a robot during June preserves the tape and the original time of the incoming call',t=>{
  const run=driver(t)
  const {s,play,until,sound,radio,close}=run(41)
  until(29)
  play()
  until(30)
  radioBeat(s,'atlas','I found a message from the hospital.')
  // Keep the last plea audible, then leave the same two seconds of quiet
  // regardless of the length of the recorded call.
  const end=29+.22+cuts.witness.june[1]
  until(end-.05)
  assert(sound.recording&&!radio.state.output)
  until(end+.05)
  assert(!sound.recording&&!radio.state.output)
  assert.equal(sound.air.completed,1)
  until(end+1.95)
  assert(!radio.state.output)
  until(end+2.5)
  assert.match(radio.state.output,/hospital/)
  assert.equal(s.people.atlas.history[0].at,30)
  close()
})

test('only a completed call and a real change in a live contact get their respective reactions',t=>{
  const run=driver(t)
  for(const mode of ['heard','stop','point','withdraw']){
    const {s,play,until,sound,radio,close}=run(41)
    until(30)
    if(mode==='heard'||mode==='stop'){
      play()
      until(32)
      if(mode==='stop')sound.stopRecording()
    }else{
      assert(radio.send('Doctors need the lights on or patients die.'))
      assert(s.people.ada.debate?.harm)
      if(mode==='withdraw')s.people.ada.stance='withdraw'
    }
    until(60)
    assert.equal(s.log.filter(e=>e.signal==='heard').length,+(mode==='heard'))
    assert.equal(s.log.filter(e=>e.signal==='motion').length,+(mode==='point'))
    if(mode==='point')assert.notEqual(s.log.find(e=>e.signal==='motion')!.from,'ada')
    close()
  }
})

test('the opening consumes no extra draws, moves no initiative or clock in 300 cases',t=>{
  const run=driver(t)
  for(let i=0;i<300;i++){
    const {s,until,close}=run(i)
    const control=newIncident(i)
    advance(control,260)
    until(260)
    for(const id of agents){
      assert.equal(s.people[id].actions,control.people[id].actions)
      assert.equal(s.people[id].next,control.people[id].next)
    }
    assert.equal(s.t,control.t)
    close()
  }
})

test('a live call owns Talk on either side of minute two, but never retunes an open draft',t=>{
  const run=driver(t)
  const count=[0,0]
  for(const active of agents)for(let seed=0;seed<100;seed++){
    const {s,step,radio,close}=run(seed)
    try{
      let caller:Agent|undefined
      while(!s.ending&&s.t<600){
        if(s.t>20&&s.active!==active&&!radio.state.output)radio.tune(active,false)
        const chosen=s.active
        step()
        const {output,from}=radio.state
        if(s.ending)break
        assert.equal(s.active,chosen)
        if(caller&&!output){
          assert.equal(radio.arrival?.answer,caller)
          caller=undefined
          continue
        }
        if(!output||!from||from===chosen)continue
        assert.equal(radio.arrival?.answer,from)
        if(!caller)count[+(s.t>=120)]++
        caller=from
      }
    }finally{close()}
  }
  assert(count[0]>0&&count[1]>0)
  t.diagnostic(count.join(' / ')+' early and late calls reached the right robot during and after the transmission')
})

test('number pickup keeps the line on the air without a second greeting, early and late',t=>{
  const run=driver(t)
  let count=0
  for(const at of [20,125])for(let seed=0;seed<100;seed++){
    const {s,step,radio,close}=run(seed)
    try{
      let time=0
      while(!s.ending&&s.t<600){
        step(.1)
        const {output,from}=radio.state
        if(!output||!from||from===s.active||s.t<at){time=0;continue}
        if(++time<16)continue
        const rows=s.people[from].history.length
        radio.tune(from)
        assert.equal(s.active,from)
        for(let i=0;i<8;i++){
          step(.1)
          assert.equal(radio.state.output,output)
          assert.equal(radio.state.from,from)
          assert.equal(s.people[from].history.length,rows)
        }
        count++
        break
      }
    }finally{close()}
  }
  assert.equal(count,200)
})

test('cutting an introduction at once gets one retry without duplicating the log or voting',t=>{
 const run=driver(t)
 for(let seed=0;seed<300;seed++){
  const {s,step,until,radio,close}=run(seed)
  try{
   until(12.5)
   const greeting=radio.state.output
   assert.match(greeting,/June/)
   assert.equal(radio.state.from,'ada')
   radio.interrupt()
   if(seed%3===0){radio.pause(true);radio.pause(false)}
   until(14.5)
   assert.equal(radio.state.output,'')
   until(16)
   assert.equal(radio.state.output,greeting,seed+' retry')
   radio.interrupt()
   for(let i=0;i<65;i++){step(.25);assert.notEqual(radio.state.output,greeting)}
   assert.equal(s.people.ada.turns,0)
   assert.equal(s.people.ada.history.filter(h=>h.body===greeting).length,1)
   assert.equal(s.people.ada.stance,'connect')
  }finally{close()}
 }
})

test('answering a cut introduction cancels its retry',t=>{
 const {s,radio,until,close}=driver(t)(41)
 until(12.5)
 const first=radio.state.output
 radio.interrupt()
 assert(radio.send('Why did you cut the phones?'))
 until(25)
 assert.notEqual(radio.state.output,first)
 assert.equal(s.people.ada.turns,1)
 close()
})

test('a long answer does not spend another caller’s air under a fast clock',t=>{
 const run=driver(t)
 for(const fast of [false,true]){
  const {s,radio,step,until,close}=run(41)
  until(29)
  if(fast){
   warn(s,s.people.eve,'lie')
   until(49)
   assert.equal(s.people.eve.reprisal?.phase,'active')
  }
  radio.interrupt()
  const start=s.t
  const lead='I still remember that night. '.repeat(9)
  radioBeat(s,'ada',lead)
  step(.25)
  for(let i=0;i<12&&radio.state.output!==lead;i++)step()
  assert.equal(radio.state.output,lead)
  const at=s.t
  const message='I found your file by the lift.'
  radioBeat(s,'atlas',message)
  for(let i=0;i<50&&radio.state.output!==message;i++)step()
  assert.equal(radio.state.output,message)
  assert(s.t-start>=(fast?22:11))
  assert.equal(s.people.atlas.history.find(h=>h.body===message)?.at,at)
  close()
 }
})

test('Eve asks for company on the incoming line without treating it as a deal',t=>{
 const {s,radio,until,close}=driver(t)(41)
 until(51)
 assert.match(radio.state.output,/Will you stay with me/)
 radio.tune('eve')
 assert(radio.send('Yes.'))
 assert.match(radio.state.output,/channel open/)
 assert(promisedCompany(s.people.eve))
 assert.equal(s.people.eve.offers.length,0)
 assert.equal(s.people.eve.stance,'connect')
 close()
})

test('each witness reacts to the open guard once and a closed cover drops the queued line',t=>{
 const {s,radio,until,step,close}=driver(t)(41)
 until(27)
 radio.tune('eve',false)
 assert(execute(s,'kill','lift',1).success)
 step()
 assert.match(radio.state.output,/cover move/)
 const hands=s.log.filter(e=>e.signal==='cover')
 assert.deepEqual(hands.map(e=>e.from),['ada','atlas'])
 assert(execute(s,'kill','lower',1).success)
 step()
 assert(!radio.state.output)
 until(42)
 assert(!radio.state.output)
 assert(execute(s,'kill','lift',1).success)
 assert.equal(s.log.filter(e=>e.signal==='cover').length,2)
 close()
})
