import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {agents, people} from '../shared/site.ts'
import {newIncident, tune} from '../shared/story/core.ts'
import {nextTask} from '../shared/story/judgment.ts'
import {playTurn} from '../shared/radio/turn.ts'
import {scene} from '../shared/radio/scene.ts'
import {voiceTopics} from '../src/play/responses.ts'
import {actor, portrait} from '../server/cast.ts'

test('a spoken commitment to Ada changes the destination and the topics without committing a vote', () => {
  const story = newIncident(2)
  tune(story, 'ada')
  const before = voiceTopics(story)
  assert.equal(nextTask(story).target, 'call')
  const line = 'I promise to keep human dispatch on the line.'
  playTurn(story, 'ada', line, 'voice')
  assert.equal(nextTask(story).target, 'power')
  assert.equal(story.people.ada.offers[0]?.target, 'manual')
  assert.equal(story.people.ada.offers[0]?.status, 'open')
  assert.equal(story.people.ada.history.at(-2)?.via, 'voice')
  assert.equal(story.people.ada.stance, 'connect')
  assert.notDeepEqual(voiceTopics(story), before)
  assert.equal(voiceTopics(story)[0]?.label, 'Your promise')
  assert.equal(story.feed, 'idle')
})

test('the cast uses independent voice settings and the matching editable profiles', () => {
  assert.equal(new Set(agents.map(id => people[id].voice)).size, agents.length)
  for (const id of agents) {
    const profile = readFileSync(new URL('../server/characters/'+id+'/personality.md', import.meta.url), 'utf8')
    const [, delivery, character] = profile.split(/^## (?:Delivery|Character)\s*$/m)
    assert(actor(scene(newIncident(2), id), true).includes(delivery.trim()))
    assert(portrait(id).includes(character.trim()))
    assert.match(portrait(id), /plain English/)
  }
})
