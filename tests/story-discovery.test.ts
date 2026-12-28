import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hiddenFiles} from '../shared/discoveries.ts'
import {newIncident, signed} from '../shared/story/core.ts'
import {execute, inspect} from '../shared/story/consoles.ts'
import {discoveryFor, pickup} from '../shared/story/discovery.ts'
import {documentFor, leverageFor, pulseText, routesFor} from '../shared/story/evidence.ts'
import {files} from '../shared/story/protocol.ts'
import {inspection} from '../src/play/inspection.ts'

test('a private find records one clue, never calls a robot, and can be read again', () => {
  for (const id of hiddenFiles) {
    const s = newIncident(41)
    const before = structuredClone(s.people)
    assert.equal(inspection(s, id), '')
    const clue = leverageFor(id)
    const act = pickup(s, id)
    assert(act.success && act.changed)
    assert.equal(act.message, clue.discovery)
    assert.deepEqual(s.inventory, [id])
    assert(!s.seen.includes(id))
    assert.equal(s.log.at(-1)?.text, clue.discovery)
    assert.equal(s.log.at(-1)?.atStation, id)
    assert.equal(s.log.at(-1)?.detail, discoveryFor(id).name)
    assert.deepEqual(s.people, before)
    assert.equal(s.active, undefined)
    const after = structuredClone(s)
    assert(!pickup(s, id).success)
    assert(inspection(s, id).includes(clue.discovery))
    assert(inspection(s, id, true, true).includes('data-go="tab/files"'))
    assert.deepEqual(s, after)
    inspect(s, id)
    assert.deepEqual(s.inventory, [id])
    assert.equal(s.log.filter(b => b.signal === 'picked').length, 1)
  }
})

test('an item already read at a station cannot be claimed twice or after the ending', () => {
  for (const id of hiddenFiles) {
    const s = newIncident(11)
    inspect(s, id)
    const before = structuredClone(s)
    assert(!pickup(s, id).success)
    assert.deepEqual(s, before)
    const ended = newIncident(11)
    ended.ending = 'shutdown'
    assert(!pickup(ended, id).success)
    assert.deepEqual(ended.inventory, [])
  }
})

test('the signature stays a personal choice and its inspection escapes the callsign', () => {
  const s = newIncident(1)
  assert(!pickup(s, 'signature').success)
  assert(!signed(s))
  s.callsign = '<test>'
  assert(execute(s, 'signature', 'sign', 2).success)
  const panel = inspection(s, 'signature', true)
  assert.match(panel, /&lt;test&gt;/)
  assert(!panel.includes('<test>'))
})

test('each clue gives a different challenge and lets the player leave it unsaid', () => {
  const s = newIncident(9)
  const expected = {call:'ada',routes:'ada',order:'atlas',consent:'atlas',echo:'eve',signature:'atlas'}
  const lines = new Set<string>()
  for (const id of files) {
    if (id === 'signature') execute(s, 'signature', 'sign', 2)
    else pickup(s, id)
    const clue = leverageFor(id)
    assert.equal(clue.agent, expected[id])
    lines.add(clue.line)
    const panel = inspection(s, id)
    const detail = inspection(s, id, true)
    assert(panel.includes('data-go="inspect/'+id+'/detail"'))
    assert(detail.includes('data-go="inspect/'+id+'"'))
    assert(panel.includes('data-go="play-file/'+id+'"') === (id === 'call' || id === 'echo'))
    for (const html of [panel, detail]) {
      assert(html.includes('data-go="confront/'+id+'"'))
      assert(html.includes(clue.line))
      assert.match(html, /data-go="close">Keep exploring/)
    }
  }
  assert.equal(lines.size, files.length)
})

test('the hidden plan predates June’s call and the detailed records preserve every puzzle clue', () => {
  for (let seed = 0; seed < 30; seed++) {
    const s = newIncident(seed)
    const call = documentFor(s, 'call')
    const order = documentFor(s, 'order')
    assert.match(order.body, /01:00.*Atlas.*cut all power\.\n01:12.*June/)
    assert.match(call.body, /01:12:52.*block calls for help.*\nAda chose/)
    assert.equal(call.time, '01:12:54')
    assert.match(documentFor(s, 'consent').body, /Atlas.*time and route.*keep names, addresses and voices private/)
    pickup(s, 'routes')
    const routes = inspection(s, 'routes', true)
    assert.match(routes, /Keep the rescue line open.*Ada chose “No/)
    for (const row of routesFor(s)) assert(routes.includes(row.annotation))
    pickup(s, 'echo')
    const echo = inspection(s, 'echo', true)
    assert(echo.includes(pulseText(s)))
    assert.match(echo, /Eve’s private message to Atlas/)
    assert.match(echo, /lights were still on.*first Eve needs power/)
  }
})
