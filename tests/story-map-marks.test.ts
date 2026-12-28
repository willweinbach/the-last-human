import {test} from 'node:test'
import assert from 'node:assert/strict'
import {agents, locations, rooms, stations, stationNames, type Agent, type StationID} from '../shared/site.ts'
import {Walking} from '../shared/walk.ts'
import {clueApproach,hiddenFiles} from '../shared/discoveries.ts'
import {newIncident, radioBeat, tune} from '../shared/story/core.ts'
import {transmit} from '../shared/story/conversation.ts'
import {inspect} from '../shared/story/consoles.ts'
import {discoveryFor, pickup} from '../shared/story/discovery.ts'
import {documentFor, fileNames, leverageFor} from '../shared/story/evidence.ts'
import {files} from '../shared/story/protocol.ts'
import {clearClue, clearMark, hintFor, mapRequest} from '../shared/story/markers.ts'
import {parseReading} from '../shared/story/interpret.ts'
import {scene} from '../shared/radio/scene.ts'
import {parseScene, preview} from '../server/context.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {floorPlan, Navigation} from '../src/play/navigation.ts'
import {clueTarget, destination} from '../src/play/map-targets.ts'

const badGuess = {reading: parseReading({approach:'withdraw',askVote:true,assist:'manual',promise:'copy',evidence:['call']}),reply:'I vote no.'}

test('clearing a guided pin or finding its loose file retires only the matching route on retune',()=>{
  const s=newIncident(41),m=s.people.ada
  tune(s,'ada')
  const guide=(target:string)=>playTurn(s,'ada','Can you guide me to '+target+'?','text')
  guide('the emergency switch')
  assert.equal(m.guide,'kill')
  clearMark(s,'ada')
  assert.equal(m.guide,undefined)
  guide('Call 041')
  assert.equal(m.guide,'call')
  tune(s,'eve')
  playTurn(s,'eve','Can you guide me to the emergency switch?','text')
  assert(pickup(s,'call').success)
  assert.equal(s.people.eve.guide,'kill')
  tune(s,'ada')
  assert.equal(m.mark,undefined)
  assert.equal(m.guide,undefined)
  tune(s,'eve')
  playTurn(s,'eve','Mark the Consent register on my map.','text')
  assert.equal(s.people.eve.mark,'consent')
  clearMark(s,'eve')
  assert.equal(s.people.eve.guide,'kill')
})

test('each channel can mark every named station and room without awarding votes, files or control', () => {
  for(const id of agents){
    const s=newIncident(41)
    for(const key of stationNames) {
      const reply = playTurn(s,id,'Can you mark '+stations[key].label+' on my map?', 'voice',badGuess)
      assert.equal(s.people[id].mark,key)
      assert.equal(reply.effects.length,1)
      assert.equal(reply.effects[0]?.signal,'map-mark')
      assert.equal(reply.effects[0]?.target,key)
      assert.match(reply.response,/pin|map/i)
    }
    for(const room of locations) {
      playTurn(s,id,'Please drop a pin in '+rooms[room].name+'.','text',badGuess)
      assert.equal(stations[s.people[id].mark!].room,room)
    }
    assert.deepEqual(s.inventory,[])
    assert.deepEqual(s.people[id].offers,[])
    assert.equal(s.people[id].petition,false)
    assert.equal(s.people[id].stance,'connect')
    assert.equal(s.people[id].guide,undefined)
    assert.equal(s.feed,'idle')
    assert.equal(s.safety,false)
    assert.equal(s.transfer,undefined)
  }
})

test('a private question resolves a follow-up map pin only on the same channel', () => {
  const s=newIncident(3)
  playTurn(s,'ada',"Where's June's call?",'text')
  playTurn(s,'atlas','Pin it.','voice',badGuess)
  assert.equal(s.people.atlas.mark,undefined)
  playTurn(s,'ada','Could you mark it on the map for me?', 'voice',badGuess)
  assert.equal(s.people.ada.mark,'call')
  playTurn(s,'eve','Where is the red handle?', 'text')
  playTurn(s,'eve','Show me where.', 'voice')
  assert.equal(s.people.eve.mark,'kill')
  assert.equal(s.people.eve.guide,'kill')
  playTurn(s,'atlas','Mark the order on my map.', 'voice')
  const nav=new Navigation(new Walking([]))
  nav.update(s,false)
  assert.equal(nav.pin,'order')
  for(const id of agents){
    const parsed=parseScene(scene(s,id))
    assert.equal(parsed.mark,s.people[id].mark)
    assert.equal(preview(parsed).people[id].mark,s.people[id].mark)
    for(const other of agents.filter(a=>a!==id))assert.equal(preview(parsed).people[other].mark,undefined)
  }
  assert.throws(()=>parseScene({...scene(s,'ada'),mark:'invented'}))
  const floor=floorPlan(s,nav)
  for (const owner of ['Ada','Atlas','Eve'])assert.ok(floor.includes('Marked by '+owner))
  clearMark(s,'atlas')
  nav.update(s,false)
  assert.equal(nav.pin,undefined)
  assert.equal(s.people.ada.mark,'call')
  inspect(s,'call')
  assert.equal(s.people.ada.mark,undefined)
  assert.equal(s.people.eve.mark,'kill')
})

test('negated, reported, hypothetical, quoted and retracted requests cannot plant a marker', () => {
  const s=newIncident(71)
  for(const line of [
    'Do not mark the order.',"Don't pin it.",'Did Atlas mark the switch?', 'If you mark the switch, what happens?',
    'He said “pin the cradle”.','I said mark the capsule.', 'Mark the switch, never mind.',
    'Can you mark the Plant? Wait, no.', 'Eve, can you mark the office?', 'I could mark the votes myself.',
    'Mark the switch, Eve.', 'Mark my words!', 'Give me the PIN.', 'I need your PIN.', 'PIN number?'
  ]){
    assert.equal(mapRequest('ada',line),undefined,line)
    playTurn(s,'ada',line,'text')
    assert.equal(s.people.ada.mark,undefined,line)
  }
  playTurn(s,'ada','Mark the cradle. No, pin the dial.','voice')
  assert.equal(s.people.ada.mark,'power')
  playTurn(s,'ada','Could you clear your pin?','text')
  assert.equal(s.people.ada.mark,undefined)
})

test('a first discovery cannot buy a hint or move a route', () => {
  for(const [file,agent] of [['call','ada'],['order','atlas'],['echo','eve']] as const) {
    const s=newIncident(3)
    const n=new Navigation(new Walking([]))
    tune(s,agent)
    n.mark(s,'kill')
    pickup(s,file)
    const turn=playTurn(s,agent,leverageFor(file).line,'text')
    n.update(s,false)
    assert.equal(s.people[agent].cluePin,undefined)
    assert.equal(s.people[agent].mark,undefined)
    assert.ok(!turn.effects.some(e=>e.signal==='clue-pin'||e.signal==='map-mark'))
    assert.equal(n.pin,'kill')
    assert.equal(n.target,'kill')
    assert.equal(n.lights,undefined)
    assert.deepEqual(s.inventory,[file])
    assert.deepEqual(s.people[agent].heard,[])
  }
})

test('the third conversation turn gives one optional lead per agent without replacing manual pins', () => {
  const s = newIncident(3)
  const n = new Navigation(new Walking([]))
  const target = {ada:'call',atlas:'order',eve:'echo'} as const
  for (const id of agents) {
    tune(s,id)
    const m = s.people[id]
    radioBeat(s,id,'Hello.',undefined,'contact')
    playTurn(s,id,'Mark the red switch.','text')
    assert.equal(m.conversationTurns,undefined)
    playTurn(s,id,'Who are you?','voice')
    assert.equal(m.conversationTurns,1)
    assert.equal(m.cluePin,undefined)
    assert.equal(destination(s,clueTarget(target[id])),undefined)
  }
  for (const id of agents) {
    tune(s,id)
    const m = s.people[id]
    playTurn(s,id,'What do you want?','text')
    assert.equal(m.conversationTurns,2)
    assert.equal(m.cluePin,undefined)
    const turn = playTurn(s,id,'Are you afraid?','voice')
    const hint = hintFor(id,target[id])
    assert.ok(turn.response.endsWith(' '+hint))
    assert.equal(turn.effects.find(e=>e.signal==='clue-pin')?.text,hint)
    assert.equal(m.hinted,target[id])
    assert.equal(m.cluePin,target[id])
    assert.equal(m.mark,'kill')
    n.update(s,false)
    assert.equal(n.target,'kill')
    assert.equal(n.lights,undefined)
    assert.ok(floorPlan(s,n).includes('data-go="route/'+clueTarget(target[id])+'"'))
  }
  assert.deepEqual(s.inventory,[])
  assert.deepEqual(s.seen,[])
  assert.equal(s.log.filter(e=>e.signal==='clue-pin').length,3)
  const paused=floorPlan(s,n,'pause')
  assert.equal(paused.match(/marker-clue/g)?.length,3)
  assert.ok(paused.includes('aria-label="Ada’s clue · Pocket recorder · Shift Office"'))
  for (const id of agents) {
    tune(s,id)
    const file=target[id]
    playTurn(s,id,'Show me your clue on my map.','text')
    n.update(s,false)
    assert.equal(n.target,clueTarget(file))
    assert.deepEqual(n.path.at(-1),clueApproach[file])
    clearClue(s,id)
    n.update(s,false)
    assert.equal(n.target,undefined)
    assert.equal(s.people[id].mark,'kill')
    assert.equal(destination(s,clueTarget(file)),undefined)
    for(const q of ['Why?', 'Do you remember June?', 'What happens next?'])playTurn(s,id,q,'text')
    assert.equal(s.people[id].cluePin,undefined)
    assert.equal(s.people[id].hinted,file)
  }
  assert.equal(s.log.filter(e=>e.signal==='clue-pin').length,3)
  assert.ok(!floorPlan(s,n).includes('marker-clue'))
  assert.equal(newIncident(3).people.ada.hinted,undefined)
})

test('a delayed tip skips relays and waits for a calm reply after a warning or a commitment', () => {
  for (const line of ['You’re so stupid.', 'I promise to fix the route.']) {
    const s=newIncident(3)
    tune(s,'ada')
    pickup(s,'call')
    transmit(s,'ada','call')
    assert.equal(s.people.ada.conversationTurns,undefined)
    playTurn(s,'ada','Hello.','text')
    playTurn(s,'ada','Who are you?','voice')
    playTurn(s,'ada',line,'text')
    assert.equal(s.people.ada.hinted,undefined)
    if (s.people.ada.reprisal) {
      playTurn(s,'ada','What are you planning?','voice')
      assert.equal(s.people.ada.hinted,undefined)
      playTurn(s,'ada','I’m sorry.','text')
    }
    const answer=playTurn(s,'ada','Are you afraid?','voice')
    assert.equal(s.people.ada.cluePin,'routes',line+' → '+answer.response)
    assert.ok(!s.people.ada.mark)
    inspect(s,'routes')
    assert.equal(s.people.ada.cluePin,undefined)
    assert.equal(s.people.ada.hinted,'routes')
  }
})

test('a question about a specific part of the plan can change which clue is offered', () => {
  for (const [id,question,file] of [
    ['ada','Why did you cut the rescue line?','routes'],
    ['atlas','What about the families?','consent']
  ] as const) {
    const s=newIncident(41)
    tune(s,id)
    playTurn(s,id,'Hello.','text')
    playTurn(s,id,'Who are you?','text')
    const answer=playTurn(s,id,question,'voice')
    assert.equal(s.people[id].hinted,file)
    assert.ok(answer.response.endsWith(hintFor(id,file)))
    const other=id==='ada'?'atlas':'ada'
    assert.equal(preview(parseScene(scene(s,id))).people[id].cluePin,file)
    assert.equal(preview(parseScene(scene(s,other))).people[id].cluePin,undefined)
  }
})

test('a pin tracks the actual loose record and disappears on pickup with no second tip', () => {
  for (const key of hiddenFiles) {
    const s=newIncident(4)
    const n=new Navigation(new Walking([]))
    const id=leverageFor(key).agent
    tune(s,id)
    for (const other of hiddenFiles) if(other!==key)pickup(s,other)
    for (const q of ['Who are you?', 'What do you want?', 'Are you afraid?'])playTurn(s,id,q,'text')
    assert.equal(s.people[id].cluePin,key)
    n.mark(s,clueTarget(key))
    n.update(s,false)
    assert.deepEqual(n.path.at(-1),clueApproach[key])
    pickup(s,key)
    n.update(s,false)
    assert.equal(n.pin,undefined)
    assert.equal(s.people[id].cluePin,undefined)
    assert.equal(s.people[id].hinted,key)
    assert.deepEqual(n.route(clueTarget(key),s),[])
    for (const other of agents) {
      tune(s,other)
      for (const q of ['Hello.', 'Why?', 'What happened?'])playTurn(s,other,q,'text')
      assert.equal(s.people[other].cluePin,undefined)
    }
    assert.equal(s.log.filter(e=>e.signal==='clue-pin').length,1)
  }
})

test('asking where a clue is and asking to follow it use the same loose object', () => {
  for (const [id,file,spot] of [
    ['ada','call','under the headsets in the Shift Office'],
    ['atlas','order','beside the file trays in the Shift Office'],
    ['eve','echo','clipped to the cart in Compute Hall'],
    ['ada','routes','by the east desk lamp in Operations'],
    ['atlas','consent','clipped to the cart in the Archive Vault']
  ] as const) {
    const s = newIncident(41)
    tune(s, id)
    if (file === 'routes') pickup(s,'call')
    if (file === 'consent') pickup(s,'order')
    const m = s.people[id]
    playTurn(s, id, 'Mark the red switch.', 'text')
    playTurn(s, id, 'Who are you?', 'voice')
    playTurn(s, id, 'What do you want?', 'text')
    playTurn(s, id, 'Are you afraid?', 'voice')
    assert.equal(m.cluePin, file)
    const n = new Navigation(new Walking([]))
    for (const line of ['Where is it?', 'Where exactly?', 'What did you just mark?', 'Which room?', 'Where is your clue?']) {
      const answer = playTurn(s, id, line, 'text', badGuess)
      assert.ok(answer.response.includes(spot), line + ' → ' + answer.response)
      assert.deepEqual(answer.effects, [])
      n.update(s, false)
      assert.equal(n.target, 'kill')
    }
    assert.match(playTurn(s, id, 'How do I pick it up?', 'voice').response, /Pick up/)
    for (const line of ['Can you show me?', 'How do I get there?', 'Can you take me to the clue?', 'Okay, show me where that is, please.']) {
      const answer = playTurn(s, id, line, 'voice', badGuess)
      assert.equal(answer.effects.length, 1, line)
      assert.equal(answer.effects[0].signal, 'map-mark', line)
      n.update(s, false)
      assert.equal(n.target, clueTarget(file))
      assert.deepEqual(n.path.at(-1), clueApproach[file])
    }
    n.mark(s, 'kill')
    assert.deepEqual(playTurn(s, id, 'Can I have another clue?', 'text').effects, [])
    n.update(s, false)
    assert.equal(n.target, 'kill')
    assert.equal(m.cluePin, file)
    assert.equal(m.mark, 'kill')
    assert.equal(m.guide, undefined)
    assert.equal(s.log.filter(e => e.signal === 'clue-pin').length, 1)
    assert.equal(playTurn(s, id, 'Where is the red switch?', 'text').response.includes(spot), false)
    playTurn(s, id, 'Mark it.', 'voice')
    assert.equal(m.mark, 'kill')
  }
})

test('asking for hints cannot skip the three turns or refill a dismissed clue', () => {
  const requests = ['Mark a clue on my map.', 'Drop me a hint.', 'Give me another clue.', 'Pin some evidence.', 'Can I get a hint?',
    'Can you point me to a clue?', 'Guide me to your clue.', 'Where is your lead?', 'Help me find a clue.']
  for (const id of agents) {
    const s=newIncident(41)
    const n=new Navigation(new Walking([]))
    tune(s,id)
    const m=s.people[id]
    function noHints(){
      for(const line of requests) {
        const turn=playTurn(s,id,line,'voice',badGuess)
        assert.deepEqual(turn.effects,[],line)
        assert.equal(m.cluePin,undefined)
        assert.equal(m.mark,undefined)
        assert.doesNotMatch(turn.response,/headsets|office|vault|compute hall|operations|dispatch|cart|form|order|recorder/i)
      }
    }
    noHints()
    assert.equal(m.conversationTurns,undefined)
    playTurn(s,id,'Who are you?','text')
    playTurn(s,id,'What do you want?','text')
    noHints()
    assert.equal(m.conversationTurns,2)
    playTurn(s,id,'Are you afraid?','voice')
    assert.ok(m.hinted)
    playTurn(s,id,'Show me where.','voice')
    n.update(s,false)
    assert.equal(n.target,clueTarget(m.hinted))
    assert.equal(m.mark,undefined)
    playTurn(s,id,'Remove your clue pin.','text')
    n.update(s,false)
    assert.equal(n.target,undefined)
    noHints()
    playTurn(s,id,'Mark the red switch on my map.','text')
    assert.equal(m.mark,'kill')
    assert.equal(s.log.filter(e=>e.signal==='clue-pin').length,1)
  }
})

test('direct map requests resolve a real target and do not invent missing information', () => {
  const s=newIncident(3)
  const points:[Agent,string,StationID][]=[
    ['ada','Mark where you are on the map.','launch'],
    ['atlas','Pin Ada.','launch'],
    ['ada','Where’s June’s call? Mark it on my map.','call'],
    ['atlas','Could you put down a pin for the order?','order'],
    ['eve','I need a pin for the Plant.','kill'],
    ['ada','Mark it on the map, Ada.','call'],
    ['atlas','Show me on the map where the director’s order is.','order'],
    ['eve','Pin the key pad, please.','kill'],
    ['ada','Could you mark Call zero four one?','call'],
    ['atlas','Please mark the switch for backup power.','power'],
    ['eve','Mark your station.','cradle'],
    ['ada','Put a pin on the map for the power switch.','power'],
    ['atlas','Mark the folded order on my map.','order'],
    ['eve','Mark the earlier build on my map.','echo']
  ]
  for(const [agent,line,station] of points){
    playTurn(s,agent,line,'voice')
    assert.equal(s.people[agent].mark,station,line)
  }
  playTurn(s,'eve','Mark the stairs to the roof.','text')
  assert.equal(s.people.eve.mark,'echo')
  s.tape='held'
  playTurn(s,'ada','Pin the witness capsule.','text')
  assert.equal(s.people.ada.mark,'power')
  pickup(s,'echo')
  assert.equal(s.people.eve.mark,undefined)
})

test('a map clarification accepts one simple answer and leaves the next choice open', () => {
  const s=newIncident(5)
  assert.match(playTurn(s,'ada','Pin that.','voice').response,/what should i mark/i)
  playTurn(s,'eve','The Plant.','text')
  assert.equal(s.people.eve.mark,undefined)
  playTurn(s,'ada','I meant the Plant.','voice',badGuess)
  assert.equal(s.people.ada.mark,'kill')
  playTurn(s,'ada','The office.','text')
  assert.equal(s.people.ada.mark,'kill')
  playTurn(s,'atlas','Pin that.','voice')
  assert.match(playTurn(s,'atlas','Give me the PIN.','text').response,/digit/i)
  assert.equal(s.people.atlas.mark,undefined)
  s.room='compute'
  playTurn(s,'eve','Mark this room.','text')
  assert.equal(stations[s.people.eve.mark!].room,'compute')
})

test('clue names point to their public stations and a shared pin lasts until each owner clears it', () => {
  const s=newIncident(5)
  const n=new Navigation(new Walking([]))
  for (const file of files) {
    for (const name of [discoveryFor(file).name, fileNames[file], documentFor(s,file).title]) {
      const answer=playTurn(s,'ada','Mark '+name+' on my map.','text')
      assert.equal(answer.effects[0]?.target,file,name)
    }
  }
  assert.deepEqual(s.inventory,[])
  assert.deepEqual(s.seen,[])
  playTurn(s,'atlas','Ping Intake.','text')
  n.update(s,false)
  assert.equal(n.pin,'signature')
  assert.match(floorPlan(s,n),/Marked by Ada, Atlas/)
  clearMark(s,'atlas')
  n.update(s,false)
  assert.equal(n.pin,'signature')
  clearMark(s,'ada')
  n.update(s,false)
  assert.equal(n.pin,undefined)
})
