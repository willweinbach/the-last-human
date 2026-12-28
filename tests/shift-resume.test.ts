import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents, gateNames} from '../shared/site.ts'
import {Walking} from '../shared/walk.ts'
import {advance} from '../shared/story/clock.ts'
import {inspect, execute} from '../shared/story/consoles.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {count, event, moveRoom, newIncident, pledge, recallPromise, tune} from '../shared/story/core.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {witnessEvidence, testimonyStatus} from '../shared/story/reservations.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {Arrival} from '../src/radio/arrival.ts'
import {readShift, restorePosition, saveShift, storeShift, tabShift} from '../src/play/checkpoint.ts'

function shift() {
  const s = newIncident(41), w = new Walking([]), a = new Arrival(s)
  tune(s,'ada')
  a.spoken('ada')
  return {s,w,a}
}

test('a five-minute shift resumes in place with its verdict, files, channel, doors and next decisions', () => {
  const {s,w,a} = shift()
  advance(s,300)
  const {harm,alternative} = argumentExamples.ada
  playTurn(s,'ada',harm,'text')
  playTurn(s,'ada',alternative,'text')
  playTurn(s,'ada','Vote no.','text')
  assert.equal(count(s),1)
  assert.equal(s.t,300)
  inspect(s,'call')
  inspect(s,'order')
  tune(s,'atlas')
  w.set(-3.7,6.3,1.54,-.2)
  moveRoom(s,w.room)
  Object.assign(w.doors.office,{open:.67,target:1,held:1.04})
  const raw=saveShift(s,w,a.checkpoint(),'power')
  const saved=readShift(raw,41)!
  assert.ok(saved)
  const q=saved.story
  assert.equal(q.t,300)
  assert.equal(count(q),1)
  assert.equal(q.people.ada.stance,'withdraw')
  assert.equal(q.active,'atlas')
  assert.equal(q.room,'staff')
  assert.deepEqual(q.inventory,['call','order'])
  assert.equal(saved.pin,'power')
  assert.deepEqual(q.case,s.case)
  assert.deepEqual(q.gates,s.gates)
  const n=new Walking([])
  restorePosition(n,saved)
  assert.deepEqual([n.x,n.z,n.yaw,n.pitch],[w.x,w.z,w.yaw,w.pitch])
  for(const id of gateNames)assert.deepEqual(n.doors[id],w.doors[id])
  const intro=new Arrival(q,true,saved.opening)
  assert.deepEqual(intro.checkpoint(),a.checkpoint())
  assert.equal(q.introductoryRound,s.introductoryRound)
  for(const id of agents)assert.equal(q.people[id].next,s.people[id].next)
  assert.equal(readShift(raw,42),undefined)
})

test('only the decisions survive, with no voice, private content or answer to an unheard offer', () => {
  const {s,w,a}=shift()
  const secret='Private operator name X997'
  for(const id of ['ada','atlas'] as const){
    tune(s,id)
    const {harm,alternative}=argumentExamples[id]
    playTurn(s,id,harm,'text')
    playTurn(s,id,alternative,'text')
    if(id==='ada')playTurn(s,id,'Vote no.','text')
  }
  assert.match(s.people.atlas.lastReaction,/vote now/)
  const m=s.people.ada
  m.history.push({at:0,speaker:'you',body:secret,via:'voice'})
  m.suggestion=m.pact=m.lastSaid=m.lastHeard=m.lastReaction=secret
  m.debate={alternative:secret,harm:secret}
  pledge(s,m,'manual',secret)
  event(s,'call',secret,'ada')
  event(s,'stance','Ada sees a risk.','ada',undefined,{signal:'argument-harm',detail:secret})
  const raw=saveShift(s,w,a.checkpoint())
  assert(!raw.includes(secret))
  const q=readShift(raw)!.story
  assert.equal(q.people.ada.offers[0].said,'')
  assert.doesNotMatch(recallPromise(q.people.ada.offers[0]),/“|”/)
  assert.equal(q.people.ada.offers[0].status,'open')
  assert(!q.people.atlas.history.length)
  playTurn(q,'atlas','Yes.','voice')
  assert.equal(q.ending,undefined)
  assert.equal(count(q),1)
})

test('company and hearing commitments can still be honored and revoked after two reloads', () => {
  const {s,w,a}=shift()
  tune(s,'eve')
  playTurn(s,'eve','I’ll stay with you.','text')
  assert.ok(promisedCompany(s.people.eve))
  tune(s,'atlas')
  playTurn(s,'atlas','I will testify at the hearing.','text')
  assert.equal(witnessEvidence(s.people.atlas)?.yes,true)
  assert.ok(execute(s,'signature','sign',1.25).success)
  const again=readShift(saveShift(s,w,a.checkpoint()))!.story
  const q=readShift(saveShift(again,w,a.checkpoint()))!.story
  assert.ok(promisedCompany(q.people.eve))
  assert.equal(witnessEvidence(q.people.atlas)?.yes,true)
  for(const p of q.people.atlas.offers)
    assert.equal(testimonyStatus(q.people.atlas,p),testimonyStatus(s.people.atlas,s.people.atlas.offers[0]))
  playTurn(q,'atlas','I won’t testify.','text')
  assert.equal(witnessEvidence(q.people.atlas)?.yes,false)
})

test('normal schedules round trip across seeds, corrupt or unavailable tab data cannot block launch', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  try {
    Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get(){throw new Error('tab storage disabled')}})
    assert.equal(tabShift(),undefined)
    assert.equal(storeShift('test'),false)
  } finally {
    if (previous) Object.defineProperty(globalThis,'sessionStorage',previous)
    else Reflect.deleteProperty(globalThis,'sessionStorage')
  }
  const {s,w,a}=shift()
  const raw=saveShift(s,w,a.checkpoint())
  for(const bad of [null,'','{}','null','{','[]',raw.slice(0,-2),raw.replace('"ada"','"lost"'),
    raw.replace('"room":"spine"','"room":"nowhere"'),raw.replace('"t":0','"t":-1')])
    assert.equal(readShift(bad),undefined)
  for(let seed=0;seed<50;seed++){
    const t=newIncident(seed),intro=new Arrival(t)
    for(let i=0;i<5;i++){
      advance(t,110)
      assert.ok(readShift(saveShift(t,w,intro.checkpoint())),seed+' at '+t.t)
    }
    advance(t,55)
    assert.equal(saveShift(t,w,intro.checkpoint()),'')
  }
})

