import test from 'node:test'
import assert from 'node:assert/strict'
import {circuits, LEVEL_VERSION, STRIDE, type LevelIndex} from '../shared/level.ts'
import {newIncident} from '../shared/story/core.ts'
import {Walking} from '../shared/walk.ts'
import {Rig, type Shot} from '../src/scene/set.ts'

test('the microphone light follows confirmed radio input and goes dark on release or a terminal state', () => {
  const level: LevelIndex = {
    stride: STRIDE, version: LEVEL_VERSION, nVerts: 0, nIndices: 0, pitch: 1,
    lightWidth: 1, lightHeight: 1, atlasDim: 1, labelDim: 1, pages: 1,
    actors: [], batches: [], solids: [], lamps: [], schema: '', prints: '', manifest: ''
  }
  const rig = new Rig(level)
  const story = newIncident(41)
  const walking = new Walking([])
  const frame = walking.pose()
  const pilot = circuits.indexOf('pilot')
  assert.equal(pilot, 12) // desk-distance gate in site.frag
  const signal = (state: Partial<Shot> = {}) => {
    rig.frame({story, walking, frame, time: 1, dt: 1 / 60, ...state})
    return rig.circuits[pilot]
  }
  assert.equal(signal(), 0)
  assert.equal(signal({dialogue:'ada', strength:1, station:'call'}), 0)
  const before = rig.circuits.slice()
  const on = signal({transmitting:true, dialogue:'ada', strength:1, station:'call'})
  assert(on > 0)
  for (const [i, value] of before.entries()) if (i !== pilot) assert.equal(rig.circuits[i], value)
  assert.equal(signal({transmitting:true, lowMotion:true, strength:0}), on)
  assert.equal(signal({transmitting:false, strength:1}), 0)
  for (const ending of ['shutdown','released','isolated'] as const) {
    story.ending = ending
    assert.equal(signal({transmitting:true}), 0)
  }
})

test('only the band below the foam uses the radio circuit on primary desk mics', async () => {
  const {mic} = await import('../tools/level/humans/voice.ts')
  const {Model} = await import('../tools/level/geometry.ts')
  const {Frame} = await import('../tools/level/frame.ts')
  const frame = new Frame().next([0, .321, .112], 0, -.517)
  for (const primary of [false, true]) for (const ada of [false, true]) {
    const b = new Model()
    mic(b,[0,0,0],0,ada,primary)
    let indicator = 0, amber = 0
    for (const {data,vertices} of b.sections.values()) for (let i=0; i<vertices*STRIDE; i+=STRIDE) {
      const circuit = circuits[data.getUint8(i+30) & 31]
      if (circuit === 'rada') amber++
      if (circuit !== 'pilot') continue
      indicator++
      assert.equal(data.getUint8(i+29),1)
      const local = [0,1,2].map(k=>data.getFloat32(i+4*k,true)-frame.p[k])
      const z = local.reduce((acc,x,i)=>acc+x*frame.n[i],0)
      const r = Math.sqrt(local.reduce((acc,x)=>acc+x*x,0)-z*z)
      assert(z>=.037999 && z<=.042001 && r>=.022 && r<=.0229)
    }
    assert.equal(indicator>0,primary)
    assert.equal(amber>0,ada)
  }
})
