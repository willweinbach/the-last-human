import assert from 'node:assert/strict'
import {test} from 'node:test'
import {configuration,checkFilm,checkPaused,checkLaunch} from '../tools/opening.mjs'

const film={time:2,ready:4,paused:false,played:1,resolution:[4096,2160]}
const view={stage:'opening',film,raster:[3840,2160],requests:14,tiles:14,saving:false}
const paused={...view,film:{...film,paused:true,pauseUI:true}}
const direct={...view,stage:'play',film:{...film,time:0,paused:true,played:0}}
test('decoded DCI dimensions are independent of the gameplay raster',()=>{
 const opts=configuration({DCI:'1',FOURK:'0'})
 checkFilm({...view,raster:[1920,1080]},opts)
 for(const resolution of [[1280,720],[3840,2160],[4096,1844],[4096,0]]){
  assert.throws(()=>checkFilm({...view,raster:[4096,2160],film:{...film,resolution}},opts))
 }
 assert.throws(()=>checkFilm(paused,opts))
 assert.throws(()=>checkFilm({...view,film:{...film,time:0}},opts))
})
test('pause verifies transport state, time and newly issued requests separately',()=>{
 checkPaused(paused,{...paused,tiles:16})
 for(const bad of [{stage:'play'},{requests:15},{film:{...paused.film,time:2.2}},
  {film:{...paused.film,paused:false}},{film:{...paused.film,pauseUI:false}}]){
  assert.throws(()=>checkPaused(paused,{...paused,...bad}))
 }
})
test('film warmup, direct and data-saver modes use different expectations',()=>{
 const eager=configuration({MIN_TILES:'14'}),skip=configuration({DIRECT:'1'}),saver=configuration({SAVE_DATA:'1'})
 assert.equal(eager.mode,'film')
 assert.equal(skip.mode,'direct')
 assert.equal(saver.mode,'saver-film')
 checkLaunch(view,eager)
 assert.throws(()=>checkLaunch({...view,tiles:13},eager))
 checkLaunch(direct,skip)
 assert.throws(()=>checkLaunch(view,skip))
 checkLaunch({...view,saving:true,requests:0,tiles:0},saver)
 assert.throws(()=>checkLaunch({...view,saving:true},saver))
 assert.throws(()=>checkLaunch({...view,requests:0},saver))
 checkLaunch({...direct,saving:true},configuration({DIRECT:'1',SAVE_DATA:'1'}))
})
test('the local probe rejects an external host or incompatible options',()=>{
 for(const env of [{ORIGIN:'https://example.org'},{TAG:'../x'},{DIRECT:'1',DCI:'1'},
  {DIRECT:'1',PAUSE:'1'},{SAVE_DATA:'1',MIN_TILES:'1'},{MIN_TILES:'73'},{FOURK:'2'}]){
  assert.throws(()=>configuration(env))
 }
})
