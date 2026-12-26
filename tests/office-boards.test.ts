import test from 'node:test'
import assert from 'node:assert/strict'
import {STRIDE} from '../shared/level.ts'
import {surfaceID} from '../shared/surface-id.ts'
import {recording} from '../tools/level/humans/records.ts'
import {Model,half} from '../tools/level/geometry.ts'
import {surface} from '../tools/level/material.ts'

test('the two cork baffles at the phone use separate portions of the source, even on bevels',()=>{
 const b=new Model()
 recording(b)
 const id=surface('#eeeeee',.8,.01,'officeCork').sheet
 const panels=[{u:[] as number[],v:[] as number[]},{u:[] as number[],v:[] as number[]}]
 for(const {data,vertices} of b.sections.values())for(let i=0;i<vertices*STRIDE;i+=STRIDE){
  if(surfaceID(data.getUint8(i+15),data.getUint8(i+30))!==id)continue
  const board=panels[+(data.getFloat32(i+8,true)<6.5)]
  board.u.push(data.getUint16(i+16,true))
  board.v.push(data.getUint16(i+18,true))
 }
 // Positive half-float codes are in unsigned order. Leave margins for
 // anisotropic filtering of the source sheet at grazing angles.
 for(const [index,{u,v}] of panels.entries()){
  const left=.5*index
  assert.ok(u.length>=24)
  assert.ok(Math.min(...u)>half(left+.045)&&Math.min(...u)<half(left+.06))
  assert.ok(Math.max(...u)<half(left+.455)&&Math.max(...u)>half(left+.44))
  assert.ok(Math.min(...v)>half(.02)&&Math.min(...v)<half(.03))
  assert.ok(Math.max(...v)<half(.98)&&Math.max(...v)>half(.97))
 }
})
