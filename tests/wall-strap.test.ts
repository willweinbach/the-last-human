import {test} from 'node:test'
import assert from 'node:assert/strict'
import {STRIDE} from '../shared/level.ts'
import {Model} from '../tools/level/geometry.ts'
import {saddle} from '../tools/level/wall-strap.ts'

test('each saddle reaches the backpan on both sides without passing through the conduit',()=>{
 for(const [r,z,face,steps] of [[.018,.053,.0344,12],[.015,.05,.0344,12],[.0125,.0475,.0344,12],[.0128,.015,-.001,14]]){
  const model=new Model()
  saddle(model,0,0,z,r,face,steps)
  const piece=[...model.sections.values()][0]
  assert.equal(model.sections.size,1)
  const points=Array.from({length:piece.vertices},(_,i)=>({
   x:piece.data.getFloat32(i*STRIDE,true),y:piece.data.getFloat32(i*STRIDE+4,true),
   z:piece.data.getFloat32(i*STRIDE+8,true)
  }))
  const eps=1e-7
  assert(points.every(p=>p.z>=face-eps&&Math.hypot(p.z-z,p.x)>=r-eps))
  for(const side of [-1,1]){
   const foot=points.filter(p=>Math.abs(p.z-face)<eps&&p.x*side>r+.004)
   assert(foot.some(p=>p.y>.0084)&&foot.some(p=>p.y<-.0084))
   const inside=points.filter(p=>Math.abs(Math.hypot(p.x,p.z-z)-r)<eps&&p.x*side>=0&&p.z>=z-eps)
   for(let i=0;i<=steps;i++){
    const u=Math.PI*i/(2*steps)
    assert(inside.some(p=>Math.hypot(p.x*side-r*Math.sin(u),p.z-z-r*Math.cos(u))<eps))
   }
  }
 }
})
