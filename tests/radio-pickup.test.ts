import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents} from '../shared/site.ts'
import {newIncident,radioBeat} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {Radio} from '../src/radio/index.ts'

for(const id of agents){
 test('answering an unsolicited call opens '+id+' once, even if the first transmission is over',t=>{
  let now=10
  t.mock.method(performance,'now',()=>now)
  for(const seed of [1,7,41,91,9001,446138]){
   const s=newIncident(seed)
   const radio=new Radio(s,{online:false,localText:true,audible:false})
   try{
    const m=s.people[id]
    while(!s.ending&&!m.history.length)advance(s,1)
    assert.ok(!s.ending&&m.history.length,seed+' · '+id)
    assert.equal(m.history.at(-1)?.via,'wire')
    radio.update()
    advance(s,13)
    now+=13000
    radio.update()
    const before=m.history.length
    radio.tune(id)
    assert.equal(m.history.length,before+1)
    assert.equal(radio.state.from,id)
    assert.match(radio.state.output,{ada:/picked up.*June/,atlas:/boss lied.*how/,eve:/answered.*remember/}[id])
    assert.equal(radio.state.output,m.lastSaid)
    assert.equal(m.history.at(-1)?.body,m.lastSaid)
    radio.tune(undefined)
    radio.tune(id)
    assert.equal(m.history.length,before+1)
    assert.equal(s.log.filter(e=>e.signal==='contact'&&e.from===id).length,1)
   }finally{radio.dispose()}
  }
 })
 test('a caller who already spoke on '+id+' does not get a late introduction',()=>{
  const s=newIncident(41)
  playTurn(s,id,'What happened to June?','text')
  radioBeat(s,id,'Can you hear me?',undefined,'lead')
  const radio=new Radio(s,{online:false,localText:true,audible:false})
  try{
   const count=s.people[id].history.length
   radio.tune(id)
   assert.equal(s.people[id].history.length,count)
  }finally{radio.dispose()}
 })
}
