import test from 'node:test'
import assert from 'node:assert/strict'
import {agents, agentName, people} from '../shared/site.ts'
import {newIncident} from '../shared/story/core.ts'
import {Instruments} from '../src/play/hud.ts'
import {channelButtons} from '../src/play/view.ts'
import {receiver} from '../src/play/screens.ts'
import {labels, rebind, standard} from '../src/play/keyboard.ts'
import {defaults} from '../src/play/preferences.ts'

test('opening the radio keeps the numbered controls and the selected channel on every tab', () => {
  const s = newIncident(41)
  for (const id of agents) {
    s.active = id
    const controls = channelButtons(id)
    assert.equal(controls.match(/aria-pressed="true"/g)?.length, 1)
    assert(controls.split('</button>').find(b => b.includes('data-go="ch/' + id + '"'))?.includes('aria-pressed="true"'))
    for (const tab of ['talk', 'files', 'log'] as const) assert(receiver(s, tab).includes(controls))
  }
})

test('HUD channel buttons use the existing radio commands and reflect rebound keys', () => {
  const markup = channelButtons()
  const buttons = [...markup.matchAll(/<button (.*?)>(.*?)<\/button>/g)]
  assert.equal(buttons.length, 3)
  const keys = standard()
  assert(rebind(keys, 'Digit2', 'KeyB'))
  for (const [i, id] of agents.entries()) {
    const [, attributes, body] = buttons[i]
    const n = String(people[id].channel)
    assert(attributes.includes(`data-go="ch/${id}"`))
    assert(attributes.includes(`data-shortcut="${n}"`))
    assert(body.includes(`data-key="${n}">${n}</kbd> ${agentName(id)}`))
    const key = {dataset: {key: n}, textContent: n}
    const button = {dataset: {shortcut: n}, getAttribute: () => '', setAttribute: (_: string, value: string) => {shortcut = value}}
    let shortcut = ''
    labels({querySelectorAll: (selector: string) => selector === '[data-key]' ? [key] : [button]} as unknown as ParentNode, keys)
    assert.equal(key.textContent, i === 1 ? 'B' : n)
    assert.equal(shortcut, key.textContent)
  }
})

test('the pressed channel follows Talk, including temporary incoming calls and typed fallback', () => {
  const s = newIncident(41)
  s.active = 'ada'
  const state = {online:true, phase:'idle' as const, listening:false, speaking:false, busy:false, input:'', output:'', notice:'', level:0}
  const pressed = new Set<string>()
  let changes = 0
  const channelKeys = agents.map(id => ({
    setAttribute(key: string, value: string) {
      assert.equal(key, 'aria-pressed')
      changes++
      if (value === 'true') pressed.add(id)
      else pressed.delete(id)
    }
  }))
  const attributes = new Map()
  const talk = {
    dataset: {go:''}, style: {setProperty() {}}, querySelector: () => ({dataset:{}}),
    getAttribute: (key: string) => attributes.get(key),
    setAttribute: (key: string, value: string) => attributes.set(key,value)
  }
  const hud: Instruments = Object.assign(Object.create(Instruments.prototype), {
    talk, channelKeys, channelStatus: {}, talkText: {},
    root: {querySelector: () => ({}), querySelectorAll: () => []}
  })
  hud.channel(s, state, defaults)
  assert.deepEqual([...pressed], ['ada'])
  const initial = changes
  hud.channel(s, {...state, listening:true}, defaults)
  assert.equal(changes, initial)
  hud.channel(s, state, defaults, 'eve')
  assert.deepEqual([...pressed], ['eve'])
  assert.equal(s.active, 'ada')
  hud.channel(s, state, defaults)
  assert.deepEqual([...pressed], ['ada'])
  s.active = 'atlas'
  hud.channel(s, {...state, inputUnavailable:true}, defaults)
  assert.deepEqual([...pressed], ['atlas'])
  assert.equal(talk.dataset.go, 'type')
  assert.equal(hud.channelStatus.textContent, 'Atlas on channel 2')
})
