import {test} from 'node:test'
import assert from 'node:assert/strict'
import {packFixtureDepth,lightPackage,lampSide,across} from '../shared/fixture-depth.ts'
import {packCorners} from '../shared/corner-light.ts'
import {fixtureCells,behindWall} from '../src/scene/fixture-cells.ts'
import {lightCollars} from '../tools/light/interiors.ts'
import type {Light} from '../shared/level.ts'

test('fixture shadows retain precision through the packet, including offsets and row changes',()=>{
 const lamps=25,pixels=lampSide*lampSide,vertex=Uint8Array.of(81,42,0,17,3,8,9,90)
 const field=Uint16Array.from({length:lamps*pixels},(_,i)=>(i*97+i%11*25)&65535)
 const a=packCorners(vertex),b=packFixtureDepth(field,lamps)
 const bytes=new Uint8Array(a.length+b.length+9)
 bytes.set(a,9);bytes.set(b,9+a.length)
 const payload=bytes.subarray(9)
 const {corners,depth}=lightPackage(payload.slice(),2,lamps)
 assert.deepEqual(corners,vertex)
 assert(depth)
 for(let i=0;i<field.length;i++){
  const id=Math.floor(i/pixels),x=(id%across)*lampSide+i%lampSide
  const y=Math.floor(id/across)*lampSide+Math.floor(i/lampSide)%lampSide
  assert.equal(depth[x+y*across*lampSide],field[i])
 }
 assert.throws(()=>lightPackage(payload.slice(0,-1),2,lamps))
 assert.throws(()=>lightPackage(payload.slice(),2,lamps-1))
 assert.throws(()=>packFixtureDepth(field.subarray(3),lamps))
 assert.deepEqual(lightPackage(a.slice(),2,lamps).corners,vertex)
 assert.deepEqual(lightPackage(vertex.slice(),2,lamps).corners,vertex)
})

test('a full partition cannot steal one of the twelve specular slots from a visible emitter',()=>{
 const lamp:Light={p:[4.8,2.8,-3],room:'compute',u:[1,0,0],n:[0,-1,0],color:[1,1,1],size:[.54,.12],watts:500,range:9,circuit:'house'}
 assert(behindWall([0,2,-3],lamp))
 assert(!behindWall([2,2,-3],lamp),'the cell touches the wall')
 assert(!behindWall([0,2,-7],{...lamp,p:[4.8,2.8,-6.6]}),'open gate')
 assert(!behindWall([0,2,-7],{...lamp,p:[4.8,2.8,-5.4],size:[.8,.12]}),'the shade reaches the edge')
 const fixtures=Array.from({length:13},()=>lamp)
 fixtures.push({...lamp,room:'spine',p:[0,2.95,-3],watts:3})
 const {keys,blocked}=fixtureCells(fixtures,new Uint8Array(fixtures.length))
 assert(blocked>=13)
 assert.equal(keys[12*(11+24*(1+4*11))],13)
})

test('buried pipe ends sample their own azimuth and never propagate across a deep shadow',()=>{
 const data=new Uint8Array(8*5*4)
 data.set([110,140,190,220],4*3)
 data.set([2,3,5,0],4*(5*2+3))
 data.set([142,121,84,36],4*(5+3))
 assert.equal(lightCollars(Uint32Array.of(0,5,8),data),2)
 assert.deepEqual([...data.slice(4*(5*2+3),4*(5*2+4))],[110,140,190,128])
 assert.equal(data[4*(5*4+3)],0)
 assert.equal(data[4*(5*2+2)],0)
 assert.deepEqual([...data.slice(4*(5+3),4*(5+4))],[142,121,84,36])
 assert.throws(()=>lightCollars(Uint32Array.of(0,5,9),data))
})

