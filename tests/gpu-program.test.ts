import test from 'node:test'
import assert from 'node:assert/strict'
import {Program} from '../src/scene/gpu.ts'

// Model the driver retaining shader objects after their program is deleted.
// A packed variant that fails can leave two other variants still compiling.
function driver(){
 const programs=new Set<object>(),shaders=new Set<object>()
 let checks=0,link=true,compile=true,allocations=Infinity
 const gl={
  createProgram(){const id={};programs.add(id);return id},
  createShader(){if(allocations--<=0)return null;const s={};shaders.add(s);return s},
  shaderSource(){},compileShader(){},attachShader(){},linkProgram(){},
  getProgramParameter(){checks++;return link},
  getProgramInfoLog(){return 'could not link'},
  getShaderParameter(){return compile},
  getShaderInfoLog(){return 'bad instruction'},
  deleteShader(id:object){assert(shaders.delete(id),'shader deleted twice')},
  deleteProgram(id:object){assert(programs.delete(id),'program deleted twice')}
 } as unknown as WebGL2RenderingContext
 return {
  queue:()=>new Program(gl,'vertex','fragment',true),
  counts:()=>[programs.size,shaders.size,checks],
  reject:(badShader:boolean)=>{link=false;compile=!badShader},
  exhaust:()=>{allocations=1}
 }
}
test('disposing unverified variants after a driver rejection frees every shader without waiting',()=>{
 for(const badShader of [false,true]){
  const d=driver()
  const variants=[d.queue(),d.queue(),d.queue()]
  assert.deepEqual(d.counts(),[3,6,0])
  assert.equal(variants[0].verify().verify(),variants[0])
  assert.deepEqual(d.counts(),[3,4,1])
  d.reject(badShader)
  assert.throws(()=>variants[1].verify(),badShader?/bad instruction/:/could not link/)
  for(const program of variants)program.dispose()
  assert.deepEqual(d.counts(),[0,0,2])
 }
})
test('an allocation failure before linking releases the first shader and its program',()=>{
 const d=driver()
 d.exhaust()
 assert.throws(()=>d.queue(),/Allocation failed for shader/)
 assert.deepEqual(d.counts(),[0,0,0])
})
