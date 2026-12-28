import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents,stationNames} from '../shared/site.ts'
import {newIncident,tune} from '../shared/story/core.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {Walking} from '../shared/walk.ts'
import {Navigation,floorPlan} from '../src/play/navigation.ts'

test('an optional lead gives a person, a location and then the actionable detail, keeping manual plans',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 const nav=new Navigation(new Walking([]))
 const first=nav.hint(s)
 assert.match(first.detail,/Ada/)
 assert.doesNotMatch(first.detail,/Call 041|[Ss]end|[Vv]ote/)
 nav.update(s,true)
 assert.equal(nav.target,undefined)
 assert.match(nav.hint(s).detail,/Shift Office · Call 041/)
 nav.update(s,true)
 assert.equal(nav.target,'call')
 assert.match(nav.hint(s).detail,/Send it to Ada/)
 nav.mark(s,'power')
 for(const id of agents){
  tune(s,id)
  for(let k=0;k<3;k++)nav.hint(s)
  s.t+=21
  nav.update(s,true)
  assert.equal(nav.target,'power')
 }
})

test('the third code digit replaces the old clue once, never a newer choice',()=>{
 const s=newIncident(41)
 tune(s,'ada')
 const nav=new Navigation(new Walking([]))
 for(const words of ['Who did this?', 'What do you need?', 'Are you afraid?']) playTurn(s,'ada',words,'text')
 nav.update(s,true)
 nav.mark(s,'call')
 nav.update(s,true)
 assert.equal(nav.target,'call')
 for(const [i,id] of agents.entries()){
  s.people[id].digit=i
  s.t+=.25
  nav.update(s,true)
  assert.equal(nav.target,i===2?'kill':'call')
 }
 nav.mark(s,'signature')
 nav.update(s,true)
 assert.equal(nav.target,'signature')
 nav.hint(s)
 s.t+=25
 nav.update(s,true)
 assert.equal(nav.target,'signature')
})

test('stations have paired engraved symbols and the solid route is distinct from locked hatches',()=>{
 const s=newIncident(41)
 const nav=new Navigation(new Walking([]))
 nav.mark(s,'power')
 nav.update(s,true)
 const map=floorPlan(s,nav)
 assert.equal((map.match(/class="station-icon"/g)??[]).length,stationNames.length*2)
 assert.doesNotMatch(map,/numbered station/)
 assert.match(map,/data-map-path[^>]+stroke="#65f6de"/)
 assert.doesNotMatch(map,/data-map-path[^>]+dasharray/)
 assert.match(map,/floor-passage[^>]+stroke="#ff566e"[^>]+dasharray="\.24 \.15"/)
})
