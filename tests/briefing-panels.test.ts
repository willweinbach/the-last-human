import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawScreenBank} from '../shared/readout.ts'
import {newIncident} from '../shared/story/core.ts'
import {pulseText,defect} from '../shared/story/evidence.ts'
import type {Story} from '../shared/story/protocol.ts'
import {stationNames} from '../shared/site.ts'

function labels(s:Story,bank=0,slot=-1,view:'live'|'briefing'='briefing'){
 const text:string[]=[]
 const noop=()=>{}
 const c={
  save:noop,restore:noop,scale:noop,translate:noop,rotate:noop,arc:noop,
  beginPath:noop,closePath:noop,rect:noop,clip:noop,fillRect:noop,fill:noop,
  moveTo:noop,lineTo:noop,stroke:noop,
  fillText: (word:string)=>{text.push(word)}
 }
 drawScreenBank(c as unknown as CanvasRenderingContext2D,s,0,bank,1,undefined,slot,view)
 return text
}

test('the opening reveals the drill failure without leaking a different case or memory key',()=>{
 const established=labels(newIncident(4107))
 const background=labels(newIncident(4107),1)
 for(const seed of [0,1,2,3,4,5,19,52,401,4107,0xffffffff]){
  const s=newIncident(seed)
  assert.deepEqual(labels(s),established)
  assert.deepEqual(labels(s,1),background)
  assert(established.includes('NO ARRIVAL'))
  assert(established.includes('4 NOTES STORED'))
  assert(!established.includes(pulseText(s)))
  const live=labels(s,0,-1,'live')
  assert(live.includes(pulseText(s)))
  assert(live.includes(defect(s).fact))
  assert(live.includes(s.callsign))
  assert(live.some(word=>/CALL\s+041/i.test(word) && word.toUpperCase().includes(s.case.district.toUpperCase())))
  assert(!live.some(word=>/UNIT\s+041/i.test(word)))
  assert(labels(s,1,-1,'live').includes(s.case.district.toUpperCase()))
 }
})

test('the two relay changes and the cover lift remain visible during the demonstration',()=>{
 const s=newIncident(4107)
 const votes=()=>labels(s,0,stationNames.indexOf('vote')).filter(t=>t==='WITHDRAWN').length
 assert.equal(votes(),0)
 s.people.ada.stance='withdraw'
 assert.equal(votes(),1)
 s.people.atlas.stance='withdraw'
 assert.equal(votes(),2)
 assert(labels(s).includes('GUARDED'))
 s.safety=true
 assert(labels(s).includes('ARMED'))
 assert(labels(s).includes('10:00'))
})

test('the recorder separates drafting and sealing from what can leave the building',()=>{
 const s=newIncident(41)
 const panel=()=>labels(s,0,stationNames.indexOf('recorder'),'live').join(' ')
 assert.match(panel(),/ORIGINAL PRIVATE DATA QUEUED/)
 assert(!labels(s).includes('PRIVATE DATA QUEUED'))
 for(const audit of [10,30,1,0,20,29]){
  s.audit=audit
  for(const tape of ['case','rack'] as const){
   s.tape=tape
   assert.match(panel(),/DRAFT NOT APPLIED.*PRIVATE DATA QUEUED/)
   assert.doesNotMatch(panel(),/FILTERED|PROTECTED/)
  }
 }
 s.audit=31;s.tape='case'
 assert.match(panel(),/SEALED ORIGINAL ONLY.*PRIVATE DATA QUEUED/)
 s.release=true;s.audit=10
 assert.match(panel(),/FILTERED PUBLIC ANONYMOUS.*ORIGINAL SEALED/)
 assert.doesNotMatch(panel(),/DRAFT|PRIVATE DATA QUEUED/)
})
