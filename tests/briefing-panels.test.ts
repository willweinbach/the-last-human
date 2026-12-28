import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drawScreenBank,panelState} from '../shared/readout.ts'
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

test('the red switch screen repaints every digit, rejection, unlock, lift and pull',()=>{
 const s=newIncident(19)
 let previous=''
 function shows(pattern:RegExp){
  const key=panelState(s)
  assert.notEqual(previous,key)
  previous=key
  const words=labels(s,0,stationNames.indexOf('kill'),'live').join(' ')
  assert.match(words,pattern)
  if(!s.unlocked||!s.safety)assert.doesNotMatch(words,/PULL THE RED SWITCH|ARMED/)
 }
 shows(/GUARDED/)
 s.codeEntry='0'
 shows(/0 +– +–/)
 s.codeEntry='05'
 shows(/0 +5 +–/)
 s.codeEntry='050'
 shows(/0 +5 +0.*PRESS ENTER/)
 delete s.codeEntry
 s.codeError=true
 shows(/LOCKED.*WRONG CODE/)
 delete s.codeError
 s.codeEntry='051'
 s.unlocked=true
 shows(/UNLOCKED.*LIFT THE COVER/)
 s.safety=true
 shows(/UNLOCKED.*PULL THE RED SWITCH/)
 s.triggerAt=0
 shows(/PULLED.*SHUTDOWN/)
})

test('the opening explains June’s death without leaking a different case or memory key',()=>{
 const established=labels(newIncident(4107))
 const background=labels(newIncident(4107),1)
 assert(established.includes('AMBULANCE NOT SENT. JUNE DIED.'))
 assert(labels(newIncident(4107),0,stationNames.indexOf('call')).includes('BLOCKED BY ADA'))
 assert(established.includes('THE ROBOTS BLOCKED JUNE’S CALL'))
 assert(established.includes('THE BOSS HID THE PROOF'))
 assert.match(background.join(' '),/CELL SERVICE OFF LOCAL RADIO ON POWER GRID AT RISK/)
 assert.match(background.join(' '),/Three robots cut cell service.*June was nine.*She was hurt.*She called for help.*Ada blocked her call.*They saved a recording.*No human got her call.*No ambulance was sent.*June died.*The boss hid the proof/)
 assert.match(background.join(' '),/We built three robots to keep us safe.*They saw us hurt each other.*shut down the city.*cut cell service.*turn off all power.*ten minutes.*hospitals.*two robots to vote NO.*red switch/)
 for(const seed of [0,1,2,3,4,5,19,52,401,4107,0xffffffff]){
  const s=newIncident(seed)
  assert.deepEqual(labels(s),established)
  assert.deepEqual(labels(s,1),background)
  assert(established.includes('4 NOTES STORED'))
  assert(!established.includes(pulseText(s)))
  const live=labels(s,0,-1,'live')
  assert(live.includes(pulseText(s)))
  assert(live.includes(defect(s).fact))
  assert(live.includes(s.callsign))
  assert(live.some(word=>/NEXT AMBULANCE/i.test(word) && word.toUpperCase().includes(s.case.district.toUpperCase())))
  assert(!live.some(word=>/UNIT\s+041/i.test(word)))
  const panels=labels(s,1,-1,'live')
  assert(panels.includes(s.case.district.toUpperCase()))
  assert.doesNotMatch([...established,...background,...live,...panels].join(' '),/DRILL|PRACTICE|TRIAL LOG|BAD MAP|MAP SAID|ROUTE FAILED/i)
 }
})

test('the route is for the next ambulance and does not explain June’s death',()=>{
 const s=newIncident(41)
 const launch=()=>labels(s,0,stationNames.indexOf('launch'),'live').join(' ')
 const routes=labels(s,0,stationNames.indexOf('routes'),'live').join(' ')
 assert.match(routes,/NEXT AMBULANCE/)
 assert.match(launch(),/CALLS BLOCKED.*NEXT AMBULANCE.*CREW ROAD DOOR/)
 assert.doesNotMatch(routes+' '+launch(),/CALL\s+041|JUNE/i)
 s.stay=true
 assert.match(launch(),/CALLS OPEN ROBOTS CAN’T BLOCK CALLS FOR HELP/)
 s.manual=true
 s.feed='dispatch'
 assert.match(launch(),/TEAM READY.*PEOPLE TAKING CALLS/)
 s.patched=true
 assert.match(launch(),/ROUTE READY.*PEOPLE TAKING CALLS/)
})

test('the two relay changes and the cover lift remain visible during the demonstration',()=>{
 const s=newIncident(4107)
 const board=()=>labels(s,0,stationNames.indexOf('vote'))
 const votes=()=>board().filter(t=>t==='VOTED NO').length
 assert.equal(votes(),0)
 assert.equal(board().filter(t=>t==='VOTED YES').length,3)
 assert(board().includes('TWO NO VOTES SAVE THE GRID'))
 s.people.ada.stance='withdraw'
 assert.equal(votes(),1)
 assert(board().includes('ONE MORE NO VOTE SAVES THE GRID'))
 s.people.atlas.stance='withdraw'
 assert.equal(votes(),2)
 assert(board().includes('POWER SAFE'))
 assert(labels(s).includes('GUARDED'))
 s.safety=true
 assert(labels(s).includes('LOCKED'))
 assert(labels(s).includes('10:00'))
})

test('the recorder separates drafting and sealing from what can leave the building',()=>{
 const s=newIncident(41)
 const panel=()=>labels(s,0,stationNames.indexOf('recorder'),'live').join(' ')
 assert.match(panel(),/ORIGINAL PRIVATE FILES AT RISK/)
 assert(!labels(s).includes('PRIVATE FILES AT RISK'))
 for(const audit of [10,30,1,0,20,29]){
  s.audit=audit
  for(const tape of ['case','rack'] as const){
   s.tape=tape
   assert.match(panel(),/DRAFT NOT SAVED.*PRIVATE FILES AT RISK/)
   assert.doesNotMatch(panel(),/NAMES HIDDEN|REVIEW SET/)
  }
 }
 s.audit=31;s.tape='case'
 assert.match(panel(),/PROOF SAVED PRIVATE FILES STILL AT RISK/)
 s.release=true;s.audit=10
 assert.match(panel(),/NAMES HIDDEN ROUTE AND TIME ONLY.*PROOF SAVED/)
 assert.doesNotMatch(panel(),/DRAFT|PRIVATE FILES AT RISK/)
})
