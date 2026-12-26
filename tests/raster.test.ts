import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {raster} from '../src/scene/raster.ts'

test('4K is a real framebuffer with UHD and DCI dimensions',()=>{
 for(const [w,h] of [[1280,720],[1920,1080],[3840,2160],[5120,2880]]){
  assert.deepEqual(raster(w,h,'high',true),[3840,2160])
  assert.deepEqual(raster(h,w,'high',true),[2160,3840])
 }
 assert.deepEqual(raster(2048,1080,'high',true),[4096,2160])
 assert.deepEqual(raster(4096,2160,'high',true),[4096,2160])
})
test('limits preserve aspect and never magnify the default high or compact camera',()=>{
 for(const [w,h] of [[1728,1117],[3584,2240],[1318,814],[3440,1440],[390,844],[1440,900],[800,800]]){
  const [x,y]=raster(w,h,'high',true)
  assert(Math.abs((x/y)/(w/h)-1)<.0007)
  assert(x*y<8852000)
  assert(Math.max(x,y)<=4096)
  for(const [q,cap] of [['compact',1450000],['standard',2860000],['high',4450000]] as const){
   const [u,v]=raster(w,h,q,q!=='high')
   assert(u*v<=cap&&u<=w&&v<=h)
  }
  const safe=raster(w,h,'high',true,2048)
  assert(Math.max(...safe)<=2048)
 }
})
