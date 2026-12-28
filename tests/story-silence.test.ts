import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newIncident,tune,radioBeat} from '../shared/story/core.ts'
import {advance} from '../shared/story/clock.ts'
import {initialLine,exchange} from '../shared/story/conversation.ts'

test('a quiet operator hears about June, the cost of the vote, and every voice on the wire',()=>{
 for(let seed=0;seed<400;seed++)for(const greeting of [true,false]){
  const s=newIncident(seed)
  if(greeting){
   tune(s,'ada')
   advance(s,10.3)
   radioBeat(s,'ada',initialLine(s,'ada'),undefined,'contact')
  }
  advance(s,30-s.t)
  const early=s.log.filter(b=>b.type==='call')
  const story=early.map(b=>b.text).join(' ')
  for(const word of ['June','nine','ambulance','died','hospitals','dark'])assert(story.includes(word),story)
  for(const beat of early)assert(beat.text.split(/\s+/).length<=25,beat.text)
  advance(s,570)
  const calls=s.log.filter(b=>b.type==='call')
  for(const id of ['Atlas','Eve'])assert(calls.some(e=>e.at<=155&&e.text.includes(id)),String(seed))
  const times=[0,...calls.map(b=>b.at),600]
  for(let i=1;i<times.length;i++)assert(times[i]-times[i-1]<=110,seed+' '+times.join(' '))
  const quiet=calls.filter(b=>b.signal==='quiet')
  assert.equal(new Set(quiet.slice(0,3).map(b=>b.from)).size,Math.min(3,quiet.length))
  assert.match(s.log.find(b=>b.signal==='minute')!.text,/two NO votes.*red switch/)
 }
})

test('recurring conversation keeps the idle calls off the air',()=>{
 for(let seed=0;seed<20;seed++){
  const s=newIncident(seed)
  for(let n=0;n<16;n++){
   advance(s,30)
   exchange(s,'ada','Are you listening?')
  }
  assert(!s.log.some(b=>b.signal==='quiet'))
 }
})
