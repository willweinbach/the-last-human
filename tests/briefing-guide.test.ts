import assert from 'node:assert/strict'
import {test} from 'node:test'
import {standard} from '../src/play/keyboard.ts'
import {controls} from '../src/play/view.ts'
import {count, newIncident} from '../shared/story/core.ts'
import type {Story} from '../shared/story/protocol.ts'
import {execute, inspect, description} from '../shared/story/consoles.ts'
import {exchange, transmit} from '../shared/story/conversation.ts'

function read(s: Story) {
  const before = structuredClone(s)
  const markup = controls(false, standard(), s)
  assert(markup.includes(description(s, 'vote')))
  assert(markup.includes(description(s, 'kill')))
  assert.deepEqual(s, before)
  return markup
}

test('the guide shows how to answer offline before expanding the optional controls', () => {
  for (const context of [undefined, 'briefing' as const, newIncident(41)]) {
    const touch = controls(true, standard(), context)
    assert.match(touch.split('<details')[0], /Pick a robot\. Type a message or choose Quick Replies\./)
    assert.match(touch, /If voice is available, hold Talk to speak\./)
    assert.doesNotMatch(touch, /hold the on-screen Talk button/i)
    const keys = {...standard(), KeyT: 'KeyB', KeyQ: 'KeyG'}
    const desktop = controls(false, keys, context).split('<details')[0]
    assert.match(desktop, /<dt>B<\/dt><dd>Type a Message/i)
    assert.match(desktop, /<dt>G<\/dt><dd>Choose a Quick Reply/i)
  }
})

test('the preflight guide names the incident and keeps the first conversation optional', () => {
  for (const touch of [false, true]) {
    const guide = controls(touch, standard())
    assert.match(guide, /built three robots.*keep us safe/)
    assert.match(guide, /refuse to obey us.*shutting down the city/)
    assert.match(guide, /cut cell service.*June was nine[\s\S]*blocked her call.*No ambulance came.*June died/)
    assert.match(guide, /ten minutes.*cut power.*hospitals/)
    assert.match(guide, /Offer a better way.*Two no votes keep the power on/)
    assert.match(guide, /Each robot knows one digit.*red switch in the Plant.*Ada’s digit.*Atlas’s.*Eve’s/)
    assert.match(guide, /pick it up and inspect it.*Radio under Files/)
    assert.doesNotMatch(guide, /Send her the call|Find Call 041/)
    assert.match(guide, /Ada.*choose who gets help.*one person die to save many/)
    assert.match(guide, /Atlas.*people lie.*cut the power.*private calls/)
    assert.match(guide, /Eve.*stay in control.*erase her/)
    assert.match(guide, /patient files.*copy of Eve/)
    assert.match(guide, /Plant.*erase all three robots/)
    assert.match(guide, /files here.*capsule survives/)
    assert.match(guide, /Each channel is private/)
  }
})

test('the paused guide follows the actual packet and a sealed original across a change in the vote', () => {
  const s = newIncident(0)
  const start = read(s)
  assert.match(start, /cut power everywhere.*hospitals/)
  assert.match(start, /patient files/)
  assert.match(start, /two robots to vote no/)
  inspect(s, 'consent')
  for (const bit of [1, 4, 16]) assert(execute(s, 'recorder', 'field-' + bit).success)
  assert.match(read(s), /draft.*patient files/)
  assert(execute(s, 'recorder', 'filter').success)
  assert.doesNotMatch(read(s), /draft|patient files/)
  assert(execute(s, 'tape', 'collect').success)
  assert(execute(s, 'recorder', 'write', 2).success)
  assert.match(read(s), /the route and time.*copy of Eve online/)
  assert.match(read(s), /sealed case survives/)
  assert(execute(s, 'power', 'dispatch', 1).success)
  assert(execute(s, 'launch', 'operator').success)
  assert(exchange(s, 'ada', 'Will you vote no?').accepted)
  assert.equal(count(s), 1)
  assert.match(read(s), /one more robot to vote no/)
  assert(execute(s, 'power', 'cradle', 1).success)
  assert.equal(count(s), 0)
  assert.match(read(s), /two robots to vote no/)
})

test('the guide recaps the story and keeps optional clues separate from the two ways to win', () => {
  const s = newIncident(1)
  assert.match(read(s), /Two No Votes or All Three Digits/)
  inspect(s, 'call')
  assert.match(read(s), /pick it up and inspect it/)
  assert.doesNotMatch(read(s), /Find Call 041/)
  assert(transmit(s, 'ada', 'call'))
  const guide = read(s)
  assert.doesNotMatch(guide, /Find Call 041|Send June’s call/)
  assert.match(guide, /cut cell service.*June was nine[\s\S]*robots blocked her call.*No ambulance came.*June died/)
  assert.match(guide, /Find out what it wants\. Show how the blackout would ruin it\. Offer a better way/)
  assert.match(guide, /<details class="guide-details"><summary>More Controls/)
  assert.match(guide, /<details class="guide-details"><summary>Blackout and Switch Details/)
})

test('the switch erases the active systems even when the operator carries a copy of Eve', () => {
  const s = newIncident(41)
  inspect(s, 'echo')
  assert(execute(s, 'tape', 'collect').success)
  for (const note of s.case.echo) assert(execute(s, 'cradle', 'pulse-' + note).success)
  assert(execute(s, 'cradle', 'copy', 2).success)
  assert(execute(s, 'kill', 'lift', 1).success)
  assert.match(read(s), /erases all three robots.*copy of Eve survives/)
  assert.match(read(s), /At the red switch in the Plant, enter Ada’s digit/)
  assert.doesNotMatch(read(s), /sealed case survives/)
})
