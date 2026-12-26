// node --test tools/level/visibility/visibility.test.ts
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Frustum,Matrix4,PerspectiveCamera,Vector3} from 'three'
import {Rig} from '../../../src/scene/set.ts'
import {Visibility} from '../../../src/scene/visibility.ts'
import {STRIDE,LETTERS,type Batch,type LevelIndex,type Entry} from '../../../shared/level.ts'
import type {Room,Vec} from '../../../shared/site.ts'
import {encodedBus} from '../../../shared/surface-id.ts'
type Patch={
 axis?:number; hand?:number; s?:number; t?:number; width?:number; height?:number; d:number; mode?:Batch['mode'];
 room?:Room; actor?:number; layer?:number; gap?:'open'|'trapezoid'|'kink'|'expanding'; rotate?:boolean
}
function make(faces:Patch[],actors:Entry[]=[],single=false,join=false){
 const batches:Batch[]=[]
 const mesh=new Uint8Array(faces.length*4*STRIDE),data=new DataView(mesh.buffer)
 const ids=[]
 for(const [i,q] of faces.entries()){
  const {d,axis=2,hand=1,width=2,height=2,s=0,t=0,layer=1,mode='surface',room='spine',actor,gap,rotate}=q
  const first=ids.length,n=i*4
  const lo:Vec=[100,100,100],hi:Vec=[-100,-100,-100]
  for(let k=0;k<4;k++){
   const p:Vec=[0,0,0],j=(n+k)*STRIDE
   p[axis]=d+(gap==='kink'&&k===3?.4:0)
   p[(axis+1)%3]=s+hand*(k===0||k===3?-width:width)*.5
   p[(axis+2)%3]=t+(k<2?-height:height)*.5+(gap==='trapezoid'&&k===1?.2:0)
   for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],p[c]);hi[c]=Math.max(hi[c],p[c]);data.setFloat32(j+c*4,p[c],true)}
   mesh[j+15]=layer&255;mesh[j+30]=encodedBus(layer,0)
   mesh[j+31]=gap==='expanding'?k:255
  }
  if(rotate)ids.push(n+2,n,n+1,n+3,n,n+2)
  else {
   ids.push(n,n+1,n+2)
   if(gap!=='open')ids.push(n+2,n+3,n)
  }
  batches.push({room,actor,first,count:ids.length-first,start:n,vertices:4,mode,fade:0,bounds:[lo,hi]})
 }
 if(join){
  const b=batches[0]
  for(const item of batches)for(let i=0;i<3;i++){
   b.bounds[0][i]=Math.min(b.bounds[0][i],item.bounds[0][i])
   b.bounds[1][i]=Math.max(b.bounds[1][i],item.bounds[1][i])
  }
  b.count=ids.length;b.vertices=faces.length*4
  batches.length=1
 }
 const level={batches,actors,stride:STRIDE,nVerts:faces.length*4,nIndices:ids.length} as LevelIndex
 const rig=new Rig(level)
 rig.rooms.add('spine')
 const ranges:number[]=[],calls:Room[]=[]
 const draw=(m:number,n:number,f:number,o:number)=>{for(let i=o/4;i<o/4+n;i+=3)ranges.push(i/3)}
 const ext={multiDrawElementsWEBGL(m:number,ns:Int32Array,k:number,f:number,os:Int32Array,j:number,n:number){
  for(let i=0;i<n;i++)draw(m,ns[k+i],f,os[j+i])
 }}
 const gl={getExtension:()=>single?null:ext,drawElements:draw} as unknown as WebGL2RenderingContext
 const v=new Visibility(gl,{level,vertices:mesh,indices:new Uint32Array(ids)})
 function snapshot(eye:Vec=[0,0,0],target:Vec=[0,0,-1],mirror=false){
  const cam=new PerspectiveCamera(64,16/9,.041,94)
  cam.position.set(...eye)
  cam.lookAt(...target)
  cam.updateMatrixWorld(true)
  const clip=cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)
  if(mirror)clip.multiply(new Matrix4().makeScale(1,-1,1))
  const frustum=new Frustum().setFromProjectionMatrix(clip)
  ranges.length=calls.length=0
  v.begin(rig,frustum,clip,new Vector3(...eye),mirror)
  for(const k of [0,3,2,1])v.draw(k,r=>calls.push(r))
  assert.equal(ranges.length,v.triangles)
  return ranges.slice()
 }
 return {rig,v,snapshot,calls}
}
const target:Patch={d:-4,width:.2,height:.2}
const wall:Patch={d:-1.2,width:2,height:2}
test('opaque rectangles block fully covered indexing ranges on all six sides',()=>{
 for(let axis=0;axis<3;axis++)for(const hand of [1,-1]){
  const view:Vec=[0,0,0];view[axis]=-hand
  const f=make([{...wall,d:hand*wall.d,axis,hand,rotate:true},{...target,d:hand*target.d,axis,hand}])
  assert.deepEqual(f.snapshot([0,0,0],view),[0,1])
 }
})
test('open, oblique, translucent, cutout and non-static faces never hide a range',()=>{
 const choices:Partial<Patch>[]=[{gap:'open'},{gap:'kink'},{gap:'trapezoid'},{gap:'expanding'},{mode:'glass'},{mode:'decal'},{layer:LETTERS},{room:'staff'},{hand:-1},{d:-.024},{actor:0}]
 for(const change of choices){
  const f=make([{...wall,...change},target],[{p:[0,0,-1],room:'spine',rest:0,spec:{type:'fan',axis:'z',id:'blade',rate:1}}])
  const seen=f.snapshot()
  assert.ok(seen.includes(change.gap==='open'?1:2),JSON.stringify(change))
 }
})
test('near-plane crossings, partial cover and a thin gap all keep a distant target',()=>{
 for(const faces of [
  [{...wall,s:1.02},target],
  [{...wall,s:-1.001},{...wall,s:1.001},target],
  [{...wall,d:-.05},target],
  [{...target,d:-90}]
 ])assert.ok(make(faces).snapshot().includes(faces.length*2-2))
})
test('reflections do not use an occluder clipped below the floor',()=>{
 const reflected=make([{...wall,width:3,height:4,t:-1.4},{...target,t:.2}])
 assert.deepEqual(reflected.snapshot([0,1.6,0],[0,1.1,-2],true),[0,1,2,3])
 assert.deepEqual(make([{...target,t:-.1}]).snapshot([0,1.6,0],[0,.1,-4],true),[])
 assert.deepEqual(make([{...target,t:.105}]).snapshot([0,1.6,0],[0,.1,-4],true),[0,1])
})
test('actor bounds follow the live transform even outside the original room',()=>{
 const actor:Entry={p:[0,0,0],room:'staff',rest:0,spec:{type:'gate',id:'office',side:-1}}
 const f=make([{...target,s:25,actor:0,room:'staff'}],[actor])
 assert.deepEqual(f.snapshot(),[])
 f.rig.bridge.add('office');f.rig.transforms[0].makeTranslation(-25,0,0)
 assert.deepEqual(f.snapshot(),[0,1])
 f.rig.hidden[0]=true
 assert.deepEqual(f.snapshot(),[])
})
test('unified and fallback draws retain source order, room bindings and distant detail',()=>{
 const faces:Patch[]=[target,{...target,s:25},{...target,d:-91},{...target,room:'ops'}]
 const f=make(faces)
 f.rig.rooms.add('ops')
 const a=f.snapshot();assert.deepEqual(a,[0,1,4,5,6,7])
 assert.deepEqual(f.calls,['spine','ops'])
 const b=make(faces,[],true)
 b.rig.rooms.add('ops')
 assert.deepEqual(b.snapshot(),a)
 assert.equal(f.v.draws,2);assert.equal(b.v.draws,3)
})
test('a moving target stays visible whenever even its far edge clears a wall',()=>{
 for(let k=-16;k<=16;k++){
  const s=k*.1,wallWidth=1.92
  const obj={...target,s,width:.32}
  const panel={...wall,s:-.655,width:wallWidth}
  const seen=make([panel,obj]).snapshot()
  const u=(s+.16)*(wall.d/target.d)
  if(u>panel.s+wallWidth/2)assert.ok(seen.includes(2))
 }
})
test('new surface banks sharing a low byte with lettering use the full layer ID',()=>{
 const f=make([{...wall,layer:256+LETTERS},target])
 assert.deepEqual(f.snapshot(),[0,1])
})

test('parts of one long batch can be excluded without losing either end',()=>{
 const faces:Patch[]=[target,...Array.from({length:1800},()=>({...target,s:25})),target]
 for(const fallback of [false,true]){
  const f=make(faces,[],fallback,true)
  const seen=f.snapshot()
  assert.equal(seen[0],0)
  assert.equal(seen.at(-1),faces.length*2-1)
  assert.ok(seen.length<faces.length*2)
  assert.ok(seen.every((v,i)=>!i||seen[i-1]<v))
  assert.equal(f.v.submissions,2)
  assert.equal(f.v.draws,fallback?2:1)
 }
})
test('short hidden runs can be rejoined while a long tail stays excluded',()=>{
 const off={...target,s:25}
 const faces:Patch[]=[
  ...Array(16).fill(target),...Array(112).fill(off),...Array(16).fill(target),...Array(600).fill(off)
 ]
 for(const fallback of [false,true]){
  const f=make(faces,[],fallback,true)
  assert.deepEqual(f.snapshot(),Array.from({length:288},(_,i)=>i))
  assert.equal(f.v.submissions,1)
 }
})
test('an incomplete final group preserves its last triangle in source order',()=>{
 const off={...target,s:25}
 const faces:Patch[]=[target,...Array(1023).fill(off),{...target,gap:'open'}]
 for(const fallback of [false,true]){
  const f=make(faces,[],fallback,true)
  const seen=f.snapshot()
  assert.deepEqual(seen.slice(0,2),[0,1])
  assert.deepEqual(seen.slice(-1),[2048])
  assert.ok(seen.every((v,i)=>!i||seen[i-1]<v))
  assert.equal(f.v.submissions,2)
 }
})
