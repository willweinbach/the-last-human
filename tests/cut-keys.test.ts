import assert from 'node:assert/strict'
import test from 'node:test'
import {carriedKey} from '../src/play/transition.ts'
test('Begin Shift can be pressed twice without skipping or pausing the film',()=>{
 for(const key of ['Enter','NumpadEnter','Space']){
  assert(carriedKey('opening',1200,key,true))
  assert(carriedKey('opening',1499,key))
  assert(carriedKey('epilogue',1499,key))
  assert(!carriedKey('epilogue',1500,key))
  assert(!carriedKey('opening',1500,key))
  assert(!carriedKey('home',0,key))
  assert(!carriedKey('play',0,key))
 }
 assert(!carriedKey('opening',0,'Escape'))
})
test('talk and send do not advance the outro or start Replay Case on the report',()=>{
 for(const key of ['Enter','NumpadEnter','Space']){
  for(let t=0;t<=12000;t+=100)assert(carriedKey('outro',t,key))
  assert(carriedKey('ending',999,key,true))
  assert(!carriedKey('ending',1000,key,true))
  assert(!carriedKey('outro',50,key,true))
 }
 assert(!carriedKey('outro',0,'Escape'))
 assert(!carriedKey('ending',0,'Tab'))
})

