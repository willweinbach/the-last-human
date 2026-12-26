import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import type {LevelIndex} from '../shared/level.ts'
import {fingerprint} from '../tools/level/fingerprint.ts'

const vertices=new Uint8Array([11,37,125]),indices=new Uint8Array([1,2,0])
const level={fingerprint:'stage',solids:[{hd:.093}],lamps:[{watts:6}],manifest:''} as LevelIndex
const id=(l:LevelIndex)=>fingerprint(l,vertices,indices)
test('the stage identifier covers light transport and collision edits without a mesh change',()=>{
 const original=id(level)
 const reel=JSON.parse(JSON.stringify({...level,manifest:original}))
 assert.equal(id(reel),original)
 reel.solids[0].hd=.11
 assert.notEqual(id(reel),original)
 reel.solids[0].hd=.093
 reel.lamps[0].watts=12
 assert.notEqual(id(reel),original)
 assert.notEqual(fingerprint(level,vertices,indices.slice().reverse()),original)
})
test('historic mesh-only IDs can still be checked on existing reels',()=>{
 const legacy={...level,fingerprint:undefined}
 assert.equal(id(legacy),id({...legacy,solids:[]}))
 assert.notEqual(id(legacy),id(level))
 assert.throws(()=>id({...legacy,fingerprint:'future'} as unknown as LevelIndex))
})
