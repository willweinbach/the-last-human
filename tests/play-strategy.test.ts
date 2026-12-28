import assert from 'node:assert/strict'
import {test} from 'node:test'
import {agents, type Agent} from '../shared/site.ts'
import {Walking} from '../shared/walk.ts'
import {newIncident, tune, count} from '../shared/story/core.ts'
import {pickup} from '../shared/story/discovery.ts'
import {leverageFor} from '../shared/story/evidence.ts'
import {playTurn} from '../shared/radio/turn.ts'
import type {Story} from '../shared/story/protocol.ts'
import {emergencyCaption, emergencyDuration} from '../src/audio/emergency.ts'
import {Navigation} from '../src/play/navigation.ts'
import {currentObjective} from '../src/play/objective.ts'
import {quick, receiver, replyFor, suggestions, station} from '../src/play/screens.ts'

function say(s: Story, id: Agent, action: string) {
  assert.equal(s.active, id)
  const key = id + '-' + action
  const line = replyFor(s, key)
  assert.ok(line, 'Missing reply ' + key)
  assert.ok(quick(s).includes('data-go="say/' + key + '"'))
  return playTurn(s, id, line, 'text')
}

test('the opening alarm names both options before the first robot can call', () => {
  const lines = [0, 1, 3, 6, 8, emergencyDuration].map(emergencyCaption)
  assert.equal(lines[0], '')
  assert.equal(lines[1], 'Emergency protocol.')
  assert.match(lines[2], /blackout in ten minutes/)
  assert.match(lines[3], /two robots’ votes/)
  assert.match(lines[4], /one digit from each/)
  assert.equal(lines[5], '')
})

test('typed questions, arguments and vote requests can end the shift without an item or a promise', () => {
  for (const id of agents) {
    const s = newIncident(41)
    for (const agent of [id, agents[(agents.indexOf(id) + 1) % agents.length]]) {
      tune(s, agent)
      assert.ok(suggestions(s).every(line => line.endsWith('?')))
      assert.equal(replyFor(s, agent + '-withdraw'), undefined)
      assert.equal(say(s, agent, 'personal').accepted, false)
      assert.equal(replyFor(s, agent + '-withdraw'), undefined)
      assert.equal(say(s, agent, 'harm').accepted, false)
      assert.equal(say(s, agent, 'alternative').accepted, false)
      assert.equal(replyFor(s, agent + '-alternative'), undefined)
      assert.match(currentObjective(s).detail, /no vote or a digit/)
      if (count(s) === 1) assert.match(quick(s), /second NO vote ends this shift/)
      assert.ok(say(s, agent, 'withdraw').accepted)
    }
    assert.equal(s.ending, 'isolated')
    assert.deepEqual(s.inventory, [])
    for (const agent of agents) assert.deepEqual(s.people[agent].offers, [])
  }
})

test('each robot can give a digit via Quick Replies in any order and without casting a vote', () => {
  const s = newIncident(41)
  const nav = new Navigation(new Walking([]))
  const order: Agent[] = ['eve', 'ada', 'atlas']
  for (const id of order) {
    tune(s, id)
    nav.update(s, true, true)
    assert.equal(nav.target, undefined)
    assert.match(receiver(s, 'talk'), /Shutdown code/)
    assert.doesNotMatch(receiver(s, 'talk'), /local reply/)
    assert.equal(replyFor(s, id + '-digit'), undefined)
    say(s, id, 'terms')
    assert.equal(s.people[id].digit, undefined)
    say(s, id, 'harm')
    assert.equal(replyFor(s, id + '-harm'), undefined)
    say(s, id, 'digit')
    assert.equal(s.people[id].digit, undefined)
    say(s, id, 'alternative')
    say(s, id, 'digit')
    assert.notEqual(s.people[id].digit, undefined)
    assert.equal(count(s), 0)
    assert.equal(s.ending, undefined)
  }
  nav.update(s, true, true)
  assert.equal(nav.target, 'kill')
  assert.match(currentObjective(s).detail, /red switch in the Plant.*Ada.*Atlas.*Eve/)
  assert.equal(s.unlocked ?? false, false)
  assert.doesNotMatch(station(s, 'kill'), /data-go="act\/pull"/)
  assert.deepEqual(s.inventory, [])
})

test('a discovered clue creates a private challenge on one channel and never sends an attachment', () => {
  for (const file of ['call', 'routes', 'consent', 'order', 'echo'] as const) {
    const s = newIncident(17)
    const {agent, line} = leverageFor(file)
    assert.equal(replyFor(s, agent + '-clue-' + file), undefined)
    assert.ok(pickup(s, file).success)
    assert.match(receiver(s, 'files'), new RegExp('data-go="inspect/' + file + '"'))
    for (const id of agents) {
      tune(s, id)
      assert.equal(suggestions(s).includes(line), id === agent)
    }
    tune(s, agent)
    say(s, agent, 'clue-' + file)
    assert.equal(s.people[agent].debate?.clue, file)
    assert.equal(replyFor(s, agent + '-clue-' + file), undefined)
    assert.ok(agents.every(id => !s.people[id].heard.length))
    say(s, agent, 'digit')
    assert.notEqual(s.people[agent].digit, undefined)
    assert.equal(count(s), 0)
  }
})

test('each doubt gives a choice of three arguments, only one of which meets this speaker’s need', () => {
  const seen = new Set<string>()
  for (let seed = 0; seed < 60; seed++) for (const id of agents) {
    const s = newIncident(seed)
    tune(s, id)
    const key = id + s.people[id].priority
    if (seen.has(key)) continue
    seen.add(key)
    assert.equal(replyFor(s, id + '-harm'), undefined)
    assert.equal(replyFor(s, id + '-alternative'), undefined)
    say(s, id, 'june')
    assert.equal(replyFor(s, id + '-harm'), undefined)
    say(s, id, 'personal')
    for (const kind of ['harm', 'alternative'] as const) {
      const each = suggestions(s).slice(2,5)
      assert.equal(new Set(each).size, 3)
      assert.ok(each.includes(replyFor(s,id+'-'+kind)!))
      for (const line of each) {
        const branch = structuredClone(s)
        const reply = playTurn(branch, id, line, 'text')
        const correct = line === replyFor(s,id+'-'+kind)
        assert.equal(!!branch.people[id].debate?.[kind], correct, id+' '+line+' → '+reply.response)
        assert(reply.response)
        assert(!branch.people[id].petition)
      }
      say(s, id, kind)
    }
    assert(say(s, id, 'withdraw').accepted)
  }
  assert.equal(seen.size, 9)
})

test('neither random nor first unused choices end a shift in six taps, but informed choices always can win', () => {
  for (let seed = 0; seed < 200; seed++) {
    const order = [agents[seed%3], agents[(seed+(seed%2)+1)%3]]
    for (const mode of ['first','random','informed'] as const) {
      const s = newIncident(seed)
      let roll = seed + 5
      for (const id of order) {
        tune(s, id)
        assert(suggestions(s).every(x => x.endsWith('?')),id+' '+seed)
        if (mode === 'informed') {
          for (const action of ['personal','harm','alternative','withdraw']) {
            const line = replyFor(s,id+'-'+action)
            assert(line,id+' '+seed+' '+action)
            playTurn(s,id,line,'text')
          }
        } else {
          const used = new Set<string>()
          for (let tap = 0; tap < 3; tap++) {
            roll = (Math.imul(roll,1664525) + 1013904223) >>> 0
            const list = suggestions(s).filter(line => !used.has(line))
            const line = list[mode === 'first' ? 0 : Math.floor(roll/4294967296*list.length)]
            assert(line)
            used.add(line)
            playTurn(s,id,line,'text')
            assert.equal(s.ending,undefined)
          }
        }
      }
      assert.equal(s.ending,mode === 'informed'?'isolated':undefined,mode+' '+seed)
    }
  }
})

