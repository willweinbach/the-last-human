import assert from 'node:assert/strict'
import test from 'node:test'
import {checkLightCharts} from '../tools/light/chart-check.ts'

test('light chart interpolation requires a single guarded plane',()=>{
 const cards=new Float32Array(40)
 cards.set([0,0,16,16],0)
 cards.set([16,0,16,16],20)
 const v=new Uint32Array(24)
 const uv=(x:number,y:number)=>Math.round(x*65535/32)|(Math.round(y*65535/16)<<16)
 const check=()=>checkLightCharts(32,16,new Uint8Array(cards.buffer),new Uint8Array(v.buffer),new Uint32Array([0,1,2]))
 v[7]=v[15]=v[23]=0xff000000
 v[3]=v[11]=v[19]=127
 assert.deepEqual(check(),{planes:0,edges:0})
 v[5]=uv(2,2);v[13]=uv(12,2);v[21]=uv(12,12)
 assert.deepEqual(check(),{planes:1,edges:0})
 v[19]=127<<8
 assert.throws(check,/changing normals/)
 v[19]=127
 v[21]=uv(18,12)
 assert.throws(check,/Insufficient normal/)
 v[19]=127|(1<<8)
 assert.throws(check,/Insufficient normal/)
 v[19]=127<<8
 assert.deepEqual(check(),{planes:0,edges:1})
 v[23]=0
 assert.throws(check,/Floor tile/)
 v[23]=0xff000000
 v[21]=0
 assert.deepEqual(check(),{planes:0,edges:1})
 v[21]=uv(.85,2)
 assert.throws(check,/guarded chart/)
 cards[20]=15
 assert.throws(check,/Overlapping/)
})
