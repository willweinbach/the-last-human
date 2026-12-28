import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents, gateNames} from '../shared/site.ts'
import {Walking, still} from '../shared/walk.ts'
import {pledges} from '../shared/story/protocol.ts'
import {advance} from '../shared/story/clock.ts'
import {inspect, execute} from '../shared/story/consoles.ts'
import {argumentExamples} from '../shared/story/debate.ts'
import {count, event, moveRoom, newIncident, pledge, recallPromise, tune} from '../shared/story/core.ts'
import {promisedCompany} from '../shared/story/memory.ts'
import {witnessEvidence, testimonyStatus} from '../shared/story/reservations.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {Arrival} from '../src/radio/arrival.ts'
import {Navigation} from '../src/play/navigation.ts'
import {replyFor} from '../src/play/screens.ts'
import {readShift, restorePosition, saveShift, storeShift, tabShift} from '../src/play/checkpoint.ts'

function shift() {
  const s = newIncident(41), w = new Walking([]), a = new Arrival(s)
  tune(s,'ada')
  a.spoken('ada')
  return {s,w,a}
}

test('quick arguments stay available across reloads only on the channel that explained its motive', () => {
  for (const id of agents) {
    const {s,w,a} = shift()
    tune(s,id)
    advance(s,9)
    let story = s
    for (const [step, next] of [['personal','harm'], ['harm','alternative'], ['alternative','withdraw']]) {
      const line = replyFor(story,id + '-' + step)
      assert.ok(line)
      playTurn(story,id,line,'text')
      const offered = replyFor(story,id + '-' + next)
      assert.ok(offered)
      const raw = saveShift(story,w,a.checkpoint())
      assert(!raw.includes(line))
      const saved = readShift(raw,41)!
      story = saved.story
      assert.equal(story.people[id].history.length,0)
      assert.equal(replyFor(story,id + '-' + next),offered)
      for (const other of agents) if (other !== id) {
        assert.equal(story.people[other].recalled?.heardMotive,false)
      }
      advance(story,3)
    }
    playTurn(story,id,replyFor(story,id + '-withdraw')!,'text')
    assert.equal(count(story),1)
    const raw = JSON.parse(saveShift(story,w,a.checkpoint()))
    raw.people[0].recalled.heardMotive = 'true'
    assert.equal(readShift(JSON.stringify(raw)),undefined)
    delete raw.people[0].recalled.heardMotive
    assert.ok(readShift(JSON.stringify(raw)))
  }
})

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

test('an open door is traversable immediately after reload, before any leaf begins moving', () => {
  const {s,w,a} = shift()
  w.set(-2.45,6.6,-Math.PI/2)
  for (let i=0;i<40;i++) w.step(.05,still,s.gates)
  assert.equal(w.doors.office.open,1)
  const restored = new Walking([])
  restorePosition(restored,readShift(saveShift(s,w,a.checkpoint()))!)
  assert.ok(restored.clear(-3,6.6))
  for (const walk of [w,restored]) {
    for (let i=0;i<15;i++) walk.step(.05,{...still,forward:1},s.gates)
    assert.equal(walk.room,'staff')
  }
  assert.equal(restored.x,w.x)
})

test('a restored alternative remembers which promise supports it, without saving the words', () => {
  const {s,w,a} = shift()
  const secret = 'private text in the alternative'
  s.people.ada.debate = {alternative:secret}
  for (const alternativePledge of [...pledges,'dawn'] as const) {
    Object.assign(s.people.ada,{alternativePledge})
    const raw = saveShift(s,w,a.checkpoint())
    assert(!raw.includes(secret))
    const m = readShift(raw)!.story.people.ada
    assert.ok('alternativePledge' in m)
    assert.equal(m.alternativePledge,alternativePledge)
  }
  const c = JSON.parse(saveShift(s,w,a.checkpoint()))
  c.people[0].alternativePledge='unknown'
  assert.equal(readShift(JSON.stringify(c)),undefined)
  delete c.people[0].alternativePledge
  assert.ok(readShift(JSON.stringify(c)))
})

test('an invalid loose item cannot crash a restored map', () => {
  const {s,w,a} = shift()
  for (const key of ['hinted','cluePin']) {
    const c = JSON.parse(saveShift(s,w,a.checkpoint()))
    c.people[0][key]='signature'
    assert.equal(readShift(JSON.stringify(c)),undefined)
  }
})

test('after reload a new clue replaces an automatic route but leaves an explicit choice intact', () => {
  for (const manual of [true,false]) {
    const {s,w,a} = shift()
    const route = new Navigation(w)
    for (const line of ['What do you want?', 'Who are you?', 'Are you afraid?']) playTurn(s,'ada',line,'text')
    route.update(s,false)
    assert.equal(route.target,'clue-call')
    if (manual) route.mark(s,'clue-call')
    const saved = readShift(saveShift(s,w,a.checkpoint(),route.checkpoint(s)))!
    const restored = new Navigation(w)
    const next = saved.story
    restored.restore(next,saved)
    restored.update(next,false)
    assert.equal(restored.target,'clue-call')
    tune(next,'atlas')
    for (const line of ['Who are you?', 'What do you want?', 'Are you afraid?']) playTurn(next,'atlas',line,'text')
    restored.update(next,false)
    assert.equal(next.people.atlas.cluePin,'order')
    assert.equal(restored.target,manual ? 'clue-call' : 'clue-order')
  }
})

test('resuming preserves a stopped guide and the remaining lifetime of a hint', () => {
  for (const stopped of [true,false]) {
    const {s,w,a} = shift()
    const route = new Navigation(w)
    if (stopped) {
      playTurn(s,'ada','Guide me to the emergency switch.','text')
      route.update(s,false)
      assert.equal(route.target,'kill')
      route.mark(s,undefined)
    } else {
      route.hint(s)
      route.hint(s)
    }
    advance(s,10)
    route.update(s,false)
    assert.equal(route.target,stopped ? undefined : 'call')
    const saved = readShift(saveShift(s,w,a.checkpoint(),route.checkpoint(s)))!
    const restored = new Navigation(w)
    restored.restore(saved.story,saved)
    restored.update(saved.story,false)
    assert.equal(restored.target,route.target)
    advance(saved.story,9)
    restored.update(saved.story,false)
    assert.equal(restored.target,undefined)
  }
})

test('a reload advances the same hint without storing the text or skipping a new channel’s first hint', () => {
  const {s,w,a} = shift()
  const route = new Navigation(w)
  const first = route.hint(s)
  const raw = saveShift(s,w,a.checkpoint(),route.checkpoint(s))
  assert(!raw.includes(first.detail))
  const saved = readShift(raw)!
  const restored = new Navigation(w)
  restored.restore(saved.story,saved)
  assert.equal(restored.hint(saved.story).detail,'Shift Office · Call 041')
  tune(saved.story,'atlas')
  const changed = readShift(saveShift(saved.story,w,a.checkpoint(),restored.checkpoint(saved.story)))!
  assert.equal(changed.hintLevel,undefined)
  restored.restore(changed.story,changed)
  assert.match(restored.hint(changed.story).detail,/Atlas wants a witness/)
  for (const bad of [{hintLevel:4},{hintUntil:999},{silenced:'clue-order'},{followingTip:1}]) {
    assert.equal(readShift(JSON.stringify({...JSON.parse(raw),...bad})),undefined)
  }
})
