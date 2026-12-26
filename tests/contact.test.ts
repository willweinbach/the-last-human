import test from 'node:test'
import assert from 'node:assert/strict'
import {closeSurface,contactPitch} from '../tools/level/contact.ts'
import {STRIDE} from '../shared/level.ts'
import {plates,PRINT} from '../shared/plates.ts'
import {encodedBus,sheetID} from '../shared/surface-id.ts'
import {sheets} from '../shared/library.ts'
import type {Chart} from '../tools/level/geometry.ts'

test('worktop light follows the front of the photographed stock, including the mounted heat mat',()=>{
 const item:Chart={p:[1,.88,5],density:1.16,v:1,u:[1,0,0],t:[0,0,-.88],patch:Uint32Array.of(1,2,3,4,5)}
 const data=new DataView(new ArrayBuffer(STRIDE*6))
 for(const [id,pitch] of [[PRINT+plates.indexOf('vaultPad'),510],[sheetID(sheets.indexOf('mouse')),390]]){
  data.setUint8(STRIDE+15,id&255)
  data.setUint8(STRIDE+30,encodedBus(id,27))
  assert.equal(closeSurface({data},item),pitch)
  assert.equal(closeSurface({data},{...item,t:[0,0,.8]}),0)
  assert.equal(closeSurface({data},{...item,p:[-2,2.6,4]}),0)
  assert.equal(closeSurface({data},{...item,u:[0,.35,0]}),0)
 }
})
test('dedicated contact allocation leaves vertical partitions and hidden panels alone',()=>{
 assert.equal(contactPitch('deskWear',4.8,.764,1),340)
 assert.equal(contactPitch('paper',1.9,.778,.991),214)
 assert.equal(contactPitch('wood',2.46,.764,1),228)
 assert.equal(contactPitch('wood',1,.764,1),0)
 assert.equal(contactPitch('intakeStone',2.76,.926,1),0)
 assert.equal(contactPitch('intakeStone',2.76,.956,1),240)
 assert.equal(contactPitch('counterTop',2.76,.9,.5),0)
 assert.equal(contactPitch('paint',2.76,.95,1),0)
})
