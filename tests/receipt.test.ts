import test from 'node:test'
import assert from 'node:assert/strict'
import {trayLight} from '../src/scene/receipt.ts'
import {ATTR,STRIDE,sheets,type LevelIndex} from '../shared/level.ts'
import {sheetID} from '../shared/surface-id.ts'

test('receipt illumination follows the stationary printer tray and ignores buried, moving and remote samples',()=>{
 const vertices=new Uint8Array(7*STRIDE),p=new Float32Array(vertices.buffer)
 const corners=new Uint8Array(7*4)
 const bounds=[[1.9,.96,3.094],[2.1,1.1,3.24]]
 const batch={room:'lobby',mode:'surface',bounds,start:0,vertices:6}
 const level={actors:[{room:'lobby',p:[2,1,3],spec:{type:'station',id:'signature',part:'paper'}}],
  batches:[batch,{...batch,start:6,vertices:1,actor:0}]} as LevelIndex
 for(let i=0;i<7;i++){
  p.set([2,.999,i===3?3.097:3.18],i*STRIDE/4)
  vertices[i*STRIDE+ATTR.layer]=sheetID(sheets.indexOf(i===4?'vinyl':'aluminum'))
  vertices[i*STRIDE+ATTR.normal+1]=i===2?0:i===5?129:127
  corners.set([0,0,0,0],4*i)
 }
 corners.set([180,160,140,242,170,144,136,248,99,91,87,200])
 const q=trayLight({level,vertices,corners})
 assert.ok(q)
 assert.equal(q.actor,0)
 assert.equal(q.roller,3.095)
 assert.deepEqual(q.face.map(v=>v*255),[175,152,138,245])
 assert.deepEqual(q.edge.map(v=>v*255),[99,91,87,200])
 batch.vertices=2
 assert.equal(trayLight({level,vertices,corners}),undefined)
 level.actors=[]
 assert.equal(trayLight({level,vertices,corners}),undefined)
})
